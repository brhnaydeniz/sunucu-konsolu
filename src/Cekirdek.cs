using System.Diagnostics;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SunucuKonsol;

/// <summary>Bir izlenen site (Genel Bakış'ta HTTP yanıt süresi gösterilir).</summary>
public sealed class Site { public string Ad { get; set; } = ""; public string Adres { get; set; } = ""; }

/// <summary>Sürüm Yayınla sayfasındaki bir ürün: kodu, görünen adı ve kurulum paketlerinin klasörü.</summary>
public sealed class Urun { public string Kod { get; set; } = ""; public string Ad { get; set; } = ""; public string Klasor { get; set; } = ""; }

/// <summary>
/// Sunucularda çalıştırılacak SABİT komutlar. Yalnız bu yerel ayar dosyasından gelir; arayüzden gelen hiçbir değer
/// komut satırına girmez. Boş bırakılan komutun düğmesi gizlenir. Çıktı biçimi: ornekler/konsol-durum.sh.
/// </summary>
public sealed class Komutlar
{
    public string Durum { get; set; } = "";          // ana sunucu: tek satır JSON
    public string YedekDurum { get; set; } = "";     // yedek sunucu: tek satır JSON (yedek_sunucu nesnesiyle)
    public string Esitle { get; set; } = "";         // yedek sunucuda: eşitlemeyi şimdi başlat
    public string DevralKuru { get; set; } = "";     // yedek sunucuda: devralma kuru denemesi
    public string Devral { get; set; } = "";         // yedek sunucuda: canlı hizmeti devral
    public string GeriKuru { get; set; } = "";       // ana sunucuda: geri dönüş kuru denemesi
    public string Geri { get; set; } = "";           // ana sunucuda: canlı hizmeti geri al
}

/// <summary>Kalıcı ayarlar (%APPDATA%\SunucuKonsol\ayar.json). Parola ve anahtar içeriği ASLA burada tutulmaz.</summary>
public sealed class Ayar
{
    public string Sunucu { get; set; } = "";
    /// <summary>Yedek sunucu (isteğe bağlı); boşsa yedek bölümleri "tanımlı değil" gösterir.</summary>
    public string YedekSunucu { get; set; } = "";
    public string Kullanici { get; set; } = "root";
    public int PanelUzak { get; set; } = 8080;
    public int PanelYerel { get; set; } = 18080;
    public int NetdataPort { get; set; } = 19999;
    public string PanelAdi { get; set; } = "Yönetim Paneli";
    public string AnaEtiket { get; set; } = "Ana sunucu";
    public string AnaAltEtiket { get; set; } = "";
    public string YedekEtiket { get; set; } = "Yedek sunucu";
    public string YedekAltEtiket { get; set; } = "";
    /// <summary>~\.ssh içinde listelenecek anahtarların ad öneki (boşsa .pub eşi olan tüm özel anahtarlar).</summary>
    public string AnahtarOneki { get; set; } = "";
    public string SshAnahtari { get; set; } = "";
    public List<Site> Siteler { get; set; } = new();
    public Komutlar Komutlar { get; set; } = new();
    public List<Urun> Urunler { get; set; } = new();
    /// <summary>Sürüm imzalama/gönderme betiği (.mjs/.js → Node ile, diğerleri doğrudan çalışır). Boşsa Sürüm Yayınla kapalı.</summary>
    public string ImzaBetigi { get; set; } = "";
    public string PaketKlasoru { get; set; } = "";
    public string ImzaAnahtari { get; set; } = "";

