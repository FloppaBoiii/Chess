
function pieceSvg(p){return '<div class="pc '+p+'"></div>';}
const VAL={P:1,N:3,B:3,R:5,Q:9,K:0};
const B=document.getElementById('board'),A=document.getElementById('arrows'),M=document.getElementById('moves');
let P,S,L,V,sel,dests,mode,over,pre,hl,arrows,bot=true,botT,drag,ghost,rc,promo=null,U=[],GEN=0;
const cur=()=>P[P.length-1];
let cpu='b'; // the computer's color
let started=false,setup=false; // computer games start from the Play button
let end=null; // {winner:'w'|'b'|null, reason} once the game is over
let net=null; // set by online.js during an online game
const mySide=()=>net?net.color:bot?(cpu==='b'?'w':'b'):null;
function leaveOnline(){
  if(!net)return;
  net.close();net=null;B.classList.remove('flip');history.replaceState(null,'',location.pathname);
}

function init(){
  clearTimeout(botT);
  P=[startPos()];S=[];L=[];V=0;U=[];GEN++;
  sel=null;dests=[];mode='n';over=false;end=null;pre=null;promo=null;document.getElementById('promo').classList.remove('on');hl=new Set();arrows=new Set();drag=null;rc=null;
  document.getElementById('mode').textContent=bot?'Mode: vs Computer':'Mode: 2 players';
  if(!net)B.classList.toggle('flip',bot&&cpu==='w');
  sfCancel();sfUi();sideSync();
  render();
}

function san(pos,fr,fc,tr,tc,np,pr){
  const p=pos.b[fr][fc],t=p[1],sq=FL[tc]+(8-tr);let s;
  if(t==='K'&&Math.abs(tc-fc)===2)s=tc>fc?'O-O':'O-O-O';
  else if(t==='P')s=(np.cap?FL[fc]+'x':'')+sq+((tr===0||tr===7)?'='+(pr||'Q'):'');
  else{
    s=t;const o=[];
    for(let r=0;r<8;r++)for(let c=0;c<8;c++)
      if(pos.b[r][c]===p&&(r!==fr||c!==fc)&&has(legal(pos,r,c),tr,tc))o.push([r,c]);
    if(o.length){
      if(!o.some(x=>x[1]===fc))s+=FL[fc];
      else if(!o.some(x=>x[0]===fr))s+=8-fr;
      else s+=FL[fc]+(8-fr);
    }
    s+=(np.cap?'x':'')+sq;
  }
  if(inCheck(np.b,np.turn))s+=hasMoves(np)?'+':'#';
  return s;
}

function select(r,c){
  const pos=cur(),p=pos.b[r][c];
  if(setup||(bot&&!net&&!started))return false;
  if(!p||over||(net&&!net.ready()))return false;
  const me=mySide();
  if(p[0]===pos.turn&&(!me||pos.turn===me)){dests=legal(pos,r,c);mode='n';}
  else if(p[0]!==pos.turn&&(!me||p[0]===me)){
    // Premove: anywhere the piece could go on an empty board, so blockers and own
    // pieces don't count yet. next() checks it is legal before playing it.
    const empty=pos.b.map((row,i)=>row.map((q,j)=>i===r&&j===c?q:null));
    dests=[...raw(empty,r,c,false,null),...(p[1]==='P'?raw(empty,r,c,true,null):[])];mode='p';
    if(p[1]==='K'&&c===4&&r===(p[0]==='w'?7:0)){if(pos.cast[p[0]+'K'])dests.push([r,6]);if(pos.cast[p[0]+'Q'])dests.push([r,2]);}
  }
  else return false;
  sel=[r,c];return true;
}
function attempt(tr,tc){
  if(sel){const kp=cur().b[sel[0]][sel[1]];if(kp&&kp[1]==='K'&&sel[1]===4&&tr===sel[0]&&(tc===7||tc===0)&&cur().b[tr][tc]===kp[0]+'R'&&has(dests,tr,tc===7?6:2))tc=tc===7?6:2;}
  if(!sel||!has(dests,tr,tc))return false;
  if(mode==='n')movePiece(sel[0],sel[1],tr,tc);
  else{pre={f:sel,t:[tr,tc]};sel=null;dests=[];render();}
  return true;
}
const PROMO='QRBN';
function movePiece(fr,fc,tr,tc){
  const p=cur().b[fr][fc],el=document.getElementById('promo');
  if(p&&p[1]==='P'&&(tr===0||tr===7)){
    promo={fr,fc,tr,tc};
    el.innerHTML='<div class="pbox">'+[...PROMO].map(t=>`<div class="pb" data-p="${t}"><div class="pc ${p[0]+t}"></div></div>`).join('')+'</div>';
    el.classList.add('on');
  }else play(fr,fc,tr,tc);
}
function cancelPromo(){
  if(!promo)return;
  promo=null;document.getElementById('promo').classList.remove('on');sel=null;dests=[];render();
}
document.getElementById('promo').onclick=e=>{
  const b=e.target.closest('.pb');
  if(!b){if(e.target.id==='promo')cancelPromo();return;}
  const m=promo;promo=null;document.getElementById('promo').classList.remove('on');
  play(m.fr,m.fc,m.tr,m.tc,b.dataset.p);
};
function play(fr,fc,tr,tc,pr){
  const c0=cur(),np=mv(c0,fr,fc,tr,tc,pr);
  U.push(FL[fc]+(8-fr)+FL[tc]+(8-tr)+(c0.b[fr][fc][1]==='P'&&(tr===0||tr===7)?(pr||'Q').toLowerCase():''));
  S.push(san(c0,fr,fc,tr,tc,np,pr));L.push([[fr,fc],[tr,tc]]);P.push(np);V=P.length-1;
  if(net&&c0.turn===net.color)net.send(U[U.length-1]);
  const hold=drag||sel;
  sel=null;dests=[];hl.clear();arrows.clear();
  end=ending(P);over=!!end;
  if(hold&&!over&&!select(hold[0],hold[1])&&drag)cancelDrag();
  else if(over&&drag)cancelDrag();
  const ob=c0.b,promoted=ob[fr][fc][1]==='P'&&(tr===0||tr===7),ft=ob[fr][fc][1]==='N'?forkTargets(np.b,tr,tc):null,ep=ob[fr][fc][1]==='P'&&tc!==fc&&!ob[tr][tc],cs=ob[fr][fc][1]==='K'&&Math.abs(tc-fc)===2;
  const fxOn=cineOn,fl=B.classList.contains('flip'); // flipped: hand the cutscene a mirrored board
  const V_=s=>fl?[7-s[0],7-s[1]]:s,vb=fl?ob.map(x=>[...x].reverse()).reverse():ob,a=V_([fr,fc]),z=V_([tr,tc]);
  if(fxOn&&promoted){render();promoteFx(ob[fr][fc][0],z,np.b[tr][tc][1]);}
  else if(fxOn&&ob[fr][fc][1]==='B'&&ob[tr][tc])cinematic(vb,a,z,()=>{render();next();});
  else if(fxOn&&cs)castleFx(vb,a,z,()=>{render();next();});
  else if(fxOn&&ep)epFx(vb,a,z,()=>{render();next();});
  else if(fxOn&&ft&&ft.length>1)forkFx(vb,a,z,ft.map(V_),()=>{render();next();});
  else{render();next();}
}
function next(){
  clearTimeout(botT);
  if(over)return;
  const pos=cur();
  if(bot&&pos.turn===cpu){botT=setTimeout(botMove,650);return;}
  if(net&&pos.turn!==net.color)return;
  if(pre){
    const f=pre.f,t=pre.t,p=pos.b[f[0]][f[1]];
    if(p&&p[0]===pos.turn&&has(legal(pos,f[0],f[1]),t[0],t[1])){
      pre=null;botT=setTimeout(()=>movePiece(f[0],f[1],t[0],t[1]),120);return;
    }
    pre=null;render();
  }
}
function botMoveBuiltin(){
  const pos=cur();
  if(over||pos.turn!==cpu)return;
  let best=null,bs=-1e9;
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const p=pos.b[r][c];if(!p||p[0]!==cpu)continue;
    for(const[tr,tc]of legal(pos,r,c)){
      const cap=pos.b[tr][tc],np=mv(pos,r,c,tr,tc);
      let s=(cap?VAL[cap[1]]:0)+Math.random()*.6;
      if(attacked(np.b,tr,tc,cpu==='b'?'w':'b'))s-=VAL[p[1]]*.9;
      if(p[1]==='P'&&(tr===0||tr===7))s+=8;
      if(inCheck(np.b,np.turn)){s+=.4;if(!hasMoves(np))s+=1000;}
      if(s>bs){bs=s;best=[r,c,tr,tc];}
    }
  }
  if(best)play(...best);
}

function cancelDrag(){drag=null;if(ghost){ghost.remove();ghost=null;}}
function sqAt(e){
  const R=B.getBoundingClientRect();
  const c=Math.floor((e.clientX-R.left)/R.width*8),r=Math.floor((e.clientY-R.top)/R.height*8);
  return !inB(r,c)?null:B.classList.contains('flip')?[7-r,7-c]:[r,c];
}
function moveGhost(e){
  const s=B.getBoundingClientRect().width/8;
  ghost.style.left=(e.clientX-s/2)+'px';ghost.style.top=(e.clientY-s/2)+'px';
}
B.addEventListener('contextmenu',e=>e.preventDefault());
B.addEventListener('pointerdown',e=>{
  if(cine)return;
  const s=sqAt(e);if(!s)return;
  if(e.button===2){rc={s,cur:s};draw();return;}
  if(e.button!==0)return;
  if(V!==P.length-1){V=P.length-1;render();return;}
  hl.clear();arrows.clear();
  if(sel&&attempt(s[0],s[1]))return;
  if(select(s[0],s[1])){
    render();
    drag=s;
    const svg=B.children[s[0]*8+s[1]].querySelector('.pc');
    ghost=svg.cloneNode(true);
    const w=B.getBoundingClientRect().width/8;
    Object.assign(ghost.style,{position:'fixed',width:w+'px',height:w+'px',pointerEvents:'none',zIndex:9});
    document.body.appendChild(ghost);svg.style.opacity=.35;moveGhost(e);
  }else{sel=null;dests=[];pre=null;render();}
});
window.addEventListener('pointermove',e=>{
  if(drag&&ghost)moveGhost(e);
  if(rc){const s=sqAt(e);if(s){rc.cur=s;draw();}}
});
window.addEventListener('pointerup',e=>{
  if(cine){cancelDrag();return;}
  if(e.button===2&&rc){
    const s=sqAt(e)||rc.cur,a=rc.s;rc=null;
    if(a[0]===s[0]&&a[1]===s[1]){const k=s[0]+','+s[1];hl.has(k)?hl.delete(k):hl.add(k);}
    else{const k=a+','+s;arrows.has(k)?arrows.delete(k):arrows.add(k);}
    render();return;
  }
  if(e.button===0&&drag){
    const d=drag,s=sqAt(e);drag=null;
    if(ghost){ghost.remove();ghost=null;}
    if(s&&(s[0]!==d[0]||s[1]!==d[1])){if(!attempt(s[0],s[1])){sel=null;dests=[];}}
    render();
  }
});
function go(v){if(cine||promo||modalOpen())return;V=Math.max(0,Math.min(P.length-1,v));sel=null;dests=[];render();}
window.addEventListener('keydown',e=>{
  if(cine)return;
  if(promo){if(e.key==='Escape')cancelPromo();return;}
  const k=e.key;
  if(k==='ArrowLeft')go(V-1);
  else if(k==='ArrowRight')go(V+1);
  else if(k==='ArrowUp'||k==='Home')go(0);
  else if(k==='ArrowDown'||k==='End')go(P.length-1);
  else if(k==='Escape'){pre=null;sel=null;dests=[];hl.clear();arrows.clear();render();return;}
  else return;
  e.preventDefault();
});
document.getElementById('nav').onclick=e=>{
  const n=e.target.dataset.n;if(!n)return;
  go(n==='start'?0:n==='back'?V-1:n==='fwd'?V+1:P.length-1);
};
M.onclick=e=>{const c=e.target.closest('.mc');if(c)go(+c.dataset.i);};

