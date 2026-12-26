#!/usr/bin/env node
// Автопрохождение уровней: бот ищет ввод для обоих героев, проходит уровень настоящим tick()
// и даёт время прохождения. Если для уровня есть tests/routes/L<номер>.js, бот идёт по нему
// (проверка за секунды); иначе ищет путь сам (минуты, находит не всегда).
// Запуск из корня репозитория (сервер не нужен):
//   node tests/bot.js                 все уровни: двери + все самоцветы
//   node tests/bot.js 2 5             только уровни 2 и 5
//   node tests/bot.js --search      искать путь, даже если есть маршрут
//   node tests/bot.js --reach       проверить, что достижимы все самоцветы и обе двери
//   node tests/bot.js --no-gems       только дойти до дверей
//   node tests/bot.js --max=20000     больше ходов поиска для сложного уровня
//   node tests/bot.js --json=out.json сохранить результат и найденный ввод
// Код выхода 1, если хотя бы один уровень не пройден.
const fs=require('fs'),path=require('path'),http=require('http');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const args=process.argv.slice(2);
const opt=(n,d)=>{const a=args.find(x=>x.startsWith('--'+n+'='));return a?a.split('=')[1]:d};
const only=args.filter(x=>/^\d+$/.test(x)).map(Number);
const REACH=args.includes('--reach'),GEMS=!args.includes('--no-gems'),MAX=+opt('max',4000),JSON_OUT=opt('json',null);

