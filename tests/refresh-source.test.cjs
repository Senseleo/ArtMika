const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.join(__dirname,'../ui/refresh.js'),'utf8');
const ctx=vm.createContext({structuredClone});
vm.runInContext(code+';globalThis.makeRead=refreshSourceReads',ctx);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const signal=new AbortController().signal,s={site:'bsky',url:'https://bsky.app/profile/synthetic',actor:'synthetic',discover:false,trust:false};
 const jobs=[{...s,id:'1',name:'A'},{...s,id:'2',name:'B'},{...s,id:'3',name:'C'}];
 let calls=0;
 const reader=async()=>{calls++;await pause(100);return {items:[{id:'x',title:'original'}]}};
 let t=performance.now();for(const job of jobs)await reader(job,signal);const baseline=Math.round(performance.now()-t);assert.equal(calls,3);
 calls=0;t=performance.now();const read=ctx.makeRead();let first;
 for(const job of jobs){const result=await read(job,reader,signal);if(first)assert.equal(result.items[0].title,'original');result.items[0].title='mutated';first=true}
 const improved=Math.round(performance.now()-t);assert.equal(calls,1);
 await read({...s,trust:true},reader,signal);assert.equal(calls,2,'trust must not share source reads');
 let errors=0;const fail=async()=>{errors++;throw Error('network')};
 await assert.rejects(read({...s,url:'other'},fail,signal));
 await assert.rejects(read({...s,url:'other'},fail,signal));assert.equal(errors,2);
 console.log('mock duplicate source reads 3 -> 1 ('+baseline+'ms -> '+improved+'ms); isolated mutation, distinct scope, retry PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
