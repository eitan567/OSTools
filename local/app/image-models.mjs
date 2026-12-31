import {imageChoices} from './connectors/index.mjs'
export {imageChoices,imageProviders} from './connectors/index.mjs'
export function resolveImage(vision,provider,model){
 const source=!provider||provider==='Auto'?vision:provider
 const choices=imageChoices(source)
 const selected=!model||model==='Auto'?choices[0]:model
 const controller=source==='Codex CLI'||source==='Antigravity CLI'
 const valid=choices.includes(selected)||controller&&/^[a-zA-Z0-9][\w./:@-]{0,179}$/.test(selected)
 return {provider:source,model:valid?selected:''}
}
export function openSize(ratio,resolution){
 const [w,h]=ratio.split(':').map(Number)
 const pixels={'1K':1048576,'2K':4194304,'4K':8294400}[resolution]
 const unit=Math.floor(Math.sqrt(pixels/(w*h))/16)*16
 return w*unit+'x'+h*unit
}

export function outputOptions(provider,model){
 const ratios=['4:3','3:4','1:1','16:9','9:16','3:2','2:3']
 const sizes=['1K','2K','4K']
 if(provider==='Flow')return {ratios:[...ratios,'5:4','4:5'],sizes:['1K','2K'],promptOnly:true}
 if(provider==='Fal'){
  ratios.push('5:4','4:5','21:9','4:1','1:4','8:1','1:8','auto')
  if(model==='google/nano-banana-3')sizes.push('8K')
  if(model==='fal-ai/nano-banana-2')sizes.unshift('0.5K')
 }
 return {ratios,sizes,promptOnly:provider==='Antigravity CLI'||provider==='Codex CLI'}
}
