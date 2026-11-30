!macro customInstall
  SetRegView 32
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Installed"
  ReadRegDWORD $1 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Minor"
  ${If} $0 != 1
  ${OrIf} $1 < 44
    ExecShellWait "runas" "$INSTDIR\resources\desktop-database\postgres\vcredist_x64.exe" "/install /quiet /norestart" SW_HIDE
    ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Installed"
    ReadRegDWORD $1 HKLM "SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64" "Minor"
    ${If} $0 != 1
    ${OrIf} $1 < 44
      MessageBox MB_OK|MB_ICONEXCLAMATION "Install the Microsoft Visual C++ v14 Redistributable (x64) before starting Sky Haven Admin." /SD IDOK
    ${EndIf}
  ${EndIf}
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
!macroend
