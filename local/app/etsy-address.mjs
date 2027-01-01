// Shared by the server and the settings screen. Etsy compares this text exactly, so the port is fixed.
export const localPort=38417
export const localCallback='http://localhost:'+localPort+'/etsy'
// A pasted result such as https://site/page?code=...&state=... becomes the registered address. Empty means automatic.
export const cleanCallback=value=>(value||'').trim().split(/[?#]/)[0]
