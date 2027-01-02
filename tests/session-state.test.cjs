'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../ui/sessions.js'),'utf8');
const names=['pixiv','x','mihuashi','pinterest'];
let now=1_800_000_000_000;
function make(saved={}){
 let clock=now,requests=[],timers=[],all=[]; const elements=new Map();
 const element=()=>({hidden:false,textContent:'',title:'',disabled:false,dataset:{},classList:{contains:()=>false,toggle:()=>{}},querySelector:()=>element(),setAttribute:()=>{}});
 const context=vm.createContext({
  Date:class extends Date {static now(){return clock;}},AbortController,console,loginSites:names,SITES:Object.fromEntries(names.map(s=>[s,{name:s,host:s}])),
  prefs:{siteSessions:structuredClone(saved)},document:{hidden:false,body:element(),addEventListener(){}},manager:{open:false},sheet:'none',busy:false,
  huabanEnabled:()=>true,savePrefs:()=>Promise.resolve(),toast:()=>{},$:(s)=>{if(!elements.has(s))elements.set(s,element()); return elements.get(s)},
  Desktop:{call(op,{site},signal){requests.push(site); return new Promise((resolve)=>all.push({site,resolve,signal}));}},
  setTimeout(fn){timers.push(fn);return 1;},clearTimeout(){},setInterval(fn){timers.push(fn);return 1;},
  window:{chrome:{webview:{addEventListener(){}}},addEventListener(){}},
 });
 vm.runInContext(src+';globalThis.api=Sessions',context);
 const a=context.api;
 return {a,requests,all,timers,context,advance(ms){clock+=ms},record(s){return context.prefs.siteSessions[s]},async finish(s,value){const i=all.findIndex(x=>x.site===s);assert.ok(i>=0,'missing probe '+s); all.splice(i,1)[0].resolve(value);await Promise.resolve();await Promise.resolve()},snapshot(){return structuredClone(context.prefs.siteSessions)}};
}
(async()=>{
 let m=make({pixiv:{state:'in',confirmed:'in',at:now}});m.a.init(true);
 m.a.checkOne('pixiv');await m.finish('pixiv','out');
 assert.equal(m.record('pixiv').confirmed,'in','first ambiguous guest control cannot expire prior session');
 assert.equal(m.record('pixiv').state,'recheck');
 const snapshot=m.snapshot();m=make(snapshot);m.a.init(true);
 m.a.checkOne('pixiv');await m.finish('pixiv','out');
 assert.equal(m.record('pixiv').confirmed,'in','rapid repeat or restart cannot manufacture independent negative evidence');
 m.advance(61000);m.a.checkOne('pixiv');await m.finish('pixiv','out');
 assert.equal(m.record('pixiv').confirmed,'expired','independent repeated negative evidence detects expiry');
 m.a.checkOne('pixiv');await m.finish('pixiv','in');assert.equal(m.record('pixiv').confirmed,'in');
 m.a.checkOne('pixiv');await m.finish('pixiv','revoked');assert.equal(m.record('pixiv').confirmed,'expired','explicit server expiry must not be hidden');
 m.a.checkOne('pixiv');await m.finish('pixiv','in');
 m.a.checkOne('pixiv');await m.finish('pixiv','verify');assert.equal(m.record('pixiv').state,'verify');
 assert.equal(m.record('pixiv').confirmed,'in','verification challenge is not logout proof');
 m.advance(4*60*60*1000);m.a.gate('pixiv',true);for(const f of m.timers)f();
 assert.equal(m.all.length,0,'challenge does not trigger extra automatic probes');
 m.a.checkOne('pixiv');await m.finish('pixiv','in');
 m.a.checkOne('x');await m.finish('x','network');assert.equal(m.record('pixiv').confirmed,'in','site errors are isolated');
 m.a.checkAll();assert.equal(m.all.length,2,'manual bulk check concurrency bounded');
 m=make({pixiv:{state:'in',confirmed:'in',at:now},x:{state:'in',confirmed:'in',at:now}});m.a.init(true);for(const f of m.timers)f();
 assert.equal(m.requests.length,0,'restart does not eagerly recheck fresh known login');
 m.context.busy=true;m.advance(4*60*60*1000);m.a.gate('pixiv',true);for(const f of m.timers)f();assert.equal(m.requests.length,0,'no check while artwork refresh is busy');
 m=make({pixiv:{state:'in',confirmed:'in',at:now},mihuashi:{state:'in',confirmed:'in',at:now}});m.a.init(true);
 m.a.checkOne('pixiv');await m.finish('pixiv','restricted');assert.equal(m.record('pixiv').confirmed,'in');
 assert.equal(m.a.skipReason('pixiv'),'','restricted auth probe must not prevent artwork refresh');
 m.a.pause('mihuashi',false,'verify');assert.ok(m.a.skipReason('mihuashi'),'guest artwork pause recorded');
 m.a.opening('mihuashi');m.a.observed('mihuashi','in');assert.equal(m.record('mihuashi').origin,'window');
 assert.ok(m.a.skipReason('mihuashi'),'verified account must not clear independent guest restriction');
 m.a.closed('mihuashi','in');assert.equal(m.record('mihuashi').confirmed,'in');
 m.a.opening('pixiv');m.a.observed('pixiv','in');assert.equal(m.record('pixiv').state,'in');
 m.a.closed('pixiv','in');assert.equal(m.all.length,0,'visible positive does not open a new background probe');
 m=make();m.a.init(true);m.a.opening('x');m.a.observed('x','out');m.a.closed('x','');
 assert.equal(m.record('x').confirmed,'out','recent direct guest evidence retained');
 assert.equal(m.all.length,0,'closing explicit guest window must not trigger a second background request');
 console.log('session regression: PASS (ambiguous login, restart, real revoke, challenge, isolation, rate limit, direct observation, auth/art separation, no redundant guest check)');
})().catch(e=>{console.error(e);process.exitCode=1;});
