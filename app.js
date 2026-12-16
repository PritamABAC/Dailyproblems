import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.0/+esm';
import QRCode from 'https://cdn.jsdelivr.net/npm/qrcode@1.5.3/+esm';
import {SUPABASE_URL as U, SUPABASE_KEY as K} from './config.js';
const db=createClient(U,K),$=s=>document.querySelector(s),app=$('#app');
let me=null,tab='feed',timer;
const baht=n=>'฿'+n,hm=d=>new Date(d).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const frac=l=>Math.min(1,Math.max(0,(Date.now()-new Date(l.opens_at))/(new Date(l.closes_at)-new Date(l.opens_at))));
const price=l=>Math.round(l.start_price-(l.start_price-l.floor_price)*frac(l));
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const left=ms=>{if(ms<=0)return'Closed';const m=Math.floor(ms/6e4),h=Math.floor(m/60);return h?`${h}h ${m%60}m left`:`${m}m ${Math.floor(ms/1e3)%60}s left`};
const loc=ms=>new Date(Date.now()+ms-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16);
const toast=m=>{const t=$('#toast');t.textContent=m;t.className='show';setTimeout(()=>t.className='',3000)};
const shrink=async f=>{const i=await createImageBitmap(f),s=Math.min(1,1000/i.width),c=document.createElement('canvas');c.width=i.width*s;c.height=i.height*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.8))};

async function boot(){const{data:{session}}=await db.auth.getSession();await setUser(session?.user);db.auth.onAuthStateChange((_,s)=>{if(s?.user?.id!==me?.id)setUser(s?.user)})}
async function setUser(u){me=null;if(u){const{data}=await db.from('profiles').select('*').eq('id',u.id).single();me=data}tab=me?.role==='seller'?'sell':'feed';render()}
function nav(){const t=me?(me.role==='seller'?[['sell','My listings'],['new','New listing'],['scan','Collect order']]:[['feed','Browse'],['mine','My orders']]):[['feed','Browse'],['auth','Log in']];
$('#nav').innerHTML=t.map(([k,l])=>`<button class="${tab==k?'on':''}" data-t="${k}">${l}</button>`).join('')+(me?'<button data-t="out">Log out</button>':'');
$('#nav').onclick=e=>{const k=e.target.dataset.t;if(!k)return;if(k=='out'){db.auth.signOut();return}tab=k;render()}}
function render(){clearInterval(timer);nav();({feed,mine,sell,new:newL,scan,auth})[tab]()}

const card=l=>`<article class="card"><img src="${esc(l.photo_url)}" alt="${esc(l.title)}" loading="lazy"><div class="b"><div class="row"><h3>${esc(l.title)}</h3><span class="tag">${l.portions} left</span></div><p class="shop">${esc(l.profiles?.shop||'Stall')}</p><p>${esc(l.description)}</p><p class="meta">Cooked ${hm(l.cooked_at)} · Eat by ${hm(l.eat_by)}</p><div class="row"><div><b class="price" id="p${l.id}"></b><s>${baht(l.start_price)}</s></div><span class="time" id="t${l.id}"></span></div><div class="bar"><i id="b${l.id}"></i></div><button class="btn" data-r="${l.id}">Reserve at current price</button></div></article>`;
const tick=L=>L.forEach(l=>{const p=$('#p'+l.id);if(!p)return;const ms=new Date(l.closes_at)-Date.now();p.textContent=baht(price(l));$('#t'+l.id).textContent=left(ms);$('#b'+l.id).style.width=frac(l)*100+'%';if(ms<=0)p.closest('.card').querySelector('.btn').disabled=true});
async function feed(){app.innerHTML='<h1>Good food, falling prices.</h1><p class="sub">Every price drops until closing time. Reserve now or wait, but it might sell out.</p><div id="grid" class="grid"></div>';
const{data}=await db.from('listings').select('*,profiles(shop)').gt('closes_at',new Date().toISOString()).gt('portions',0).order('closes_at');
const g=$('#grid');if(!data?.length){g.innerHTML='<p class="empty">Nothing left right now. New surplus usually appears in the late afternoon.</p>';return}
g.innerHTML=data.map(card).join('');tick(data);timer=setInterval(()=>tick(data),1000);g.onclick=e=>{const id=e.target.dataset.r;if(id)reserve(id)}}
async function reserve(id){if(!me){toast('Log in or sign up to reserve');tab='auth';return render()}
if(me.role!=='buyer')return toast('Stall accounts cannot reserve. Use a student account.');
const{error}=await db.rpc('reserve',{lid:id});if(error)return toast(error.message);toast('Reserved. Show your code at pickup.');tab='mine';render()}
async function mine(){app.innerHTML='<h1>My orders</h1><div id="o" class="list"></div>';
const{data}=await db.from('reservations').select('*,listings(title,photo_url,profiles(shop))').eq('buyer_id',me.id).order('created_at',{ascending:false});
$('#o').innerHTML=data?.length?data.map(r=>`<div class="order"><img src="${esc(r.listings.photo_url)}" alt=""><div><h3>${esc(r.listings.title)}</h3><p class="shop">${esc(r.listings.profiles?.shop)}</p><p>You pay ${baht(r.price)} · <b>${r.status=='collected'?'Collected':'Ready for pickup'}</b></p><p class="code">${r.code}</p></div><canvas data-c="${r.code}"></canvas></div>`).join(''):'<p class="empty">No orders yet. Browse and reserve a meal.</p>';
document.querySelectorAll('[data-c]').forEach(c=>QRCode.toCanvas(c,c.dataset.c,{width:104,margin:1}))}

