@echo off
setlocal
set "ROOT=%~dp0"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

if not exist "%CSC%" (
  echo Error: .NET Framework 4 C# compiler not found at %CSC%
  exit /b 1
)

echo Building Klavier.exe from libs\desktop\KlavierApp.cs ...
"%CSC%" /nologo /target:winexe /optimize+ /platform:x64 ^
  /win32icon:"%ROOT%libs\desktop\klavier.ico" ^
  /win32manifest:"%ROOT%libs\desktop\Klavier.manifest" ^
  /reference:"%ROOT%libs\webview2\Microsoft.Web.WebView2.Core.dll" ^
  /reference:"%ROOT%libs\webview2\Microsoft.Web.WebView2.WinForms.dll" ^
  /reference:System.Windows.Forms.dll ^
  /reference:System.Drawing.dll ^
  /out:"%ROOT%Klavier.exe" ^
  "%ROOT%libs\desktop\KlavierApp.cs"

if errorlevel 1 (
  echo Build failed.
  exit /b 1
)

echo Build succeeded: %ROOT%Klavier.exe
endlocal
