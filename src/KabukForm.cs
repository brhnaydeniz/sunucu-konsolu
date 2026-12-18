using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace SunucuKonsol;

/// <summary>
/// Ana pencere: arayüz exe'ye gömülü HTML/CSS/JS (arayuz/), tek WebView2'de çalışır (https://konsol.yerel/).
/// Bu sınıf yalnız KÖPRÜDÜR: arayüzden gelen istekleri (SSH tüneli, uzak komut, imza) izinli listeye göre yürütür.
/// Uzak komutlar SABİT metinlerdir; arayüzden gelen hiçbir değer komut satırına girmez. Parolalar yalnız bellekte.
/// </summary>
internal sealed class KabukForm : Form
{
    private const string Kok = "https://konsol.yerel/";
    private Ayar _ayar = Ayar.Yukle();
    private readonly Tunel _tunel = new();
    private readonly WebView2 _ui = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(11, 15, 25) };
    private readonly WebSayfa _panel;
    private readonly WebSayfa _sistem;
    private readonly System.Windows.Forms.Timer _izleyici = new() { Interval = 700 };
    private readonly HttpClient _http = new() { Timeout = TimeSpan.FromSeconds(12) };
    private CoreWebView2Environment? _ortam;
    private string? _sshParolasi;
    private bool _baglandiMi;
    private bool _isSuruyor;

    /// <summary>İzinli uzak işler: ad → (yedek sunucuda mı, ayardaki SABİT komut, gereken onay kelimesi, başlık).</summary>
    private (bool Yedek, string Komut, string? Onay, string Baslik)? IsBul(string ad) => ad switch
    {
        "esitle" => (true, _ayar.Komutlar.Esitle, null, "Şimdi eşitle"),
        "devralKuru" => (true, _ayar.Komutlar.DevralKuru, null, "Devral – kuru deneme"),
        "devral" => (true, _ayar.Komutlar.Devral, "DEVRAL", "Yedeğe geç (DEVRAL)"),
        "geriKuru" => (false, _ayar.Komutlar.GeriKuru, null, "Geri dön – kuru deneme"),
        "geri" => (false, _ayar.Komutlar.Geri, "GERI AL", "Ana sunucuya geri dön"),
        _ => null,
    };

    public KabukForm()
    {
        Text = "Sunucu Konsolu";
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1320, 840);
        MinimumSize = new Size(1080, 680);
        BackColor = Color.FromArgb(11, 15, 25);
        try { Icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!); } catch { }

        _panel = new WebSayfa(() => $"http://localhost:{_ayar.PanelYerel}", () => _baglandiMi, ustCubuk: false) { Visible = false };
        _sistem = new WebSayfa(() => $"http://localhost:{_ayar.NetdataPort}", () => _baglandiMi, ustCubuk: false) { Visible = false };
        Controls.Add(_panel); Controls.Add(_sistem); Controls.Add(_ui);

        _izleyici.Tick += (_, _) => TunelDurumuGuncelle();
        _tunel.Satir += s => Olay("gunluk", new { metin = s });
        _tunel.Kapandi += () => BeginInvoke(TunelKapandi);
        FormClosing += (_, _) => { _izleyici.Stop(); _tunel.Durdur(); _sshParolasi = null; };
        HandleCreated += (_, _) => KoyuBaslik();
        Shown += async (_, _) => await ArayuzuBaslatAsync();
    }

    // ------------------------------------------------------------------ WebView2 kabuğu
    private async Task ArayuzuBaslatAsync()
    {
        try
        {
            var klasor = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SunucuKonsol", "webview");
            _ortam = await CoreWebView2Environment.CreateAsync(null, klasor);
            await _ui.EnsureCoreWebView2Async(_ortam);
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, "Arayüz bileşeni (WebView2) başlatılamadı: " + ex.Message, "Sunucu Konsolu", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        var w = _ui.CoreWebView2;
        w.Settings.AreDevToolsEnabled = Debugger.IsAttached;
        w.Settings.IsStatusBarEnabled = false;
        w.Settings.AreDefaultContextMenusEnabled = false;
        w.Settings.IsZoomControlEnabled = false;
        w.AddWebResourceRequestedFilter(Kok + "*", CoreWebView2WebResourceContext.All);
        w.WebResourceRequested += KaynakVer;
        w.NavigationStarting += (_, e) => { if (!e.Uri.StartsWith(Kok, StringComparison.Ordinal)) e.Cancel = true; };
        w.NewWindowRequested += (_, e) => e.Handled = true;
        w.WebMessageReceived += async (_, e) => await IletiAsync(e.WebMessageAsJson);
        w.Navigate(Kok + "index.html");
    }

    private void KaynakVer(object? s, CoreWebView2WebResourceRequestedEventArgs e)
    {
        var yol = new Uri(e.Request.Uri).AbsolutePath.TrimStart('/');
        if (yol.Length == 0) yol = "index.html";
        var akis = Assembly.GetExecutingAssembly().GetManifestResourceStream("arayuz/" + yol);
        if (akis == null) { e.Response = _ortam!.CreateWebResourceResponse(null, 404, "Not Found", ""); return; }
        var tur = Path.GetExtension(yol) switch
        {
            ".html" => "text/html; charset=utf-8", ".css" => "text/css; charset=utf-8", ".js" => "text/javascript; charset=utf-8",
            ".svg" => "image/svg+xml", ".png" => "image/png", _ => "application/octet-stream",
        };
        e.Response = _ortam!.CreateWebResourceResponse(akis, 200, "OK",
            $"Content-Type: {tur}\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'");
    }

    /// <summary>Arayüze olay gönderir (her iş parçacığından çağrılabilir).</summary>
    private void Olay(string tur, object veri)
    {
        if (IsDisposed) return;
        if (InvokeRequired) { try { BeginInvoke(() => Olay(tur, veri)); } catch { } return; }
        try { _ui.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new { tur, veri })); } catch { }
    }

    private void Yanit(string id, bool ok, object? veri = null, string? hata = null)
        => Olay("yanit", new { id, ok, veri, hata });

    private static string? S(JsonElement e, string ad) => e.TryGetProperty(ad, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
    private static bool B(JsonElement e, string ad) => e.TryGetProperty(ad, out var v) && v.ValueKind == JsonValueKind.True;

    private async Task IletiAsync(string json)
    {
        JsonElement m;
        try { using var d = JsonDocument.Parse(json); m = d.RootElement.Clone(); } catch { return; }
        var id = S(m, "id") ?? "";
        var komut = S(m, "komut") ?? "";
        var a = m.TryGetProperty("veri", out var v) ? v : default;
        try
        {
            switch (komut)
            {
                case "baslangic": Yanit(id, true, Baslangic()); break;
                case "anahtarlar": Yanit(id, true, Anahtarlar()); break;
                case "anahtarOlustur": Yanit(id, true, await AnahtarOlusturAsync()); break;
                case "anahtarKopyala": Yanit(id, AcikAnahtariKopyala(S(a, "yol"))); break;
                case "baglan": var (bOk, bHata) = Baglan(a); Yanit(id, bOk, null, bHata); break;
                case "kes": BaglantiyiKes(); Yanit(id, true); break;
                case "unut": ParolaAyarla(null); Yanit(id, true); break;
                case "ayarAc": AyarDosyasiniAc(); Yanit(id, true, Ayar.VarsayilanYol); break;
                case "ayarYenile": _ayar = Ayar.Yukle(); Yanit(id, true, Baslangic()); break;
                case "ayarOku": Yanit(id, true, _ayar); break;
                case "ayarKaydet": Yanit(id, true, AyarKaydet(a)); break;
                case "durumTek": Yanit(id, true, await DurumTekAsync(S(a, "hedef") == "yedek", S(a, "parola"))); break;
                case "siteler": Yanit(id, true, await SiteleriOkuAsync()); break;
                case "is": Yanit(id, true, IsBaslat(a)); break;
                case "gomulu": Gomulu(a); Yanit(id, true); break;
                case "gomuluYenile": await (GomuluAcik()?.AcAsync(true) ?? Task.CompletedTask); Yanit(id, true); break;
                case "gomuluTarayici": TarayicidaAc(S(a, "hedef")); Yanit(id, true); break;
                case "yayinUrun": Yanit(id, true, YayinUrun(S(a, "urun") ?? "")); break;
                case "yayinBilgi": Yanit(id, true, await YayinBilgiAsync(S(a, "yol") ?? "")); break;
                case "dosyaSec": Yanit(id, true, DosyaSec(S(a, "tur") ?? "", S(a, "baslangic"))); break;
                case "yayinBaslat": Yanit(id, true, YayinBaslat(a)); break;
                default: Yanit(id, false, null, "bilinmeyen komut"); break;
            }
        }
        catch (Exception ex) { Yanit(id, false, null, ex.Message); }
    }

    private List<string> Anahtarlar() => Ssh.AnahtarlariListele(null, _ayar.AnahtarOneki);

    private object Baslangic() => new
    {
        ayar = new
        {
            _ayar.Sunucu, _ayar.Kullanici, _ayar.YedekSunucu, _ayar.SshAnahtari, _ayar.ImzaAnahtari, _ayar.PanelYerel, _ayar.NetdataPort,
            _ayar.PanelAdi, _ayar.AnaEtiket, _ayar.AnaAltEtiket, _ayar.YedekEtiket, _ayar.YedekAltEtiket,
            Siteler = _ayar.Siteler.Select(x => x.Ad).ToList(),
            Urunler = _ayar.Urunler.Select(x => new { x.Kod, x.Ad }).ToList(),
            // arayüze komut METNİ değil, yalnız tanımlı olup olmadığı gider
            Komutlar = new
            {
                Durum = _ayar.Komutlar.Durum.Length > 0, YedekDurum = _ayar.Komutlar.YedekDurum.Length > 0 && _ayar.YedekSunucu.Length > 0,
                Esitle = _ayar.Komutlar.Esitle.Length > 0, DevralKuru = _ayar.Komutlar.DevralKuru.Length > 0, Devral = _ayar.Komutlar.Devral.Length > 0,
                GeriKuru = _ayar.Komutlar.GeriKuru.Length > 0, Geri = _ayar.Komutlar.Geri.Length > 0,
            },
            Yayin = _ayar.ImzaBetigi.Length > 0 && File.Exists(_ayar.ImzaBetigi),
        },
        ayarDosyasi = Ayar.VarsayilanYol,
        anahtarlar = Anahtarlar(),
        parolaVar = _sshParolasi != null,
        baglanti = _baglandiMi ? "bagli" : _tunel.Calisiyor ? "baglaniyor" : "kapali",
        surum = Assembly.GetExecutingAssembly().GetName().Version?.ToString(3) ?? "",
        bilgisayar = Environment.MachineName,
        kullanici = Environment.UserName,
    };

    /// <summary>Ayarlar sayfasından gelen ayarı denetleyip kaydeder. Bağlantı ve SSH anahtarı seçimi korunur.</summary>
    private object AyarKaydet(JsonElement a)
    {
        if (!a.TryGetProperty("ayar", out var e) || e.ValueKind != JsonValueKind.Object) throw new InvalidOperationException("ayar eksik");
        Ayar yeni;
        try { yeni = JsonSerializer.Deserialize<Ayar>(e.GetRawText()) ?? throw new InvalidOperationException("ayar boş"); }
        catch (JsonException) { throw new InvalidOperationException("Ayar biçimi okunamadı (sayı alanlarını denetleyin)."); }
        yeni.Siteler ??= new(); yeni.Urunler ??= new(); yeni.Komutlar ??= new();
        yeni.Temizle();
        if (yeni.Dogrula() is { } hata) throw new InvalidOperationException(hata);
        if (_tunel.Calisiyor && (yeni.Sunucu != _ayar.Sunucu || yeni.PanelYerel != _ayar.PanelYerel || yeni.NetdataPort != _ayar.NetdataPort || yeni.PanelUzak != _ayar.PanelUzak))
            throw new InvalidOperationException("Tünel açıkken sunucu ya da port değiştirilemez; önce bağlantıyı kesin.");
        yeni.SshAnahtari = _ayar.SshAnahtari;
        yeni.Kaydet();
        _ayar = yeni;
        return Baslangic();
    }

    /// <summary>Ayar dosyasını Not Defteri'nde açar (yoksa varsayılanlarla oluşturur).</summary>
    private void AyarDosyasiniAc()
    {
        if (!File.Exists(Ayar.VarsayilanYol)) _ayar.Kaydet();
        try { Process.Start(new ProcessStartInfo("notepad.exe") { ArgumentList = { Ayar.VarsayilanYol }, UseShellExecute = true }); } catch { }
    }

    private void ParolaAyarla(string? parola)
    {
        _sshParolasi = string.IsNullOrEmpty(parola) ? null : parola;
        Olay("parola", new { vardir = _sshParolasi != null });
    }

    // ------------------------------------------------------------------ Bağlantı (SSH tüneli)
    private (bool, string?) Baglan(JsonElement a)
    {
        if (_tunel.Calisiyor) return (true, null);
        if (!File.Exists(Ssh.SshYolu)) return (false, "Windows OpenSSH istemcisi yok (Ayarlar > İsteğe bağlı özellikler > OpenSSH İstemcisi).");
        var anahtar = S(a, "anahtar") ?? "";
        var sunucu = (S(a, "sunucu") ?? "").Trim();
        var kullanici = (S(a, "kullanici") ?? "").Trim();
        if (!Anahtarlar().Contains(anahtar)) return (false, "Önce bir SSH anahtarı seçin ya da oluşturun.");
        if (!Regex.IsMatch(sunucu, @"^[A-Za-z0-9.-]+$") || !Regex.IsMatch(kullanici, @"^[a-z_][a-z0-9_-]*$")) return (false, "Sunucu ya da kullanıcı adı geçersiz.");
        if (Ssh.PortDinleniyor(_ayar.PanelYerel)) return (false, $"{_ayar.PanelYerel} portu zaten kullanımda (başka bir tünel açık olabilir).");
        _ayar.SshAnahtari = anahtar; _ayar.Sunucu = sunucu; _ayar.Kullanici = kullanici;
        try { _ayar.Kaydet(); } catch { }
        var parola = S(a, "parola") ?? "";
        var ortam = new Dictionary<string, string?>();
        if (parola.Length > 0) Ssh.AskpassOrtami(ortam, Ssh.AskpassKopyasiHazirla(), parola);
        ParolaAyarla(parola);
        Olay("gunluk", new { metin = $"Bağlanılıyor: {kullanici}@{sunucu} …" });
        try { _tunel.Baslat(Ssh.SshYolu, Ssh.TunelArgumanlari(_ayar), ortam); }
        catch (Exception ex) { ParolaAyarla(null); return (false, "Tünel başlatılamadı: " + ex.Message); }
        _izleyici.Start();
        Olay("baglanti", new { durum = "baglaniyor" });
        return (true, null);
    }

    private void BaglantiyiKes()
    {
        _tunel.Durdur(); ParolaAyarla(null); _izleyici.Stop(); _baglandiMi = false;
        _panel.BaglantiKesildi(); _sistem.BaglantiKesildi(); GomuluGizle();
        Olay("gunluk", new { metin = "Bağlantı kesildi." });
        Olay("baglanti", new { durum = "kapali" });
    }

    private void TunelDurumuGuncelle()
    {
        if (!_tunel.Calisiyor) return;
        var acik = Ssh.PortDinleniyor(_ayar.PanelYerel, 250);
        if (acik && !_baglandiMi) { _baglandiMi = true; Olay("gunluk", new { metin = "Bağlandı. Panel: http://localhost:" + _ayar.PanelYerel }); Olay("baglanti", new { durum = "bagli" }); }
        else if (!acik && _baglandiMi) { _baglandiMi = false; Olay("gunluk", new { metin = "Bağlantı koptu gibi görünüyor (port kapandı)." }); Olay("baglanti", new { durum = "baglaniyor" }); }
    }

    private void TunelKapandi()
    {
        _izleyici.Stop();
        Olay("gunluk", new { metin = _baglandiMi ? "Tünel kapandı (bağlantı koptu). Yeniden bağlanın." : "Bağlanılamadı: parola ya da anahtar yanlış olabilir, ya da açık anahtar sunucuya eklenmemiş." });
        _baglandiMi = false; ParolaAyarla(null);
        _panel.BaglantiKesildi(); _sistem.BaglantiKesildi(); GomuluGizle();
        Olay("baglanti", new { durum = "kapali" });
    }

    private async Task<object> AnahtarOlusturAsync()
    {
        if (!File.Exists(Ssh.KeygenYolu)) throw new InvalidOperationException("Windows OpenSSH istemcisi yok.");
        Directory.CreateDirectory(Ssh.SshKlasoru);
        var ad = (_ayar.AnahtarOneki.Length > 0 ? _ayar.AnahtarOneki : "konsol_") + Regex.Replace(Environment.MachineName.ToLowerInvariant(), "[^a-z0-9]", "");
        var yol = Path.Combine(Ssh.SshKlasoru, ad);
        if (File.Exists(yol)) return new { yol, mesaj = "Bu bilgisayar için anahtar zaten var." };
        using var surec = Process.Start(new ProcessStartInfo(Ssh.KeygenYolu) { UseShellExecute = true, ArgumentList = { "-t", "ed25519", "-f", yol, "-C", ad } });
        if (surec != null) await surec.WaitForExitAsync();
        if (!File.Exists(yol + ".pub")) return new { yol = "", mesaj = "Anahtar oluşturulmadı (iptal edilmiş olabilir)." };
        try { Clipboard.SetText(File.ReadAllText(yol + ".pub").Trim()); } catch { }
        return new { yol, mesaj = "Anahtar oluşturuldu; AÇIK anahtar panoya kopyalandı. Sunucu yöneticisine iletin." };
    }

    private bool AcikAnahtariKopyala(string? yol)
    {
        if (yol == null || !Anahtarlar().Contains(yol) || !File.Exists(yol + ".pub")) return false;
        try { Clipboard.SetText(File.ReadAllText(yol + ".pub").Trim()); return true; } catch { return false; }
    }

    // ------------------------------------------------------------------ Durum ve uzak işler
    private string? Parola(string? arayuzden) => string.IsNullOrEmpty(arayuzden) ? _sshParolasi : arayuzden;

    /// <summary>Tek sunucunun durumu: arayüz iki sunucuyu ayrı sorar, hangisi önce gelirse hemen gösterir.
    /// Yedek sunucu genelde yerel ağdadır: yanıt vermiyorsa 5 sn'de vazgeçilir.</summary>
    private async Task<object> DurumTekAsync(bool yedek, string? parola)
    {
        if (_ayar.SshAnahtari.Length == 0 || !File.Exists(_ayar.SshAnahtari)) return new { veri = (object?)null, hata = "SSH anahtarı seçilmemiş (Bağlantı sayfası)." };
        var komut = yedek ? _ayar.Komutlar.YedekDurum : _ayar.Komutlar.Durum;
        var sunucu = yedek ? _ayar.YedekSunucu : _ayar.Sunucu;
        if (sunucu.Length == 0 || komut.Length == 0) return new { veri = (object?)null, hata = "tanımlı değil (ayar dosyası)" };
        var c = new System.Text.StringBuilder();
        var kod = await Uzak.CalistirAsync(_ayar.SshAnahtari, _ayar.Kullanici, sunucu, komut, Parola(parola), x => { lock (c) c.AppendLine(x); }, yedek ? 60 : 45, yedek ? 5 : 12);
        var j = kod == 0 ? Uzak.JsonBul(c.ToString()) : null;
        if (!string.IsNullOrEmpty(parola) && j is not null) ParolaAyarla(parola);   // doğrulanan parola oturumda kalır
        return new { veri = j, hata = j is null ? Ozet(kod, c.ToString()) : null };
    }

    private static string Ozet(int kod, string cikti)
    {
        var s = cikti.Trim();
        if (s.Contains("Permission denied")) return "Anahtar kabul edilmedi (parola ya da anahtar).";
        if (kod == -2 || s.Contains("timed out")) return "Zaman aşımı – sunucuya ulaşılamıyor.";
        if (s.Contains("No route") || s.Contains("refused") || s.Contains("unreachable")) return "Sunucuya ulaşılamıyor.";
        return s.Length == 0 ? $"Ulaşılamıyor (kod {kod})." : (s.Length > 200 ? s[..200] + "…" : s);
    }

    private async Task<object> SiteleriOkuAsync()
    {
        var gorevler = _ayar.Siteler.Where(s => Uri.TryCreate(s.Adres, UriKind.Absolute, out var u) && (u.Scheme == "https" || u.Scheme == "http")).Select(async s =>
        {
            var sw = Stopwatch.StartNew();
            try
            {
                using var y = await _http.GetAsync(s.Adres, HttpCompletionOption.ResponseHeadersRead);
                return new { ad = s.Ad, kod = (int)y.StatusCode, ms = (int)sw.ElapsedMilliseconds };
            }
            catch { return new { ad = s.Ad, kod = 0, ms = (int)sw.ElapsedMilliseconds }; }
        });
        return await Task.WhenAll(gorevler);
    }

    private object IsBaslat(JsonElement a)
    {
        var ad = S(a, "ad") ?? "";
        if (IsBul(ad) is not { } i) throw new InvalidOperationException("izinsiz iş");
        if (i.Onay != null && S(a, "onay") != i.Onay) throw new InvalidOperationException("onay kelimesi eksik");
        if (i.Komut.Length == 0) throw new InvalidOperationException("Bu işin komutu ayar dosyasında tanımlı değil.");
        if ((i.Yedek ? _ayar.YedekSunucu : _ayar.Sunucu).Length == 0) throw new InvalidOperationException("Sunucu adresi ayar dosyasında tanımlı değil.");
        if (_isSuruyor) throw new InvalidOperationException("Başka bir işlem sürüyor.");
        if (_ayar.SshAnahtari.Length == 0) throw new InvalidOperationException("Önce Bağlantı sayfasında SSH anahtarı seçin.");
        var isId = Guid.NewGuid().ToString("N")[..8];
        var sunucu = i.Yedek ? _ayar.YedekSunucu : _ayar.Sunucu;
        var parola = Parola(S(a, "parola"));
        _isSuruyor = true;
        _ = Task.Run(async () =>
        {
            int kod;
            try { kod = await Uzak.CalistirAsync(_ayar.SshAnahtari, _ayar.Kullanici, sunucu, i.Komut, parola, s => Olay("isSatir", new { isId, metin = s })); }
            catch (Exception ex) { Olay("isSatir", new { isId, metin = "HATA: " + ex.Message }); kod = -1; }
            finally { _isSuruyor = false; }
            Olay("isBitti", new { isId, kod });
        });
        return new { isId, baslik = i.Baslik, hedef = i.Yedek ? _ayar.YedekEtiket : _ayar.AnaEtiket, sunucu };
    }

    // ------------------------------------------------------------------ Gömülü sayfalar (yönetim paneli, Netdata)
    private WebSayfa? GomuluAcik() => _panel.Visible ? _panel : _sistem.Visible ? _sistem : null;

    private void GomuluGizle() { _panel.Visible = false; _sistem.Visible = false; }

    private async void Gomulu(JsonElement a)
    {
        var hedef = S(a, "hedef");
        var sayfa = hedef switch { "panel" => _panel, "sistem" => _sistem, _ => null };
        if (sayfa == null || !_baglandiMi) { GomuluGizle(); return; }
        if (a.TryGetProperty("alan", out var r))
        {
            int D(string n) => (int)Math.Round(r.GetProperty(n).GetDouble());
            sayfa.Bounds = new Rectangle(D("x"), D("y"), Math.Max(10, D("w")), Math.Max(10, D("h")));
        }
        (sayfa == _panel ? _sistem : _panel).Visible = false;
        sayfa.Visible = true; sayfa.BringToFront();
        await sayfa.AcAsync();
    }

    private void TarayicidaAc(string? hedef)
    {
        var adres = hedef == "sistem" ? $"http://localhost:{_ayar.NetdataPort}" : $"http://localhost:{_ayar.PanelYerel}";
        try { Process.Start(new ProcessStartInfo(adres) { UseShellExecute = true }); } catch { }
    }

    // ------------------------------------------------------------------ Sürüm yayınla
    private string? UrunKlasoru(string urun) => _ayar.Urunler.FirstOrDefault(u => u.Kod == urun)?.Klasor is { Length: > 0 } k ? k : null;

    private object YayinUrun(string urun)
    {
        if (UrunKlasoru(urun) is { } k && Directory.Exists(k)) _ayar.PaketKlasoru = k;
        return new { klasor = _ayar.PaketKlasoru, dosya = Yayin.EnSonPaket(_ayar.PaketKlasoru) ?? "", imzaAnahtari = _ayar.ImzaAnahtari };
    }

    private static async Task<object> YayinBilgiAsync(string yol)
    {
        var surum = Yayin.SurumOku(Path.GetFileName(yol));
        if (!File.Exists(yol)) return new { surum, sha = "", boyut = 0L };
        return new { surum, sha = await Yayin.Sha256Async(yol), boyut = new FileInfo(yol).Length };
    }

    private string DosyaSec(string tur, string? baslangic)
    {
        if (tur == "klasor")
        {
            using var k = new FolderBrowserDialog { InitialDirectory = Directory.Exists(baslangic) ? baslangic! : "", UseDescriptionForTitle = true, Description = "Kurulum paketlerinin klasörü" };
            return k.ShowDialog(this) == DialogResult.OK ? k.SelectedPath : "";
        }
        using var d = new OpenFileDialog
        {
            Filter = tur switch
            {
                "anahtar" => "Anahtar dosyası (*.json)|*.json|Tümü|*.*",
                "betik" => "Betik (*.mjs;*.js;*.cmd;*.bat;*.exe)|*.mjs;*.js;*.cmd;*.bat;*.exe|Tümü|*.*",
                _ => "Kurulum dosyası (*.exe)|*.exe|Tümü|*.*",
            },
            InitialDirectory = tur is "anahtar" or "betik" ? (Path.GetDirectoryName(baslangic ?? "") ?? "") : _ayar.PaketKlasoru,
        };
        return d.ShowDialog(this) == DialogResult.OK ? d.FileName : "";
    }

    private object YayinBaslat(JsonElement a)
    {
        if (_isSuruyor) throw new InvalidOperationException("Başka bir işlem sürüyor.");
        var dosya = (S(a, "dosya") ?? "").Trim(); var urun = (S(a, "urun") ?? "").Trim(); var surum = (S(a, "surum") ?? "").Trim();
        var anahtar = (S(a, "imzaAnahtari") ?? "").Trim(); var imzaParola = S(a, "imzaParola") ?? "";
        var gonder = B(a, "gonder");
        if (_ayar.ImzaBetigi.Length == 0 || !File.Exists(_ayar.ImzaBetigi)) throw new InvalidOperationException("İmza betiği ayar dosyasında tanımlı değil ya da bulunamadı (ImzaBetigi).");
        if (_ayar.Urunler.Count > 0 && !_ayar.Urunler.Any(u => u.Kod == urun)) throw new InvalidOperationException("Ürün ayar dosyasındaki listede yok.");
        if (!File.Exists(dosya)) throw new InvalidOperationException("Kurulum dosyası bulunamadı.");
        if (!Regex.IsMatch(surum, @"^\d+(\.\d+){1,3}$")) throw new InvalidOperationException("Sürüm noktalı sayılardan oluşmalı (örn. 1.3.40).");
        if (!Regex.IsMatch(urun, "^[a-z0-9-]{1,64}$")) throw new InvalidOperationException("Ürün kodu küçük harf, rakam ve tire içermeli.");
        if (!File.Exists(anahtar)) throw new InvalidOperationException("İmza anahtarı dosyası bulunamadı.");
        if (imzaParola.Length == 0) throw new InvalidOperationException("İmza parolasını girin.");
        if (gonder && _ayar.SshAnahtari.Length == 0) throw new InvalidOperationException("Sunucuya göndermek için Bağlantı sayfasında SSH anahtarı seçin.");
        _ayar.ImzaAnahtari = anahtar;
        try { _ayar.Kaydet(); } catch { }
        var sshParola = gonder ? Parola(S(a, "sshParola")) : null;
        var args = Yayin.BetikArgumanlari(gonder, _ayar, urun, surum, dosya, (S(a, "not") ?? "").Trim(), B(a, "zorunlu"), (S(a, "asgari") ?? "").Trim());
        var isId = Guid.NewGuid().ToString("N")[..8];
        _isSuruyor = true;
        _ = Task.Run(async () =>
        {
            var kod = -1;
            void Y(string s) => Olay("isSatir", new { isId, metin = s });
            try
            {
                if (gonder)
                {
                    Y("Sunucu girişi denetleniyor…");
                    var (tamam, mesaj) = await Ssh.OnKontrolAsync(_ayar, sshParola);
                    Y(mesaj);
                    if (!tamam) { Y("İmza yapılmadı, hiçbir şey gönderilmedi."); return; }
                    if (!string.IsNullOrEmpty(sshParola)) BeginInvoke(() => ParolaAyarla(sshParola));
                }
                kod = await Yayin.BetikCalistirAsync(_ayar.ImzaBetigi, args, imzaParola, sshParola, Y);
                Y(kod == 0 ? (gonder ? "TAMAM – imzalandı ve sunucuya gönderildi." : "TAMAM – imzalandı.") : $"HATA (çıkış kodu {kod}).");
            }
            catch (Exception ex) { Y("HATA: " + ex.Message); }
            finally { _isSuruyor = false; Olay("isBitti", new { isId, kod }); }
        });
        return new { isId, baslik = gonder ? $"{urun} {surum} – imzala ve gönder" : $"{urun} {surum} – imzala", hedef = gonder ? _ayar.AnaEtiket : "Bu bilgisayar", sunucu = _ayar.Sunucu };
    }

    // ------------------------------------------------------------------ --uitest: arayüz + köprü + engeller (sunucuya bağlanmaz)
    internal static int UiTest()
    {
        var rapor = new System.Text.StringBuilder(); var hata = 0;
        void Kontrol(string ad, bool ok) { rapor.AppendLine((ok ? "GEÇTİ " : "KALDI ") + ad); if (!ok) hata++; }
        ApplicationConfiguration.Initialize();
        var f = new KabukForm { Opacity = 0.02, ShowInTaskbar = false, StartPosition = FormStartPosition.Manual, Left = 0, Top = 0 };
        async Task<string> Js(string ifade)
        {
            var w = f._ui.CoreWebView2;
            await w.ExecuteScriptAsync("window.__t=undefined;Promise.resolve().then(()=>" + ifade + ").then(v=>window.__t=JSON.stringify(['ok',v]),e=>window.__t=JSON.stringify(['hata',e.message]))");
            for (var i = 0; i < 80; i++)
            {
                var r = await w.ExecuteScriptAsync("window.__t");
                if (r != "null" && r != "undefined") return JsonSerializer.Deserialize<string>(r) ?? "";
                await Task.Delay(100);
            }
            return "zaman aşımı";
        }
        f.Shown += async (_, _) =>
        {
            try
            {
                for (var i = 0; i < 100 && (f._ui.CoreWebView2 == null || await f._ui.CoreWebView2.ExecuteScriptAsync("document.querySelectorAll('.menu-oge').length") is "0" or "null"); i++) await Task.Delay(100);
                var w = f._ui.CoreWebView2!;
                Kontrol("gömülü arayüz yüklendi (7 menü öğesi)", await w.ExecuteScriptAsync("document.querySelectorAll('.menu-oge').length") == "7");
                await Task.Delay(800);
                var ilkKurulum = f._ayar.Sunucu.Length == 0;
                Kontrol(ilkKurulum ? "ilk açılış (sunucu yok): Ayarlar sayfası, giriş penceresi yok" : "açılışta Genel Bakış + giriş penceresi",
                    (await Js("document.querySelector('.sayfa.aktif')?.dataset.id + '|' + !!document.querySelector('#modalZemin.acik .giris-modal')")).Contains(ilkKurulum ? "ayarlar|false" : "genel|true"));
                if (ilkKurulum) { await Js("(girisAc(), 1)"); await Task.Delay(500); }
                Kontrol("giriş penceresi kapatılabilir", (await Js("(document.querySelector('.giris-atla').click(), new Promise(r=>setTimeout(()=>r(!document.querySelector('#modalZemin').classList.contains('acik')),300)))")).Contains("true"));
                Kontrol("köprü yanıt veriyor (baslangic)", (await Js("cagir('baslangic').then(b=>!!b.ayar && Array.isArray(b.anahtarlar))")).Contains("true"));
                Kontrol("bilinmeyen komut reddedilir", (await Js("cagir('rm -rf')")).Contains("bilinmeyen komut"));
                Kontrol("izinsiz uzak iş reddedilir", (await Js("cagir('is',{ad:'bash'})")).Contains("izinsiz"));
                Kontrol("DEVRAL onay kelimesi olmadan reddedilir", (await Js("cagir('is',{ad:'devral',onay:'evet'})")).Contains("onay kelimesi"));
                Kontrol("GERI AL onay kelimesi olmadan reddedilir", (await Js("cagir('is',{ad:'geri'})")).Contains("onay kelimesi"));
                Kontrol("geçersiz sunucu adıyla bağlanılmaz", (await Js("cagir('baglan',{anahtar:'x',sunucu:'a;b',kullanici:'root'})")).Contains("hata"));
                Kontrol("bağlantısızken gömülü sayfa açılmaz", (await Js("cagir('gomulu',{hedef:'panel',alan:{x:0,y:0,w:100,h:100}})")).Contains("ok") && !f._panel.Visible);
                var once = w.Source;
                w.Navigate("https://example.com/"); await Task.Delay(2500);
                Kontrol("arayüz dışına gezinme ENGELLENİR", w.Source == once);
                await Js("(git('ayarlar'), 1)"); await Task.Delay(900);
                Kontrol("ayarlar: sayfa kuruldu (sunucu alanı + 7 komut alanı)", (await Js("!!A.sunucu && Object.keys(A.komut).length")).Contains("7"));
                Kontrol("ayarlar: site satırı eklenip silinebilir", (await Js("(()=>{const n0=document.querySelectorAll('.liste-satir').length;A.siteler.ekle();const n1=document.querySelectorAll('.liste-satir').length;document.querySelectorAll('.liste-satir')[n1-1].querySelector('button[title=Sil]').click();return n1-n0===1&&document.querySelectorAll('.liste-satir').length===n0})()")).Contains("true"));
                Kontrol("ayarlar: geçersiz sunucu kaydedilmez", (await Js("cagir('ayarKaydet',{ayar:{...ayarTopla(),Sunucu:'a.com; rm -rf /'}})")).Contains("geçersiz"));
                Kontrol("ayarlar: komutta satır sonu kaydedilmez", (await Js("cagir('ayarKaydet',{ayar:{...ayarTopla(),Sunucu:'a.com',Komutlar:{Durum:'a\\nb'}}})")).Contains("tek satır"));
                Kontrol("ayarlar: komut metni başlangıç verisinde arayüze gitmez", !(await Js("cagir('baslangic').then(b=>JSON.stringify(b.ayar.Komutlar))")).Contains("/"));
                Kontrol("yayın: eksik dosyada başlamaz", (await Js("cagir('yayinBaslat',{dosya:'C:/yok.exe',urun:'urun1',surum:'1.0.0',imzaAnahtari:'x',imzaParola:'p'})")).Contains("hata"));
                foreach (var sayfa in new[] { "yedek", "baglanti", "yayin", "panel", "sistem", "genel" })
                    Kontrol($"sayfa açılır: {sayfa}", (await Js($"(git('{sayfa}'), document.querySelector('.sayfa.aktif')?.dataset.id)")).Contains(sayfa));
                Kontrol("konsolda betik hatası yok", (await Js("typeof genelCiz")).Contains("function"));
                await Js("(git('yayin'), P.mod.sec('imzala', true), 1)"); await Task.Delay(700);
                f.ClientSize = new Size(1100, 700); await Task.Delay(700);
                Kontrol("seçim vurgusu pencere küçülünce taşmaz", (await Js("(()=>{const s=P.mod.getBoundingClientRect(),k=P.mod.querySelector('.kayan').getBoundingClientRect(),b=P.mod.querySelector('button.secili').getBoundingClientRect();return k.right<=s.right+0.5&&Math.abs(k.left-b.left)<2&&Math.abs(k.width-b.width)<2})()")).Contains("true"));
                if (Environment.GetEnvironmentVariable("KONSOL_EKRAN") is { Length: > 0 } ekran)
                {
                    await Js("(git('genel'), durumOku(true), sitelerOku(), 1)");
                    await Task.Delay(int.TryParse(Environment.GetEnvironmentVariable("KONSOL_EKRAN_SN"), out var sn) ? sn * 1000 : 14000);
                    using var dosya = File.Create(ekran);
                    await w.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, dosya);
                }
            }
            catch (Exception ex) { Kontrol("istisna: " + ex.Message, false); }
            finally { f.Close(); }
        };
        Application.Run(f);
        rapor.AppendLine($"SONUÇ: {hata} hata.");
        File.WriteAllText(Path.Combine(Path.GetTempPath(), "sunucu-konsolu-uitest.txt"), rapor.ToString());
        return hata;
    }

    // ------------------------------------------------------------------ Koyu pencere başlığı (Windows 11)
    [DllImport("dwmapi.dll")] private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

    private void KoyuBaslik()
    {
        try
        {
            var bir = 1; DwmSetWindowAttribute(Handle, 20, ref bir, sizeof(int));          // koyu başlık
            var renk = 0x00190F0B; DwmSetWindowAttribute(Handle, 35, ref renk, sizeof(int)); // başlık rengi (BGR: #0B0F19)
        }
        catch { }
    }
}
