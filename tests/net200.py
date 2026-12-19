import asyncio,sys,json
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
Q=sys.argv[1]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    ctx=await b.new_context(); errs=[]
    H=await ctx.new_page(); G=await ctx.new_page()
    for P in (H,G): P.on('pageerror',lambda e:errs.append(str(e)))
    await H.goto(URL+'?net=bc&'+Q); await H.click('#bHost'); await H.wait_for_timeout(300); code=await H.inner_text('#lCode')
    await G.goto(URL+'?net=bc&'+Q+'#room-'+code); await G.wait_for_timeout(2500)
    # 1) movement: guest runs back and forth on ground
    await G.bring_to_front()
    t0=await H.evaluate("performance.now()")
    for i in range(6):
      await G.keyboard.down('ArrowRight'); await G.wait_for_timeout(450); await G.keyboard.up('ArrowRight')
      await G.keyboard.down('ArrowLeft'); await G.wait_for_timeout(450); await G.keyboard.up('ArrowLeft')
    fr=await H.evaluate("__g.REC.f.map(f=>[f[0],f[5],f[20]])")  # t, ice rendered x, extrapolating
    fr=[f for f in fr if f[1] is not None][-150:]
    jerks=sum(1 for a,c in zip(fr,fr[1:]) if abs(c[1]-a[1])>14)
    ex=sum(f[2] or 0 for f in fr)/max(1,len(fr))*100
    # 2) lift: guest on lift, host on button then off
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:3*32,y:10*32-28,vx:0,vy:0})"); await G.wait_for_timeout(600)
    c0=await G.evaluate("__g.NS.corrN")
    await H.evaluate("Object.assign(__g.S.heroes.magma,{x:8*32+5,y:10*32-28,vx:0,vy:0})"); await H.wait_for_timeout(3000)
    await H.evaluate("Object.assign(__g.S.heroes.magma,{x:12*32,y:10*32-28,vx:0,vy:0})"); await H.wait_for_timeout(3000)
    corr=await G.evaluate("__g.NS.corrN")-c0
    liftg=await G.evaluate("__g.REC.f.slice(-120).map(f=>f[14][1])")
    wob=sum(1 for a,c,d in zip(liftg,liftg[1:],liftg[2:]) if (c-a)*(d-c)<0)  # direction reversals = wobble
    # 3) lever: guest toggles l1, watch flicker
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:23*32,y:10*32-28,vx:0,vy:0})"); await G.wait_for_timeout(500)
    await G.evaluate("window.__lv=[];window.__lvI=setInterval(()=>__lv.push(__g.S.levers.l1),16)")
    await G.keyboard.down('ArrowLeft'); await G.wait_for_timeout(500); await G.keyboard.up('ArrowLeft'); await G.wait_for_timeout(1500)
    lv=await G.evaluate("clearInterval(__lvI),__lv")
    flips=sum(1 for a,c in zip(lv,lv[1:]) if a!=c)
    hostLever=await H.evaluate("__g.S.levers.l1")
    panel=[l for l in (await H.inner_text('#dbgT')).split('\n') if 'Напарник' in l or 'Каналы' in l]
    print(json.dumps({'q':Q,'remoteJerks':jerks,'extrapPct':round(ex,1),'liftCorrections':corr,'liftWobble':wob,'leverFlips(guest)':flips,'hostLever':hostLever,'errs':errs[:2]},ensure_ascii=False)); print(' ', panel)
    await b.close()
asyncio.run(main())
