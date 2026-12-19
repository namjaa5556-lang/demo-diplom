/* UI-only form navigation; no persistence or changes to form data. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RealtyUX=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const fieldGroup=(field,groups)=>{const i=groups.findIndex(g=>g.includes(field));return i<0?groups.length-1:i;};
 // Move the original elements, never clone or disable inputs. Native FormData and submit handlers are unchanged.
 function splitGrid(grid,groups){
   const doc=grid.ownerDocument, grids=groups.map(()=>{const el=doc.createElement('div');el.className='grid';return el;});
   [...grid.children].forEach(child=>{
     const field=child.querySelector('[name]')?.name || (child.querySelector('#locMap')?'__map':'');
     grids[fieldGroup(field,groups)].append(child);
   });
   grid.remove();return grids;
 }
 function wizard(form,sections,reviewFields=[]){
   if(!form||!sections.length)return null;
   const doc=form.ownerDocument,acts=form.querySelector('.acts'),save=acts?.querySelector('button:not([type]),button[type=submit]');
   if(!acts||!save)return null;
   let page=0,maxPage=0,full=false,invalidLock=false;
   const root=doc.createElement('div');root.className='ux-wizard';
   const top=doc.createElement('div');top.className='ux-step-top';
   const counter=doc.createElement('span');counter.setAttribute('aria-live','polite');
   const toggle=doc.createElement('button');toggle.type='button';toggle.className='btn sm ghost';top.append(counter,toggle);
   const nav=doc.createElement('nav');nav.className='ux-stepnav';nav.setAttribute('aria-label','Бүртгэлийн алхам');
   const panels=sections.map(({title,nodes},i)=>{
     const panel=doc.createElement('section');panel.className='ux-step-panel';panel.setAttribute('aria-label',title);
     const h=doc.createElement('h3');h.textContent=title;panel.append(h,...nodes.filter(Boolean));return panel;
   });
   const titles=sections.map(s=>s.title);
   let review=null;
   if(reviewFields.length){
     review=doc.createElement('section');review.className='ux-step-panel';
     const h=doc.createElement('h3');h.textContent='Мэдээллээ хянах';review.append(h);
     const box=doc.createElement('div');box.className='ux-step-review';const dl=doc.createElement('dl');box.append(dl);review.append(box);
     panels.push(review);titles.push('Хянах');
   }
   nav.style.setProperty('--steps',String(panels.length));
   const steps=titles.map((title,i)=>{const b=doc.createElement('button');b.type='button';const num=doc.createElement('span');num.textContent=String(i+1);b.append(num,doc.createTextNode(title));b.onclick=()=>{if(full)return;if(i<=page)show(i,true);else if(i<=maxPage&&validate(page))show(i,true);};nav.append(b);return b;});
   const buttons=doc.createElement('div');buttons.className='ux-step-actions';
   const back=doc.createElement('button');back.type='button';back.className='btn';back.textContent='Өмнөх';
   const next=doc.createElement('button');next.type='button';next.className='btn pri';next.textContent='Үргэлжлүүлэх';
   buttons.append(back,next);acts.insertBefore(buttons,save);
   root.append(top,nav,...panels);form.prepend(root);
   for(const el of root.querySelectorAll('input[required],select[required],textarea[required]')){
     const label=el.closest('div')?.querySelector('label');if(label)label.classList.add('ux-required');
   }
   save.classList.add('ux-step-hidden');
   function updateReview(){
     if(!review)return;
     const dl=review.querySelector('dl');dl.replaceChildren();
     for(const [label,name,format] of reviewFields){
       const fields=[...form.elements].filter(el=>el.name===name);
       let values=fields.filter(el=>!['checkbox','radio'].includes(el.type)||el.checked).map(el=>el.tagName==='SELECT'?el.selectedOptions?.[0]?.textContent:el.value).filter(v=>v!==null&&v!==undefined&&String(v).trim()!=='');
       const value=values.length?values.join(', '):'—';
       const dt=doc.createElement('dt'),dd=doc.createElement('dd');dt.textContent=label;dd.textContent=values.length&&format?format(value):value;dl.append(dt,dd);
     }
   }
   function visibleField(el){return el.willValidate&&!el.closest('[hidden]');}
   function validate(i){
     for(const el of panels[i].querySelectorAll('input,select,textarea')){
       if(visibleField(el)&&!el.checkValidity()){el.reportValidity();return false;}
     }
     return true;
   }
   function show(i,focus=false){
     page=Math.max(0,Math.min(panels.length-1,i));maxPage=Math.max(maxPage,page);
     panels.forEach((p,index)=>p.hidden=full?p===review:index!==page);
     steps.forEach((b,index)=>{b.disabled=full||index>maxPage;if(!full&&index===page)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
     nav.hidden=full;counter.textContent=full?'Бүх талбар':('Алхам '+(page+1)+' / '+panels.length);toggle.textContent=full?'Алхмаар бөглөх':'Бүх талбарыг харах';
     back.hidden=full||page===0;next.hidden=full||page===panels.length-1;buttons.hidden=back.hidden&&next.hidden;
     save.hidden=!full&&page!==panels.length-1;updateReview();
     form.dispatchEvent(new doc.defaultView.Event('ux:step'));
     if(focus){const p=panels[page], h=p.querySelector('h3');h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({block:'nearest'});}
   }
   function forward(){if(validate(page)&&page<panels.length-1)show(page+1,true);}
   back.onclick=()=>show(page-1,true);next.onclick=forward;
   toggle.onclick=()=>{full=!full;show(page);};
   form.addEventListener('invalid',e=>{
     if(full||invalidLock)return;
     const idx=panels.findIndex(p=>p.contains(e.target));if(idx!==-1&&idx!==page){invalidLock=true;show(idx);queueMicrotask(()=>{invalidLock=false;});}
   },true);
   form.addEventListener('keydown',e=>{
     if(!full&&page<panels.length-1&&!e.defaultPrevented&&e.key==='Enter'&&e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=button])')){e.preventDefault();forward();}
   });
   form.addEventListener('submit',e=>{if(!full&&page<panels.length-1){e.preventDefault();e.stopImmediatePropagation();forward();}},true);
   show(0);return {show,updateReview};
 }
 return {fieldGroup,splitGrid,wizard};
});
