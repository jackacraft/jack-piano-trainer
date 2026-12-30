window.bot=async(maxMs=60000,opt={})=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),log=[],t0=performance.now();let guard=0;const A=pianoTrainer;
 while(A.session&&performance.now()-t0<maxMs){const c=A.session.cur||A.session,el=document.querySelector('#main section');if(!c||el.classList.contains('summary'))break;
  if(c.state){const s=c.state,L=s.t;if(!L){await w(20);continue}if(el!==c.el){await w(20);continue}
   const task=c.el.querySelector('.say')&&L;if(L.type==='play'&&!L.done&&s.player?.judge){const pl=s.player;for(const m of pl.judge.expected)__note(m);await w(12);continue}
   if(!L.done&&!L.wait){if(L.type==='tap')__note([...L.left][0]);else if(L.type==='tapName')__note(60+L.target);else if(L.type==='staffKey')__note(L.target);
    else{const bs=[...c.el.querySelectorAll('.choices .btn:not(:disabled)')];let b;const N=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];if(L.type==='majMin')b=bs[L.target.minor?1:0];else if(L.type==='choice')b=bs[0];else b=bs.find(x=>x.textContent===N[L.target%12]);b&&b.click()}await w(15);continue}
   const n=c.el.querySelector('footer .primary');if(!n.disabled){log.push('L'+n.textContent);n.click()}await w(20);continue}
  const card=el.querySelector('.card');if(card&&!card.hidden){const h=card.querySelector('h2').textContent,b=card.querySelector('.primary');log.push(h+' | '+(card.querySelector('p')?.textContent||'')+' -> '+b.textContent);b.click();await w(15);if(c.job?.mode==='time'&&!el.querySelector('.card:not([hidden])')){c.job.bpm=opt.bpm||400;c.player.arm()}continue}
  const pl=c.player;if(!pl?.judge){await w(20);continue}
  if(c.job.mode==='time'){if(pl.state==='ready'){c.job.bpm=opt.bpm||400;pl.arm();pl.start()}for(const x of pl.judge.notes)if(!x.sent&&performance.now()>=pl.t0+x.at+(pl.click?A.sound.lag:0)-4){x.sent=1;__note(x.n.m,pl.t0+x.at+(pl.click?A.sound.lag:0))}await new Promise(r=>requestAnimationFrame(r));continue}
  if(pl.judge.done){await w(10);continue}for(const m of pl.judge.expected){__inp&&A.input.midi.last.clear();__note(m)}await w(4)}
 return log}
