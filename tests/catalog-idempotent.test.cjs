const vm=require('vm'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../ui/library.js'),'utf8');
const hash='a'.repeat(64),row={id:'a',status:'ok',cacheFile:hash+'.png',fingerprint:hash,image:'https://example.invalid/a.png'};
let writes=0,disk=JSON.stringify([row]);
const c=vm.createContext({rows:[],prefs:{},Blob,Desktop:{async call(op,data){if(op==='catalogLoad')return data.key==='works'?disk:'{}';if(op==='catalogSave'){writes++;disk=data.json;return true}throw Error('unexpected '+op)}}});
vm.runInContext(src+';globalThis.db=storeDB',c);
(async()=>{
 c.rows=await c.db.load();
 for(let i=0;i<30;i++)await c.db.put([{...c.rows[0]}]);
 assert.equal(writes,0,'identical refresh metadata must not rewrite catalog');
 c.rows[0].title='changed in place';await c.db.put([{...c.rows[0]}]);assert.equal(writes,1);
 await c.db.put([]);assert.equal(writes,1);
 console.log('30 identical refresh saves: 0 catalog writes; actual changed metadata: 1 write');
})().catch(e=>{console.error(e);process.exitCode=1});
