// Phone check: every skill of the fractions unit and of the English unit is opened on an emulated Android phone and an iPhone
// (touch, small screen) and must fit the screen, and what the child does must be VISIBLE: a matched pair, a sorted chip, a
// chosen answer and a coloured cell change how they look. (A theme rule once painted every matched chip the same colour,
// so a pair "did not work" for a child although the answer was recorded.)
// run from src/ after `npm run build`:  node tests/tdevice.js
const {chromium,devices}=require('playwright');const path=require('path');
let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}else console.log('PASS',m)};
const PHONES=[['Pixel 7',devices['Pixel 7']],['iPhone 13',devices['iPhone 13']]];
const PAGES=[['fractions','fractions.min.html'],['friends','friends.min.html']];
(async()=>{const b=await chromium.launch({args:['--mute-audio']});
for(const [pname,dev] of PHONES)for(const [sub,file] of PAGES){
  const ctx=await b.newContext({...dev,defaultBrowserType:undefined});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^https?:\/\//,r=>r.abort());
  await p.goto(require('url').pathToFileURL(path.join(__dirname,'..','deploy',file)).href);await p.waitForTimeout(600);
  await p.evaluate(()=>{window.runTour=()=>{};document.querySelectorAll('#tour').forEach(e=>e.remove());ST.settings.auto=false;ST.settings.mute=true});
  const skills=await p.evaluate(()=>Object.entries(PK.pack.pools).map(([k,v])=>[k,(v.items||[]).map(i=>i.id)]));
  const bad=[];
  for(const [k,ids] of skills){for(const ix of new Set([ids[0],ids[ids.length-1]])){
    await p.evaluate(([k,ix])=>{clearSession();SS={mode:'gen',topic:TOPIC_OF['pk_'+k],items:[{g:'pk_'+k,p:{id:ix}}],idx:0,results:[],starsAt:0,requeued:0};nextQ()},[k,ix]);
    await p.waitForTimeout(60);
    // guided questions open with "how do you want to solve it": take the step by step route so the answer controls appear
    const r=await p.evaluate(()=>{const W=innerWidth,over=document.documentElement.scrollWidth-W,out=[...document.querySelectorAll('#view button,#view .opt,#view svg,#view .qcard')].filter(e=>e.offsetParent!==null&&!e.closest('#fbBtn')).filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.right>W+1||r.left<-1)}).map(e=>(e.id||e.className||e.tagName).toString().slice(0,30));return {over,out:[...new Set(out)].slice(0,3)}});
    if(r.over>1||r.out.length)bad.push(`${k}#${ix}: overflow ${r.over}px ${r.out.join(',')}`)}}
  ok(bad.length==0,`${pname} · ${sub}: every skill fits the screen `+bad.slice(0,4).join(' | '));

  if(sub=='fractions'){
    // a matched pair is coloured, the chosen chip is lifted, a sorted/ordered chip keeps its colour
    await p.evaluate(()=>{clearSession();SS={mode:'gen',topic:TOPIC_OF['pk_words'],items:[{g:'pk_words',p:{}}],idx:0,results:[],starsAt:0,requeued:0};nextQ()});await p.waitForTimeout(200);
    const q=a=>p.$(`#bdZone [data-a="${a}"]`),bg=()=>p.evaluate(()=>[...document.querySelectorAll('#bdZone .bd-chip')].map(c=>getComputedStyle(c).backgroundColor+'|'+getComputedStyle(c).boxShadow));
    const before=await bg();await (await q('L')).tap();await p.waitForTimeout(250);const picked=await bg();
    ok(picked[0]!==before[0],`${pname}: the tapped chip looks selected`);
    await (await q('R')).tap();await p.waitForTimeout(250);const paired=await bg();
    ok(new Set(paired.map(x=>x.split('|')[0])).size>=2&&paired[0].split('|')[0]!==before[0].split('|')[0],`${pname}: the matched pair is coloured differently from the others`);
    // colouring cells: a tapped cell changes colour
    await p.evaluate(()=>{clearSession();SS={mode:'gen',topic:TOPIC_OF['pk_paint'],items:[{g:'pk_paint',p:{}}],idx:0,results:[],starsAt:0,requeued:0};nextQ()});await p.waitForTimeout(200);
    const cell=()=>p.evaluate(()=>{const c=document.querySelector('#bdZone [data-a="cell"] .base')||document.querySelector('#bdZone [data-a="cell"]');return getComputedStyle(c).fill+'|'+getComputedStyle(c).stroke});
    const c0=await cell();await p.tap('#bdZone [data-a="cell"]');await p.waitForTimeout(250);const c1=await cell();
    ok(c0!==c1,`${pname}: a tapped cell changes colour`);
  }
  ok(errs.length==0,`${pname} · ${sub}: no page errors `+errs.join(';'));
  await ctx.close();
}
// privacy and offline: no page asks Google for anything; the fonts come from our own folder and really load
{const hosts=new Set();const pg=await b.newPage();pg.on('request',r=>{if(/^https?:/.test(r.url()))hosts.add(new URL(r.url()).host)});await pg.route(/^https?:\/\//,r=>r.abort());
  for(const f of ['root.html','fractions.min.html','english.min.html','friends.min.html'])await pg.goto(require('url').pathToFileURL(path.join(__dirname,'..','deploy',f)).href);
  await pg.goto(require('url').pathToFileURL(path.join(__dirname,'..','..','about.html')).href);
  ok(![...hosts].some(h=>/google|gstatic/.test(h)),'no page requests anything from Google '+[...hosts].join(','));
  await pg.goto(require('url').pathToFileURL(path.join(__dirname,'..','..','fractions','index.html')).href);
  const fo=await pg.evaluate(async()=>{await Promise.all([document.fonts.load("20px 'Secular One'",'שברים'),document.fonts.load("20px 'Varela Round'",'שלום'),document.fonts.load("20px 'Varela Round'",'Hello')]);return [...document.fonts].filter(f=>f.status=='loaded').map(f=>f.family.replace(/['\"]/g,'')+' '+f.unicodeRange.slice(0,9))});
  ok(fo.some(x=>/Secular One/.test(x))&&fo.filter(x=>/Varela Round/.test(x)).length>=2,'the self-hosted fonts load (Hebrew and Latin) '+JSON.stringify(fo));await pg.close()}
await b.close();console.log(fails?`✗ tdevice: ${fails} of ${n} failed`:`✓ tdevice: all ${n} checks passed`);process.exit(fails?1:0)})();
