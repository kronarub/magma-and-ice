import asyncio,json
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':1100,'height':900}); errs=[]
    H=await ctx.new_page(); G=await ctx.new_page()
    for P,n in ((H,'H'),(G,'G')): P.on('pageerror',lambda e,n=n:errs.append(n+' '+str(e)))
    await H.goto(URL+'?net=bc&lag=90'); await H.click('#bOnline'); await H.click('#bHost'); await H.wait_for_timeout(300)
    code=await H.inner_text('#lCode')
    await G.goto(URL+'?net=bc&lag=90#room-'+code); await G.wait_for_timeout(1500)
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:3*32,y:10*32-28,vx:0,vy:0})"); await G.wait_for_timeout(500)
    await H.evaluate("Object.assign(__g.S.heroes.magma,{x:8*32+5,y:10*32-28,vx:0,vy:0})"); await H.wait_for_timeout(2500)
    await H.evaluate("Object.assign(__g.S.heroes.magma,{x:12*32,y:10*32-28,vx:0,vy:0})")
    await H.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))")
    await G.wait_for_timeout(2500)
    await H.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))")
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:17*32+5,y:10*32-40,vx:0,vy:0})"); await G.wait_for_timeout(2500)
    txt=await G.evaluate("__g.pack(__g.recExport())")
    rec=await G.evaluate("__g.recExport()")
    print('len',len(txt),'frames',len(rec['frames']),'stats',len(rec['stats']),'fields',len(rec['statFields']))
    for s in rec['stats'][-6:]: print(dict(zip(rec['statFields'],s)))
    R=await ctx.new_page(); R.on('pageerror',lambda e:errs.append('R '+str(e))); await R.goto(URL); await R.wait_for_timeout(200)
    await R.click('#bDebugMenu'); await R.click('#tbRec'); await R.fill('#rpIn',txt); await R.click('#bRpOpen'); await R.wait_for_timeout(300)
    await R.click('#rpPlay')
    mx=await R.evaluate("+document.getElementById('rpSlider').max")
    await R.evaluate(f"(()=>{{const s=document.getElementById('rpSlider');s.value={mx}*0.35;s.dispatchEvent(new Event('input'))}})()")
    await R.wait_for_timeout(300); print(await R.inner_text('#rpInfo'))
    await R.evaluate("window.scrollTo(0,600)"); await R.screenshot(path='rpstats.png')
    print('ERR',errs); await b.close()
asyncio.run(main())
