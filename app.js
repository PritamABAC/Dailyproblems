import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.0/+esm';
import QRCode from 'https://cdn.jsdelivr.net/npm/qrcode@1.5.3/+esm';
import {intro} from './intro.js';
import {SUPABASE_URL as U, SUPABASE_KEY as K} from './config.js';
const db=createClient(U,K),$=s=>document.querySelector(s),app=$('#app');
let me=null,tab='feed',timer;
const TZ='Asia/Bangkok';let off=0;const now=()=>Date.now()+off;
const baht=n=>'฿'+n,hm=d=>new Date(d).toLocaleTimeString('en-US',{timeZone:TZ,hour:'numeric',minute:'2-digit',hour12:true});
const day=d=>new Date(d).toLocaleDateString('en-CA',{timeZone:TZ});
const when=d=>day(d)==day(now())?hm(d):new Date(d).toLocaleDateString('en-GB',{timeZone:TZ,weekday:'short'})+' '+hm(d);
const bkk=ms=>new Date(now()+ms+252e5).toISOString().slice(0,16),iso=v=>new Date(v+':00+07:00').toISOString();
async function sync(){try{const a=Date.now(),{data,error}=await db.rpc('server_time');if(!error&&data)off=new Date(data)-(a+Date.now())/2}catch{}}
const frac=l=>Math.min(1,Math.max(0,(now()-new Date(l.opens_at))/(new Date(l.closes_at)-new Date(l.opens_at))));
const price=l=>Math.round(l.start_price-(l.start_price-l.floor_price)*frac(l));
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const p2=n=>String(n).padStart(2,'0'),left=ms=>{if(ms<=0)return'Closed';const t=Math.floor(ms/1e3),h=Math.floor(t/3600),m=Math.floor(t%3600/60);return h>=24?`${Math.floor(h/24)}d ${h%24}h left`:h?`${h}h ${p2(m)}m left`:m?`${m}m ${p2(t%60)}s left`:`${t}s left`};
const loc=bkk;
const toast=(m,ms=3200)=>{const t=$('#toast');t.textContent=m;t.className='show';setTimeout(()=>t.className='',ms)};
const shrink=async f=>{const i=await createImageBitmap(f),s=Math.min(1,1000/i.width),c=document.createElement('canvas');c.width=i.width*s;c.height=i.height*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.8))};

async function boot(){await sync();const{data:{session}}=await db.auth.getSession();await setUser(session?.user);db.auth.onAuthStateChange((_,s)=>{if(s?.user?.id!==me?.id)setUser(s?.user)})}
async function setUser(u){me=null;if(u){const{data,error}=await db.from('profiles').select('*').eq('id',u.id).single();me=data;if(error)toast('Logged in, but your profile could not load: '+error.message+'. Check the API key in config.js and that schema.sql and fix.sql were run.',12000)}tab=me?.role==='seller'?'sell':'feed';render()}
function nav(){const t=me?(me.role==='seller'?[['sell','My listings'],['new','New listing'],['scan','Collect order']]:[['feed','Browse'],['mine','My orders']]):[['feed','Browse'],['auth','Log in']];
$('#nav').innerHTML=t.map(([k,l])=>`<button class="${tab==k?'on':''}" data-t="${k}">${l}</button>`).join('')+(me?'<button data-t="out">Log out</button>':'');
$('#nav').onclick=e=>{const k=e.target.dataset.t;if(!k)return;if(k=='out'){db.auth.signOut();return}tab=k;render()}}
function render(){clearInterval(timer);nav();({feed,mine,sell,new:newL,scan,auth})[tab]()}

