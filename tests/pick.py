import asyncio
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(); errs=[]
    H=await ctx.new_page(); G=await ctx.new_page()
    for P,n in ((H,'H'),(G,'G')): P.on('pageerror',lambda e,n=n:errs.append(n+' '+str(e)))
    await H.goto(URL+'?net=bc&lag=80'); await H.click('#bOnline'); await H.click('.ph.i'); print('btn:',await H.inner_text('#bHost')); await H.click('#bHost'); await H.wait_for_timeout(300)
    print('lobby title:',await H.inner_text('#lTitle')); code=await H.inner_text('#lCode')
    await G.goto(URL+'?net=bc&lag=80#room-'+code); await G.wait_for_timeout(1500)
    print('host me',await H.evaluate("__g.S.me"),'guest me',await G.evaluate("__g.S.me"))
    await G.bring_to_front(); x0=await G.evaluate("__g.S.heroes.magma.x"); await G.keyboard.down('KeyD'); await G.wait_for_timeout(300); await G.keyboard.up('KeyD'); await G.wait_for_timeout(400)
    print('guest magma moved',round(await G.evaluate("__g.S.heroes.magma.x")-x0),'host sees',await H.evaluate("__g.remote.last&&Math.round(__g.remote.last.x)"))
    # guest (magma) dies in water -> host restarts
    await G.evaluate("Object.assign(__g.S.heroes.magma,{x:12*32+5,y:15*32-40,vx:0,vy:0})"); await G.wait_for_timeout(300)
    print('dead host',await H.evaluate("__g.S.dead"),'guest',await G.evaluate("__g.S.dead")); await G.wait_for_timeout(1800)
    print('ep',await H.evaluate("__g.S.ep"),await G.evaluate("__g.S.ep"))
    # win
    await H.evaluate("Object.assign(__g.S.heroes.ice,{x:26*32+5,y:5*32-28,vx:0,vy:0})"); await G.evaluate("Object.assign(__g.S.heroes.magma,{x:23*32+5,y:5*32-28,vx:0,vy:0})")
    await H.wait_for_timeout(800); print('won',await H.evaluate("__g.S.won"),await G.evaluate("__g.S.won"))
    print('ERR',errs); await b.close()
asyncio.run(main())
