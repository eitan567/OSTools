// A ready English description from facts OSTools knows. File counts, pixel sizes and the AI disclosure are added on export.
const kinds={
 'Image set':['printable art','Print the files at home, at a local print shop or through an online printing service.'],
 'Wall art':['printable wall art','Print the files at home, at a local print shop or through an online printing service, then frame and enjoy.'],
 'Clip art':['digital clip art','Use the transparent PNG files in cards, invitations, scrapbooks and other creative projects.'],
 'Digital paper':['digital paper','Use the files as backgrounds for scrapbooking, cards, gift tags and other paper crafts.'],
 'Phone wallpapers':['phone wallpaper','Save the file to your phone and set it as your lock screen or home screen.'],
 'Desktop wallpapers':['desktop wallpaper','Save the file to your computer and set it as your desktop background.'],
 'Greeting cards':['printable greeting card art','Print on card stock at home or at a local print shop.'],
 Stickers:['digital sticker art','Use the transparent PNG files in digital planners or print them on sticker paper.'],
 'Printable bookmarks':['printable bookmark','Print on card stock, cut out and enjoy.'],
 'Coloring pages':['printable coloring page','Print at home as often as you like and color with pencils, markers or crayons.']
}
/** @param {string} type @param {string} title @param {{title?:string}[]} designs */
export function listingText(type,title,designs){
 if(!designs.length)return ''
 const [kind,use]=kinds[type]||kinds['Image set'],many=designs.length>1
 const name=title.trim().replace(/[.\s]+$/,'')
 const titles=[...new Set(designs.map(d=>(d.title||'').trim().replace(/[.\s]+$/,'')).filter(Boolean))]
 const print=/print/.test(kind)
 return [
  name?name+'.':'',
  'This is an instant digital download of '+kind+(many?', a set of '+designs.length+' designs.':'.'),
  many&&titles.length>1?'Designs in this set:\n'+titles.slice(0,20).map(t=>'• '+t).join('\n')+(titles.length>20?'\n• and more':''):'',
  'How to use: '+use,
  'Please note: nothing is shipped.'+(print?' Frames and decor in the pictures are for display only.':'')+' Colors may look slightly different between screens'+(print?' and printers.':'.')
 ].filter(Boolean).join('\n\n')
}
