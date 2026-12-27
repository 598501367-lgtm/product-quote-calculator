'use strict'
// From the demo root, run node tests/clip.cjs [preview]. Needs Playwright and Microsoft Edge.
// Every UI image comes from the live local app. Nothing is published or sent over the network.
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL}=require('node:url')
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const width=1080,height=1350,fps=30, seconds=28
const target=path.resolve(__dirname,'..','dist','index.html')
const output=path.join(__dirname,'clip.mp4')
const montage=path.join(__dirname,'clip-preview.png')
const url=name=>pathToFileURL(name).href
const fileuri=(name,type)=>'data:'+type+';base64,'+fs.readFileSync(name).toString('base64')
const mono=fileuri(path.resolve(__dirname,'../src/fonts/geist-mono-latin.woff2'),'font/woff2')
const geist=fileuri(path.resolve(__dirname,'../src/fonts/geist-latin.woff2'),'font/woff2')
const preview=process.argv.includes('preview')
const cache=path.join(__dirname,'clip-cache.json')
const snap=ms=>new Promise(r=>setTimeout(r,ms))

// Small single-track fast-start AVC muxer. No compositing offsets are used for baseline AVC.
function mux(samples,avcC){
 const txt=s=>Buffer.from(s), bytes=(...v)=>Buffer.from(v), join=(...parts)=>Buffer.concat(parts)
 const i32=(...v)=>{const b=Buffer.alloc(4*v.length);v.forEach((n,i)=>b.writeUInt32BE(n>>>0,i*4));return b}
 const i16=(...v)=>{const b=Buffer.alloc(2*v.length);v.forEach((n,i)=>b.writeUInt16BE(n,i*2));return b}
 const box=(name,...chunks)=>{const body=join(...chunks);return join(i32(body.length+8),txt(name),body)}
 const full=(name,flags,...chunks)=>box(name,i32(flags),...chunks)
 const matrix=i32(65536,0,0,0,65536,0,0,0,1073741824)
 const count=samples.length
 const ftyp=box('ftyp',txt('isom'),i32(512),txt('isomiso2avc1mp41'))
 const duration=count*1000, scale=fps*1000
 const mvhd=full('mvhd',0,i32(0,0,scale,duration,65536),i16(256,0),i32(0,0),matrix,Buffer.alloc(24),i32(2))
 const tkhd=full('tkhd',7,i32(0,0,1,0,duration,0,0),i16(0,0,0,0),matrix,i32(width<<16,height<<16))
 const mdhd=full('mdhd',0,i32(0,0,scale,duration),i16(0x55c4,0))
 const hdlr=full('hdlr',0,i32(0),txt('vide'),Buffer.alloc(12),txt('VideoHandler\0'))
 const vmhd=full('vmhd',1,Buffer.alloc(8))
 const dinf=box('dinf',full('dref',0,i32(1),full('url ',1)))
 const avc1=box('avc1',Buffer.alloc(6),i16(1),Buffer.alloc(16),i16(width,height),i32(72<<16,72<<16,0),i16(1),Buffer.alloc(32),i16(24,65535),box('avcC',avcC))
 const stsd=full('stsd',0,i32(1),avc1)
 const stts=full('stts',0,i32(1,count,1000))
 const sync=samples.flatMap((a,i)=>a.key?[i+1]:[])
 const stss=full('stss',0,i32(sync.length,...sync))
 const stsc=full('stsc',0,i32(1,1,count,1))
 const stsz=full('stsz',0,i32(0,count,...samples.map(m=>m.size)))
 function moov(offset){
   const stco=full('stco',0,i32(1,offset))
   const stbl=box('stbl',stsd,stts,stss,stsc,stsz,stco)
   return box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,stbl))))
 }
 const head=moov(ftyp.length+moov(0).length+8)
 return [ftyp,head]
}
async function capture(page){
 const result={}
 const find=k=>page.locator('[data-demo="'+k+'"]:visible').first()
 async function click(k){await find(k).click();await snap(440)}
 async function shoot(name,loc,btn){
  await loc.waitFor()
  await loc.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}))
  await snap(90)
  const {x,y,width:w,height:h}=await loc.boundingBox()
  let hit=null
  if(btn&&await find(btn).count()){
   const bb=await find(btn).boundingBox()
   hit=[(bb.x-x+bb.width/2)/w,(bb.y-y+bb.height/2)/h,bb.width/w,bb.height/h]
  }
  if(['base','late','higher'].includes(name)){
    const goal={base:['24,000','25.00%'],late:['24,000','18.33%'],higher:['24,500','20.00%']}[name]
    for(const value of goal)assert((await loc.innerText()).includes(value),'Unexpected '+name+' calculation: '+value)
  }
  if(name==='preview')assert((await loc.innerText()).includes('24,500'),'Quote mismatch')
  const png=await loc.screenshot({animations:'disabled'})
  result[name]={image:'data:image/png;base64,'+png.toString('base64'),hit}
  console.log(name,w,h, hit?.map(n=>n.toFixed(2)))
 }
 await page.goto(url(target))
 await page.evaluate(()=>document.fonts.ready)
 await snap(260)
 await shoot('scene',find('scene'))
 await shoot('base',find('impact'),'delay1')
 await click('delay1')
 await shoot('late',find('impact'),'reprice')
 await click('reprice')
 await shoot('higher',find('impact'))
 await click('rates')
 const dialog=page.locator('dialog:visible, [role=dialog]:visible').first()
 await shoot('rates',dialog)
 await page.keyboard.press('Escape')
 await snap(200)
 await click('preview')
 await shoot('preview',dialog)
 await page.keyboard.press('Escape')
 return result
}


