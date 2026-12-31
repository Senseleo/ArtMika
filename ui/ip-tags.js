'use strict';
const IpTags=(()=>{
 const names=new Map(),owners=new Map(),ips=new Set(),cache=new WeakMap(),aliases=new Map();
 const clean=s=>String(s??'').normalize('NFKC').trim().toLowerCase();
 const fold=s=>clean(s).replace(/^#+/,'').replace(/[\s_·・:☆★–—-]+/g,'');
 const base=new Map(Keywords.subjects.map(row=>[row[0],row]));
 const data=`东方Project|東方紅魔郷|东方红魔乡|東方妖々夢|东方妖妖梦|東方永夜抄|东方永夜抄|东方光耀夜|東方イラスト;博丽灵梦;魂魄妖梦;雾雨魔理沙|霧雨魔理沙|魔理沙|Marisa Kirisame|Kirisame Marisa;十六夜咲夜|Sakuya Izayoi|Izayoi Sakuya;蕾米莉亚斯卡蕾特|蕾米莉亞斯卡蕾特|レミリアスカーレット|Remilia Scarlet;芙兰朵露|芙蘭朵露|フランドールスカーレット|Flandre Scarlet;八云紫|八雲紫|Yukari Yakumo;西行寺幽幽子|西行寺幽々子|Yuyuko Saigyouji
游戏王;武藤游戏;海马濑人;青眼白龙;青眼究极龙;真红眼黑龙;星尘龙;黑魔导女孩;黑魔导士|黑魔導士|ブラックマジシャン|Dark Magician;奥西里斯之天空龙|オシリスの天空竜|Slifer the Sky Dragon
宝可梦|神奇寶貝;皮卡丘;喷火龙;伊布|イーブイ|Eevee;超梦|超夢|ミュウツー|Mewtwo
原神|GenshinImpactArt;雷电将军|雷電將軍|雷電将軍|Raiden Shogun;芙宁娜|芙寧娜|フリーナ|Furina;纳西妲|納西妲|ナヒーダ|Nahida;神里绫华|神里綾華|Kamisato Ayaka;钟离|鍾離|鐘離|Zhongli;八重神子|Yae Miko;甘雨|Ganyu;胡桃|Hu Tao;可莉|クレー|Klee;那维莱特|那維萊特|ヌヴィレット|Neuvillette;珊瑚宫心海|珊瑚宮心海|Sangonomiya Kokomi;枫原万叶|楓原万葉|Kaedehara Kazuha;温迪|Venti;派蒙|Paimon
崩坏星穹铁道|崩壞星穹鐵道|星穹鐵道;丹恒|丹恆|Dan Heng;三月七;流萤|流螢|Firefly|ホタル;卡芙卡|Kafka|カフカ;黄泉|黃泉|Acheron
绝区零|絶区零;星见雅|星見雅|Hoshimi Miyabi;艾莲乔|艾蓮喬|エレンジョー|Ellen Joe;妮可德玛拉|ニコデマラ|Nicole Demara
崩坏3|崩壞3|崩壊3rd|Honkai Impact 3rd;琪亚娜卡斯兰娜|Kiana Kaslana;雷电芽衣|雷電芽衣|Raiden Mei
明日方舟;阿米娅|阿米婭|アーミヤ|Amiya;凯尔希|凱爾希|ケルシー;德克萨斯|Texas Arknights;能天使|Exusiai;陈晖洁|陳暉潔;史尔特尔|Surtr Arknights;缪尔赛思|Muelsyse;斯卡蒂|Skadi Arknights;维什戴尔|维什戴爾|Wisadel
蔚蓝档案;砂狼白子|Sunaookami Shiroko;小鸟游星野|小鳥遊ホシノ|Takanashi Hoshino
VOCALOID|ボーカロイド;初音未来;镜音铃|鏡音リン|Kagamine Rin;镜音连|鏡音レン|Kagamine Len;巡音流歌|巡音ルカ|Megurine Luka
数码宝贝;亚古兽|亞古獸|アグモン|Agumon
高达|機動戰士高達
怪物猎人
万智牌
鸣潮|鳴潮|Wuthering Waves|WuWa;今汐|Jinhsi;长离|長離|Changli;椿|Camellya;守岸人|Shorekeeper
碧蓝航线|碧藍航線|アズールレーン|Azur Lane
赛马娘|賽馬娘|ウマ娘|Uma Musume
Fate/Grand Order|FGO|フェイトグランドオーダー|命运冠位指定;玛修基列莱特|Mash Kyrielight;藤丸立香|Ritsuka Fujimaru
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
尼尔机械纪元|尼爾自動人形|ニーアオートマタ|NieR Automata
英雄联盟|英雄聯盟|League of Legends;九尾妖狐阿狸|Ahri;金克丝|金克絲|Jinx Arcane;拉克丝|拉克絲|Luxanna Crownguard;亚索|亞索|Yasuo
守望先锋|鬥陣特攻|Overwatch;猎空|閃光獵空|Tracer Overwatch;岛田源氏|Genji Shimada;雾子|Kiriko Kamori
无畏契约|無畏契約|Valorant;捷风|Jett Valorant
艾尔登法环|艾爾登法環|Elden Ring;菈妮|Ranni the Witch;玛莲妮亚|瑪蓮妮亞|Malenia
黑暗之魂|黑暗靈魂|Dark Souls;亚尔特留斯|Artorias;索拉尔|Solaire of Astora
只狼|Sekiro;苇名一心|葦名一心
空洞骑士|空洞騎士|Hollow Knight|Silksong|丝之歌;大黄蜂霍妮特|Hornet Silksong
女神异闻录|女神異聞錄|ペルソナ5|Persona 5;雨宫莲|雨宮蓮|Ren Amamiya;高卷杏|高巻杏|Ann Takamaki
街头霸王|街頭霸王|Street Fighter;春丽|春麗|Chun Li;嘉米怀特|Cammy White
鬼泣|Devil May Cry;维吉尔|維吉爾|Vergil
超级马力欧|超级马里奥|Super Mario;马里奥|马力欧|瑪利歐;路易吉|Luigi;碧姬公主|Princess Peach
洛克人|Mega Man|Rockman;洛克人X|Mega Man X
刺猬索尼克|Sonic the Hedgehog;索尼克|ソニック;迈尔斯普劳尔|Miles Prower
重返未来1999|重返未來1999|Reverse 1999;维尔汀|維爾汀|Vertin;十四行诗|十四行詩
胜利女神NIKKE|胜利女神妮姬|胜利女神新的希望|Goddess of Victory Nikke|勝利の女神NIKKE;拉毗|Rapi Nikke
战双帕弥什|戰雙帕彌什|Punishing Gray Raven;露西亚深红之渊|露西亚鸦羽
王者荣耀|王者榮耀|Honor of Kings;公孙离|公孫離
阴阳师手游|陰陽師手游|Onmyoji Game
第五人格|Identity V;园丁艾玛伍兹|Emma Woods
明日方舟终末地|明日方舟終末地|Arknights Endfield;佩丽卡|Perlica
死亡笔记|死亡筆記|Death Note;夜神月|Light Yagami
葬送的芙莉莲|葬送的芙莉蓮|葬送のフリーレン|Frieren Beyond Journey's End;芙莉莲|芙莉蓮|フリーレン|Frieren;菲伦|フェルン
孤独摇滚|孤獨搖滾|ぼっちざろっく|Bocchi the Rock;后藤一里|後藤ひとり|Hitori Gotoh;山田凉|山田涼|山田リョウ;喜多郁代|Ikuyo Kita
电锯人|鏈鋸人|チェンソーマン|Chainsaw Man;玛奇玛|真纪真|マキマ|Makima;帕瓦|パワー
进击的巨人|進撃の巨人|Attack on Titan;三笠阿克曼|ミカサアッカーマン|Mikasa Ackerman;利威尔|里维阿克曼|Levi Ackerman
间谍过家家|間諜家家酒|Spy x Family;阿尼亚福杰|阿尼亞佛傑|Anya Forger;约尔福杰|Yor Forger
魔法少女小圆|魔法少女まどかマギカ|Madoka Magica;鹿目圆|鹿目まどか|Madoka Kaname;晓美焰|暁美ほむら|Homura Akemi
Re从零开始的异世界生活|Re Zero|リゼロ;爱蜜莉雅|エミリア;雷姆|蕾姆
轻音少女|けいおん|K ON Anime;平泽唯|平沢唯|Yui Hirasawa;秋山澪|Mio Akiyama
某科学的超电磁炮|とある科学の超電磁砲|A Certain Scientific Railgun;御坂美琴|Misaka Mikoto;白井黑子|白井黒子
hololive|ホロライブ;星街彗星|星街すいせい|Hoshimachi Suisei;宝钟玛琳|宝鐘マリン|Houshou Marine;白上吹雪|白上フブキ|Shirakami Fubuki;兔田佩克拉|兎田ぺこら|Usada Pekora;噶呜古拉|Gawr Gura|がうるぐら
彩虹社|にじさんじ|NIJISANJI;月之美兔|月ノ美兎|Tsukino Mito;壹百满天原莎乐美|壱百満天原サロメ
绊爱|絆愛|キズナアイ|KizunaAI
UTAU;重音Teto|重音テト|重音缇特|Kasane Teto
哔哩哔哩看板娘|Bilibili娘;22娘;33娘
Vsinger;洛天依|Luo Tianyi;乐正绫|樂正綾
初音未来缤纷舞台|世界计划多彩舞台|Project Sekai|プロセカ;宵崎奏|Kanade Yoisaki;朝比奈真冬|朝比奈まふゆ
Chiikawa|ちいかわ|吉伊卡哇;吉伊;小八猫|ハチワレ;乌萨奇|うさぎちいかわ
三丽鸥|三麗鷗|Sanrio;凯蒂猫|Hello Kitty;酷洛米|库洛米|クロミ|Kuromi;美乐蒂|マイメロディ|My Melody;大耳狗|玉桂狗|Cinnamoroll`;
 for(const row of data.split('\n')){
  let parent;
  for(const field of row.split(';')){
   const list=field.split('|'),tag=list[0];
   if(!parent)ips.add(parent=tag);
   owners.set(tag,parent);
   const variants=[...new Set([...list,...(base.get(tag)||[])])];
   aliases.set(tag,variants);
   for(const v of variants)names.set(fold(v),tag);
  }
 }
 const norm=word=>names.get(fold(word))||word;
 const weak=new Set('流萤 卡芙卡 黄泉 三月七 甘雨 伊布 超梦 德克萨斯 能天使 温迪 斯卡蒂 猎空 十四行诗 吉伊 雷姆 胡桃 椿'.split(' '));
 const exact=new Set('椿 高达 高達 ygo mtg fgo 喷火龙 噴火龍 灵梦 霊夢 妖梦 妖夢 ブルーアイズ レッドアイズ'.split(' ').map(fold));
 const escaped=v=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const re=new RegExp([...names.keys()].sort((a,b)=>b.length-a.length).map(v=>
   (/^[a-z0-9]/.test(v)?'(?<![a-z0-9])':'')+[...v].map(escaped).join('[ _·・:☆★–—-]*')+(/[a-z0-9]$/.test(v)?'(?![a-z0-9])':'')).join('|'),'gu');
 function infer(r){
  if(r.site==='huaban'&&!r.disk)return [];
  if(r.disk)return r.auto||[];
  const raw=Array.isArray(r.hashtags)?r.hashtags:[],k=[r.title,r.site==='bsky'?r.ipText:r.text,raw.join('|'),r.author,r.style,r.accountHandle,r.visualTags];
  const prev=cache.get(r);
  if(prev&&prev.k.every((x,i)=>x===k[i]))return prev.tags;
  const found=new Set(),result=new Set(),people=[r.author,r.accountHandle].map(clean).filter(x=>x.length>=2);
  for(const part of [...k.slice(0,2),...raw,r.visualTags]){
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
 function source(r){
  const tags=infer(r).map(norm);
  const titles=new Set(),characters=new Set();
  for(const tag of tags){
   const parent=owners.get(tag);
   if(!parent)continue;
   titles.add(parent);if(parent!==tag)characters.add(tag);
  }
  return {titles:[...titles],characters:[...characters]};
 }
 // Reuse the same names for the refresh picker and for recognizing results.
 function options(ip){
  if(ip===undefined)return [...ips];
  const parent=norm(ip);
  return [...owners].filter(([tag,title])=>tag!==title&&(!parent||parent===title)).map(([tag])=>tag);
 }
 function lookup(word){
  const tag=norm(word),list=aliases.get(tag)||[tag],query=base.get(tag);
  const ja=query?.[1]||list.find(s=>/[ぁ-ヿ]/u.test(s))||tag;
  const en=query?.[2]||list.find(s=>/^[a-z]/i.test(s))||tag;
  return {tag,parent:owners.get(tag),weak:weak.has(tag),aliases:[...list],zh:tag,ja,en,ko:query?.[3]||en};
 }
 return Object.freeze({infer,norm,source,options,lookup,count:ips.size});
})();
