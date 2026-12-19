import asyncio
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    c=await b.new_context(viewport={'width':1100,'height':800})
    H=await c.new_page();G=await c.new_page()
    await H.goto(U+'?net=bc&lag=80');await H.click('#bOnline');await H.click('#bHost');await H.wait_for_timeout(300);code=await H.inner_text('#lCode')
    await G.goto(U+'?net=bc&lag=80#room-'+code);await G.wait_for_timeout(1500)
    fails=0
    for i in range(20):
      await H.keyboard.press('KeyR');await H.wait_for_timeout(900)
      await H.evaluate("Object.assign(__g.S.heroes.magma,{x:23*32+5,y:5*32-28,vx:0,vy:0})")
      await G.evaluate("Object.assign(__g.S.heroes.ice,{x:26*32+5,y:5*32-28,vx:0,vy:0})")
      await H.wait_for_timeout(800)
      w=(await H.evaluate("__g.S.won"),await G.evaluate("__g.S.won"))
      if not all(w):
        fails+=1
        st=await H.evaluate("({ep:__g.S.ep,me:[__g.S.heroes.magma.x|0,__g.S.heroes.magma.y|0,__g.S.heroes.magma.alive,__g.S.heroes.magma.atExit,__g.S.heroes.magma.onGround],L:__g.remote.last&&{ep:__g.remote.last.ep,x:__g.remote.last.x|0,y:__g.remote.last.y|0,a:__g.remote.last.a,e:__g.remote.last.e},dead:__g.S.dead,started:__g.S.started})")
        gs=await G.evaluate("({ep:__g.S.ep,ice:[__g.S.heroes.ice.x|0,__g.S.heroes.ice.y|0,__g.S.heroes.ice.alive,__g.S.heroes.ice.atExit,__g.S.heroes.ice.onGround]})")
        print('FAIL',i,w,'host',st,'guest',gs)
        await H.wait_for_timeout(1500);print('   +1.5s won',await H.evaluate("__g.S.won"),await G.evaluate("__g.S.won"))
    print('fails',fails,'/20');await b.close()
asyncio.run(main())
