import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);errs=[]
    for vp,n in [({'width':812,'height':375},'iphone'),({'width':915,'height':412},'android'),({'width':390,'height':844},'portrait')]:
      c=await b.new_context(viewport=vp,is_mobile=True,has_touch=True,device_scale_factor=2);P=await c.new_page();P.on('pageerror',lambda e:errs.append(str(e)))
      await P.goto('http://localhost:8765/index.html?ctl=face');await P.click('#bLocal');await P.wait_for_timeout(2900);await P.screenshot(path=f'face_{n}.png')
      fb=await P.locator('#frame').bounding_box()
      boxes=[await P.locator(s).bounding_box() for s in ['#tL .face button[data-k=l]','#tL .face button[data-k=r]','#tL .face button[data-k=j]','#tR .face button[data-k=l]','#tR .face button[data-k=r]','#tR .face button[data-k=j]']]
      over=any(not(bb['x']+bb['width']<=fb['x'] or bb['x']>=fb['x']+fb['width'] or bb['y']>=fb['y']+fb['height'] or bb['y']+bb['height']<=fb['y']) for bb in boxes)
      inview=all(bb['x']>=0 and bb['x']+bb['width']<=vp['width'] and bb['y']+bb['height']<=vp['height'] for bb in boxes)
      ev=P.evaluate;m0=await ev('__g.S.heroes.magma.x');i0=await ev('__g.S.heroes.ice.x')
      L=boxes[1];R=boxes[3];J=boxes[5]
      await ev(f"""(()=>{{const q=s=>document.querySelector(s),mk=(el,id,x,y,t)=>el.dispatchEvent(new PointerEvent(t,{{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch'}}));
        const a=q('#tL .face button[data-k=r]'),b=q('#tR .face button[data-k=l]'),j=q('#tR .face button[data-k=j]');
        mk(a,41,{L['x']+20},{L['y']+20},'pointerdown');mk(b,42,{R['x']+20},{R['y']+20},'pointerdown');setTimeout(()=>mk(j,43,{J['x']+20},{J['y']+20},'pointerdown'),150);
        setTimeout(()=>{{mk(a,41,0,0,'pointerup');mk(b,42,0,0,'pointerup');mk(j,43,0,0,'pointerup')}},450)}})()""")
      ys=[]
      for k in range(6):await P.wait_for_timeout(70);ys.append(await ev('__g.S.heroes.ice.y'))
      await P.wait_for_timeout(300)
      print(f"{n}: frame {fb['width']:.0f}x{fb['height']:.0f} buttons over field={over} in view={inview} | magma dx={await ev('__g.S.heroes.magma.x')-m0:.0f} ice dx={await ev('__g.S.heroes.ice.x')-i0:.0f} ice jump={min(ys)-ys[0]:.0f} swap hidden={await P.is_hidden('#bSwap')}")
      await c.close()
    print('ERR',errs);await b.close()
asyncio.run(main())
