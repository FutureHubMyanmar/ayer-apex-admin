Option Explicit
Dim shell, files, root, command
Set shell = CreateObject("WScript.Shell")
Set files = CreateObject("Scripting.FileSystemObject")
root = files.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = root
' Hide the console while keeping the development server running in this Windows session.
command = "cmd.exe /d /c npm.cmd run dev -- --port 3000 >> """ & root & "\background-server.log"" 2>&1"
shell.Run command, 0, False
