export default [
 {id:'OpenAI',base:'https://api.openai.com/v1',images:['gpt-image-2.6-sunburst','gpt-image-2.6-flare']},
 {id:'OpenRouter',base:'https://openrouter.ai/api/v1'},
 {id:'xAI',base:'https://api.x.ai/v1'},
 {id:'Mistral',base:'https://api.mistral.ai/v1'},
 {id:'Groq',base:'https://api.groq.com/openai/v1'},
 {id:'Together',base:'https://api.together.xyz/v1'},
 {id:'Custom',label:'OpenAI compatible',catalog:false}
].map(item=>({...item,protocol:'chat'}))
