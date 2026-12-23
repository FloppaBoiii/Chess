// Online 1v1: one room per invite link.
(() => {
  function join(room){
    skipCine();leaveOnline();
    let token;
    try{token=sessionStorage.getItem('seat-'+room);}catch(e){}
    token=token||crypto.randomUUID();
    try{sessionStorage.setItem('seat-'+room,token);}catch(e){}
    let ws,closed=false,open=false,peers=0,full=false;
    const me={
      color:'-',
      ready:()=>open&&peers===2,
      act:o=>{if(open)ws.send(JSON.stringify(o));},
      send:uci=>{if(open)ws.send(JSON.stringify({uci}));},
      close:()=>{closed=true;ws.close();},
      status:(pos,chk)=>{
        if(full)return 'This game already has two players.';
        if(!open)return 'Connecting…';
        if(peers<2)return 'Waiting for your opponent…';
        return (pos.turn===me.color?'Your move':'Opponent’s move')+(chk?' — check!':'');
      }
    };
    function replay(moves){
      const fx=cineOn,color=me.color;
      skipCine();cancelPromo();cancelDrag();init();
      cineOn=false;me.color='-'; // no animations, and don't send these back
      for(const u of moves)apply(u);
      cineOn=fx;me.color=color;
    }
    function apply(u){
      play(8-+u[1],FL.indexOf(u[0]),8-+u[3],FL.indexOf(u[2]),u[4]&&u[4].toUpperCase());
    }
    function connect(){
      ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws/'+room+'?token='+token);
      ws.onmessage=e=>{
        if(net!==me)return;
        const m=JSON.parse(e.data);
        if(m.t==='full'){full=closed=true;}
        else if(m.t==='peers')peers=m.n;
        else if(m.t==='state'){
          open=true;me.color=m.color;
          B.classList.toggle('flip',m.color==='b');
          replay(m.moves);
          if(m.end)finishGame(m.end);
          else if(m.offer&&m.offer!==m.color)askDraw();
        }else if(m.t==='end'){finishGame(m.end);return;}
        else if(m.t==='offer'){askDraw();return;}
        else if(m.t==='declined'){note('Draw offer declined');return;}
        else if(m.t==='move'){skipCine();apply(m.uci);return;}
        render();
      };
      ws.onclose=()=>{
        open=false;
        if(net!==me)return;
        render();
        if(!closed)setTimeout(()=>{if(net===me)connect();},2000);
      };
    }
    net=me;bot=false;init();connect();
    document.getElementById('mode').textContent='Mode: online';
    document.getElementById('nv-2p').classList.remove('on');
    history.replaceState(null,'','?room='+room);
  }
  document.getElementById('nv-online').onclick=()=>{
    closeSide();
    if(!net)join(crypto.randomUUID().slice(0,8));
    openModal('<h2>Online 1v1</h2><p>Send this link to your friend:</p><textarea id="inv" readonly rows="2"></textarea><div class="mrow"><button id="invC">Copy link</button><span id="invM"></span></div>');
    const t=document.getElementById('inv');t.value=location.href;
    document.getElementById('invC').onclick=async()=>{
      t.select();
      try{await navigator.clipboard.writeText(t.value);document.getElementById('invM').textContent='Copied!';}
      catch(e){document.getElementById('invM').textContent='Select the link and copy it.';}
    };
  };
  const room=new URLSearchParams(location.search).get('room');
  if(room&&/^[0-9a-f]{8}$/.test(room))join(room);
})();
