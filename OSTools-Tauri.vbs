Set ws = CreateObject("WScript.Shell")
ws.CurrentDirectory = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
ws.Run "cmd.exe /d /c Start-OSTools-Desktop.cmd tauri > local\desktop-tauri.log 2>&1", 0, False
