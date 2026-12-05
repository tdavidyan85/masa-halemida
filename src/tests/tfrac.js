// the fractions test-prep unit: the maths is recomputed independently, every question can be typed and accepted,
// and the new pieces (number line, mixed/improper form, countdown to the test) behave.
// run from src/ after `npm run build`:  node tests/tfrac.js
const {chromium}=require('playwright');const path=require('path');
let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}else console.log('PASS',m)};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:800}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/^https?:\/\//,r=>r.abort());
await p.goto(require('url').pathToFileURL(path.join(__dirname,'..','deploy','fractions.min.html')).href);await p.waitForTimeout(700);
await p.evaluate(()=>{window.runTour=()=>{};document.querySelectorAll('#tour').forEach(e=>e.remove())});

// 1. independent maths: evaluate the written exercise and compare with the expected answer
//    (a "?" is filled with the answer and both sides must then agree; "___" is the comparison sign)
const math=await p.evaluate(()=>{const bad=[];let checked=0;
  const num=t=>{t=t.replace(/<\/?m>/g,'').replace(/×/g,'*').replace(/−/g,'-').replace(/:/g,'/');if(!/^[\d\s+\-*\/().]+$/.test(t))return null;return Function('return '+t)()};
  const fr=s=>s.replace(/<mx>\s*(\d+)\s+(\d+)\/(\d+)\s*<\/mx>/g,'($1+$2/$3)').replace(/<f>\s*(\d+)\/(\d+)\s*<\/f>/g,'($1/$2)');
  const ansVal=a=>{const m=String(a).match(/^(?:(\d+) )?(\d+)\/(\d+)$/);return m?(+(m[1]||0))+m[2]/m[3]:+a};
  const sign=a=>a=='gt'||/גדול/.test(a)?'gt':a=='lt'||/קטן/.test(a)?'lt':'eq';
  for(const [pool,items] of Object.entries(PK.pack.pools))for(const it of items){
    if(!it.visual)continue;
    for(let k=0;k<300;k++){const V=pkVars(it.vars);let vis=pkSub(it.visual,V);
      const first=it.type=='multi'?it.parts[0]:it,last=it.type=='multi'?it.parts[it.parts.length-1]:it;
      if(first.answer=='yes'||first.answer=='no'){const m=fr(vis.replace(/<\/?m>/g,'')).match(/^(.*?)\s([<>=])\s(.*)$/),l=num(m[1]),r=num(m[3]);checked++;
        const holds=m[2]=='='?Math.abs(l-r)<1e-9:m[2]=='<'?l<r-1e-9:l>r+1e-9;if(holds!=(first.answer=='yes'))bad.push(it.id+': '+vis+' marked '+first.answer);continue}
      if(vis.includes('___')){const [l,r]=vis.replace(/<\/?m>/g,'').split('___').map(x=>num(fr(x)));const want=Math.abs(l-r)<1e-9?'eq':l<r?'lt':'gt';checked++;
        if(want!=sign(pkSub(first.answer,V)))bad.push(it.id+': '+vis+' expected '+want);continue}
      const A=last.answer!=null?pkSub(last.answer,V):String(last.accept.example);
      if(vis.includes('?')){const a=A;vis=vis.replace('<f>?/',()=>'<f>'+a+'/').replace('/?</f>','/'+a+'</f>');if(vis.includes('?'))vis=vis.replace('?',()=>'('+ansVal(a)+')');
        const t=fr(vis.replace(/<\/?m>/g,'')),op=t.includes('>')?'>':'=',[l,r]=t.split(op).map(num);checked++;
        if(l==null||r==null||(op=='='?Math.abs(l-r)>1e-9:!(l>r+1e-9)))bad.push(it.id+': '+vis+' does not hold ('+l+' '+op+' '+r+')');continue}
      const x=num(fr(vis));if(x==null){bad.push(it.id+': cannot read '+vis);break}
      checked++;if(Math.abs(x-ansVal(A))>1e-9)bad.push(it.id+': '+vis+' = '+x+', pack says '+A)}}
  return {checked,bad:[...new Set(bad)].slice(0,10)}});
