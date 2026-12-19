const assert=require('node:assert/strict');
const test=require('node:test');
const {fieldGroup,splitGrid}=require('../realty-ux.js');
test('Form steps preserve input grouping, including unmatched dynamic fields',()=>{
 const groups=[['title','area_m2','condition'],['price','accepts_cash'],['__map','owner_id','description']];
 assert.equal(fieldGroup('title',groups),0);
 assert.equal(fieldGroup('condition',groups),0);
 assert.equal(fieldGroup('price',groups),1);
 assert.equal(fieldGroup('__map',groups),2);
 assert.equal(fieldGroup('future_field',groups),2);
});
test('splitGrid moves original DOM nodes, retains order and does not clone fields',()=>{
 const doc={createElement:()=>({children:[],append(node){this.children.push(node)}})};
 const el=name=>({name,querySelector(q){if(q==='[name]')return name==='__map'?null:{name};return name==='__map'?{}:null;}});
 const original=[el('title'),el('price'),el('__map'),el('description'),el('rooms')];
 let removed=false;const grid={ownerDocument:doc,children:original,remove(){removed=true;}};
 const result=splitGrid(grid,[['title','rooms'],['price'],['__map','description']]);
 assert.equal(removed,true);assert.deepEqual(result[0].children,[original[0],original[4]]);
 assert.equal(result[1].children[0],original[1]);
 assert.deepEqual(result[2].children,[original[2],original[3]]);
});
