// preloaded by run-all.js (node -r ./tests/quiet.js …): test browsers make no sound at all.
// Browser audio is muted, and speech output (which uses the operating system's voice) is replaced by silence.
// A test that needs to record what was spoken installs its own stub afterwards and replaces this one.
const Module=require('module');const load=Module._load;let patched=false;
const silent=()=>{const S=window.speechSynthesis;if(!S)return;S.speak=u=>setTimeout(()=>u.onend&&u.onend(),20);S.cancel=()=>{}};
Module._load=function(request,...rest){const m=load.call(this,request,...rest);
  if(request==='playwright'&&!patched){patched=true;const launch=m.chromium.launch.bind(m.chromium);
    m.chromium.launch=async(o={})=>{const b=await launch({...o,args:[...(o.args||[]),'--mute-audio']});
      const newContext=b.newContext.bind(b),newPage=b.newPage.bind(b);
      b.newContext=async x=>{const c=await newContext(x);await c.addInitScript(silent);return c};
      b.newPage=async x=>{const p=await newPage(x);await p.addInitScript(silent);return p};
      return b}}
  return m};
