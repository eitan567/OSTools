/** @type {[number,number,string,string][]} */
const annual=[
 [1,1,'New Year','Minimal calendars and goal planners'],
 [2,14,"Valentine’s Day",'Botanical love cards and floral backgrounds'],
 [3,8,"International Women’s Day",'Portraits of women in creative professions'],
 [4,22,'Earth Day','Sustainable packaging and nature textures'],
 [6,5,'World Environment Day','Wildflower illustrations and conservation posters'],
 [7,4,'US Independence Day','Summer picnic invitations and holiday banners'],
 [9,1,'Back to school','Classroom planners and stationery flat lays'],
 [10,31,'Halloween','Pumpkin clip art and party invitations'],
 [11,11,'Singles Day','Shopping banners with copy space'],
 [12,25,'Christmas','Winter gift tags and evergreen backgrounds']
]
export function upcoming(now){
 const year=now.getFullYear()
 const start=Date.UTC(year,now.getMonth(),now.getDate())
 return [year,year+1].flatMap(y=>annual.map(([m,d,name,idea])=>({
  name,idea,date:new Date(y,m-1,d),days:(Date.UTC(y,m-1,d)-start)/86400000
 }))).filter(e=>e.days>=0).slice(0,3)
}
