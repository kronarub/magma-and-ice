"""UI check for Магма и Лёд (new UI contract). Run: python3 /home/claude/tests/ui2.py
Outputs: /home/claude/tests/ui2/{state}_{vp}.png, ui2/report.json, summary on stdout."""
import asyncio, json, os, subprocess, sys, time
from playwright.async_api import async_playwright

PORT = 8766
URL = f'http://localhost:{PORT}/index.html'
OUT = '/home/claude/tests/ui2'
os.makedirs(OUT, exist_ok=True)

VPS = {
    'phone': dict(w=375, h=812, touch=True, dsf=2),
    'phone-landscape': dict(w=812, h=375, touch=True, dsf=2),
    'tablet': dict(w=768, h=1024, touch=True, dsf=2),
    'desktop': dict(w=1440, h=900, touch=False, dsf=1),
}
STATES = ['title', 'online', 'lobby', 'netfail', 'game', 'pause', 'end', 'death', 'help', 'debug']
SCREENS = ['ovMenu', 'ovOnline', 'ovLobby', 'ovPause', 'ovEnd', 'ovHelp', 'ovLog']
IGNORE = ['fonts.googleapis', 'jsdelivr', 'accounts.google', 'ERR_', 'net::', '403', 'fonts.gstatic']

WIN = "Object.assign(__g.S.heroes.magma,{x:23*32+5,y:5*32-28});Object.assign(__g.S.heroes.ice,{x:26*32+5,y:5*32-28})"
DEATH = "Object.assign(__g.S.heroes.ice,{x:8*32+5,y:15*32-40})"

CHECK_JS = r"""
(args) => {
  const SCREENS = args.screens, touch = args.touch;
  const vis = el => { if (!el) return false; const cs = getComputedStyle(el);
    if (el.hidden || cs.display==='none' || cs.visibility==='hidden' || +cs.opacity===0) return false;
    const r = el.getBoundingClientRect(); return r.width>0 && r.height>0; };
  const visScreens = [...document.querySelectorAll('.sc')].filter(vis);
  const ids = new Set(visScreens.map(e=>e.id).filter(Boolean));
  SCREENS.forEach(id => { const e=document.getElementById(id); if (e && vis(e)) ids.add(id); });
  const scrEls = [...ids].map(id=>document.getElementById(id)).filter(Boolean);
  const hud = document.getElementById('hud');
  const roots = scrEls.slice(); if (hud && vis(hud)) roots.push(hud);
  const label = e => (e.id?('#'+e.id):e.tagName.toLowerCase()) + ((e.innerText||e.value||'').trim().slice(0,20)?(' "'+(e.innerText||e.value||'').trim().slice(0,20)+'"'):'');
  const clipped = [], seen = new Set();
  for (const root of roots) for (const e of root.querySelectorAll('button,input,a,select')) {
    if (seen.has(e) || !vis(e)) continue; seen.add(e);
    const r = e.getBoundingClientRect(), L = label(e), where = root.id;
    if (r.left < 0 || r.right > innerWidth+1) clipped.push({kind:'h-overflow', el:L, in:where, left:Math.round(r.left), right:Math.round(r.right)});
    if (e.scrollWidth > e.clientWidth+1) clipped.push({kind:'text-overflow', el:L, in:where, sw:e.scrollWidth, cw:e.clientWidth});
    if (touch && (r.height<40 || r.width<40)) clipped.push({kind:'small-target', el:L, in:where, w:Math.round(r.width), h:Math.round(r.height)});
  }
  const unreachable = [];
  for (const sc of scrEls) for (const b of sc.querySelectorAll('button')) {
    if (!vis(b)) continue;
    b.scrollIntoView({block:'nearest', inline:'nearest'});
    const r = b.getBoundingClientRect();
    if (!(r.top>=0 && r.bottom<=innerHeight+0.5)) unreachable.push({el:label(b), in:sc.id, top:Math.round(r.top), bottom:Math.round(r.bottom)});
  }
  const pads = {};
  for (const id of ['tL','tR']) { const e=document.getElementById(id);
    pads[id] = e ? (e.offsetParent!==null && !e.hidden && getComputedStyle(e).visibility!=='hidden') : 'missing'; }
  const h = [...document.querySelectorAll('h1,h2')].find(vis);
  const bt = [...document.querySelectorAll('button')].find(vis);
  const fonts = {
    heading: h ? getComputedStyle(h).fontFamily : null,
    button: bt ? getComputedStyle(bt).fontFamily : null,
    golos: document.fonts.check('16px "Golos Text"'),
    unbounded: document.fonts.check('16px Unbounded'),
  };
  window.scrollTo(0,0);
  return {screens:[...ids], clipped, unreachable,
    docHScroll: document.documentElement.scrollWidth > innerWidth+1,
    docScrollWidth: document.documentElement.scrollWidth, innerWidth,
    pads, fonts, hudVisible: !!(hud && vis(hud))};
}
"""


