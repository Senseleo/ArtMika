'use strict';
// Judge the subject of a remote image. A caption, a social post URL or a large
// word count alone says nothing about the image. Ambiguous cues are for the
// local picture classifier only. Keep these rules independent of AI screening.
const PostFilter=(()=>{
 const cache=new WeakMap();
 const reasons={
  post:'文字帖、截图、公告或创作日记',
  book:'书刊、读物或出版宣传',
  photo:'生活随拍或实物照片',
  booth:'展会摊位或周边陈列',
  diagram:'路线图或交通示意图',
  merch:'周边、冰箱贴或实物展示',
  card:'实体卡牌、改卡或卡片桌拍',
  fitness:'健身打卡或真人训练照'
 };
 const str=v=>typeof v==='string'?v:'';
 const flat=v=>Array.isArray(v)?v.filter(s=>typeof s==='string').join('\n'):str(v);
 const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\ufe0e\ufe0f]/gu,'')
  .replace(/(?:https?:\/\/|www\.)\S+|(?:^|\s)@[\w.\-\p{L}]+/gu,' ')
  .replace(/[‐‑‒–—_]/g,'-').replace(/[ \t]+/g,' ').trim();
 // Strong visual descriptions can be present in alt text or in the optional
 // image model's tags. X's navigation labels (Post, Reply, Views...) cannot.
 const screenshot=/(?:推文|推特|推[文特][页頁]面|推送|微博|[红紅]薯|小[红紅][书書]|朋友圈|聊天(?:[记記][录錄])?|[贴貼]文|帖子|[动動][态態]|社交(?:平台|媒体|媒體)|[笔筆][记記]|[长長]文|博文|[评評][论論][区區]?|[对對][话話])(?:的|内容|內容|页面|頁面)?截[图圖屏]|(?:文字|文本|聊天|推文)(?:[长長][图圖]|截[图圖屏])|(?:ツイート|ポスト|スマホ画面|チャット|sns)(?:の)?(?:スクショ|スクリーンショット)|(?:트윗|게시글|대화|카톡) ?(?:캡처|캡쳐|스크린샷)|\b(?:tweet|twitter|social[ -]media|chat|text[ -]message|instagram|bluesky|xiaohongshu)[ -]screenshots?\b|\bscreenshot of (?:an? |my |the )?(?:tweet|post|thread|text message|chat|conversation)\b/;
 const textPost=/(?:[纯純]文字?|文字[类類]?|文本|[长長]文|[图圖]文|[树樹]洞|吐槽|求助|避雷|[声聲]明|澄清|公告|[说說]明|置[顶頂]|[谈談]心)(?:[发發]?[帖贴貼]|[贴貼]文|[笔筆][记記]|推文|微博|博文|[动動][态態])|(?:推特|微博|小[红紅][书書]|各平台|社交平台)(?:[发發]文|[长長]文|[长長][图圖]文|文字|[纯純]文|[贴貼]文)|[纯純]文字[图圖]|文字卡片|文字排版[长長][图圖]|文字[动動][态態]|[长長]文分享|[发發]文截[图圖]|聊天[记記][录錄]|手[写寫](?:通知|公告|[声聲]明|告示|注意事[项項])|文字だけの(?:投稿|ポスト|ツイート)|手書き(?:の)?(?:お知らせ|注意書き|告知|お願い)|(?:텍스트|글자) ?(?:게시물|공지|카드)|손글씨 ?공지|\b(?:text[ -]only|plain[ -]text|long[ -]form|microblog|blog)[ -](?:post|tweet|thread|update|article)s?\b|\b(?:handwritten|written|text)[ -](?:notices?|announcements?|statement|apology)\b/;
 const notice=/(?:约稿|約稿|接稿|[开開]稿|停更|休刊|放假|搬家|延[迟遲]|[营營][业業]|[账帳賬][号號]|放送|直播|征稿|活动|活動|重要|紧急|緊急)(?:公告|通知|通告|[声聲]明|[说說]明|启事|啟事)|[致道]歉(?:信|公告|[声聲]明)|[长長]文[预預]警|[长長]篇大[论論]|(?:重要な?|大切な|緊急の?|休止の?|新刊の?)(?:お知らせ|ご報告|告知)|(?:중요|긴급|휴재) ?공지|\b(?:important|service|schedule|personal|commission|hiatus|shop)[ -](?:notice|announcement|update)s?\b/;
 const reading=/[读讀][书書](?:笔记|筆記|摘[录錄]|打卡|心得|分享|清[单單])|[读讀][后後]感|[书書](?:摘|评|評|单推荐|單推薦|刊[内內][页頁]|籍[内內][页頁])|[好新][书書](?:推荐|推薦|分享|速[递遞]|上市)|[长長]篇小[说說][连連][载載]|小[说說](?:正文|[连連][载載]|[试試][读讀]|推荐|推薦|推文|[书書][单單])|[读讀]物(?:推荐|推薦|分享)|[杂雜][志誌](?:[扫掃][图圖]|[内內][页頁])|[报報][纸紙][版内內]面|[电電]子[书書][试試][读讀]|文章(?:截[图圖]|摘[录錄])|[読讀]書(?:記録|ノート|感想文|日記)|書評|小説(?:本文|連載|試し読み)|雑誌(?:の)?(?:誌面|スキャン)|[读讀読]物(?:[\s「」『』]|$)|독서 ?(?:기록|노트|일기)|서평|소설 ?(?:본문|연재)|\b(?:book[ -]?(?:reviews?|recommendations?|lists?|excerpts?)|reading[ -](?:journal|list|log|notes)|novel[ -](?:excerpt|chapter)|magazine[ -](?:scan|spread)|newspaper[ -](?:page|article)|pages? (?:of|from) (?:a |an |the )?(?:book|magazine|novel))\b/;
 const cover=/(?:[书書]籍?|小[说說説]|[杂雜][志誌]|文[库庫]本?|[读讀読]物|期刊|同人[志誌]|画[册冊]|刊物|新刊|画集)(?:的|の)?(?:封面|[书書]封|表紙|[内內][页頁]|封皮)|[书書]封|(?:本|雑誌|書籍|単行本|文庫|小説|新刊|同人誌)(?:の)?(?:表紙|[见見]本誌|装丁)|(?:책|소설|잡지) ?(?:표지|커버)|\b(?:book|novel|magazine|paperback|manga|comic book)[ -](?:covers?|jackets?)\b/;
 const publication=/(?:[新好][书書]|小[说說説]|[杂雜][志誌]|[读讀読]物|文庫|画集|同人誌|新刊|単行本|書籍|書店).{0,26}(?:[预預]售|[发發]售|[发發]行|上市|已出版|発売|販売中|予約受付|頒布)|(?:[发發]售中|上市中|発売中|本日発売|予約開始|好評発売|刊行中).{0,36}(?:小[说說説]|[杂雜][志誌]|雑誌|[读讀読]物|文庫|新刊|書籍|同人誌|単行本|表紙)|\b(?:new book release|book launch|book promotion|book signing|book for sale|magazine out now)\b/;
 const booth=/[摊攤]位(?:[的上])?(?:[实實]拍|照[片]?|[现現][场場]|[陈陳]列|布置|展示|返[图圖])|[出摆擺][摊攤](?:照|[记記][录錄]|[现現][场場]|返[图圖]|[实實]拍)|(?:展[会會]|漫展|同人展|市集|同人祭|cp\d+)(?:的)?(?:[现現][场場]|返[图圖]|[摊攤]位|打卡|[摆擺][摊攤])|(?:谷子|周[边邊]|立牌|制品|同人本)(?:[陈陳]列|展示[柜櫃]|[实實]物|到[货貨]|[晒曬][图圖])|(?:スペース|ブース|売り場)(?:の)?(?:写真|設営|配置写真)|設営(?:完了|しました|できました|終わり)|(?:부스|굿즈) ?(?:사진|인증|진열|설치)|\b(?:(?:convention|comic[ -]con|artist[ -]alley|merch(?:andise)?)[ -](?:booth|table|display|haul)|(?:booth|table) (?:setup|is set up|photo)|display of (?:merchandise|prints|keychains))\b/;
 const photo=/[随隨]手拍|[随隨]拍|[实實]物(?:照|拍[摄攝])|(?:日常|生活|旅行|旅游|旅遊|街[头頭]|美食|探店|[骑騎]行|聚餐|宠物|寵物|出[游遊]|通勤|手机|手機|穿搭|健身|[风風]景)(?:[实實]拍|拍照|照(?:片|(?![明常旧舊]))|[摄攝]影|[记記][录錄]|打卡|拍[摄攝])|(?:日常|生活)快照|今日(?:份的?)?(?:早[餐饭飯]|午[餐饭飯]|晚[餐饭飯]|穿搭|美食)|(?:[骑騎]行|跑步|[运運][动動])(?:[码碼]表|里程|[记記紀][录錄]|[轨軌][迹跡])|(?:街拍|打卡照|生活[纪紀][录錄]|真人照片|[随隨]手一拍|[晒曬][猫貓狗娃]|[晒曬]美食|[晒曬]照|自拍照|[开開]箱照)|(?:日常|旅[行先]|ご飯|食事|ランチ|愛猫|愛犬|自転車|風景)(?:の)?写真|今日の(?:ごはん|ご飯|昼食|夕食|晩ご飯|ランチ|朝食)|(?:ビワイチ|アワイチ|ライド|ツーリング|マラソン|サイクリング|[0-9]{1,5} ?km).{0,8}(?:達成|完走|走破|してきた)|(?:일상|여행|음식|셀카|풍경|점심|라이딩) ?(?:사진|인증샷)|\b(?:photo[ -]?dump|daily[ -](?:snapshots?|pics?|photos?)|(?:travel|vacation|food|pet|family|outfit|lunch|cycling|holiday|phone)[ -](?:photos?|pics?|snapshots?)|photos? of (?:my|our) (?:breakfast|lunch|dinner|cat|dog|ride|bike|trip|holiday))\b/;
 const route=/手[绘繪](?:路[线線]|[线線]路)[图圖]|(?:交通|[导導]航|[会會][场場]|活[动動]|出行|旅游|旅行|[摊攤]位|店[铺鋪]|乘[车車]|地[铁鐵]|公交)(?:路[线線][图圖]|[线線]路[图圖]|地[图圖]|示意[图圖]|位置[图圖]|分布[图圖])|路[线線]示意[图圖]|(?:会場|周辺|交通|店舗|道順|アクセス|道案内|駅周辺|サークル配置)(?:の)?(?:案内[図圖]|地[図圖]|マップ|略[図圖])|(?:会場|店舗|駅)までの道順|(?:행사장|교통|행사|부스) ?(?:약도|안내도|지도)|\b(?:(?:route|directions?|transit|venue|store location|booth location|bus|subway|street)[ -]maps?|map of directions)\b/;
 // The topic can also be *drawn*. Do not turn a book-cover commission, a
 // comic about life or an illustrated game map into a text-only rejection.
 const drawn=/原[画畫]|插[画畫图圖]|背景[画畫]|背景[练練][习習]|[场場]景[设設][计計]|[绘繪][製制]|[场場]景[练練][习習]|[绘繪]本插[图圖]|[画畫]了|同人[图圖画畫]|[绘繪][画畫]|角色[设設][计計]|立[绘繪]|[条條短四]漫|四格|漫[画畫]|人体[结結][构構]|[动動]作分解|速[写寫]|[设設][计計]稿|(?:[游遊][戏戲]|ui|3d|地[图圖]|建[筑築])[设設][计計]|渲染|[绘繪]本|描[いきく]|イラスト|原稿|絵(?:を|画|です|と|の|\s|$)|マンガ|[4四]コマ|그렸|일러스트|그림|캐릭터|\b(?:artwork|fan[ -]?art|illustrations?|illustrated|paintings?|painted|drawings?|drawn|drew|character design|concept art|game art|cover art|background art|digital art|cityscape study|renders?|3d|comics?|manga|anatomy study)\b/;
 const bookHint=/新刊|[新好][书書]|出版|文庫|雑誌|[杂雜][志誌]|[读讀読]物|[书書]籍|単行本|装丁|刊行|同人[志誌]|[读讀][书書]|小[说說説]|소설|도서|\b(?:magazine|paperback|bookstore|novel|ebook|hardcover)\b/;
 const boothHint=/[摆擺出][摊攤]|[摊攤]位|漫展|展台|[场場]贩|同人展|お品書き|コミケ|コミティア|展示即売会|設営|スペース番号|부스|굿즈|\b(?:artist[ -]alley|merchandise|booth|comiket|merch haul)\b/;
 const dailyHint=/日常生活|生活碎片|[记記][录錄]生活|分享生活|探店|打卡|今天吃|[骑騎]行|[码碼]表|日常[记記][录錄]|自転車|サイクリング|ツーリング|食べてきた|行ってきた|お昼ご[飯は]|일상기록|맛집|\b(?:daily life|life lately|everyday life|my trip|bike ride|speedometer|odometer|cycling|lunch today|dinner today)\b/;
 const postHint=/[长長]文|图文分享|[发發]文|碎碎念|致歉|[声聲]明|公告|通知|告示|[说說]明[图圖]|招募|避雷|求助|[约約]稿[须須]知|注意事[项項]|お知らせ|告知|ご報告|注意書き|ご協力|お控えください|納品完了|募集開始|공지사항|알림|\b(?:announcement|notice|text post|tweet thread|status update|commission info|commissions? (?:are )?(?:open|closed))\b/;
 const cityPhoto=/(?:城市|都市|城建|建[筑築]|街景|街道|街[区區]|街[头頭]|夜景|[高大][楼樓]|[车車]站)(?:物|群|的|[风風]光|[风風]景|外[观觀])?(?:[实實]拍|照(?:片|(?![明常旧舊]))|拍照|[摄攝]影|航拍|抓拍|[镜鏡][头頭]|拍[摄攝])|(?:[实實]拍|航拍|抓拍|路[过過]拍的)(?:的)?(?:城市|都市|建筑|建築|街景|街道|城建|夜景)|(?:建築|街並み|街角|街中|都市|夜景|街の風景)(?:の)?(?:写真|撮影|スナップ)|(?:도시|건축|거리|야경) ?(?:사진|스냅)|\b(?:(?:city|cityscape|urban|street|building|architectural|architecture|skyline)[ -](?:photographs?|photography|photos?|snapshots?)|(?:photo|photograph|snapshot) of (?:an? |the )?(?:city|skyline|building|street|cityscape))\b/;
 const cityHint=/城市漫步|街[头頭]漫步|[扫掃]街|街歩き|街撮り|散策中|도시 산책|\b(?:city[ -]?walk|photowalk|street view)\b/;
 const postTitle=/^(?:推文|微博正文|[长長]文|[发發]文|[图圖]文帖|[纯純]文字?|小[红紅][书書][笔筆][记記]|文字分享|文字[长長][图圖]|社交[贴貼帖]|[纯純]文[发發]布|图文分享|[发發]帖|帖子|博文|[长長]微博|公告|告示|通知|[声聲]明|告知|お知らせ|ご報告|공지|tweet|announcement|text post|status update)$/;
 const bookTitle=/^(?:[读讀読]物|[书書]刊|[杂雜]志|[书書][单單]|[书書]摘|封面|小[说說説]|雑誌|독서|book cover)$/;
 const mapTitle=/^(?:路[线線][图圖]|[导導]航[图圖]|手[绘繪]路[线線]|道順|案内[図圖]|약도)$/;
 // Product names alone are ambiguous, especially on an artist's profile. A
 // drawing for a card or a keychain is a different subject from a photo of it.
 const merch=/冰箱(?:[贴貼]|磁[铁鐵]|磁[贴貼])|磁吸[贴貼]|[钥鑰]匙[扣圈]|[亚亞]克力|[镭鐳]射票|徽章|吧唧|立牌|[挂掛]件|手[办辦]|棉花娃娃|[买買晒曬吃]谷|谷子|(?<!城市|学校|地[铁鐵]|附近)周[边邊]|冷蔵庫(?:用|の)?マグネット|アク(?:スタ|キー|リル)|缶バッジ|キーホルダー|ぬいぐるみ|フィギュア|グッズ|냉장고 ?(?:자석|마그넷)|키링|아크릴|굿즈|뱃지|피규어|\b(?:(?:fridge|refrigerator)[ -]?magnets?|acrylic[ -](?:stands?|charms?)|key[ -]?(?:chains?|rings?)|plushies|enamel pins?|standees?|figurines?|merch(?:andise)?)\b/;
 const comparison=/(?:冰箱[贴貼]|冰箱磁[铁鐵贴貼]).{0,12}(?:区[别別]|區別|差[异異別别]|[对對]比|不一[样樣]|不同|真假|[选選]哪)|(?:[这這]?[两兩]个|[这這]?[两兩]個|[对對]比).{0,6}冰箱[贴貼]|マグネット.{0,10}(?:違い|比較)|냉장고 ?(?:자석|마그넷).{0,8}(?:비교|차이)|\b(?:difference between|compare|comparing|these two|both).{0,24}(?:fridge|refrigerator) magnets?\b/;
 const card=/卡牌|卡片|卡包|[晒曬]卡|[纸紙][质質]卡|卡[册冊]|卡套|[单單]卡|[实實]卡|改卡|卡[砖磚]|[闪閃]卡|集[换換]式|[宝寶]可[梦夢]卡|游[戏戯]王卡|遊[戲戯]王(?:卡|カード)|トレカ|ポケカ|カード|카드|포카|\b(?:(?:trading|collectible|pokemon|pokémon|magic|foil|altered|graded|physical|printed) cards?|card (?:alters?|sleeves?|binder|collection|grading|pulls?|slabs?)|booster (?:pack|box) opening|mtg|tcg|ocg|ptcg|ygo|ccg)\b/;
 const realCard=/[实實][体體]的?(?:集[换換]式)?(?:卡牌|卡片|[单單]卡)|[纸紙][质質]卡|[实實]卡(?:展示|改卡|[对對]比|收藏|[鉴鑑]定|[开開]箱)|(?:手工|[闪閃]卡|手[绘繪]|[实實][体體]|[镭鐳]射|[烫燙]金)改卡|改卡(?:[过過]程|成品|手工|[烫燙]金)|卡牌(?:拆包|[评評][级級]|[开開]包)|[实實][体體]集[换換]式|[晒曬]卡|卡[册冊]展示|拆卡包|[开開]卡包|(?:カード|トレカ|ポケカ)(?:の)?(?:開封|実物|現物|コレクション|自作加工)|(?:실물|실제) ?카드|카드 ?(?:개봉|실물|바인더)|\b(?:physical (?:trading )?cards?|card (?:in a sleeve|binder|slabs?|pulls?)|(?:foil|graded|sleeved) trading cards?|(?:psa|bgs|cgc)[ -]?(?:[1-9]|10)|booster (?:pack|box) opening|(?:hand[ -]painted|physical|foil) (?:mtg )?(?:card alters?|altered cards?))\b/;
 const fitness=/健身|健美|[练練]肌肉|[练練]背|[练練]腿|增肌|减脂|減脂|健体|腹肌|筋トレ|ジム(?:で|に|の|通い|自撮り)|ボディビル|헬스장|오운완|근력 ?운동|운동 ?인증|\b(?:gym|fitness|bodybuilding|workout|leg day|muscle progress|post[ -]?workout|weightlifting|training progress|physique)\b/;
 const realFitness=/自拍|[对對][镜鏡]|真人|健身[房室]?(?:照|打卡|[记記][录錄])|[训訓][练練]照|[变變]化[对對]比|[前后後]?[对對]比照|自撮り|鏡越し|トレ後の写真|セルフィー|셀카|인증(?:샷|사진)|눈바디|\b(?:selfies?|check[ -]?in|progress (?:pics?|photos?|shots?)|before[ -]and[ -]after|mirror (?:pics?|shots?)|(?:gym|workout|physique) (?:pics?|shots?))\b/;
 const realObject=/[实實](?:[物體体]|拍)|[现現][货貨]|[开開]箱|到[货貨手]|[晒曬][图圖物]|[晒曬]谷|[陈陳]列|[摆擺]拍|[样樣]品|[买買]到|收到(?:了|的|[周卡谷冰])|[贴貼]在冰箱|[拆开開]封|手持.{0,8}(?:卡|冰箱[贴貼]|立牌|周[边邊])|拿在手|[摆擺放铺鋪]在桌|桌上的|照片|拍照|[摄攝]影|実物|現物|届[いき]|開封|手に持|机の上|撮影|写真|실물|인증샷|사진|개봉|도착|\b(?:unboxing|haul|arrived|in (?:my )?hand|holding|on (?:a |my |the )?(?:desk|table|fridge)|flat[ -]?lay|photos?|photographs?|photography|snapshot|product shots?)\b/;
 const tableShot=/桌拍|桌[面上]拍(?:[摄攝]|照|[图圖]|$|\s)|桌上[实實]物|[实實]物平[铺鋪]|卓上撮影|物撮り|桌面[摆擺]拍|테이블 ?촬영|\b(?:tabletop|flat[ -]?lay|overhead) (?:photos?|photography|product shots?)\b/;
 const design=/[设設][计計][图圖]|[图圖]案[设設][计計]|卡(?:[图圖]|牌[画畫]|面[绘繪])|卡[牌面]?[设設][计計]|[头頭]像稿|[线線]稿|角色[图圖]|[周週][边邊][设設][计計]|[约約]稿|[动動]作[设設][计計]|素描|[临臨]摹|デザイン|描き下ろし|原[画畫]|원화|디자인|\b(?:designs?|character art|sketch(?:es)?|fanart|card art(?:work)?|digital painting|illustrator|concepts?|pose study|figure study)\b/;
 const plaque=/[祈许許][愿願](?:木|[挂掛])?牌|[绘繪絵]馬|[绘繪]马|[祈许許][愿願]木[札板]|소원 ?(?:나무패|목판)|\b(?:ema|wooden) (?:prayer|votive|wish(?:ing)?) (?:plaques?|tablets?)\b/;
 const withPen=/[带帶附配和]着?[笔筆]|[笔筆]和|[签簽]字[笔筆]|[马馬]克[笔筆]|[写寫]下心[愿願]|ペン|願い(?:事)?を?書[いき]|펜과|소원을 적|\b(?:with |and |next to )(?:a )?(?:pen|marker)\b/;
 function physicalSubject(s,art){
  const ema=plaque.test(s),cards=card.test(s),goods=ema||merch.test(s),training=fitness.test(s),table=tableShot.test(s);
  if(!cards&&!goods&&!training&&!table)return '';
  const physical=table||realObject.test(s);
  let kind='';
  if(cards&&(physical||realCard.test(s)))kind='card';
  else if(goods&&(physical||comparison.test(s)||ema&&withPen.test(s)))kind='merch';
  else if(training&&(physical||realFitness.test(s)))kind='fitness';
  else if(table)kind='photo';
  if(art||design.test(s))return kind?'?'+kind:'';
  if(kind)return kind;
  return cards?'?card':goods?'?merch':'?fitness';
 }
 // A publication announcement or diary update describes the post as a
 // whole. In contrast, only the pictured slide can identify a tutorial cover.
 const issue=/\d{1,4}(?:\s*[・/、-]\s*\d{1,2})?\s*(?:月[号號]|[号號]|期)|第\s*\d+\s*[期卷]|月刊|季刊|週刊|[杂雜][志誌]|雑誌|文[艺藝]春秋|オール[読讀]物|[書书]刊|동인지|잡지|\d+월호|\b(?:magazine|journal|issue (?:no\.?|#)?\s*\d+|[a-z]+ \d{4} issue)\b/;
 const imprint=/[发發]售中|新刊[发發]行|[现現]已[发發]售|正式[发發]行|刊[载載]|登[载載]|[连連][载載][于於]|收[录錄][于於]|出版上市|発売中|本日発売|発売され|発売の|好評発売|刊行中|掲載|収録され|に載って|발매 중|게재|수록되|\b(?:published in|featured in|appears? in|on sale now|out now|now available|in the latest issue)\b/;
 const diary=/[创創]作(?:活[动動]|[过過]程)?(?:日[记記誌志]|[周週][报報]|[周週][记記]|月[报報])|(?:活動|制作|作業|製作)日記(?:更新|\s*\d{4}|を更新)|日記(?:を)?更新(?:しました|した|です|中|!|[ \n]|$)|(?:更新了?|本[周週])(?:我的|了)?[创創]作[记記][录錄]|창작 ?(?:활동 ?)?(?:일지|일기|주간보고)|\b(?:(?:creative|artist['’]?s?|production|development) (?:diary|journal update|weekly report)|(?:updated (?:my |the )?|new )diary (?:post|entry))\b/;
 const tutorial=/教程|教[学學]|[绘繪][画畫][干乾][货貨]|[画畫]面太[乱亂]|(?:如何|怎[么麼][样樣]?|怎[样樣])(?:整理|[简簡]化|[优優]化|[组組][织織]|[处處]理|安排|改善)[画畫]面|[画畫]面整理|[画畫]面[杂雜][乱亂]|[画畫]面[构構][图圖]技巧|描き方|メイキング|講座|チュートリアル|그리기 강좌|튜토리얼|\b(?:tutorials?|how to (?:draw|paint|organize|simplify)|art tips?|composition tips?)\b/;
 const jpShoot=/撮(?:った|ってきた|りまし[たて]|らせていただいた)(?:時の|昔の|一枚|もの|写真)|写真好きな人|写真で伝えたい|写真(?:を|の)?(?:放出|公開|撮[っり影]|載せ|アップ|投稿|まとめ|記録|整理|日記|散歩|垢|集)|(?:[风風]景|景色|自然|祭り?|祭典|祭礼|縁日|花火(?:大会)?|放生会|ステージ|イベント|会場|ライブ|旅先|夜空|山|海|空|神社|街角|日常|街中)(?:の|で|での|にて|現地|当日の|の時に)?(?:撮影|撮った|撮ってきた|写真|スナップ)|(?:祭り?|祭典|放生会)(?:の|当日の)?(?:現場|会場の様子)|(?:撮影|現地)(?:してきた|しました|した写真|スナップ)|(?:^|[\s#【])(?:写真|写真好き|写真部|風景撮影|祭り撮影|祭典撮影|スナップ写真)(?:[】\s#、。!]|$)/;
 const photoStudy=/写真(?:風|みたい|のよう|っぽい|模写|トレス|加工|参考|(?:を|が|から|の)?(?:元|もと|基|参考|資料|模写|見て|描[いきく]))|フォトバッシュ|(?:照片|[摄攝]影)(?:[风風]格|参考|[临臨]摹)|\b(?:photo (?:reference|study)|painted from a photo)\b/;
 function classify(title,body){
  const all=title+'\n'+body;
  const label=title.replace(/^[#【「〔\[]+|[。!】」〕\]]+$/g,'');
  if(issue.test(all)&&imprint.test(all))return 'book';
  if(diary.test(all))return 'post';
  if(tutorial.test(all))return '?cover';
  if(screenshot.test(all))return 'post';
  if(photoStudy.test(all))return '';
  const conditional=drawn.test(all)?'?':'';
  if(booth.test(all))return conditional+'booth';
  const product=physicalSubject(all,conditional);
  if(product&&product[0]!=='?')return product;
  if(photo.test(all)||cityPhoto.test(all)||jpShoot.test(all))return conditional+'photo';
  if(route.test(all)||mapTitle.test(label))return conditional+'diagram';
  if(reading.test(all)||cover.test(all)||publication.test(all)||bookTitle.test(label))return conditional+'book';
  if(textPost.test(all)||notice.test(all)||postTitle.test(label))return conditional+'post';
  if(product)return product;
  if(boothHint.test(all))return '?booth';
  if(dailyHint.test(all)||cityHint.test(all))return '?photo';
  if(/手[绘繪]地[图圖]|路[线線][图圖]|道順|案内図|道案内|周辺地図|약도|\b(?:road map|directions to)\b/.test(all))return '?diagram';
  if(bookHint.test(all))return '?book';
  if(postHint.test(all))return '?post';
  return '';
 }
 function assess(r){
  if(!r||typeof r!=='object'||r.disk||r.site==='local'||r.site==='prints')return '';
  // Bluesky's aggregate text includes the author's profile and every sibling
  // image. Prefer the caption and alt text of this image when available.
  const bsky=r.site==='bsky'&&typeof r.ipText==='string';
  const parts=[r.title!==r.style?str(r.title):'',bsky?r.ipText:str(r.text),str(r.alt),str(r.caption),str(r.description),flat(r.hashtags),flat(r.visualTags),str(r.author),str(r.accountHandle)];
  const previous=cache.get(r);
  if(previous&&parts.every((v,i)=>v===previous.parts[i]))return previous.result;
  // Remove the repeated credit in an extracted page title before checking
  // for artwork evidence. On pixiv this suffix can say "illustration" even
  // when the user posted a photo of their printed work.
  const original=parts[0].slice(0,512);
  const title=original.replace(/\s+-\s+.{1,90}的(?:插[画畫]|漫[画畫]|作品)$/u,'');
  let body=parts.slice(1,7).join('\n').slice(0,14500);
  if(original!==title)body=body.replaceAll(original,title);
  for(const name of parts.slice(7))if(name.length>=2)body=body.replaceAll(name,' ');
  const result=classify(norm(title),norm(body));
  cache.set(r,{parts,result});
  return result;
 }
 return Object.freeze({
  reason:r=>reasons[assess(r)]||'',
  hint:r=>assess(r).replace(/^\?/,'')
 });
})();