// Всё, что ниже, выполняется внутри страницы игры.
// Поиск в два уровня. «Ход» = один герой идёт к подцели (самоцвет, рычаг, кнопка, лифт, дверь-выход),
// второй стоит. Ходы внутри ищутся перебором ввода на настоящей физике игры, порядок ходов — лучшим первым.
function solveInPage({lv,needGems,maxMoves,K,cap,reachOnly}){
  const g=window.__g,B=g.bot,S=g.S;
  S.mode='local';g.pickLevel(lv); // без клика по кнопке: иначе включится звук и каждый прыжок бота создаст узел WebAudio
  if(g.LV!==lv){B.loadLevel(lv);B.resetLevel();S.started=true} // уровень ещё закрыт на карте
  const L=B.level(),T=32,H=['magma','ice'].map(t=>S.heroes[t]);
  const F=['x','y','vx','vy','onGround','alive','face','coyote','jumpBuf','prevJ','sq','atExit','walk'];
  const save=()=>({h:H.map(h=>{const o=F.map(k=>h[k]);o.push(S.plats.indexOf(h.standOn));return o}),
    l:{...S.levers},g:[...S.gems],p:S.plats.map(p=>[p.y,p.fdy,p.moving,p.x,p.fdx||0])});
  function load(s){
    for(let i=0;i<2;i++){const h=H[i],o=s.h[i];F.forEach((k,j)=>h[k]=o[j]);h.standOn=o[F.length]<0?null:S.plats[o[F.length]]}
    Object.assign(S.levers,s.l);S.gems=new Set(s.g);S.plats.forEach((p,i)=>{let fdx;[p.y,p.fdy,p.moving,p.x,fdx]=s.p[i];if('fdx'in p)p.fdx=fdx});
  }
  // один кадр: то же и в том же порядке, что в tick() для локальной игры
  function step(inp){
    B.particles.length=0;B.updateButtons();B.updatePlats();
    for(let i=0;i<2;i++){
      const h=H[i];B.stepHero(h,inp[i]);B.leverInteract(h);B.gemCheck(h);
      if(B.hazardAt(h))return false;
      h.atExit=B.exitCheck(h);
    }
    return true;
  }
  const I=(l,r,j)=>({l,r,j}),N=I(0,0,0),MOVES=[N,I(1,0,0),I(0,1,0),I(1,0,1),I(0,1,1),I(0,0,1)];
  const pair=(i,m)=>i?[N,MOVES[m]]:[MOVES[m],N];
  const bits=()=>L.LEVERS.map(l=>S.levers[l.id]?1:0).join('');
  const onButton=(h,b)=>{const bx=b.c*T+5,top=(b.r+1)*T;return h.x<bx+22&&h.x+h.w>bx&&Math.abs(h.y+h.h-top)<4};
  const resting=h=>h.onGround&&Math.abs(h.vx)<.3;
  // какие подцели выполнены в текущем состоянии для героя i
  function targets(i,start){
    const h=H[i],out=[];
    for(const m of L.GEMS)if(S.gems.has(m.id)&&!start.g.includes(m.id))out.push('gem'+m.id);
    for(const l of L.LEVERS)if(!!S.levers[l.id]!==!!start.l[l.id])out.push('lever'+l.id+(S.levers[l.id]?'+':'-'));
    if(resting(h)){
      for(const b of L.BUTTONS)if(onButton(h,b))out.push('button'+b.id);
      if(h.standOn){const p=h.standOn,c=h.x+h.w/2;out.push('plat'+S.plats.indexOf(p)+':'+Math.max(0,Math.floor((c-p.x)/T))+(p.y===p.y0?'a':'b'))}
      if(h.atExit)out.push('exit');
      out.push('spot'+Math.floor(h.x/(T*5))+','+Math.floor(h.y/(T*3))); // просто перейти в другое место
    }
    return out;
  }
  // один герой перебирает ввод; возвращает первое (кратчайшее) достижение каждой подцели
  function explore(i,start){
    load(start);const had=new Set(targets(i,start)),found=new Map(),seen=new Set();
    let front=[{s:start,prev:null}],n=0;
    while(front.length&&n<cap){
      const next=[];
      for(const node of front){
        for(let m=0;m<MOVES.length&&n<cap;m++){
          load(node.s);const inp=pair(i,m);let ok=true;
          for(let f=0;f<K&&ok;f++)ok=step(inp)&&!early();
          if(!ok)continue;
          const h=H[i];let k=(h.x>>3)+','+(h.y>>3)+','+Math.round(h.vx/2)+','+Math.round(h.vy/4)+(h.onGround?'g':'')+(h.prevJ?'j':'')+(h.coyote>0?'c':'')+(resting(h)?'s':'')+';';
          for(const p of S.plats)k+=(p.x>>3)+':'+(p.y>>3)+'.';k+=bits()+S.gems.size;
          if(seen.has(k))continue;seen.add(k);n++;
          const child={s:save(),prev:node,m};next.push(child);
          for(const t of targets(i,start))if(!had.has(t)&&!found.has(t))found.set(t,child);
        }
      }
      front=next;
    }
    B.particles.length=0;B.rec.e.length=0;
    return found;
  }
  // после хода все замирают: ждём, пока платформы доедут и герои встанут
  function settle(){
    let f=0,still=0;
    for(;f<600&&still<3;f++){
      if(!step([N,N])||early())return -1;
      still=S.plats.every(p=>!p.moving)&&H.every(resting)?still+1:0;
    }
    return f;
  }
  const done=()=>H[0].atExit&&H[1].atExit&&(!needGems||S.gems.size===L.GEMS.length);
  const early=()=>needGems&&H[0].atExit&&H[1].atExit&&S.gems.size<L.GEMS.length; // игра объявит победу и не даст добрать
  const world=()=>H.map(h=>(h.x>>6)+','+(h.y>>5)+','+S.plats.indexOf(h.standOn)+(h.atExit?'e':'')).join(';')+bits()+S.plats.map(p=>(p.x>>4)+':'+(p.y>>4)).join('.')+'/'+[...S.gems].sort().join();
  const heap=[];
  const push=n=>{heap.push(n);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p].f<=n.f)break;heap[i]=heap[p];i=p}heap[i]=n};
  const pop=()=>{const top=heap[0],n=heap.pop();if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[c].f>=n.f)break;heap[i]=heap[c];i=c}heap[i]=n}return top};
  settle();const root=save(),seenW=new Set([world()]),spots=new Map();
  push({s:root,prev:null,t:0,f:0});
  let pops=0,moves=0,found=null,bestGems=0;const bestExit=[false,false],reached=new Set(),t0=performance.now();
  while(heap.length&&moves<maxMoves&&!found){
    const n=pop();
    if(++pops%10===1)console.log('BOT ходов '+moves+', очередь '+heap.length+', самоцветов '+bestGems+', взято: '+reached.size+', '+Math.round((performance.now()-t0)/1000)+' с '+(pops%100===1?[...reached].sort().join(' '):''));
    for(let i=0;i<2&&!found;i++){
      const res=explore(i,n.s);
      for(const[t,end]of res){
        load(end.s);const sf=settle();if(sf<0)continue;
        const w=world();if(seenW.has(w))continue;seenW.add(w);moves++;
        const path=[];for(let e=end;e.prev;e=e.prev)path.push(e.m);path.reverse();
        const child={s:save(),prev:n,i,path,wait:sf,t:n.t+path.length*K+sf,target:t,f:0};
        if(done()){found=child;break}
        reached.add(i+':'+t);
        if(reachOnly&&L.GEMS.every(m=>[...reached].some(x=>x.endsWith(':gem'+m.id)))&&reached.has('0:exit')&&reached.has('1:exit'))
          return{reach:true,ok:true,gems:L.GEMS.length,total:L.GEMS.length,ms:Math.round(performance.now()-t0)};bestGems=Math.max(bestGems,S.gems.size);H.forEach((h,j)=>bestExit[j]=bestExit[j]||h.atExit);
        const key=i+t,v=spots.get(key)||0;spots.set(key,v+1);
        const missing=needGems?L.GEMS.length-S.gems.size:0,exits=H.filter(h=>!h.atExit).length;
        const on=Object.values(S.levers).filter(Boolean).length;
        child.f=missing*900+exits*200-on*350+child.t*.08+v*(t.startsWith('spot')?120:40)+(t.startsWith('spot')?150:0);
        push(child);
      }
    }
  }
  const info={moves,total:L.GEMS.length,levers:L.LEVERS.length,buttons:L.BUTTONS.length};
  if(!found)return{...info,ok:false,exhausted:!heap.length,ms:Math.round(performance.now()-t0),gems:bestGems,reachedExit:bestExit,
    missed:L.GEMS.filter(m=>![...reached].some(t=>t.endsWith(':gem'+m.id))).map(m=>m.type+'@'+m.id)};
  const plan=[];for(let n=found;n.prev;n=n.prev)plan.push(n);plan.reverse();
  // проверка: повторяем найденный ввод настоящим игровым tick() с клавиатуры
  load(root);B.resetLevel();S.started=true;g.keys.clear();
  const KEY=[['KeyA','KeyD','KeyW'],['ArrowLeft','ArrowRight','ArrowUp']],script=[];
  const press=(i,m)=>{g.keys.clear();const x=MOVES[m];if(x.l)g.keys.add(KEY[i][0]);if(x.r)g.keys.add(KEY[i][1]);if(x.j)g.keys.add(KEY[i][2])};
  const tick=(i,m)=>{press(i,m);g.tick();script.push(x(i,m))},x=(i,m)=>[i,MOVES[m].l|MOVES[m].r<<1|MOVES[m].j<<2];
  // как в начале поиска: даём героям встать
  const wait=n=>{for(let f=0;f<n&&!S.won;f++)tick(0,0)};
  B.resetLevel();S.started=true;{let still=0;for(let f=0;f<600&&still<3;f++){tick(0,0);still=S.plats.every(p=>!p.moving)&&H.every(resting)?still+1:0}}
  for(const n of plan){for(const m of n.path)for(let f=0;f<K&&!S.won;f++)tick(n.i,m);wait(n.wait)}
  g.keys.clear();
  return{...info,ok:S.won&&!S.dead,replayFailed:!S.won,ms:Math.round(performance.now()-t0),frames:S.time,gems:S.gems.size,
    steps:plan.map(n=>(n.i?'Льдинка':'Уголёк')+' → '+n.target),script};
}