async function sell(){app.innerHTML='<h1>My listings</h1><div id="st" class="stats"></div><div id="l" class="list"></div>';
const{data:L=[]}=await db.from('listings').select('*').eq('seller_id',me.id).order('created_at',{ascending:false});
const{data:R=[]}=L.length?await db.from('reservations').select('price,status').in('listing_id',L.map(l=>l.id)):{};
const done=R.filter(r=>r.status=='collected');
$('#st').innerHTML=`<div><b>${baht(done.reduce((a,r)=>a+r.price,0))}</b><span>recovered</span></div><div><b>${done.length}</b><span>portions saved</span></div><div><b>${R.length-done.length}</b><span>waiting pickup</span></div>`;
$('#l').innerHTML=L.length?L.map(l=>`<div class="order"><img src="${esc(l.photo_url)}" alt=""><div><h3>${esc(l.title)}</h3><p>Now ${baht(price(l))} · lowest ${baht(l.floor_price)} · ${l.portions} left</p><p class="meta">Closes ${hm(l.closes_at)}</p></div><button class="ghost" data-d="${l.id}">Delete</button></div>`).join(''):'<p class="empty">No listings yet. Add what is left at closing time.</p>';
$('#l').onclick=async e=>{const id=e.target.dataset.d;if(id&&confirm('Delete this listing?')){await db.from('listings').delete().eq('id',id);sell()}}}
function newL(){app.innerHTML=`<h1>List leftover food</h1><form id="f" class="form"><label>Photo<input type="file" name="photo" accept="image/*" required></label><label>Dish name<input name="title" maxlength="60" required></label><label>Description<textarea name="description" rows="3"></textarea></label><div class="two"><label>Start price (฿)<input name="start_price" type="number" min="1" required></label><label>Lowest price (฿)<input name="floor_price" type="number" min="1" required></label></div><div class="two"><label>Portions<input name="portions" type="number" min="1" value="5" required></label><label>Closing time<input name="closes_at" type="datetime-local" value="${loc(72e5)}" required></label></div><div class="two"><label>Cooked at<input name="cooked_at" type="datetime-local" value="${loc(-36e5)}" required></label><label>Eat by<input name="eat_by" type="datetime-local" value="${loc(108e5)}" required></label></div><button class="btn">Publish listing</button></form>`;
$('#f').onsubmit=async e=>{e.preventDefault();const b=e.submitter,f=Object.fromEntries(new FormData(e.target));
if(+f.floor_price>+f.start_price)return toast('Lowest price must not be above the start price');b.disabled=true;
const path=`${me.id}/${Date.now()}.jpg`,up=await db.storage.from('food').upload(path,await shrink(f.photo),{contentType:'image/jpeg'});
if(up.error){b.disabled=false;return toast(up.error.message)}
const row={...f,photo_url:db.storage.from('food').getPublicUrl(path).data.publicUrl,seller_id:me.id,start_price:+f.start_price,floor_price:+f.floor_price,portions:+f.portions};delete row.photo;
['cooked_at','eat_by','closes_at'].forEach(k=>row[k]=new Date(row[k]).toISOString());
const{error}=await db.from('listings').insert(row);b.disabled=false;if(error)return toast(error.message);toast('Listing published');tab='sell';render()}}
function scan(){app.innerHTML='<h1>Collect an order</h1><p class="sub">Type the code shown on the student\'s phone.</p><form id="f" class="form"><input name="c" placeholder="Pickup code" maxlength="8" autocapitalize="characters" required><button class="btn">Confirm pickup</button></form>';
$('#f').onsubmit=async e=>{e.preventDefault();const{data,error}=await db.rpc('collect',{c:new FormData(e.target).get('c').trim().toUpperCase()});if(error)return toast(error.message);toast('Collected: '+data);e.target.reset()}}
function auth(){let m='in';const draw=()=>{app.innerHTML=`<h1>${m=='in'?'Welcome back':'Create your account'}</h1><form id="f" class="form">${m=='up'?'<div class="seg"><label><input type="radio" name="role" value="buyer" checked>Student</label><label><input type="radio" name="role" value="seller">Stall owner</label></div><input name="shop" placeholder="Your name or stall name" required>':''}<input name="email" type="email" placeholder="Email" required><input name="password" type="password" placeholder="Password (6+ characters)" minlength="6" required><button class="btn">${m=='in'?'Log in':'Sign up'}</button><button type="button" class="ghost" id="sw">${m=='in'?'New here? Sign up':'Have an account? Log in'}</button></form>`;
$('#sw').onclick=()=>{m=m=='in'?'up':'in';draw()};
$('#f').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const r=m=='in'?await db.auth.signInWithPassword(f):await db.auth.signUp({email:f.email,password:f.password,options:{data:{role:f.role,shop:f.shop}}});if(r.error)toast(r.error.message);else if(m=='up'&&!r.data.session)toast('Confirm your email, then log in')}};draw()}
boot();
