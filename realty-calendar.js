/* Pure calendar utilities, shared by the UI and Node tests. No external dependency. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.RealtyCalendar=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  /** @typedef {{id:string,day:string,start:number,length:number,title:string,calendar:string}} CalendarEvent */
  const DAYS=['Даваа','Мягмар','Лхагва','Пүрэв','Баасан','Бямба','Ням'];
  const LABELS={viewing:'Үзлэг',task:'Даалгавар',suggestion:'Системийн санал',work:'Ажил',home:'Хувийн',movement:'Дасгал',friends:'Найз нөхөд'};
  const COLORS={viewing:'#5143aa',task:'#2d6287',suggestion:'#6f477c',work:'#6039a8',home:'#994b32',movement:'#4c6c25',friends:'#96501f'};
  const pad=n=>String(n).padStart(2,'0');
  const dayKey=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  const fromDay=d=>new Date(d+'T00:00:00');
  const shift=(d,n)=>{const r=new Date(d);r.setDate(r.getDate()+n);return r;};
  const monday=d=>{const r=new Date(d);r.setHours(0,0,0,0);return shift(r,-(r.getDay()+6)%7);};
  const week=d=>Array.from({length:7},(_,i)=>dayKey(shift(monday(d),i)));
  const time=m=>pad(Math.floor(m/60))+':'+pad(m%60);
  const snap=m=>Math.round(m/30)*30;
  const classify=t=>/gym|workout|yoga|run\b|спорт|дасгал|фитнес/i.test(t)?'movement':
    /dentist|doctor|home|family|эмч|шүд|гэр бүл|хувийн/i.test(t)?'home':
    /dinner|lunch|friend|найз|оройн хоол|өдрийн хоол/i.test(t)?'friends':'work';
  function parse(input,activeWeek,defaultDay){
    let title=String(input||'').trim();
    if(!title)return {error:'Үйл явдлын нэр болон цагийг бичнэ үү.'};
    let day=defaultDay||activeWeek[0], match;
    const iso=title.match(/\b\d{4}-\d{2}-\d{2}\b/);
    if(iso){const date=fromDay(iso[0]);if(!Number.isFinite(+date)||dayKey(date)!==iso[0])return {error:'Огноо буруу байна.'};day=iso[0];title=title.replace(iso[0],' ');}
    else {
      const names=[['monday','mon','даваа','да'],['tuesday','tue','tues','мягмар','мя'],['wednesday','wed','лхагва','лх'],['thursday','thu','thur','thurs','пүрэв','пү'],['friday','fri','баасан','ба'],['saturday','sat','бямба','бя'],['sunday','sun','ням','ня']];
      for(let i=0;i<names.length;i++){
        const rx=new RegExp('(^|[\\s,])('+names[i].join('|')+')(?:\\s+гараг)?(?=$|[\\s,])','i');
        match=title.match(rx);
        if(match){day=i<activeWeek.length?activeWeek[i]:dayKey(shift(fromDay(activeWeek[0]),i));title=title.replace(match[0],' ');break;}
      }
    }
    // Recognize 1pm, 1:30 pm, 13:00 and Mongolian 13 цаг.
    const tm=title.match(/(?:^|\s)(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|цаг)(?=$|[\s,.!])/i)
        ||title.match(/(?:^|\s)(\d{1,2}):(\d{2})(?=$|[\s,.!])/);
    if(!tm)return {error:'Цагийг 13:00 эсвэл 1pm хэлбэрээр бичнэ үү.'};
    let hh=Number(tm[1]),mm=Number(tm[2]||0),suffix=(tm[3]||'').toLowerCase().replace(/\./g,'');
    if(mm>59||hh>23||(/^(am|pm)$/.test(suffix)&&(hh<1||hh>12)))return {error:'Цаг эсвэл минут буруу байна.'};
    if(suffix==='am'||suffix==='pm')hh=hh%12+(suffix==='pm'?12:0);
    let start=Math.min(23*60,snap(hh*60+mm));
    title=title.replace(tm[0],' ').replace(/\s+/g,' ').replace(/^[,\s]+|[,\s]+$/g,'');
    if(!title)return {error:'Үйл явдлын нэрийг бичнэ үү.'};
    return {day,start,length:60,title,calendar:classify(title)};
  }
  // Greedy lane allocation: all members of a connected overlap group share its max width.
  function layout(events){
    const sorted=events.slice().sort((a,b)=>a.start-b.start||b.length-a.length||String(a.id).localeCompare(String(b.id)));
    const groups=[];let g=[],maxEnd=-Infinity;
    for(const e of sorted){if(g.length&&e.start>=maxEnd){groups.push(g);g=[];maxEnd=-Infinity;}g.push(e);maxEnd=Math.max(maxEnd,e.start+e.length);}
    if(g.length)groups.push(g);
    return groups.flatMap(group=>{
      const ends=[],out=[];
      for(const e of group){let lane=ends.findIndex(x=>x<=e.start);if(lane<0)lane=ends.length;ends[lane]=e.start+e.length;out.push({...e,lane});}
      return out.map(e=>({...e,lanes:ends.length}));
    });
  }
  function load(key,storage){try{const a=JSON.parse(storage.getItem(key)||'[]');return Array.isArray(a)?a.filter(e=>e&&typeof e.id==='string'&&typeof e.day==='string'&&typeof e.title==='string'&&Number.isFinite(e.start)&&e.start>=0&&e.start<1440&&Number.isFinite(e.length)&&e.length>0&&Object.hasOwn(LABELS,e.calendar)):[];}catch{return [];}}
  function save(key,items,storage){try{storage.setItem(key,JSON.stringify(items));return true;}catch{return false;}}
  return {DAYS,LABELS,COLORS,dayKey,fromDay,shift,monday,week,time,snap,classify,parse,layout,load,save};
});
