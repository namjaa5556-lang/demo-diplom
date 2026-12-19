const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),C=require('../realty-operations-core.js');
async function setup(seed){
 const handlers={},root={isConnected:true,innerHTML:'',addEventListener:(k,fn)=>{handlers[k]=fn},querySelectorAll:()=>[],contains:()=>false},storage=new Map([['dr_ops_demo_v1_u_1',JSON.stringify(seed||C.blank())]]);
 const supabase={auth:{getSession:async()=>({data:{session:{user:{id:'u'}}}})},from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({error:{code:'PGRST205'}})};return q}};
 const context={sb:supabase,agent:{agent_id:1},leads:[{lead_id:1,full_name:'Туршилтын хүн'}],listings:[{listing_id:2,title:'Туршилтын зар',status:'active',price:100000}],owners:[],viewings:[],posts:[],policies:[],deals:[],toast:()=>{}};
 const sandbox={window:{RealtyOpsCore:C},console:{warn:()=>{}},document:{activeElement:null},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},structuredClone,Date,setTimeout,confirm:()=>true};
 vm.runInNewContext(fs.readFileSync(require.resolve('../realty-operations.js'),'utf8'),sandbox);const ops=sandbox.window.RealtyOps;
 ops.mount(root,context);await new Promise(r=>setImmediate(r));
 const click=(action,id='')=>handlers.click({target:{closest:()=>({dataset:{op:action,id}})}});
 return {root,ops,click,context};
}
test('daily workflow shows exactly three primary tabs and hides auxiliary forms',async()=>{
 const {root,click}=await setup();const nav=root.innerHTML.match(/<nav class="ops-tabs".*?<\/nav>/s)[0];assert.equal((nav.match(/data-op="tab"/g)||[]).length,3);
 for(const label of ['Хэлцлийн явц','Үнийн санал','Хийх ажил'])assert(nav.includes(label));
 assert(!nav.includes('Өмчлөгчийн явц'));assert(!root.innerHTML.includes('ops-board'));assert(!root.innerHTML.includes('data-form="opportunity"'));assert(root.innerHTML.includes('Шинэ боломж'));
 click('tab','offers');assert(root.innerHTML.includes('Шинэ санал'));assert(!root.innerHTML.includes('data-form="share"'));
 click('share-toggle');assert(root.innerHTML.includes('Холбоос үүсгэх'));
 click('tab','automation');assert(!root.innerHTML.includes('data-form="rule"'));click('rules-toggle');assert(root.innerHTML.includes('data-form="rule"'));
});
test('deal list filters active and closed opportunities and preserves stored state',async()=>{
 const seed=C.blank(),a=C.createOpportunity(seed,{leadId:1,listingId:2}),b=C.createOpportunity(seed,{leadId:1,listingId:3});
 C.move(seed,b,'lost','price');const {root,click}=await setup(seed);assert(root.innerHTML.includes(a.id));assert(!root.innerHTML.includes(b.id));click('deal-filter','lost');assert(root.innerHTML.includes(b.id));assert(!root.innerHTML.includes(a.id));click('deal-filter','all');assert(root.innerHTML.includes(a.id));assert(root.innerHTML.includes(b.id));
});
test('auxiliary pages are still accessible without crowding main navigation',async()=>{
 const {root,ops,context}=await setup();for(const key of ['duplicates','owners','property','viewings','reports','docs','followup']){ops.open(key);ops.mount(root,context);assert(!root.innerHTML.includes('<nav class="ops-tabs"'),key);assert(root.innerHTML.includes('← Буцах'),key);}
});