const card=l=>`<article class="card">${l.demo?`<div class="ph">${l.emoji}</div>`:`<img src="${esc(l.photo_url)}" alt="${esc(l.title)}" loading="lazy">`}<div class="b"><div class="row"><h3>${esc(l.title)}</h3><span class="tag">${l.portions} left</span></div><p class="shop">${esc(l.profiles?.shop||'Stall')}</p><p>${esc(l.description)}</p><p class="meta">Cooked ${when(l.cooked_at)} · Eat by ${when(l.eat_by)}</p><div class="row"><div><b class="price" id="p${l.id}"></b><s>${baht(l.start_price)}</s></div><span class="time" id="t${l.id}"></span></div><div class="bar"><i id="b${l.id}"></i></div>${l.demo?'<button class="btn" disabled>Sample listing</button>':`<button class="btn" data-r="${l.id}">Reserve at current price</button>`}</div></article>`;
const tick=L=>L.forEach(l=>{const p=$('#p'+l.id);if(!p)return;const ms=new Date(l.closes_at)-now();p.textContent=baht(price(l));$('#t'+l.id).textContent=left(ms);$('#b'+l.id).style.width=frac(l)*100+'%';if(ms<=0)p.closest('.card').querySelector('.btn').disabled=true});
const demo=()=>[['🍛','Green curry rice','Cooked this afternoon, still great',60,45,6],['🍜','Boat noodles','Last bowls of the day',80,55,4],['🍰','Mango sticky rice','Fresh box, pack and go',60,45,8]].map(([e,t,d,a,f,p],i)=>({id:'d'+i,demo:1,emoji:e,title:t,description:d,start_price:a,floor_price:f,portions:p,opens_at:new Date(now()-36e5),closes_at:new Date(now()+(2+i)*36e5),cooked_at:new Date(now()-72e5),eat_by:new Date(now()+(4+i)*36e5),profiles:{shop:'Sample stall'}}));
async function feed(){app.innerHTML=`<section class="hero"><div><h1>Good food.<br>Falling prices.</h1><p>Stalls list what is left at closing time. The price drops every second until it is gone.</p>${me?'':'<button class="btn go">Get started</button> '}</div><div class="float"><span>฿60</span><b>฿45</b></div></section><h2>Available now</h2><div id="grid" class="grid"></div>`;
$('.go')?.addEventListener('click',()=>{tab='auth';render()});
const load=()=>db.from('listings').select('*,profiles(shop)').gt('closes_at',new Date(now()).toISOString()).gt('portions',0).order('closes_at');
const{data:D,error}=await load();if(error)toast('Could not load listings: '+error.message,12000);
let real=D||[],data=real.length?real:demo();const g=$('#grid'),sig=d=>d.map(l=>l.id+l.portions).join(),note='<p class="note">Sample listings. Real ones appear here when stalls post them.</p>';
$('.note')?.remove();if(!real.length)g.insertAdjacentHTML('beforebegin',note);
const paint=()=>{g.innerHTML=data.map(card).join('');tick(data)};paint();
clearInterval(timer);timer=setInterval(()=>tick(data),1000);document.onvisibilitychange=()=>{if(!document.hidden)tick(data)};
const poll=setInterval(async()=>{if(!g.isConnected)return clearInterval(poll);const{data:N}=await load();if(!N||sig(N)==sig(real))return;real=N;$('.note')?.remove();if(!N.length)g.insertAdjacentHTML('beforebegin',note);data=N.length?N:demo();paint()},20000);
g.onclick=e=>{const id=e.target.dataset.r;if(id)reserve(id)}}
async function reserve(id){if(!me){toast('Log in or sign up to reserve');tab='auth';return render()}
if(me.role!=='buyer')return toast('Stall accounts cannot reserve. Use a student account.');
const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="sheet"><h2>How will you carry it?</h2><p class="sub">Cut the plastic. Returned boxes get the ฿20 deposit back.</p><div class="opts"><button data-b="own"><em>🥡</em><b>I have my own box</b><span>Bring it to pickup. ฿0 extra</span></button><button data-b="new"><em>♻️</em><b>Get a new reusable box</b><span>+฿20 refundable deposit</span></button></div><button class="ghost" data-b="">Cancel</button></div>`;document.body.append(m);
m.onclick=async e=>{const b=e.target.closest('[data-b]')?.dataset.b;if(b===undefined&&e.target!==m)return;m.remove();if(!b)return;const{error}=await db.rpc('reserve',{lid:id,box:b});if(error)return toast(error.message);toast('Reserved. Show your code at pickup.');tab='mine';render()}}
async function mine(){app.innerHTML='<h1>My orders</h1><div id="o" class="list"></div>';
const{data}=await db.from('reservations').select('*,listings(title,photo_url,closes_at,eat_by,profiles(shop))').eq('buyer_id',me.id).order('created_at',{ascending:false});
$('#o').innerHTML=data?.length?data.map(r=>`<div class="order"><img src="${esc(r.listings.photo_url)}" alt=""><div><h3>${esc(r.listings.title)}</h3><p class="shop">${esc(r.listings.profiles?.shop)}</p><p>You pay ${baht(r.price)}${r.box=='new'?' + ฿20 box deposit':' · own box'} · <b>${r.status=='collected'?'Collected':'Ready for pickup'}</b></p><p class="meta">Collect by ${when(r.listings.closes_at)} · Eat by ${when(r.listings.eat_by)}</p><p class="code">${r.code}</p></div><canvas data-c="${r.code}"></canvas></div>`).join(''):'<p class="empty">No orders yet. Browse and reserve a meal.</p>';
document.querySelectorAll('[data-c]').forEach(c=>QRCode.toCanvas(c,c.dataset.c,{width:104,margin:1}))}

async function sell(){app.innerHTML='<h1>My listings</h1><button class="btn add" id="add">+ Post leftover food</button><div id="st" class="stats"></div><div id="l" class="list"></div>';$('#add').onclick=()=>{tab='new';render()};
const{data:L=[]}=await db.from('listings').select('*').eq('seller_id',me.id).order('created_at',{ascending:false});
const{data:R=[]}=L.length?await db.from('reservations').select('price,status').in('listing_id',L.map(l=>l.id)):{};
const done=R.filter(r=>r.status=='collected');
$('#st').innerHTML=`<div><b>${baht(done.reduce((a,r)=>a+r.price,0))}</b><span>recovered</span></div><div><b>${done.length}</b><span>portions saved</span></div><div><b>${R.length-done.length}</b><span>waiting pickup</span></div>`;
$('#l').innerHTML=L.length?L.map(l=>`<div class="order"><img src="${esc(l.photo_url)}" alt=""><div><h3>${esc(l.title)}</h3><p>Now <b id="sp${l.id}">${baht(price(l))}</b> · lowest ${baht(l.floor_price)} · ${l.portions} left</p><p class="meta">Closes ${when(l.closes_at)} · <span id="sl${l.id}"></span></p></div><button class="ghost" data-d="${l.id}">Delete</button></div>`).join(''):'<p class="empty">No listings yet. Add what is left at closing time.</p>';
const upd=()=>L.forEach(l=>{const a=$('#sp'+l.id);if(a){a.textContent=baht(price(l));$('#sl'+l.id).textContent=left(new Date(l.closes_at)-now())}});upd();timer=setInterval(upd,1000);
$('#l').onclick=async e=>{const id=e.target.dataset.d;if(id&&confirm('Delete this listing?')){await db.from('listings').delete().eq('id',id);sell()}}}
function newL(){app.innerHTML=`<h1>List leftover food</h1><form id="f" class="form"><label class="drop"><span>Tap to add a photo of the food</span><input type="file" name="photo" accept="image/*" required></label><label>Dish name<input name="title" maxlength="60" required></label><label>Description<textarea name="description" rows="3"></textarea></label><div class="two"><label>Start price (฿)<input name="start_price" type="number" min="1" required></label><label>Lowest price (฿)<input name="floor_price" type="number" min="1" required></label></div><div class="two"><label>Portions<input name="portions" type="number" min="1" value="5" required></label><label>Closing time<input name="closes_at" type="datetime-local" value="${loc(72e5)}" required></label></div><div class="two"><label>Cooked at<input name="cooked_at" type="datetime-local" value="${loc(-36e5)}" required></label><label>Eat by<input name="eat_by" type="datetime-local" value="${loc(108e5)}" required></label></div><button class="btn">Publish listing</button></form>`;
$('[name=photo]').onchange=e=>{const f=e.target.files[0];if(f)$('.drop').insertAdjacentHTML('beforeend',`<img src="${URL.createObjectURL(f)}" alt="">`)};
$('#f').onsubmit=async e=>{e.preventDefault();const b=e.submitter,f=Object.fromEntries(new FormData(e.target));
if(+f.floor_price>+f.start_price)return toast('Lowest price must not be above the start price');const T=k=>new Date(iso(f[k])).getTime();if(T('closes_at')<=now())return toast('Closing time must be in the future');if(T('cooked_at')>now())return toast('Cooked time cannot be in the future');if(T('eat_by')<=T('closes_at'))return toast('Eat by must be after the closing time');b.disabled=true;
const path=`${me.id}/${Date.now()}.jpg`,up=await db.storage.from('food').upload(path,await shrink(f.photo),{contentType:'image/jpeg'});
if(up.error){b.disabled=false;return toast(up.error.message)}
const row={...f,photo_url:db.storage.from('food').getPublicUrl(path).data.publicUrl,seller_id:me.id,start_price:+f.start_price,floor_price:+f.floor_price,portions:+f.portions};delete row.photo;
['cooked_at','eat_by','closes_at'].forEach(k=>row[k]=iso(row[k]));
const{error}=await db.from('listings').insert(row);b.disabled=false;if(error)return toast(error.message);toast('Listing published');tab='sell';render()}}
function scan(){app.innerHTML='<h1>Collect an order</h1><p class="sub">Type the code shown on the student\'s phone.</p><form id="f" class="form"><input name="c" placeholder="Pickup code" maxlength="8" autocapitalize="characters" required><button class="btn">Confirm pickup</button></form>';
$('#f').onsubmit=async e=>{e.preventDefault();const{data,error}=await db.rpc('collect',{c:new FormData(e.target).get('c').trim().toUpperCase()});if(error)return toast(error.message);toast('Collected: '+data);e.target.reset()}}
function auth(){let m='in';const draw=()=>{app.innerHTML=`<h1>${m=='in'?'Welcome back':'Create your account'}</h1><form id="f" class="form">${m=='up'?'<div class="seg"><label><input type="radio" name="role" value="buyer" checked>Student</label><label><input type="radio" name="role" value="seller">Stall owner</label></div><input name="shop" placeholder="Your name or stall name" required>':''}<input name="email" type="email" placeholder="Email" required><input name="password" type="password" placeholder="Password (6+ characters)" minlength="6" required><p id="msg" class="msg"></p><button class="btn">${m=='in'?'Log in':'Sign up'}</button><button type="button" class="ghost" id="sw">${m=='in'?'New here? Sign up':'Have an account? Log in'}</button></form>`;
$('#sw').onclick=()=>{m=m=='in'?'up':'in';draw()};
$('#f').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const r=m=='in'?await db.auth.signInWithPassword(f):await db.auth.signUp({email:f.email,password:f.password,options:{data:{role:f.role,shop:f.shop}}});if(r.error)$('#msg').textContent=r.error.message;else if(m=='up'&&!r.data.session)$('#msg').textContent='Account created, but Supabase still wants email confirmation. Turn off Confirm email in Supabase Authentication, then log in.'}};draw()}
intro(false);boot();
