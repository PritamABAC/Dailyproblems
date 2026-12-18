const S=[
`<h2>Tired of waiting in a queue?</h2><div class="stage"><div class="clock">⏰</div><div class="lane"><i class="st">🍜</i>${[0,1,2,3,4].map(i=>`<span style="--i:${i}">🧍</span>`).join('')}</div></div>`,
`<h2>Hate plastic?</h2><div class="stage"><div class="junk">${['🛍️','🥡','🥤','🛍️','🥡','🥤','🛍️'].map((e,i)=>`<span style="--i:${i}">${e}</span>`).join('')}</div><div class="pop"><div class="cube">${[['translateZ(50px)','♻️'],['rotateY(180deg) translateZ(50px)','♻️'],['rotateY(90deg) translateZ(50px)','฿20'],['rotateY(-90deg) translateZ(50px)','฿20'],['rotateX(90deg) translateZ(50px)','🌱'],['rotateX(-90deg) translateZ(50px)','🌱']].map(([t,x])=>`<i style="transform:${t}">${x}</i>`).join('')}</div></div></div><p>Use a reusable box. The ฿20 deposit comes back when you return it.</p>`,
`<h2>Want good food at cheaper prices?</h2><div class="stage"><div class="tag3d"><b>฿60</b><b class="bk">฿45</b></div><div class="chef">🍛</div></div><p>Prices fall every second as closing time gets closer.</p>`,
`<h2>We bring you the solution</h2><div class="stage"><div class="word">${[...'LastBite'].map((c,i)=>`<span style="--i:${i}">${c}</span>`).join('')}</div></div><p>Fresh surplus food. Pre-ordered. No queue.</p>`];
export function intro(force,done=()=>{}){
try{if(!force&&sessionStorage.seen)return done()}catch{}
if(matchMedia('(prefers-reduced-motion:reduce)').matches)return done();
try{sessionStorage.seen=1}catch{}
const o=document.createElement('div');o.id='intro';
o.innerHTML=`<button class="skip">Skip ▸▸</button>${S.map(h=>`<section class="scene">${h}</section>`).join('')}<div class="dots">${S.map(()=>'<i></i>').join('')}</div>`;
document.body.append(o);
const sc=[...o.querySelectorAll('.scene')],dt=[...o.querySelectorAll('.dots i')];let k=-1,t;
const end=()=>{clearTimeout(t);o.classList.add('out');setTimeout(()=>{o.remove();done()},800)};
const next=()=>{k++;if(k>=sc.length)return end();sc.forEach((s,i)=>s.classList.toggle('on',i==k));dt.forEach((d,i)=>d.classList.toggle('on',i<=k));t=setTimeout(next,3300)};
o.querySelector('.skip').onclick=end;
o.onpointermove=e=>{o.style.setProperty('--ry',(e.clientX/innerWidth-.5)*12+'deg');o.style.setProperty('--rx',(.5-e.clientY/innerHeight)*8+'deg')};
next()}
