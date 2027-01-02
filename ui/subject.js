'use strict';
// Subject evidence is independent of attribution, AI risk and the requested search style.
// Never use query, source, account name, inferred language or platform as positive evidence.
const Subject=(()=>{
 const cache=new WeakMap();
 const flat=v=>Array.isArray(v)?v.filter(s=>typeof s==='string').join('\n'):typeof v==='string'?v:'';
 const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\ufe0e\ufe0f]/gu,'')
  .replace(/(?:https?:\/\/|www\.)[^\s<>]+|(?:^|\s)@[\w.-]+/g,' ')
  .replace(/[‐‑‒–—_]/g,'-').replace(/[ \t]+/g,' ');

 // Real subjects painted in oil, realistic rendering and art in Western comic styles
 // are not sufficient evidence of a photograph. Require specific non-art signals.
 const camera=/真人(?:实拍|實拍|照片|写真|寫真|摄影|攝影)|实拍|實拍|实物图|實物圖|摄影作品|攝影作品|(?:人像|写真|寫真|风光|風光|手办|手辦|模型|棚拍|街头|街頭)(?:摄影|攝影)|照片分享|游戏截图|遊戲截圖|游戏画面截取|実写(?:版|撮影|写真)?|写真撮影|撮影会|コスプレ|フィギュア撮影|ゲーム画面|실사(?:사진|촬영)|실물사진|직찍|코스프레|피규어촬영|(?:^|[^a-z])(?:cosplay(?:er|ing|photo|shoot|photography|s)?|photo(?:graphy|shoot| session)|real (?:photos?|pictures?)|live[ -]?action (?:still|photo)|screenshots?|unboxing)(?![a-z])/;
 const product=/开箱|開箱|拆卡包|开卡包|開卡包|拆盒|实物展示|實物展示|卡牌交易|单卡交易|單卡交易|(?:单卡|單卡|卡牌|卡片|卡组|卡組|手办|手辦|模型|周边|周邊)(?:出售|转让|轉讓|出清|收购|收購|现货|現貨|预售|預售|价格|價格|行情|估价|估價|测评|評測|开包)|(?:出售|转让|轉讓|求购|回收|收购|收購|高价收|高價收)(?:[^\n]{0,12})(?:卡片|单卡|單卡|卡牌|卡组|卡組|手办|手辦)|パック開封|開封動画|開封結果|カード(?:買取|販売|相場)|シングルカード(?:買取|販売)|언박싱|카드(?:개봉|거래|판매)|\b(?:pack openings?|booster box|opening (?:a |some )?(?:booster )?packs?|(?:trading |single |graded )?cards? (?:for sale|prices?|auctions?)|(?:buy|sell|selling) (?:\w+ ){0,3}(?:cards?|figures?)|psa[ -]?(?:9|10))\b/;
 const unrelated=/恐[龙龍]化石|[龙龍]井茶|考古发现|化石标本|化石標本|恐竜の化石|공룡화석|\bdinosaur fossils?\b/;
 const mecha=/机甲|機甲|机战|機戰|机设|機設|机娘|機娘|机动战士|機動戦士|高达(?:系列|模型|同人|插画|设定)|高達(?:系列|模型|同人|插畫|設定)|敢达|鋼彈|钢弹|装甲核心|裝甲核心|メカデザイン|メカニックデザイン|ロボットデザイン|ガンダム|マジンガー|アーマード[・ ]?コア|건담|메카닉디자인|메카디자인|\b(?:mecha(?:nical[ -]?design)?|mechs?|mecha(?:art|design)|gundam\w*|armored[ -]?core|robot[ -]?(?:art|concept|design))\b/;
 const cards=/(?:单卡|單卡|卡牌|集换式|集換式|卡片|卡面|卡图|卡圖|卡背|怪兽卡|怪獸卡|卡游戏|卡遊戲|游戏卡|遊戲卡|カード|トレカ|카드)[・ 用の]*(?:原画|原畫|立绘|立繪|绘制|繪製|美术|美術|设计|設計|插图|插圖|插画|插畫|绘|繪|画稿|イラスト|絵|일러스트|원화|아트)|(?:卡牌|卡片)(?:卡图|卡圖)|卡[图圖]创作|(?:tcg|ccg|ocg|mtg)[ -]?(?:插画|原画|卡图|イラスト)|\b(?:(?:trading[ -]?)?card|tcg|ccg|ocg|mtg)[ -]?(?:art(?:work)?|illustrations?|design|painting|artist)s?\b/;
 const beasts=/怪[物兽獸獣]|魔[物兽獸]|巨[兽獸]|[异異][兽獸]|异形(?:女王|怪物|战士|同人|原画)|異形(?:女王|怪物|戰士|同人|原畫)|幻[兽獸]|神[兽獸]|妖[兽獸怪]|魔[龙龍]|[恶惡巨飞飛黑赤冰雷炎火骨银銀金毒翼古白青邪械海圣聖幻双雙剑劍神战戰天风風幼暴苍蒼水岩铠鎧钢鋼][龙龍竜](?!井|果|茶|舟|门|門|虾|蝦|湖|江|路|县|縣|湾|灣|街|山|景区)|[龙龍竜](?:族|骑士|騎士|娘|人设|人設|形态|形態|形怪|王|女|兽|獸|怪|神|的?设计|的?設計|插画|插畫|原画|原畫|绘制|绘画|繪畫|同人|立绘|立繪|卡图|卡圖|の絵|を描)|(?:画了?一[只条头]|畫了?一[隻條頭]|画了|畫了|手绘|手繪|绘制|繪製)[龙龍竜](?!井|虾|蝦|舟|门|門)|(?:^|[^\p{L}\p{N}])[龙龍竜](?![\p{L}\p{N}])|非人型|非人形|人外(?:设计|設定|創作|イラスト)|(?:奇幻|幻想|虚构|虛構)生物|(?:生物|魔王|妖魔|恶魔|惡魔|魔神|恶龙|魔像|异种)(?:设定|設定|设计|設計|原画|原畫|概念)|狮鹫|獅鷲|利维坦|利維坦|奇美拉|奥西里斯的天空|奧西里斯的天空|欧贝利斯克的巨神兵|歐貝利斯克的巨神兵|青眼の白[龍竜]|真紅眼の黒[龍竜]|ドラゴン|モンスター|クリーチャー|ワイバーン|青眼白[龙龍]|真红眼黑[龙龍]|真紅眼黑龍|드래곤|백룡|흑룡|몬스터|크리처|괴수|괴물|마물|\b(?:dragons?(?![ -]?(?:fruit|flies|fly|boat|tea|dance|festival)\b)|dragon(?:art|design|born|kin|girl|illustration)|monsters?(?![ -]?energy\b)|monster(?:art|design|illustration|verse)|wyverns?|kaiju|leviathans?|griffins?|hydras?|chimeras?|creature[ -]?(?:art|concept|design|illustration)\w*|fantasy[ -]?(?:creature|beast)s?|fantastic[ -]?beasts?|boss[ -]?(?:art|concept|design))\b/u;
 const series=/游[戏戯戱]王|遊[戲戯戱]王|遊☆戯☆王|武藤(?:游戏|遊戲|遊戯)|海马濑人|海馬瀬人|黑魔[导導]女孩|黑魔[导導]少[女男]|ブラック[・ ]?マジシャン|유희왕|宝可梦|寶可夢|口袋妖怪|神奇宝贝|神奇寶貝|宠物小精灵|皮卡丘|喷火龙|噴火龍|ポケモン|ポケットモンスター|ピカチュウ|포켓몬|피카츄|数码宝贝|數碼寶貝|デジモン|怪物猎人|魔物獵人|モンハン|モンスターハンター|奥特曼|奧特曼|哥斯拉|ゴジラ|ウルトラマン|假面骑士|仮面ライダー|[东東]方[ -]?(?:project|红魔乡|紅魔郷|妖妖梦|妖々夢|永夜抄|幻想乡|幻想郷|同人|二创|二創|绘|絵|角色|光耀夜|イラスト)|博丽灵梦|博麗霊夢|博麗靈夢|[雾霧]雨魔理沙|十六夜咲夜|魂魄妖[梦夢]|蕾米莉[亚亞]|レミリア|[芙弗]兰朵露|霊夢|魔理沙|初音(?:未来|未來|ミク)?|[镜鏡]音(?:[铃鈴连連]|リン|レン)|ボーカロイド|하츠네[ ]?미쿠|原神|崩[坏壞壊]|星穹[铁鐵]道|[绝絶絕]区零|絕區零|ゼンゼロ|ゼンレスゾーンゼロ|明日方舟|アークナイツ|[蔚碧][蓝藍][档檔]案|ブルアカ|碧[蓝藍]航[线線]|[鸣鳴]潮|尘白禁区|少女前线|少女前線|赛马娘|賽馬娘|ウマ娘|艦これ|プリキュア|ホロライブ|プロセカ|원신|붕괴|블루아카이브|명일방주|에픽세븐|승리의여신|胜利女神|英雄[联聯]盟|王者[荣榮]耀|[炉爐]石[传傳][说說]|万智牌|萬智牌|シャドウバース|影之诗|影之詩|[艾埃]尔登法环|艾爾登法環|黑暗之魂|血源[诅詛]咒|[恶惡]魔城|塞尔达|薩爾達|ゼルダ|火影忍者|漩[涡渦]鸣人|うずまきナルト|海[贼賊]王|航海王|ワンピース(?:絵|イラスト)|死神bleach|鬼[灭滅]之刃|鬼滅の刃|咒[术術]回[战戰]|呪術廻戦|进击的巨人|進撃の巨人|七[龙龍]珠|[龙龍]珠[超改z]|[龙龍]珠同人|美少女[战戰]士|名侦探柯南|名偵探柯南|新世[纪紀]福音[战戰]士|エヴァンゲリオン|蜘蛛[侠俠]|蝙蝠[侠俠]|钢铁侠|鋼鐵人|漫威|超人[总總][动動][员員]|变形金刚|變形金剛|\b(?:yu[ -]?gi[ -]?oh\w*|ygo(?:tcg|ocg)?|dark[ -]?magician(?:[ -]?girl)?|yami[ -]?yugi|seto[ -]?kaiba|pok[eé]mon\w*|pikachu|charizard|digimon\w*|monster[ -]?hunter\w*|godzilla|ultraman|kamen[ -]?rider|touhou\w*|reimu|marisa[ -]?kirisame|youmu|hatsune[ -]?miku|miku|vocaloid\w*|genshin\w*|honkai\w*|arknights\w*|blue[ -]?archive\w*|wuwa|wuthering[ -]?waves|zenless[ -]?zone[ -]?zero|azur[ -]?lane|nikke|fate[ -]?grand[ -]?order|fgo|league[ -]?of[ -]?legends|hearthstone|magic[ -]?the[ -]?gathering|shadowverse|elden[ -]?ring|dark[ -]?souls|castlevania|zelda\w*|naruto\w*|one[ -]?piece|demon[ -]?slayer|jujutsu[ -]?kaisen|attack[ -]?on[ -]?titan|dragon[ -]?ball\w*|evangelion|marvel(?:comics)?|spider[ -]?man|batman|iron[ -]?man|transformers)\b/;
 const anime=/(?:二次元|动画人物|动画角色|动漫(?:插画|人物|角色|同人|风|立绘)|動漫(?:插畫|人物|角色|同人|風|立繪)|番剧|赛璐璐|賽璐璐|美少女|漫画[风絵]|漫畫風|萌系|[兽獸]耳娘|(?:游戏|遊戲|动画|動畫|卡通|原创|原創|ip|同人)[ -]?(?:角色|人物|立绘|立繪|人设|人設)|角色(?:设定|設定|设计|設計|立绘|立繪|原画|原畫)|oc(?:人设|人設|立绘|立繪)|同人(?:画|圖|图|插|絵|绘|繪|创作|創作)|二[创創]|番[剧劇]|アニメ|漫画イラスト|マンガ絵|ファンアート|キャラ(?:絵|デザ|クター(?:設定|デザイン|イラスト))|萌え絵|イラスト二次創作|二次[创創]作|애니(?:메이션|풍)|팬아트|캐릭터 ?(?:디자인|일러스트)|미소녀|웹툰|\b(?:anime\w*|manga(?:art)?|manhwa|webtoon\w*|vtuber\w*|live2d|fan[ -]?arts?|fan[ -]?illustrations?|original[ -]?characters?|character[ -]?(?:designs?|art|illustration|concepts?)|game[ -]?characters?|ip[ -]?characters?|cel[ -]?shad(?:ing|ed))\b)/;

 // A design subject is not evidence of a regional drawing style. Prefer concrete subject
 // tags over a generic character label. Input is limited to work metadata, never the search term.
 function classify(t,monster,robot,card){
  const character=/角色(?:设[计定]|設[計定]|原[画畫]|概念)|人物(?:设[计定]|設[計定]|原[画畫])|人[设設]图|キャラ(?:クター)?(?:デザ|設定)|캐릭터 ?(?:디자인|원화)|\bcharacter[ -]?(?:designs?|concepts?|sheets?|turnarounds?)\b/.test(t);
  const game=/(?:游戏|遊戲|手游|端游)(?:角色|美[术術]|原[画畫]|概念|场景|怪物|动作|武器|设定)|ゲーム(?:原画|アート|用)|게임 ?(?:원화|아트)|\b(?:(?:video[ -]?)?game[ -]?(?:concepts?|art|characters?|design)|for (?:a |the )?game|warcraft|taurens?|wow[ -]?fanart)\b|魔兽世界|魔獸世界/.test(t);
  const race=/(?:牛头人|牛頭人|牛头怪|半兽人|半獸人|食人魔|狼人|哥布林|兽人|獸人|牛魔王|米诺陶|ミノタウロス|オーク|ゴブリン|미노타우로스|오크)|\b(?:taurens?|minotaurs?|werewol(?:f|ves)|orcs?|ogres?|goblins?|trolls?|gnolls?|kobolds?|beastmen|beastfolk)\b/.test(t);
  const concept=/概念(?:[设設][计計]|美[术術]|[艺藝][术術]|原[画畫])|原[画畫][设設][计計]|场景原画|場景原畫|コンセプトアート|コンセプトデザイン|컨셉 ?아트|콘셉트 ?아트|\bconcept[ -]?(?:art(?:work)?s?|designs?|paintings?|sheets?)\b/.test(t);
  const specific=/怪[物兽獸]|魔物|生物|巨[龙龍]|[龙龍]|机甲|機甲|人外|非人形|异[兽形]|奇幻|幻想|ボス|モンスター|クリーチャー|몬스터|크리처|\b(?:creatures?|monsters?|dragons?|boss|beasts?|mechs?)\b/.test(t);
  const intent=/(?:[设設][计計定]|原[画畫]|概念|三[视視][图圖]|デザイン|設定|디자인|원화|designs?\b|concepts?\b|turnaround\b)/.test(t);
  const moves=/(?:动作|動作|攻[击擊]|技能|招式|连招|連招|[战戰]斗|打斗|打鬥|格斗|格鬥|剑术|劍術|武打|武[术術])(?:动作|動作|[动動][画畫])?(?:[设設][计計]|[分拆]解|研究|[连連][续續]|[练練][习習]|参考|參考|[动動][画畫])|アクション(?:デザイン|作画|ポーズ|シーン)|モーション(?:デザイン|集)|액션 ?(?:디자인|포즈|연출)|\b(?:action[ -]?(?:design|study|sequence|animation|poses?|choreography)|(?:character|game|creature)[ -]?motion[ -]?design|animation[ -]?(?:poses?|study|sheets?)|motion[ -]?stud(?:y|ies))\b/.test(t);
  const fight=/(?:[战戰][斗鬥]|打[斗鬥]|格[斗鬥]|[攻打][击擊]|挥剑|揮劍|[斩斬][击擊]|[连連][击擊]|出拳|踢腿|投技|武打|技能)(?:姿势|姿勢|动作|動作|动[态畫画]|動畫|設計|设计|连段|分解)|剑术动作|劍術動作|战斗姿态|攻撃モーション|戦闘モーション|格闘ポーズ|공격 ?모션|전투 ?포즈|\b(?:combat|fight(?:ing)?|attack|sword[ -]?(?:swing|slash)|kick|punch|strike|melee)[ -]?(?:poses?|motions?|actions?|anim(?:ations?)?|combos?|sequences?|cycles?|designs?|choreography|stud(?:y|ies))\b/.test(t);
  const pose=/动[态作]姿[势态]|動[態作]姿[勢態]|动态速写|動態速寫|姿势[练设][习计]|ポーズ練習|동세 ?연습|\b(?:(?:dynamic|action|combat|fight(?:ing)?|attack)[ -]?poses?|pose[ -]?(?:stud(?:y|ies)|design|practice)|gesture[ -]?drawings?)\b/.test(t);
  const breakdown=/(?:动作|動作|姿势|姿勢|招式|技能|动画|動畫|攻[击擊]|跑步|跳[跃躍])(?:分解|拆解|逐帧|逐幀|关[键鍵]帧|[连連][续續][动動]作|序列|过程[图圖])|[关關][键鍵][帧幀]|(?:走路|跑步|行走|奔跑)(?:循环|循環)|走りモーション|連続ポーズ|動作分解|동작 ?분석|\b(?:(?:animation|action|pose|motion|attack|movement)[ -]?(?:breakdown|sequence|key[ -]?frames?)|key[ -]?poses?|(?:walk|run|jump|attack|combat)[ -]?cycles?|sprite[ -]?sheets?)\b/.test(t);
  const action=moves||fight||pose||breakdown;
  const beast=monster||(race&&(character||concept||game||intent||action))||specific&&intent&&/(?:creature|monster|boss|beast|生物|怪物|魔物|巨龙|人外)/.test(t);
  const creatureDesign=beast&&(intent||game||race||character||fight||breakdown);
  const gameArt=game||creatureDesign||card||robot&&intent;
  const artwork=gameArt||concept||character||creatureDesign;
  const categories=[];
  if(gameArt)categories.push('游戏原画');
  if(artwork)categories.push('原画设计');
  if(action)categories.push('动作设计');
  if(creatureDesign)categories.push('怪物设计');
  if(character)categories.push('角色设计');
  if(robot)categories.push('机甲设计');
  if(card)categories.push('卡牌原画');
  if(fight)categories.push('战斗动作');
  if(pose)categories.push('动态姿势');
  if(breakdown)categories.push('动作分解');
  return categories;
 }

 // A drawn character posing for a selfie is still a drawing. Only use
 // explicit snapshot language here. Vague daily captions need the image.
 const snapshots=/自拍|对镜拍|對鏡拍|生活照|日常随拍|日常隨拍|随手拍照|隨手拍照|手机随拍|手機隨拍|自撮り|自撮写真|日常写真|セルフィー|셀카|일상사진|\b(?:selfies?|photo dump|daily snapshots?|outfit photos?|gym check[ -]?in)\b/;
 const drawn=/画了|畫了|手[绘繪]|[绘繪][画畫制]|插[画畫图圖]|[线線]稿|速写|速寫|原[画畫]|设定图|設計圖|角色设计|人体结构|素描|漫画|漫畫|描[いきく]|イラスト|絵を|일러스트|그렸|\b(?:illustrations?|drawings?|paintings?|painted|drew|drawn|sketch(?:es)?|concept art|fan ?art|figure study|character design)\b/;
 // An in-engine screenshot is a common way to show a 3D work on ArtStation.
 // Only exempt that term with rendering evidence, retaining photo and ad checks.
 const render=/3d(?:模型|建模|渲染|场景|角色|作品)|三维|三維|渲染|建模|レンダリング|モデリング|\b(?:3d|cgi|renders?|rendering|blender|zbrush|maya|marmoset|substance painter|ue[45]|unreal engine|in[- ]engine|game[- ]?ready|turntable|wireframe|sculpt(?:ure|ing)?)\b/i;
 function cameraText(item,text){
  return item.site==='artstation'&&render.test(text)?
    text.replace(/游戏截图|遊戲截圖|游戏画面截取|ゲーム画面|screenshots?/gi,' '):text;
 }
 function postBlocked(item,text){
  return /(?:摄影作品|實拍|实拍|实物图|ゲーム画面|screenshot|photography|cosplay|商品链接|抽奖|抽獎|お知らせ|通販開始|配信開始|配信告知|going live|live now|shop update|giveaway|#sponsored)/i.test(cameraText(item,text));
 }
 const comic=/漫[画畫](?![风風絵家式])|[条條短四]漫|[4四]格(?:漫|小[剧劇][场場])|[4四]コマ|マンガ(?!風|絵|家)|まんが|コミック|만화|웹툰|\b(?:web[ -]?comics?|comics?|manga|webtoons?|manhwa|manhua)\b(?![ -](?:style|inspired|con|artist)\b)/;
 function assess(item){
  if(!item||typeof item!=='object')return {photo:false,label:''};
  const flatTags=x=>Array.isArray(x)?x.join('\n'):x;
  const parts=[item.title,item.site==='bsky'&&typeof item.ipText==='string'?item.ipText:item.text,item.description,item.caption,flatTags(item.hashtags),flatTags(item.tags),item.visualTags,item.visualStyle,item.site,item.illustType];
  const prior=cache.get(item);
  if(prior&&parts.every((s,i)=>s===prior.parts[i]))return prior.result;
  const text=normalize(parts.slice(0,7).map(flat).join('\n'));
  const isPhoto=product.test(text)||camera.test(cameraText(item,text))||(snapshots.test(text)&&!drawn.test(text));
  let label='',categories=[];
  if(!isPhoto){
   const card=cards.test(text),robot=mecha.test(text)||/(?:^|[^\p{L}])高[达達](?![\p{L}\p{N}])/u.test(text);
   const monster=!unrelated.test(text)&&beasts.test(text);
   categories=classify(text,monster,robot,card);
   if(item.site==='pixiv'&&Number(item.illustType)===1||comic.test(text))categories.push('漫画');
   if(item.site==='artstation'&&render.test(text))categories.push('3D 渲染');
   if(/人体(?:解剖|结构|肌肉|比例|动态|速写|知识)|解剖(?:图|学|绘画)|美术人体|anatomy (?:study|drawing|diagram|for artists)|figure drawing|gesture drawing|筋肉の描き方|人体の描き方/i.test(text)){categories.push('人体结构');label='人体结构'}
   else if(card)label='卡牌原画';
   else if(robot)label='机甲设计';
   else if(categories.includes('怪物设计'))label='怪物设计';
   else if(monster)label='怪物与龙';
   else if(categories.includes('动作设计'))label='动作设计';
   else if(categories.includes('游戏原画'))label='游戏原画';
   else if(series.test(text))label='IP 角色与同人';
   else if(categories.includes('原画设计'))label='原画设计';
   else if(categories.includes('漫画'))label='漫画';
   else if(categories.includes('3D 渲染'))label='3D 渲染';
   else if(anime.test(text.replace(/(?:并非|非|不是|不属[于於])二次元|(?:not|non)[ -]?(?:anime|manga)/g,''))||['anime','jp','kr'].includes(item.visualStyle))label='二次元创作';
  }
  const result={photo:isPhoto,label,categories:Object.freeze(categories)};
  cache.set(item,{parts,result});
  return result;
 }
 return Object.freeze({postBlocked,photo:item=>assess(item).photo,label:item=>assess(item).label,categories:item=>assess(item).categories||[]});
})();
