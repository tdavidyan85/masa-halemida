// the fractions test-prep unit: the maths is recomputed independently, every question can be typed and accepted,
// and the new pieces (number line, mixed/improper form, countdown to the test) behave.
// run from src/ after `npm run build`:  node tests/tfrac.js
const {chromium}=require('playwright');const path=require('path');
let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}else console.log('PASS',m)};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:800}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/^https?:\/\//,r=>r.abort());
await p.goto(require('url').pathToFileURL(path.join(__dirname,'..','deploy','fractions.min.html')).href);await p.waitForTimeout(700);
await p.evaluate(()=>{window.runTour=()=>{};document.querySelectorAll('#tour').forEach(e=>e.remove())});

// 1. independent maths: evaluate the written exercise and compare with the expected final answer
const math=await p.evaluate(()=>{const bad=[];let checked=0;
  const val=s=>{let t=s.replace(/<mx>\s*(\d+)\s+(\d+)\/(\d+)\s*<\/mx>/g,'($1+$2/$3)').replace(/<f>\s*(\d+)\/(\d+)\s*<\/f>/g,'($1/$2)').replace(/<\/?m>/g,'').replace(/×/g,'*').replace(/−/g,'-').replace(/:/g,'/');
    if(!/^[\d\s+\-*/().]+$/.test(t))return null;return Function('return '+t)()};
  const ansVal=a=>{const m=a.match(/^(?:(\d+) )?(\d+)\/(\d+)$/);return m?(+(m[1]||0))+m[2]/m[3]:+a};
  for(const [pool,items] of Object.entries(PK.pack.pools))for(const it of items){
    if(!it.visual)continue;
    for(let k=0;k<300;k++){const V=pkVars(it.vars),vis=pkSub(it.visual,V);
      if(vis.includes('___')){const [l,r]=vis.replace(/<\/?m>/g,'').split('___').map(val);const want=Math.abs(l-r)<1e-9?'eq':l<r?'lt':'gt';checked++;
        if(want!=it.answer)bad.push(`${it.id}: ${vis} expected ${want}, pack says ${it.answer}`);continue}
      const x=val(vis);if(x==null){bad.push(it.id+': cannot read '+vis);break}
      const last=it.type=='multi'?it.parts[it.parts.length-1]:it;const a=ansVal(pkSub(last.answer,V));checked++;
      if(Math.abs(x-a)>1e-9)bad.push(`${it.id}: ${vis} = ${x}, pack says ${pkSub(last.answer,V)}`)}}
  return {checked,bad:[...new Set(bad)].slice(0,10)}});
ok(math.bad.length==0&&math.checked>5000,`maths of ${math.checked} generated exercises matches ${math.bad.join(' | ')}`);

// 2. story and part-of-quantity: recompute from the numbers
const story=await p.evaluate(()=>{const bad=[];const f=s=>{const m=s.match(/(?:(\d+) )?(\d+)\/(\d+)/);return m?(+(m[1]||0))+m[2]/m[3]:+s};
  for(let k=0;k<300;k++){for(const it of [...PK.pack.pools.story,...PK.pack.pools.partof]){const V=pkVars(it.vars),last=it.type=='multi'?it.parts[it.parts.length-1]:it,a=f(pkSub(last.answer,V));
    const want={h1:()=>V.d*V.u/V.d,h2:()=>V.d*V.u*V.a/V.d,y1:()=>V.d*V.u*V.a/V.d,y2:()=>V.d*V.u-V.d*V.u*V.a/V.d,y3:()=>(V.a+V.b)/V.d,y4:()=>1-(V.a+V.b)/V.d,y5:()=>V.n/V.d}[it.id]();
    if(!(want>0)||Math.abs(want-a)>1e-9)bad.push(`${it.id}: want ${want} got ${a}`)}}
  return [...new Set(bad)].slice(0,8)});
ok(story.length==0,'word problems and parts of a quantity are right '+story.join(' | '));

