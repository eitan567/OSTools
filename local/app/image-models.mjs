export const imageProviders=['Fal','Gemini','Vertex','VertexExpress','OpenAI']
export const imageChoices=provider=>provider==='Fal'?['google/nano-banana-3','fal-ai/nano-banana-2','fal-ai/nano-banana-pro']:provider==='OpenAI'
 ? ['gpt-image-2.6-sunburst','gpt-image-2.6-flare']
 : imageProviders.includes(provider)?['gemini-nano-banana-3','gemini-3.1-flash-image','gemini-3-pro-image']:[]
export function resolveImage(vision,provider,model){
 const source=!provider||provider==='Auto'?vision:provider
 const choices=imageChoices(source)
 const selected=!model||model==='Auto'?choices[0]:model
 return {provider:source,model:choices.includes(selected)?selected:''}
}
export function openSize(ratio,resolution){
 const [w,h]=ratio.split(':').map(Number)
 const pixels={'1K':1048576,'2K':4194304,'4K':8294400}[resolution]
 const unit=Math.floor(Math.sqrt(pixels/(w*h))/16)*16
 return w*unit+'x'+h*unit
}
