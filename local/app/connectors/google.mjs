const images=['gemini-nano-banana-3','gemini-3.1-flash-image','gemini-3-pro-image']
export const googleModels=['gemini-3.8-flash','gemini-3.5-flash','gemini-3.5-flash-lite','gemini-3.1-flash-lite','gemini-4-argon']
export default [
 {id:'Vertex',label:'Google Vertex AI',protocol:'google',keys:['VERTEX_ACCESS_TOKEN','VERTEX_SERVICE_JSON'],images,catalog:false},
 {id:'VertexExpress',label:'Vertex AI Express',protocol:'google',keys:['VERTEX_API_KEY'],images,catalog:false},
 {id:'Gemini',protocol:'google',images}
]