ok(math.bad.length==0&&math.checked>9000,'maths of '+math.checked+' generated exercises matches '+math.bad.join(' | '));

// 2. story and part-of-quantity: recompute from the numbers
const story=await p.evaluate(()=>{const bad=[];const f=s=>{const m=s.match(/(?:(\d+) )?(\d+)\/(\d+)/);return m?(+(m[1]||0))+m[2]/m[3]:+s};
  for(let k=0;k<300;k++){for(const it of [...PK.pack.pools.story,...PK.pack.pools.partof]){const V=pkVars(it.vars),last=it.type=='multi'?it.parts[it.parts.length-1]:it,a=f(pkSub(last.answer,V));
    const want={h1:()=>V.d*V.u/V.d,h2:()=>V.d*V.u*V.a/V.d,y1:()=>V.d*V.u*V.a/V.d,y2:()=>V.d*V.u-V.d*V.u*V.a/V.d,y3:()=>(V.a+V.b)/V.d,y4:()=>1-(V.a+V.b)/V.d,y5:()=>V.n/V.d}[it.id]();
    if(!(want>0)||Math.abs(want-a)>1e-9)bad.push(`${it.id}: want ${want} got ${a}`)}}
  return [...new Set(bad)].slice(0,8)});
ok(story.length==0,'word problems and parts of a quantity are right '+story.join(' | '));

// 2b. the collection-style items, recomputed from their numbers
const more=await p.evaluate(()=>{const bad=[];let n=0;const P=PK.pack.pools,val=a=>keyVal(String(a));
  const item=id=>Object.values(P).flat().find(x=>x.id==id);
  const part=(it,i)=>it.type=='multi'?it.parts[i]:it;
  const want={sp1:V=>[V.u],sp2:V=>[V.a*V.u],sr1:V=>[V.u/(V.d*V.u)],sr2:V=>[V.k/V.n],rf1:V=>[V.k/8],rf2:V=>[V.k/6],
    wo1:V=>[V.q*2/(V.q*2)*V.q*2],wo2:V=>[V.d],xp1:V=>[V.m],xp2:V=>[V.d*V.m],mz1:V=>[(V.w+V.r/V.d)/(1/V.d)],mz2:V=>[V.p*0.5/0.25,V.p*1.5/0.25],
    mz3:V=>[V.n/6,V.n/5,V.n-V.n/6-V.n/5],mz4:V=>[(1-1/2)/V.n],mz5:V=>[V.n*3/4,V.n*3/4+1/4],mz6:V=>[(V.w+1+1/4)-(V.w+1/2),750],mz8:V=>[(1/2)/(1/V.d)],mz9:V=>[V.n/5,(V.n-V.n/5)/(V.n/5)],un3:()=>[12],un4:V=>[V.a*4]};
  for(let k=0;k<200;k++)for(const [id,f] of Object.entries(want)){const it=item(id);if(!it){bad.push('no item '+id);continue}const V=pkVars(it.vars),exp=f(V);n++;
    exp.forEach((x,i)=>{const raw=part(it,i),key=raw.answer!=null?'answer':raw.count!=null?'count':'at';const got=val(pkSub(raw[key],V));if(Math.abs(got-x)>1e-9)bad.push(id+'#'+i+': want '+x+' got '+got)})}
  // the bar pictures: exactly one option shows the asked fraction
  for(const [id,target] of [['pf1',3/4],['pf2',2/3]]){const it=item(id),right=it.options.filter(o=>Math.abs(o.fig.bar.on/o.fig.bar.parts-target)<1e-9);if(right.length!=1||right[0].v!=it.answer)bad.push(id+': correct pictures '+right.map(o=>o.v))}
  // "biggest / smallest" and "between"
  for(let k=0;k<200;k++){for(const id of ['bg1','bg2','bg3']){const it=item(id),V=pkVars(it.vars),o=it.options.map(x=>{const m=pkSub(x,V).match(/(\d+)\/(\d+)/);return m[1]/m[2]}),best=id=='bg3'?Math.min(...o):Math.max(...o),m=pkSub(it.answer,V).match(/(\d+)\/(\d+)/);if(Math.abs(m[1]/m[2]-best)>1e-9)bad.push(id+': wrong extreme')}
    const b=item('bt1'),V=pkVars(b.vars),x=(V.w*V.d+V.r)/V.d,m=pkSub(b.answer,V).match(/(\d+) ל-(\d+)/);if(!(x>+m[1]&&x<+m[2]))bad.push('bt1: '+x+' not in '+m[0]);
    // "write a fraction": the example is accepted, the borders are not
    for(const id of ['sm1','sm2']){const it=item(id),V=pkVars(it.vars),pt=pkPart(it,V),ex=pkSub(it.answer,V),lo=pkSub(it.accept.min,V),hi=pkSub(it.accept.max,V),asTyped=v=>v.includes('/')?'0 '+v:v+' 0/1';
      if(!pt.accept('0 '+ex))bad.push(id+': example rejected');if(pt.accept(asTyped(lo))||pt.accept(asTyped(hi)))bad.push(id+': a border value accepted')}
    const t=item('tk1'),W=pkVars(t.vars);if(!((W.q+1)/(4*W.q)>1/4))bad.push('tk1')}
  return {n,bad:[...new Set(bad)].slice(0,10)}});
