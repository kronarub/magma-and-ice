// «Честный» бот для показа прохождения: знает только то, что видит игрок, и помнит это.
// Видит освещённые клетки (ледяные ступени в темноте знает Льдинка и подсказывает Угольку), самоцветы и двери
// (они мерцают). Готовых точек у него нет: куда идти, он решает сам, пробуя ходы «в уме» на настоящей физике,
// но только по клеткам, которые уже видел. Память не стирается при «Начать заново».
(()=>{
const COLS=30,ROWS=16,T=32,K=6,CAP=12000;
const MEM={}; // по номеру уровня
const I=(l,r,j)=>({l,r,j}),N=I(false,false,false),
  MOVES=[N,I(true,false,false),I(false,true,false),I(true,false,true),I(false,true,true),I(false,false,true)];
const NAMES=['magma','ice'],B=['x','y','vx','vy','onGround','slope','drive','fdx','fdy'],F=['x','y','vx','vy','onGround','alive','face','coyote','jumpBuf','prevJ','sq','atExit','walk','slope'];

function create(A){ // A — доступ к игре
  const S=A.S,lv=A.lv(),mem=MEM[lv]||(MEM[lv]={been:{magma:new Set(),ice:new Set()},seen:new Uint8Array(COLS*ROWS),told:new Uint8Array(COLS*ROWS),tried:new Set(),wedged:new Set(),runs:0});
  mem.runs++;
  const dark=A.dark(),H=()=>NAMES.map(t=>S.heroes[t]);
  let plan=[],task=null,real=null,frame=0,say=null,quiet=0,goalText='',done=false,waited=0,waited2=0,until=0,best=0,acted=0,again=0;
  const talk=(who,text)=>{say={who,text,until:frame+150};A.log('Бот, '+(who==='magma'?'Уголёк':'Льдинка')+': '+text)};
  if(mem.runs>1)talk('magma','Это мы уже видели, помню');
  else if(dark)talk('magma','Темно. Я свечу, ты смотри под ноги');

  // ---------- зрение и память
  function lamps(){
    const out=H().filter(h=>h.alive).map(h=>[h.x+h.w/2,h.y+h.h/2,h.type==='magma'?T*4.6:T*1.5]);
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(A.tileAt(c,r)==='L')out.push([c*T+16,r*T+8,T*2.4]);
    return out;
  }
  const inLamp=(c,r,ls)=>ls.some(([x,y,R])=>Math.hypot(c*T+16-x,r*T+16-y)<R*.92);
  function look(){
    const ls=dark?lamps():null,m=S.heroes.magma;
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
      const i=r*COLS+c,ch=A.tileAt(c,r);
      if(!dark){mem.seen[i]=1;continue}
      if(ch==='i'){ // ступени видит только Льдинка: говорит о них, когда Уголёк подходит
        if(!mem.told[i]&&Math.hypot(c*T+16-m.x,r*T+16-m.y)<T*7){mem.told[i]=1;
          if(frame>quiet){talk('ice',(r*T<m.y?'Выше':'Внизу')+(c*T>m.x?' справа':' слева')+' ступень!');quiet=frame+360}}
      }else if(!mem.seen[i]&&inLamp(c,r,ls))mem.seen[i]=1;
    }
  }
  const known=(c,r)=>{if(c<0||r<0||c>=COLS||r>=ROWS)return true;const i=r*COLS+c;return A.tileAt(c,r)==='i'?!!mem.told[i]:!!mem.seen[i]};

  // ---------- мысленная проба ходов
  const save=()=>({h:H().map(h=>[...F.map(k=>h[k]),S.plats.indexOf(h.standOn),S.boxes.indexOf(h.standOn)]),
    l:{...S.levers},g:[...S.gems],p:S.plats.map(p=>[p.y,p.fdy,p.moving]),b:S.boxes.map(b=>[...B.map(k=>b[k]),S.plats.indexOf(b.standOn)])});
  function load(s){
    H().forEach((h,i)=>{const o=s.h[i];F.forEach((k,j)=>h[k]=o[j]);h.standOn=o[F.length]>=0?S.plats[o[F.length]]:o[F.length+1]>=0?S.boxes[o[F.length+1]]:null});
    Object.assign(S.levers,s.l);S.gems=new Set(s.g);S.plats.forEach((p,i)=>{[p.y,p.fdy,p.moving]=s.p[i]});
    S.boxes.forEach((b,i)=>{const o=s.b[i];B.forEach((k,j)=>b[k]=o[j]);b.standOn=S.plats[o[B.length]]||null});
  }
  function simFrame(who,inp){
    A.updateButtons();A.updatePlats();A.updateBoxes();
    for(let i=0;i<2;i++){
      const h=S.heroes[NAMES[i]];
      if(i!==who&&h.onGround&&!h.vx&&!h.standOn)continue; /* стоящий напарник не меняется */
     A.stepHero(h,i===who?inp:N);A.leverInteract(h);A.gemCheck(h);
      if(A.hazardAt(h))return false;
      h.atExit=A.exitCheck(h);
    }
    return true;
  }
  const visible=h=>{ // в невиданное не суёмся
    for(let r=Math.floor(h.y/T);r<=Math.floor((h.y+h.h+1)/T);r++)for(let c=Math.floor(h.x/T);c<=Math.floor((h.x+h.w-1)/T);c++)if(!known(c,r))return false;
    return true;
  };
  const resting=h=>h.onGround&&Math.abs(h.vx)<.3;
  function reveals(h){ // сколько нового покажет этот герой, если встанет здесь; рядом с несобранным самоцветом ценнее
    const R=(h.type==='magma'?4.6:1.5)*T*.92,x=h.x+h.w/2,y=h.y+h.h/2;let n=0;
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(!mem.seen[r*COLS+c]&&A.tileAt(c,r)!=='i'&&Math.hypot(c*T+16-x,r*T+16-y)<R)n+=gemsLeft().some(g=>Math.hypot(c*T-g.x,r*T-g.y)<T*5)?3:1;
    return n;
  }
  // один герой перебирает ходы; visit(h) вызывается для каждого нового положения
  function*search(who,start,visit,cap=CAP){ // генератор: думаем порциями, чтобы игра не замирала
    const seen=new Set();let front=[{s:start,prev:null,d:0}],n=0;
    while(front.length&&n<cap){
      const next=[];
      for(const node of front){
        for(const m of MOVES){
          load(node.s);let ok=true;
          const h=S.heroes[NAMES[who]];
          for(let f=0;f<K&&ok;f++)ok=simFrame(who,m)&&visible(h);
          A.particles.length=0;
          if(!ok)continue;
          let key=(h.x>>3)+','+(h.y>>3)+','+Math.round(h.vx/2)+','+Math.round(h.vy/4)+(h.onGround?'g':'')+(h.prevJ?'j':'')+(resting(h)?'s':'');
          for(const b of S.boxes)key+=';'+(b.x>>3)+','+(b.y>>3);
          key+=S.gems.size;
          if(seen.has(key))continue;seen.add(key);n++;
          const child={s:save(),prev:node,m,d:node.d+1};next.push(child);
          if(visit(h,child)===true)return child;
        }
        if(performance.now()>until){load(real);yield;} // мир возвращаем как был и отдаём кадр
      }
      front=next;
    }
    return null;
  }
  const pathOf=node=>{const p=[];for(;node.prev;node=node.prev)p.push(node.m);return p.reverse()};
  // что полезного можно сделать этим героем из положения start
  const cellKey=h=>Math.floor((h.x+h.w/2)/T)+','+Math.round((h.y+h.h)/T);
  function*options(who,start,cap){
    const type=NAMES[who],got={reach:new Set()},had=new Set(start.g);
    const aims=()=>{const g=A.gems().filter(g=>g.type===type&&!start.g.includes(g.id)).map(g=>[g.x+8,g.y+8]);
      if(!g.length){const e=A.exits()[type];g.push([e.x+e.w/2,e.y+e.h/2])}return g};
    const to=aims(),dist=(x,y)=>Math.min(...to.map(([a,b])=>Math.abs(x-a)+2*Math.abs(y-b)));
    const from=dist(start.h[who][0]+11,start.h[who][1]+14);
    yield*search(who,start,(h,node)=>{
      if(resting(h)){
        {const d=dist(h.x+11,h.y+14);if(d<from-T*1.5&&!mem.been[type].has(cellKey(h))&&(!got.toward||d<got.toward.d))got.toward={node,d,gain:from-d}}
        const at=cellKey(h);got.reach.add(at);
        if(!mem.been[type].has(at)){const score=(ROWS*T-h.y)-node.d*2;if(!got.fresh||score>got.fresh.score)got.fresh={node,score}} // где ещё не стоял, повыше
        if(!got.gem&&[...S.gems].some(id=>!had.has(id)))got.gem=node;
        if(h.atExit&&!got.exit)got.exit=node;
        if(dark){const n=reveals(h);if(n>2){const score=n/(node.d+12);if(!got.look||score>got.look.score)got.look={node,score}}}
        const p=S.heroes[NAMES[1-who]],d=Math.abs(h.x-p.x)+2*Math.abs(h.y-p.y); // подойти к напарнику
        if(d<(got.near?got.near.d:Math.abs(start.h[who][0]-p.x)+2*Math.abs(start.h[who][1]-p.y)-T*2))got.near={node,d};
      }
      return !!got.gem;
    },cap);
    return got;
  }
  const gemsLeft=()=>A.gems().filter(g=>!S.gems.has(g.id));
  // не получается: пробуем подвинуть блок и смотрим, что это откроет
  const top=set=>Math.min(99,...[...set].map(c=>+c.split(',')[1])); // самый высокий ряд, куда можно встать
  function*tryBox(who,start,base){
    if(!start.b.length)return null;
    const spots=new Map();
    yield*search(who,start,(h,node)=>{
      if(!resting(h))return;
      const x=Math.round(S.boxes[0].x/16);
      if(Math.abs(S.boxes[0].x-start.b[0][0])>12&&!spots.has(x)&&![x-1,x,x+1].some(v=>mem.wedged.has(v)))spots.set(x,node);
    });
    // сначала туда, где рядом увиденная ступень или несобранный самоцвет
    const want=[...gemsLeft().map(g=>g.x),...Array.from(mem.told,(v,i)=>v?(i%COLS)*T:null).filter(v=>v!=null)];
    const near=x=>Math.min(9999,...want.map(w=>Math.abs(w-x*16-40)));
    const order=[...spots].sort((a,b)=>near(a[0])-near(b[0]));
    for(const[x,node]of order){
      const key=who+':'+x+':'+S.gems.size+':'+base.size;
      if(mem.tried.has(key))continue;
      for(const other of [who,1-who]){
        const o=yield*options(other,node.s,6000);
        if(o.gem||top(o.reach)<top(base))return{who,path:pathOf(node),text:'Подвину блок, так выше залезу'};
      }
      mem.tried.add(key);
    }
    return null;
  }
  function*think(){
    const start=save(),left=gemsLeft();
    const own=who=>left.some(g=>g.type===NAMES[who]);
    const opt=[yield*options(0,start),yield*options(1,start)];
    let res=null;
    if(!left.length){const H1=H();for(const w of [0,1])if(!res&&!H1[w].atExit&&opt[w].exit)res={who:w,path:pathOf(opt[w].exit),text:'Всё собрано, к выходу'}}
    for(const w of [0,1])if(!res&&opt[w].gem)res={who:w,path:pathOf(opt[w].gem),text:'Вижу самоцвет, иду'};
    if(!res){const w=[0,1].filter(w=>opt[w].toward).sort((a,b)=>opt[b].toward.gain-opt[a].toward.gain)[0];
      if(w!=null)res={who:w,path:pathOf(opt[w].toward.node),text:left.length?'Вон блестит, подберусь ближе':'Подхожу к двери'}}
    if(!res){ // разведка: тот, у кого выгода больше
      const w=[0,1].filter(w=>opt[w].look).sort((a,b)=>opt[b].look.score-opt[a].look.score)[0];
      if(w!=null)res={who:w,path:pathOf(opt[w].look.node),text:'Посмотрю, что там'};
    }
    if(!res){const base=new Set([...opt[0].reach,...opt[1].reach]);for(const w of [0,1]){res=yield*tryBox(w,start,base);if(res)break}}
    if(!res){const w=[0,1].filter(w=>opt[w].fresh).sort((a,b)=>opt[b].fresh.score-opt[a].fresh.score)[0];
      if(w!=null)res={who:w,path:pathOf(opt[w].fresh.node),text:'Тут я ещё не был'+(w?'а':'')}}
    if(!res)for(const w of [1,0])if(!res&&opt[w].near)res={who:w,path:pathOf(opt[w].near.node),text:'Иду к тебе'};
    load(start);
    return res;
  }

  return{
    mem,get say(){return say&&frame<say.until?say:null},
    step(){ // ввод на этот кадр
      frame++;
      if(S.gems.size>best){best=S.gems.size;acted=0}
      if(frame%4===1){look();for(const h of H())if(resting(h))mem.been[h.type].add(cellKey(h))}
      const inp={magma:N,ice:N};
      if(again&&!--again){A.restart();return inp}
      if(frame<50||done)return inp;
      if(!plan.length){
        if(waited>0){waited--;return inp}
        if(!task&&!H().every(resting)){return inp}
        if(!task){look();real=save();task=think()}
        until=performance.now()+9;
        const step=task.next();
        if(!step.done){if(++waited2===90)talk('magma','Думаю…');return inp}
        task=null;waited2=0;
        const r=step.value;
        // блок прижат к стене и давно ничего нового: назад его не вытянуть, начинаем заново и запоминаем это
        const bx=S.boxes[0];
        if(bx&&acted>12*60&&[bx.x-4,bx.x+bx.w+4].some(x=>A.solid(Math.floor(x/T),Math.floor((bx.y+bx.h/2)/T)))){
          mem.wedged.add(Math.round(bx.x/16));talk('magma','Блок в углу, не вытащить. Заново');done=true;again=90;return inp}
        if(!r){
          if(!this.stuck){this.stuck=1;talk('magma','Не знаю, как дальше')}
          waited=120;return inp;
        }
        if(r.text!==goalText){goalText=r.text;if(!say||frame>say.until-60)talk(NAMES[r.who],r.text)}
        for(const m of r.path)for(let f=0;f<K;f++)plan.push([NAMES[r.who],m]);
        acted+=r.path.length*K;
        for(let f=0;f<8;f++)plan.push([NAMES[r.who],N]); // встать и оглядеться
      }
      const [who,m]=plan.shift();inp[who]=m;
      return inp;
    },
  };
}
window.Brain={create,forget(){for(const k in MEM)delete MEM[k]}};
})();
