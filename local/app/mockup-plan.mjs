import {framedTypes,places,frames,angles} from './product-types.mjs'
export const perMockup=['1','2','3','4','6','9']
export const maxShots=10
const cutouts=['Clip art','Stickers']
/** @param {string} type @param {number} count */
export const startPer=(type,count)=>cutouts.includes(type)?'6':framedTypes.includes(type)&&count>=3?'3':'1'
/** Split the designs into partial sets and give every mockup a room, a frame and a camera angle.
 * @param {string[]} ids @param {string} type @param {{places:string[],frames:string[],angles:string[],tone:string,mat:string,per:string,whole:boolean}} setup */
export function planShots(ids,type,setup){
 if(!ids.length)return []
 const per=Number(setup.per),groups=[]
 for(let i=0;i<ids.length;i+=per)groups.push(ids.slice(i,i+per))
 if(setup.whole&&ids.length>per&&ids.length<=9)groups.unshift(ids)
 const framed=framedTypes.includes(type)
 const rooms=framed?setup.places:[places[0]],styles=framed?setup.frames:[frames[0]],views=setup.angles.length?setup.angles:[angles[0]]
 const count=Math.min(maxShots,Math.max(groups.length,rooms.length,styles.length,views.length))
 return Array.from({length:count},(_,i)=>({ids:groups[i%groups.length],place:rooms[i%rooms.length],frame:styles[i%styles.length],angle:views[i%views.length],tone:setup.tone,mat:setup.mat}))
}