async function render({data,width:W,height:H,fps,seconds,preview,mono,geist}){
 for(const [family,src] of [['Geist',geist],['GeistMono',mono]]){
  const face=new FontFace(family,'url('+src+')',{weight:'100 900'})
  await face.load()
  document.fonts.add(face)
 }
 const canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const c=canvas.getContext('2d',{alpha:false,willReadFrequently:false})
 async function decode(uri){
   const img=new Image()
   img.src=uri
   await img.decode()
   return img
 }
 for (const a of Object.values(data)) a.img=await decode(a.image)
 const frames=[.8,3.8,6.72,7.9,10.85,13.9,15.9,17.4,19.4,21.9,23.15,26.75]
 const mont=document.createElement('canvas')
 mont.width=1200;mont.height=1125
 const tile=mont.getContext('2d')
 const clamp=x=>Math.min(1,Math.max(0,x))
 const cubic=x=>1-(1-clamp(x))**3
 const smooth=x=>.5-.5*Math.cos(clamp(x)*Math.PI)
 const inside=(t,lo,hi)=>smooth((t-lo)/(hi-lo))
 const dark='#0f171d',gray='#4c5f6f',yellow='#ffc21a',white='#fff',silver='#eef2f5'
 function rect(x,y,w,h,color,r=0){
   c.beginPath()
   c.roundRect(x,y,w,h,r)
   c.fillStyle=color;c.fill()
 }
 function text(value,x,y,size,weight=550,color=dark,tracking=-1.5,align='left',f='Geist'){
   c.save()
   c.textAlign=align;c.letterSpacing=tracking+'px'
   c.fillStyle=color;c.font=weight+' '+size+'px '+f
   c.fillText(value,x,y);c.restore()
 }
 function autoText(v,x,y,size,w,col=dark,wt=660,ls=-3){
   c.save()
   c.font=wt+' '+size+'px Geist';c.letterSpacing=ls+'px'
   const a=c.measureText(v).width
   text(v,x,y,Math.min(size,size*w/a),wt,col,ls)
   c.restore()
 }
 function brand(){
   c.save();c.translate(60,52); c.scale(1.42,1.42)
   c.fillStyle=dark;c.fill(new Path2D('M0 2H9L16 21L26 2H35L20 30H11Z'))
   c.fillStyle=yellow;c.fill(new Path2D('M30 14H39L30 30H21Z'))
   c.restore()
   text('Vanguard',130,89,41,690,dark,-1.7)
   text('Fence estimating demo',W-61,85,30,510,gray,-.7,'right')
 }
 function title(a,b,d){
   c.save()
   c.translate(0,15*(1-cubic(d/.37)))
   c.globalAlpha=.66+.34*cubic(d/.22)
   autoText(a,57,213,88,966)
   autoText(b,57,307,88,966)
   c.restore()
 }
 function tap(x,y,d){
   if(d<-.67||d>.35)return
   c.save()
   const ct=cubic((d+.67)/.55)
   c.translate(x+112*(1-ct),y+100*(1-ct))
   c.globalAlpha=Math.min(1,cubic((d+.67)/.26),1-smooth((d-.12)/.22))
   const r=32-10*inside(d,-.19,.05)+10*inside(d,.05,.25)
   c.fillStyle='#ffbf064d'; c.strokeStyle='#a26500'; c.lineWidth=3
   c.beginPath(); c.arc(0,0,r,0,2*Math.PI);c.fill(); c.stroke()
   c.fillStyle='#172027';c.strokeStyle='white';c.lineWidth=3
   c.beginPath(); c.arc(0,0,12,0,2*Math.PI);c.fill();c.stroke()
   if(d>=0){
     c.globalAlpha=1-clamp(d/.35)
     c.strokeStyle='#d78502'; c.lineWidth=4
     c.beginPath(); c.arc(0,0,25+45*cubic(d/.35),0,2*Math.PI);c.stroke()
   }
   c.restore()
 }
 function shot(key,y0,hLimit,scale=1,scroll=0,clip=false){
   const a=data[key],b=a.img
   const base=clip?974:Math.min(974,hLimit*b.width/b.height)
   const w=base*scale,h=w*b.height/b.width
   const v=Math.min(h,hLimit)
   const x=(W-w)/2,y=y0+(hLimit-v)/2
   const off=(h-v)*scroll
   c.save()
   c.shadowColor='#112b3a26'; c.shadowBlur=32;c.shadowOffsetY=12
   rect(x,y,w,v,'white',19)
   c.shadowColor='transparent'; c.clip()
   c.imageSmoothingEnabled=true
   c.imageSmoothingQuality='high'
   c.drawImage(b,x,y-off,w,h)
   c.restore()
   c.beginPath();c.roundRect(x,y,w,v,19);c.lineWidth=2;c.strokeStyle='#cfd8dd';c.stroke()
   const hit=a.hit&&[x+a.hit[0]*w,y-off+a.hit[1]*h]
   return {x,y,w,v,bottom:y+v,hit}
 }
 function meter(value,x,y,label,w=291) {
   text(label,x,y,31,500,gray,-1)
   autoText(value,x,y+75,68,w,dark,640,-3)
 }
 function footer(t){
   const starts=[0,3.85,7.15,11.35,15.13,19.45,24.1,seconds]
   const width=(W-120-6*12)/7
   for(let i=0;i<7;i++){
     const align=60+i*(width+12)
     rect(align,H-51,width,7,'#cfd7de',3.5)
     const p=clamp((t-starts[i])/(starts[i+1]-starts[i]))
     if(p>0) rect(align,H-51,width*p,7,dark,3.5)
   }
 }
 function draw(t) {
   c.fillStyle=silver;c.fillRect(0,0,W,H)
   brand()
   if(t<3.85){
     title('What if a $24,000 bid','takes one extra day?',3)
     shot('scene',365,647,.97+.03*inside(t,0,3.85))
     rect(60,1068,W-120,3,'#c9d3da')
     meter('800 LF',60,1132,'Chain link')
     meter('4 days',398,1132,'Planned time')
     meter('25%',769,1132,'Gross margin',232)
   }else if(t<15.13){
     const [key,a,b,start,end,tapTarget] = t<7.15?
        ['base','Plan for four days','at 200 feet per day.',3.85,7.15,true]:t<11.35?
        ['late','Day five adds $1,600.','Margin falls to 18.33%.',7.15,11.35,true]:
        ['higher','Add $500 to the bid','for a 20% margin.',11.35,15.13,false]
     title(a,b,t-start)
     const art=shot(key,351,891,.98+.02*inside(t,3.84,7.15))
     if(tapTarget&&art.hit)tap(...art.hit,t-end+.10)
   }else if(t<19.45){
     title('Use your own rates','for labor and materials.',t-15.13)
     shot('rates',361,876,1,inside(t,16.1,18.85),true)
   }else if(t<24.1){
     title('Create a quote without','showing your costs.',t-19.45)
     shot('preview',361,876,1,inside(t,20.35,23.55),true)
   }else{
     title('What would you change','for your crew?',t-24.1)
     shot('scene',360,609,1-.022*inside(t,24.1,27.45))
     rect(59,1008,962,213,dark,18)
     rect(100,1051,9,128,yellow,1)
     autoText('I build custom estimating tools',143,1097,53,822,white,560,-1.7)
     autoText('for fence contractors.',143,1164,53,822,white,560,-1.7)
   }
   footer(t)
 }
 frames.forEach((t,i)=>{
   draw(t)
   tile.drawImage(canvas,i%4*300,Math.floor(i/4)*375,300,375)
 })
 const thumb=mont.toDataURL('image/png').split(',')[1]
 if(preview) return {thumb}
 let avcC,failed, packets=[]
 const samples=[]
 const enc=new VideoEncoder({
   output(chunk,info){
     if (info?.decoderConfig?.description) avcC=info.decoderConfig.description
     let packet=new Uint8Array(chunk.byteLength)
     chunk.copyTo(packet)
     packets.push(packet)
     samples.push({size:chunk.byteLength,key:chunk.type==='key',t:chunk.timestamp})
   },
   error(e){failed=e}
 })
 enc.configure({codec:'avc1.42002a',width:W,height:H,framerate:fps,bitrate:4800000,latencyMode:'realtime',avc:{format:'avc'}})
 const tick=i=>Math.round(i*1e6/fps)
 for(let i=0;i<seconds*fps;i++){
   if(failed) throw failed
   if(enc.encodeQueueSize>8) await enc.flush()
   draw(i/fps)
   const frame=new VideoFrame(canvas,{timestamp:tick(i),duration:tick(i+1)-tick(i)})
   enc.encode(frame,{keyFrame:i%(2*fps)===0||[116,215,341,454,584,723].includes(i)})
   frame.close()
 }
 await enc.flush(); enc.close()
 if(failed) throw failed
 const b64=arr=>new Promise(resolve=>{const rd=new FileReader();rd.onload=()=>resolve(rd.result.split(',')[1]); rd.readAsDataURL(new Blob(arr))})
 if (samples.length!==seconds*fps||samples.some((s,i)=>s.t!==tick(i)))throw Error('AVC frame order')
 return {packets:await b64(packets),avcC:await b64([avcC]),samples,thumb}
}
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
   const context=await browser.newContext({viewport:{width:480,height:1070},deviceScaleFactor:2.4,serviceWorkers:'block',reducedMotion:'reduce'})
   await context.route(/^https?:/i,r=>r.abort())
   const page=await context.newPage()
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.setDefaultTimeout(4000)
   const cached=process.argv.includes('cached')
   const data=cached?JSON.parse(fs.readFileSync(cache,'utf-8')):await capture(page)
   if(!cached) fs.writeFileSync(cache,JSON.stringify(data))
   await page.goto(url(target))
   const r=await page.evaluate(render,{data,width,height,fps,seconds,preview,mono,geist})
   fs.writeFileSync(montage, Buffer.from(r.thumb,'base64'))
   if(preview)return
   const avcC=Buffer.from(r.avcC,'base64')
   const [ftyp,moov]=mux(r.samples,avcC)
   const packets=Buffer.from(r.packets,'base64')
   const header=Buffer.alloc(8)
   header.writeUInt32BE(packets.length+8)
   header.write('mdat',4)
   fs.writeFileSync(output,Buffer.concat([ftyp,moov,header,packets]))
   await page.evaluate(async encoded=>{
     const buffer=Uint8Array.from(atob(encoded),v=>v.charCodeAt(0))
     const video=document.createElement('video')
     video.src=URL.createObjectURL(new Blob([buffer],{type:'video/mp4'}))
     video.muted=true
     document.body.replaceChildren(video)
   },fs.readFileSync(output).toString('base64'))
   await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2)
   const stats=await page.evaluate(async()=>{
      const v=document.querySelector('video');v.pause()
      const c=document.createElement('canvas');c.width=1200;c.height=1125
      const ctx=c.getContext('2d')
      for(const [i,t] of [.8,3.8,6.72,7.9,10.85,13.9,15.9,17.4,19.4,21.9,23.15,26.75].entries()){
        await new Promise((resolve,reject)=>{v.onseeked=resolve;v.onerror=reject;v.currentTime=t})
        await new Promise(done=>setTimeout(done,160));ctx.drawImage(v,i%4*300,Math.floor(i/4)*375,300,375)
      }
      return {duration:v.duration,w:v.videoWidth,h:v.videoHeight,proof:c.toDataURL('image/png').split(',')[1]}
   })
   fs.writeFileSync(path.join(__dirname,'clip-proof.png'),Buffer.from(stats.proof,'base64'))
   assert.deepEqual(errors,[])
   assert.equal(stats.w,width);assert.equal(stats.h,height);assert.equal(stats.duration,seconds)
   console.log('Verified',width,height,seconds,r.samples.length,fs.statSync(output).size)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

