/* Local standalone PDF writer for ResumeCraft; no network requests or dependencies. */
(function(){
'use strict';
const W=595.276,H=841.89,CW=794,scale=W/CW,CH=H/scale;
const n=v=>String(Math.round(v*1000)/1000);
const bytes=s=>Array.from(s,c=>c.charCodeAt(0));
const hex=a=>a.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
const enc=new Map(Object.entries({'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159}));
function win(s){let a=[];for(const c of s){const k=c.codePointAt(0);if(k>=32&&k<=126||k>=160&&k<=255)a.push(k);else if(enc.has(c))a.push(enc.get(c));else return null;}return hex(a)}
function utf16(s){return 'FEFF'+Array.from({length:s.length},(_,i)=>s.charCodeAt(i).toString(16).padStart(4,'0')).join('').toUpperCase()}
const rgb=s=>{const v=s.match(/[\d.]+/g)?.map(Number)||[0,0,0,0];return v.length>=3?[v[0]/255,v[1]/255,v[2]/255,v[3]??1]:[0,0,0,0]};
const color=c=>c.slice(0,3).map(n).join(' ');
const fontList=['Helvetica','Helvetica-Bold','Times-Roman','Times-Bold','Courier','Courier-Bold'];
function face(cs){let f=cs.fontFamily.toLowerCase();let i=f.includes('courier')||f.includes('monospace')?4:f.includes('georgia')||f.includes('times')?2:0;return i+(Number(cs.fontWeight)>=600?1:0)}
function pdfDoc(){
 const objects=[null];const reserve=()=>{objects.push('');return objects.length-1};const add=s=>{objects.push(s);return objects.length-1};const put=(id,s)=>objects[id]=s;
 const stream=(s,dict='')=>add('<< /Length '+s.length+' '+dict+' >>\nstream\n'+s+'\nendstream');
 const catalog=reserve(),pages=reserve();
 const fonts=fontList.map(f=>add('<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>'));
 const pageIds=[];
 function page(content,images){let imageMap=images.map((im,i)=>'/Im'+i+' '+stream(im.hex+' >','/Type /XObject /Subtype /Image /Width '+im.w+' /Height '+im.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode]')+' 0 R').join(' ');const contents=stream(content);pageIds.push(add('<< /Type /Page /Parent '+pages+' 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << '+fonts.map((id,i)=>'/F'+i+' '+id+' 0 R').join(' ')+' >> /XObject << '+imageMap+' >> >> /Contents '+contents+' 0 R >>'))}
 function finish(){put(pages,'<< /Type /Pages /Count '+pageIds.length+' /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] >>');put(catalog,'<< /Type /Catalog /Pages '+pages+' 0 R >>');let out='%PDF-1.4\n% ResumeCraft\n',offsets=[0];for(let i=1;i<objects.length;i++){offsets.push(out.length);out+=i+' 0 obj\n'+objects[i]+'\nendobj\n'}const xref=out.length;out+='xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root '+catalog+' 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return new Blob([out],{type:'application/pdf'})}
 return {page,finish}
}
function collect(paper){
 const base=paper.getBoundingClientRect(),rects=[],runs=[];
 const measure=document.createElement('canvas').getContext('2d');
 const rel=r=>({x:r.left-base.left,y:r.top-base.top,w:r.width,h:r.height});
 function bg(el){for(let cur=el;cur;cur=cur.parentElement){const c=rgb(getComputedStyle(cur).backgroundColor);if(c[3]>0)return c;if(cur===paper)break;}return [1,1,1,1]}
 function run(el,s,r){if(!s.trim()||r.w<.1||r.h<.1)return;const cs=getComputedStyle(el);if(cs.textTransform==='uppercase')s=s.toUpperCase();if(cs.textTransform==='lowercase')s=s.toLowerCase();const fs=parseFloat(cs.fontSize),font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;measure.font=font;const m=measure.measureText(s);runs.push({...r,s,fs,font,fi:face(cs),c:rgb(cs.color),bg:bg(el),ascent:m.fontBoundingBoxAscent||fs*.8,descent:m.fontBoundingBoxDescent||fs*.25,measure:m.width})}
 for(const e of paper.querySelectorAll('*')){
  const cs=getComputedStyle(e);if(cs.display==='none'||e.closest('.blank-hint'))continue;const r=rel(e.getBoundingClientRect());const c=rgb(cs.backgroundColor);if(c[3]>.99&&r.w>0&&r.h>0)rects.push({...r,c});
  for(const side of ['Top','Bottom','Left','Right']){let b=parseFloat(cs['border'+side+'Width']);if(!b||cs['border'+side+'Style']==='none')continue;const c=rgb(cs['border'+side+'Color']);if(c[3]===0)continue;rects.push({x:r.x+(side==='Right'?r.w-b:0),y:r.y+(side==='Bottom'?r.h-b:0),w:side==='Left'||side==='Right'?b:r.w,h:side==='Top'||side==='Bottom'?b:r.h,c})}
 }
 const walker=document.createTreeWalker(paper,NodeFilter.SHOW_TEXT);let node;
 while((node=walker.nextNode())){
  const el=node.parentElement;if(!el||el.closest('.blank-hint')||!node.textContent.trim())continue;let value=node.textContent;let range=document.createRange(),line='',rr=null;
  const flush=()=>{if(rr&&line.trim())run(el,line,rr);line='';rr=null};
  for(let i=0;i<value.length;){const ch=String.fromCodePoint(value.codePointAt(i)),step=ch.length;range.setStart(node,i);range.setEnd(node,i+step);i+=step;const q=range.getBoundingClientRect();if(q.width<.05||q.height<.05){if(ch==='\n')flush();continue}const r=rel(q);if(rr&&Math.abs(r.y-rr.y)>2)flush();if(!rr){if(!ch.trim())continue;rr={...r};line=ch}else{rr.w=Math.max(rr.x+rr.w,r.x+r.w)-rr.x;line+=ch}}
  flush()
 }
 // The CSS list marker is not part of a text node. Render it beside the first line.
 for(const li of paper.querySelectorAll('li')){const r=rel(li.getBoundingClientRect());const first=runs.find(x=>x.y>=r.y-3&&x.y<r.y+25&&x.x>=r.x-2&&x.x<r.x+6);if(first)runs.push({...first,x:first.x-15,w:8,s:'•',measure:6})}
 // Preserve document traversal order, positioning bullets immediately before their line.
 runs.sort((a,b)=>Math.abs(a.y-b.y)<2?a.x-b.x:a.y-b.y);
 return {rects,runs}
}
function raster(run){
 const cv=document.createElement('canvas'),k=3;cv.width=Math.max(1,Math.ceil((run.w+3)*k));cv.height=Math.max(1,Math.ceil((run.h+3)*k));const ctx=cv.getContext('2d');ctx.scale(k,k);ctx.fillStyle='rgb('+run.bg.slice(0,3).map(v=>Math.round(v*255)).join(',')+')';ctx.fillRect(0,0,cv.width/k,cv.height/k);ctx.font=run.font;ctx.fillStyle='rgb('+run.c.slice(0,3).map(v=>Math.round(v*255)).join(',')+')';ctx.textBaseline='alphabetic';ctx.fillText(run.s,0,run.ascent,run.w);const binary=atob(cv.toDataURL('image/jpeg',.94).split(',')[1]);return {w:cv.width,h:cv.height,hex:hex(bytes(binary)),width:cv.width/k,height:cv.height/k}
}
function build(paper){
 const clone=paper.cloneNode(true);clone.style.cssText=paper.style.cssText+';position:absolute;left:-20000px;top:0;width:794px;min-height:0;transform:none!important;box-shadow:none;pointer-events:none;';document.body.append(clone);
 let data;try{data=collect(clone)}finally{clone.remove()}
 const {rects,runs}=data;
 const doc=pdfDoc();const end=Math.max(10,...runs.map(r=>r.y+r.h));let start=0,pageNo=0;const top=42,bottom=42;
 do{
   const offset=pageNo?top:0;let limit=start+CH-offset-bottom;
   if(end>limit){for(const r of runs){if(r.y<limit&&r.y+r.h>limit&&r.y>start+10)limit=Math.min(limit,r.y-.01)}}
   else limit=end+1;
   let content=[],images=[];
   const box=(x,y,w,h,c)=>{if(w<=0||h<=0)return;content.push(color(c)+' rg '+[x*scale,H-(y+h)*scale,w*scale,h*scale].map(n).join(' ')+' re f')};
   // Clip decorative blocks to the current source page.
   for(const r of rects){const a=Math.max(r.y,start),b=Math.min(r.y+r.h,pageNo?limit:Math.max(limit,Math.min(CH,r.y+r.h)));if(b>a)box(r.x,a-start+offset,r.w,b-a,r.c)}
   for(const r of runs){if(r.y<start-.1||r.y>=limit)continue;const y=r.y-start+offset,encoded=win(r.s);if(encoded!==null){const widthRatio=r.measure>0?Math.max(60,Math.min(170,100*r.w/r.measure)):100;content.push('BT /F'+r.fi+' '+n(r.fs*scale)+' Tf '+color(r.c)+' rg '+n(widthRatio)+' Tz 1 0 0 1 '+n(r.x*scale)+' '+n(H-(y+r.ascent)*scale)+' Tm <'+encoded+'> Tj ET')}else{const im=raster(r),i=images.length;images.push(im);content.push('/Span << /ActualText <'+utf16(r.s)+'> >> BDC q '+n(im.width*scale)+' 0 0 '+n(im.height*scale)+' '+n(r.x*scale)+' '+n(H-(y+im.height)*scale)+' cm /Im'+i+' Do Q EMC')}}
   doc.page(content.join('\n'),images);start=limit;pageNo++;
 }while(start<end&&pageNo<500);
 return doc.finish()
}
function download(paper,filename){const blob=build(paper),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
window.ResumePDF={build,download};
})();
