// Chess rules, used by the browser and by the server.
const FL='abcdefgh';
const inB=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
const has=(a,r,c)=>a.some(m=>m[0]===r&&m[1]===c);
function startPos(){
  const b=Array.from({length:8},()=>Array(8).fill(null));
  'RNBQKBNR'.split('').forEach((t,c)=>{b[0][c]='b'+t;b[7][c]='w'+t;b[1][c]='bP';b[6][c]='wP';});
  return{b,turn:'w',cast:{wK:1,wQ:1,bK:1,bQ:1},ep:null,half:0};
}
function raw(b,r,c,atk,ep){
  const p=b[r][c],col=p[0],t=p[1],out=[];
  const add=(rr,cc)=>{if(!inB(rr,cc))return false;const q=b[rr][cc];
    if(!q){out.push([rr,cc]);return true;}
    if(q[0]!==col)out.push([rr,cc]);return false;};
  if(t==='P'){
    const d=col==='w'?-1:1,s=col==='w'?6:1;
    for(const dc of[-1,1]){const rr=r+d,cc=c+dc;
      if(inB(rr,cc)&&(atk||(b[rr][cc]&&b[rr][cc][0]!==col)||(ep&&ep[0]===rr&&ep[1]===cc)))out.push([rr,cc]);}
    if(!atk&&inB(r+d,c)&&!b[r+d][c]){out.push([r+d,c]);
      if(r===s&&!b[r+2*d][c])out.push([r+2*d,c]);}
  }else if(t==='N'){
    for(const[a,e]of[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]])add(r+a,c+e);
  }else if(t==='K'){
    for(let a=-1;a<=1;a++)for(let e=-1;e<=1;e++)if(a||e)add(r+a,c+e);
  }else{
    const dirs=[];
    if(t!=='B')dirs.push([1,0],[-1,0],[0,1],[0,-1]);
    if(t!=='R')dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
    for(const[a,e]of dirs){let rr=r+a,cc=c+e;while(add(rr,cc)){rr+=a;cc+=e;}}
  }
  return out;
}
function mv(pos,fr,fc,tr,tc,pr){
  const b=pos.b.map(x=>x.slice()),p=b[fr][fc],col=p[0],t=p[1],cast={...pos.cast};
  let ep=null,cap=!!b[tr][tc];
  if(t==='P'&&tc!==fc&&!b[tr][tc]){b[fr][tc]=null;cap=true;}
  if(t==='P'&&Math.abs(tr-fr)===2)ep=[(fr+tr)/2,fc];
  if(t==='K'&&Math.abs(tc-fc)===2){const rk=tc>fc?7:0,nc=tc>fc?5:3;b[fr][nc]=b[fr][rk];b[fr][rk]=null;}
  b[tr][tc]=(t==='P'&&(tr===0||tr===7))?col+(pr||'Q'):p;b[fr][fc]=null;
  if(t==='K')cast[col+'K']=cast[col+'Q']=0;
  for(const[s,r,c]of[['wQ',7,0],['wK',7,7],['bQ',0,0],['bK',0,7]])
    if((fr===r&&fc===c)||(tr===r&&tc===c))cast[s]=0;
  return{b,turn:col==='w'?'b':'w',cast,ep,cap,half:t==='P'||cap?0:pos.half+1};
}
function kingPos(b,col){
  for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(b[r][c]===col+'K')return[r,c];
}
function attacked(b,r,c,by){
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const p=b[i][j];
    if(p&&p[0]===by&&has(raw(b,i,j,true),r,c))return true;
  }
  return false;
}
function inCheck(b,col){
  const k=kingPos(b,col);
  return !!k&&attacked(b,k[0],k[1],col==='w'?'b':'w');
}
function legal(pos,r,c){
  const b=pos.b,col=b[r][c][0],t=b[r][c][1],m=raw(b,r,c,false,pos.ep);
  if(t==='K'&&c===4&&r===(col==='w'?7:0)&&!inCheck(b,col)){
    const o=col==='w'?'b':'w';
    if(pos.cast[col+'K']&&!b[r][5]&&!b[r][6]&&b[r][7]===col+'R'&&!attacked(b,r,5,o)&&!attacked(b,r,6,o))m.push([r,6]);
    if(pos.cast[col+'Q']&&!b[r][1]&&!b[r][2]&&!b[r][3]&&b[r][0]===col+'R'&&!attacked(b,r,3,o)&&!attacked(b,r,2,o))m.push([r,2]);
  }
  return m.filter(([tr,tc])=>!inCheck(mv(pos,r,c,tr,tc).b,col));
}
function hasMoves(pos){
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const p=pos.b[r][c];
    if(p&&p[0]===pos.turn&&legal(pos,r,c).length)return true;
  }
  return false;
}
// Same pieces, turn, castling rights and en passant chance = same position.
function posKey(pos){
  const e=pos.ep,d=pos.turn==='w'?1:-1;
  const ep=e&&[-1,1].some(x=>inB(e[0]+d,e[1]+x)&&pos.b[e[0]+d][e[1]+x]===pos.turn+'P'&&has(legal(pos,e[0]+d,e[1]+x),e[0],e[1]));
  return pos.b.map(r=>r.map(p=>p||'-').join('')).join('')+pos.turn+Object.values(pos.cast).join('')+(ep?e.join(''):'');
}
// How the game ended after these positions, or null while it goes on.
function ending(list){
  const pos=list[list.length-1];
  if(!hasMoves(pos))return inCheck(pos.b,pos.turn)?{winner:pos.turn==='w'?'b':'w',reason:'checkmate'}:{winner:null,reason:'stalemate'};
  if(pos.half>=100)return{winner:null,reason:'the 50-move rule'};
  const k=posKey(pos);
  return list.filter(p=>posKey(p)===k).length>=3?{winner:null,reason:'threefold repetition'}:null;
}
globalThis.Rules={FL,startPos,mv,legal,hasMoves,ending};
