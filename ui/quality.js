'use strict';
// The subject and completion are independent of resolution and account popularity.
const Quality=(()=>{
 const person=/(?:人物|角色|人设|人設|立绘|立繪|少女|少年|男子|女子|头像|肖像|半身|全身|拟人|擬人|女仆|骑士|女巫|魔女|巫女|看板娘|キャラ|女の子|男の子|立ち絵|인물|캐릭터|소녀|소년|미소녀|\b(?:oc|original[ -]?character|character(?:s|art|design|illustration|sheet)?|portrait(?:s|art)?|girl|boy|woman|man|knight|full[ -]?body)\b)/i;
 const postText=r=>r.site==='bsky'&&typeof r.ipText==='string'?r.ipText:r.text;
 function content(r){return [r.title,postText(r),...(r.hashtags||[]),r.visualTags].filter(Boolean).join('\n').normalize('NFKC').replace(/https?:\/\/\S+/gi,' ').toLowerCase()}
 function role(r){return r.site!=='huaban'&&prefs.range.peopleFirst!==false&&(person.test(content(r))||/IP 角色/.test(Subject.label(r)||''))}
 const final=/(?:完整成稿|完稿|定稿|成品图|成品展示|最终稿|最終稿|最终成品|已完成|完成(?:图|圖|版|作品|しました|です|形)|完成絵|完成品|仕上げました|완성작|완성본|완성했|(?:^|[^a-z])(?:finished (?:piece|work|art|illustration)|final (?:illustration|artwork|art|render|piece|version|design)|fully rendered|sketch to final)\b)/i;
 const partial=/(?:未完成|未完稿|尚未画完|没画完|沒畫完|未画完|未上色|还在画|半成品|完成度低|低完成度|草稿|草图|草圖|涂鸦练习|线稿阶段|粗稿|粗略构图|初稿|摸鱼草|草绘|起稿中|绘制中|绘画过程图|画到一半|上色中|画了一半|描きかけ|制作途中|途中経過|下描き|ラフ(?:画|段階|絵|案|スケッチ)|(?:^|[ #\n])ラフ(?:$|[\s#、。])|미완성|그리는 중|작업 ?중|러프(?:스케치)?|(?:^|[^a-z])(?:w\.?i\.?p\.?|work[ -]?in[ -]?progress|not (?:done|finished)|unfinished|drafts?|rough (?:sketch|drawing|draft|pass|layout)|sketch(?:es|dump|book)?|color test|lineart only)(?![a-z]))/i;
 // Completion checks depend only on the artwork metadata, never on other
 // moderation preferences. Keep a snapshot so in-place edits also invalidate it.
 const completed=new WeakMap();
 function unfinished(r){
  if(prefs.range.finishedOnly===false||r.site==='prints')return '';
  if(typeof ArtFocus!=='undefined'&&ArtFocus.studyAllowed(r))return '';
  const prior=completed.get(r),tags=r.hashtags||[];
  if(prior&&prior.site===r.site&&prior.title===r.title&&prior.text===postText(r)&&prior.visual===r.visualTags&&prior.state===r.finishState&&
     prior.tags.length===tags.length&&prior.tags.every((v,i)=>v===tags[i]))return prior.reason;
  const reason=checkCompletion(r);
  completed.set(r,{site:r.site,title:r.title,text:postText(r),visual:r.visualTags,state:r.finishState,tags:[...tags],reason});
  return reason;
 }
 function checkCompletion(r){
  if(r.finishState==='draft')return '疑似未完成 · 本机视觉复筛';
  const t=content(r).replace(/(?:并非|不是|并不是|不再是|非)(?:草稿|草图|半成品|未完成)|\b(?:not|no longer) (?:a )?(?:sketch|draft|wip)\b/gi,'');
  if(/未完成|还没完成|まだ未完成|没有完成|未完稿|尚未完成|まだ途中|未完の|미완성|\b(?:unfinished|not (?:yet )?(?:finished|done))\b/.test(t))return '疑似未完成 · 作品标注未完成';
  if(final.test(t)||/(?:草稿|草图|线稿|ラフ|sketch).{0,18}(?:成稿|成品|完成稿|完成图|完成まで|final|finished)/.test(t))return '';
  // "Sketch commission" and "background sketch" can be finished pieces.
  // Preserve explicit draft, WIP and visual completion signals on these posts.
  const check=(r.site==='pixiv'||r.site==='xiaohongshu')&&
   /(?:背景|[场場]景|[风風]景)[练練][习習]|(?:background|environment|landscape) (?:practice|sketch(?:es)?|stud(?:y|ies))\b|约稿|約稿|稿件|委[托託]|(?:^|[^a-z])(?:skeb|commissions?)(?![a-z])/.test(t)
   ?t.replace(/(?<!rough[ -])\bsketch(?:es)?\b/g,' '):t;
  if(partial.test(check))return '疑似未完成 · 草稿或绘制中';
  return '';
 }
 function topic(i){return [1,13,14,15].includes(i)||typeof i==='string'&&person.test(i)}
 return {role,unfinished,topic};
})();
