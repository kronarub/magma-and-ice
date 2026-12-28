// «Честный» бот для показа прохождения: знает только то, что видит игрок, и помнит это.
// Видит освещённые клетки (ледяные ступени в темноте знает Льдинка и подсказывает Угольку), самоцветы и двери
// (они мерцают). Готовых точек у него нет: куда идти, он решает сам, пробуя ходы «в уме» на настоящей физике,
// но только по клеткам, которые уже видел. Память не стирается при «Начать заново».
(()=>{
const COLS=30,ROWS=16,T=32;
const MEM={}; // по номеру уровня
const I=(l,r,j)=>({l,r,j}),N=I(false,false,false);
const NAMES=['magma','ice'],F=['x','y','vx','vy','onGround','alive','face','coyote','jumpBuf','prevJ','sq','atExit','walk','slope'];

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
  // Ход — короткий манёвр из покоя (шаг, прыжок, прыжок с разбега) до остановки, на настоящей физике.
  // Из ходов складывается карта «откуда куда можно попасть», только по увиденным клеткам.
  const HF=[...F,'jumpBuf'];
  const box=b=>({...b});
  const save=()=>({h:H().map(h=>[...F.map(k=>h[k]),S.boxes.indexOf(h.standOn)]),g:[...S.gems],b:S.boxes.map(box)});
  function load(s){
    H().forEach((h,i)=>{const o=s.h[i];F.forEach((k,j)=>h[k]=o[j]);h.standOn=S.boxes[o[F.length]]||null});
    S.gems=new Set(s.g);S.boxes.forEach((b,i)=>Object.assign(b,s.b[i]));
  }
  const hidden=(c,r)=>!known(c,r);
  const visible=h=>{ // в невиданное не суёмся
    for(let r=Math.floor(h.y/T);r<=Math.floor((h.y+h.h+1)/T);r++)for(let c=Math.floor(h.x/T);c<=Math.floor((h.x+h.w-1)/T);c++)if(hidden(c,r))return false;
    return true;
  };
  const resting=h=>h.onGround&&Math.abs(h.vx)<.05;
  const cellKey=h=>Math.floor((h.x+h.w/2)/T)+','+Math.round((h.y+h.h)/T);
  // ход: [разбег, удержание прыжка, задержка до поворота, сколько держать сторону, сторона]
  const MACROS=[];
  for(const d of [-1,1]){
    for(const n of [2,5,9])MACROS.push({d,walk:n});
    for(const run of [0,10])for(const air of [12,20,28,60])MACROS.push({d,run,hold:24,wait:0,air});
    for(const wait of [11])MACROS.push({d,run:0,hold:24,wait,air:60});
    MACROS.push({d,run:0,hold:7,wait:0,air:60});
  }
  MACROS.push({d:0,run:0,hold:24,wait:0,air:0});
  function input(m,f){ // что нажато на кадре f этого хода
    if(m.walk)return f<m.walk?I(m.d<0,m.d>0,false):N;
    const t=f-m.run;if(t<0)return I(m.d<0,m.d>0,false);
    const side=t>=m.wait&&t<m.wait+m.air;
    return I(side&&m.d<0,side&&m.d>0,t<m.hold);
  }
  // проиграть ход героем who; вернуть число кадров или 0, если так нельзя (гибель, темнота, задел блок)
  function play(who,m){
    const h=S.heroes[NAMES[who]],bx=S.boxes.map(b=>b.x);
    for(let f=0;f<150;f++){
      A.stepHero(h,input(m,f));A.gemCheck(h);
      if(A.hazardAt(h)||!visible(h)||S.boxes.some((b,i)=>b.x!==bx[i]))return 0;
      if(f>=(m.walk||m.run+2)&&resting(h)&&!h.prevJ)return f+1;
    }
    return 0;
  }
  // все места, куда герой может дойти из положения start (Дейкстра по кадрам)
  function*explore(who,start){
    load(start);
    const type=NAMES[who],h=S.heroes[type],nodes=new Map(),gemAt={},heap=[];
    const push=n=>{let i=heap.push(n)-1;while(i){const p=(i-1)>>1;if(heap[p].t<=n.t)break;heap[i]=heap[p];i=p}heap[i]=n};
    const pop=()=>{const top=heap[0],n=heap.pop();if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1].t<heap[c].t)c++;if(heap[c].t>=n.t)break;heap[i]=heap[c];i=c}heap[i]=n}return top};
    const keyOf=()=>(h.x>>3)+','+Math.round(h.y);
    const snap=()=>[...F.map(k=>h[k]),S.boxes.indexOf(h.standOn)];
    const put=o=>{F.forEach((k,j)=>h[k]=o[j]);h.standOn=S.boxes[o[F.length]]||null};
    push({t:0,s:snap(),prev:null,at:cellKey(h),x:h.x,y:h.y,exit:h.atExit});
    const done=new Set(),out=[];
    while(heap.length){
      const node=pop();put(node.s);const k=keyOf();if(done.has(k))continue;done.add(k);out.push(node);nodes.set(k,node);
      for(const m of MACROS){
        put(node.s);S.gems=new Set(start.g);h.prevJ=false;h.jumpBuf=0;
        const frames=play(who,m);
        if(!frames){S.boxes.forEach((b,i)=>Object.assign(b,start.b[i]));continue}
        const child={t:node.t+frames,s:null,prev:node,m,n:frames,at:cellKey(h),x:h.x,y:h.y,exit:A.exitCheck(h)};
        for(const id of S.gems)if(!start.g.includes(id)&&(!gemAt[id]||child.t<gemAt[id].t))gemAt[id]=child;
        if(!done.has(keyOf())){child.s=snap();push(child)}
      }
      A.particles.length=0;
      if(performance.now()>until){load(real);yield;load(start)}
    }
    load(start);
    return{nodes:out,gemAt};
  }
  const framesOf=node=>{const p=[];for(;node.prev;node=node.prev)p.push(node);const out=[];
    for(const n of p.reverse()){out.push(N);for(let f=0;f<n.n;f++)out.push(input(n.m,f))}return out};
  const gemsLeft=()=>A.gems().filter(g=>!S.gems.has(g.id));
  const seenGems=()=>gemsLeft(); // самоцветы мерцают в темноте, их видно всегда
  function reveals(type,node){
    const R=(type==='magma'?4.6:1.5)*T*.9,x=node.x+11,y=node.y+14;let n=0;
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(!mem.seen[r*COLS+c]&&A.tileAt(c,r)!=='i'&&Math.hypot(c*T+16-x,r*T+16-y)<R)n++;
    return n;
  }
  const topOf=ex=>Math.min(...ex.nodes.map(n=>n.y));

  // толкнуть блок: подойти сбоку и идти в него; варианты — где остановиться
  function*pushes(who,start,ex){
    const out=[];
    for(const b0 of start.b){
      const bi=start.b.indexOf(b0);
      if(hidden(Math.floor((b0.x+15)/T),Math.floor((b0.y+15)/T)))continue; // блока ещё не видели
      for(const d of [-1,1]){
        // место сбоку от блока на том же полу
        const at=ex.nodes.filter(n=>Math.abs(n.y+28-(b0.y+b0.h))<6&&(d>0?n.x+22<=b0.x+1:n.x>=b0.x+b0.w-1))
          .sort((p,q)=>Math.abs(p.x-b0.x)-Math.abs(q.x-b0.x))[0];
        if(!at||Math.abs(at.x-b0.x)>T*3)continue;
        load(start);const h=S.heroes[NAMES[who]];if(at.s){F.forEach((k,j)=>h[k]=at.s[j]);h.standOn=null}
        const lead=framesOf(at);const b=S.boxes[bi];let last=b.x,still=0,list=[];
        for(let f=0;f<320&&still<20;f++){
          const inp=I(d<0,d>0,false);
          A.updateBoxes();A.stepHero(h,inp);A.gemCheck(h);
          if(A.hazardAt(h)||!visible(h)||Math.abs(b.y-b0.y)>2)break;
          still=b.x===last?still+1:0;last=b.x;
          if(f%10===9&&Math.abs(b.x-b0.x)>12)list.push({frames:f+1,x:b.x});
        }
        for(const v of list){
          if(mem.wedged.has(Math.round(v.x/16)))continue;
          // повторяем толчок до этой точки и запоминаем, что получилось
          load(start);if(at.s){F.forEach((k,j)=>h[k]=at.s[j]);h.standOn=null}
          for(let f=0;f<v.frames;f++){A.updateBoxes();A.stepHero(h,I(d<0,d>0,false));A.gemCheck(h)}
          for(let f=0;f<30&&!(resting(h)&&S.boxes[bi].drive<=0);f++){A.updateBoxes();A.stepHero(h,N)}
          const inputs=[...lead,N];for(let f=0;f<v.frames;f++)inputs.push(I(d<0,d>0,false));
          out.push({who,state:save(),inputs,x:S.boxes[bi].x});
        }
        load(start);
      }
    }
    return out;
  }

  function*think(){
    const start=save(),left=seenGems();
    const ex=[yield*explore(0,start),yield*explore(1,start)];
    load(start);
    const go=(w,node,text)=>({who:w,inputs:framesOf(node),text});
    // 1. самоцвет, до которого есть путь
    let best=null;
    for(const w of [0,1])for(const g of left)if(g.type===NAMES[w]){const n=ex[w].gemAt[g.id];if(n&&(!best||n.t<best.n.t))best={w,n}}
    if(best)return go(best.w,best.n,'Вижу самоцвет, иду');
    // 2. всё собрано: к дверям
    const exitNode=w=>ex[w].nodes.find(n=>n.exit);
    const H2=H();
    if(!left.length)for(const w of [0,1])if(!H2[w].atExit&&exitNode(w))return go(w,exitNode(w),'Всё собрано, к выходу');
    // 3. посветить туда, где ещё не видно
    if(dark){
      let look=null;
      for(const w of [0,1])for(const n of ex[w].nodes){const v=reveals(NAMES[w],n);if(v>3){const score=v/(n.t+60);if(!look||score>look.score)look={w,n,score}}}
      if(look)return go(look.w,look.n,'Посмотрю, что там');
    }
    // 4. подвинуть блок так, чтобы открылось новое
    const base={top:Math.min(topOf(ex[0]),topOf(ex[1])),gems:new Set([...Object.keys(ex[0].gemAt),...Object.keys(ex[1].gemAt)]),
      exit:[!!exitNode(0),!!exitNode(1)]};
    const want=[...left.map(g=>[g.x,g.y])];
    for(let i=0;i<mem.told.length;i++)if(mem.told[i])want.push([(i%COLS)*T,Math.floor(i/COLS)*T]);
    let cands=[];
    for(const w of [0,1])cands.push(...yield*pushes(w,start,ex[w]));
    const near=x=>Math.min(9999,...want.filter(p=>p[1]<start.b[0].y+8).map(p=>Math.abs(p[0]+16-x-15)+Math.abs(p[1]-start.b[0].y)*.5));
    cands.sort((a,b)=>near(a.x)-near(b.x));
    const tried=new Set();
    for(const c of cands){
      const slot=Math.round(c.x/24);if(tried.has(slot))continue;tried.add(slot);if(tried.size>8)break;
      for(const w of [c.who,1-c.who]){
        const e=yield*explore(w,c.state);
        const gem=Object.keys(e.gemAt).some(id=>!base.gems.has(id)&&left.some(g=>g.id===id&&g.type===NAMES[w]));
        const exit=!left.length&&!base.exit[w]&&e.nodes.some(n=>n.exit);
        if(gem||exit||topOf(e)<base.top-8){load(start);return{who:c.who,inputs:c.inputs,text:'Подвину блок, так залезу выше'}}
      }
    }
    load(start);
    // 5. ещё не был там / 6. подойти ближе к цели / 7. к выходу
    let fresh=null;
    for(const w of [0,1])for(const n of ex[w].nodes)if(!mem.been[NAMES[w]].has(n.at)){const score=(ROWS*T-n.y)-n.t*.3;if(!fresh||score>fresh.score)fresh={w,n,score}}
    if(fresh)return go(fresh.w,fresh.n,'Тут ещё не были');
    for(const w of [0,1])if(!H2[w].atExit&&exitNode(w))return go(w,exitNode(w),'Не достать… идём к выходу');
    return null;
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
        if(!task&&!H().every(h=>h.onGround&&Math.abs(h.vx)<.05)){return inp}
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
        for(const m of r.inputs)plan.push([NAMES[r.who],m]);
        acted+=r.inputs.length;
        for(let f=0;f<8;f++)plan.push([NAMES[r.who],N]); // встать и оглядеться
      }
      const [who,m]=plan.shift();inp[who]=m;
      return inp;
    },
  };
}
window.Brain={create,forget(){for(const k in MEM)delete MEM[k]}};
})();