    /// <summary>
    /// Ayarlar sayfasından gelen değerleri denetler; ilk hatanın açıklamasını, sorun yoksa null döner.
    /// Komutlar kullanıcının kendi yazdığı sabit metinlerdir; yine de satır sonu ve denetim karakteri kabul edilmez
    /// (tek bir SSH komut satırına gider).
    /// </summary>
    public string? Dogrula()
    {
        static bool Adres(string s) => Regex.IsMatch(s, @"^[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$") || Regex.IsMatch(s, @"^[0-9A-Fa-f:]{2,39}$");
        if (Sunucu.Length > 0 && !Adres(Sunucu)) return "Ana sunucu adresi geçersiz (alan adı ya da IP olmalı).";
        if (YedekSunucu.Length > 0 && !Adres(YedekSunucu)) return "Yedek sunucu adresi geçersiz.";
        if (!Regex.IsMatch(Kullanici, @"^[a-z_][a-z0-9_-]{0,31}$")) return "SSH kullanıcı adı geçersiz (küçük harf, rakam, _ ve -).";
        foreach (var (ad, p) in new[] { ("Panel (sunucu)", PanelUzak), ("Panel (bu bilgisayar)", PanelYerel), ("Netdata", NetdataPort) })
            if (p is < 1 or > 65535) return $"{ad} portu 1–65535 arasında olmalı.";
        if (PanelYerel == NetdataPort) return "Panel ve Netdata için bu bilgisayarda farklı portlar gerekir.";
        foreach (var x in Siteler)
        {
            if (x.Ad.Trim().Length == 0) return "Her sitenin bir adı olmalı.";
            if (!Uri.TryCreate(x.Adres, UriKind.Absolute, out var u) || (u.Scheme != "https" && u.Scheme != "http")) return $"\"{x.Ad}\" sitesinin adresi http:// ya da https:// ile başlamalı.";
        }
        foreach (var (ad, k) in new[] { ("Durum", Komutlar.Durum), ("Yedek durum", Komutlar.YedekDurum), ("Eşitle", Komutlar.Esitle), ("Devral – kuru", Komutlar.DevralKuru), ("Devral", Komutlar.Devral), ("Geri – kuru", Komutlar.GeriKuru), ("Geri", Komutlar.Geri) })
            if (k.Any(char.IsControl)) return $"\"{ad}\" komutu tek satır olmalı.";
        var kodlar = new HashSet<string>();
        foreach (var u in Urunler)
        {
            if (!Regex.IsMatch(u.Kod, "^[a-z0-9-]{1,64}$")) return $"Ürün kodu \"{u.Kod}\" geçersiz (küçük harf, rakam ve tire).";
            if (!kodlar.Add(u.Kod)) return $"Ürün kodu \"{u.Kod}\" iki kez yazılmış.";
        }
        if (AnahtarOneki.Length > 0 && !Regex.IsMatch(AnahtarOneki, @"^[A-Za-z0-9_.-]{1,32}$")) return "Anahtar öneki yalnız harf, rakam, _ . - içerebilir.";
        if (ImzaBetigi.Length > 0 && !File.Exists(ImzaBetigi)) return "İmza betiği dosyası bulunamadı.";
        return null;
    }

    /// <summary>Boşlukları kırpar, boş satırları atar.</summary>
    public void Temizle()
    {
        Sunucu = Sunucu.Trim(); YedekSunucu = YedekSunucu.Trim(); Kullanici = Kullanici.Trim(); AnahtarOneki = AnahtarOneki.Trim();
        ImzaBetigi = ImzaBetigi.Trim(); ImzaAnahtari = ImzaAnahtari.Trim(); PaketKlasoru = PaketKlasoru.Trim();
        Siteler = Siteler.Where(x => x.Ad.Trim().Length + x.Adres.Trim().Length > 0).Select(x => new Site { Ad = x.Ad.Trim(), Adres = x.Adres.Trim() }).ToList();
        Urunler = Urunler.Where(x => x.Kod.Trim().Length + x.Ad.Trim().Length + x.Klasor.Trim().Length > 0).Select(x => new Urun { Kod = x.Kod.Trim(), Ad = x.Ad.Trim(), Klasor = x.Klasor.Trim() }).ToList();
        var k = Komutlar;
        Komutlar = new Komutlar { Durum = k.Durum.Trim(), YedekDurum = k.YedekDurum.Trim(), Esitle = k.Esitle.Trim(), DevralKuru = k.DevralKuru.Trim(), Devral = k.Devral.Trim(), GeriKuru = k.GeriKuru.Trim(), Geri = k.Geri.Trim() };
    }

