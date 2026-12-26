// COCO-SSD reports object labels, not breed, identity, location or intent.
const Vision = (() => {
  const subjects = new Map();
  function group(category, labels, tags) {
    for (const label of labels.split('|')) subjects.set(label,[category,...tags.split(',')]);
  }
  group(1,'cat|dog','animal,pet,mammal,domestic animal,companion animal');
  group(1,'horse|cow|sheep','animal,mammal,livestock');
  group(1,'elephant|bear|zebra|giraffe','animal,mammal,wildlife');
  group(1,'bird','animal,avian,feathers');
  group(20,'car|bus|truck|motorcycle','transport,vehicle,road transport');
  group(20,'bicycle','transport,cycling,vehicle');
  group(20,'train','transport,railway,rail transport');
  group(20,'airplane','transport,aircraft,aviation');
  group(20,'boat','transport,watercraft,nautical');
  group(7,'banana|apple|orange','fruit,food,produce');
  group(7,'broccoli|carrot','vegetable,food,produce');
  group(7,'sandwich|pizza|hot dog','food,meal,prepared food');
  group(7,'donut|cake','food,dessert,sweet food');
  group(19,'laptop|keyboard|mouse','technology,computer equipment,electronics');
  group(19,'cell phone|tv','technology,electronics,device');
  group(18,'tennis racket|baseball bat|baseball glove|skis|snowboard|skateboard|surfboard|sports ball','sport,sports equipment,recreation');
  group(14,'potted plant','plant,botany,pot');
  group(12,'chair|couch|bed|dining table','furniture,furnishing,home decor');
  group(12,'handbag|backpack|suitcase','bag,accessory,personal belongings');
  function metadata(hits,width,height) {
    if (hits.some(h=>h.class==='person' && h.score>=0.5)) throw Error('Person detected · release review');
    const size=h=>h.bbox[2]*h.bbox[3]/(width*height);
    const candidates=hits.filter(h=>h.score>=0.75 && size(h)>=0.08)
      .sort((a,b)=>size(b)*b.score-size(a)*a.score);
    const first=candidates[0];
    if (!first || !subjects.has(first.class)) throw Error('No reliable supported subject');
    const [category,...tags]=subjects.get(first.class);
    const label=first.class;
    const orientation=width===height?'square':width>height?'horizontal':'vertical';
    const center=(first.bbox[0]+first.bbox[2]/2)/width;
    const position=center<0.35?'on the left':center>0.65?'on the right':'near the center';
    const title=label[0].toUpperCase()+label.slice(1)+' '+position+' of the '+orientation+' frame';
    const keywords=[label,...tags,orientation];
    for (const h of candidates.slice(1)) if (subjects.has(h.class)) keywords.push(h.class);
    return {title,category,keywords:[...new Set(keywords)].join(', ')};
  }
  function script(src) {
    return new Promise((resolve,reject)=>{
      const el=document.createElement('script');
      el.onload=resolve;
      el.onerror=()=>reject(Error('Model unavailable · retry online'));
      el.src=src;
      document.head.append(el);
    });
  }
  let model, failed=false;
  async function load() {
    if (!globalThis.tf) await script('tf.js');
    if (!globalThis.cocoSsd) await script('coco.js');
    await tf.ready();
    return cocoSsd.load({base:'lite_mobilenet_v2',modelUrl:new URL('model/model.json',location.href).href});
  }
  async function analyze(canvas) {
    model ??= load();
    let detector;
    try { detector=await model; }
    catch { failed=true; throw Error('Model unavailable · retry online'); }
    return metadata(await detector.detect(canvas),canvas.width,canvas.height);
  }
  return {analyze,metadata,beginBatch:()=>{if(failed){model=undefined;failed=false;}}};
})();
if (typeof module !== 'undefined') module.exports=Vision;
