import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);errs=[]
    c=await b.new_context(viewport={'width':375,'height':812},is_mobile=True,has_touch=True,device_scale_factor=2);P=await c.new_page();P.on('pageerror',lambda e:errs.append(str(e)))
    await P.goto('http://localhost:8765/index.html');print('fsOk',await P.evaluate('document.fullscreenEnabled'))
    await P.click('#bLocal');await P.wait_for_timeout(600);print('fullscreen after Play',await P.evaluate('!!document.fullscreenElement'))
    await P.screenshot(path='fs_portrait.png',clip={'x':0,'y':0,'width':375,'height':300})
    st=await P.evaluate("(()=>{let ev=new TouchEvent('touchmove',{cancelable:true,bubbles:true});document.body.dispatchEvent(ev);return ev.defaultPrevented})()");print('touchmove blocked in game',st)
    await P.click('#bPause');st=await P.evaluate("(()=>{let ev=new TouchEvent('touchmove',{cancelable:true,bubbles:true});document.body.dispatchEvent(ev);return ev.defaultPrevented})()");print('touchmove allowed on pause',not st)
    print('manifest',await P.evaluate("fetch('manifest.webmanifest').then(r=>r.json()).then(j=>j.display)"))
    print('ERR',errs);await b.close()
asyncio.run(main())
