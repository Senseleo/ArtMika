'use strict';
const IpTags=(()=>{
 const names=new Map(),owners=new Map(),ips=new Set(),cache=new WeakMap();
 const clean=s=>String(s??'').normalize('NFKC').trim().toLowerCase();
 const fold=s=>clean(s).replace(/^#+/,'').replace(/[\s_·・:☆★–—-]+/g,'');
 const base=new Map(Keywords.subjects.map(row=>[row[0],row]));
 const data=`东方Project|東方紅魔郷|东方红魔乡|東方妖々夢|东方妖妖梦|東方永夜抄|东方永夜抄|东方光耀夜|東方イラスト;博丽灵梦;魂魄妖梦;雾雨魔理沙|霧雨魔理沙|魔理沙|Marisa Kirisame|Kirisame Marisa;十六夜咲夜|Sakuya Izayoi|Izayoi Sakuya;蕾米莉亚斯卡蕾特|蕾米莉亞斯卡蕾特|レミリアスカーレット|Remilia Scarlet;芙兰朵露|芙蘭朵露|フランドールスカーレット|Flandre Scarlet;八云紫|八雲紫|Yukari Yakumo;西行寺幽幽子|西行寺幽々子|Yuyuko Saigyouji
游戏王;武藤游戏;海马濑人;青眼白龙;青眼究极龙;真红眼黑龙;星尘龙;黑魔导女孩;黑魔导士|黑魔導士|ブラックマジシャン|Dark Magician;奥西里斯之天空龙|オシリスの天空竜|Slifer the Sky Dragon
宝可梦|神奇寶貝;皮卡丘;喷火龙;伊布|イーブイ|Eevee;超梦|超夢|ミュウツー|Mewtwo
原神|GenshinImpactArt;雷电将军|雷電將軍|雷電将軍|Raiden Shogun;芙宁娜|芙寧娜|フリーナ|Furina;纳西妲|納西妲|ナヒーダ|Nahida;神里绫华|神里綾華|Kamisato Ayaka;钟离|鍾離|鐘離|Zhongli;八重神子|Yae Miko;甘雨|Ganyu
崩坏星穹铁道|崩壞星穹鐵道|星穹鐵道;丹恒|丹恆|Dan Heng;三月七;流萤|流螢|Firefly|ホタル;卡芙卡|Kafka|カフカ;黄泉|黃泉|Acheron
绝区零|絶区零;星见雅|星見雅|Hoshimi Miyabi;艾莲乔|艾蓮喬|エレンジョー|Ellen Joe;妮可德玛拉|ニコデマラ|Nicole Demara
崩坏3|崩壞3|崩壊3rd|Honkai Impact 3rd;琪亚娜卡斯兰娜|Kiana Kaslana;雷电芽衣|雷電芽衣|Raiden Mei
明日方舟;阿米娅|阿米婭|アーミヤ|Amiya;凯尔希|凱爾希|ケルシー
蔚蓝档案;砂狼白子|Sunaookami Shiroko;小鸟游星野|小鳥遊ホシノ|Takanashi Hoshino
VOCALOID|ボーカロイド;初音未来;镜音铃|鏡音リン|Kagamine Rin;镜音连|鏡音レン|Kagamine Len;巡音流歌|巡音ルカ|Megurine Luka
数码宝贝;亚古兽|亞古獸|アグモン|Agumon
高达|機動戰士高達
怪物猎人
万智牌
鸣潮|鳴潮|Wuthering Waves|WuWa
碧蓝航线|碧藍航線|アズールレーン|Azur Lane
赛马娘|賽馬娘|ウマ娘|Uma Musume
Fate/Grand Order|FGO|フェイトグランドオーダー|命运冠位指定
少女前线|少女前線|ドールズフロントライン|Girls Frontline
鬼灭之刃|鬼滅の刃|鬼滅之刃|Demon Slayer|Kimetsu no Yaiba;灶门炭治郎|竈門炭治郎|Tanjiro Kamado;灶门祢豆子|竈門禰豆子|Nezuko Kamado
咒术回战|咒術迴戰|呪術廻戦|Jujutsu Kaisen;五条悟|五條悟|Gojo Satoru|Satoru Gojo
火影忍者|Naruto;漩涡鸣人|漩渦鳴人|うずまきナルト|Naruto Uzumaki;宇智波佐助|うちはサスケ|Sasuke Uchiha
海贼王|航海王|海賊王|ワンピース|One Piece;蒙奇D路飞|モンキーDルフィ|Monkey D Luffy
龙珠|龍珠|七龙珠|ドラゴンボール|Dragon Ball
新世纪福音战士|新世紀エヴァンゲリオン|Evangelion;绫波丽|綾波レイ|Rei Ayanami
塞尔达传说|薩爾達傳說|ゼルダの伝説|Legend of Zelda
最终幻想|最終幻想|ファイナルファンタジー|Final Fantasy
恶魔城|惡魔城|悪魔城ドラキュラ|Castlevania
尼尔机械纪元|尼爾自動人形|ニーアオートマタ|NieR Automata`;
 for(const row of data.split('\n')){
  let parent;
  for(const field of row.split(';')){
   const list=field.split('|'),tag=list[0];
   if(!parent)ips.add(parent=tag);
   owners.set(tag,parent);
   for(const v of [...list,...(base.get(tag)||[])])names.set(fold(v),tag);
  }
 }
 const norm=word=>names.get(fold(word))||word;
 const weak=new Set('流萤 卡芙卡 黄泉 三月七 甘雨 伊布 超梦'.split(' '));
 const exact=new Set('高达 高達 ygo mtg fgo 喷火龙 噴火龍 灵梦 霊夢 妖梦 妖夢 ブルーアイズ レッドアイズ'.split(' ').map(fold));
 const escaped=v=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const re=new RegExp([...names.keys()].sort((a,b)=>b.length-a.length).map(v=>
   (/^[a-z0-9]/.test(v)?'(?<![a-z0-9])':'')+[...v].map(escaped).join('[ _·・:☆★–—-]*')+(/[a-z0-9]$/.test(v)?'(?![a-z0-9])':'')).join('|'),'gu');
 function infer(r){
  if(r.disk)return r.auto||[];
  const raw=Array.isArray(r.hashtags)?r.hashtags:[],k=[r.title,r.site==='bsky'?r.ipText:r.text,raw.join('|'),r.author,r.style,r.accountHandle];
  const prev=cache.get(r);
  if(prev&&prev.k.every((x,i)=>x===k[i]))return prev.tags;
  const found=new Set(),result=new Set(),people=[r.author,r.accountHandle].map(clean).filter(x=>x.length>=2);
  for(const part of [...k.slice(0,2),...raw]){
   if(typeof part!=='string'||!part||part===r.style)continue;
   let s=clean(part).slice(0,10000).replace(/(?:https?:\/\/|www\.)\S+|@[\w.\-\p{L}]+/gu,' ');
   for(const name of people)s=s.replaceAll(name,' ');
   for(const hit of s.matchAll(re)){
    const v=fold(hit[0]),label=names.get(v);
    if(!label)continue;
    if(exact.has(v)&&v!==fold(s)&&!(s[hit.index-1]==='#'&&!/^[\p{L}\p{N}]/u.test(s.slice(hit.index+hit[0].length))))continue;
    found.add(label);
   }
  }
  for(const label of found)if(!weak.has(label))result.add(owners.get(label));
  for(const label of found)if(result.has(owners.get(label)))result.add(label);
  const tags=Object.freeze([...result]);cache.set(r,{k,tags});return tags;
 }
 return Object.freeze({infer,norm,count:ips.size});
})();
