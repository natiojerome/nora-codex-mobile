import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {getScreen} from './screens.mjs';
import {componentBoard,flowBoard,flowSpecs} from './boards.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const out=path.dirname(root);
const inventory=JSON.parse(await readFile(path.join(out,'inventaire.json'),'utf8'));
const screens=inventory.screens;
const screenMap=Object.fromEntries(screens.map(s=>[s.id,s]));
const require=createRequire(import.meta.url);
const {chromium}=require('/usr/lib/node_modules/playwright');
const css=await readFile(path.join(root,'tokens.css'),'utf8');
const wrap=(html,title)=>`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${css}</style></head><body>${html}</body></html>`;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/screen/')){const id=url.pathname.split('/').at(-1);const meta=screenMap[id];if(!meta){res.writeHead(404).end();return;}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(wrap(getScreen(meta).html,meta.title));}
  else if(url.pathname.startsWith('/component/')){const id=url.pathname.split('/').at(-1);const b=inventory.components.find(b=>b.id===id);res.setHeader('Content-Type','text/html; charset=utf-8');res.end(wrap(componentBoard(id,b.title),b.title));}
  else if(url.pathname.startsWith('/flow/')){const id=url.pathname.split('/').at(-1),spec=flowSpecs.find(s=>s.id===id);res.setHeader('Content-Type','text/html; charset=utf-8');res.end(wrap(flowBoard(spec,screenMap),spec.title));}
  else if(url.pathname.startsWith('/images/')){const name=path.basename(url.pathname);if(!/^S\d{3}\.png$/.test(name)){res.writeHead(400).end();return;}res.setHeader('Content-Type','image/png');res.end(await readFile(path.join(out,'ecrans',name)));}
  else if(url.pathname.includes('/assets/')){const name=path.basename(url.pathname);if(!['equipe.png','nora.png'].includes(name)){res.writeHead(404).end();return;}res.setHeader('Content-Type','image/png');res.end(await readFile(path.join(root,'assets',name)));}
  else res.writeHead(404).end();
 }catch(e){res.writeHead(500).end('Render error');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--renderer-process-limit=2']});
const context=await browser.newContext({deviceScaleFactor:2,locale:'fr-FR',reducedMotion:'reduce'});
await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
const page=await context.newPage();
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await mkdir(path.join(out,'ecrans'),{recursive:true});
await mkdir(path.join(out,'composants'),{recursive:true});
await mkdir(path.join(out,'parcours'),{recursive:true});
const verification=[];
const filter=process.env.NORA_RENDER_IDS?.split(',');
const target=screens.filter(s=>!filter||filter.includes(s.id));
try{
 for(const meta of target){
  const portraitTablet=['S103','S104'].includes(meta.id);
  const viewport=meta.format==='mobile'?{width:390,height:844}:meta.format==='tablet'?(portraitTablet?{width:768,height:1024}:{width:1024,height:768}):{width:1440,height:900};
  await page.setViewportSize(viewport);
  const response=await page.goto(`${origin}/screen/${meta.id}`,{waitUntil:'networkidle'});
  if(response.status()!==200)throw Error(`Failed screen ${meta.id}`);
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.complete?Promise.resolve():new Promise(r=>{i.onload=r;i.onerror=r;}))));
  const audit=await page.evaluate(()=>({viewport:{width:innerWidth,height:innerHeight},scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,images:[...document.images].map(i=>({loaded:i.complete&&i.naturalWidth>0,src:i.getAttribute('src')})),contentClipped:[...document.querySelectorAll('.content')].some(el=>el.scrollHeight>el.clientHeight+2),horizontalElements:[...document.querySelectorAll('button,input,select,textarea,.row,.card')].filter(e=>{const b=e.getBoundingClientRect();return b.left<-.5||b.right>innerWidth+.5}).map(e=>e.textContent.trim().slice(0,60)),primary:[...document.querySelectorAll('.footer .button,.voicecontrols button')].map(e=>{const b=e.getBoundingClientRect();return {label:e.textContent.trim(),width:b.width,height:b.height,withinViewport:b.top>=0&&b.bottom<=innerHeight};})}));
  if(audit.scrollWidth>viewport.width||audit.scrollHeight>viewport.height+2||audit.horizontalElements.length||audit.images.some(i=>!i.loaded))throw Error(`Geometry/image issue ${meta.id}: ${JSON.stringify(audit)}`);
  if(audit.primary.some(b=>!b.withinViewport))throw Error(`Primary action outside viewport ${meta.id}`);
  const output=path.join(out,'ecrans',`${meta.id}.png`);
  await page.screenshot({path:output,fullPage:false,animations:'disabled'});
  let continuation=null;
  if(meta.format==='mobile'){
   const scroll=await page.locator('.content').evaluateAll(els=>els.length?els[0].scrollHeight-els[0].clientHeight:0);
   if(scroll>2){
    await page.locator('.content').evaluate(el=>el.scrollTo(0,el.scrollHeight));
    continuation=`ecrans/${meta.id}-suite.png`;
    await page.screenshot({path:path.join(out,continuation),fullPage:false,animations:'disabled'});
   }
  }
  const bytes=await readFile(output);
  verification.push({id:meta.id,title:meta.title,format:meta.format,file:`ecrans/${meta.id}.png`,continuation,viewport,pixels:[viewport.width*2,viewport.height*2],sha256:createHash('sha256').update(bytes).digest('hex'),...audit});
  if(verification.length%12===0)console.log(`${verification.length}/${target.length} screens rendered`);
 }
 if(!filter||process.env.NORA_RENDER_BOARDS){
  for(const b of inventory.components){await page.setViewportSize({width:1240,height:1120});await page.goto(`${origin}/component/${b.id}`,{waitUntil:'networkidle'});await page.screenshot({path:path.join(out,'composants',`${b.id}.png`),fullPage:true});}
  for(const b of flowSpecs){await page.setViewportSize({width:1440,height:1120});await page.goto(`${origin}/flow/${b.id}`,{waitUntil:'networkidle'});await page.screenshot({path:path.join(out,'parcours',`${b.id}.png`),fullPage:true});}
 }
 if(errors.length)throw Error('Browser errors: '+errors.join('; '));
 const report={at:new Date().toISOString(),renderer:'Chromium / HTML-CSS components, static image production only',browserErrors:errors,externalRequestsBlocked:true,screenCount:verification.length,screens:verification};
 await writeFile(path.join(out,filter?'verification-echantillon.json':'verification-rendu.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({screens:verification.length,components:filter?0:inventory.components.length,flows:filter?0:flowSpecs.length,browserErrors:errors.length}));
}finally{await context.close();await browser.close();await new Promise(r=>server.close(r));}
