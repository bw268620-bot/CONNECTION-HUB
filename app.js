const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const tz=n=>'TZS '+Number(n).toLocaleString('en-US');
const say=t=>{const m=$('#msg');m.textContent=t;m.style.display='block';clearTimeout(say.t);say.t=setTimeout(()=>m.style.display='none',5000)};
let db,me=null,admin=false;
const must=r=>{if(r.error)throw r.error;return r.data};
const pub=p=>p?db.storage.from('media').getPublicUrl(p).data.publicUrl:'logo.svg';
const form=(id,fn)=>$(id).onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{await fn(Object.fromEntries(new FormData(e.target)),e.target)}catch(x){say('Imeshindikana: '+x.message)}b.disabled=false};
const card=v=>`<div class="card"><a href="#video/${v.id}"><img class="th" src="${pub(v.thumb_path)}" alt=""></a><h3>${esc(v.title)}</h3><small>${esc(v.category)}</small><br><b>${tz(v.price)}</b><br><a class="btn" href="#video/${v.id}">Tazama maelezo</a></div>`;
const videos=async()=>must(await db.from('videos').select('*').order('created_at',{ascending:false}));
const myOrders=async()=>me?must(await db.from('orders').select('*').eq('user_id',me.id).order('created_at',{ascending:false})):[];