ok(more.bad.length==0,'collection-style items recomputed ('+more.n+') '+more.bad.join(' | '));

// 2c. the school practice sheet types: who am I, how many in a whole, odd picture, picture to mixed number
const sheet=await p.evaluate(()=>{const bad=[];const P=PK.pack.pools,val=o=>(o.bar||o.pie).on/(o.bar||o.pie).parts;
  for(const it of P.oddfig){const v=it.options.map(o=>val(o.fig)),odd=it.options.filter((o,i)=>v.filter(x=>Math.abs(x-v[i])<1e-9).length==1);if(odd.length!=1||odd[0].v!=it.answer)bad.push(it.id+': odd picture '+odd.map(o=>o.v))}
  for(let k=0;k<200;k++){
    const wa=P.whoami[2],V=pkVars(wa.vars),pt=pkPart(wa,V);if(pkSub(wa.answer,V)!==V.n+'/'+2*V.n)bad.push('wa3');
    if(!pt.accept('0 '+V.n+'/'+2*V.n)||pt.accept('0 1/2')&&V.n!=1)bad.push('who am I: an equal but different fraction accepted for '+V.n);
    for(const it of P.figmixed){const W=pkVars(it.vars),on=+pkSub(it.fig.pie.on,W),parts=+pkSub(it.fig.pie.parts,W),wholes=+pkSub(it.fig.pie.wholes,W);
      if(keyVal(pkSub(it.parts[0].answer,W))!==on/parts||Math.abs(keyVal(pkSub(it.parts[1].answer,W))-on/parts)>1e-9||on>parts*wholes)bad.push(it.id+': picture '+on+'/'+parts)}
    const w5=P.wholes[4],U=pkVars(w5.vars);if(pkCalc(pkSub(w5.answer,U).replace(/^=/,''),U)!=5*U.w)bad.push('wh5')}
  return [...new Set(bad)].slice(0,8)});
ok(sheet.length==0,'practice-sheet question types are right '+sheet.join(' | '));