    public static string VarsayilanYol => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "SunucuKonsol", "ayar.json");

    public static Ayar Yukle(string? yol = null)
    {
        yol ??= VarsayilanYol;
        try
        {
            if (File.Exists(yol)) return JsonSerializer.Deserialize<Ayar>(File.ReadAllText(yol)) ?? new Ayar();
        }
        catch { }
        return new Ayar();
    }

    public void Kaydet(string? yol = null)
    {
        yol ??= VarsayilanYol;
        Directory.CreateDirectory(Path.GetDirectoryName(yol)!);
        File.WriteAllText(yol, JsonSerializer.Serialize(this, new JsonSerializerOptions { WriteIndented = true }));
    }
}

/// <summary>SSH yardımcıları: argüman kurma, anahtar listeleme, parola için SSH_ASKPASS ortamı. Parola komut satırına ASLA yazılmaz.</summary>
public static class Ssh
{
    public const string ParolaDegiskeni = "KONSOL_PAROLA";
    /// <summary>OpenSSH yardımcıyı `program.exe "<soru metni>"` diye çağırır (ilk argüman bir bayrak değildir); bu değişken yardımcı modunu belirler.</summary>
    public const string AskpassIsareti = "KONSOL_ASKPASS";

    public static string SshYolu => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "System32", "OpenSSH", "ssh.exe");
    public static string KeygenYolu => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "System32", "OpenSSH", "ssh-keygen.exe");
    public static string SshKlasoru => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".ssh");

    /// <summary>~\.ssh içindeki ÖZEL anahtar dosyaları: ad önekiyle başlayan ve yanında .pub eşi olanlar (.pub'ın kendisi değil).</summary>
    public static List<string> AnahtarlariListele(string? klasor = null, string onek = "")
    {
        klasor ??= SshKlasoru;
        if (!Directory.Exists(klasor)) return new List<string>();
        return Directory.EnumerateFiles(klasor, onek + "*")
            .Where(f => !f.EndsWith(".pub", StringComparison.OrdinalIgnoreCase) && File.Exists(f + ".pub"))
            .OrderBy(f => f, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    /// <summary>Panel ve Netdata için TEK tünel (tek parola sorusu): iki -L yönlendirmesi.</summary>
    public static List<string> TunelArgumanlari(Ayar a)
    {
        return new List<string>
        {
            "-N", "-i", a.SshAnahtari,
            "-o", "IdentitiesOnly=yes", "-o", "ExitOnForwardFailure=yes",
            "-o", "ServerAliveInterval=30", "-o", "ServerAliveCountMax=3",
            "-o", "StrictHostKeyChecking=accept-new",
            "-L", $"127.0.0.1:{a.PanelYerel}:127.0.0.1:{a.PanelUzak}",
            "-L", $"127.0.0.1:{a.NetdataPort}:127.0.0.1:{a.NetdataPort}",
            $"{a.Kullanici}@{a.Sunucu}",
        };
    }

    /// <summary>Alt sürecin ortamını SSH_ASKPASS ile hazırlar: ssh parolayı sormak yerine bu programın --askpass modunu çağırır.</summary>
    public static void AskpassOrtami(IDictionary<string, string?> ortam, string askpassYolu, string parola)
    {
        ortam["SSH_ASKPASS"] = askpassYolu;
        ortam["SSH_ASKPASS_REQUIRE"] = "force";
        ortam["DISPLAY"] = "konsol:0";
        ortam[AskpassIsareti] = "1";
        ortam[ParolaDegiskeni] = parola;
    }

    /// <summary>
    /// Sunucuya göndermeden ÖNCE SSH girişini dener (tünelle aynı seçenekler); nedeni açık bir iletiyle söyler.
    /// </summary>
    public static async Task<(bool Ok, string Mesaj)> OnKontrolAsync(Ayar a, string? parola, string? sshYolu = null, int zamanAsimiSn = 25)
    {
        var bilgi = new ProcessStartInfo(sshYolu ?? SshYolu)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };
        foreach (var x in new[] { "-i", a.SshAnahtari, "-o", "IdentitiesOnly=yes", "-o", $"ConnectTimeout={zamanAsimiSn}", "-o", "StrictHostKeyChecking=accept-new", $"{a.Kullanici}@{a.Sunucu}", "echo", "KONSOL_TAMAM" })
            bilgi.ArgumentList.Add(x);
        if (!string.IsNullOrEmpty(parola))
        {
            var ortam = new Dictionary<string, string?>();
            AskpassOrtami(ortam, AskpassKopyasiHazirla(), parola);
            foreach (var (k, v) in ortam) bilgi.Environment[k] = v;
        }
        using var surec = new Process { StartInfo = bilgi };
        var cikti = new StringBuilder();
        surec.OutputDataReceived += (_, e) => { if (e.Data != null) cikti.AppendLine(e.Data); };
        surec.ErrorDataReceived += (_, e) => { if (e.Data != null) cikti.AppendLine(e.Data); };
        try { surec.Start(); }
        catch (Exception ex) { return (false, "SSH başlatılamadı: " + ex.Message); }
        surec.BeginOutputReadLine();
        surec.BeginErrorReadLine();
        if (!surec.WaitForExit((zamanAsimiSn + 10) * 1000))
        {
            try { surec.Kill(true); } catch { }
            return (false, "Sunucuya bağlanılamadı (zaman aşımı). İnternet bağlantınızı ve sunucu adresini kontrol edin.");
        }
        await Task.Yield();
        var metin = cikti.ToString();
        if (surec.ExitCode == 0 && metin.Contains("KONSOL_TAMAM")) return (true, "Sunucu girişi tamam.");
        if (metin.Contains("Permission denied"))
            return (false, "Sunucu SSH anahtarınızı KABUL ETMEDİ (Permission denied). Olası nedenler: (1) SSH anahtarı PAROLASI yanlış ya da boş yazıldı, (2) bu anahtarın AÇIK kısmı sunucuda kayıtlı değil, (3) yanlış anahtar seçildi. 'Bağlantı' sekmesinde BAĞLAN ile aynı anahtar ve parolayı deneyin; bağlanıyorsa parola doğrudur.");
        if (metin.Contains("timed out") || metin.Contains("Could not resolve") || metin.Contains("Connection refused") || metin.Contains("No route"))
            return (false, "Sunucuya ulaşılamadı: " + metin.Trim());
        return (false, "SSH girişi başarısız: " + metin.Trim());
    }

    public static int BosPortBul()
    {
        var l = new TcpListener(System.Net.IPAddress.Loopback, 0);
        l.Start();
        var p = ((System.Net.IPEndPoint)l.LocalEndpoint).Port;
        l.Stop();
        return p;
    }

    public static bool PortDinleniyor(int port, int beklemeMs = 400)
    {
        try
        {
            using var istemci = new TcpClient();
            return istemci.ConnectAsync("127.0.0.1", port).Wait(beklemeMs) && istemci.Connected;
        }
        catch { return false; }
    }

    /// <summary>
    /// SSH_ASKPASS için çalıştırılabilir yol (boşluk İÇERMEMELİ). Program yolu boşluksuzsa kendisi kullanılır; boşluklu bir klasördeyse
    /// boşluksuz bir klasöre kopyalanır (tek dosyalık yayında yalnız exe, geliştirme derlemesinde exe + yanındaki dosyalar).
    /// </summary>
    public static string AskpassKopyasiHazirla()
    {
        var kendisi = Environment.ProcessPath!;
        if (!kendisi.Contains(' ')) return kendisi;
        var klasor = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SunucuKonsol", "askpass");
        Directory.CreateDirectory(klasor);
        var kaynakKlasor = Path.GetDirectoryName(kendisi)!;
        var tekDosya = string.IsNullOrEmpty(System.Reflection.Assembly.GetExecutingAssembly().Location);
        var dosyalar = tekDosya
            ? new[] { kendisi }
            : Directory.EnumerateFiles(kaynakKlasor).Where(x => !x.EndsWith(".pdb", StringComparison.OrdinalIgnoreCase)).ToArray();
        foreach (var kaynak in dosyalar)
        {
            var hedef = Path.Combine(klasor, Path.GetFileName(kaynak));
            try
            {
                if (!File.Exists(hedef) || new FileInfo(hedef).Length != new FileInfo(kaynak).Length || new FileInfo(hedef).LastWriteTimeUtc != new FileInfo(kaynak).LastWriteTimeUtc)
                {
                    File.Copy(kaynak, hedef, true);
                    File.SetLastWriteTimeUtc(hedef, new FileInfo(kaynak).LastWriteTimeUtc);
                }
            }
            catch { /* çalışan kopya kilitliyse eskisi kullanılır */ }
        }
        var exe = Path.Combine(klasor, Path.GetFileName(kendisi));
        return File.Exists(exe) ? exe : kendisi;
    }

    /// <summary>--askpass modu: ssh'ın istediği parolayı ortam değişkeninden standart çıktıya yazar.</summary>
    public static int AskpassModu()
    {
        var parola = Environment.GetEnvironmentVariable(ParolaDegiskeni) ?? "";
        using var cikti = Console.OpenStandardOutput();
        var bayt = Encoding.UTF8.GetBytes(parola + "\n");
        cikti.Write(bayt, 0, bayt.Length);
        cikti.Flush();
        return parola.Length == 0 ? 1 : 0;
    }
}