// 3. every question of every skill renders clean text, and the expected answer can be typed and is accepted
const typed=await p.evaluate(()=>{const bad=[];let parts=0;
  for(const s of Object.keys(PK.skills))for(let k=0;k<150;k++){const q=G['pk_'+s]();
    const all=[q.text,q.visual,...q.parts.flatMap(x=>[x.prompt||'',x.hint||'',...(x.steps||[]).map(t=>t.t)])].join(' ');
    // unrendered template or markup: NaN, undefined, {a}, {=…}, an escaped <f> tag, or a lone "?" from a failed calculation
    const dirty=all.match(/NaN|undefined|\{[=a-z]|&lt;\/?(f|mx|m|en)&gt;|>\?</);if(dirty)bad.push(s+': dirty text '+all.slice(Math.max(0,dirty.index-30),dirty.index+40));
    for(const pt of q.parts){parts++;
      if(pt.kind=='choice'){const o=pt.options.filter(x=>x.val==pt.answer);if(o.length!=1)bad.push(s+': right option count '+o.length);if(new Set(pt.options.map(x=>x.html)).size!=pt.options.length)bad.push(s+': duplicate options')}
      if(pt.kind=='frac'){const m=String(pt.answer).match(/^(?:(\d+) )?(\d+)\/(\d+)$/);if(!m){bad.push(s+': bad fraction answer '+pt.answer);continue}
        const [w,a,d]=[m[1]||'',m[2],m[3]];if(!(+d>0&&+a>=0))bad.push(s+': '+pt.answer);if(w&&!needW(pt))bad.push(s+': no whole box for '+pt.answer);if([w,a,d].some(x=>x.length>3))bad.push(s+': too long')}
      if(pt.kind=='num'&&!Number.isInteger(+pt.answer))bad.push(s+': number answer '+pt.answer)}}
  return {parts,bad:[...new Set(bad)].slice(0,10)}});
ok(typed.bad.length==0,`${typed.parts} question parts are clean and answerable ${typed.bad.join(' | ')}`);

// 4. form of the answer, through the real keypad
const open=async(g,ix)=>{await p.evaluate(([g,ix])=>{SS={mode:'gen',topic:TOPIC_OF[g],items:[{g,p:{ix}}],idx:0,results:[],starsAt:0,requeued:0};nextQ()},[g,ix]);await p.waitForTimeout(250)};
const type=async(w,a,d)=>{for(const [box,v] of [['w',w],['n',a],['d',d]]){if(v==='')continue;await p.click(`.fbox[data-b="${box}"]`);for(const c of String(v))await p.click(`#view .key[data-k="${c}"]`)}await p.click('#view .key[data-k="ok"]');await p.waitForTimeout(200)};
const state=()=>p.evaluate(()=>({right:!!SS.locked||SS.results.length>0,wrong:!!SS.wrongAny,ans:SS.q.parts[SS.part].answer}));
await open('pk_toimproper',0);ok(await p.locator('.fbox.w').count()==0,'improper form: there is no whole box');
let s=await state();let [a,d]=s.ans.split('/');await type('',a,d);s=await state();ok(s.right&&!s.wrong,'improper form: the right fraction is accepted');
await open('pk_readline',1);s=await state();let m=s.ans.match(/(\d+) (\d+)\/(\d+)/);
await type('',+m[1]*+m[3]+ +m[2],m[3]);s=await state();ok(s.wrong,'mixed form: the same value as an improper fraction is not accepted');
await open('pk_readline',1);s=await state();m=s.ans.match(/(\d+) (\d+)\/(\d+)/);await type(m[1],m[2],m[3]);s=await state();ok(s.right&&!s.wrong,'mixed form: the mixed number is accepted');

// 5. number line
await open('pk_place',1);const pt=await p.evaluate(()=>({d:SS.q.parts[0].d}));
await p.click('#bdOk');ok(!(await p.evaluate(()=>SS.wrongAny)),'number line: checking with no point chosen is not a mistake');
const right=pt.d.at-pt.d.from*pt.d.den,wrongI=right==0?1:right-1;
await p.click(`.bd-tick[data-i="${wrongI}"]`);await p.click('#bdOk');await p.waitForTimeout(150);ok(await p.evaluate(()=>SS.wrongAny),'number line: a wrong point is a mistake');
await p.waitForTimeout(1300);await p.focus(`.bd-tick[data-i="${right}"]`);await p.keyboard.press('Enter');await p.click('#bdOk');await p.waitForTimeout(300);
ok(await p.evaluate(()=>SS.locked||SS.results.length>0),'number line: the right point (by keyboard) is accepted');
const w=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok(w<=0,'no sideways scroll on a phone: '+w);

// 6. countdown to the test
const line=await p.evaluate(()=>{const R=Date;const at=(y,m,dd)=>{window.Date=class extends R{constructor(...a){a.length?super(...a):super(y,m-1,dd,10)}};const t=testLine().replace(/<[^>]+>/g,'');window.Date=R;return t};
  return [at(2026,12,5),at(2026,12,14),at(2026,12,15),at(2026,12,16)]});
ok(/עוד 10 ימים/.test(line[0])&&/מחר/.test(line[1])&&/היום/.test(line[2])&&line[3]==='','countdown: '+JSON.stringify(line));

// 7. the three practice exams: all questions build, same questions every time
const ex=await p.evaluate(()=>[1,2,3].map(id=>{const a=examItems(id),txt=()=>a.map(x=>{const q=makeQ(x.g,x.p,x.seed);return q.text+q.visual+q.parts.map(z=>z.answer).join()}).join('|');return {n:a.length,same:txt()==txt()}}));
ok(ex.every(x=>x.n==14&&x.same),'three exams of 14 questions, stable: '+JSON.stringify(ex));
ok(errs.length==0,'no page errors '+errs.join(';'));
await b.close();console.log(fails?`✗ tfrac: ${fails} of ${n} failed`:`✓ tfrac: all ${n} checks passed`);process.exit(fails?1:0)})();
