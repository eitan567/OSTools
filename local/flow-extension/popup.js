const button=document.querySelector('#connect'),input=document.querySelector('#code'),info=document.querySelector('#info')
let connected=false
const he=chrome.i18n.getUILanguage().startsWith('he')
if(he){
 document.documentElement.dir='rtl'
 document.querySelector('#hint').textContent='פתח את הסוכן בפרויקט ייעודי ב־Flow והדבק את קוד החיבור מ־OSTools. היצירה מתחילה באפליקציה, ואת חץ השליחה ב־Flow לוחצים ידנית. השאר את הלשונית פתוחה.'
 input.placeholder='קוד חיבור'
}
async function update(action){
 button.disabled=true
 info.style.color=''
 try{
  const state=await chrome.runtime.sendMessage({action,code:input.value})
  if(state.error)throw Error(state.error)
  connected=!!state.connected
  input.value=''
  input.hidden=connected
  info.textContent=connected?[state.account||'Flow',state.stage||'Connected'].join(' · '):''
 }catch(e){info.style.color='#ff9b9b';info.textContent=e.message}
 button.disabled=false
 button.textContent=connected?(he?'ניתוק':'Disconnect'):(he?'חיבור לשונית זו':'Connect this tab')
}
button.onclick=()=>update(connected?'disconnect':'pair')
update('status')