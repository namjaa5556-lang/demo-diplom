const {test}=require('node:test');
const assert=require('node:assert/strict');
const c=require('../realty-calendar.js');
const days=['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20'];
test('Monday–Sunday date calculation',()=>assert.deepEqual(c.week(new Date(2026,11,17)),days));
test('English quick-add: title, Thursday 1pm and category',()=>assert.deepEqual(c.parse('Lunch with Sam Thu 1pm',days),{day:days[3],start:780,length:60,title:'Lunch with Sam',calendar:'friends'}));
test('Mongolian quick-add: 24-hour time and existing weekday',()=>assert.deepEqual(c.parse('Үйлчлүүлэгчтэй уулзах Пүрэв 13:30',days),{day:days[3],start:810,length:60,title:'Үйлчлүүлэгчтэй уулзах',calendar:'work'}));
test('Movement and home categories; half-hour snap',()=>{
 assert.equal(c.parse('Gym Tue 8:10am',days).calendar,'movement');
 assert.equal(c.parse('Dentist Wed 10:40',days).start,630);
 assert.equal(c.parse('Шүдний эмч Ням 15:00',days).day,'2026-12-20');
 assert.equal(c.parse('Dentist Wed 10:40',days).calendar,'home');
});
test('Invalid and missing time are rejected',()=>{for(const x of ['Lunch with Sam','Lunch 26:00','Lunch 0pm','Lunch 12:66','13:00','Lunch 2026-02-31 13:00'])assert.ok(c.parse(x,days).error,x);});
test('No day uses selected day; 12-hour semantics',()=>{
 assert.equal(c.parse('Meeting 12am',days,days[2]).start,0);
 assert.equal(c.parse('Meeting 12pm',days,days[2]).start,720);
 assert.equal(c.parse('Meeting 12pm',days,days[2]).day,days[2]);
});
test('Overlap groups use separate lanes, touching endpoints are non-overlapping',()=>{
 const a=c.layout([{id:'a',start:480,length:60},{id:'b',start:510,length:90},{id:'c',start:540,length:60},{id:'d',start:600,length:30}]);
 assert.equal(a[0].lanes,2);assert.notEqual(a[0].lane,a[1].lane);assert.equal(a[2].lane,a[0].lane);assert.equal(a[3].lanes,1);
});
test('Persist and read local typed event array',()=>{
 const s=new Map(),storage={getItem:k=>s.get(k),setItem:(k,v)=>s.set(k,v)};
 const items=[{id:'one',...c.parse('Lunch with Sam Thu 1pm',days)}];
 assert.equal(c.save('agent-1',items,storage),true);assert.deepEqual(c.load('agent-1',storage),items);
 assert.deepEqual(c.load('agent-2',storage),[]);s.set('agent-1','{bad');assert.deepEqual(c.load('agent-1',storage),[]);
});
