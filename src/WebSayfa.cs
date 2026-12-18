using System.Diagnostics;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace SunucuKonsol;

/// <summary>Tünel üzerinden açılan bir web sayfasını (yönetim paneli, Netdata) aynı pencerede gösterir; bileşen yoksa tarayıcıda açma önerir.</summary>
internal sealed class WebSayfa : UserControl
{
    private readonly Func<string> _adres;
    private readonly Func<bool> _baglantiVar;
    private readonly Label _mesaj = new() { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter, Font = new Font("Segoe UI", 11F), ForeColor = Color.DimGray };
    private readonly Panel _ust = new() { Dock = DockStyle.Top, Height = 40, Padding = new Padding(8, 6, 8, 6) };
    private WebView2? _web;
    private bool _hazirlaniyor;

    public WebSayfa(Func<string> adres, Func<bool> baglantiVar, bool ustCubuk = true)
    {
        _adres = adres;
        _baglantiVar = baglantiVar;
        var yenile = new Button { Text = "Yenile", Width = 90, Dock = DockStyle.Left };
        var tarayici = new Button { Text = "Tarayıcıda aç", Width = 120, Dock = DockStyle.Left };
        var adresEtiketi = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, ForeColor = Color.DimGray };
        yenile.Click += async (_, _) => await AcAsync(true);
        tarayici.Click += (_, _) => { try { Process.Start(new ProcessStartInfo(_adres()) { UseShellExecute = true }); } catch { } };
        _ust.Controls.Add(adresEtiketi);
        _ust.Controls.Add(tarayici);
        _ust.Controls.Add(yenile);
        VisibleChanged += (_, _) => adresEtiketi.Text = "  " + _adres();
        Controls.Add(_mesaj);
        if (ustCubuk) Controls.Add(_ust);   // yeni arayüzde araç çubuğu HTML tarafında
        else { BackColor = Color.FromArgb(10, 13, 22); _mesaj.ForeColor = Color.FromArgb(139, 149, 169); }
        Mesaj("Önce 'Bağlantı' sekmesinden sunucuya bağlanın.");
    }

    private void Mesaj(string metin)
    {
        _mesaj.Text = metin;
        _mesaj.Visible = true;
        if (_web != null) _web.Visible = false;
    }

    public async Task AcAsync(bool zorla = false)
    {
        if (!_baglantiVar()) { Mesaj("Önce 'Bağlantı' sekmesinden sunucuya bağlanın."); return; }
        if (_hazirlaniyor) return;
        _hazirlaniyor = true;
        try
        {
            if (_web == null)
            {
                _web = new WebView2 { Dock = DockStyle.Fill, Visible = false };
                Controls.Add(_web);
                _web.BringToFront();
                _ust.BringToFront();
                var klasor = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SunucuKonsol", "webview");
                var ortam = await CoreWebView2Environment.CreateAsync(null, klasor);
                await _web.EnsureCoreWebView2Async(ortam);
                _web.CoreWebView2.Settings.AreDevToolsEnabled = false;
                _web.CoreWebView2.Settings.IsStatusBarEnabled = false;
                // Yalnız tünel adresi (localhost) yüklenir; başka siteye gidilmez, yeni pencere sistem tarayıcısında açılır
                _web.CoreWebView2.NavigationStarting += (_, e) =>
                {
                    if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var u) || (u.Host != "localhost" && u.Host != "127.0.0.1")) { e.Cancel = true; }
                };
                _web.CoreWebView2.NewWindowRequested += (_, e) => { e.Handled = true; };
            }
            if (zorla || _web.Source == null || _web.Source.AbsoluteUri == "about:blank") _web.Source = new Uri(_adres());
            _mesaj.Visible = false;
            _web.Visible = true;
        }
        catch (Exception ex)
        {
            Mesaj("Gömülü tarayıcı (WebView2) başlatılamadı: " + ex.Message + Environment.NewLine + "'Tarayıcıda aç' düğmesini kullanabilirsiniz.");
        }
        finally { _hazirlaniyor = false; }
    }

    /// <summary>Sınama için: gömülü sayfanın başlığı (yoksa null).</summary>
    internal string? BaslikOku() => _web?.CoreWebView2?.DocumentTitle;

    /// <summary>Sınama için: sayfayı doğrudan bir adrese gezdirmeyi dener (yasaklı adres NavigationStarting'te iptal edilir).</summary>
    internal void GitDene(string adres) => _web?.CoreWebView2?.Navigate(adres);

    public void BaglantiKesildi() => Mesaj("Bağlantı kapalı. 'Bağlantı' sekmesinden yeniden bağlanın.");
}
