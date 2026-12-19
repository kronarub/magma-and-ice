import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    P=await b.new_page(); await P.goto('http://localhost:8765/index.html')
    r=await P.evaluate("""(async()=>{
      const a=new RTCPeerConnection(),c=new RTCPeerConnection();let nn=0;
      a.onicecandidate=e=>e.candidate&&c.addIceCandidate(e.candidate);c.onicecandidate=e=>e.candidate&&a.addIceCandidate(e.candidate);
      const main=a.createDataChannel('trystero');
      await a.setLocalDescription(await a.createOffer());await c.setRemoteDescription(a.localDescription);
      await c.setLocalDescription(await c.createAnswer());await a.setRemoteDescription(c.localDescription);
      await new Promise(r=>main.onopen=r);
      a.onnegotiationneeded=()=>nn++;c.onnegotiationneeded=()=>nn++;
      const da=a.createDataChannel('mi-pos',{negotiated:true,id:101,ordered:false,maxRetransmits:0});
      const dc=c.createDataChannel('mi-pos',{negotiated:true,id:101,ordered:false,maxRetransmits:0});
      let got=0;dc.onmessage=()=>got++;
      await Promise.race([new Promise(r=>da.onopen=r),new Promise(r=>setTimeout(r,3000))]);
      for(let i=0;i<20;i++)da.send('{"k":"pos"}');
      await new Promise(r=>setTimeout(r,500));
      return {open:da.readyState,ordered:da.ordered,maxRetransmits:da.maxRetransmits,got,negotiationNeeded:nn,mainStillOpen:main.readyState}})()""")
    print(r); await b.close()
asyncio.run(main())
