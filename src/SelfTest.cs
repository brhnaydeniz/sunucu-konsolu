using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Text;

namespace SunucuKonsol;

/// <summary>
/// --selftest: arayüzsüz otomatik testler. Gerçek OpenSSH (ssh-keygen) ve sahte bir imza betiğiyle çalışır; GEÇİCİ anahtarlar kullanır,
/// sunucuya, gerçek SSH anahtarına ve gerçek imza betiğine DOKUNMAZ. Çıkış kodu = başarısız test sayısı.
/// </summary>
public static class SelfTest
{
    private static int _gecen, _kalan;
    private static readonly StringBuilder Rapor = new();

    private static void Kontrol(string ad, bool kosul, string ayrinti = "")
    {
        if (kosul) _gecen++; else _kalan++;
        Rapor.AppendLine($"{(kosul ? "GEÇTİ " : "KALDI ")} {ad}{(kosul || ayrinti.Length == 0 ? "" : "  -> " + ayrinti)}");
    }

    private static (int Kod, string Cikti) Calistir(string exe, IEnumerable<string> args, IDictionary<string, string?>? ortam = null, int zamanAsimiMs = 60000)
    {
        var bilgi = new ProcessStartInfo(exe) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8 };
        foreach (var a in args) bilgi.ArgumentList.Add(a);
        if (ortam != null) foreach (var (k, v) in ortam) bilgi.Environment[k] = v;
        using var s = Process.Start(bilgi)!;
        var cikti = new StringBuilder();
        s.OutputDataReceived += (_, e) => { if (e.Data != null) cikti.AppendLine(e.Data); };
        s.ErrorDataReceived += (_, e) => { if (e.Data != null) cikti.AppendLine(e.Data); };
        s.BeginOutputReadLine(); s.BeginErrorReadLine();
        if (!s.WaitForExit(zamanAsimiMs)) { try { s.Kill(true); } catch { } return (-999, cikti.ToString()); }
        s.WaitForExit();
        return (s.ExitCode, cikti.ToString());
    }

    public static int Calistir()
    {
        var gecici = Path.Combine(Path.GetTempPath(), "sk-selftest-" + Guid.NewGuid().ToString("N")[..8]);
        Directory.CreateDirectory(gecici);
        try
        {
            SurumTestleri(gecici);
            AyarVeAnahtarTestleri(gecici);
            SshArgumanTestleri();
            AskpassTestleri(gecici);
            TunelTestleri(gecici);
            ImzaTestleri(gecici);
        }
        catch (Exception ex) { Kontrol("beklenmeyen istisna", false, ex.GetType().Name + ": " + ex.Message); }
        finally { try { Directory.Delete(gecici, true); } catch { } }
        Console.OutputEncoding = Encoding.UTF8;
        Console.WriteLine(Rapor.ToString());
        Console.WriteLine($"SONUÇ: {_gecen} geçti, {_kalan} kaldı.");
        // WinExe'de konsol yoksa sonuç dosyasına da yazılır
        try { File.WriteAllText(Path.Combine(Path.GetTempPath(), "sunucu-konsolu-selftest.txt"), Rapor + $"SONUÇ: {_gecen} geçti, {_kalan} kaldı.{Environment.NewLine}"); } catch { }
        return _kalan;
    }

    private static void SurumTestleri(string gecici)
    {
        Kontrol("sürüm adı: v1.3.40 → 1.3.40", Yayin.SurumOku("Urun_Kurulum_v1.3.40.exe") == "1.3.40");
        Kontrol("sürüm adı: numarasız dosya → boş", Yayin.SurumOku("kurulum.exe") == "");
        Kontrol("sürüm adı: v öneki olmadan (Urun_Kurulum_2.1.31.exe)", Yayin.SurumOku("Urun_Kurulum_2.1.31.exe") == "2.1.31");
        var klasor = Path.Combine(gecici, "paketler");
        Directory.CreateDirectory(klasor);
        foreach (var ad in new[] { "Urun_Kurulum_v1.3.9.exe", "Urun_Kurulum_v1.3.40.exe", "Urun_Kurulum_v1.3.100.exe", "Urun_Kurulum_v1.2.200.exe", "notlar.txt", "Urun_Kurulum_v1.3.40.exe.sig" })
            File.WriteAllText(Path.Combine(klasor, ad), "x");
        Kontrol("en son paket: sayısal karşılaştırma (1.3.100 > 1.3.40 > 1.3.9)", Path.GetFileName(Yayin.EnSonPaket(klasor) ?? "") == "Urun_Kurulum_v1.3.100.exe");
        Kontrol("en son paket: olmayan klasör → null", Yayin.EnSonPaket(Path.Combine(gecici, "yok")) == null);
        Kontrol("en son paket: .exe dışı dosyalar yok sayılır", Yayin.EnSonPaket(klasor)!.EndsWith(".exe"));
    }

    private static void AyarVeAnahtarTestleri(string gecici)
    {
        var yol = Path.Combine(gecici, "ayar", "ayar.json");
        var a = new Ayar { Sunucu = "1.2.3.4", Kullanici = "deneme", PanelYerel = 15000, SshAnahtari = @"C:\x\konsol_a" };
        a.Kaydet(yol);
        var b = Ayar.Yukle(yol);
        Kontrol("ayar: kaydet-yükle gidiş dönüş", b.Sunucu == "1.2.3.4" && b.Kullanici == "deneme" && b.PanelYerel == 15000 && b.SshAnahtari == @"C:\x\konsol_a");
        Kontrol("ayar: dosya yoksa varsayılanlar (sunucu boş, komut yok)", Ayar.Yukle(Path.Combine(gecici, "yok.json")) is { Sunucu: "", Kullanici: "root" } v && v.Komutlar.Devral == "" && v.Siteler.Count == 0);
        File.WriteAllText(Path.Combine(gecici, "bozuk.json"), "{ bozuk json");
        Kontrol("ayar: bozuk dosya varsayılana düşer (çökmez)", Ayar.Yukle(Path.Combine(gecici, "bozuk.json")).Kullanici == "root");
        var json = File.ReadAllText(yol);
        Kontrol("ayar: parola/anahtar içeriği dosyada yok", !json.Contains("PRIVATE KEY", StringComparison.OrdinalIgnoreCase) && !json.Contains("Parola", StringComparison.OrdinalIgnoreCase));

        static Ayar Gecerli() => new() { Sunucu = "sunucu.ornek.com", YedekSunucu = "192.0.2.20", Kullanici = "root", Siteler = { new Site { Ad = "ornek", Adres = "https://ornek.com/" } }, Urunler = { new Urun { Kod = "urun-1", Ad = "Ürün" } }, Komutlar = new Komutlar { Durum = "konsol-durum" } };
        Kontrol("ayar doğrulama: geçerli ayar kabul", Gecerli().Dogrula() == null, Gecerli().Dogrula() ?? "");
        Kontrol("ayar doğrulama: boş ayar (ilk açılış) kabul", new Ayar().Dogrula() == null, new Ayar().Dogrula() ?? "");
        var v6 = Gecerli(); v6.Sunucu = "2001:db8::1";
        Kontrol("ayar doğrulama: IPv6 adresi kabul", v6.Dogrula() == null);
        foreach (var (ad, bozuk) in new (string, Action<Ayar>)[]
        {
            ("sunucuda boşluk/komut", x => x.Sunucu = "a.com; rm -rf /"),
            ("kullanıcı adında büyük harf/boşluk", x => x.Kullanici = "Root x"),
            ("port aralık dışı", x => x.PanelYerel = 70000),
            ("panel ve netdata yerel portu aynı", x => x.NetdataPort = x.PanelYerel),
            ("site adresi http(s) değil", x => x.Siteler[0].Adres = "file:///C:/Windows"),
            ("komutta satır sonu", x => x.Komutlar.Geri = "geri-al --evet\nrm -rf /"),
            ("ürün kodunda büyük harf", x => x.Urunler[0].Kod = "Urun"),
            ("ürün kodu iki kez", x => x.Urunler.Add(new Urun { Kod = "urun-1" })),
            ("olmayan imza betiği", x => x.ImzaBetigi = @"C:\yok\imzala.mjs"),
        })
        {
            var x = Gecerli(); bozuk(x);
            Kontrol($"ayar doğrulama: reddedilir – {ad}", x.Dogrula() != null);
        }
        var t = new Ayar { Sunucu = "  a.com ", Siteler = { new Site(), new Site { Ad = " s ", Adres = " https://s/ " } }, Komutlar = new Komutlar { Durum = " d " } };
        t.Temizle();
        Kontrol("ayar temizleme: boşluk kırpılır, boş satır atılır", t.Sunucu == "a.com" && t.Siteler.Count == 1 && t.Siteler[0].Adres == "https://s/" && t.Komutlar.Durum == "d");

        var ssh = Path.Combine(gecici, "ssh");
        Directory.CreateDirectory(ssh);
        foreach (var ad in new[] { "konsol_pc1", "konsol_pc1.pub", "konsol_pc2", "konsol_pc2.pub", "konsol_eski", "id_ed25519", "id_ed25519.pub", "known_hosts" }) File.WriteAllText(Path.Combine(ssh, ad), "x");
        var liste = Ssh.AnahtarlariListele(ssh, "konsol_").Select(Path.GetFileName).ToList();
        Kontrol("anahtar listesi: önekli ve .pub eşi olan özel anahtarlar", liste.SequenceEqual(new[] { "konsol_pc1", "konsol_pc2" }), string.Join(",", liste));
        var hepsi = Ssh.AnahtarlariListele(ssh).Select(Path.GetFileName).ToList();
        Kontrol("anahtar listesi: önek boşsa .pub eşi olan tüm anahtarlar", hepsi.SequenceEqual(new[] { "id_ed25519", "konsol_pc1", "konsol_pc2" }), string.Join(",", hepsi));
        Kontrol("anahtar listesi: olmayan klasör → boş", Ssh.AnahtarlariListele(Path.Combine(gecici, "yok")).Count == 0);
    }

    private static void SshArgumanTestleri()
    {
        var a = new Ayar { Sunucu = "9.9.9.9", Kullanici = "root", PanelYerel = 18080, PanelUzak = 8080, NetdataPort = 19999, SshAnahtari = @"C:\Users\x\.ssh\konsol_pc" };
        var args = Ssh.TunelArgumanlari(a);
        var tek = string.Join(' ', args);
        Kontrol("tünel: panel yönlendirmesi 18080→8080", tek.Contains("127.0.0.1:18080:127.0.0.1:8080"));
        Kontrol("tünel: netdata yönlendirmesi", tek.Contains("127.0.0.1:19999:127.0.0.1:19999"));
        Kontrol("tünel: yalnız yerel adrese bağlanır (127.0.0.1), herkese açık yok", !tek.Contains("0.0.0.0") && !tek.Contains("*:"));
        Kontrol("tünel: yalnızca IdentitiesOnly + belirtilen anahtar", tek.Contains("IdentitiesOnly=yes") && tek.Contains(a.SshAnahtari));
        Kontrol("tünel: koparsa algılanır (ServerAlive) ve yönlendirme başarısızsa çıkar", tek.Contains("ServerAliveInterval=30") && tek.Contains("ExitOnForwardFailure=yes"));
        Kontrol("tünel: son argüman kullanıcı@sunucu", args[^1] == "root@9.9.9.9");

        var ortam = new Dictionary<string, string?>();
        Ssh.AskpassOrtami(ortam, @"C:\k\sk-askpass.exe", "gizli-parola");
        Kontrol("askpass ortamı: yardımcı işareti (OpenSSH soru metnini argüman verir)", ortam[Ssh.AskpassIsareti] == "1");
        Kontrol("askpass ortamı: zorunlu mod ve parola değişkeni", ortam["SSH_ASKPASS_REQUIRE"] == "force" && ortam[Ssh.ParolaDegiskeni] == "gizli-parola" && (ortam["SSH_ASKPASS"] ?? "").EndsWith("sk-askpass.exe"));
        Kontrol("parola komut satırı argümanlarında YOK", !Yayin.BetikArgumanlari(true, a, "urun1", "1.3.40", @"C:\p\x_v1.3.40.exe", "not", true, "1.3.0").Concat(args).Any(x => x.Contains("gizli-parola")));

        var yayin = Yayin.BetikArgumanlari(true, new Ayar { ImzaAnahtari = @"C:\k\a.json", SshAnahtari = @"C:\k\ssh", Sunucu = "9.9.9.9", Kullanici = "root" }, "urun1", "1.3.40", @"C:\p\Urun_Kurulum_v1.3.40.exe", "Not metni", true, "1.3.0");
        var s = string.Join(' ', yayin);
        Kontrol("yayın argümanları: yayinla + sunucu + ssh anahtarı + zorunlu + asgari + not", yayin[0] == "yayinla" && s.Contains("--sunucu root@9.9.9.9") && s.Contains("--ssh-anahtar") && s.Contains("--zorunlu") && s.Contains("--asgari 1.3.0") && s.Contains("--not Not metni"));
        var yalniz = Yayin.BetikArgumanlari(false, new Ayar { ImzaAnahtari = @"C:\k\a.json" }, "urun1", "1.3.40", @"C:\p\a.exe", "", false, "");
        Kontrol("yayın argümanları: yalnız imzala → sunucu/ssh argümanı yok", yalniz[0] == "imzala" && !yalniz.Contains("--sunucu") && !yalniz.Contains("--zorunlu") && !yalniz.Contains("--not"));
    }

    private static void AskpassTestleri(string gecici)
    {
        var exe = Environment.ProcessPath!;
        var (kod, cikti) = Calistir(exe, new[] { "--askpass" }, new Dictionary<string, string?> { [Ssh.ParolaDegiskeni] = "p@rola ğüşiöç 123" });
        Kontrol("askpass modu: parolayı (Türkçe karakterli) standart çıktıya yazar", kod == 0 && cikti.TrimEnd('\r', '\n') == "p@rola ğüşiöç 123", cikti);
        var (kodSoru, ciktiSoru) = Calistir(exe, new[] { "Enter passphrase for key \"x\":" }, new Dictionary<string, string?> { [Ssh.ParolaDegiskeni] = "soru-metniyle", [Ssh.AskpassIsareti] = "1" });
        Kontrol("askpass modu: OpenSSH biçimi (ilk argüman soru metni, işaret ortamda) arayüz AÇMADAN parolayı yazar", kodSoru == 0 && ciktiSoru.TrimEnd('\r', '\n') == "soru-metniyle", ciktiSoru);
        var (bos, _) = Calistir(exe, new[] { "--askpass" }, new Dictionary<string, string?> { [Ssh.ParolaDegiskeni] = "" });
        Kontrol("askpass modu: parola yoksa hata kodu (boş parola vermez)", bos != 0);

        // GERÇEK OpenSSH: parolalı geçici anahtar, ssh-keygen -y parolayı SSH_ASKPASS ile ister
        if (!File.Exists(Ssh.KeygenYolu)) { Kontrol("OpenSSH ssh-keygen bulundu", false, Ssh.KeygenYolu); return; }
        var anahtar = Path.Combine(gecici, "konsol_test");
        var (k0, c0) = Calistir(Ssh.KeygenYolu, new[] { "-t", "ed25519", "-N", "dogru-parola-123", "-f", anahtar, "-q", "-C", "selftest" });
        Kontrol("gerçek OpenSSH: parolalı geçici anahtar üretildi", k0 == 0 && File.Exists(anahtar), c0);
        if (k0 != 0) return;

        var ortam = new Dictionary<string, string?>();
        Ssh.AskpassOrtami(ortam, Ssh.AskpassKopyasiHazirla(), "dogru-parola-123");
        var (k1, c1) = Calistir(Ssh.KeygenYolu, new[] { "-y", "-f", anahtar }, ortam, 30000);
        Kontrol("gerçek OpenSSH: DOĞRU parola SSH_ASKPASS ile verilir, anahtar açılır", k1 == 0 && c1.Contains("ssh-ed25519"), c1);

        var yanlis = new Dictionary<string, string?>();
        Ssh.AskpassOrtami(yanlis, Ssh.AskpassKopyasiHazirla(), "yanlis-parola");
        var (k2, _) = Calistir(Ssh.KeygenYolu, new[] { "-y", "-f", anahtar }, yanlis, 30000);
        Kontrol("gerçek OpenSSH: YANLIŞ parola reddedilir", k2 != 0);
    }

    private static void TunelTestleri(string gecici)
    {
        // Açık/kapalı port algılama
        var dinleyici = new TcpListener(IPAddress.Loopback, 0);
        dinleyici.Start();
        var port = ((IPEndPoint)dinleyici.LocalEndpoint).Port;
        Kontrol("port algılama: dinleyen port → açık", Ssh.PortDinleniyor(port));
        dinleyici.Stop();
        Kontrol("port algılama: kapalı port → kapalı", !Ssh.PortDinleniyor(port));

        // Yaşam döngüsü: sahte "ssh" olarak node ile küçük bir dinleyici betiği
        var tunelPort = BosPort();
        var betik = Path.Combine(gecici, "sahte-ssh.js");
        File.WriteAllText(betik, $"require('net').createServer(()=>{{}}).listen({tunelPort},'127.0.0.1',()=>console.log('dinliyor'));");
        using var t = new Tunel();
        var satirlar = new List<string>();
        t.Satir += satirlar.Add;
        t.Baslat("node", new[] { betik });
        Kontrol("tünel: başlatıldı", t.Calisiyor);
        var acildi = Bekle(() => Ssh.PortDinleniyor(tunelPort), 8000);
        Kontrol("tünel: yerel port açıldı (bağlı durumu algılanır)", acildi, string.Join("|", satirlar));
        var ikinci = false;
        try { t.Baslat("node", new[] { betik }); } catch (InvalidOperationException) { ikinci = true; }
        Kontrol("tünel: ikinci başlatma reddedilir", ikinci);
        t.Durdur();
        var kapandi = Bekle(() => !Ssh.PortDinleniyor(tunelPort), 5000);
        Kontrol("tünel: durdurunca süreç ölür, port kapanır", kapandi && !t.Calisiyor);

        var olen = new Tunel();
        var kapandiOlayi = new ManualResetEventSlim();
        olen.Kapandi += kapandiOlayi.Set;
        olen.Baslat("node", new[] { "-e", "process.exit(3)" });
        Kontrol("tünel: süreç kendiliğinden çıkarsa 'Kapandı' olayı gelir (koptu algılanır)", kapandiOlayi.Wait(8000));
        olen.Dispose();

        var hata = false;
        try { new Tunel().Baslat(Path.Combine(gecici, "olmayan.exe"), Array.Empty<string>()); } catch { hata = true; }
        Kontrol("tünel: olmayan program → istisna (arayüz mesaj gösterebilir)", hata);
    }

    private static void ImzaTestleri(string gecici)
    {
        // Sahte imza betiği: argümanları ve parolanın ortamda olup olmadığını yazar; "hata" ürününde 3 ile çıkar
        var betik = Path.Combine(gecici, "sahte-imza.cmd");
        File.WriteAllText(betik, "@echo off\r\necho ARGS=%*\r\nif defined KONSOL_IMZA_PAROLA (echo PAROLA=var) else (echo PAROLA=yok)\r\necho %* | find \"--urun hata\" >nul && exit /b 3\r\nexit /b 0\r\n");
        var a = new Ayar { ImzaAnahtari = @"C:\k\a.json" };
        var satirlar = new List<string>();
        var k1 = Yayin.BetikCalistirAsync(betik, Yayin.BetikArgumanlari(false, a, "urun1", "9.9.9", @"C:\p\x.exe", "", false, ""), "imza-parolasi-xyz", null, satirlar.Add).GetAwaiter().GetResult();
        var metin = string.Join("|", satirlar);
        Kontrol("imza betiği: çalıştırıldı, argümanlar ulaştı (imzala --urun urun1 --surum 9.9.9)", k1 == 0 && metin.Contains("ARGS=imzala") && metin.Contains("--urun urun1") && metin.Contains("--surum 9.9.9"), metin);
        Kontrol("imza betiği: parola ortam değişkeniyle ULAŞIR", metin.Contains("PAROLA=var"), metin);
        Kontrol("imza betiği: parola argümanlarda YOK", !metin.Contains("imza-parolasi-xyz"), metin);
        var k2 = Yayin.BetikCalistirAsync(betik, Yayin.BetikArgumanlari(false, a, "hata", "1.0.0", @"C:\p\x.exe", "", false, ""), "p", null, _ => { }).GetAwaiter().GetResult();
        Kontrol("imza betiği: çıkış kodu aktarılır (hata → 3)", k2 == 3, k2.ToString());
        var k3 = Yayin.BetikCalistirAsync(Path.Combine(gecici, "yok.exe"), new[] { "imzala" }, "p", null, _ => { }).GetAwaiter().GetResult();
        Kontrol("imza betiği: olmayan betik → hata (çökmez)", k3 != 0);
    }

    private static int BosPort()
    {
        var l = new TcpListener(IPAddress.Loopback, 0);
        l.Start();
        var p = ((IPEndPoint)l.LocalEndpoint).Port;
        l.Stop();
        return p;
    }

    private static bool Bekle(Func<bool> kosul, int ms)
    {
        var bitis = Environment.TickCount64 + ms;
        while (Environment.TickCount64 < bitis) { if (kosul()) return true; Thread.Sleep(150); }
        return kosul();
    }
}
