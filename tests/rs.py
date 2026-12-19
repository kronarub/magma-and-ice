import asyncio
from playwright.async_api import async_playwright
U='http://localhost:8765/index.html'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']);errs=[]
    c=await b.new_context(viewport={'width':1100,'height':800});
    A=await c.new_page();A.on('pageerror',lambda e:errs.append(str(e)))
    await A.goto(U);await A.evaluate("localStorage.setItem('mi-rule','respawn')");await A.reload()
    # пустой код
    await A.click('#bOnline');await A.click('#bJoin');print('empty join: fullscreen',await A.evaluate('!!document.fullscreenElement'),'| placeholder',await A.get_attribute('#iCode','placeholder'),'| still on online screen',await A.is_visible('#ovOnline'))
    await A.click('#bOnBack');await A.click('#bLocal');await A.wait_for_timeout(300);ev=A.evaluate
    await ev("__g.S.levers.l1=true")
    await ev("Object.assign(__g.S.heroes.ice,{x:8*32+5,y:15*32-40,vx:0,vy:0})");await A.wait_for_timeout(250)
    print('local: dead flag',await ev('__g.S.dead'),'ice alive',await ev('__g.S.heroes.ice.alive'),'banner',await A.inner_text('#banner'))
    await A.wait_for_timeout(1200);print('local after 1.2s: ice alive',await ev('__g.S.heroes.ice.alive'),'at start x',await ev('__g.S.heroes.ice.x'),'lever kept',await ev('__g.S.levers.l1'),'ep',await ev('__g.S.ep'),'deaths',await ev('__g.S.deaths'))
    await ev("const e=__g.S;Object.assign(e.heroes.magma,{x:23*32+5,y:5*32-28,vx:0,vy:0});Object.assign(e.heroes.ice,{x:26*32+5,y:5*32-28,vx:0,vy:0})");await A.wait_for_timeout(400)
    print('end text:',await A.inner_text('#eText'))
    # онлайн: правило хоста действует у гостя
    H=await c.new_page();G=await c.new_page();H.on('pageerror',lambda e:errs.append('H'+str(e)));G.on('pageerror',lambda e:errs.append('G'+str(e)))
    await H.goto(U+'?net=bc&lag=80');await H.click('#bOnline');await H.click('#bHost');await H.wait_for_timeout(300);code=await H.inner_text('#lCode')
    await G.goto(U+'?net=bc&lag=80#room-'+code);await G.evaluate("localStorage.setItem('mi-rule','restart')");await G.wait_for_timeout(1500)
    print('guest respawn from host',await G.evaluate('__g.S.respawn'))
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:8*32+5,y:15*32-40,vx:0,vy:0})");await G.wait_for_timeout(400)
    print('guest died: host ep',await H.evaluate('__g.S.ep'),'host dead',await H.evaluate('__g.S.dead'),'host deaths',await H.evaluate('__g.S.deaths'),'host banner',await H.inner_text('#banner'))
    await G.wait_for_timeout(1500)
    print('after respawn: guest ice x',await G.evaluate('__g.S.heroes.ice.x|0'),'host sees',await H.evaluate('__g.remote.last&&[__g.remote.last.x|0,__g.remote.last.a]'))
    await H.evaluate("Object.assign(__g.S.heroes.magma,{x:12*32+5,y:15*32-40,vx:0,vy:0})");await G.bring_to_front();await H.wait_for_timeout(500);print("guest banner",await G.inner_text("#banner"));await H.wait_for_timeout(1300)
    print('host magma into water & back: alive',await H.evaluate('__g.S.heroes.magma.alive'),'guest deaths',await G.evaluate('__g.S.deaths'),'ep',await H.evaluate('__g.S.ep'),await G.evaluate('__g.S.ep'))
    print('ERR',errs);await b.close()
asyncio.run(main())
