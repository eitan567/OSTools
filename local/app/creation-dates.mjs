// Convert each local calendar date to a day number without DST-dependent durations.
function day(date){
 return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000
}
export function creationGroup(timestamp,now=new Date()){
 if(!timestamp||!Number.isFinite(+timestamp))return 'Unknown date'
 const age=day(now)-day(new Date(+timestamp))
 if(age<0)return 'Other dates'
 if(age===0)return 'Today'
 if(age===1)return 'Yesterday'
 if(age<=now.getDay())return 'Earlier this week'
 if(age<=now.getDay()+7)return 'Last week'
 if(age<30)return 'Previous 30 days'
 return 'A long time ago'
}