// Проход по заранее заданному маршруту tests/routes/L<номер>.js (быстро, секунды).
// Маршрут: для каждого героя список точек [колонка, ряд пола под ногами] и ожиданий {wait:()=>bool}.
function followInPage({lv,planSrc}){
  const g=__g,B=g.bot,S=g.S,T=32,keys=g.keys;
  S.mode='local';g.pickLevel(lv);
  if(g.LV!==lv){B.loadLevel(lv);B.resetLevel();S.started=true}
  const KS={magma:['KeyA','KeyD','KeyW'],ice:['ArrowLeft','ArrowRight','ArrowUp']};
  const solid=(c,r)=>g.solidCh(g.tileAt(c,r))||S.plats.some(p=>p.x<=c*T+16&&p.x+p.w>c*T+16&&p.y<=r*T+16&&p.y+p.h>r*T+16);
  const bad=(t,c,r)=>{const k=g.KILLS[g.tileAt(c,r)];return k&&(k==='both'||k===t)};
  function walk(t,tx,tyRow){
    const h=S.heroes[t],[L,R,J]=KS[t];
    const cx=h.x+h.w/2,fr=Math.round((h.y+h.h)/T);
    if(h.onGround&&Math.abs(cx-tx)<7&&(tyRow==null||fr===tyRow))return true;
    const dir=Math.sign(tx-cx)||1;if(Math.abs(cx-tx)>=5)keys.add(dir>0?R:L);
    const ac=Math.floor((cx+dir*20)/T),ac2=Math.floor((cx+dir*8)/T);
    let jump=false;
    if(h.onGround){
      if(solid(ac,fr-1)||(tyRow!=null&&tyRow<fr&&solid(ac,fr-2)&&!solid(ac,fr-3)))jump=true;
      const fl=solid(ac,fr)&&!bad(t,ac,fr);if(!fl&&!solid(ac2,fr)&&!(tyRow!=null&&tyRow>fr))jump=true;
      if(bad(t,ac,fr))jump=true;
    }
    if(jump||(!h.onGround&&h.vy<0))keys.add(J);
    return false;
  }
  const feet=t=>Math.round((S.heroes[t].y+S.heroes[t].h)/T),col=t=>Math.floor((S.heroes[t].x+11)/T);
  const P=eval('('+planSrc+')')({S,T,feet,col});
  const st={magma:0,ice:0},L=B.level();
  const info=()=>({gems:S.gems.size,total:L.GEMS.length,levers:L.LEVERS.length,buttons:L.BUTTONS.length});
  const where=()=>['magma','ice'].map(t=>`${t==='magma'?'Уголёк':'Льдинка'} на колонке ${col(t)}, ряд ${feet(t)}, точка ${st[t]+1}`).join('; ');
  for(let f=0;f<20000;f++){
    for(const t of ['magma','ice']){
      const w=P[t][st[t]];for(const k of KS[t])keys.delete(k);
      if(!w)continue;
      if(w.wait){if(w.wait())st[t]++;continue}
      if(walk(t,w[0]*T+16,w[1]))st[t]++;
    }
    B.particles.length=0;g.tick();
    if(S.dead){keys.clear();return{...info(),ok:false,why:'погиб '+(S.dead==='magma'?'Уголёк':'Льдинка')+'; '+where()}}
    if(S.won){keys.clear();return{...info(),ok:true,frames:S.time}}
  }
  keys.clear();return{...info(),ok:false,why:'маршрут застрял: '+where()};
}

