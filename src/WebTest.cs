using System.Net;
using System.Text;

namespace SunucuKonsol;

/// <summary>--webtest: gömülü tarayıcıyı (WebView2) yerel sahte bir sunucuyla sınar; sonuç %TEMP%\\sunucu-konsolu-webtest.txt dosyasına yazılır.</summary>
internal static class WebTest
{
    public static int Calistir()
    {
        var rapor = new StringBuilder();
        var hata = 0;
        void Kontrol(string ad, bool ok) { rapor.AppendLine((ok ? "GEÇTİ " : "KALDI ") + ad); if (!ok) hata++; }

        var l = new HttpListener();
        var port = Ssh.BosPortBul();
        l.Prefixes.Add($"http://localhost:{port}/");
        l.Prefixes.Add($"http://127.0.0.1:{port}/");
        l.Start();
        var istekler = new List<string>();
        _ = Task.Run(async () =>
        {
            while (l.IsListening)
            {
                try
                {
                    var c = await l.GetContextAsync();
                    lock (istekler) istekler.Add(c.Request.Url!.AbsolutePath);
                    var govde = Encoding.UTF8.GetBytes("<html><head><title>KONSOL-TEST</title></head><body>panel</body></html>");
                    c.Response.ContentType = "text/html; charset=utf-8";
                    c.Response.OutputStream.Write(govde, 0, govde.Length);
                    c.Response.Close();
                }
                catch { }
            }
        });

        ApplicationConfiguration.Initialize();
        var form = new Form { Opacity = 0.02, ShowInTaskbar = false, Width = 700, Height = 500, StartPosition = FormStartPosition.Manual, Left = 0, Top = 0 };
        var sayfa = new WebSayfa(() => $"http://localhost:{port}/", () => true) { Dock = DockStyle.Fill };
        form.Controls.Add(sayfa);
        form.Shown += async (_, _) =>
        {
            try
            {
                await sayfa.AcAsync();
                for (var i = 0; i < 60 && sayfa.BaslikOku() != "KONSOL-TEST"; i++) await Task.Delay(250);
                Kontrol("WebView2 çalışıyor ve yerel (localhost) sayfa yüklendi (başlık okundu)", sayfa.BaslikOku() == "KONSOL-TEST");
                Kontrol("sunucu isteği aldı", istekler.Count > 0);
                sayfa.GitDene("https://example.com/");
                await Task.Delay(3000);
                Kontrol("localhost dışına gezinme ENGELLENİR (başlık değişmedi)", sayfa.BaslikOku() == "KONSOL-TEST");
                sayfa.GitDene($"http://127.0.0.1:{port}/ikinci");
                await Task.Delay(1500);
                lock (istekler) Kontrol("127.0.0.1 adresine gezinme serbest", istekler.Contains("/ikinci"));
            }
            catch (Exception ex) { Kontrol("istisna: " + ex.Message, false); }
            finally { form.Close(); }
        };
        Application.Run(form);
        try { l.Stop(); } catch { }
        rapor.AppendLine($"SONUÇ: {hata} hata.");
        File.WriteAllText(Path.Combine(Path.GetTempPath(), "sunucu-konsolu-webtest.txt"), rapor.ToString());
        return hata;
    }
}