const pages={
async ''(){const all=(await videos()).filter(v=>v.published),cats=[...new Set(all.map(v=>v.category))];
 app.innerHTML=`<section class="hero"><img src="logo.svg" width="110" alt=""><h1>CONNECTION HUB</h1><p>Video za kipekee. Tazama kionjo bure, lipia unayoipenda.</p><a class="btn" href="#" id="go">Angalia video</a></section><h2 id="soko">Soko la video</h2><input id="q" placeholder="Tafuta video..." aria-label="Tafuta"><select id="c" aria-label="Aina"><option value="">Aina zote</option>${cats.map(c=>`<option>${esc(c)}</option>`).join('')}</select><div class="grid" id="list"></div>`;
 const draw=()=>{const q=$('#q').value.toLowerCase(),c=$('#c').value;$('#list').innerHTML=all.filter(v=>(!c||v.category===c)&&(v.title+v.description).toLowerCase().includes(q)).map(card).join('')||'<p>Hakuna video bado.</p>'};
 $('#q').oninput=$('#c').onchange=draw;$('#go').onclick=e=>{e.preventDefault();$('#soko').scrollIntoView()};draw()},
async video(id){const v=must(await db.from('videos').select('*').eq('id',id).single()),o=(await myOrders()).find(o=>o.video_id===id&&o.status!=='rejected');
 let h=`<h2>${esc(v.title)}</h2>`;
 if(o?.status==='approved'){const s=must(await db.storage.from('videos').createSignedUrl(v.video_path,3600));
  h+=`<div class="wrap"><video controls playsinline controlslist="nodownload" disablepictureinpicture oncontextmenu="return false" src="${s.signedUrl}"></video><span class="wm">${esc(me.email)}</span></div>`}
 else h+=v.trailer_path?`<video controls playsinline poster="${pub(v.thumb_path)}" src="${pub(v.trailer_path)}"></video><small>Kionjo cha bure</small>`:`<img class="th" src="${pub(v.thumb_path)}" alt="">`;
 h+=`<p>${esc(v.description)}</p>`;
 if(!o){h+=`<div class="box"><h3>Lipia kwa HaloPesa</h3>Lipa Namba<div class="num">327412214</div><button id="cp">Nakili namba</button><br>Jina: <b>ANORD LADISLAUS</b><br>Kiasi: <b>${tz(v.price)}</b><ol><li>Fungua HaloPesa, chagua kulipa kwa Lipa Namba.</li><li>Hakikisha jina ni ANORD LADISLAUS, kisha lipa.</li><li>Jaza namba ya muamala kutoka kwenye SMS.</li></ol><b>Usimpe mtu yeyote PIN yako. Hatuiombi kamwe.</b>`+
  (me?`<form id="pay"><input name="phone" inputmode="tel" placeholder="Simu uliyotumia kulipa" required><input name="ref" placeholder="Namba ya muamala" required><button>Tuma uthibitisho</button></form>`:`<p><a class="btn" href="#ingia">Ingia ili ulipie</a></p>`)+'</div>'}
 else if(o.status==='pending')h+=`<div class="box">Malipo yako (${esc(o.txn_ref)}) yanasubiri kuhakikiwa. Video itafunguka yakithibitishwa. <button onclick="route()">Angalia tena</button></div>`;
 app.innerHTML=h;
 if($('#cp'))$('#cp').onclick=()=>navigator.clipboard.writeText('327412214').then(()=>say('Imenakiliwa'));
 if($('#pay'))form('#pay',async f=>{must(await db.rpc('submit_payment',{vid:id,ref:f.ref,phone:f.phone}));say('Imetumwa. Subiri uhakiki.');route()})},
async ingia(){app.innerHTML=`<h2>Ingia</h2><form id="in"><input name="email" type="email" placeholder="Barua pepe" required><input name="password" type="password" placeholder="Nywila" required><button>Ingia</button></form><h2>Fungua akaunti</h2><form id="up"><input name="name" placeholder="Jina kamili" required><input name="phone" inputmode="tel" placeholder="Simu" required><input name="email" type="email" placeholder="Barua pepe" required><input name="password" type="password" minlength="8" placeholder="Nywila (herufi 8+)" required><button>Jisajili</button></form>`;
 form('#in',async f=>{must(await db.auth.signInWithPassword(f));location.hash=''});
 form('#up',async({email,password,...data})=>{const d=must(await db.auth.signUp({email,password,options:{data}}));if(d.session)location.hash='';else say('Thibitisha barua pepe yako, kisha ingia.')})},
async maktaba(){if(!me)return location.hash='ingia';const o=await myOrders(),v=await videos();
 app.innerHTML='<h2>Video zangu</h2>'+(o.map(o=>{const x=v.find(v=>v.id===o.video_id);return x?`<div class="box"><a href="#video/${x.id}">${esc(x.title)}</a><br>${tz(o.amount)}, ${{pending:'Inasubiri',approved:'Imefunguliwa',rejected:'Imekataliwa'}[o.status]}</div>`:''}).join('')||'<p>Bado hujanunua video. <a href="#">Angalia soko</a></p>')},
async masharti(){app.innerHTML='<h2>Masharti</h2><div class="box"><p>Maudhui ya ngono, video za mtu bila ridhaa yake, chochote kinachohusu mtoto kwa njia ya unyonyaji, na kazi za wengine bila ruhusa haviruhusiwi.</p><p>Usirekodi wala kusambaza video ulizonunua.</p><p>Malipo huhakikiwa na msimamizi kabla video kufunguliwa. Hatuombi PIN.</p></div>'},
async admin(tab='muhtasari',eid){if(!admin)return location.hash='';
 let h='<h2>Dashibodi</h2><p>'+['muhtasari','malipo','video','wateja'].map(t=>`<a class="btn" href="#admin/${t}">${t}</a>`).join('')+'</p>';
 const v=await videos(),users=must(await db.from('profiles').select('*').order('created_at',{ascending:false})),orders=must(await db.from('orders').select('*').order('created_at',{ascending:false}).limit(1000));
 const U=id=>users.find(u=>u.id===id)||{},V=id=>v.find(x=>x.id===id)||{};
 if(tab==='muhtasari'){const s=must(await db.rpc('stats'));const now=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Dar_es_Salaam'});
  const get=(k,l)=>s.find(r=>r.kind===k&&r.label===l)?.total||0;
  h+=`<div class="box">Leo<div class="num">${tz(get('siku',now))}</div>Mwezi huu<div class="num">${tz(get('mwezi',now.slice(0,7)))}</div>Wateja: ${users.length}. Video: ${v.length}. Yanayosubiri: ${orders.filter(o=>o.status==='pending').length}</div>`+['siku','mwezi'].map(k=>`<h3>Mapato kwa ${k}</h3>`+s.filter(r=>r.kind===k).slice(0,31).map(r=>`<div>${r.label}: ${tz(r.total)}</div>`).join('')).join('')}
 if(tab==='malipo')h+='<input id="f" placeholder="Tafuta muamala, simu, jina, hali">'+orders.map(o=>`<div class="box row"><b>${esc(o.txn_ref)}</b>, ${tz(o.amount)} (${o.status})<br>${esc(U(o.user_id).name)}, ${esc(o.payer_phone)}<br>${esc(V(o.video_id).title)}<br><small>${new Date(o.created_at).toLocaleString('sw-TZ')}</small><br>${o.status!=='approved'?`<button data-o="${o.id}" data-ok="1">Thibitisha</button>`:''}${o.status!=='rejected'?`<button data-o="${o.id}" data-ok="">Kataa / Funga</button>`:''}</div>`).join('');
 if(tab==='wateja')h+='<input id="f" placeholder="Tafuta mteja">'+users.map(u=>`<div class="box row">${esc(u.name)}<br>${esc(u.phone)}, ${esc(u.email)}<br>Manunuzi: ${orders.filter(o=>o.user_id===u.id&&o.status==='approved').length}<br><button data-u="${u.id}" data-b="${u.blocked?'':1}">${u.blocked?'Mfungulie':'Mzuie'}</button></div>`).join('');
 const e=V(eid);
 if(tab==='video'){const file=(n,l,a)=>`<label>${l}<input type="file" name="${n}" accept="${a}" ${n==='video'&&!e.id?'required':''}></label>`;
  h+=`<form id="vf"><h3>${e.id?'Hariri video':'Pakia video mpya'}</h3><input name="title" placeholder="Jina" value="${esc(e.title)}" required><textarea name="description" placeholder="Maelezo">${esc(e.description)}</textarea><input name="category" placeholder="Aina (mf. Vichekesho)" value="${esc(e.category)}" required><input name="price" type="number" min="1" placeholder="Bei TZS" value="${esc(e.price)}" required>${file('thumb','Picha ya jalada','image/*')}${file('trailer','Kionjo (bure)','video/*')}${file('video','Video kamili (faragha)','video/*')}<label><input type="checkbox" name="pub" style="width:auto" ${e.published===false?'':'checked'}> Ionekane sokoni</label><br><button>Hifadhi</button></form>`+v.map(x=>`<div class="box">${esc(x.title)}, ${tz(x.price)}${x.published?'':' (imefichwa)'}<br><a class="btn" href="#admin/video/${x.id}">Hariri</a><button data-d="${x.id}">Futa</button></div>`).join('')}
 app.innerHTML=h;
 if($('#f'))$('#f').oninput=ev=>document.querySelectorAll('.row').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(ev.target.value.toLowerCase()));
 if($('#vf'))form('#vf',async(f,el)=>{const row={title:f.title,description:f.description,category:f.category.trim(),price:+f.price,published:!!f.pub},added=[],old=[];
  try{for(const [n,b,col] of [['thumb','media','thumb_path'],['trailer','media','trailer_path'],['video','videos','video_path']]){const x=el[n].files[0];if(!x)continue;
    say('Inapakia '+n+'... usifunge ukurasa');const p=crypto.randomUUID()+'.'+x.name.split('.').pop();must(await db.storage.from(b).upload(p,x,{contentType:x.type}));row[col]=p;added.push([b,p]);if(e[col])old.push([b,e[col]])}
   must(await(e.id?db.from('videos').update(row).eq('id',e.id):db.from('videos').insert(row)))}
  catch(x){for(const [b,p] of added)await db.storage.from(b).remove([p]);throw x}
  for(const [b,p] of old)await db.storage.from(b).remove([p]);say('Imehifadhiwa');location.hash='admin/video';route()});
 app.querySelectorAll('button[data-o],button[data-u],button[data-d]').forEach(b=>b.onclick=async()=>{const d=b.dataset;
  if(!b.ok){b.ok=1;b.textContent='Bonyeza tena kuthibitisha';return}
  try{if(d.o)must(await db.rpc('review',{oid:d.o,ok:!!d.ok}));
   else if(d.u)must(await db.rpc('set_blocked',{uid:d.u,b:!!d.b}));
   else{const x=V(d.d),r=await db.from('videos').delete().eq('id',x.id);if(r.error)throw Error(r.error.code==='23503'?'Video ina malipo. Ifiche badala ya kuifuta.':r.error.message);
    await db.storage.from('videos').remove([x.video_path]);await db.storage.from('media').remove([x.thumb_path,x.trailer_path].filter(Boolean))}
   say('Imekamilika');route()}catch(x){say(x.message)}})}
};
async function route(){try{
 me=(await db.auth.getSession()).data.session?.user||null;admin=me?must(await db.rpc('is_admin')):false;
 $('#nav').innerHTML='<a href="#">Nyumbani</a>'+(me?'<a href="#maktaba">Video zangu</a>'+(admin?'<a href="#admin">Admin</a>':'')+'<a href="#" id="out">Toka</a>':'<a href="#ingia">Ingia / Jisajili</a>');
 if($('#out'))$('#out').onclick=async e=>{e.preventDefault();await db.auth.signOut();location.hash='';route()};
 const [p,a,b]=location.hash.slice(1).split('/');await(pages[p]||pages[''])(a,b)}catch(x){app.innerHTML='<div class="box">Hitilafu: '+esc(x.message)+'</div>'}}
if(!CFG.url||!CFG.key)app.innerHTML='<div class="box">Mfumo haujaunganishwa. Jaza <b>config.js</b> kama MWONGOZO.md unavyoeleza.</div>';
else{db=supabase.createClient(CFG.url,CFG.key);onhashchange=route;route()}
let ip;onbeforeinstallprompt=e=>{e.preventDefault();ip=e;$('#inst').hidden=false};$('#inst').onclick=()=>{ip.prompt();$('#inst').hidden=true};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