/// <summary>Arka planda çalışan SSH tüneli (ya da testte sahte bir süreç): başlat, durum, durdur.</summary>
public sealed class Tunel : IDisposable
{
    private Process? _surec;
    public event Action<string>? Satir;
    public event Action? Kapandi;

    public bool Calisiyor => _surec is { HasExited: false };

    public void Baslat(string exe, IEnumerable<string> argumanlar, IDictionary<string, string?>? ortam = null)
    {
        if (Calisiyor) throw new InvalidOperationException("Tünel zaten çalışıyor.");
        var bilgi = new ProcessStartInfo(exe)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            RedirectStandardInput = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };
        foreach (var a in argumanlar) bilgi.ArgumentList.Add(a);
        if (ortam != null) foreach (var (k, v) in ortam) bilgi.Environment[k] = v;
        var surec = new Process { StartInfo = bilgi, EnableRaisingEvents = true };
        surec.OutputDataReceived += (_, e) => { if (e.Data != null) Satir?.Invoke(e.Data); };
        surec.ErrorDataReceived += (_, e) => { if (e.Data != null) Satir?.Invoke(e.Data); };
        surec.Exited += (_, _) => Kapandi?.Invoke();
        surec.Start();
        surec.BeginOutputReadLine();
        surec.BeginErrorReadLine();
        _surec = surec;
    }

    public void Durdur()
    {
        var s = _surec;
        _surec = null;
        if (s == null) return;
        try { if (!s.HasExited) { s.Kill(true); s.WaitForExit(3000); } } catch { }
        s.Dispose();
    }

    public void Dispose() => Durdur();
}

