import asyncio, json, os
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    ctx=await b.new_context(viewport={'width':1100,'height':800})
    errs=[]
    A=await ctx.new_page(); A.on('pageerror',lambda e:errs.append('A:'+str(e))); A.on('console',lambda m: m.type=='error' and errs.append('A console:'+m.text))
    await A.goto(URL); await A.wait_for_timeout(500)
    # ---- local mode physics
    await A.click('#bLocal'); await A.evaluate('__g.pickLevel(0)'); await A.wait_for_timeout(300)
    ev=A.evaluate
    st=await ev("({x:__g.S.heroes.magma.x,y:__g.S.heroes.magma.y,g:__g.S.heroes.magma.onGround})"); print('start',st)
    # jump height
    await A.keyboard.down('KeyW'); 
    ys=[]
    for i in range(30):
      await A.wait_for_timeout(16); ys.append(await ev("__g.S.heroes.magma.y"))
    await A.keyboard.up('KeyW')
    print('jump apex dy', st['y']-min(ys))
    await A.wait_for_timeout(800)
    # walk right into lava pool with magma (should survive), collect red gem
    await A.keyboard.down('KeyD'); await A.wait_for_timeout(1400); await A.keyboard.up('KeyD'); await A.wait_for_timeout(300)
    print('magma after walk', await ev("({x:__g.S.heroes.magma.x|0,alive:__g.S.heroes.magma.alive,gems:[...__g.S.gems],dead:__g.S.dead})"))
    # ice into lava -> dies
    await ev("Object.assign(__g.S.heroes.ice,{x:8*32+5,y:15*32-28,vx:0,vy:0})")
    await A.wait_for_timeout(200)
    print('ice on lava', await ev("({alive:__g.S.heroes.ice.alive,dead:__g.S.dead,ep:__g.S.ep})"))
    await A.wait_for_timeout(1600)
    print('after restart', await ev("({dead:__g.S.dead,ep:__g.S.ep,ix:__g.S.heroes.ice.x})"))
    # lever l1: put ice on tier2 at col 23 walking left
    await ev("Object.assign(__g.S.heroes.ice,{x:23*32,y:10*32-28,vx:0,vy:0})")
    await A.keyboard.down('ArrowLeft'); await A.wait_for_timeout(500); await A.keyboard.up('ArrowLeft')
    await A.wait_for_timeout(1200)
    print('lever/door', await ev("({l1:__g.S.levers.l1,door:__g.S.plats[0].y,ix:__g.S.heroes.ice.x|0})"))
    # lift: magma on button, ice on lift
    await ev("Object.assign(__g.S.heroes.ice,{x:3*32,y:10*32-28,vx:0,vy:0});Object.assign(__g.S.heroes.magma,{x:8*32+5,y:10*32-28,vx:0,vy:0})")
    await A.wait_for_timeout(2200)
    print('lift', await ev("({lift:__g.S.plats[1].y,iy:__g.S.heroes.ice.y,ig:__g.S.heroes.ice.onGround,b:__g.S.plats[1].y0})"))
    # ice walks off onto tier3 and through lever2 (right = on)
    await A.keyboard.down('ArrowRight'); await A.wait_for_timeout(600); await A.keyboard.up('ArrowRight')
    await ev("Object.assign(__g.S.heroes.magma,{x:12*32,y:10*32-28})")  # step off button
    await A.wait_for_timeout(2500)
    print('lever2 keeps lift up', await ev("({l2:__g.S.levers.l2,lift:__g.S.plats[1].y,iy:__g.S.heroes.ice.y|0,ix:__g.S.heroes.ice.x|0})"))
    # win: place both at exits
    await ev("const e=__g.S;Object.assign(e.heroes.magma,{x:23*32+5,y:5*32-28,vx:0,vy:0});Object.assign(e.heroes.ice,{x:26*32+5,y:5*32-28,vx:0,vy:0})")
    await A.wait_for_timeout(400)
    print('won', await ev("__g.S.won"), await A.inner_text('#eText'))
    await A.screenshot(path='/tmp/local.png')
    # ---- online via BroadcastChannel with lag
    H=await ctx.new_page(); H.on('pageerror',lambda e:errs.append('H:'+str(e)))
    G=await ctx.new_page(); G.on('pageerror',lambda e:errs.append('G:'+str(e)))
    await H.goto(URL+'?net=bc&lag=80'); await H.click('#bOnline'); await H.click('#bHost'); await H.wait_for_timeout(300)
    code=await H.inner_text('#lCode'); print("code",code)
    await G.goto(URL+'?net=bc&lag=80#room-'+code); await G.wait_for_timeout(1500); await H.evaluate('__g.pickLevel(0)'); await G.wait_for_timeout(500)
    hook="const S=__g.S;let ep=S.ep;setInterval(()=>{if(S.ep!==ep){console.log('DBG ep',ep,'->',S.ep,'dead',S.dead,'won',S.won);ep=S.ep}},5)"
    H.on('console',lambda m: m.text.startswith('DBG') and print('H',m.text)); G.on('console',lambda m: m.text.startswith('DBG') and print('G',m.text))
    await H.evaluate(hook); await G.evaluate(hook)
    print('host peer',await H.evaluate("!!__g.peer"),'guest peer',await G.evaluate("!!__g.peer"), 'ep', await H.evaluate("__g.S.ep"), await G.evaluate("__g.S.ep"))
    print('lobby hidden', await H.evaluate("document.getElementById('ovLobby').hidden"), await G.evaluate("document.getElementById('ovLobby').hidden"))
    # guest moves right
    await G.bring_to_front(); await G.keyboard.down('ArrowRight'); await G.wait_for_timeout(700); await G.keyboard.up('ArrowRight'); await G.wait_for_timeout(500)
    print('guest ice x',await G.evaluate("__g.S.heroes.ice.x|0"),'host sees',await H.evaluate("__g.remote.last&&__g.remote.last.x|0"))
    # guest toggles lever l1
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:23*32,y:10*32-28,vx:0,vy:0})")
    await G.keyboard.down('ArrowLeft'); await G.wait_for_timeout(500); print('gx',await G.evaluate("[__g.S.heroes.ice.x|0,__g.S.heroes.ice.y|0,__g.S.heroes.ice.alive,__g.S.dead,__g.S.won]")); await G.keyboard.up('ArrowLeft'); await G.wait_for_timeout(1500)
    print('lever host',await H.evaluate("__g.S.levers.l1"),'guest',await G.evaluate("__g.S.levers.l1"),'door host',await H.evaluate("__g.S.plats[0].y"),'guest',await G.evaluate("__g.S.plats[0].y"))
    # host stands on button, guest on lift
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:3*32,y:10*32-28,vx:0,vy:0})")
    await H.evaluate("Object.assign(__g.S.heroes.magma,{x:8*32+5,y:10*32-28,vx:0,vy:0})")
    await H.wait_for_timeout(2500)
    print('lift host',await H.evaluate("__g.S.plats[1].y"),'guest',await G.evaluate("__g.S.plats[1].y"),'guest ice y',await G.evaluate("__g.S.heroes.ice.y"))
    # guest lands in lava -> dies; host restarts both
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:17*32+5,y:10*32-40,vx:0,vy:0})")
    await G.wait_for_timeout(300)
    print('dead host',await H.evaluate("__g.S.dead"),'guest',await G.evaluate("__g.S.dead"))
    await G.wait_for_timeout(2000)
    print('after restart ep',await H.evaluate("__g.S.ep"),await G.evaluate("__g.S.ep"),'dead',await H.evaluate("__g.S.dead"),await G.evaluate("__g.S.dead"),'l1',await H.evaluate("__g.S.levers.l1"),await G.evaluate("__g.S.levers.l1"),'door',await G.evaluate("__g.S.plats[0].y"))
    # race test: guest flips lever, host simultaneously restarts? check pending lever after restart stays consistent
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:23*32,y:10*32-28,vx:0,vy:0})")
    await G.keyboard.down('ArrowLeft'); await G.wait_for_timeout(400); await G.keyboard.up('ArrowLeft')
    await H.keyboard.press('KeyR'); await H.wait_for_timeout(2000)
    print('race: ep',await H.evaluate("__g.S.ep"),await G.evaluate("__g.S.ep"),'l1',await H.evaluate("__g.S.levers.l1"),await G.evaluate("__g.S.levers.l1"))
    # win online
    await H.evaluate("Object.assign(__g.S.heroes.magma,{x:23*32+5,y:5*32-28,vx:0,vy:0})")
    await G.evaluate("Object.assign(__g.S.heroes.ice,{x:26*32+5,y:5*32-28,vx:0,vy:0})")
    await H.wait_for_timeout(800)
    print('won host',await H.evaluate("__g.S.won"),'guest',await G.evaluate("__g.S.won"))
    if not await H.evaluate("__g.S.won"):
      print('DUMP host',await H.evaluate("({ep:__g.S.ep,me:[__g.S.heroes.magma.x|0,__g.S.heroes.magma.y|0,__g.S.heroes.magma.alive,__g.S.heroes.magma.atExit,__g.S.heroes.magma.onGround,__g.S.heroes.magma.vy],L:__g.remote.last&&{ep:__g.remote.last.ep,x:__g.remote.last.x|0,y:__g.remote.last.y|0,a:__g.remote.last.a,e:__g.remote.last.e},dead:__g.S.dead,started:__g.S.started,paused:document.getElementById('ovPause').hidden===false,hidden:document.hidden})"))
      print('DUMP guest',await G.evaluate("({ep:__g.S.ep,ice:[__g.S.heroes.ice.x|0,__g.S.heroes.ice.y|0,__g.S.heroes.ice.alive,__g.S.heroes.ice.atExit,__g.S.heroes.ice.onGround,__g.S.heroes.ice.vy],dead:__g.S.dead,hidden:document.hidden})"))
      await H.wait_for_timeout(1500);print('DUMP +1.5s won',await H.evaluate("__g.S.won"),await G.evaluate("__g.S.won"))
    await G.evaluate("document.getElementById('bAgain').click()"); await H.wait_for_timeout(800)
    print('again by guest: ep',await H.evaluate("__g.S.ep"),await G.evaluate("__g.S.ep"),'won',await H.evaluate("__g.S.won"),await G.evaluate("__g.S.won"))
    # third player -> full
    X=await ctx.new_page(); await X.goto(URL+'?net=bc#room-'+code); await X.wait_for_timeout(1200)
    print('third:', await X.inner_text('#lTitle'))
    await G.screenshot(path='/tmp/guest.png')
    # guest leaves
    await G.close(); await H.wait_for_timeout(600)
    print('host after leave', await H.inner_text('#lTitle'))
    await A.reload(); await A.wait_for_timeout(400); await A.screenshot(path='/tmp/menu.png')
    print('ERRORS',errs)
    await b.close()
asyncio.run(main())
