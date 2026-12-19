import asyncio
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html?ctl='
JS="""(o)=>{const el=document.querySelector(o.sel);const mk=(id,x,y,t)=>el.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch'}));
  for(const s of o.steps)setTimeout(()=>mk(o.id,s[0],s[1],s[2]),s[3])}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);errs=[]
    async def page(ctl):
      c=await b.new_context(viewport={'width':812,'height':375},is_mobile=True,has_touch=True);P=await c.new_page();P.on('pageerror',lambda e:errs.append(str(e)))
      await P.goto(U+ctl);await P.click('#bLocal');await P.wait_for_timeout(2900);return c,P
    async def pos(P,t):return await P.evaluate(f"[__g.S.heroes.{t}.x|0,__g.S.heroes.{t}.y|0]")
    # duo2: Уголёк — свайп вправо, затем вверх (прыжок с сохранением направления); Льдинка — одновременно влево
    c,P=await page('duo2');m0=await pos(P,'magma');i0=await pos(P,'ice')
    await P.evaluate(JS,{'sel':'.dz2[data-side=L]','id':21,'steps':[[200,250,'pointerdown',0],[230,250,'pointermove',30],[230,215,'pointermove',350],[230,215,'pointermove',450],[0,0,'pointerup',800]]})
    await P.evaluate(JS,{'sel':'.dz2[data-side=R]','id':22,'steps':[[600,250,'pointerdown',0],[570,250,'pointermove',30],[0,0,'pointerup',700]]})
    ys=[];
    for k in range(10):await P.wait_for_timeout(80);ys.append((await pos(P,'magma'))[1])
    m1=await pos(P,'magma');i1=await pos(P,'ice')
    print(f"duo2: magma dx={m1[0]-m0[0]} min dy={min(ys)-m0[1]} | ice dx={i1[0]-i0[0]} | swap hidden {await P.is_hidden('#bSwap')}")
    await c.close()
    # pad: секторы
    c,P=await page('pad');bb=await P.locator('#tL .dpad').bounding_box();cx,cy,r=bb['x']+bb['width']/2,bb['y']+bb['height']/2,bb['width']/2
    async def probe(ax,ay):
      await P.evaluate(JS,{'sel':'#tL .dpad','id':31,'steps':[[cx+ax*r,cy+ay*r,'pointerdown',0]]});await P.wait_for_timeout(60)
      k=await P.evaluate("['KeyA','KeyD','KeyW'].filter(c=>__g.keys.has(c)).join('+')")
      await P.evaluate(JS,{'sel':'#tL .dpad','id':31,'steps':[[0,0,'pointerup',0]]});await P.wait_for_timeout(120);return k or '-'
    for name,ax,ay in [('право',.7,.1),('право-низ',.6,.5),('право-верх',.6,-.55),('верх',.05,-.7),('лево-верх',-.6,-.55),('низ',0,.7),('центр',.05,.05)]:
      print(f"  pad {name:10} -> {await probe(ax,ay)}")
    # прыжок сохраняет направление: палец с «право» уходит строго вверх
    await P.evaluate(JS,{'sel':'#tL .dpad','id':32,'steps':[[cx+.7*r,cy,'pointerdown',0],[cx+.05*r,cy-.7*r,'pointermove',200]]});await P.wait_for_timeout(260)
    print('  pad право → верх держит:',await P.evaluate("['KeyA','KeyD','KeyW'].filter(c=>__g.keys.has(c)).join('+')"))
    await c.close()
    print('ERR',errs);await b.close()
asyncio.run(main())