function render(){
  const pos=P[V],b=pos.b,latest=V===P.length-1,lm=V>0?L[V-1]:null;
  const chk=inCheck(b,pos.turn),kp=chk?kingPos(b,pos.turn):null;
  B.innerHTML='';
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const d=document.createElement('div');
    let cl='sq '+((r+c)%2?'d':'l');
    if(lm&&has(lm,r,c))cl+=' last';
    if(latest&&pre&&has([pre.f,pre.t],r,c))cl+=' pre';
    if(sel&&sel[0]===r&&sel[1]===c)cl+=' sel';
    if(hl.has(r+','+c))cl+=' hl';
    if(kp&&kp[0]===r&&kp[1]===c)cl+=' chk';
    if(has(dests,r,c))cl+=(b[r][c]?' cap':' mv')+(mode==='p'?' pm':'');
    d.className=cl;
    d.innerHTML=(b[r][c]?pieceSvg(b[r][c]):'')+(c===0?`<i class="co">${8-r}</i>`:'')+(r===7?`<i class="co f">${FL[c]}</i>`:'');
    B.appendChild(d);
  }
  if(drag){const e2=B.children[drag[0]*8+drag[1]].querySelector('.pc');if(e2)e2.style.opacity=.35;}
  const name=pos.turn==='w'?'White':'Black',other=pos.turn==='w'?'Black':'White';
  let msg=name+' to move'+(chk?' — check!':'');
  if(!latest)msg='Viewing move '+V+' of '+(P.length-1)+' — press → to return';
  else if(over)msg=end.winner?(end.reason==='checkmate'?'Checkmate! ':'')+(end.winner==='w'?'White':'Black')+' wins'+(end.reason==='resignation'?' by resignation.':'.'):'Draw by '+end.reason+'.';
  else if(bot&&pos.turn===cpu)msg='Computer is thinking…'+(chk?' (check)':'');
  if(bot&&!net&&!started)msg='Choose a strength and press Play';
  if(net&&latest&&!over)msg=net.status(pos,chk);
  if(latest&&pre&&!over)msg+=' · premove queued';
  document.getElementById('status').textContent=msg;
  let h='';
  const cell=i=>`<span class="mc${V===i+1?' on':''}" data-i="${i+1}">${S[i]}</span>`;
  for(let i=0;i<S.length;i+=2)h+=`<div class="mr"><b>${i/2+1}.</b>${cell(i)}${S[i+1]?cell(i+1):'<span></span>'}</div>`;
  M.innerHTML=h;
  const on=M.querySelector('.on');
  if(on)on.scrollIntoView({block:'nearest'});else M.scrollTop=V?M.scrollHeight:0;
  draw();
}
function draw(){
  const list=[...arrows];
  if(rc&&(rc.s[0]!==rc.cur[0]||rc.s[1]!==rc.cur[1]))list.push(rc.s+','+rc.cur);
  let h='';
  for(const k of list){
    const[r1,c1,r2,c2]=k.split(',').map(Number);
    const x1=c1+.5,y1=r1+.5,x2=c2+.5,y2=r2+.5,dx=x2-x1,dy=y2-y1,L2=Math.hypot(dx,dy),ux=dx/L2,uy=dy/L2;
    const tx=x2-ux*.1,ty=y2-uy*.1,bx=tx-ux*.4,by=ty-uy*.4,px=-uy*.26,py=ux*.26;
    h+=`<g fill="#ffaa00" stroke="#ffaa00" opacity=".85"><line x1="${x1+ux*.15}" y1="${y1+uy*.15}" x2="${bx}" y2="${by}" stroke-width=".17" stroke-linecap="round"/><polygon stroke="none" points="${tx},${ty} ${bx+px},${by+py} ${bx-px},${by-py}"/></g>`;
  }
  A.innerHTML=h;
}

// Cutscenes paint the board on a canvas: take its look from the stylesheet so they match the theme.
const TILE={};
function loadTiles(){
  for(const k of ['l','d']){
    const e=document.createElement('div');e.className='sq '+k;B.appendChild(e);
    const s=getComputedStyle(e),color=s.backgroundColor,u=s.backgroundImage.match(/url\("((?:\\.|[^"\\])*)"\)/);
    e.remove();
    const img=new Image();if(u)img.src=u[1].replace(/\\(.)/g,'$1');
    TILE[k]={color,img};
  }
}
loadTiles();
function drawSquare(x,r,c,sq){
  const t=TILE[(r+c)%2?'d':'l'];
  x.fillStyle=t.color;x.fillRect(c*sq,r*sq,sq+.5,sq+.5);
  if(t.img.complete&&t.img.naturalWidth){const n=Math.min(sq,t.img.naturalWidth);x.drawImage(t.img,0,0,n,n,c*sq,r*sq,sq,sq);}
}

