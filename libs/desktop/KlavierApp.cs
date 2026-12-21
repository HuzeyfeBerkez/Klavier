using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Klavier")]
[assembly: AssemblyDescription("Klavier — Offline 88-Key Piano Trainer")]
[assembly: AssemblyCompany("Huzeyfe Berkez")]
[assembly: AssemblyProduct("Klavier")]
[assembly: AssemblyCopyright("Copyright (c) 2026 Huzeyfe Berkez")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace KlavierDesktop
{
    internal static class Program
    {
        private static string _webviewLibDir;

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool SetDllDirectory(string lpPathName);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr LoadLibrary(string lpFileName);

        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr dpiFlag);

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        private static readonly IntPtr DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = new IntPtr(-4);

        [STAThread]
        private static void Main()
        {
            EnableHighDpi();

            string appDir = AppDomain.CurrentDomain.BaseDirectory;
            _webviewLibDir = Path.Combine(appDir, "libs", "webview2");

            if (Directory.Exists(_webviewLibDir))
            {
                SetDllDirectory(_webviewLibDir);
                string nativeLoader = Path.Combine(_webviewLibDir, "WebView2Loader.dll");
                if (File.Exists(nativeLoader))
                {
                    LoadLibrary(nativeLoader);
                }
            }

            AppDomain.CurrentDomain.AssemblyResolve += ResolveWebView2Assembly;

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try
            {
                RunMainForm(appDir);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Klavier failed to start:\n\n" + ex.Message,
                    "Klavier — Startup Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        private static void RunMainForm(string appDir)
        {
            Application.Run(new KlavierForm(appDir));
        }

        private static Assembly ResolveWebView2Assembly(object sender, ResolveEventArgs args)
        {
            try
            {
                string name = new AssemblyName(args.Name).Name;
                string candidate = Path.Combine(_webviewLibDir, name + ".dll");
                if (File.Exists(candidate))
                {
                    try
                    {
                        return Assembly.LoadFrom(candidate);
                    }
                    catch
                    {
                        // Fallback for GitHub ZIP downloads marked with Windows Zone.Identifier (Mark of the Web)
                        return Assembly.Load(File.ReadAllBytes(candidate));
                    }
                }
            }
            catch { }
            return null;
        }

        private static void EnableHighDpi()
        {
            try
            {
                if (!SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2))
                {
                    SetProcessDPIAware();
                }
            }
            catch
            {
                try { SetProcessDPIAware(); } catch { }
            }
        }
    }

    internal sealed class KlavierForm : Form
    {
        private const string VIRTUAL_HOST = "klavier.local";
        private readonly string _appDir;
        private WebView2 _webView;

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        public KlavierForm(string appDir)
        {
            _appDir = appDir;

            Text = "Klavier";
            BackColor = Color.FromArgb(10, 10, 10);
            StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(1280, 800);
            MinimumSize = new Size(920, 600);

            try
            {
                Icon appIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                if (appIcon != null)
                {
                    Icon = appIcon;
                }
            }
            catch { }

            _webView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.FromArgb(10, 10, 10)
            };
            Controls.Add(_webView);

            HandleCreated += (s, e) => ApplyDarkTitleBar();
            Load += async (s, e) => await InitializeWebViewAsync();
        }

        private void ApplyDarkTitleBar()
        {
            try
            {
                int useDark = 1;
                // DWMWA_USE_IMMERSIVE_DARK_MODE (20 for Win11 / Win10 20H1+, 19 for older Win10)
                if (DwmSetWindowAttribute(Handle, 20, ref useDark, sizeof(int)) != 0)
                {
                    DwmSetWindowAttribute(Handle, 19, ref useDark, sizeof(int));
                }
            }
            catch { }
        }

        private async System.Threading.Tasks.Task InitializeWebViewAsync()
        {
            try
            {
                string userDataDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "Klavier",
                    "WebView2"
                );
                Directory.CreateDirectory(userDataDir);

                var options = new CoreWebView2EnvironmentOptions(
                    "--autoplay-policy=no-user-gesture-required"
                );
                var env = await CoreWebView2Environment.CreateAsync(null, userDataDir, options);
                await _webView.EnsureCoreWebView2Async(env);

                CoreWebView2 core = _webView.CoreWebView2;

                // Sunucusuz, portsuz, 100% offline sanal klasor eslemesi (Secure Context: HTTPS)
                core.SetVirtualHostNameToFolderMapping(
                    VIRTUAL_HOST,
                    _appDir,
                    CoreWebView2HostResourceAccessKind.Allow
                );

                // Web MIDI ve yerel izinleri sormadan otomatik onayla (sadece kendi kokumuz icin)
                core.PermissionRequested += (s, args) =>
                {
                    if (args.Uri != null &&
                        args.Uri.StartsWith("https://" + VIRTUAL_HOST + "/", StringComparison.OrdinalIgnoreCase))
                    {
                        args.State = CoreWebView2PermissionState.Allow;
                    }
                };

                // Saf masaustu uygulamasi hissi icin tarayici kisayollarini / menulerini kapat
                CoreWebView2Settings settings = core.Settings;
                settings.AreDefaultContextMenusEnabled = false;
                settings.AreDevToolsEnabled = false;
                settings.IsStatusBarEnabled = false;
                settings.IsZoomControlEnabled = false;
                settings.AreBrowserAcceleratorKeysEnabled = false;
                settings.IsBuiltInErrorPageEnabled = true;

                // Open external documentation links in the user's default browser
                core.NewWindowRequested += (s, args) =>
                {
                    args.Handled = true;
                    try
                    {
                        Uri uri;
                        if (!string.IsNullOrEmpty(args.Uri) &&
                            Uri.TryCreate(args.Uri, UriKind.Absolute, out uri) &&
                            (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp) &&
                            !uri.Host.Equals(VIRTUAL_HOST, StringComparison.OrdinalIgnoreCase))
                        {
                            Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
                        }
                    }
                    catch { }
                };

                core.Navigate("https://" + VIRTUAL_HOST + "/index.html");
            }
            catch (WebView2RuntimeNotFoundException)
            {
                MessageBox.Show(
                    "Microsoft Edge WebView2 Runtime is required to run Klavier.\n" +
                    "Please install Microsoft Edge WebView2 Runtime and try again.",
                    "Klavier — WebView2 Not Found",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "An error occurred while starting Klavier:\n" + ex.Message,
                    "Klavier — Startup Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                Close();
            }
        }
    }
}
