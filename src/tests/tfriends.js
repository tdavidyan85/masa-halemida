// the English unit "Friends": every question renders and can be answered through the real screen,
// the unit's word list is covered, lessons and mock tests work, and nothing scrolls sideways on a phone.
// run from src/ after `npm run build`:  node tests/tfriends.js
const {chromium}=require('playwright');const path=require('path');
let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;console.log('FAIL',m)}else console.log('PASS',m)};
// the review list of the unit (words and expressions)
const WORDS=`a hundred|a lot of|age|also|always|April|at night|August|beautiful|because|begin|best|better|birthday|break|but|call|closed|cry|December|different|eighteen|eighty|every|fast|February|fifteen|fifty|find|first|flower|for|forty|fourteen|give|hard|help|I'm sorry|idea|if|important|into|January|July|June|kid|learn|like|March|May|money|month|more|near|next|nice|nineteen|ninety|November|now|October|old|other|people|perhaps|put|road|September|seventeen|seventy|sick|sixteen|sixty|special|tell a story|the same|their|thirteen|thirty|time|together|too|twenty|use|wait|wash|with|year|young|blanket|brush|chess|choose|hobby|information|look for|pool|race|secret|take care of|team|toy|win`.split('|');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:800}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/^https?:\/\//,r=>r.abort());
await p.addInitScript(()=>{if(window.speechSynthesis)speechSynthesis.speak=()=>{}});
await p.goto(require('url').pathToFileURL(path.join(__dirname,'..','deploy','friends.min.html')).href);await p.waitForTimeout(700);
await p.evaluate(()=>{window.runTour=()=>{};document.querySelectorAll('#tour').forEach(e=>e.remove())});

// 1. the whole word list of the unit is practised
const missing=await p.evaluate(words=>{const all=Object.entries(PK.pack.pools).filter(([k])=>/^(mean|numword|monthname)\d*$/.test(k)).flatMap(([,items])=>items.flatMap(it=>[it.visual,...(it.options||[]).filter(o=>String(o.v)==String(it.answer)).map(o=>o.t)])).map(s=>String(s).replace(/<[^>]+>/g,''));
  return words.filter(w=>!all.includes(w))},WORDS);
ok(missing.length==0,`all ${WORDS.length} words of the unit are practised ${missing.join(', ')}`);

// countdown to the class test
const line=await p.evaluate(()=>{const R=Date;window.Date=class extends R{constructor(...a){a.length?super(...a):super(2026,11,5,10)}};const t=testLine().replace(/<[^>]+>/g,'');window.Date=R;return t});
ok(line.includes('23')&&line.includes('28.12'),'countdown to the English test: '+line);

// reading aloud: an English sentence stays in one piece, no "equals" between a word and its translation, no emoji
const sp=await p.evaluate(()=>({blank:htmlToSpeech(pkHtml('<en>My ___ is in May.</en>')),card:htmlToSpeech(pkHtml('🎂 <en>birthday</en> = **יום הולדת**')),slash:speechText('/'),math:htmlToSpeech(pkHtml('2 + 3 = 5'))}));
ok(sp.blank=='My blank is in May.'&&!/שווה|🎂/.test(sp.card)&&sp.slash==','&&/שווה/.test(sp.math),'reading of mixed Hebrew and English is smooth '+JSON.stringify(sp));