/* ===== bishop sniper cinematic ===== */
let cine=null,cineOn=true,sndOn=true,AC=null;
const PIM={},NAME={P:'PAWN',N:'KNIGHT',B:'BISHOP',R:'ROOK',Q:'QUEEN',K:'KING'};
['wK','wQ','wR','wB','wN','wP','bK','bQ','bR','bB','bN','bP'].forEach(k=>{
  const e=document.createElement('div');e.className='pc '+k;e.style.cssText='position:fixed;left:-999px;top:0;width:10px;height:10px';
  document.body.appendChild(e);
  const im=new Image();im.src=getComputedStyle(e).backgroundImage.replace(/^url\(["']?|["']?\)$/g,'');
  e.remove();PIM[k]=im;
});
const ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
const back=u=>{u=Math.min(1,Math.max(0,u));return 1+2.70158*Math.pow(u-1,3)+1.70158*Math.pow(u-1,2);};
const skipCine=()=>{if(cine)cine.finish();};
function audio(){
  if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)();}catch(e){}}
  if(AC&&AC.state==='suspended')AC.resume();
  return AC;
}
window.addEventListener('pointerdown',audio);
function phonk(){
  const c=audio();if(!c||!sndOn)return;
  const t0=c.currentTime+.05,D=t0+1.3,st=.107;
  const mg=c.createGain(),cp=c.createDynamicsCompressor();
  mg.gain.value=.85;cp.connect(mg);mg.connect(c.destination);
  const nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=nb.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const noise=(t,len,type,f0,f1,g0,g1)=>{
    const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    s.buffer=nb;f.type=type;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+len);
    g.gain.setValueAtTime(g0,t);g.gain.exponentialRampToValueAtTime(g1,t+len);
    s.connect(f);f.connect(g);g.connect(cp);s.start(t);s.stop(t+len);
  };
  noise(t0,1.25,'bandpass',300,5000,.02,.6);
  const ro=c.createOscillator(),rg=c.createGain();
  ro.type='sawtooth';ro.frequency.setValueAtTime(80,t0);ro.frequency.exponentialRampToValueAtTime(900,D-.03);
  rg.gain.setValueAtTime(.001,t0);rg.gain.exponentialRampToValueAtTime(.12,D-.03);rg.gain.setValueAtTime(0,D);
  ro.connect(rg);rg.connect(cp);ro.start(t0);ro.stop(D);
  [.2,.5,.8,1,1.12,1.2].forEach(x=>{
    const o=c.createOscillator(),g=c.createGain();o.frequency.value=1700;
    g.gain.setValueAtTime(.18,t0+x);g.gain.exponentialRampToValueAtTime(.001,t0+x+.05);
    o.connect(g);g.connect(cp);o.start(t0+x);o.stop(t0+x+.06);
  });
  noise(D,.45,'lowpass',9000,200,1.3,.001);noise(D+3*st,.6,'lowpass',6000,120,1.1,.001);
  const ws=c.createWaveShaper(),cv=new Float32Array(256);
  for(let i=0;i<256;i++)cv[i]=Math.tanh((i/128-1)*3);
  ws.curve=cv;ws.connect(cp);
  [[0,44,.9],[3,44,.3],[6,52,.3],[10,44,.35],[13,58,.3]].forEach(([s,f,len])=>{
    const t=D+s*st,o=c.createOscillator(),g=c.createGain();
    o.frequency.setValueAtTime(f*4,t);o.frequency.exponentialRampToValueAtTime(f,t+.09);
    g.gain.setValueAtTime(1,t);g.gain.exponentialRampToValueAtTime(.001,t+len);
    o.connect(g);g.connect(ws);o.start(t);o.stop(t+len);
  });
  [0,3,6,8,11,14].forEach(s=>{
    const t=D+s*st;
    [587,845].forEach(f=>{
      const o=c.createOscillator(),b=c.createBiquadFilter(),g=c.createGain();
      o.type='square';o.frequency.value=f;b.type='bandpass';b.frequency.value=700;
      g.gain.setValueAtTime(.22,t);g.gain.exponentialRampToValueAtTime(.001,t+.22);
      o.connect(b);b.connect(g);g.connect(cp);o.start(t);o.stop(t+.23);
    });
  });
  for(let s=0;s<16;s+=2)noise(D+s*st,.04,'highpass',8000,8100,.2,.001);
}
function gun(x,s){
  x.fillStyle='#4a2f19';x.fillRect(-.42*s,-.02*s,.28*s,.12*s);
  x.fillStyle='#1d1d1d';x.fillRect(-.16*s,-.05*s,.6*s,.1*s);
  x.fillStyle='#0d0d0d';x.fillRect(.44*s,-.028*s,.62*s,.056*s);x.fillRect(1.02*s,-.045*s,.1*s,.09*s);
  x.fillStyle='#333';x.fillRect(0,-.07*s,.04*s,.03*s);x.fillRect(.3*s,-.07*s,.04*s,.03*s);
  x.fillStyle='#2a2a2a';x.fillRect(.02*s,-.12*s,.34*s,.06*s);
  x.fillStyle='#6cf';x.beginPath();x.arc(.36*s,-.09*s,.035*s,0,7);x.fill();
}
function chime(){
  const c=audio();if(!c||!sndOn)return;
  const t=c.currentTime+.02,g=c.createGain();g.gain.value=.5;g.connect(c.destination);
  [523,659,784,1047].forEach((f,i)=>{
    const o=c.createOscillator(),e=c.createGain(),s=t+i*.12;
    o.type='triangle';o.frequency.value=f;
    e.gain.setValueAtTime(.001,s);e.gain.exponentialRampToValueAtTime(.4,s+.03);e.gain.exponentialRampToValueAtTime(.001,s+.5);
    o.connect(e);e.connect(g);o.start(s);o.stop(s+.55);
  });
  const o=c.createOscillator(),e=c.createGain(),s=t+.55;
  o.frequency.setValueAtTime(160,s);o.frequency.exponentialRampToValueAtTime(45,s+.35);
  e.gain.setValueAtTime(.9,s);e.gain.exponentialRampToValueAtTime(.001,s+.45);
  o.connect(e);e.connect(g);o.start(s);o.stop(s+.5);
}
function promoteFx(c,t,pt){
  const cv=document.getElementById('cine'),W=B.getBoundingClientRect().width,dpr=Math.min(2,window.devicePixelRatio||1);
  cv.width=cv.height=Math.round(W*dpr);cv.style.display='block';
  const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
  const sq=W/8,k=sq/65,cx=(t[1]+.5)*sq,cy=(t[0]+.5)*sq,pi=PIM[c+'P'],ni=PIM[c+pt],G=c==='w'?'255,215,100':'180,110,255',T=1.4,M=.55,R=Math.random;
  const el=B.children[B.classList.contains('flip')?63-t[0]*8-t[1]:t[0]*8+t[1]].querySelector('.pc');if(el)el.style.opacity=0;
  const motes=Array.from({length:28},()=>({a:R()*6.283,r:sq*(.6+.7*R()),s:(R()<.5?-1:1)*(1.5+2*R()),d:R()*.25,z:(1.5+2*R())*k}));
  const sparks=Array.from({length:18},()=>{const a=R()*6.283,v=(120+R()*260)*k;return{vx:Math.cos(a)*v,vy:Math.sin(a)*v,z:(2+2*R())*k};});
  let raf,st=performance.now(),ended=false;
  const finish=()=>{if(ended)return;ended=true;cancelAnimationFrame(raf);cv.style.display='none';if(el)el.style.opacity='';cine=null;next();};
  cine={finish};
  chime();
  const frame=now=>{
    const tt=(now-st)/1000;
    if(tt>=T){finish();return;}
    x.clearRect(0,0,W,W);
    const e=ease(tt/M);
    const gr0=sq*(.3+.5*e+(tt>M?.9*ease((tt-M)/.4):0)),ga=tt<M?.25+.5*e:Math.max(0,.75*(1-(tt-M)/.7));
    const gr=x.createRadialGradient(cx,cy,0,cx,cy,gr0);
    gr.addColorStop(0,'rgba('+G+','+ga+')');gr.addColorStop(1,'rgba('+G+',0)');
    x.fillStyle=gr;x.beginPath();x.arc(cx,cy,gr0,0,7);x.fill();
    if(tt<M){const s=1-.45*e+.05*Math.sin(tt*40);x.globalAlpha=1-.65*e;x.drawImage(pi,cx-s*sq/2,cy-s*sq/2,s*sq,s*sq);x.globalAlpha=1;}
    x.fillStyle='rgba('+G+',.95)';
    for(const m of motes){
      const u=(tt-m.d)/(M-m.d);if(u<=0||u>=1)continue;
      const q=ease(u),r=m.r*(1-q),a=m.a+m.s*q;
      x.globalAlpha=.3+.7*q;x.beginPath();x.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,m.z*(1.2-.6*q),0,7);x.fill();
    }
    x.globalAlpha=1;
    if(tt>=M){
      const u=tt-M;
      if(u<.5){
        const a=1-u/.5,w=sq*(.5+.3*u),lg=x.createLinearGradient(0,cy-sq*2.2,0,cy+sq*.6);
        lg.addColorStop(0,'rgba('+G+',0)');lg.addColorStop(.7,'rgba(255,255,255,'+.85*a+')');lg.addColorStop(1,'rgba('+G+',0)');
        x.fillStyle=lg;x.fillRect(cx-w/2,cy-sq*2.2,w,sq*2.8);
      }
      if(u<.45){x.strokeStyle='rgba(255,255,255,'+(1-u/.45)+')';x.lineWidth=sq*.05;x.beginPath();x.arc(cx,cy,sq*(.2+1.3*ease(u/.45)),0,7);x.stroke();}
      if(u<.6)for(const p of sparks){x.fillStyle='rgba(255,240,200,'+(1-u/.6)+')';x.beginPath();x.arc(cx+p.vx*u,cy+p.vy*u+300*u*u*k,p.z,0,7);x.fill();}
      const kk=back(u/.45),sc=u<.45?.2+.95*kk:1.15-.15*ease((u-.45)/.4),rise=sq*.12*(1-ease(u/.45));
      x.drawImage(ni,cx-sc*sq/2,cy-sc*sq/2-rise,sc*sq,sc*sq);
      if(u<.25){
        const fg=x.createRadialGradient(cx,cy,0,cx,cy,sq*.8),a=(1-u/.25)*.9;
        fg.addColorStop(0,'rgba(255,255,255,'+a+')');fg.addColorStop(1,'rgba(255,255,255,0)');
        x.fillStyle=fg;x.beginPath();x.arc(cx,cy,sq*.8,0,7);x.fill();
      }
    }
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
}
function forkTargets(b,r,c){
  const col=b[r][c][0],ts=raw(b,r,c,true).filter(m=>b[m[0]][m[1]]&&b[m[0]][m[1]][0]!==col);
  if(ts.length<2||!ts.some(m=>b[m[0]][m[1]][1]==='K'))return [];
  return ts.sort((a,e)=>(b[a[0]][a[1]][1]==='K')-(b[e[0]][e[1]][1]==='K'));
}
function hat(x,s){
  x.fillStyle='#8a5a2e';x.strokeStyle='#3b2412';x.lineWidth=s*.012;
  x.beginPath();x.ellipse(0,0,.36*s,.075*s,0,0,7);x.fill();x.stroke();
  x.fillStyle='#74481f';x.beginPath();x.moveTo(-.17*s,-.02*s);x.quadraticCurveTo(-.21*s,-.26*s,-.07*s,-.28*s);
  x.quadraticCurveTo(0,-.2*s,.07*s,-.28*s);x.quadraticCurveTo(.21*s,-.26*s,.17*s,-.02*s);x.closePath();x.fill();x.stroke();
  x.fillStyle='#2b1a0e';x.fillRect(-.185*s,-.08*s,.37*s,.055*s);
}
function revolver(x,s){
  x.fillStyle='#6b3f1d';x.beginPath();x.moveTo(-.12*s,0);x.lineTo(-.01*s,0);x.lineTo(-.07*s,.17*s);x.lineTo(-.19*s,.15*s);x.closePath();x.fill();
  x.fillStyle='#9aa0aa';x.fillRect(-.15*s,-.075*s,.2*s,.085*s);
  x.fillStyle='#b8bdc6';x.fillRect(0,-.09*s,.1*s,.11*s);
  x.fillStyle='#555';x.fillRect(.03*s,-.09*s,.012*s,.11*s);x.fillRect(.065*s,-.09*s,.012*s,.11*s);
  x.fillStyle='#7c828c';x.fillRect(.08*s,-.055*s,.33*s,.05*s);
  x.fillStyle='#d5d9e0';x.fillRect(.08*s,-.055*s,.33*s,.012*s);
  x.fillStyle='#555';x.beginPath();x.moveTo(-.15*s,-.075*s);x.lineTo(-.19*s,-.12*s);x.lineTo(-.12*s,-.075*s);x.fill();
  x.strokeStyle='#555';x.lineWidth=s*.015;x.beginPath();x.arc(-.04*s,.04*s,.05*s,0,Math.PI);x.stroke();
}
function forkSnd(n){
  const c=audio();if(!c||!sndOn)return;
  const t0=c.currentTime+.05,g=c.createGain();g.gain.value=.6;g.connect(c.destination);
  const tone=(t,f0,f1,len,type,v)=>{
    const o=c.createOscillator(),e=c.createGain();o.type=type;
    o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);
    e.gain.setValueAtTime(v,t);e.gain.exponentialRampToValueAtTime(.001,t+len);
    o.connect(e);e.connect(g);o.start(t);o.stop(t+len+.02);
  };
  const nb=c.createBuffer(1,c.sampleRate,c.sampleRate),d=nb.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const noise=(t,len,f0,f1,v)=>{
    const s=c.createBufferSource(),b=c.createBiquadFilter(),e=c.createGain();
    s.buffer=nb;b.type='bandpass';b.frequency.setValueAtTime(f0,t);b.frequency.exponentialRampToValueAtTime(f1,t+len);
    e.gain.setValueAtTime(v,t);e.gain.exponentialRampToValueAtTime(.001,t+len);
    s.connect(b);b.connect(e);e.connect(g);s.start(t);s.stop(t+len);
  };
  tone(t0,250,700,.3,'sine',.5);
  tone(t0+.55,140,45,.3,'sine',.9);
  noise(t0+.6,.35,600,3000,.5);tone(t0+1.05,800,200,.1,'sine',.5);
  [[1.2,165],[1.8,196],[2.4,220]].forEach(([s,f])=>{
    const o=c.createOscillator(),lp=c.createBiquadFilter(),e=c.createGain();
    o.type='sawtooth';o.frequency.setValueAtTime(f*1.06,t0+s);o.frequency.exponentialRampToValueAtTime(f,t0+s+.12);
    lp.type='lowpass';lp.frequency.value=1400;
    e.gain.setValueAtTime(.35,t0+s);e.gain.exponentialRampToValueAtTime(.001,t0+s+.9);
    o.connect(lp);lp.connect(e);e.connect(g);o.start(t0+s);o.stop(t0+s+.95);
  });
  for(let i=0;i<12;i++){noise(t0+1.2+i*.05,.02,3000,3200,.25);noise(t0+1.8+i*.05,.02,3000,3200,.25);}
  for(let i=0;i<n;i++){
    const s=t0+2.4+.7*i+.15;
    tone(s,1200,1250,.12,'square',.25);tone(s+.14,1500,1550,.15,'square',.25);tone(s,110,45,.3,'sine',.8);
  }
}
function forkFx(ob,f,t,tg,done){
  skipCine();
  const cv=document.getElementById('cine'),W=B.getBoundingClientRect().width,dpr=Math.min(2,window.devicePixelRatio||1);
  cv.width=cv.height=Math.round(W*dpr);cv.style.display='block';
  const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
  const sq=W/8,kn=ob[f[0]][f[1]],P0=[(f[1]+.5)*sq,(f[0]+.5)*sq],P1=[(t[1]+.5)*sq,(t[0]+.5)*sq];
  const TA=2.4,TS=.7,n=tg.length,T=TA+TS*n+.5;
  const sc=tg.map((m,i)=>({r:m[0],c:m[1],p:ob[m[0]][m[1]],a:TA+TS*i+.3,x:(m[1]+.5)*sq,y:(m[0]+.5)*sq}));
  const kfs=[{t:0,x:W/2,y:W/2,z:1},{t:.4,x:P0[0],y:P0[1],z:1.7},{t:.65,x:P1[0],y:P1[1],z:1.9},{t:TA,x:P1[0],y:P1[1],z:1.9}];
  sc.forEach((m,i)=>{kfs.push({t:m.a,x:m.x,y:m.y,z:1.9});kfs.push({t:TA+TS*(i+1),x:m.x,y:m.y,z:1.9});});
  kfs.push({t:T,x:W/2,y:W/2,z:1});
  let raf,ended=false;const st=performance.now();
  if(ghost)ghost.style.display='none';
  const finish=()=>{
    if(ended)return;ended=true;cancelAnimationFrame(raf);cv.style.display='none';cine=null;
    if(drag){if(select(drag[0],drag[1])){if(ghost)ghost.style.display='';}else cancelDrag();}
    done();
  };
  cine={finish};
  forkSnd(n);
  const frame=now=>{
    const tt=(now-st)/1000;
    if(tt>=T){finish();return;}
    let i=0;while(i<kfs.length-2&&tt>=kfs[i+1].t)i++;
    const a=kfs[i],b=kfs[i+1],u=ease((tt-a.t)/(b.t-a.t)),z=a.z+(b.z-a.z)*u;
    let cx=a.x+(b.x-a.x)*u,cy=a.y+(b.y-a.y)*u;
    const hh=W/(2*z);cx=Math.min(W-hh,Math.max(hh,cx));cy=Math.min(W-hh,Math.max(hh,cy));
    const fx=ease(tt/.4)*ease((T-tt)/.5),fade=ease((T-tt)/.35);
    x.fillStyle='#000';x.fillRect(0,0,W,W);
    x.save();x.translate(W/2,W/2);x.scale(z,z);x.translate(-cx,-cy);
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){drawSquare(x,r,c,sq);}
    for(const m of sc)if(tt>=m.a-.15){x.fillStyle=Math.floor(tt*8)%2?'rgba(255,40,40,.65)':'rgba(255,215,0,.65)';x.fillRect(m.c*sq,m.r*sq,sq+.5,sq+.5);}
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      const p=ob[r][c];if(!p)continue;
      if(r===f[0]&&c===f[1])continue;
      if(r===t[0]&&c===t[1]&&tt>=.5)continue;
      if(sc.some(m=>m.r===r&&m.c===c))continue;
      x.drawImage(PIM[p],c*sq,r*sq,sq,sq);
    }
    for(const m of sc){
      const e=tt-(m.a-.15),hp=e>0?Math.abs(Math.sin(e*10))*sq*.2*Math.max(0,1-e/1.1):0,sh=e>0?Math.sin(e*45)*sq*.012*Math.max(0,1-e/.8):0;
      x.drawImage(PIM[m.p],m.c*sq+sh,m.r*sq-hp,sq,sq);
      if(e>0){
        const s=back(e/.25);x.save();x.translate(m.x,m.y-sq*.62-hp*.5);x.scale(s,s);
        x.fillStyle='#fff';x.strokeStyle='#e02';x.lineWidth=sq*.03;x.beginPath();x.arc(0,0,sq*.17,0,7);x.fill();x.stroke();
        x.fillStyle='#e02';x.font='900 '+(sq*.26)+'px Impact,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('!',0,sq*.01);x.restore();
      }
    }
    const fl=tt<.55,kx=fl?P0[0]+(P1[0]-P0[0])*ease(tt/.55):P1[0],ky=fl?P0[1]+(P1[1]-P0[1])*ease(tt/.55):P1[1];
    const hj=fl?Math.sin(Math.PI*tt/.55)*sq*.9:0,sqs=tt>.55&&tt<.7?Math.sin(Math.PI*(tt-.55)/.15):0;
    if(tt>=.55&&tt<1.1){
      const d=(tt-.55)/.55;x.fillStyle='rgba(200,170,130,'+.5*(1-d)+')';
      for(let j=0;j<8;j++){const s=j<4?-1:1,o=(j%4+1)*.12;x.beginPath();x.arc(P1[0]+s*o*sq*(1+d*2),P1[1]+sq*.42,sq*(.06+.1*d),0,7);x.fill();}
    }
    x.save();x.translate(kx,ky+sq/2-hj);x.rotate(fl?Math.sin(Math.PI*tt/.55)*-.25:0);x.scale(1+.15*sqs,1-.18*sqs);
    x.drawImage(PIM[kn],-sq/2,-sq,sq,sq);x.restore();
    if(tt>=.6){
      const hu=Math.min(1,(tt-.6)/.5),S=[P1[0]+.35*sq,P1[1]+.1*sq],E=[P1[0]-.08*sq,P1[1]-.3*sq],he=ease(hu);
      if(tt<1){const d=(tt-.6)/.4;x.fillStyle='rgba(235,235,235,'+.6*(1-d)+')';x.beginPath();x.arc(S[0],S[1],sq*(.08+.25*d),0,7);x.fill();}
      const hx=S[0]+(E[0]-S[0])*he,hy=S[1]+(E[1]-S[1])*he-Math.sin(Math.PI*hu)*sq*.5;
      const land=Math.max(0,tt-1.1),bounce=Math.exp(-land*10)*Math.sin(land*30)*sq*.05,tip=(tt>1.15&&tt<1.5)?-.25*Math.sin(Math.PI*(tt-1.15)/.35):0,hs=.3+.7*Math.min(1,hu*1.4);
      x.save();x.globalAlpha=fade;x.translate(hx,hy+(hu>=1?bounce:0));x.rotate(hu<1?he*Math.PI*2-.12:-.12+tip);x.scale(hs,hs);hat(x,sq);x.restore();
    }
    const gunAt=(dir,s0)=>{
      const a=tt-s0;if(a<-.15)return;
      const ap=back((a+.15)/.3),sp=ease(a/.6)*Math.PI*4;
      for(let j=a>0&&a<.65?3:0;j>=0;j--){
        x.save();x.globalAlpha=fade*(j?.18:1);
        x.translate(P1[0]+dir*(.72+(1-Math.min(1,ap))*.5)*sq,P1[1]+.08*sq);
        x.rotate(dir*(sp-j*.28-.35));x.scale(dir*ap,ap);revolver(x,sq);x.restore();
      }
    };
    gunAt(-1,1.2);gunAt(1,1.8);
    x.restore();
    x.fillStyle='rgba(20,0,40,'+.3*fx+')';x.fillRect(0,0,W,W);
    const vg=x.createRadialGradient(W/2,W/2,W*.25,W/2,W/2,W*.75);
    vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,'+.7*fx+')');x.fillStyle=vg;x.fillRect(0,0,W,W);
    {let ci=-1;sc.forEach((m,j)=>{if(tt>=m.a-.15)ci=j;});hud(x,W,tt,T,'REC  KNIGHT ▸ FORK ×'+n,ci>=0?'TARGET '+(ci+1)+'/'+n+' ▸ '+NAME[sc[ci].p[1]]:'');}
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
}
function dagger(x,s,L){
  x.fillStyle='#1c1c22';x.fillRect(-.14*s,-.02*s,.13*s,.04*s);
  x.fillStyle='#b3262e';for(let i=0;i<3;i++)x.fillRect((-.13+i*.04)*s,-.021*s,.012*s,.042*s);
  x.beginPath();x.arc(-.15*s,0,.028*s,0,7);x.fill();
  x.fillStyle='#3a3a44';x.fillRect(-.012*s,-.055*s,.026*s,.11*s);
  if(L>0){
    const l=L*.55*s,gr=x.createLinearGradient(0,-.04*s,0,.04*s);
    gr.addColorStop(0,'#f2f6fb');gr.addColorStop(.5,'#aab2bf');gr.addColorStop(1,'#5f6775');
    x.fillStyle=gr;x.beginPath();x.moveTo(.014*s,-.042*s);x.lineTo(l*.7,-.04*s);x.lineTo(l,0);x.lineTo(l*.7,.04*s);x.lineTo(.014*s,.042*s);x.closePath();x.fill();
    x.fillStyle='rgba(30,30,40,.55)';x.fillRect(.03*s,-.004*s,l*.6,.008*s);
  }
}
function epSnd(){
  const c=audio();if(!c||!sndOn)return;
  const t0=c.currentTime+.05,SL=1.85,g=c.createGain();g.gain.value=.7;
  const cp=c.createDynamicsCompressor();g.connect(cp);cp.connect(c.destination);
  const ir=c.createBuffer(2,Math.floor(c.sampleRate*2.4),c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.5);}
  const cv=c.createConvolver();cv.buffer=ir;const wet=c.createGain();wet.gain.value=.55;cv.connect(wet);wet.connect(g);
  const hit=c.createGain();hit.connect(g);hit.connect(cv);
  const ws=c.createWaveShaper(),wc=new Float32Array(256);
  for(let i=0;i<256;i++)wc[i]=Math.tanh((i/128-1)*2.5);
  ws.curve=wc;ws.connect(hit);
  const nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),nd=nb.getChannelData(0);
  for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  const noise=(t,len,type,f0,f1,v,dst)=>{
    const s=c.createBufferSource(),b=c.createBiquadFilter(),e=c.createGain();
    s.buffer=nb;b.type=type;b.frequency.setValueAtTime(f0,t);b.frequency.exponentialRampToValueAtTime(f1,t+len);
    e.gain.setValueAtTime(v,t);e.gain.exponentialRampToValueAtTime(.001,t+len);
    s.connect(b);b.connect(e);e.connect(dst||g);s.start(t);s.stop(t+len);
  };
  const tone=(t,f0,f1,len,type,v,dst)=>{
    const o=c.createOscillator(),e=c.createGain();o.type=type;
    o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);
    e.gain.setValueAtTime(v,t);e.gain.exponentialRampToValueAtTime(.001,t+len);
    o.connect(e);e.connect(dst||g);o.start(t);o.stop(t+len+.02);
  };
  noise(t0+.45,.4,'highpass',3000,9000,.3);
  [3000,4400].forEach(f=>tone(t0+.8,f,f*.98,.4,'sine',.1));
  tone(t0+.95,60,95,.25,'sine',.5);
  noise(t0+1.1,.3,'bandpass',600,5000,.8);
  noise(t0+1.22,.05,'highpass',5000,9000,.6);noise(t0+1.28,.05,'highpass',5000,9000,.6);
  [1.45,1.62,1.74,1.82].forEach(s=>{tone(t0+s,70,40,.18,'sine',.9);tone(t0+s+.1,60,35,.15,'sine',.6);});
  [1.5,1.62,1.74].forEach(s=>tone(t0+s,3500,3000,.08,'triangle',.15));
  tone(t0+1.82,1800,900,.05,'square',.2);
  const rs=c.createBufferSource(),rf=c.createBiquadFilter(),re=c.createGain();
  rs.buffer=nb;rs.loop=true;rf.type='bandpass';
  rf.frequency.setValueAtTime(300,t0+1.3);rf.frequency.exponentialRampToValueAtTime(7000,t0+SL);
  re.gain.setValueAtTime(.001,t0+1.3);re.gain.exponentialRampToValueAtTime(.7,t0+SL-.02);re.gain.setValueAtTime(0,t0+SL);
  rs.connect(rf);rf.connect(re);re.connect(g);rs.start(t0+1.3);rs.stop(t0+SL);
  const so=c.createOscillator(),se=c.createGain();
  so.type='sawtooth';so.frequency.setValueAtTime(90,t0+1.3);so.frequency.exponentialRampToValueAtTime(1400,t0+SL);
  se.gain.setValueAtTime(.001,t0+1.3);se.gain.exponentialRampToValueAtTime(.22,t0+SL-.02);se.gain.setValueAtTime(0,t0+SL);
  so.connect(se);se.connect(g);so.start(t0+1.3);so.stop(t0+SL);
  const T=t0+SL;
  noise(T,1.6,'lowpass',12000,100,1.3,hit);
  noise(T,1.4,'highpass',6000,3000,.45,hit);
  noise(T+.1,2.2,'lowpass',400,60,.5,hit);
  tone(T,95,28,1.4,'sine',1.3,ws);tone(T,200,60,.5,'sine',.8,hit);
  [146.8,220,293.7,349.2,440].forEach(f=>[-6,6].forEach(dt=>{
    const o=c.createOscillator(),lp=c.createBiquadFilter(),e=c.createGain();
    o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;
    lp.type='lowpass';lp.frequency.setValueAtTime(3500,T);lp.frequency.exponentialRampToValueAtTime(600,T+1.1);
    e.gain.setValueAtTime(.001,T);e.gain.exponentialRampToValueAtTime(.13,T+.03);e.gain.exponentialRampToValueAtTime(.001,T+1.2);
    o.connect(lp);lp.connect(e);e.connect(hit);o.start(T);o.stop(T+1.25);
  }));
  [2093,3136,4186].forEach(f=>tone(T+.05,f,f*.995,1.4,'sine',.07,hit));
}
function epFx(ob,f,t,done){
  skipCine();
  const cv=document.getElementById('cine'),W=B.getBoundingClientRect().width,dpr=Math.min(2,window.devicePixelRatio||1);
  cv.width=cv.height=Math.round(W*dpr);cv.style.display='block';
  const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
  const sq=W/8,k=sq/65,pw=ob[f[0]][f[1]],vp=ob[f[0]][t[1]],R=Math.random;
  const A=[(f[1]+.5)*sq,(f[0]+.5)*sq],D=[(t[1]+.5)*sq,(t[0]+.5)*sq],V=[(t[1]+.5)*sq,(f[0]+.5)*sq],M=[(A[0]+D[0])/2,(A[1]+D[1])/2];
  const dx=Math.sign(D[0]-A[0])||1,T=4,SL=1.85;
  const kfs=[{t:0,x:W/2,y:W/2,z:1},{t:.45,x:A[0],y:A[1],z:2},{t:1.05,x:A[0],y:A[1],z:2.2},{t:1.3,x:M[0],y:M[1],z:2},{t:1.5,x:D[0],y:D[1],z:2},{t:1.8,x:D[0],y:D[1],z:2},{t:SL,x:V[0],y:V[1],z:2.3},{t:3.1,x:V[0],y:V[1],z:2.3},{t:T,x:W/2,y:W/2,z:1}];
  const sparks=Array.from({length:26},()=>{const a=R()*6.283,v=(150+R()*350)*k;return{vx:Math.cos(a)*v,vy:Math.sin(a)*v,z:(1.5+2*R())*k};});
  const th=q=>q<.95?2:q<1.1?2+.6*ease((q-.95)/.15):q<1.35?2.6-2.2*ease((q-1.1)/.25):q<1.45?.4+1.6*ease((q-1.35)/.1):2+ease((q-1.45)/.35)*Math.PI*4;
  const dashPos=u=>{const e=ease(u);return[A[0]+(D[0]-A[0])*e,A[1]+(D[1]-A[1])*e-Math.sin(Math.PI*u)*sq*.12];};
  let raf,ended=false;const st=performance.now();
  if(ghost)ghost.style.display='none';
  const finish=()=>{
    if(ended)return;ended=true;cancelAnimationFrame(raf);cv.style.display='none';cine=null;
    if(drag){if(select(drag[0],drag[1])){if(ghost)ghost.style.display='';}else cancelDrag();}
    done();
  };
  cine={finish};
  epSnd();
  const frame=now=>{
    const tt=(now-st)/1000;
    if(tt>=T){finish();return;}
    let i=0;while(i<kfs.length-2&&tt>=kfs[i+1].t)i++;
    const a=kfs[i],b=kfs[i+1],u=ease((tt-a.t)/(b.t-a.t)),z=a.z+(b.z-a.z)*u;
    let cx=a.x+(b.x-a.x)*u,cy=a.y+(b.y-a.y)*u;
    const hh=W/(2*z);cx=Math.min(W-hh,Math.max(hh,cx));cy=Math.min(W-hh,Math.max(hh,cy));
    const fx=ease(tt/.4)*ease((T-tt)/.5),fz=ease((tt-1.35)/.2)*(1-ease((tt-SL)/.05)),sk=tt>SL&&tt<2.8?Math.exp(-(tt-SL)*6)*sq*.14:0;
    x.fillStyle='#000';x.fillRect(0,0,W,W);
    x.save();x.translate(W/2+(R()-.5)*2*sk,W/2+(R()-.5)*2*sk);x.scale(z,z);x.translate(-cx,-cy);
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      drawSquare(x,r,c,sq);
      const p=ob[r][c];
      if(p&&!(r===f[0]&&c===f[1])&&!(r===f[0]&&c===t[1]))x.drawImage(PIM[p],c*sq,r*sq,sq,sq);
    }
    const vu=(tt-SL)/.9;
    if(tt<SL){const trm=tt>.9&&tt<1.2?Math.sin(tt*60)*sq*.008:0;x.drawImage(PIM[vp],V[0]-sq/2+trm,V[1]-sq/2,sq,sq);}
    else if(vu<1){
      const dirs=[[0,-1],[1,0],[0,1],[-1,0]],tri=[[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]];
      const s=ease(vu)*.5*sq,fall=vu*vu*sq*.5,al=1-ease((vu-.35)/.65);
      tri.forEach((p,j)=>{
        x.save();x.globalAlpha=al;x.translate(V[0]+dirs[j][0]*s,V[1]+dirs[j][1]*s+fall);x.rotate((j%2?1:-1)*vu*.5);
        x.beginPath();x.moveTo(p[0][0]*sq,p[0][1]*sq);x.lineTo(p[1][0]*sq,p[1][1]*sq);x.lineTo(0,0);x.closePath();x.clip();
        x.drawImage(PIM[vp],-sq/2,-sq/2,sq,sq);x.restore();
      });
    }
    const drawP=(px,py,rot,al,sx,sy)=>{x.save();x.globalAlpha=al;x.translate(px,py+sq/2);x.rotate(rot);x.scale(sx,sy);x.drawImage(PIM[pw],-sq/2,-sq,sq,sq);x.restore();};
    let px=A[0],py=A[1],rot=0,sx=1,sy=1;
    if(tt>=.95&&tt<1.1){const e=ease((tt-.95)/.15);sy=1-.15*e;sx=1+.1*e;rot=-dx*.15*e;}
    else if(tt>=1.1&&tt<1.35){
      const q=(tt-1.1)/.25;[px,py]=dashPos(q);rot=dx*.2;sx=1.25;sy=.85;
      for(let j=6;j>0;j--){const p2=dashPos(Math.max(0,q-.07*j));drawP(p2[0],p2[1],rot,.35*(1-j/7),1.25,.85);}
    }else if(tt>=1.35){px=D[0];py=D[1];const e=ease((tt-1.35)/.15);sx=1.15-.15*e;sy=.85+.15*e;}
    drawP(px,py,rot,1,sx,sy);
    const G=[px+dx*.24*sq,py+.12*sq],Ls=ease((tt-.4)/.5)*(1-ease((tt-1.8)/.1)),da=1-ease((tt-1.82)/.1),gh=(tt>1.1&&tt<1.35)||(tt>1.45&&tt<1.8)?3:0;
    if(da>0)for(let j=gh;j>=0;j--){
      x.save();x.globalAlpha=da*(j?.2:1);x.translate(G[0],G[1]);x.rotate(dx*th(tt-j*.03));x.scale(dx,1);dagger(x,sq,Ls);x.restore();
    }
    if(tt>.9&&tt<1.05){
      const q=(tt-.9)/.15,s=sq*.25*Math.sin(Math.PI*q),ang=th(tt),tx=G[0]+dx*Math.cos(ang)*Ls*.55*sq,ty=G[1]+Math.sin(ang)*Ls*.55*sq;
      x.fillStyle='#fff';x.beginPath();
      for(let n=0;n<8;n++){const r=n%2?s*.25:s,w=n*Math.PI/4;x.lineTo(tx+Math.cos(w)*r,ty+Math.sin(w)*r);}
      x.fill();
    }
    x.lineCap='round';
    for(const[s0,dr]of[[1.2,-1],[1.26,1]])if(tt>s0&&tt<s0+.09){
      x.strokeStyle='rgba(255,255,255,'+(1-(tt-s0)/.09)+')';x.lineWidth=sq*.035;
      x.beginPath();x.moveTo(V[0]-sq*.8,V[1]+dr*sq*.8);x.lineTo(V[0]+sq*.8,V[1]-dr*sq*.8);x.stroke();
    }
    if(tt>=SL){
      const q=tt-SL;
      if(q<.3){
        x.strokeStyle='rgba(255,255,255,'+(1-q/.3)+')';x.lineWidth=sq*.12*(1-q/.3)+2;
        x.beginPath();x.moveTo(V[0]-sq*.9,V[1]+sq*.9);x.lineTo(V[0]+sq*.9,V[1]-sq*.9);x.moveTo(V[0]-sq*.9,V[1]-sq*.9);x.lineTo(V[0]+sq*.9,V[1]+sq*.9);x.stroke();
      }
      if(q<.6){x.strokeStyle='rgba(255,255,255,'+(1-q/.6)+')';x.lineWidth=sq*.06;x.beginPath();x.arc(V[0],V[1],sq*(.3+2.5*ease(q/.6)),0,7);x.stroke();}
      if(q<.7)for(const p of sparks){x.fillStyle='rgba(255,'+(200+R()*55|0)+',120,'+(1-q/.7)+')';x.beginPath();x.arc(V[0]+p.vx*q,V[1]+p.vy*q+400*k*q*q,p.z,0,7);x.fill();}
    }
    x.lineCap='butt';
    x.restore();
    x.fillStyle='rgba(10,15,45,'+(.3*fz+.3*fx*(1-fz))+')';x.fillRect(0,0,W,W);
    const vg=x.createRadialGradient(W/2,W/2,W*.25,W/2,W/2,W*.75);
    vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,'+(.7*fx+.2*fz)+')');x.fillStyle=vg;x.fillRect(0,0,W,W);
    if(tt>=SL&&tt<SL+.18){x.fillStyle='rgba(255,255,255,'+.6*(1-(tt-SL)/.18)+')';x.fillRect(0,0,W,W);}
    if(tt>=SL&&tt<SL+.35){x.fillStyle='rgba(255,40,0,'+.25*(1-(tt-SL)/.35)+')';x.fillRect(0,0,W,W);}
    const ts=SL,te=3;
    if(tt>ts&&tt<te+.35){
      let tx;
      if(tt<ts+.35){const q=(tt-ts)/.35;tx=-W*.6+W*1.1*(1-Math.pow(1-q,3));}
      else if(tt<te)tx=W*.5+(tt-ts-.35)*W*.05;
      else{const q=(tt-te)/.35;tx=W*.5+(te-ts-.35)*W*.05+W*1.2*q*q;}
      x.save();x.translate(tx,W*.5);x.rotate(-.05);x.transform(1,0,-.25,1,0,0);
      x.font='italic 900 '+(W*.14)+'px Impact,sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';
      for(let j=3;j>0;j--){x.fillStyle='rgba(120,0,0,.18)';x.fillText('EN PASSANT!',-j*W*.04,0);}
      x.lineWidth=W*.014;x.strokeStyle='#000';x.strokeText('EN PASSANT!',0,0);
      x.fillStyle='#e01010';x.fillText('EN PASSANT!',0,0);
      x.restore();
    }
    hud(x,W,tt,T,'REC  PAWN ▸ EN PASSANT','');
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
}
const CA={"S": 3.065, "sa": 2.86, "on": 1.302, "env": "000001466666776555566666766775433322222232222345799999987543222111112233457777653112467766678887765443211257777889888776665677653332222221121111111000000"},SFX={},SIL=new Map();
function loadSfx(){
  const c=audio();if(!c||SFX.ld)return;SFX.ld=1;
  const files={b:'audio/todo-my-besto-friendo.wav',c:'audio/aoi-todo-boogie-woogie-first-2s.wav'};
  for(const k in files)fetch(files[k]).then(r=>r.arrayBuffer()).then(buf=>c.decodeAudioData(buf,b=>{SFX[k]=b;},()=>{})).catch(()=>{});
}
window.addEventListener('pointerdown',loadSfx);
function sil(img,col){
  let m=SIL.get(img);if(!m){m={};SIL.set(img,m);}
  if(!m[col]){
    const c=document.createElement('canvas'),w=img.naturalWidth||100,h=img.naturalHeight||100;
    c.width=w;c.height=h;const g=c.getContext('2d');
    g.drawImage(img,0,0);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,w,h);m[col]=c;
  }
  return m[col];
}
function hand(x,s,side){
  x.fillStyle='#f0c9a0';x.strokeStyle='#4a3020';x.lineWidth=s*.018;
  x.beginPath();x.ellipse(0,0,.075*s,.095*s,0,0,7);x.fill();x.stroke();
  for(let i=0;i<4;i++){x.beginPath();x.ellipse((-.045+i*.03)*s,(-.125+(i===1||i===2?-.02:0))*s,.017*s,.065*s,0,0,7);x.fill();x.stroke();}
  x.beginPath();x.ellipse(side*.085*s,.01*s,.02*s,.05*s,side*.7,0,7);x.fill();x.stroke();
}
function glitchPiece(x,img,cx,cy,sq,g,al,R){
  const n=8,w=img.naturalWidth||100,h=img.naturalHeight||100,d=g*sq*.12;
  x.save();x.globalCompositeOperation='lighter';x.globalAlpha=al*.7*Math.min(1,g*2);
  x.drawImage(sil(img,'#ff0033'),cx-sq/2-d,cy-sq/2,sq,sq);x.drawImage(sil(img,'#00e5ff'),cx-sq/2+d,cy-sq/2,sq,sq);x.restore();
  x.save();x.globalAlpha=al;
  for(let i=0;i<n;i++)x.drawImage(img,0,i*h/n,w,h/n,cx-sq/2+(R()-.5)*2*g*sq*.35,cy-sq/2+i*sq/n,sq,sq/n+.5);
  x.restore();
}
function castleSnd(c,t0,TC,TP0,TT0){
  const g=c.createGain();g.gain.value=.6;g.connect(c.destination);
  const nb=c.createBuffer(1,c.sampleRate,c.sampleRate),nd=nb.getChannelData(0);
  for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  const noise=(t,len,type,f0,f1,v)=>{
    const s=c.createBufferSource(),b=c.createBiquadFilter(),e=c.createGain();
    s.buffer=nb;b.type=type;b.frequency.setValueAtTime(f0,t);b.frequency.exponentialRampToValueAtTime(f1,t+len);
    e.gain.setValueAtTime(v,t);e.gain.exponentialRampToValueAtTime(.001,t+len);
    s.connect(b);b.connect(e);e.connect(g);s.start(t);s.stop(t+len);
  };
  const tone=(t,f0,f1,len,type,v)=>{
    const o=c.createOscillator(),e=c.createGain();o.type=type;
    o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);
    e.gain.setValueAtTime(v,t);e.gain.exponentialRampToValueAtTime(.001,t+len);
    o.connect(e);e.connect(g);o.start(t);o.stop(t+len+.02);
  };
  tone(t0+TC,120,35,.5,'sine',.9);noise(t0+TC,.15,'highpass',1500,6000,.5);
  noise(t0+TP0,.5,'bandpass',300,7000,.6);tone(t0+TP0,1500,150,.35,'sawtooth',.25);
  for(let i=0;i<6;i++)tone(t0+TP0+.05+i*.07,500+((i*397)%1200),400+((i*211)%900),.04,'square',.12);
  tone(t0+TP0+.5,1800,1800,.3,'sine',.25);tone(t0+TP0+.5,100,40,.3,'sine',.7);
  [196,247,294,392].forEach(f=>[-6,6].forEach(dt=>{
    const o=c.createOscillator(),lp=c.createBiquadFilter(),e=c.createGain(),T=t0+TT0;
    o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;lp.type='lowpass';lp.frequency.value=2500;
    e.gain.setValueAtTime(.001,T);e.gain.exponentialRampToValueAtTime(.12,T+.02);e.gain.exponentialRampToValueAtTime(.001,T+.9);
    o.connect(lp);lp.connect(e);e.connect(g);o.start(T);o.stop(T+.95);
  }));
  [2093,3136].forEach(f=>tone(t0+TT0+.03,f,f*.995,1,'sine',.08));
}
function castleFx(ob,f,t,done){
  skipCine();
  const cv=document.getElementById('cine'),W=B.getBoundingClientRect().width,dpr=Math.min(2,window.devicePixelRatio||1);
  cv.width=cv.height=Math.round(W*dpr);cv.style.display='block';
  const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
  const sq=W/8,R=Math.random,col=ob[f[0]][f[1]][0],kimg=PIM[col+'K'],rimg=PIM[col+'R'],r0=f[0],ks=t[1]>f[1];
  const cc=c=>(c+.5)*sq,cy0=cc(r0);
  const KO=[cc(f[1]),cy0],KD=[cc(t[1]),cy0],RO=[cc(ks?7:0),cy0],RD=[cc((f[1]+t[1])/2),cy0];
  const SC0=.5,CL0=SC0+CA.sa-.1,TC=CL0+CA.on,IMP=.26,TP0=TC+IMP,TPD=.85,TT0=TP0+.55,T=TT0+1.8;
  const MID=[(Math.min(KO[0],KD[0],RO[0],RD[0])+Math.max(KO[0],KD[0],RO[0],RD[0]))/2,cy0];
  const kfs=[{t:0,x:W/2,y:W/2,z:1},{t:.45,x:RO[0],y:RO[1],z:2.3},{t:TC-.5,x:RO[0],y:RO[1],z:2.4},{t:TC,x:RO[0],y:RO[1],z:2.9},{t:TC+.22,x:RO[0],y:RO[1],z:2.9},{t:TP0,x:MID[0],y:MID[1],z:1.6},{t:T-.6,x:MID[0],y:MID[1],z:1.6},{t:T,x:W/2,y:W/2,z:1}];
  const srcs=[];let raf,ended=false;
  const st=performance.now()+50,ac=audio();
  if(ghost)ghost.style.display='none';
  if(ac&&sndOn){
    const t0=ac.currentTime+.05;
    const pl=(k,w)=>{if(!SFX[k])return;const s=ac.createBufferSource();s.buffer=SFX[k];s.connect(ac.destination);s.start(t0+w);srcs.push(s);};
    pl('b',SC0);pl('c',CL0);castleSnd(ac,t0,TC,TP0,TT0);
  }
  const finish=()=>{
    if(ended)return;ended=true;cancelAnimationFrame(raf);srcs.forEach(s=>{try{s.stop();}catch(e){}});
    cv.style.display='none';cine=null;
    if(drag){if(select(drag[0],drag[1])){if(ghost)ghost.style.display='';}else cancelDrag();}
    done();
  };
  cine={finish};
  const envAt=tt=>{const q=(tt-SC0)*50,E=CA.env;if(q<0||q>=E.length-1)return 0;const i=Math.floor(q),r=q-i;return((E.charCodeAt(i)-48)*(1-r)+(E.charCodeAt(i+1)-48)*r)/9;};
  const frame=now=>{
    const tt=Math.max(0,(now-st)/1000);
    if(tt>=T){finish();return;}
    let i=0;while(i<kfs.length-2&&tt>=kfs[i+1].t)i++;
    const a=kfs[i],b=kfs[i+1],u0=ease((tt-a.t)/(b.t-a.t)),z=a.z+(b.z-a.z)*u0;
    let cx=a.x+(b.x-a.x)*u0,cy=a.y+(b.y-a.y)*u0;
    const hh=W/(2*z);cx=Math.min(W-hh,Math.max(hh,cx));cy=Math.min(W-hh,Math.max(hh,cy));
    const e=envAt(tt),imp=tt>=TC&&tt<TP0,inTP=tt>=TP0&&tt<TP0+TPD,u=(tt-TP0)/TPD,fx=ease(tt/.4)*ease((T-tt)/.5);
    x.fillStyle='#000';x.fillRect(0,0,W,W);
    const camT=()=>{x.translate(W/2,W/2);x.scale(z,z);x.translate(-cx,-cy);};
    const handPose=()=>{
      const q0=TC-.75,q1=TC-.3,q2=TC-.07;if(tt<q0)return null;
      let sep,y;
      if(tt<q1){const k=ease((tt-q0)/(q1-q0));sep=.62+.16*k;y=.15-.5*k;}
      else if(tt<q2){sep=.78;y=-.35;}
      else{const k=Math.min(1,(tt-q2)/(TC-q2));sep=.78-.71*k;y=-.35+.15*k;}
      return{sep:sep*sq,y:y*sq};
    };
    if(imp){
      const fi=Math.floor((tt-TC)/(IMP/4)),wh=fi%2===0,bg=wh?'#fff':'#000',fg=wh?'#000':'#fff';
      x.fillStyle=bg;x.fillRect(0,0,W,W);
      x.save();x.translate((R()-.5)*sq*.15,(R()-.5)*sq*.15);camT();
      x.fillStyle=fg;
      for(let j=0;j<44;j++){const an=j/44*6.283+fi*.07,w=.03+R()*.05;x.beginPath();x.moveTo(RO[0],RO[1]);x.lineTo(RO[0]+Math.cos(an-w)*W*2,RO[1]+Math.sin(an-w)*W*2);x.lineTo(RO[0]+Math.cos(an+w)*W*2,RO[1]+Math.sin(an+w)*W*2);x.fill();}
      x.fillStyle=bg;x.beginPath();x.arc(RO[0],RO[1]-.1*sq,sq*.95,0,7);x.fill();
      x.drawImage(sil(rimg,fg),RO[0]-sq*.58,RO[1]-sq*.58,sq*1.16,sq*1.16);
      x.fillStyle=fg;for(const s of[-1,1]){x.beginPath();x.ellipse(RO[0]+s*.08*sq,RO[1]-.2*sq,.09*sq,.12*sq,s*.2,0,7);x.fill();}
      x.drawImage(sil(kimg,fg),KO[0]-sq/2,KO[1]-sq/2,sq,sq);
      x.restore();
    }else{
      x.save();camT();
      for(let r=0;r<8;r++)for(let c=0;c<8;c++){
        drawSquare(x,r,c,sq);
        const p=ob[r][c];
        if(p&&!(r===r0&&(c===f[1]||c===(ks?7:0))))x.drawImage(PIM[p],c*sq,r*sq,sq,sq);
      }
      const tp=(img,A,D)=>{
        if(u<.5){const g=ease(u/.5);glitchPiece(x,img,A[0],A[1],sq,g,1-g,R);}
        else{const g=1-ease((u-.5)/.5);glitchPiece(x,img,D[0],D[1],sq,g,1-g,R);}
      };
      if(tt<TP0)x.drawImage(kimg,KO[0]-sq/2+(tt>.5?Math.sin(tt*50)*sq*.004:0),KO[1]-sq/2,sq,sq);
      else if(inTP)tp(kimg,KO,KD);else x.drawImage(kimg,KD[0]-sq/2,KD[1]-sq/2,sq,sq);
      if(tt<TP0){
        x.save();x.translate(RO[0]+(R()-.5)*sq*.03*e,RO[1]+sq/2);x.rotate((R()-.5)*.06*e);x.scale(1-.05*e,1+.1*e);
        x.drawImage(rimg,-sq/2,-sq,sq,sq);
        x.restore();
        if(e>.3){x.strokeStyle='rgba(255,255,255,'+.6*e+')';x.lineWidth=sq*.015;x.beginPath();
          for(let j=0;j<14;j++){const an=j/14*6.283+Math.floor(tt*25)*.3,r1=sq*(.62+.1*Math.sin(j*5+tt*40)),r2=r1+sq*(.15+.25*e);x.moveTo(RO[0]+Math.cos(an)*r1,RO[1]+Math.sin(an)*r1);x.lineTo(RO[0]+Math.cos(an)*r2,RO[1]+Math.sin(an)*r2);}
          x.stroke();}
      }else if(inTP)tp(rimg,RO,RD);else x.drawImage(rimg,RD[0]-sq/2,RD[1]-sq/2,sq,sq);
      const hp=tt<TP0?handPose():null;
      if(hp)for(const s of[-1,1]){x.save();x.translate(RO[0]+s*hp.sep,RO[1]+hp.y);x.rotate(s*.35*(hp.sep/(.78*sq)));x.scale(s,1);hand(x,sq,1);x.restore();}
      if(inTP){
        const al=Math.sin(Math.PI*u);
        x.save();x.globalCompositeOperation='lighter';x.lineWidth=sq*.06;x.setLineDash([sq*.18,sq*.12]);x.lineDashOffset=-tt*500;
        for(const[A,D]of[[KO,KD],[RO,RD]]){
          x.strokeStyle='rgba(0,229,255,'+.7*al+')';x.beginPath();x.moveTo(A[0],A[1]-4);x.lineTo(D[0],D[1]-4);x.stroke();
          x.strokeStyle='rgba(255,0,102,'+.7*al+')';x.beginPath();x.moveTo(A[0],A[1]+4);x.lineTo(D[0],D[1]+4);x.stroke();
        }
        x.setLineDash([]);
        for(const[P,pa]of[[KO,1-u*2],[RO,1-u*2],[KD,u*2-1],[RD,u*2-1]]){
          if(pa<=0)continue;
          const lg=x.createLinearGradient(0,P[1]-sq*2,0,P[1]+sq*.5);
          lg.addColorStop(0,'rgba(255,255,255,0)');lg.addColorStop(.7,'rgba(180,250,255,'+.8*pa+')');lg.addColorStop(1,'rgba(255,255,255,0)');
          x.fillStyle=lg;x.fillRect(P[0]-sq*.3,P[1]-sq*2,sq*.6,sq*2.5);
        }
        x.restore();
      }
      x.restore();
      x.fillStyle='rgba(10,0,30,'+.3*fx+')';x.fillRect(0,0,W,W);
      const vg=x.createRadialGradient(W/2,W/2,W*.25,W/2,W/2,W*.75);
      vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,'+.7*fx+')');x.fillStyle=vg;x.fillRect(0,0,W,W);
      if(inTP&&u>.1&&u<.9){
        const cols=['#00e5ff','#ff0066','#ffffff'];
        cols.forEach((c,j)=>{
          const p=ease((u-.1-j*.07)/.55),px=-W*.4+p*W*1.9;
          x.fillStyle=c;x.globalAlpha=.85;x.beginPath();x.moveTo(px,0);x.lineTo(px+W*.16,0);x.lineTo(px+W*.16-W*.25,W);x.lineTo(px-W*.25,W);x.closePath();x.fill();
        });
        x.globalAlpha=1;
      }
      if(tt>TT0&&tt<TT0+1.75){
        const ex=TT0+1.45,band=ease((tt-TT0)/.25)*(1-ease((tt-ex)/.3));
        x.save();x.translate(W/2,W*.5);x.rotate(-.06);
        x.fillStyle='rgba(0,0,0,'+.75*band+')';x.fillRect(-W*.6*band,-W*.11,W*1.2*band,W*.22);
        x.fillStyle='rgba(224,16,16,'+band+')';x.fillRect(-W*.6*band,-W*.11,W*1.2*band,W*.012);x.fillRect(-W*.6*band,W*.098,W*1.2*band,W*.012);
        x.restore();
        const L='CASTLE!'.split('');
        x.font='italic 900 '+(W*.17)+'px Impact,sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';
        const ws=L.map(ch=>x.measureText(ch).width),tw=ws.reduce((p,q)=>p+q,0);let acc=W/2-tw/2;
        const xs=ws.map(w=>{const p=acc+w/2;acc+=w;return p;});
        L.forEach((ch,j)=>{
          const q=(tt-TT0-j*.06)/.35;if(q<=0)return;
          const vv=Math.max(0,(tt-ex-j*.04)/.25),bk=back(q),drop=-(1-bk)*W*.45,sc=1+(1-Math.min(1,q))*1.2,rot=(j%2?1:-1)*(1-Math.min(1,q))*.4,wob=q>=1?Math.sin(tt*9+j*.8)*W*.008:0;
          x.save();x.globalAlpha=Math.max(0,1-vv);x.translate(xs[j],W*.5+drop+wob-vv*vv*W*.5);x.rotate(rot);x.scale(sc,sc);
          x.shadowColor='#fff';x.shadowBlur=W*.02;x.lineWidth=W*.014;x.strokeStyle='#000';x.strokeText(ch,0,0);
          const gr=x.createLinearGradient(0,-W*.08,0,W*.08);gr.addColorStop(0,'#fff6b0');gr.addColorStop(.5,'#ffd23f');gr.addColorStop(1,'#ff8a00');
          x.fillStyle=gr;x.fillText(ch,0,0);x.restore();
        });
      }
      hud(x,W,tt,T,'REC  ROOK ▸ CASTLE',tt>SC0&&tt<SC0+CA.sa?'"MY BESTO FRIENDO!"':(tt>TC-.6&&tt<TC+.3?'"BOOGIE WOOGIE"':''));
    }
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
}
function hud(x,W,tt,T,label,cap){
  const a=ease(tt/.3)*ease((T-tt)/.25);if(a<=0)return;
  const m=W*.03,l=W*.07,fs=W*.026;
  x.save();x.globalAlpha=a;
  let g=x.createLinearGradient(0,0,0,W*.07);g.addColorStop(0,'rgba(0,0,0,.45)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,W,W*.07);
  g=x.createLinearGradient(0,W,0,W*.93);g.addColorStop(0,'rgba(0,0,0,.45)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,W*.93,W,W*.07);
  x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=Math.max(2,W*.005);
  for(const[px,py,sx,sy]of[[m,m,1,1],[W-m,m,-1,1],[m,W-m,1,-1],[W-m,W-m,-1,-1]]){x.beginPath();x.moveTo(px,py+sy*l);x.lineTo(px,py);x.lineTo(px+sx*l,py);x.stroke();}
  x.font='bold '+fs+'px monospace';x.textBaseline='middle';x.textAlign='left';
  const pill=(tx,cy,center)=>{
    const w=x.measureText(tx).width+fs*1.2,h=fs*1.7,px=center?W/2-w/2:m+fs*.8;
    x.fillStyle='rgba(0,0,0,.5)';x.fillRect(px,cy-h/2,w,h);x.fillStyle='#fff';x.fillText(tx,px+fs*.6,cy);return px;
  };
  const lp=pill('   '+label,m+fs*2.1,false);
  if(Math.floor(tt*4)%2){x.fillStyle='#ff2a2a';x.beginPath();x.arc(lp+fs*1.1,m+fs*2.1,fs*.35,0,7);x.fill();}
  if(cap)pill(cap,W-m-fs*2.1,true);
  x.textAlign='right';x.fillStyle='rgba(255,255,255,.85)';x.fillText('0:'+tt.toFixed(2).padStart(5,'0'),W-m-fs*.8,m+fs*2.1);
  x.restore();
}
const SF={w:null,state:'idle',busy:false,stopping:false,want:false,waiting:false,gen:0,elo:1600,min:1320,max:3190,mp:{},t:0};
try{const v=+localStorage.getItem('sfElo');if(v>=800&&v<=3200)SF.elo=v;}catch(e){}
const sfEl=id=>document.getElementById(id);
const eloLabel=()=>SF.elo>=3200?'Max':SF.elo<1320?SF.elo+' (emulated)':''+SF.elo;
function sfStatus(t){sfEl('sfst').textContent=t;}
function sfSend(c){try{SF.w.postMessage(c);}catch(e){}}
function sfFail(why){
  if(SF.state==='failed')return;
  SF.state='failed';SF.busy=false;clearTimeout(SF.t);
  try{if(SF.w)SF.w.terminate();}catch(e){}
  sfStatus('Stockfish couldn\u2019t start here ('+why+'), using the built-in bot instead');
  if(SF.waiting){SF.waiting=false;botMoveBuiltin();}
}
function sfLoad(){
  if(SF.state!=='idle')return;
  SF.state='loading';sfStatus('Loading Stockfish 18\u2026');
  try{
    SF.w=new Worker('engine/stockfish-18-lite-single.js');
    SF.w.onerror=()=>sfFail('worker error');
    SF.w.onmessage=sfMsg;
    SF.t=setTimeout(()=>{if(SF.state==='loading')sfFail('timed out');},30000);
    sfSend('uci');
  }catch(e){sfFail('blocked');}
}
function sfMsg(e){
  const l=typeof e.data==='string'?e.data:'';
  if(SF.state==='loading'){
    const m=l.match(/^option name UCI_Elo type spin default \d+ min (\d+) max (\d+)/);
    if(m){SF.min=+m[1];SF.max=+m[2];}
    if(l==='uciok'){sfSend('setoption name Hash value 16');sfSend('isready');}
    else if(l==='readyok'){clearTimeout(SF.t);SF.state='ready';sfStatus('Stockfish 18 ready');if(SF.waiting){SF.waiting=false;botMove();}}
    return;
  }
  if(SF.state!=='ready')return;
  if(SF.busy&&l.startsWith('info')){const m=l.match(/ multipv (\d+) .* pv (\S+)/);if(m)SF.mp[+m[1]]=m[2];}
  else if(l.startsWith('bestmove')){
    SF.busy=false;const stale=SF.stopping||SF.gen!==GEN;SF.stopping=false;
    if(stale){if(SF.want){SF.want=false;if(!over&&cur().turn===cpu)sfGo();}return;}
    let m=l.split(' ')[1];
    if(SF.elo<SF.min&&Math.random()<Math.min(.9,(SF.min-SF.elo)/600)){
      const ks=Object.keys(SF.mp).map(Number).filter(k=>k>1);
      if(ks.length)m=SF.mp[ks[Math.floor(Math.random()*ks.length)]]||m;
    }
    sfPlay(m);
  }
}
function sfGo(){
  if(SF.busy){SF.want=true;if(!SF.stopping){SF.stopping=true;sfSend('stop');}return;}
  const low=SF.elo<SF.min,unl=SF.elo>=3200;
  sfSend('setoption name MultiPV value '+(low?5:1));
  sfSend('setoption name UCI_LimitStrength value '+(unl?'false':'true'));
  if(!unl)sfSend('setoption name UCI_Elo value '+Math.max(SF.min,Math.min(SF.max,SF.elo)));
  SF.mp={};SF.busy=true;SF.gen=GEN;
  sfSend('position startpos'+(U.length?' moves '+U.join(' '):''));
  sfSend('go movetime '+(low?200:SF.elo<1800?500:SF.elo<2400?800:SF.elo<3000?1200:1500));
}
function sfPlay(m){
  const pos=cur();
  if(over||pos.turn!==cpu)return;
  const fc=FL.indexOf((m||'')[0]),fr=8-+(m||'')[1],tc=FL.indexOf((m||'')[2]),tr=8-+(m||'')[3];
  if(fc<0||tc<0||!pos.b[fr]||!pos.b[fr][fc]||pos.b[fr][fc][0]!==cpu||!has(legal(pos,fr,fc),tr,tc)){botMoveBuiltin();return;}
  play(fr,fc,tr,tc,m[4]?m[4].toUpperCase():undefined);
}
function sfCancel(){
  SF.want=false;SF.waiting=false;
  if(SF.state==='ready'&&SF.busy&&!SF.stopping){SF.stopping=true;sfSend('stop');}
  else if(SF.state==='ready'&&!SF.busy)sfSend('ucinewgame');
}
function sfUi(){
  sfEl('sfrow').style.display=bot?'flex':'none';
  sfEl('elo').value=SF.elo;sfEl('eloV').textContent=eloLabel();
  if(bot&&SF.state==='idle')setTimeout(sfLoad,300);
}
sfEl('elo').oninput=e=>{
  SF.elo=+e.target.value;sfEl('eloV').textContent=eloLabel();
  try{localStorage.setItem('sfElo',SF.elo);}catch(x){}
};
function botMove(){
  const pos=cur();
  if(over||pos.turn!==cpu)return;
  if(SF.state==='ready')sfGo();
  else if(SF.state==='loading')SF.waiting=true;
  else if(SF.state==='idle'){SF.waiting=true;sfLoad();}
  else botMoveBuiltin();
}
const ST=(()=>{try{return JSON.parse(localStorage.getItem('chessSettings'))||{};}catch(e){return {};}})();
const stSave=()=>{try{localStorage.setItem('chessSettings',JSON.stringify(ST));}catch(e){}};
const modalOpen=()=>!sfEl('modal').hidden;
function openModal(html){sfEl('mbody').innerHTML=html;sfEl('modal').hidden=false;}
function closeModal(){sfEl('modal').hidden=true;}
function closeSide(){sfEl('side').classList.remove('open');}
function sideSync(){sfEl('nv-cpu').classList.toggle('on',bot);sfEl('nv-2p').classList.toggle('on',!bot&&!net);sfEl('nv-online').classList.toggle('on',!!net);}
function setMode(b){closeSide();if(bot===b&&!net)return;leaveOnline();skipCine();bot=b;init();}
function soon(t,x){openModal('<h2>'+t+'</h2><p>'+x+'</p><p class="note">Placeholder: this arrives in a later update.</p>');}
function pgn(){
  const d=new Date(),dt=d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0');
  let res='*';
  if(end)res=end.winner?(end.winner==='w'?'1-0':'0-1'):'1/2-1/2';
  const mv=[];for(let i=0;i<S.length;i+=2)mv.push((i/2+1)+'. '+S[i]+(S[i+1]?' '+S[i+1]:''));
  const body=(mv.join(' ')+' '+res).trim().replace(/(.{1,78})(\s|$)/g,'$1\n').trim();
  return '[Event "Casual game"]\n[Site "?"]\n[Date "'+dt+'"]\n[White "'+(bot?(cpu==='w'?'Stockfish 18 ('+eloLabel()+')':'Player'):'Player 1')+'"]\n[Black "'+(bot?(cpu==='w'?'Player':'Stockfish 18 ('+eloLabel()+')'):'Player 2')+'"]\n[Result "'+res+'"]\n\n'+body+'\n';
}
function openPgn(){
  closeSide();
  openModal('<h2>Export PGN</h2><textarea id="pgnT" readonly rows="10"></textarea><div class="mrow"><button id="pgnC">Copy</button><span id="pgnM"></span></div>');
  sfEl('pgnT').value=pgn();
  sfEl('pgnC').onclick=async()=>{
    const t=sfEl('pgnT');t.select();let ok=false;
    try{await navigator.clipboard.writeText(t.value);ok=true;}catch(e){try{ok=document.execCommand('copy');}catch(x){}}
    sfEl('pgnM').textContent=ok?'Copied!':'Select the text and copy it (Ctrl+C).';
  };
}
function openSettings(){
  closeSide();
  const row=(l,c)=>'<div class="set"><label>'+l+'</label>'+c+'</div>';
  openModal('<h2>Settings</h2>'+
    row('Theme','<select id="s-theme"><option value="auto">Auto</option><option value="light">Light</option><option value="dark">Dark</option></select>')+
    row('Sound','<input type="checkbox" id="s-snd">')+
    row('Cutscene effects','<input type="checkbox" id="s-fx">')+
    row('Board coordinates','<input type="checkbox" id="s-co">')+
    row('Legal-move hints','<input type="checkbox" id="s-hint">')+
    '<p class="note">Computer opponent: Stockfish 18 lite (WASM), GPLv3. Change its Elo under Play vs Computer.</p>');
  sfEl('s-theme').value=ST.theme||'auto';sfEl('s-snd').checked=sndOn;sfEl('s-fx').checked=cineOn;
  sfEl('s-co').checked=ST.co!==false;sfEl('s-hint').checked=ST.hint!==false;
  sfEl('s-theme').onchange=e=>{ST.theme=e.target.value;stSave();applySettings();};
  sfEl('s-snd').onchange=e=>{sndOn=e.target.checked;ST.snd=sndOn;stSave();};
  sfEl('s-fx').onchange=e=>{cineOn=e.target.checked;ST.fx=cineOn;stSave();};
  sfEl('s-co').onchange=e=>{ST.co=e.target.checked;stSave();applySettings();};
  sfEl('s-hint').onchange=e=>{ST.hint=e.target.checked;stSave();applySettings();};
}
function applySettings(){
  const r=document.documentElement;
  if(ST.theme==='light'||ST.theme==='dark')r.setAttribute('data-theme',ST.theme);else r.removeAttribute('data-theme');
  if(ST.snd===false)sndOn=false;
  if(ST.fx===false)cineOn=false;
  document.body.classList.toggle('noco',ST.co===false);
  document.body.classList.toggle('nohint',ST.hint===false);
}
sfEl('burger').onclick=()=>sfEl('side').classList.toggle('open');
sfEl('nv-cpu').onclick=()=>setMode(true);
sfEl('nv-2p').onclick=()=>setMode(false);
sfEl('nv-new').onclick=()=>{closeSide();sfEl('new').click();};
sfEl('nv-pgn').onclick=openPgn;
sfEl('nv-set').onclick=openSettings;
sfEl('nv-acct').onclick=()=>{closeSide();openModal('<h2>Account</h2><div class="acct-big"><span class="av">G</span><div><b>Guest</b><br><small>Not signed in</small></div></div><p>Accounts are on the way: save your games, track a rating and play friends online.</p><button disabled>Sign in</button> <button disabled>Create account</button><p class="note">Placeholder: this arrives in a later update.</p>');};
sfEl('nv-puz').onclick=()=>{closeSide();soon('Puzzles','Tactics trainer with mate-in-N and fork puzzles, using the same cutscenes.');};
sfEl('nv-learn').onclick=()=>{closeSide();soon('Lessons','Short interactive lessons: how the pieces move, castling, en passant and basic tactics.');};
sfEl('nv-hist').onclick=()=>{closeSide();soon('Game history','Review your past games and replay them move by move.');};
sfEl('mx').onclick=closeModal;
sfEl('modal').onclick=e=>{if(e.target===sfEl('modal'))closeModal();};
window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(modalOpen())closeModal();closeSide();}});
function cinematic(ob,f,t,done){
  skipCine();
  const cv=document.getElementById('cine'),W=B.getBoundingClientRect().width,dpr=Math.min(2,window.devicePixelRatio||1);
  cv.width=cv.height=Math.round(W*dpr);cv.style.display='block';
  const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
  const sq=W/8,k=sq/65,bp=ob[f[0]][f[1]],vic=ob[t[0]][t[1]];
  const bx=(f[1]+.5)*sq,by=(f[0]+.5)*sq,vx=(t[1]+.5)*sq,vy=(t[0]+.5)*sq;
  const ang=Math.atan2(vy-by,vx-bx),fl=Math.cos(ang)<0?-1:1,T=3,SH=1.3,IM=1.62,vname=(B.classList.contains('flip')?FL[7-t[1]]+(1+t[0]):FL[t[1]]+(8-t[0])).toUpperCase();
  let parts=null,raf,last=performance.now(),st=last,ended=false;
  if(ghost)ghost.style.display='none';
  phonk();
  const finish=()=>{
    if(ended)return;ended=true;cancelAnimationFrame(raf);cv.style.display='none';cine=null;
    if(drag){if(select(drag[0],drag[1])){if(ghost)ghost.style.display='';}else cancelDrag();}
    done();
  };
  cine={finish};
  const boom=()=>{
    parts=[];const R=Math.random;
    for(let i=0;i<34;i++){const a=R()*6.283,sp=(150+R()*650)*k,w=14+R()*22;
      parts.push({k:'f',x:vx,y:vy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-120*k,r:R()*6,vr:(R()-.5)*14,l:1.4,sx:R()*(100-w),sy:R()*(100-w),w});}
    for(let i=0;i<60;i++){const a=R()*6.283,sp=(300+R()*600)*k;
      parts.push({k:'s',x:vx,y:vy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,l:.3+R()*.6,w:(2+R()*3)*k});}
    for(let i=0;i<14;i++)parts.push({k:'m',x:vx+(R()-.5)*sq*.4,y:vy+(R()-.5)*sq*.4,vx:(R()-.5)*60*k,vy:-R()*80*k,l:1.2,w:(14+R()*20)*k});
  };
  const frame=now=>{
    const tt=(now-st)/1000,dt=Math.min(.05,(now-last)/1000);last=now;
    if(tt>=T){finish();return;}
    const e1=ease(tt/1.1),pin=ease(tt/.5),out=1-ease((tt-2.2)/.8),pw=ease((tt-1.35)/.3),fx=e1*(1-ease((tt-2.4)/.6));
    const z=1+.7*pin*out+(tt>SH?.12*Math.exp(-(tt-SH)*10):0)+(tt>IM?.25*Math.exp(-(tt-IM)*6):0);
    let cx=W/2+(bx+(vx-bx)*pw-W/2)*pin*out,cy=W/2+(by+(vy-by)*pw-W/2)*pin*out;
    const hh=W/(2*z);cx=Math.min(W-hh,Math.max(hh,cx));cy=Math.min(W-hh,Math.max(hh,cy));
    const sk=(tt>SH&&tt<2.3?Math.exp(-(tt-SH)*12)*sq*.07:0)+(tt>IM&&tt<2.4?Math.exp(-(tt-IM)*5)*sq*.18:0);
    x.fillStyle='#000';x.fillRect(0,0,W,W);
    x.save();x.translate(W/2+(Math.random()-.5)*2*sk,W/2+(Math.random()-.5)*2*sk);x.scale(z,z);x.translate(-cx,-cy);
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      drawSquare(x,r,c,sq);
      const p=ob[r][c];
      if(p&&!(r===f[0]&&c===f[1])&&!(r===t[0]&&c===t[1]))x.drawImage(PIM[p],c*sq,r*sq,sq,sq);
    }
    if(tt<IM){const j=tt>.8?(Math.random()-.5)*sq*.02:0;x.drawImage(PIM[vic],t[1]*sq+j,t[0]*sq,sq,sq);}
    const rk=tt>SH?Math.exp(-(tt-SH)*9)*.22*sq:0,sl=ease((tt-2)/.5);
    const px=bx+(vx-bx)*sl-Math.cos(ang)*rk,py=by+(vy-by)*sl-Math.sin(ang)*rk+Math.sin(tt*6)*sq*.01;
    const mx=px+Math.cos(ang)*1.12*sq,my=py+.12*sq+Math.sin(ang)*1.12*sq;
    x.drawImage(PIM[bp],px-.56*sq,py-.56*sq,1.12*sq,1.12*sq);
    if(tt>.35){
      const g=back((tt-.35)/.4);
      x.save();x.globalAlpha=1-ease((tt-1.9)/.3);x.translate(px,py+.12*sq);x.rotate(ang);x.scale(g,g*fl);gun(x,sq);x.restore();
    }
    if(tt>.5&&tt<SH){
      x.strokeStyle='rgba(255,40,40,'+(.25+.5*ease((tt-.5)/.8))+')';x.lineWidth=sq*.015;x.setLineDash([sq*.08,sq*.06]);
      x.beginPath();x.moveTo(mx,my);x.lineTo(vx,vy);x.stroke();x.setLineDash([]);
    }
    if(tt>.8&&tt<IM){
      const u=ease((tt-.8)/.5),r=sq*(1.3-.85*u);
      x.strokeStyle='#ff2a2a';x.fillStyle='#ff2a2a';x.lineWidth=sq*.03;
      x.beginPath();x.arc(vx,vy,r,0,7);x.stroke();
      x.beginPath();x.moveTo(vx-r*1.4,vy);x.lineTo(vx-r*.4,vy);x.moveTo(vx+r*.4,vy);x.lineTo(vx+r*1.4,vy);
      x.moveTo(vx,vy-r*1.4);x.lineTo(vx,vy-r*.4);x.moveTo(vx,vy+r*.4);x.lineTo(vx,vy+r*1.4);x.stroke();
      x.beginPath();x.arc(vx,vy,sq*.025,0,7);x.fill();
    }
    if(tt>=SH&&tt<IM){
      const q=(tt-SH)/(IM-SH),hx=mx+(vx-mx)*q,hy=my+(vy-my)*q,tx=mx+(vx-mx)*Math.max(0,q-.35),ty=my+(vy-my)*Math.max(0,q-.35);
      x.strokeStyle='rgba(255,240,180,.95)';x.lineWidth=sq*.05;x.lineCap='round';x.beginPath();x.moveTo(tx,ty);x.lineTo(hx,hy);x.stroke();x.lineCap='butt';
    }
    if(tt>=SH&&tt<SH+.18){
      const a=1-(tt-SH)/.18;
      x.fillStyle='rgba(255,220,120,'+a+')';x.beginPath();
      for(let i=0;i<10;i++){const q=i%2?sq*.12:sq*.4*a+sq*.1,w=ang+i*.628;x.lineTo(mx+Math.cos(w)*q,my+Math.sin(w)*q);}
      x.fill();
    }
    if(tt>=IM){
      if(!parts)boom();
      const u=tt-IM;
      if(u<.4){
        const q=u/.4,rr=sq*(.3+1.4*q),gr=x.createRadialGradient(vx,vy,0,vx,vy,rr);
        gr.addColorStop(0,'rgba(255,255,230,'+(1-q)+')');gr.addColorStop(.4,'rgba(255,150,30,'+.8*(1-q)+')');gr.addColorStop(1,'rgba(255,60,0,0)');
        x.fillStyle=gr;x.beginPath();x.arc(vx,vy,rr,0,7);x.fill();
      }
      if(u<.5){x.strokeStyle='rgba(255,255,255,'+(1-u/.5)+')';x.lineWidth=sq*.06;x.beginPath();x.arc(vx,vy,sq*(.2+2.4*ease(u/.5)),0,7);x.stroke();}
      for(const p of parts){
        if(p.l<=0)continue;
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt;
        if(p.k!=='m')p.vy+=900*k*dt;
        if(p.k==='f'){p.r+=p.vr*dt;x.save();x.globalAlpha=Math.min(1,p.l);x.translate(p.x,p.y);x.rotate(p.r);
          const s=p.w*sq/100;const im=PIM[vic],kx=im.naturalWidth/100,ky=im.naturalHeight/100;x.drawImage(im,p.sx*kx,p.sy*ky,p.w*kx,p.w*ky,-s/2,-s/2,s,s);x.restore();}
        else if(p.k==='s'){x.fillStyle='rgba(255,'+(150+Math.random()*90|0)+',40,'+Math.min(1,p.l*2)+')';x.beginPath();x.arc(p.x,p.y,p.w,0,7);x.fill();}
        else{x.fillStyle='rgba(60,60,60,'+.3*Math.min(1,p.l)+')';x.beginPath();x.arc(p.x,p.y,p.w*(1+(1.2-p.l)*2),0,7);x.fill();}
      }
    }
    x.restore();
    x.fillStyle='rgba(20,0,40,'+.35*fx+')';x.fillRect(0,0,W,W);
    const vg=x.createRadialGradient(W/2,W/2,W*.25,W/2,W/2,W*.75);
    vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,'+.7*fx+')');x.fillStyle=vg;x.fillRect(0,0,W,W);
    if(tt>=IM&&tt<IM+.14){x.fillStyle='rgba(255,255,255,'+(1-(tt-IM)/.14)+')';x.fillRect(0,0,W,W);}
    hud(x,W,tt,T,'REC  '+NAME[bp[1]]+' ▸ '+vname,'');
    if(tt>IM+.06&&tt<2.7){
      const u=tt-IM-.06,a=Math.min(1,ease((2.7-tt)/.25)),s=1+.7*Math.exp(-u*9);
      x.save();x.globalAlpha=a;x.translate(W/2+(u<.4?(Math.random()-.5)*sq*.05:0),W*.5);x.rotate(-.06);x.scale(s,s);
      x.font='italic 900 '+(W*.17)+'px Impact,"Arial Black",sans-serif';x.textAlign='center';x.textBaseline='middle';
      x.fillStyle='#0ff';x.fillText('SNIPED',-W*.008,0);x.fillStyle='#f0f';x.fillText('SNIPED',W*.008,0);
      x.lineWidth=W*.008;x.strokeStyle='#e02';x.strokeText('SNIPED',0,0);x.fillStyle='#fff';x.fillText('SNIPED',0,0);
      x.font='700 '+(W*.035)+'px monospace';x.fillText(NAME[vic[1]]+' ELIMINATED',0,W*.13);
      x.restore();
    }
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
}
document.getElementById('snd').onclick=e=>{sndOn=!sndOn;e.target.textContent='Sound: '+(sndOn?'on':'off');};
document.getElementById('fx').onclick=e=>{cineOn=!cineOn;e.target.textContent='Effects: '+(cineOn?'on':'off');};
document.getElementById('new').onclick=()=>{
  skipCine();
  if(net){ // online: stay online
    const tc=net.tc;
    if(net.random||net.searching)window.findMatch(tc);else{leaveOnline();window.playFriend(tc);}
    return;
  }
  init();next();
};
document.getElementById('mode').onclick=()=>{leaveOnline();skipCine();bot=!bot;init();};
document.getElementById('undo').onclick=()=>{
  if(net)return;
  skipCine();cancelPromo();clearTimeout(botT);sfCancel();pre=null;
  const pop=()=>{P.pop();S.pop();L.pop();U.pop();GEN++;};
  if(P.length>1){pop();if(bot&&cur().turn===cpu&&P.length>1)pop();}
  V=P.length-1;sel=null;dests=[];over=false;end=null;hl.clear();arrows.clear();render();
};
init();
applySettings();
