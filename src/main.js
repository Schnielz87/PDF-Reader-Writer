import './style.css';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {PDFDocument, StandardFonts, rgb, degrees, PDFTextField, PDFCheckBox, PDFDropdown, PDFOptionList} from 'pdf-lib';
import {hexToRgb,normalizeRotation,offsetDown,pageMove} from './core.js';
pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
const $=id=>document.getElementById(id);
const sources=new Map();
let pages=[],current=0,tool='select',selected=null,zoom=1,viewport=null,history=[],renderId=0,signature=null,drag=null,mode='open',dragPage=null;
const uid=()=>crypto.randomUUID();
const status=t=>{$('status').textContent=t};
const snapshot=()=>{history.push(structuredClone({pages,current}));if(history.length>50)history.shift();};
const page=()=>pages[current];
function setTool(t){tool=t;selected=null;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===t));$('hint').textContent=({select:'Element anklicken und verschieben.',text:'Auf die Seite klicken, um Text einzufügen.',draw:'Mit Maus oder Finger auf der Seite zeichnen.'})[t];drawOverlay();}
function chooseFiles(m){mode=m;$('files').click();}
async function loadFiles(files,how='append'){
  const list=[...files].filter(f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name));
  if(!list.length){status('Keine PDF-Datei ausgewählt.');return;}
  const added=[];
  for(const file of list){
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      const doc=await PDFDocument.load(bytes);
      const view=await pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false}).promise;
      const id=uid();sources.set(id,{bytes,view,name:file.name,fields:{}});
      for(let i=0;i<view.numPages;i++)added.push({id:uid(),source:id,index:i,rotation:0,items:[]});
    }catch(e){status('PDF konnte nicht geöffnet werden: '+file.name+' ('+e.message+')');alert('PDF konnte nicht geöffnet werden: '+file.name+'\n'+e.message);}
  }
  if(!added.length)return;
  snapshot();
  if(how==='open'){pages=added;current=0;}else{pages.push(...added);current=pages.length-added.length;}
  selected=null;setTool('select');await render();status(added.length+' Seite(n) geladen.');
}
function listPages(){
  $('pageList').replaceChildren();
  pages.forEach((p,i)=>{
    const el=document.createElement('div');el.className='page-item'+(i===current?' current':'');el.draggable=true;el.tabIndex=0;
    const label=document.createElement('strong');label.textContent='Seite '+(i+1);
    const sub=document.createElement('span');sub.textContent=normalizeRotation(p.rotation)?normalizeRotation(p.rotation)+'°':'↕';
    el.append(label,sub);el.onclick=()=>{current=i;selected=null;render();};
    el.onkeydown=e=>{if(e.key==='Enter'){current=i;selected=null;render();}};
    el.ondragstart=()=>{dragPage=i};el.ondragover=e=>e.preventDefault();
    el.ondrop=e=>{e.preventDefault();e.stopPropagation();if(dragPage!==null){snapshot();const id=page()?.id;pages=pageMove(pages,dragPage,i);current=pages.findIndex(p=>p.id===id);dragPage=null;render();}};
    el.ondragend=()=>{dragPage=null};$('pageList').append(el);
  });
  const has=!!page();$('save').disabled=!has;$('rotate').disabled=!has;$('deletePage').disabled=!has;
  $('undo').disabled=!history.length;$('remove').disabled=!selected;
}
async function render(){
  const token=++renderId;listPages();$('empty').hidden=!!page();$('sheet').hidden=!page();
  $('zoom').textContent=Math.round(zoom*100)+' %';
  if(!page()){$('forms').replaceChildren();viewport=null;return;}
  const p=page();status('Seite wird geladen …');
  try{
    const pdfPage=await sources.get(p.source).view.getPage(p.index+1);
    if(token!==renderId)return;
    const vp=pdfPage.getViewport({scale:zoom,rotation:normalizeRotation(pdfPage.rotate+p.rotation)});
    const scratch=document.createElement('canvas');const ratio=Math.min(devicePixelRatio||1,2);
    scratch.width=Math.ceil(vp.width*ratio);scratch.height=Math.ceil(vp.height*ratio);
    await pdfPage.render({canvasContext:scratch.getContext('2d'),viewport:vp,transform:[ratio,0,0,ratio,0,0]}).promise;
    if(token!==renderId)return;
    viewport=vp;const canvas=$('pdfCanvas');canvas.width=scratch.width;canvas.height=scratch.height;
    canvas.style.width=vp.width+'px';canvas.style.height=vp.height+'px';canvas.getContext('2d').drawImage(scratch,0,0);
    $('sheet').style.width=vp.width+'px';$('sheet').style.height=vp.height+'px';
    drawOverlay();await showForms(p.source);status('Seite '+(current+1)+' von '+pages.length);
  }catch(e){if(token===renderId)status('Fehler beim Anzeigen: '+e.message);}
}
function drawOverlay(){
  const overlay=$('overlay');overlay.replaceChildren();
  $('remove').disabled=!selected;
  if(!page()||!viewport)return;
  for(const item of page().items){
    const el=document.createElement('div');el.className='annotation'+(selected===item.id?' selected':'');
    const [x,y]=viewport.convertToViewportPoint(item.x,item.y);
    el.style.left=x+'px';el.style.top=y+'px';
    el.style.transform='rotate('+(viewport.rotation-item.angle)+'deg)';
    if(item.kind==='text'){
      el.textContent=item.text;el.style.fontSize=item.size*zoom+'px';el.style.color=item.color;el.style.fontFamily='Arial, sans-serif';
    }else{
      el.style.width=item.width*zoom+'px';el.style.height=item.height*zoom+'px';
      const img=document.createElement('img');img.src=item.data;el.append(img);
    }
    el.onpointerdown=e=>{
      if(tool!=='select')return;
      e.stopPropagation();e.preventDefault();snapshot();selected=item.id;
      const pt=pointerPoint(e);drag={id:item.id,start:pt,x:item.x,y:item.y};el.setPointerCapture(e.pointerId);
      overlay.querySelectorAll('.annotation').forEach(n=>n.classList.remove('selected'));el.classList.add('selected');
      if(item.kind==='text'){$('content').value=item.text;$('fontSize').value=item.size;$('color').value=item.color;}
      else $('imageWidth').value=item.width;
      $('remove').disabled=false;
    };
    el.onpointermove=e=>{
      if(!drag||drag.id!==item.id)return;
      const pt=pointerPoint(e);item.x=drag.x+pt[0]-drag.start[0];item.y=drag.y+pt[1]-drag.start[1];
      const [x,y]=viewport.convertToViewportPoint(item.x,item.y);el.style.left=x+'px';el.style.top=y+'px';
    };
    el.onpointerup=el.onpointercancel=()=>{drag=null;listPages()};
    overlay.append(el);
  }
}
function pointerPoint(e){
  const r=$('overlay').getBoundingClientRect();return viewport.convertToPdfPoint(e.clientX-r.left,e.clientY-r.top);
}
$('overlay').onpointerdown=e=>{
  if(!page()||!viewport)return;
  if(tool==='select'){selected=null;drawOverlay();return;}
  if(tool==='text'){
    const [x,y]=pointerPoint(e);snapshot();
    const item={id:uid(),kind:'text',x,y,angle:viewport.rotation,text:$('content').value||'Text',size:Math.max(6,Math.min(120,+$('fontSize').value||12)),color:$('color').value};
    page().items.push(item);setTool('select');selected=item.id;drawOverlay();listPages();return;
  }
  if(tool==='draw'){
    const r=$('overlay').getBoundingClientRect(),c=document.createElement('canvas');
    c.width=Math.ceil(r.width);c.height=Math.ceil(r.height);c.style.cssText='position:absolute;inset:0;pointer-events:none';
    $('overlay').append(c);const ctx=c.getContext('2d');ctx.strokeStyle=$('color').value;ctx.lineWidth=2;ctx.lineCap='round';
    const sx=e.clientX-r.left,sy=e.clientY-r.top;let minX=sx,maxX=sx,minY=sy,maxY=sy;
    ctx.beginPath();ctx.moveTo(sx,sy);$('overlay').setPointerCapture(e.pointerId);
    $('overlay').onpointermove=ev=>{const x=ev.clientX-r.left,y=ev.clientY-r.top;ctx.lineTo(x,y);ctx.stroke();minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);};
    $('overlay').onpointerup=()=>{
      $('overlay').onpointermove=null;$('overlay').onpointerup=null;
      minX=Math.max(0,Math.floor(minX-3));minY=Math.max(0,Math.floor(minY-3));
      const w=Math.min(c.width-minX,Math.max(1,Math.ceil(maxX-minX+3))),h=Math.min(c.height-minY,Math.max(1,Math.ceil(maxY-minY+3)));
      if(w>0&&h>0){const crop=document.createElement('canvas');crop.width=w;crop.height=h;crop.getContext('2d').drawImage(c,minX,minY,w,h,0,0,w,h);
      const [x,y]=viewport.convertToPdfPoint(minX,minY);snapshot();const item={id:uid(),kind:'image',x,y,angle:viewport.rotation,width:w/zoom,height:h/zoom,data:crop.toDataURL('image/png')};page().items.push(item);setTool('select');selected=item.id;drawOverlay();listPages();}
    };
  }
};
$('files').onchange=async e=>{await loadFiles(e.target.files,mode);e.target.value='';};
$('open').onclick=$('emptyOpen').onclick=()=>chooseFiles('open');
$('append').onclick=()=>chooseFiles('append');
let dragDepth=0;
window.addEventListener('dragenter',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();dragDepth++;$('workspace').classList.add('dragging');}});
window.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault();});
window.addEventListener('dragleave',e=>{if(e.dataTransfer?.types.includes('Files')){dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)$('workspace').classList.remove('dragging');}});
window.addEventListener('drop',e=>{if(e.dataTransfer?.files.length){e.preventDefault();dragDepth=0;$('workspace').classList.remove('dragging');loadFiles(e.dataTransfer.files,pages.length?'append':'open');}});
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$('rotate').onclick=()=>{if(page()){snapshot();page().rotation=normalizeRotation(page().rotation+90);render();}};
$('deletePage').onclick=()=>{if(page()){snapshot();pages.splice(current,1);current=Math.max(0,Math.min(current,pages.length-1));selected=null;render();}};
$('undo').onclick=()=>{const prev=history.pop();if(prev){pages=prev.pages;current=prev.current;selected=null;render();}};
$('remove').onclick=()=>{if(page()&&selected){snapshot();page().items=page().items.filter(i=>i.id!==selected);selected=null;drawOverlay();listPages();}};
$('plus').onclick=()=>{zoom=Math.min(2.5,Math.round((zoom+.1)*10)/10);render();};
$('minus').onclick=()=>{zoom=Math.max(.5,Math.round((zoom-.1)*10)/10);render();};
$('apply').onclick=()=>{
  const item=page()?.items.find(i=>i.id===selected);if(!item){status('Bitte zuerst ein Element auswählen.');return;}
  snapshot();
  if(item.kind==='text'){item.text=$('content').value||'Text';item.size=Math.max(6,Math.min(120,+$('fontSize').value||12));item.color=$('color').value;}
  else{const w=Math.max(20,Math.min(1000,+$('imageWidth').value||140));item.height*=w/item.width;item.width=w;}
  drawOverlay();listPages();
};
async function showForms(sourceId){
  const root=$('forms');root.replaceChildren();
  const source=sources.get(sourceId);
  let fields;
  try{const doc=await PDFDocument.load(source.bytes);fields=doc.getForm().getFields();}catch{return;}
  const supported=fields.filter(f=>f instanceof PDFTextField||f instanceof PDFCheckBox||f instanceof PDFDropdown||f instanceof PDFOptionList);
  if(!supported.length)return;
  const title=document.createElement('h2');title.textContent='PDF-Formular';root.append(title);
  const note=document.createElement('p');note.className='muted';note.textContent='Änderungen werden beim Speichern in die PDF übernommen.';root.append(note);
  for(const field of supported){
    const name=field.getName(),label=document.createElement('label');label.textContent=name;
    let input;
    if(field instanceof PDFCheckBox){input=document.createElement('input');input.type='checkbox';input.checked=source.fields[name]??field.isChecked();}
    else if(field instanceof PDFTextField){input=document.createElement('input');input.value=source.fields[name]??field.getText()??'';}
    else{input=document.createElement('select');for(const opt of field.getOptions()){const o=document.createElement('option');o.value=opt;o.textContent=opt;input.append(o);}input.value=source.fields[name]??field.getSelected()[0]??'';}
    input.onchange=()=>{source.fields[name]=input.type==='checkbox'?input.checked:input.value;status('Formularfeld geändert.');};
    label.append(input);root.append(label);
  }
}
const signCanvas=$('signCanvas'),signCtx=signCanvas.getContext('2d');
let signing=false,signDirty=false;
function clearSign(){signCtx.clearRect(0,0,signCanvas.width,signCanvas.height);signDirty=false;}
function signPoint(e){const r=signCanvas.getBoundingClientRect();return [(e.clientX-r.left)*signCanvas.width/r.width,(e.clientY-r.top)*signCanvas.height/r.height];}
signCanvas.onpointerdown=e=>{signing=true;signDirty=true;signCanvas.setPointerCapture(e.pointerId);const [x,y]=signPoint(e);signCtx.beginPath();signCtx.moveTo(x,y);signCtx.lineTo(x+.1,y+.1);signCtx.strokeStyle='#172438';signCtx.lineWidth=2.5;signCtx.lineCap='round';signCtx.stroke();};
signCanvas.onpointermove=e=>{if(signing){const [x,y]=signPoint(e);signCtx.lineTo(x,y);signCtx.stroke();}};
signCanvas.onpointerup=signCanvas.onpointercancel=()=>{signing=false;};
$('signature').onclick=()=>{if(!page()){status('Bitte zuerst eine PDF öffnen.');return;}clearSign();$('signDialog').showModal();};
$('clearSign').onclick=clearSign;
$('cancelSign').onclick=()=>$('signDialog').close();
$('signImage').onclick=()=>$('signFile').click();
$('signFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{const bmp=await createImageBitmap(file);clearSign();const scale=Math.min(signCanvas.width/bmp.width,signCanvas.height/bmp.height);signCtx.drawImage(bmp,(signCanvas.width-bmp.width*scale)/2,(signCanvas.height-bmp.height*scale)/2,bmp.width*scale,bmp.height*scale);bmp.close();signDirty=true;}catch{alert('Bild konnte nicht geladen werden.');}e.target.value='';
};
$('useSign').onclick=()=>{
  if(!signDirty||!page())return;
  signature=signCanvas.toDataURL('image/png');$('signDialog').close();setTool('select');
  $('hint').textContent='Klicke auf die Seite, um die Unterschrift zu platzieren.';
  tool='signature';
};
const oldPointer=$('overlay').onpointerdown;
$('overlay').onpointerdown=e=>{
  if(tool!=='signature'){oldPointer(e);return;}
  if(!page()||!viewport||!signature)return;
  const [x,y]=pointerPoint(e),width=Math.max(20,Math.min(1000,+$('imageWidth').value||140));
  snapshot();const item={id:uid(),kind:'image',x,y,angle:viewport.rotation,width,height:width/3,data:signature};page().items.push(item);
  setTool('select');selected=item.id;drawOverlay();listPages();
};
async function exportPdf(){
  const output=await PDFDocument.create();const font=await output.embedFont(StandardFonts.Helvetica);
  const docs=new Map();
  for(const p of pages){
    if(docs.has(p.source))continue;
    const source=sources.get(p.source),doc=await PDFDocument.load(source.bytes);
    const form=doc.getForm();
    for(const [name,value] of Object.entries(source.fields)){
      const field=form.getField(name);
      if(field instanceof PDFTextField)field.setText(value);
      else if(field instanceof PDFCheckBox){value?field.check():field.uncheck();}
      else if(field instanceof PDFDropdown||field instanceof PDFOptionList)field.select(value);
    }
    // Page copying does not preserve the AcroForm tree. Flatten appearances first.
    if(form.getFields().length)form.flatten();
    docs.set(p.source,await PDFDocument.load(await doc.save()));
  }
  for(const p of pages){
    const [target]=await output.copyPages(docs.get(p.source),[p.index]);output.addPage(target);
    target.setRotation(degrees(normalizeRotation(target.getRotation().angle+p.rotation)));
    for(const item of p.items){
      if(item.kind==='text'){
        const lines=item.text.split('\n');let fallback=false;
        try{for(const line of lines)font.encodeText(line);}catch{fallback=true;}
        if(!fallback){
          lines.forEach((line,i)=>{
            const [x,y]=offsetDown(item.x,item.y,item.angle,item.size*(.9+i*1.15));
            target.drawText(line,{x,y,size:item.size,font,color:rgb(...hexToRgb(item.color)),rotate:degrees(item.angle)});
          });
        }else{
          const c=document.createElement('canvas'),ctx=c.getContext('2d'),scale=3;
          ctx.font=item.size*scale+'px Arial';const width=Math.max(1,...lines.map(l=>ctx.measureText(l).width));
          c.width=Math.ceil(width+4);c.height=Math.ceil(lines.length*item.size*scale*1.2);
          ctx.font=item.size*scale+'px Arial';ctx.fillStyle=item.color;ctx.textBaseline='top';
          lines.forEach((l,i)=>ctx.fillText(l,0,i*item.size*scale*1.15));
          const img=await output.embedPng(c.toDataURL('image/png')),w=c.width/scale,h=c.height/scale;
          const [x,y]=offsetDown(item.x,item.y,item.angle,h);target.drawImage(img,{x,y,width:w,height:h,rotate:degrees(item.angle)});
        }
      }else{
        const img=await output.embedPng(item.data);
        const [x,y]=offsetDown(item.x,item.y,item.angle,item.height);
        target.drawImage(img,{x,y,width:item.width,height:item.height,rotate:degrees(item.angle)});
      }
    }
  }
  return output.save();
}
$('save').onclick=async()=>{
  if(!pages.length)return;
  $('save').disabled=true;status('PDF wird gespeichert …');
  try{
    const bytes=await exportPdf(),url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const a=document.createElement('a');a.href=url;a.download='Bearbeitet_'+(sources.get(pages[0].source).name.replace(/\.pdf$/i,''))+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);status('PDF heruntergeladen.');
  }catch(e){status('Speichern fehlgeschlagen: '+e.message);alert('Speichern fehlgeschlagen: '+e.message);}
  finally{$('save').disabled=!pages.length;}
};
document.addEventListener('keydown',e=>{
  if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)||$('signDialog').open)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$('undo').click();}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();$('save').click();}
  if(e.key==='Delete'||e.key==='Backspace')$('remove').click();
  if(e.key==='Escape')setTool('select');
});
listPages();