// 2. every question of every skill renders clean text, with exactly one right option
const typed=await p.evaluate(()=>{const bad=[];let parts=0;
  for(const [s,sk] of Object.entries(PK.skills))for(let ix=0;ix<PK.pack.pools[sk.pool].length;ix++)for(let k=0;k<3;k++){const q=G['pk_'+s]({ix});
    const all=[q.text,q.visual,...q.parts.flatMap(x=>[x.prompt||'',x.hint||'',...(x.steps||[]).map(t=>t.t)])].join(' ');
    const dirty=all.match(/NaN|undefined|\{[=a-z]|&lt;\/?(f|mx|m|en)&gt;/);if(dirty)bad.push(s+'#'+ix+': dirty text '+all.slice(Math.max(0,dirty.index-30),dirty.index+40));
    for(const pt of q.parts){parts++;
      if(pt.kind=='choice'){const o=pt.options.filter(x=>x.val==pt.answer);if(o.length!=1)bad.push(s+'#'+ix+': right options '+o.length);if(new Set(pt.options.map(x=>x.html)).size!=pt.options.length)bad.push(s+'#'+ix+': duplicate options');if(pt.options.length<2)bad.push(s+'#'+ix+': one option')}
      if(pt.kind=='spell'&&!/^[A-Za-z]+$/.test(pt.word))bad.push(s+'#'+ix+': '+pt.word)}}
  return {parts,bad:[...new Set(bad)].slice(0,10)}});
ok(typed.bad.length==0,`${typed.parts} question parts are clean and answerable ${typed.bad.join(' | ')}`);

// 3. one question of every skill, solved by pressing the real buttons
const centre=async sel=>{const l=p.locator(sel).first();await l.evaluate(e=>e.scrollIntoView({block:'center'}));return l};
const solve=async(root,pt)=>{
  const click=async(a,i)=>(await centre(`${root} [data-a="${a}"][data-i="${i}"]`)).click();
  if(pt.kind=='choice'){await (await centre(`${root} .opt[data-v="${pt.answer.replace(/"/g,'\\"')}"]`)).click();return}
  if(pt.kind=='num'){for(const c of String(pt.answer))await (await centre(`${root} .key[data-k="${c}"]`)).click();await (await centre(`${root} .key[data-k="ok"]`)).click();return}
  if(pt.kind=='spell'){for(const c of pt.word)await p.keyboard.press(c);await p.waitForTimeout(100);
    if(!(await p.evaluate(()=>SS.sp.v.length)))for(const c of pt.word){const i=await p.evaluate(c=>{const used=new Set(SS.sp.v.map(x=>x.i));const btns=[...document.querySelectorAll('#spellZone button')];return btns.findIndex((b,k)=>b.textContent.trim().toLowerCase()==c.toLowerCase()&&!b.disabled)},c);await p.locator('#spellZone button').nth(i).click()}
    await (await centre(`${root} .key[data-k="ok"]`)).click();return}
  const d=pt.d;
  if(pt.mode=='match')for(let i=0;i<d.L.length;i++){await click('L',i);await click('R',i)}
  if(pt.mode=='order')for(let i=0;i<d.items.length;i++)await click('pick',i);
  if(pt.mode=='tap')for(let i=0;i<d.ok.length;i++)if(d.ok[i])await click('tok',i);
  if(pt.mode=='sort')for(let i=0;i<d.items.length;i++){await click('chip',i);await click('bin',d.items[i].b)}
  await (await centre(`${root} #bdOk`)).click()};
const skills=await p.evaluate(()=>Object.keys(PK.skills));const stuck=[];let wide=0;
for(const s of skills){
  await p.evaluate(s=>{clearSession();const g='pk_'+s;SS={mode:'gen',topic:TOPIC_OF[g],items:[{g,p:{ix:0},seed:5}],idx:0,results:[],starsAt:0,requeued:0};nextQ()},s);await p.waitForTimeout(120);
  wide=Math.max(wide,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
  try{const count=await p.evaluate(()=>SS.q.parts.length);
    for(let i=0;i<count;i++){const pt=await p.evaluate(i=>SS.q.parts[i],i);
      await solve('#view',pt);
      await p.waitForTimeout(150);
      if(await p.evaluate(()=>!!SS.wrongAny)){stuck.push(s+' part '+i+': counted as a mistake');break}
      if(i<count-1){const next=p.locator('#nextPart, #view .actions button.big.green').first();
        await p.waitForFunction(i=>SS.part>i||document.querySelector('#coachZone button'),i,{timeout:2500}).catch(()=>{});
        if(await p.evaluate(i=>SS.part<=i,i))await p.locator('#coachZone button').last().click();
        await p.waitForTimeout(200)}}
    if(!(await p.evaluate(()=>SS.locked||SS.results.length>0)))stuck.push(s+': not accepted')
  }catch(e){stuck.push(s+': '+e.message.split('\n')[0])}}
ok(stuck.length==0,`all ${skills.length} kinds of practice can be solved on screen ${stuck.join(' | ')}`);
ok(wide<=0,'no sideways scroll on a phone: '+wide);

// 4. English sentences are built left to right
await p.evaluate(()=>{clearSession();const g='pk_beorder';SS={mode:'gen',topic:TOPIC_OF[g],items:[{g,p:{ix:0}}],idx:0,results:[],starsAt:0,requeued:0};nextQ()});await p.waitForTimeout(200);
const xs=await p.evaluate(()=>[...document.querySelectorAll('#bdZone .bd-slot')].map(e=>e.getBoundingClientRect()).map(r=>[Math.round(r.top),Math.round(r.left)]));
ok(xs.length>2&&(xs[1][0]>xs[0][0]||xs[1][1]>xs[0][1]),'word slots run left to right '+JSON.stringify(xs.slice(0,3)));

// 5. lessons: every task can be done
const topics=await p.evaluate(()=>TOPICS.map(t=>t.id));let tasks=0;const problems=[];
for(const t of topics){await p.evaluate(t=>{clearSession();lesson(t)},t);const count=await p.evaluate(t=>LESSONS[t].length,t);
  for(let i=0;i<count;i++){await p.waitForTimeout(150);
    if(await p.locator('#ltry').count()){tasks++;
      try{await solve('#ltry',await p.evaluate(()=>SS.q.parts[0]))}catch(e){problems.push(t+' '+i+': '+e.message.split('\n')[0]);break}
      await p.waitForTimeout(150);if(await p.locator('#ln').isDisabled()){problems.push(t+' '+i+': solved but next stays closed');break}}
    await p.click('#ln')}}
ok(problems.length==0&&tasks>=10,'all '+tasks+' lesson tasks can be done '+problems.join(' | '));

// 6. mock tests: build, stay the same, and include reading
const ex=await p.evaluate(()=>[1,2,3,4].map(id=>{const a=examItems(id),txt=()=>a.map(x=>{const q=makeQ(x.g,x.p,x.seed);return q.text+q.visual+q.parts.map(z=>z.answer).join()}).join('|');return {n:a.length,same:txt()==txt(),read:a.some(x=>/readme|readstory/.test(x.g))}}));
ok(ex.length==4&&ex.every(x=>x.n==24&&x.same&&x.read),'four mock tests, stable, with reading: '+JSON.stringify(ex));

// 7. every written explanation for a mistake can appear
const mk=await p.evaluate(()=>{const dead=[];let total=0;
  for(const [pool,items] of Object.entries(PK.pack.pools))for(const it of items)for(const [key,msg] of Object.entries(it.mistakes||{})){total++;
    const pt=pkPart(it,{});if(pt.kind=='choice'&&!pt.options.some(o=>o.val==key))continue; // an explanation for an option that is not offered
    if(String(pt.answer)==key||!pt.mistake||pt.mistake(key)!==pkHtml(msg,{}))dead.push(it.id+' '+key)}
  return {total,dead}});
ok(mk.dead.length==0&&mk.total>50,'all '+mk.total+' mistake explanations can appear '+mk.dead.slice(0,8).join(' | '));
// 8. listening: the word is heard, not shown
const hear=await p.evaluate(()=>{const bad=[];for(const n of [1,2,3])for(let ix=0;ix<PK.pack.pools['hear'+n].length;ix++){const it=PK.pack.pools['hear'+n][ix],q=G['pk_hear'+n]({ix});
    const d=document.createElement('div');d.innerHTML=q.visual;if(d.textContent.includes(it.answer))bad.push('shown: '+it.answer);if(htmlToSpeech(q.visual).trim()!==it.answer)bad.push('says "'+htmlToSpeech(q.visual)+'" not '+it.answer)}return bad.slice(0,6)});
ok(hear.length==0,'listening questions read the word and do not show it '+hear.join(' | '));

// 9. a missed word comes back more often, in other kinds of practice too, and reaches the parent report
await p.evaluate(()=>{clearSession();ST.weak={};const g='pk_mean1';SS={mode:'gen',topic:TOPIC_OF[g],items:[{g,p:{ix:3}}],idx:0,results:[],starsAt:0,requeued:0};nextQ()});await p.waitForTimeout(200);
const weak=await p.evaluate(()=>{const word=PK.pack.pools.mean1[3].key;finishQ(false,'x');const marked=!!pkWeak()[word];
  const share=s=>{let k=0;for(let i=0;i<600;i++)if(G['pk_'+s]().weakKey==word)k++;return k/600};
  const out={word,marked,other:share('spell1'),clean:0,report:buildReport().includes(word)};pkWeakMark(word,true);out.clean=Object.keys(pkWeak()).length;return out});
ok(weak.marked&&weak.other>.35&&weak.report&&weak.clean==0,'a missed word is remembered, returns in spelling practice, is reported, and clears after success '+JSON.stringify(weak));
ok(errs.length==0,'no page errors '+errs.join(';'));
await b.close();console.log(fails?`✗ tfriends: ${fails} of ${n} failed`:`✓ tfriends: all ${n} checks passed`);process.exit(fails?1:0)})();
