const test=require('node:test'),assert=require('node:assert/strict'),w=require('../realty-workflow.js');
const now=new Date('2026-12-19T10:00:00Z');
test('Interest describes behavior, not eligibility or finances',()=>{
 const base={lead_id:1,stage:'deal',budget:100,phone:'123',last_contact_at:'2026-12-19T00:00:00Z'};
 assert.equal(w.leadInterest(base,[],[],now).level,'hot');
 assert.deepEqual(w.leadInterest(base,[],[],now),w.leadInterest({...base,budget:999999999,phone:null},[],[],now));
 assert.equal(w.leadInterest({...base,stage:'won'},[],[],now).level,'closed');
 assert.equal(w.leadInterest({lead_id:1,stage:'new'},[],[],now).level,'cold');
});
test('Requested viewing and handover increase follow-up interest',()=>{
 const a=w.leadInterest({lead_id:2,stage:'new'},[{waiting:true}],[{status:'requested',end_at:'2026-12-20T00:00:00Z'}],now);
 assert.equal(a.level,'hot');assert.ok(a.reasons.length>=3);
});
test('Matching explains payment, district, rooms, budget and missing data',()=>{
 const lead={district_pref:'Хан-Уул',rooms_pref:2,budget:400e6,pay_methods:['loan']};
 const full={district:'Хан-Уул',rooms:2,price:350e6,loan_ok:true,area_m2:60};
 assert.equal(w.match(lead,full,{minArea:55}).sc,100);
 const bad=w.match(lead,{...full,loan_ok:false,price:null},{minArea:70});assert.equal(bad.compatible,false);assert.ok(bad.sc<60);
 assert.equal(w.match({},full).sc,null);
});
test('Location and range preferences',()=>{
 const l={pref_lat:47.9,pref_lng:106.9,pref_radius_km:1,budget:500e6};
 assert.equal(w.match(l,{lat:47.9,lng:106.9,price:400e6},{minBudget:300e6}).sc,100);
 assert.ok(w.match(l,{lat:null,lng:null,price:200e6},{minBudget:300e6}).sc<50);
});
test('CMA is based on actual valid prices, not missing values',()=>{
 assert.deepEqual(w.stats([{price:400,area_m2:4},{price:900,area_m2:3},{price:null,area_m2:1}]),{count:2,min:100,max:300,median:200});
});
test('Urgent work sorted using deadline and category',()=>assert.ok(w.taskPriority({category:'viewing',due_at:'2026-12-19T09:00:00Z'},now)>w.taskPriority({category:'marketing',due_at:'2026-12-22T00:00:00Z'},now)));
