'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const run=(exe,args)=>new Promise((resolve,reject)=>{
 const p=spawn(exe,args,{stdio:'inherit',windowsHide:true});
 p.on('error',reject);p.on('exit',n=>n===0?resolve():reject(Error('harness exit '+n)));
});
const root=fs.mkdtempSync(path.join(os.tmpdir(),'ArtMikaSessionQA-'));
const server=http.createServer((req,res)=>{
 let result='guest',set=false;
 // This is a fully synthetic test identity. Never read actual browser cookies.
 const cookies=req.headers.cookie||'';
 if(cookies.includes('mockPersistent=true'))result='persistent'+(cookies.includes('mockSession=true')?'+session':'');
 if(req.url==='/login'){result='ready';set=true;res.setHeader('Set-Cookie',['mockPersistent=true; Path=/; Max-Age=3600; HttpOnly; SameSite=Lax','mockSession=true; Path=/; HttpOnly; SameSite=Lax'])}
 if(req.url==='/revoked')result='revoked';
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/html');
 res.end('<!doctype html><body data-result="'+result+'">'+(set?'<script>localStorage.setItem("mockMarker","preserved")</script>':'')+'</body>');
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port, exe=path.join(__dirname,'session-bin','AccountSessionHarness.exe');
 await run(exe,['write',root,url]);
 await new Promise(r=>setTimeout(r,4000));
 // Different binary path simulates an update; existing profile is unchanged.
 const second=path.join(__dirname,'session-bin','AccountSessionHarnessUpdated.exe');fs.copyFileSync(exe,second);
 await run(second,['restart',root,url]);
 console.log('Native WebView2 account lifecycle and update simulation: PASS. Isolated test profile: '+root);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
