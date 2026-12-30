const {app,BrowserWindow,session,shell}=require('electron')
const frameStyle=require('node:fs').readFileSync(require('node:path').join(__dirname,'frame.css'),'utf8')
const path=require('node:path')
const port=Number(process.argv.at(-1))
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Use OSTools desktop launcher')
const origin='http://127.0.0.1:'+port
const ticket=process.env.OST_WINDOW_TICKET||''
delete process.env.OST_WINDOW_TICKET
app.setName('OSTools')
if(!app.requestSingleInstanceLock())app.quit()
else{
 let win
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.maximize();win.focus()}})
 app.on('window-all-closed',()=>app.quit())
 app.whenReady().then(async()=>{
  const ses=session.defaultSession
  ses.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false))
  ses.setPermissionCheckHandler(()=>false)
  win=new BrowserWindow({title:'OSTools',width:1340,height:850,minWidth:480,minHeight:360,show:false,autoHideMenuBar:true,titleBarStyle:'hidden',titleBarOverlay:{height:39,color:'#11151b',symbolColor:'#e1e5ed'},backgroundColor:'#1d222b',icon:path.join(__dirname,'src-tauri/icons/icon.ico'),webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}})
  win.removeMenu()
  win.webContents.on('dom-ready',()=>win.webContents.insertCSS(frameStyle))
  win.webContents.setWindowOpenHandler(({url})=>{
   const u=new URL(url)
   if(u.protocol==='https:'&&!u.username&&!u.password&&/(^|\.)(etsy\.com|adobe\.com|pinterest\.com)$/.test(u.hostname))shell.openExternal(u.href)
   return {action:'deny'}
  })
  win.webContents.on('will-navigate',(e,url)=>{if(new URL(url).origin!==origin)e.preventDefault()})
  win.webContents.on('will-attach-webview',e=>e.preventDefault())
  win.maximize()
  await win.loadURL(origin+'/#'+ticket)
  if(process.env.OST_SMOKE==='1'){
   console.log('Electron ready',win.webContents.getTitle())
   app.exit(win.webContents.getTitle().includes('OSTools')?0:1)
  }else win.show()
 }).catch(e=>{console.error(e.message);app.exit(1)})
}
