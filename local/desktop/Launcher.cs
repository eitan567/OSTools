using System;
using System.Diagnostics;
using System.Security.Cryptography;
using System.IO;
using System.Windows.Forms;
using System.Drawing;

static class Launcher {
 [STAThread] static int Main(string[] args) {
  string root=AppDomain.CurrentDomain.BaseDirectory;
  string folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),@"OSTools-Desktop\data");
  string mode=args.Length>0 && args[0]=="electron"?"electron":"tauri";
  try {
   var info=new ProcessStartInfo(Path.Combine(root,@"local\desktop\runtime\node.exe"),"desktop/host.mjs "+mode+" --stdin");
   info.WorkingDirectory=Path.Combine(root,"local");
   info.UseShellExecute=false;
   info.CreateNoWindow=true;
   info.RedirectStandardInput=true;
   info.RedirectStandardError=true;
   info.EnvironmentVariables["OST_DATA"]=folder;
   info.EnvironmentVariables.Remove("OST_SMOKE");
   using(var host=Process.Start(info)){
    using(var pipe=host.StandardInput.BaseStream){
     byte[] bytes=null;
     try{
      bytes=ProtectedData.Unprotect(File.ReadAllBytes(Path.Combine(folder,"startup.dpapi")),null,DataProtectionScope.CurrentUser);
      pipe.Write(bytes,0,bytes.Length);
     }catch(CryptographicException){}catch(IOException){}catch(UnauthorizedAccessException){}
     finally{if(bytes!=null)Array.Clear(bytes,0,bytes.Length);}
    }
    string error=host.StandardError.ReadToEnd();
    host.WaitForExit();
    if(host.ExitCode==0)return 0;
    throw new Exception(error);
   }
  }catch(Exception ex){
   try{File.WriteAllText(Path.Combine(root,@"local\desktop-launch.log"),ex.Message);}catch{}
   Application.EnableVisualStyles();
   using(var form=new Form()){
    form.Text="OSTools";
    form.StartPosition=FormStartPosition.CenterScreen;
    form.BackColor=Color.FromArgb(29,34,43);
    form.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    form.ClientSize=new Size(470,160);
    form.Controls.Add(new Label {Text="OSTools could not start.\r\nSee local\\desktop-launch.log for details.",Dock=DockStyle.Fill,ForeColor=Color.White,TextAlign=ContentAlignment.MiddleCenter,Font=new Font("Segoe UI",12)});
    Application.Run(form);
   }
   return 1;
  }
 }
}