// 3. every question of every skill renders clean text, and the expected answer can be typed and is accepted
const typed=await p.evaluate(()=>{const bad=[];let parts=0;
  for(const s of Object.keys(PK.skills))for(let k=0;k<150;k++){const q=G['pk_'+s]();
    let all=[q.text,q.visual,...q.parts.flatMap(x=>[x.prompt||'',x.hint||'',...(x.steps||[]).map(t=>t.t)])].join(' ');
    all=all.replace(/<i class="qbox">\?<\/i>/g,'box'); // the empty box the child completes is not an error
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
await p.waitForTimeout(1200);// the wrong answer clears its boxes after a moment
await open('pk_readline',1);s=await state();m=s.ans.match(/(\d+) (\d+)\/(\d+)/);await type(m[1],m[2],m[3]);s=await state();ok(s.right&&!s.wrong,'mixed form: the mixed number is accepted');

// 5. number line
await open('pk_place',1);const pt=await p.evaluate(()=>({d:SS.q.parts[0].d}));
await p.click('#bdOk');ok(!(await p.evaluate(()=>SS.wrongAny)),'number line: checking with no point chosen is not a mistake');
const right=pt.d.at-pt.d.from*pt.d.den,wrongI=right==0?1:right-1;
await p.click(`.bd-tick[data-i="${wrongI}"]`);await p.click('#bdOk');await p.waitForTimeout(150);ok(await p.evaluate(()=>SS.wrongAny),'number line: a wrong point is a mistake');
await p.waitForTimeout(1300);await p.focus(`.bd-tick[data-i="${right}"]`);await p.keyboard.press('Enter');await p.click('#bdOk');await p.waitForTimeout(300);
ok(await p.evaluate(()=>SS.locked||SS.results.length>0),'number line: the right point (by keyboard) is accepted');
const w=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok(w<=0,'no sideways scroll on a phone: '+w);

// reading aloud: vowels are added to the spoken words only, with their prefixes
const say=await p.evaluate(()=>({a:speechText('איזה שבר צבוע? בשלם אחד יש כמה רבעים? הַשֶּׁבֶר והמכנה'),b:speechText('משברים ושלמה')}));
ok(say.a.includes('שֶׁבֶר צבוע')&&say.a.includes('בשָׁלֵם')&&say.a.includes('רְבָעִים')&&say.a.includes('והמְכַנֶּה')&&say.b=='משְׁבָרִים ושלמה','spoken maths words get vowels: '+say.a+' | '+say.b);

// 6. countdown to the test
const line=await p.evaluate(()=>{const R=Date;const at=(y,m,dd)=>{window.Date=class extends R{constructor(...a){a.length?super(...a):super(y,m-1,dd,10)}};const t=testLine().replace(/<[^>]+>/g,'');window.Date=R;return t};
  return [at(2026,12,5),at(2026,12,14),at(2026,12,15),at(2026,12,16)]});
ok(/עוד 10 ימים/.test(line[0])&&/מחר/.test(line[1])&&/היום/.test(line[2])&&line[3]==='','countdown: '+JSON.stringify(line));

// 7. the three practice exams: all questions build, same questions every time
const ex=await p.evaluate(()=>[1,2,3,4].map(id=>{const a=examItems(id),txt=()=>a.map(x=>{const q=makeQ(x.g,x.p,x.seed);return q.text+q.visual+q.parts.map(z=>z.answer).join()}).join('|');return {n:a.length,same:txt()==txt()}}));
ok(ex.length==4&&ex[3].n==18&&ex.slice(0,3).every(x=>x.n==14)&&ex.every(x=>x.same),'four exams (14,14,14,18), stable: '+JSON.stringify(ex));
// 8. every written explanation can really appear: some draw gives a WRONG answer that brings up exactly that text
const mk=await p.evaluate(()=>{const dead=[];let total=0;
  const typed=(it,s)=>{if(it.type!='fraction')return s;const k=pkFracKey(s);if(k==null)return null;const [w,a,d]=k.split(' ');return w+' '+a+'/'+d};
  const right=(pt,v)=>{if(pt.accept)return pt.accept(v);if(pt.kind=='frac'){const [w,f]=v.split(' '),[a,d]=f.split('/').map(Number);return Math.abs(keyVal(v)-keyVal(pt.answer))<1e-9&&(!pt.proper||a<d)&&(!pt.improper||!+w)}
    if(pt.kind=='num')return Number(v)==Number(pt.answer);return v==pt.answer};
  for(const [pool,items] of Object.entries(PK.pack.pools))for(const it of items){const list=it.type=='multi'?it.parts:[it];
    list.forEach((raw,pi)=>{for(const [key,msg] of Object.entries(raw.mistakes||{})){total++;let alive=false;
      for(let k=0;k<300&&!alive;k++){const V=pkVars(it.vars),pt=pkPart(raw,V),v=typed(raw,pkSub(key,V));
        if(v==null||right(pt,v))continue;if(pt.kind=='choice'&&!pt.options.some(o=>o.val==v))continue;
        if(pt.mistake&&pt.mistake(v)===pkHtml(msg,V))alive=true}
      if(!alive)dead.push(it.id+'#'+pi+' '+key)}})}
  return {total,dead}});
ok(mk.dead.length==0&&mk.total>100,'all '+mk.total+' mistake explanations can appear '+mk.dead.join(' | '));
// the explanation reaches the child, and goes into the parent report
await p.evaluate(()=>{SS={mode:'gen',topic:TOPIC_OF.pk_same,items:[{g:'pk_same',p:{ix:0},seed:3}],idx:0,results:[],starsAt:0,requeued:0};nextQ()});await p.waitForTimeout(500);
const shown=await p.evaluate(()=>{const [a,d]=SS.q.parts[0].answer.split('/').map(Number);const m=document.querySelector('.bigmath').innerText.replace(/\s+/g,' ');answer('0 '+a+'/'+(2*d),null);return document.querySelector('#coachZone .bubble').innerText});
ok(/גם את המכנים/.test(shown),'adding the denominators gets its own explanation: '+shown.replace(/\s+/g,' ').slice(0,60));

// 9. lessons: every slide asks the child to do something, and it can be done
const centre=async sel=>{const l=p.locator(sel);await l.evaluate(e=>e.scrollIntoView({block:'center'}));return l};
const click=async(a,i)=>(await centre(`#ltry [data-a="${a}"][data-i="${i}"]`)).click();
const solve=async()=>{const pt=await p.evaluate(()=>SS.q.parts[0]);
  if(pt.kind=='choice'){await p.click(`#ltry .opt[data-v="${pt.answer.replace(/"/g,'\\"')}"]`);return}
  const d=pt.d;
  if(pt.mode=='cells')for(let i=0;i<d.count;i++)await (await centre(`#ltry [data-a="cell"][data-i="${i}"]`)).click({force:true});
  if(pt.mode=='match')for(let i=0;i<d.L.length;i++){await click('L',i);await click('R',i)}
  if(pt.mode=='order')for(let i=0;i<d.items.length;i++)await click('pick',i);
  if(pt.mode=='tap')for(let i=0;i<d.ok.length;i++)if(d.ok[i])await click('tok',i);
  if(pt.mode=='numline'){await p.focus(`#ltry .bd-tick[data-i="${d.at-d.from*d.den}"]`);await p.keyboard.press('Enter')}
  await p.click('#ltry #bdOk')};
const topics=await p.evaluate(()=>TOPICS.map(t=>t.id));let slides=0,problems=[];
for(const t of topics){await p.evaluate(t=>lesson(t),t);const n=await p.evaluate(t=>LESSONS[t].length,t);
  for(let i=0;i<n;i++){await p.waitForTimeout(150);slides++;
    if(!(await p.locator('#ln').isDisabled()))problems.push(t+' '+i+': next is open before doing the task');
    try{await solve()}catch(e){problems.push(t+' '+i+': '+e.message.split('\n')[0]);break}
    await p.waitForTimeout(150);if(await p.locator('#ln').isDisabled()){problems.push(t+' '+i+': solved but next stays closed '+await p.evaluate(()=>JSON.stringify({on:SS&&SS.bd&&SS.bd.on,coach:(document.querySelector('#coachZone')||{}).innerText})));break}
    await p.click('#ln')}}
ok(problems.length==0&&slides==17,'all '+slides+' lesson tasks can be done '+problems.join(' | '));
// stuck child: two wrong tries show the answer and let him go on
await p.evaluate(()=>{clearSession();lesson('line')});await p.waitForTimeout(200);
for(let k=0;k<2;k++){await p.locator('#ltry .bd-tick[data-i="1"]').click();await p.click('#ltry #bdOk');await p.waitForTimeout(1400)}
ok(!(await p.locator('#ln').isDisabled()),'lesson: after two wrong tries the answer is shown and next opens');
await p.click('#lx');ok(await p.evaluate(()=>!SS&&!savedSession()),'leaving a lesson leaves no half session behind');
ok(errs.length==0,'no page errors '+errs.join(';'));
await b.close();console.log(fails?`✗ tfrac: ${fails} of ${n} failed`:`✓ tfrac: all ${n} checks passed`);process.exit(fails?1:0)})();
