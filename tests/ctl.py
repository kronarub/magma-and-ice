import asyncio
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html?ctl='
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);errs=[]
    for ctl in ['side','row','over','pad','drag','duo']:
      for vp,tag in [({'width':812,'height':375},'L'),({'width':390,'height':844},'P')]:
        c=await b.new_context(viewport=vp,is_mobile=True,has_touch=True,device_scale_factor=1);P=await c.new_page();P.on('pageerror',lambda e:errs.append(str(e)))
        await P.goto(U+ctl);await P.click('#bLocal');await P.wait_for_timeout(2800)
        await P.screenshot(path=f'ctl_{ctl}_{tag}.png')
        if tag=='P':await c.close();continue
        ev=P.evaluate; x0=await ev('__g.S.heroes.magma.x'); y0=await ev('__g.S.heroes.magma.y')
        async def hold(x,y,ms=400,mx=None):
          await P.mouse.move(x,y);await P.mouse.down()
          if mx is not None:await P.mouse.move(x+mx,y,steps=4)
          await P.wait_for_timeout(ms);await P.mouse.up()
        res=''
        if ctl in('side','row','over'):
          bb=await P.locator('#tL > button[data-k=r]').bounding_box();await hold(bb['x']+bb['width']/2,bb['y']+bb['height']/2)
          res=f"right dx={await ev('__g.S.heroes.magma.x')-x0:.0f}"
          await P.click('#bSwap');ix=await ev('__g.S.heroes.ice.x');await hold(bb['x']+bb['width']/2,bb['y']+bb['height']/2)
          res+=f" | after swap ice dx={await ev('__g.S.heroes.ice.x')-ix:.0f}"
        elif ctl=='pad':
          bb=await P.locator('#tL .dpad').bounding_box()
          await P.mouse.move(bb['x']+bb['width']*.85,bb['y']+bb['height']*.5);await P.mouse.down();await P.wait_for_timeout(250)
          await P.mouse.move(bb['x']+bb['width']*.85,bb['y']+bb['height']*.15);await P.wait_for_timeout(120)
          ymin=await ev('__g.S.heroes.magma.y');await P.wait_for_timeout(150);ymin=min(ymin,await ev('__g.S.heroes.magma.y'));await P.mouse.up()
          res=f"run+jump dx={await ev('__g.S.heroes.magma.x')-x0:.0f} dy={ymin-y0:.0f}"
        elif ctl=='drag':
          await hold(150,250,400,40);res=f"drag dx={await ev('__g.S.heroes.magma.x')-x0:.0f}"
          await P.mouse.click(650,250);await P.wait_for_timeout(120);res+=f" | tap right dy={await ev('__g.S.heroes.magma.y')-y0:.0f}"
        elif ctl=='duo':
          L=await P.locator('#tL .dpad').bounding_box();R=await P.locator('#tR .dpad').bounding_box();ix=await ev('__g.S.heroes.ice.x')
          await ev(f"""(()=>{{const mk=(el,id,x,y,t)=>el.dispatchEvent(new PointerEvent(t,{{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch',isPrimary:id===11}}));
            const a=document.querySelector('#tL .dpad'),b=document.querySelector('#tR .dpad');
            mk(a,11,{L['x']+L['width']*.85},{L['y']+L['height']/2},'pointerdown');mk(b,12,{R['x']+R['width']*.15},{R['y']+R['height']/2},'pointerdown');
            setTimeout(()=>{{mk(a,11,0,0,'pointerup');mk(b,12,0,0,'pointerup')}},400)}})()""")
          await P.wait_for_timeout(600)
          res=f"magma dx={await ev('__g.S.heroes.magma.x')-x0:.0f} ice dx={await ev('__g.S.heroes.ice.x')-ix:.0f} swapBtn hidden={await P.is_hidden('#bSwap')}"
        fb=await P.locator('#frame').bounding_box()
        print(f"{ctl:5} frame {fb['width']:.0f}x{fb['height']:.0f} | {res}")
        await c.close()
    print('ERR',errs);await b.close()
asyncio.run(main())
