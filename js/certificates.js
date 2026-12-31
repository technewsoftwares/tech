(() => {
  'use strict';
  const el = id => document.getElementById('cert-' + id);
  const local = location.protocol === 'file:';
  const date = s => new Date(s+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  const days = r => (Date.parse(r.end)-Date.parse(r.start))/86400000+1;
  const pattern = /^TNS-INT-[A-Z0-9]+-[A-Z0-9]+$/;
  let version=0;
  function display(r){
    const info=el('info');
    info.replaceChildren();
    const values={'Certificate ID':r.id,'Intern':r.student,'College':r.college,'Internship':r.domain,
      'Start date':date(r.start),'End date':date(r.end),'Duration':days(r)+' calendar day'+(days(r)===1?'':'s'),
      'Issue date':date(r.issued),'Work completed':r.work,'Issued by':'Tech New Softwares'};
    for(const [label,value] of Object.entries(values)){
      if(!value) continue;
      const group=document.createElement('div');
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;dd.textContent=value;
      group.append(dt,dd);info.append(group);
    }
  }
  const pdfPanel = document.createElement('section');
  pdfPanel.hidden = true;
  pdfPanel.setAttribute('aria-label','Certificate PDF');
  pdfPanel.style.cssText = 'border-top:1px solid #e2e8f0;padding-top:18px;margin-top:18px';
  el('info').after(pdfPanel);

  function clearPdf(){
    pdfPanel.hidden = true;
    pdfPanel.replaceChildren();
  }

  async function showPdf(id, current){
    const url = new URL('/certificates/'+id+'.pdf', location.origin).href;
    pdfPanel.hidden = false;
    pdfPanel.textContent = 'Checking PDF availability…';
    try {
      const result = await fetch(url, {method:'HEAD',cache:'no-store',credentials:'omit'});
      if(current!==version)return;
      if(!result.ok || !/^application\/pdf\b/i.test(result.headers.get('content-type') || '')){
        pdfPanel.textContent = 'The certificate PDF is not available yet. Please contact Tech New Softwares.';
        return;
      }
    } catch {
      if(current===version)pdfPanel.textContent='Could not load the PDF. Please try again.';
      return;
    }
    const row = document.createElement('div');
    row.style.cssText='display:flex;align-items:center;gap:16px 26px;flex-wrap:wrap';
    const box = document.createElement('div');
    box.style.cssText='flex:1 1 270px;min-width:0';
    const title=document.createElement('h3');
    title.textContent='Internship certificate';
    const message=document.createElement('p');
    message.style.cssText='margin:6px 0 16px;color:#475569';
    message.textContent='Open the PDF or save a copy to your device.';
    const actions=document.createElement('div');
    actions.style.cssText='display:flex;gap:10px;flex-wrap:wrap';
    for(const save of [false,true]){
      const a=document.createElement('a');
      a.href=url;
      a.textContent=save?'Download PDF':'Open PDF';
      a.style.cssText='display:inline-block;padding:11px 16px;border-radius:9px;font-weight:600;text-decoration:none;border:1px solid #cc0020;'+(save?'background:#cc0020;color:white':'background:white;color:#bf001c');
      if(save)a.download=id+'.pdf';
      else {a.target='_blank';a.rel='noopener';}
      actions.append(a);
    }
    box.append(title,message,actions);
    row.append(box);
    pdfPanel.replaceChildren(row);
    if(typeof qrcode==='function'){
      const qr=qrcode(0,'M');
      qr.addData(url);
      qr.make();
      const size=qr.getModuleCount(),unit=10;
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=(size+8)*unit;
      canvas.style.cssText='display:block;width:184px;max-width:100%;height:auto;background:white';
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label','QR code for certificate '+id);
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='#000';
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        if(qr.isDark(y,x))ctx.fillRect((x+4)*unit,(y+4)*unit,unit,unit);
      }
      row.prepend(canvas);
      message.textContent='Scan the QR code to open your PDF on another device, or use the buttons below.';
    }
  }
  async function verify(){
    clearPdf();
    const current=++version, id=el('id').value.trim().toUpperCase();
    const status=el('status');
    status.className='';el('info').replaceChildren();
    if(!pattern.test(id)){status.textContent='Check the full certificate ID, including the hyphens.';return;}
    if(local){location.href=link(id);return;}
    status.textContent='Checking certificate…';
    try{
      const result=await fetch('/certificates/'+id+'.json',{cache:'no-store',credentials:'omit'});
      if(current!==version)return;
      if(result.status===404){status.textContent='Certificate not found. Check the ID or contact Tech New Softwares.';return;}
      if(!result.ok)throw Error();
      const record=await result.json();
      if(current!==version)return;
      if(record.id!==id)throw Error();
      if(record.status==='revoked'){status.textContent='Certificate revoked.';return;}
      if(record.status!=='valid'||!record.student||!record.domain||!(days(record)>0)||!(Date.parse(record.issued)>=Date.parse(record.end)))throw Error();
      display(record);status.textContent='Certificate verified';status.className='valid';
      void showPdf(id,current);
    }catch(e){if(current===version)status.textContent='Unable to verify this record. Try again or contact Tech New Softwares.';}
  }
  function link(id){return 'https://technewsoftwares.in/internships.html#certificates?id='+id;}
  el('search').onsubmit=e=>{e.preventDefault();verify();};
  el('id').oninput=()=>{clearPdf();version++;el('info').replaceChildren();el('status').textContent='';};
  function scan(){
    const match=location.hash.match(/^#certificates\?id=([A-Za-z0-9-]+)$/);
    if(match){el('id').value=match[1];verify();document.getElementById('certificates').scrollIntoView();}
  }
  window.addEventListener('hashchange',scan);
  scan();
  if(!local)return;
  el('editor').hidden=false;
  el('editor').open=true;
  const form=el('prepare'),now=new Date();
  const today=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  form.elements.issued.value=today;
  form.querySelectorAll('[type=date]').forEach(input=>input.max=today);
  form.oninput=()=>{el('files').hidden=true;el('error').textContent='';el('info').replaceChildren();el('status').textContent='';};
  form.onsubmit=e=>{
    e.preventDefault();
    const r=Object.fromEntries(new FormData(form));
    for(const k of Object.keys(r))r[k]=r[k].trim();
    if(!(days(r)>0)||r.issued<r.end){el('error').textContent='Choose dates in order, from start to end to issue date.';return;}
    const random=Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
    r.id='TNS-INT-'+r.issued.slice(0,4)+'-'+random;r.status='valid';
    const qr=qrcode(0,'M');qr.addData(link(r.id));qr.make();
    const n=qr.getModuleCount(),canvas=el('qr'),unit=14;
    canvas.width=canvas.height=(n+8)*unit;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='black';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*unit,(y+4)*unit,unit,unit);
    el('png').href=canvas.toDataURL('image/png');el('png').download=r.id+'.png';
    el('json').href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(r,null,2));el('json').download=r.id+'.json';
    el('files').hidden=false;el('note').textContent='Unpublished preview · '+r.id+' · '+days(r)+' calendar days';
    el('status').textContent='Local preview only';display(r);
    el('files').scrollIntoView({block:'nearest'});
  };
})();
