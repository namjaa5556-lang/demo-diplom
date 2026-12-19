/* Борлуулалтын ажлын урсгалын тооцоолол. Системийн бүртгэлд тулгуурлана. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RealtyWorkflow=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const done=s=>['won','price_fail','cancelled','closed'].includes(s);
const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(+v)?+v:null;
const day=86400000;
const daysSince=(v,now)=>v&&Number.isFinite(+new Date(v))?Math.max(0,Math.floor((+now-+new Date(v))/day)):null;
function leadInterest(lead={},convs=[],viewings=[],now=new Date()){
 if(done(lead.stage))return {score:0,level:'closed',reasons:['Хэлцэл дууссан']};
 let score=0,reasons=[];
 const add=(n,t)=>{score+=n;reasons.push(t)};
 if(lead.stage==='deal')add(55,'Үнэ, гэрээний талаар тохиролцож байна');
 else if(lead.stage==='viewing')add(35,'Үзлэг товлосон шатанд байна');
 else if(lead.stage==='contacted')add(20,'Хэрэгцээг тодруулсан');
 else if(lead.stage==='new')add(10,'Шинээр бүртгэгдсэн');
 if(viewings.some(v=>['requested','confirmed'].includes(v.status)&&+new Date(v.end_at||v.start_at)>+now))add(30,'Үзлэгийн цаг ойртож байна');
 else if(viewings.some(v=>v.status==='done'))add(25,'Байр үзсэн');
 if(convs.some(c=>c.waiting))add(20,'Агентын хариу хүлээж байна');
 if(convs.some(c=>/үнэ.{0,25}(буул|тохир|хямд)|үнийн хэлэлцээр|үзлэг товлох|байр үзэх|маргааш үз/i.test(c.summary||'')||/price_negotiation|viewing/.test(c.category||'')))add(20,'Үнийн хэлэлцээр эсвэл үзлэгийн хүсэлт илэрхийлсэн');
 const ago=daysSince(lead.last_contact_at,now);
 if(ago!==null&&ago<3)add(10,'Сүүлийн 3 хоногт холбогдсон');
 if(!lead.lead_id&&!convs.length)return {score:0,level:'unknown',reasons:['Сонирхлыг тодорхойлох мэдээлэл алга']};
 score=Math.min(100,score);
 return {score,level:score>=55?'hot':score>=25?'warm':'cold',reasons:reasons.length?reasons:['Сонирхлыг тодорхойлох мэдээлэл бага']};
}
function distance(a,b){const r=x=>x*Math.PI/180;const h=Math.sin(r(b[0]-a[0])/2)**2+Math.cos(r(a[0]))*Math.cos(r(b[0]))*Math.sin(r(b[1]-a[1])/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));}
function match(lead,l,extra={}){
 let total=0,got=0,criteria=[];
 const push=(label,weight,ok,reason,partial=0)=>{total+=weight;got+=ok?weight:partial*weight;criteria.push({label,ok,reason});};
 const districts=[lead.district_pref,...(extra.districts||[])].filter(Boolean);
 if(number(lead.pref_lat)!==null&&number(lead.pref_lng)!==null){
  const loc=number(l.lat)!==null&&number(l.lng)!==null;
  const d=loc?distance([+lead.pref_lat,+lead.pref_lng],[+l.lat,+l.lng]):null;const rad=+lead.pref_radius_km||3;
  push('Байршил',35,d!==null&&d<=rad,d===null?'Зарт байршил тэмдэглээгүй':d.toFixed(1)+' км (хүсэлт: '+rad+' км дотор)');
 } else if(districts.length)push('Дүүрэг',35,districts.includes(l.district),l.district||'Тодорхойгүй');
 if(number(lead.rooms_pref)>0)push('Өрөө',25,+lead.rooms_pref===+l.rooms,(l.rooms||'—')+' өрөө',Math.abs(+lead.rooms_pref-+l.rooms)===1?.25:0);
 if(number(lead.budget)>0||number(extra.minBudget)>0){
  const p=number(l.price),min=number(extra.minBudget)||0,max=number(lead.budget)||Infinity;
  push('Төсөв',30,p!==null&&p>0&&p>=min&&p<=max,p>0?(p/1e6).toLocaleString('mn-MN')+' сая ₮':'Үнэ тодорхойгүй',p>max&&p<=max*1.1?.35:0);
 }
 if(number(extra.minArea)>0)push('Талбай',15,number(l.area_m2)!==null&&+l.area_m2>=+extra.minArea,(l.area_m2||'—')+' м²');
 if(number(extra.minFloor)!==null||number(extra.maxFloor)!==null){
  const f=number(l.floor);push('Давхар',10,f!==null&&f>=(number(extra.minFloor)??-Infinity)&&f<=(number(extra.maxFloor)??Infinity),f===null?'Тодорхойгүй':f+'-р давхар');
 }
 if((lead.pay_methods||[]).length){
  const ok=lead.pay_methods.some(k=>k==='cash'?l.accepts_cash!==false:k==='loan'?!!l.loan_ok:k==='barter'?!!l.accepts_barter&&(!(lead.barter_offer||[]).length||!(l.barter_types||[]).length||lead.barter_offer.some(x=>l.barter_types.includes(x))):false);
  push('Төлбөр',25,ok,ok?'Төлөх хэлбэр тохирч байна':'Төлөх хэлбэр тохирохгүй');
 }
 return {sc:total?Math.round(got/total*100):null,criteria,compatible:!criteria.some(c=>c.label==='Төлбөр'&&!c.ok)};
}
function pricePerM2(l){return number(l.price)>0&&number(l.area_m2)>0?Math.round(l.price/l.area_m2):null}
function stats(listings){const vals=listings.map(pricePerM2).filter(v=>v!==null).sort((a,b)=>a-b);if(!vals.length)return null;const m=vals.length>>1;return {count:vals.length,min:vals[0],max:vals.at(-1),median:Math.round(vals.length%2?vals[m]:(vals[m-1]+vals[m])/2)};}
function taskPriority(t,now=new Date()){
 const d=t.due_at?+new Date(t.due_at):Infinity;let score=({viewing:40,contract:35,docs:30,call:25,listing:10,marketing:5}[t.category]||10);
 if(d<=+now)score+=45+Math.min(15,Math.floor((+now-d)/day));else if(d-+now<=2*3600000)score+=40;else if(d-+now<=day)score+=25;
 return score;
}
const tags={hot:'Сонирхол өндөр',warm:'Сонирхож буй',cold:'Сонирхол тодруулах',closed:'Дууссан',unknown:'Мэдээлэл дутуу'};
return {done,number,daysSince,leadInterest,match,distance,pricePerM2,stats,taskPriority,tags};
});