/// <summary>Sürüm yayınlama yardımcıları. İmza/gönderme işi ayardaki harici betiğe aittir; burası yalnız çağırır.
/// Argümanlar: imzala|yayinla --anahtar --urun --surum --dosya [--zorunlu] [--asgari] [--not] [--sunucu kullanici@sunucu --ssh-anahtar];
/// imza parolası KONSOL_IMZA_PAROLA ortam değişkeninde, SSH parolası (varsa) SSH_ASKPASS ortamıyla gelir. Çıkış kodu 0 = başarılı.</summary>
public static class Yayin
{
    private static readonly Regex SurumDeseni = new(@"(?<![\d.])v?(\d+)\.(\d+)\.(\d+)", RegexOptions.Compiled | RegexOptions.IgnoreCase);

    public static string SurumOku(string dosyaAdi)
    {
        var m = SurumDeseni.Match(dosyaAdi);
        return m.Success ? $"{m.Groups[1].Value}.{m.Groups[2].Value}.{m.Groups[3].Value}" : "";
    }

    public static string? EnSonPaket(string klasor)
    {
        if (!Directory.Exists(klasor)) return null;
        string? enIyi = null;
        (int, int, int) enIyiSurum = (-1, -1, -1);
        foreach (var yol in Directory.EnumerateFiles(klasor, "*.exe"))
        {
            var m = SurumDeseni.Match(Path.GetFileName(yol));
            if (!m.Success) continue;
            var s = (int.Parse(m.Groups[1].Value), int.Parse(m.Groups[2].Value), int.Parse(m.Groups[3].Value));
            if (s.CompareTo(enIyiSurum) > 0) { enIyiSurum = s; enIyi = yol; }
        }
        return enIyi;
    }

