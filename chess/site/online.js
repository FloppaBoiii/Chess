// Online 1v1: one room per invite link.
(() => {
  const card=document.createElement('div');
  card.id='waiting';card.hidden=true;
  document.getElementById('wrap').appendChild(card);
  const back=document.createElement('button');
  back.id='rejoin';back.hidden=true;document.body.appendChild(back);
  let backTimer;
  const saved=()=>{try{return JSON.parse(localStorage.getItem('leftSeat'))||{};}catch(e){return {};}};
  const save=(room,token,joined,left=true)=>{try{localStorage.setItem('leftSeat',JSON.stringify({room,token,joined,left,at:Date.now()}));}catch(e){}};
  const forget=room=>{try{if(saved().room===room)localStorage.removeItem('leftSeat');}catch(e){}};
  // The game you can still get back into. Once both have joined, the server allows 15s.
  window.savedGame=()=>{
    const g=saved(),ms=(g.joined?15000:600000)-(Date.now()-g.at);
    return g.room&&ms>0?{room:g.room,joined:g.joined,ms}:null;
  };
  const stopBack=()=>{clearInterval(backTimer);back.hidden=true;};
  function offerReturn(room){
    const until=Date.now()+15000;
    const tick=()=>{
      const s=Math.ceil((until-Date.now())/1000);
      if(s<=0){stopBack();return;}
      back.textContent='You left your online game. Return within '+s+'s';
    };
    stopBack();back.hidden=false;tick();backTimer=setInterval(tick,250);
    back.onclick=()=>{window.closeLobby?.();join(room);};
  }
  function showWaiting(color){
    if(!card.hidden)return;
    card.innerHTML='<div class="rs"><button class="rs-x" aria-label="Close">&times;</button><h2>Waiting for your opponent</h2><p>You’re in the game as <b>'+(color==='w'?'White':'Black')+'</b>. Send this link to your friend:</p><input readonly aria-label="Invite link"><button class="rs-re">Copy link</button></div>';
    const t=card.querySelector('input'),c=card.querySelector('.rs-re');
    t.value=location.href;card.hidden=false;
    card.querySelector('.rs-x').onclick=()=>card.classList.add('closed');
    c.onclick=async()=>{t.select();try{await navigator.clipboard.writeText(t.value);c.textContent='Copied!';}catch(e){c.textContent='Select the link and copy it';}};
  }
  function findMatch(tc=0){
    skipCine();leaveOnline();stopBack();
    let ws,done=false;
    const me={
      color:'-',searching:true,tc,
      ready:()=>false,send:()=>{},act:()=>{},
      status:()=>'Looking for an opponent…',
      close:()=>{done=true;ws.close();card.hidden=true;}
    };
    function connect(){
      ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/match?tc='+tc);
      ws.onmessage=e=>{
        const m=JSON.parse(e.data);
        if(net===me&&m.t==='match'){done=true;join(m.room,true,tc);}
      };
      ws.onclose=()=>{if(!done)setTimeout(()=>{if(net===me&&!done)connect();},2000);};
    }
    net=me;bot=false;init();connect();
    document.getElementById('mode').textContent='Mode: online';
    card.innerHTML='<div class="rs"><h2>Looking for an opponent</h2><p>You’ll be paired with the next player who presses Start game.</p><button class="rs-re">Cancel</button></div>';
    card.classList.remove('closed');card.hidden=false;
    card.querySelector('button').onclick=()=>{
      leaveOnline();init();
      if(!matchMedia('(max-width:860px)').matches){location.hash='online';return;}
      // Phone: back to Home with the Play sheet open, where the search started.
      addEventListener('hashchange',()=>document.getElementById('ph-play').click(),{once:true});
      location.hash='home';
    };
  }
  window.findMatch=findMatch;
  window.rejoin=room=>{window.closeLobby?.();join(room);};
  window.playFriend=(tc=0,color='w')=>{
    if(net&&!over&&!net.random&&!net.searching&&net.tc===tc&&net.color===color){card.classList.remove('closed');return;}
    join(crypto.randomUUID().slice(0,8),false,tc,color);
  };
  function join(room,random,tc=0,want='w'){
    skipCine();leaveOnline();
    let token;
    try{token=sessionStorage.getItem('seat-'+room);}catch(e){}
    const old=saved();
    token=token||(old.room===room&&(old.left||Date.now()-old.at>5000)&&old.token)||crypto.randomUUID();
    stopBack();card.hidden=true;card.classList.remove('closed');
    try{sessionStorage.setItem('seat-'+room,token);}catch(e){}
    let ws,closed=false,open=false,peers=0,full=false,joined=false,deadline=0,ticker;
    const playingOn=()=>joined&&!over;
    const alive=()=>!over&&!full&&me.color!=='-';
    const onHide=()=>{if(alive())save(room,token,joined);};
    const beat=setInterval(()=>{
      if(net!==me){clearInterval(beat);return;}
      if(over)forget(room);else if(alive()&&open)save(room,token,joined,false);
    },1000);
    const onShow=()=>{ // back from another app: reconnect at once
      if(!document.hidden&&!closed&&ws.readyState>1){clearTimeout(retry);connect();}
    };
    let retry;
    document.addEventListener('visibilitychange',onShow);
    addEventListener('pagehide',onHide);
    const me={
      color:'-',random,tc,
      ready:()=>open&&peers===2,
      act:o=>{if(open)ws.send(JSON.stringify(o));},
      send:uci=>{if(open)ws.send(JSON.stringify({uci}));},
      close:()=>{
        const live=playingOn();
        if(alive())save(room,token,joined);
        if(live)offerReturn(room);
        clearInterval(beat);document.removeEventListener('visibilitychange',onShow);
        closed=true;ws.close();clearInterval(ticker);card.hidden=true;
        removeEventListener('pagehide',onHide);
      },
      status:(pos,chk)=>{
        if(full)return 'This game already has two players.';
        if(!open)return 'Connecting to the game…';
        const you='You’re '+(me.color==='w'?'White':'Black')+'. ';
        if(!joined)return you+'Waiting for your opponent to join…';
        if(peers<2){
          const s=Math.ceil((deadline-Date.now())/1000);
          return 'Opponent left. You win in '+Math.max(0,s)+'s unless they return.';
        }
        return you+(pos.turn===me.color?'Your move':'Opponent’s move')+(chk?' — check!':'');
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
      ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws/'+room+'?token='+token+'&tc='+tc+'&color='+want);
      ws.onmessage=e=>{
        if(net!==me)return;
        const m=JSON.parse(e.data);
        if(m.clock){me.tc=m.clock.tc;showClock(m.clock,me);}
        if(m.t==='clock')return;
        if(m.t==='chat'){window.addChat(m,me.color);return;}
        if(m.t==='state')window.setChat(m.chat,m.color);
        if(m.t==='peers'){me.opp=m.players?.[me.color==='w'?'b':'w'];me.on=m.on;window.updateCards?.();}
        if(m.t==='full'){full=closed=true;}
        else if(m.t==='peers'){
          const was=peers,first=!joined&&m.joined;
          peers=m.n;joined=m.joined;
          clearInterval(ticker);
          if(m.left!=null){
            deadline=Date.now()+m.left;
            ticker=setInterval(()=>{if(!over&&net===me)document.getElementById('status').textContent=me.status(cur(),false);},250);
          }
          if(joined){
            card.hidden=true;
            if(first&&!over)note('You’re both in. White moves first.');
            else if(was<2&&peers===2&&!over)note('Your opponent is back.');
          }else if(!random)showWaiting(me.color);
        }
        else if(m.t==='state'){
          open=true;me.color=m.color;window.updateCards?.();me.act({profile:window.myProfile()});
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
        me.on=[];window.updateCards?.();
        if(!closed)retry=setTimeout(()=>{if(net===me&&ws.readyState>1)connect();},2000);
      };
    }
    net=me;bot=false;init();connect();
    // A random opponent who never arrives: go back to the queue.
    if(random)setTimeout(()=>{if(net===me&&!joined)findMatch(tc);},10000);
    document.getElementById('mode').textContent='Mode: online';
    document.getElementById('nv-2p').classList.remove('on');
    history.replaceState(null,'','?room='+room);
  }
  document.getElementById('nv-online').onclick=()=>{
    closeSide();
    if(!net)join(crypto.randomUUID().slice(0,8));
    else card.classList.remove('closed');
  };
  const room=new URLSearchParams(location.search).get('room');
  if(room&&/^[0-9a-f]{8}$/.test(room))join(room);
})();
