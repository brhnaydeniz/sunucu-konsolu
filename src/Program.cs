using System.Diagnostics;

namespace SunucuKonsol;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        if ((args.Length > 0 && args[0] == "--askpass") || Environment.GetEnvironmentVariable(Ssh.AskpassIsareti) == "1") return Ssh.AskpassModu();
        if (args.Length > 0 && args[0] == "--selftest") return SelfTest.Calistir();
        if (args.Length > 0 && args[0] == "--webtest") return WebTest.Calistir();
        if (args.Length > 0 && args[0] == "--uitest") return KabukForm.UiTest();

        using var tek = new Mutex(true, "SunucuKonsol.TekOrnek", out var yeni);
        if (!yeni)
        {
            MessageBox.Show("Sunucu Konsolu zaten açık.", "Sunucu Konsolu", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 0;
        }
        ApplicationConfiguration.Initialize();
        Application.Run(new KabukForm());
        return 0;
    }
}