    /// <summary>Exe'nin bulunduğu klasör (tek dosya yayında AppContext.BaseDirectory güvenilir değil).</summary>
    public static string ExeKlasoru => Path.GetDirectoryName(Environment.ProcessPath) ?? AppContext.BaseDirectory;

    /// <summary>Taşınabilir paketteki Node.js (araclar/node/node.exe) varsa o, yoksa PATH'teki "node".</summary>
    public static string NodeYolu()
    {
        var yerel = Path.Combine(ExeKlasoru, "araclar", "node", "node.exe");
        return File.Exists(yerel) ? yerel : "node";
    }

    public static async Task<string> Sha256Async(string yol)
    {
        await using var akis = File.OpenRead(yol);
        return Convert.ToHexString(await SHA256.HashDataAsync(akis)).ToLowerInvariant();
    }

    /// <summary>imzala ya da yayinla argümanları (betiğe geçen liste). Parola burada YOK (ortam değişkeniyle gider).</summary>
    public static List<string> BetikArgumanlari(bool sunucuyaGonder, Ayar a, string urun, string surum, string dosya, string not, bool zorunlu, string asgari)
    {
        var args = new List<string> { sunucuyaGonder ? "yayinla" : "imzala", "--anahtar", a.ImzaAnahtari, "--urun", urun, "--surum", surum, "--dosya", dosya };
        if (zorunlu) args.Add("--zorunlu");
        if (asgari.Length > 0) { args.Add("--asgari"); args.Add(asgari); }
        if (not.Length > 0) { args.Add("--not"); args.Add(not); }
        if (sunucuyaGonder)
        {
            args.Add("--sunucu"); args.Add($"{a.Kullanici}@{a.Sunucu}");
            if (a.SshAnahtari.Length > 0) { args.Add("--ssh-anahtar"); args.Add(a.SshAnahtari); }
        }
        return args;
    }

    /// <summary>Betiği çalıştırır; imza parolası ve (varsa) SSH parolası yalnız alt sürecin ortamına yazılır.</summary>
    public static async Task<int> BetikCalistirAsync(string betik, IEnumerable<string> betikArgumanlari, string imzaParolasi, string? sshParolasi, Action<string> satir, IDictionary<string, string?>? ekOrtam = null)
    {
        var node = betik.EndsWith(".mjs", StringComparison.OrdinalIgnoreCase) || betik.EndsWith(".js", StringComparison.OrdinalIgnoreCase);
        var bilgi = new ProcessStartInfo(node ? NodeYolu() : betik)
        {
            WorkingDirectory = Path.GetDirectoryName(betik) ?? ExeKlasoru,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };
        if (node) bilgi.ArgumentList.Add(betik);
        foreach (var a in betikArgumanlari) bilgi.ArgumentList.Add(a);
        bilgi.Environment["KONSOL_IMZA_PAROLA"] = imzaParolasi;
        if (!string.IsNullOrEmpty(sshParolasi))
        {
            var ortam = new Dictionary<string, string?>();
            Ssh.AskpassOrtami(ortam, Ssh.AskpassKopyasiHazirla(), sshParolasi);
            foreach (var (k, v) in ortam) bilgi.Environment[k] = v;
        }
        if (ekOrtam != null) foreach (var (k, v) in ekOrtam) bilgi.Environment[k] = v;
        using var surec = new Process { StartInfo = bilgi };
        surec.OutputDataReceived += (_, e) => { if (e.Data != null) satir(e.Data); };
        surec.ErrorDataReceived += (_, e) => { if (e.Data != null) satir(e.Data); };
        try { surec.Start(); }
        catch (Exception ex)
        {
            satir("İmza betiği başlatılamadı: " + ex.Message + (node ? " (araclar/node/node.exe ya da PATH'te Node.js gerekir.)" : ""));
            return -1;
        }
        surec.BeginOutputReadLine();
        surec.BeginErrorReadLine();
        await surec.WaitForExitAsync();
        return surec.ExitCode;
    }
}

