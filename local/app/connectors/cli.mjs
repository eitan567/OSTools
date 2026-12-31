// Roles represent supported transports. Access also depends on the signed-in account and model.
export default ['Codex CLI','Claude Code','Antigravity CLI','Gemini CLI','GitHub Copilot'].map(id=>{
 const vision=['Codex CLI','Claude Code','Antigravity CLI'].includes(id)
 const images=id==='Antigravity CLI'?['image-generator']:id==='Codex CLI'?['CLI default']:[]
 return {id,protocol:'cli',keys:[],roles:['plan','metadata',...(vision?['vision']:[]),...(images.length?['image']:[])],images,catalog:false}
})
