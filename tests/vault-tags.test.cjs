const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const a='a'.repeat(64),b='b'.repeat(64),id='https://bsky.app/profile/did:plc:a/post/one#0',other=id.replace('one','two');
const make=(id,fp)=>({id,site:'bsky',file:fp+'.png',title:'Artwork',text:'aggregate',auto:['错误标签'],manual:['我的手工标签'],excluded:['exclude'],suggestions:['错误标签']});
const source={id,site:'bsky',status:'ok',ipText:'#correct',fingerprint:a,hashtags:['correct','exclude']};
const prefs={stars:[],tags:{},notes:{},manualOnly:false};let writes=0;
const ctx=vm.createContext({URL,prefs,rows:[source],SITES:{bsky:{}},Subject:{categories:()=>[]},IpTags:{infer:()=>[],norm:x=>x},TagSearch:{canonical:x=>x,fromPost:r=>r.hashtags||[]},toast:()=>{},Desktop:{async call(op){if(op==='shelfList')return {items:[JSON.stringify(make(id,a)),JSON.stringify(make(other,b))],path:'synthetic'};writes++;throw Error('Unexpected write')}}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../ui/vault.js'),'utf8')+';globalThis.vault=Vault',ctx);
(async()=>{await ctx.vault.load();assert.deepEqual(Array.from(ctx.vault.tags(source)),['我的手工标签','correct']);assert.deepEqual(Array.from(ctx.vault.tags({id:other,fingerprint:b})),['我的手工标签','错误标签']);assert.equal(writes,0);console.log('Saved tag repair: exact fingerprint only, manual/exclusions preserved, no disk mutation PASS')})().catch(e=>{console.error(e);process.exitCode=1});