/// <summary>
/// Uzak komut: Windows OpenSSH ile SABİT komut çalıştırır (kullanıcı girdisi komuta girmez). Parola yalnız SSH_ASKPASS ortamıyla.
/// </summary>
public static class Uzak
{
    public static List<string> Argumanlar(string anahtar, string kullanici, string sunucu, string komut, int baglantiSn = 12) => new()
    {
        "-T", "-i", anahtar, "-o", "IdentitiesOnly=yes", "-o", $"ConnectTimeout={baglantiSn}",
        "-o", "StrictHostKeyChecking=accept-new", "-o", "ServerAliveInterval=15", "-o", "ServerAliveCountMax=4",
        $"{kullanici}@{sunucu}", komut,
    };

    /// <summary>Komutu çalıştırır; her çıktı satırı <paramref name="satir"/>'a gider. Dönüş: çıkış kodu (-1 başlatılamadı, -2 zaman aşımı).</summary>
    public static async Task<int> CalistirAsync(string anahtar, string kullanici, string sunucu, string komut, string? parola,
        Action<string> satir, int zamanAsimiSn = 0, int baglantiSn = 12)
    {
        var bilgi = new ProcessStartInfo(Ssh.SshYolu)
        {
            UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = true,
            StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8,
        };
        // Parola yoksa BatchMode: SSH görünmez konsolda parola bekleyip takılmasın, hemen "Permission denied" desin
        if (string.IsNullOrEmpty(parola)) { bilgi.ArgumentList.Add("-o"); bilgi.ArgumentList.Add("BatchMode=yes"); }
        foreach (var a in Argumanlar(anahtar, kullanici, sunucu, komut, baglantiSn)) bilgi.ArgumentList.Add(a);
        if (!string.IsNullOrEmpty(parola))
        {
            var ortam = new Dictionary<string, string?>();
            Ssh.AskpassOrtami(ortam, Ssh.AskpassKopyasiHazirla(), parola);
            foreach (var (k, v) in ortam) bilgi.Environment[k] = v;
        }
        using var surec = new Process { StartInfo = bilgi };
        surec.OutputDataReceived += (_, e) => { if (e.Data != null) satir(e.Data); };
        surec.ErrorDataReceived += (_, e) => { if (e.Data != null) satir(e.Data); };
        try { surec.Start(); } catch (Exception ex) { satir("SSH başlatılamadı: " + ex.Message); return -1; }
        surec.StandardInput.Close();
        surec.BeginOutputReadLine(); surec.BeginErrorReadLine();
        if (zamanAsimiSn > 0)
        {
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(zamanAsimiSn));
            try { await surec.WaitForExitAsync(cts.Token); }
            catch (OperationCanceledException) { try { surec.Kill(true); } catch { } return -2; }
        }
        else await surec.WaitForExitAsync();
        surec.WaitForExit();   // çıktı akışlarının boşalması
        return surec.ExitCode;
    }

    /// <summary>Komut çıktısındaki son JSON satırını ayrıştırır (öncesinde uyarı satırları olabilir).</summary>
    public static JsonElement? JsonBul(string metin)
    {
        foreach (var s in metin.Split('\n').Reverse())
        {
            var t = s.Trim();
            if (!t.StartsWith('{')) continue;
            try { using var d = JsonDocument.Parse(t); return d.RootElement.Clone(); } catch { }
        }
        return null;
    }
}
