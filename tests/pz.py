import asyncio
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=await b.new_context(viewport={'width':1200,'height':800});errs=[]
    A=await c.new_page();A.on('pageerror',lambda e:errs.append(str(e)))
    await A.goto(URL);await A.click('#bLocal');await A.wait_for_timeout(300)
    ev=A.evaluate
    await A.keyboard.press('Escape');t1=await ev('__g.S.time');await A.wait_for_timeout(500);t2=await ev('__g.S.time')
    print('local pause: visible',await A.is_visible('#ovPause'),'time frozen',t1==t2)
    await A.keyboard.down('KeyD');await A.wait_for_timeout(300);x=await ev('__g.S.heroes.magma.x');await A.keyboard.up('KeyD')
    await A.keyboard.press('Escape');print('esc closes',not await A.is_visible('#ovPause'))
    await A.wait_for_timeout(200);print('time runs',await ev('__g.S.time')>t2)
    await A.click('#bPause');await A.click('#bRestartP');await A.wait_for_timeout(100);print('restart from pause ep',await ev('__g.S.ep'),'pause hidden',not await A.is_visible('#ovPause'))
    await A.click('#bPause');await A.click('#bMenuP');print('menu visible',await A.is_visible('#ovMenu'),'mode',await ev('__g.S.mode'))
    await A.keyboard.press('Escape');print('esc in menu keeps menu',await A.is_visible('#ovMenu'))
    await A.click('#bHelp');await A.keyboard.press('Escape');print('help closed',not await A.is_visible('#ovHelp'))
    await A.click('#bOnline');await A.keyboard.press('Escape');print('online back',await A.is_visible('#ovMenu'))
    # online: pause blocks own input, world keeps going
    H=await c.new_page();G=await c.new_page()
    await H.goto(URL+'?net=bc');await H.click('#bOnline');await H.click('#bHost');await H.wait_for_timeout(300);code=await H.inner_text('#lCode')
    await G.goto(URL+'?net=bc#room-'+code);await G.wait_for_timeout(1200)
    await G.bring_to_front();await G.keyboard.press('Escape');print('guest pause note',await G.is_visible('#pNote'))
    t1=await G.evaluate('__g.S.time');await G.keyboard.down('ArrowLeft');await G.wait_for_timeout(400);await G.keyboard.up('ArrowLeft')
    print('guest time runs',await G.evaluate('__g.S.time')>t1,'ice x unchanged',await G.evaluate('__g.S.heroes.ice.x'))
    print('hud net:',await H.inner_text('#hNet'),'| banner hidden',await H.is_hidden('#banner'))
    print('ERR',errs)
    await b.close()
asyncio.run(main())