async def click(P, sel, notes, timeout=1500):
    if await P.query_selector(sel):
        try:
            await P.click(sel, timeout=timeout); return True
        except Exception as e:
            notes.append(f'click failed {sel}: {str(e).splitlines()[0][:80]}'); return False
    notes.append(f'missing: {sel}'); return False


async def drive(P, state, notes):
    w = P.wait_for_timeout
    if state == 'title':
        await w(300)
    elif state == 'online':
        await click(P, '#bOnline', notes); await w(300)
    elif state == 'lobby':
        await click(P, '#bOnline', notes); await w(200)
        await click(P, '#bHost', notes); await w(400)
    elif state == 'netfail':
        await w(2500)
    elif state in ('game', 'pause', 'end', 'death'):
        await click(P, '#bLocal', notes); await w(400)
        if state == 'pause':
            await P.keyboard.press('Escape'); await w(300)
        elif state == 'end':
            await safe_eval(P, WIN, notes); await w(500)
        elif state == 'death':
            await safe_eval(P, DEATH, notes); await w(250)
    elif state == 'help':
        await click(P, '#bHelp', notes); await w(300)
    elif state == 'debug':
        await w(200); await P.keyboard.press('l'); await w(300)


async def safe_eval(P, js, notes):
    try:
        await P.evaluate(js)
    except Exception as e:
        notes.append(f'__g eval failed: {str(e).splitlines()[0][:80]}')


async def run_state(b, state, vpn, vp, notes_all):
    notes = []
    ctx = await b.new_context(viewport={'width': vp['w'], 'height': vp['h']}, is_mobile=vp['touch'],
                              has_touch=vp['touch'], device_scale_factor=vp['dsf'])
    P = await ctx.new_page()
    errs = []
    P.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:200]))
    P.on('console', lambda m: errs.append('console: ' + m.text[:200]) if m.type == 'error' and not any(s in (m.text + (m.location.get('url') or '')) for s in IGNORE) else None)
    url = URL
    if state == 'lobby': url += '?net=bc'
    if state == 'netfail': url += '#room-abcde'
    try:
        await P.goto(url, wait_until='load', timeout=15000)
    except Exception as e:
        notes.append('goto: ' + str(e).splitlines()[0][:80])
    await P.wait_for_timeout(500)
    await drive(P, state, notes)
    try:
        await P.screenshot(path=f'{OUT}/{state}_{vpn}.png')
    except Exception as e:
        notes.append('screenshot failed: ' + str(e)[:80])
    res = {}
    try:
        res = await P.evaluate(CHECK_JS, {'screens': SCREENS, 'touch': vp['touch']})
    except Exception as e:
        notes.append('check failed: ' + str(e)[:100])
    # touch-pad violations
    viol = []
    pads = res.get('pads', {})
    if vp['touch'] and res:
        anyscreen = bool(res['screens'])
        for k, v in pads.items():
            if v is True and anyscreen: viol.append(f'{k} visible while screen {res["screens"]} visible')
            if v is False and state == 'game': viol.append(f'{k} not visible in game')
            if v == 'missing' and state == 'game': viol.append(f'missing: #{k}')
    res['padViolations'] = viol
    res['errors'] = errs
    res['notes'] = notes
    await ctx.close()
    return res


