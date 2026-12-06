// the parents' tracking screen: what the child did day by day and where he needs strengthening.
// Data comes only from the device; answering a question writes the per-day / per-skill log it reads.
// run from src/ after `npm run build`:  node tests/ttrack.js
const {chromium}=require('playwright');const path=require('path');
let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}else console.log('PASS',m)};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:800}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/^https?:\/\//,r=>r.abort());
await p.goto(require('url').pathToFileURL(path.join(__dirname,'..','deploy','fractions.min.html')).href);await p.waitForTimeout(700);
await p.evaluate(()=>{window.runTour=()=>{};document.querySelectorAll('#tour').forEach(e=>e.remove());window._parentOK=true});

// 1. answering a question writes the per-day, per-topic log and the last results of the skill
const w=await p.evaluate(()=>{ST.dlog={};ST.genStats={};ST.daily={};clearSession();const g=TOPIC_GENS[TOPICS[0].id][0];
  SS={mode:'gen',topic:TOPIC_OF[g],items:[{g}],idx:0,results:[],starsAt:0,requeued:0};nextQ();finishQ(true,'x');finishQ(false,'y');
  const t=TOPIC_OF[g];return {t,dl:ST.dlog[today()]&&ST.dlog[today()][t],gs:ST.genStats[g],g}});
ok(w.dl&&w.dl.n==2&&w.dl.first==1&&w.gs.r=='10'&&w.gs.last,'two answers are logged per day, per topic and per skill '+JSON.stringify(w));

// 2. old logs are trimmed
const trim=await p.evaluate(()=>{ST.dlog={};for(let i=0;i<45;i++){const d=new Date();d.setDate(d.getDate()-i);ST.dlog[`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`]={x:{n:1,first:1}}}
  const g=TOPIC_GENS[TOPICS[0].id][0];SS={mode:'gen',topic:TOPIC_OF[g],items:[{g}],idx:0,results:[],starsAt:0,requeued:0};nextQ();finishQ(true,'x');return Object.keys(ST.dlog).length});
ok(trim<=31,'the daily log keeps about a month '+trim);

// 3. the screen: seeded data shows the week, the strip, topics and weak skills, with practice buttons
await p.evaluate(()=>{clearSession();const D={},DL={};const g0=TOPIC_GENS[TOPICS[0].id][0],g1=TOPIC_GENS[TOPICS[1].id][0];
  for(const i of [0,1,2,4,8,9]){const d=new Date();d.setDate(d.getDate()-i);const k=`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;D[k]={n:10+i,first:5+i%3};DL[k]={[TOPICS[0].id]:{n:6,first:5},[TOPICS[1].id]:{n:4+i,first:1}}}
  ST.daily=D;ST.dlog=DL;ST.stats={};ST.stats[TOPICS[0].id]={n:30,first:27,ok:30};ST.stats[TOPICS[1].id]={n:20,first:6,ok:20};
  ST.genStats={[g1]:{n:8,first:2,r:'00100101',last:'x'}};ST.flog=[{d:'1-1-1',g:g1,r:'q',s:'<b>שלב</b>',gv:'3/4',ex:'5/4'}];ST.weak={};
  parentReal()});
await p.waitForTimeout(150);
await p.click('#trk');await p.waitForTimeout(150);
const t=await p.evaluate(()=>({txt:document.getElementById('view').innerText,bars:document.querySelectorAll('.strip>div').length,go:document.querySelectorAll('.trkgo').length,weak:document.querySelectorAll('.trend').length,html:document.getElementById('view').innerHTML}));
ok(/מעקב/.test(t.txt)&&/ימי תרגול בשבוע האחרון/.test(t.txt)&&/מה הוא עשה/.test(t.txt)&&/איפה צריך חיזוק/.test(t.txt),'the tracking screen has its sections');
ok(t.bars==14,'the strip shows 14 days '+t.bars);
ok(/צריך חיזוק/.test(t.txt)&&/חזק/.test(t.txt),'topics are marked strong / needs strengthening');
ok(t.weak==1&&t.go>=3,'a weak skill is listed with its last results and a practice button '+t.weak+'/'+t.go);
ok(!/<b>שלב<\/b>/.test(t.html),'failed-step text is escaped');

// 4. practice buttons start a session; back returns to the parent corner
const go=await p.evaluate(()=>{document.querySelector('.trkgo[data-g]').click();return {mode:SS&&SS.mode,gen:SS&&SS.genFocus}});
ok(go.mode=='gen'&&!!go.gen,'"לתרגל" next to a skill starts practice of that skill '+JSON.stringify(go));
await p.evaluate(()=>{clearSession();parentReal()});await p.click('#trk');await p.click('#back');await p.waitForTimeout(100);
ok(await p.evaluate(()=>/פינת ההורים/.test(document.getElementById('view').innerText)),'back returns to the parent corner');

// 4b. readiness for the class test: days left, how many topics are strong, what to strengthen first
const rd=await p.evaluate(()=>{const d=new Date();d.setDate(d.getDate()+9);CFG.testDate=d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
  ST.stats={};ST.stats[TOPICS[0].id]={n:30,first:27,ok:30};ST.stats[TOPICS[1].id]={n:20,first:6,ok:20};parentTrack();return document.getElementById('view').innerText});
ok(/מוכנות למבחן/.test(rd)&&/עוד 9 ימים למבחן/.test(rd)&&/נושאים חזקים/.test(rd)&&/כדאי להתחיל ב/.test(rd)&&/10 עד 15 דקות/.test(rd),'readiness for the test: days left, strong topics, where to start, daily dose');

// 4c. the printable summary page opens, has its nine boxes and fits a phone
const sp=await ctx.newPage();await sp.setViewportSize({width:390,height:800});await sp.goto(require('url').pathToFileURL(path.join(__dirname,'..','..','summary-fractions.html')).href);
const sm=await sp.evaluate(()=>({h:document.querySelector('h1').innerText,boxes:document.querySelectorAll('.box').length,over:document.documentElement.scrollWidth-innerWidth,fr:document.querySelectorAll('.fr').length}));
ok(/שברים/.test(sm.h)&&sm.boxes==9&&sm.over<=1&&sm.fr>=20,'the printable summary has 9 boxes with written fractions and fits a phone '+JSON.stringify(sm));

// 4d. moving the progress to another device: an explicit button that shares a personal link and says it replaces the other device
const xf=await p.evaluate(async()=>{window._opened=null;window.open=u=>{window._opened=u;return null};Object.defineProperty(navigator,'share',{value:undefined,configurable:true});
  window._parentOK=true;parentReal();const note=document.getElementById('view').innerText.includes('מחליף');document.getElementById('xfer').click();await new Promise(r=>setTimeout(r,800));return {u:window._opened,note}});
const xu=decodeURIComponent(xf.u||'');
ok(xf.note&&/#save=/.test(xu)&&/מחליף/.test(xu),'the "move progress to another device" button builds a personal link and warns that it replaces what is there');

// 5. an empty child: no crash, friendly text
const empty=await p.evaluate(()=>{ST.daily={};ST.dlog={};ST.genStats={};ST.flog=[];ST.stats={};parentTrack();return document.getElementById('view').innerText});
ok(/עוד אין תרגול/.test(empty)&&/כל הכבוד/.test(empty),'a new child sees a friendly empty state');
ok(errs.length==0,'no page errors '+errs.join(';'));
await b.close();console.log(fails?`✗ ttrack: ${fails} of ${n} failed`:`✓ ttrack: all ${n} checks passed`);process.exit(fails?1:0)})();
