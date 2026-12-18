Option Explicit
Dim shell, files, root, command, env, reader, caPath
Set shell = CreateObject("WScript.Shell")
Set files = CreateObject("Scripting.FileSystemObject")
root = files.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = root
' Node reads its extra CA at process startup, before Next loads .env.
Set env = shell.Environment("Process")
If files.FileExists(root & "\.env") Then
    Set reader = shell.Exec("node.exe --env-file=.env -p ""process.env.NODE_EXTRA_CA_CERTS || ''""")
    caPath = Trim(Replace(Replace(reader.StdOut.ReadAll, vbCr, ""), vbLf, ""))
    If Len(caPath) > 0 Then env("NODE_EXTRA_CA_CERTS") = caPath
End If
' Serve the existing production build in the background at sign-in.
command = "cmd.exe /d /c npm.cmd start -- --port 3000 >> """ & root & "\background-server.log"" 2>&1"
shell.Run command, 0, False