// Оценка для живых игроков. Это допущение, а не измерение: заменить коэффициенты, когда будут реальные времена.
function human(botSec,r){
  const puzzles=r.levers+r.buttons;
  return{first:botSec*4+puzzles*15+20,practiced:botSec*1.8+puzzles*3};
}
const mmss=s=>Math.floor(s/60)+':'+String(Math.round(s)%60).padStart(2,'0');

(async()=>{
  const srv=http.createServer((q,res)=>{
    const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));
    if(!p.startsWith(ROOT+path.sep)||!fs.existsSync(p)){res.statusCode=404;return res.end()}
    let body=fs.readFileSync(p);
    if(p.endsWith('index.html')){
      // даём боту доступ к внутренностям только в тестовой копии страницы — сама игра не меняется
      const src=body.toString(),mark='window.__g={';
      if(!src.includes(mark))throw new Error('в index.html не найдено '+mark);
      body=src.replace(mark,mark+'bot:{stepHero,updateButtons,updatePlats,leverInteract,gemCheck,hazardAt,exitCheck,resetLevel,loadLevel,particles,rec:REC,count:LEVELS.length,names:LEVELS.map(l=>l.name),level:()=>({GEMS,EXITS,LEVERS,BUTTONS})},');
    }
    res.setHeader('content-type',p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'text/javascript':'application/octet-stream');
    res.end(body);
  });
  await new Promise(ok=>srv.listen(0,ok));
  const url=`http://localhost:${srv.address().port}/index.html`;
  const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
  const probe=await browser.newPage();await probe.goto(url);await probe.waitForFunction('window.__g&&window.__g.bot',null,{timeout:15000});
  const names=await probe.evaluate('__g.bot.names');await probe.close();
  const out=[];let bad=0;
  for(let lv=0;lv<names.length;lv++){
    if(only.length&&!only.includes(lv+1))continue;
    let r;
    const routeFile=path.join(__dirname,'routes',`L${lv+1}.js`),useRoute=!REACH&&!args.includes('--search')&&fs.existsSync(routeFile);
    if(useRoute){
      const page=await browser.newPage();await page.goto(url);await page.waitForFunction('window.__g&&window.__g.bot');
      try{r=await page.evaluate(followInPage,{lv,planSrc:require(routeFile).toString()})}
      catch(e){r={ok:false,why:e.message.split('\n')[0]}}
      await page.close();
    }else{
    // сначала крупный шаг ввода (быстрее), если не вышло — мелкий (точнее)
      for(const [K,cap] of [[6,12000],[4,40000]]){
        const page=await browser.newPage();page.on('crash',()=>{});await page.goto(url);await page.waitForFunction('window.__g&&window.__g.bot');
        if(args.includes('--verbose'))page.on('console',m=>m.text().startsWith('BOT')&&console.log(m.text()));
        try{r=await page.evaluate(solveInPage,{lv,needGems:GEMS,maxMoves:MAX,K,cap,reachOnly:REACH})}
        catch(e){r={ok:false,error:e.message.split('\n')[0]}}
        await page.close().catch(()=>{});
        if(r.ok)break;
      }
    }
    const tag=`Уровень ${lv+1} «${names[lv]}»`;
    if(r.reach){console.log(`${tag}: все ${r.total} самоцветов и обе двери достижимы (поиск ${(r.ms/1000).toFixed(0)} с)`)}
    else if(r.ok){
      const sec=r.frames/60,h=human(sec,r);r.botSec=+sec.toFixed(1);r.humanFirstSec=Math.round(h.first);r.humanPracticedSec=Math.round(h.practiced);
      console.log(`${tag}: ПРОЙДЕН, самоцветы ${r.gems}/${r.total}, бот ${mmss(sec)}, человек впервые ~${mmss(h.first)}, знающий ~${mmss(h.practiced)} (${useRoute?'по маршруту':`поиск ${(r.ms/1000).toFixed(0)} с`})`);
    }else{
      bad++;
      console.log(`${tag}: НЕ ПРОЙДЕН ботом — `+(r.why?r.why+` (самоцветы ${r.gems}/${r.total})`:r.error?r.error:r.replayFailed?'найденный ввод не прошёл в настоящем tick()':
        `${r.exhausted?'перебраны все найденные ходы':'кончился лимит ходов ('+r.moves+')'}; ни разу не взяты: ${r.missed.join(', ')||'—'}; самоцветов максимум ${r.gems}/${r.total}; до своей двери доходили: Уголёк ${r.reachedExit[0]?'да':'нет'}, Льдинка ${r.reachedExit[1]?'да':'нет'}`));
    }
    out.push({level:lv+1,name:names[lv],...r});
  }
  const sum=k=>out.filter(r=>r.ok&&!r.reach).reduce((a,r)=>a+r[k],0);
  if(out.length>1&&!REACH)console.log(`Итого по пройденным: бот ${mmss(sum('botSec'))}, впервые ~${mmss(sum('humanFirstSec'))}, знающие ~${mmss(sum('humanPracticedSec'))}`);
  if(JSON_OUT)fs.writeFileSync(JSON_OUT,JSON.stringify(out));
  await browser.close();srv.close();
  process.exit(bad?1:0);
})();