async def keyboard_test(b):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
    P = await ctx.new_page()
    await P.goto(URL); await P.wait_for_timeout(500)
    out = []
    for i in range(6):
        await P.keyboard.press('Tab'); await P.wait_for_timeout(80)
        out.append(await P.evaluate("""()=>{const e=document.activeElement;const cs=getComputedStyle(e);
          return {id:e.id||null, tag:e.tagName, text:(e.innerText||e.value||'').trim().slice(0,25),
          outline:cs.outlineStyle, boxShadow:cs.boxShadow==='none'?'none':'set',
          visibleFocus: cs.outlineStyle!=='none' || cs.boxShadow!=='none'}}"""))
    await ctx.close()
    return out


async def main():
    t0 = time.time()
    srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '--directory', '/home/claude/magma-and-ice'],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    report = {'states': {}, 'keyboard': None}
    try:
        await asyncio.sleep(1)
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            for st in STATES:
                for vpn, vp in VPS.items():
                    report['states'][f'{st}_{vpn}'] = await run_state(b, st, vpn, vp, None)
            report['keyboard'] = await keyboard_test(b)
            await b.close()
    finally:
        srv.terminate()
        try: srv.wait(5)
        except Exception: srv.kill()
    json.dump(report, open(f'{OUT}/report.json', 'w'), ensure_ascii=False, indent=1)

    # summary
    print(f'== UI2 summary ({time.time()-t0:.0f}s) -> {OUT}/report.json')
    tot = {'h-overflow': 0, 'text-overflow': 0, 'small-target': 0, 'unreachable': 0, 'docHScroll': 0, 'pad': 0, 'errors': 0}
    missing = set()
    for key, r in report['states'].items():
        for n in r.get('notes', []):
            if n.startswith('missing:'): missing.add(n)
        if not r.get('screens') and 'check failed' not in ' '.join(r.get('notes', [])) and not r.get('hudVisible'):
            pass
        c = r.get('clipped', [])
        kinds = {k: sum(1 for x in c if x['kind'] == k) for k in ('h-overflow', 'text-overflow', 'small-target')}
        for k, v in kinds.items(): tot[k] += v
        tot['unreachable'] += len(r.get('unreachable', []))
        tot['docHScroll'] += 1 if r.get('docHScroll') else 0
        tot['pad'] += len(r.get('padViolations', []))
        tot['errors'] += len(r.get('errors', []))
        flags = []
        if kinds['h-overflow']: flags.append(f"h-ovf={kinds['h-overflow']}")
        if kinds['text-overflow']: flags.append(f"txt-ovf={kinds['text-overflow']}")
        if kinds['small-target']: flags.append(f"small={kinds['small-target']}")
        if r.get('unreachable'): flags.append(f"unreach={len(r['unreachable'])}")
        if r.get('docHScroll'): flags.append('DOC-HSCROLL')
        if r.get('padViolations'): flags.append('PAD:' + '; '.join(r['padViolations']))
        if r.get('errors'): flags.append(f"errs={len(r['errors'])}")
        print(f"{key:28s} screens={','.join(r.get('screens', [])) or '-':10s} {' '.join(flags) or 'ok'}")
    print('TOTALS', tot)
    if missing: print('MISSING:', ', '.join(sorted(m.split(': ')[1] for m in missing)))
    f = [r for r in report['keyboard']]
    print('KEYBOARD Tab focus:', ' | '.join(f"{x['id'] or x['tag']}:{'focus' if x['visibleFocus'] else 'NO-FOCUS-STYLE'}" for x in f))
    fr = next(iter(report['states'].values()))
    print('FONTS (title_phone):', report['states']['title_phone'].get('fonts'))


asyncio.run(main())
