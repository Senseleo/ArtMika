'use strict';
const Keywords = (()=>{
 const notes={
  'print-a0':'葛飾北斎 Hokusai Great Wave Kanagawa 蓝色 靛蓝 白色 米色 海浪 巨浪翻卷 浪花飞溅 大海 海景 木船 渔船 船夫 富士山 雪山 远山 云 天空 低视角 近大远小 动态 对角线 弧线 风景',
  'print-f0':'Hiroshige 浅草 白猫 猫咪 背影 蹲坐 室内 日式木格窗 窗台 窗外 框景 田野 平原 远山 富士山 雪山 雁群 飞鸟 渐变天空 蓝色 橙色 红色 暮色 晚霞 风景',
  'print-g0':'葛飾北斎 Hokusai 牡丹花 花卉 盛开 花瓣 花苞 蝴蝶 飞舞 昆虫 植物 树叶 枝叶 绿叶 青绿色 白色 粉色 红色 米色背景 留白 对角线 特写',
  'print-h2':'Yoshitoshi 日本古风 和服 黑衣 武士 佩刀 持剑 人物 全身 站姿 侧身 回头 遮脸 新月 弯月 月亮 夜晚 春天 樱花 落花 花瓣随风飘落 大风 树干 布幔 飘带 动态 黑色 黄色 绿色 粉色',
  'print-h3':'Yoshitoshi 日本古风 男性 人物 全身 站姿 背影 回头 仰望 侧脸 发髻 黑色和服 花纹 大朵菊花 红色 花瓣 落花 夜晚 满月 月亮 蓝色天空 留白',
  'print-i0':'Hiroshige 日本 夏季 烟花 烟火大会 夜空 夜景 夜晚 河流 江面 木桥 桥梁 人群 小船 船只 剪影 灯光 城市 风景 远景 俯视 蓝色 黑色 暗色',
  'print-j0':'Hiroshige 秋天 枫叶 红叶 橙色 红色 树干 树枝 前景 框景 河流 蓝色 水面 远山 村庄 屋顶 树林 田园 天空 渐变 风景 远景',
  'print-k0':'葛飾北斎 Hokusai Red Fuji 富士山 红色 赤富士 山峰 雪山 积雪 树林 绿色 山脚 蓝色 天空 白云 横向云带 风景 远景 三角构图',
  'print-w0':'Koson 白鹭 鹭鸟 鸟群 五只 长颈 羽毛 雪花 飘雪 下雪 冬天 灰色天空 白色 浅色 留白 极简 特写 群像 动物',
  'print-d4':'Koson 乌鸦 黑鸟 飞鸟 侧面 栖息 树干 树枝 枯枝 雪景 积雪 冬天 黑色 白色 米色 灰色 黑白 留白 极简 对角线 动物',
  'print-e0':'Alphonse Mucha 穆夏 装饰画 海报 西洋复古 女子 女性 人物 侧脸 侧面 左侧 半身 肖像 特写 长发 金发 橙发 卷发 飘发 华丽头饰 珠宝 宝石 项链 耳坠 星座 十二星座 星盘 圆环 光环 花纹 边框 对称 圆形构图 暖色 金色 蓝色 棕色',
  'print-b1':'Hiroshige 夏天 大雨 暴雨 斜雨 雨天 阴天 乌云 雨伞 行人 奔跑 木桥 桥梁 河流 江面 竹筏 船夫 远岸 俯视 对角线 风景 蓝绿色 青色 灰色'
 };
 // Search metadata shared with Discovery. The first four fields are native search terms.
 const subjects=Object.freeze(`
游戏原画|ゲーム原画|game concept art|게임 원화|遊戲原畫|游戏概念设计|gameconceptart|게임원화
原画设计|コンセプトアート|concept art|컨셉 아트|原畫設計|概念设计|概念美术|concept design|conceptart|conceptdesign|컨셉아트|콘셉트 아트
动作设计|アクション作画|action design|액션 디자인|動作設計|动作设定|actiondesign|action animation|アクションデザイン|액션디자인
战斗动作|攻撃モーション|combat animation|공격 모션|戰鬥動作|攻击动作|打斗动作|格斗动作|attack animation|combat pose|fight choreography|combat poses|fighting poses
动态姿势|アクションポーズ|dynamic poses|액션 포즈|動態姿勢|action poses|action pose|dynamic pose|dynamicposes
动作分解|動作分解|animation breakdown|동작 분석|动作拆解|动作序列|关键姿势|action sequence|key poses|animation keyframes
美术解剖|美術解剖学|artistic anatomy|미술 해부학|美術解剖|美术人体结构|美術人體結構|人体解剖|人體解剖|艺用解剖|解剖学|anatomy for artists|anatomy study|anatomy studies|figure anatomy
肌肉结构|筋肉の描き方|muscle anatomy|근육 구조|肌肉|肌群|肌肉走向|筋肉|musculature|muscles
骨骼结构|骨格|skeletal anatomy|골격 구조|骨骼|骨架|骨格図|skeleton|skeletal structure
头部结构|頭部の描き方|head construction|두상 구조|头骨|頭蓋骨|頭部構造|head anatomy|skull study
背部结构|背中の描き方|back anatomy|등 근육|背部肌肉|背肌|背部|back muscles
腰部结构|腰の描き方|waist anatomy|허리 구조|腰部肌肉|腰部|waist study
肩部|肩の描き方|shoulder anatomy|어깨 구조|肩颈|肩膀|肩胛骨|肩部结构|shoulders|scapula
胸腔|胸郭|rib cage|흉곽|胸廓|ribcage
骨盆|骨盤|pelvis|골반|髋部|髋关节|股関節|hip anatomy
手臂|腕の描き方|arm anatomy|팔 구조|手臂结构|前臂|上臂|小臂|胳膊|arm study|forearm|upper arm
腿部|脚の描き方|leg anatomy|다리 구조|腿部结构|大腿|小腿|膝盖|膝关节|leg study|leg muscles
手势|手のポーズ|hand poses|손 포즈|手势参考|手部动作|hand pose|hand gestures
手指|指の描き方|finger anatomy|손가락 구조|手指结构|fingers|finger study
握拳|握り拳|clenched fist|주먹 쥐기|握拳手势|拳头|握りこぶし|fist drawing
动作参考|ポーズ集|pose reference|포즈 자료|動作參考|姿势参考|姿态参考|动态参考|姿勢參考|ポーズ資料|pose references|action reference|pose study|pose studies|pose sheet|posing reference
飞踢|飛び蹴り|jump kick|날아차기|踢腿|踢击|踢击动作|蹴り|kicking|flying kick|high kick
出拳|パンチ|punching|펀치|挥拳|拳击动作|打拳|punch|punch pose
下蹲|しゃがむ|crouching|쪼그리기|蹲姿|蹲下|squatting|crouch
弯腰|前屈み|bending forward|허리 굽히기|俯身|前倾|bending over
转身|振り返り|turning pose|돌아서기|扭转|躯干扭转|转体|ひねり|twisting torso|body twist
阿米娅|アーミヤ|Amiya|아미야|阿米婭
凯尔希|ケルシー|Kal'tsit|켈시|凱爾希
雷电将军|雷電将軍|Raiden Shogun|라이덴 쇼군|雷電將軍
芙宁娜|フリーナ|Furina|푸리나|芙寧娜
纳西妲|ナヒーダ|Nahida|나히다|納西妲
胡桃|胡桃|Hu Tao|호두
甘雨|甘雨|Ganyu|감우
星见雅|星見雅|Hoshimi Miyabi|호시미 미야비|星見雅
雾雨魔理沙|霧雨魔理沙|Marisa Kirisame|키리사메 마리사|魔理沙|Kirisame Marisa
怪物设计|モンスターデザイン|monster design|몬스터 디자인|怪物設計|怪兽设计|怪獸設計|怪物设定|魔物设计|生物设计|クリーチャーデザイン|creature design|monsterdesign|creaturedesign|몬스터디자인|크리처 디자인|크리처디자인
卡牌原画|カードイラスト|card art|카드 일러스트|卡牌原畫|卡牌插画|卡牌插畫|卡图|卡圖|卡绘|卡繪|カードアート|trading card art|tcg art|card illustration|cardart|tcgart|카드일러스트
机甲设计|メカデザイン|mecha design|메카 디자인|機甲設計|机甲设定|机械设计|メカニックデザイン|mech design|mechadesign|mechdesign|메카디자인
机甲|メカ|mecha|메카|機甲|机械|mech|メカロボ
龙|ドラゴン|dragon|드래곤|龍|巨龙|巨龍|竜|dragons|ドラゴンイラスト|dragonart
怪物|モンスター|monster|몬스터|怪兽|怪獸|怪獣|魔物|クリーチャー|monsterart|monsters|creature|creatures|괴물|크리처
游戏王|遊戯王|Yu-Gi-Oh|유희왕|遊戲王|游戏王OCG|遊戯王OCG|遊☆戯☆王|遊☆戲☆王|yugioh|yu gi oh|yugioh art|ygo
青眼白龙|青眼の白龍|Blue-Eyes White Dragon|푸른 눈의 백룡|青眼白龍|青眼の白竜|青眼の白龙|蓝眼白龙|藍眼白龍|ブルーアイズ・ホワイト・ドラゴン|ブルーアイズホワイトドラゴン|ブルーアイズ|blue eyes white dragon|blueeyeswhitedragon|푸른눈의백룡
青眼究极龙|青眼の究極竜|Blue-Eyes Ultimate Dragon|궁극의 푸른 눈의 백룡|青眼究極龍|青眼の究極龍|blue eyes ultimate dragon|blueeyesultimatedragon
真红眼黑龙|真紅眼の黒竜|Red-Eyes Black Dragon|붉은 눈의 흑룡|真紅眼黑龍|真紅眼の黒龍|真红眼黑龍|レッドアイズ・ブラックドラゴン|レッドアイズ・ブラック・ドラゴン|レッドアイズ|red eyes black dragon|redeyesblackdragon|붉은눈의흑룡
星尘龙|スターダスト・ドラゴン|Stardust Dragon|스타더스트 드래곤|星塵龍|スターダストドラゴン|stardustdragon
黑魔导女孩|ブラック・マジシャン・ガール|Dark Magician Girl|블랙 매지션 걸|黑魔术少女|黑魔導女孩|ブラックマジシャンガール|darkmagiciangirl
武藤游戏|武藤遊戯|Yugi Muto|무토 유우기|武藤遊戲|yugi mutou
海马濑人|海馬瀬人|Seto Kaiba|카이바 세토|海馬瀨人|kaiba seto
宝可梦|ポケモン|Pokémon|포켓몬|寶可夢|口袋妖怪|精灵宝可梦|神奇宝贝|ポケットモンスター|pokemon
喷火龙|リザードン|Charizard|리자몽|噴火龍
皮卡丘|ピカチュウ|Pikachu|피카츄|皮卡邱
数码宝贝|デジモン|Digimon|디지몬|數碼寶貝|数码暴龙
高达|ガンダム|Gundam|건담|機動戦士ガンダム|機動戰士鋼彈|机动战士高达|鋼彈|高達|敢达
怪物猎人|モンスターハンター|Monster Hunter|몬스터 헌터|怪物獵人|魔物獵人|モンハン|monsterhunter|몬스터헌터
万智牌|マジック・ザ・ギャザリング|Magic the Gathering|매직 더 개더링|魔法风云会|萬智牌|mtg
东方Project|東方Project|Touhou Project|동방 프로젝트|东方计划|東方計畫|touhou|touhouproject|동방프로젝트
博丽灵梦|博麗霊夢|Reimu Hakurei|하쿠레이 레이무|博麗靈夢|灵梦|霊夢|hakurei reimu
魂魄妖梦|魂魄妖夢|Youmu Konpaku|콘파쿠 요우무|妖梦|妖夢|konpaku youmu
初音未来|初音ミク|Hatsune Miku|하츠네 미쿠|初音未來|hatsunemiku
原神|原神|Genshin Impact|원신|genshin|genshinimpact
崩坏星穹铁道|崩壊スターレイル|Honkai Star Rail|붕괴 스타레일|崩铁|崩鐵|星穹铁道|崩坏:星穹铁道|崩壊:スターレイル|スターレイル|honkaistarrail|honkai: star rail
绝区零|ゼンレスゾーンゼロ|Zenless Zone Zero|젠레스 존 제로|絕區零|ゼンゼロ|zenlesszonezero
明日方舟|アークナイツ|Arknights|명일방주
蔚蓝档案|ブルーアーカイブ|Blue Archive|블루 아카이브|碧蓝档案|蔚藍檔案|ブルアカ|bluearchive|블루아카이브
`.trim().split('\n').map(row=>Object.freeze(row.split('|'))));
 // First term is the display label. Long phrases take precedence over their parts.
 const dict=`
蓝色|藍色|蓝|青色の|青い|ブルー|blue|navy|azure
红色|紅色|红|赤い|赤色|レッド|red|crimson|scarlet
绿色|綠色|绿|緑色|緑|green
白色|白い|ホワイト|white|白
黑色|黒い|黒色|ブラック|black|黑|黒
紫色|紫|purple|violet
黄色|黄|黄色い|yellow
金色|金黄|黄金色|gold|golden
粉色|粉红|ピンク|pink
橙色|橘色|オレンジ|orange
青色|青绿|水色|cyan|teal|turquoise
灰色|グレー|gray|grey
暖色|暖色调|暖調|warm tones|warm colors
冷色|冷色调|冷調|cool tones|cool colors
明亮|亮调|高调|bright
暗调|暗色|暗黑|低调|dark
黑白|单色|モノクロ|monochrome|black and white
夜晚|夜景|夜空|夜间|夜の|夜|밤|야경|night|nighttime
黄昏|夕阳|落日|日落|暮色|夕暮れ|晚霞|夕焼け|黄昏时分|sunset|dusk
春天|春季|春|spring
秋天|秋季|秋|autumn|fall
冬天|冬季|冬|winter
雪|下雪|白雪|雪景|飘雪|雪花|积雪|積雪|설경|눈 내리는|snow|snowy|snowfall
雨天|暴雨|下雨|大雨|骤雨|雨|비 오는|rain|rainy|rainstorm
雨伞|伞|傘|umbrella|umbrellas
海浪|波浪|浪花|巨浪|大浪|浪涛|大波|波しぶき|波|wave|waves
大海|海景|海洋|海边|海|ocean|sea|seascape
沙滩|海滩|海岸|浜辺|砂浜|beach|shore
瀑布|滝|waterfall
湖泊|湖面|湖畔|湖|lake
赤富士|红富士|red fuji
富士山|富士|mount fuji|mt fuji|fuji
山峰|远山|雪山|山脉|高山|山|mountain|mountains
河流|河面|江面|河|川|river
水面|湖面|水辺|water
天空|空の|青空|青天|蓝天|空|sky
日出|朝阳|清晨|晨曦|朝焼け|日の出|sunrise|dawn
云|白云|雲|cloud|clouds|cloudy
月夜|月下|月夜の|달밤|moonlit night|moonlit|moonlight
满月|圆月|満月|보름달|full moon
弯月|月牙|新月|三日月|crescent moon
月亮|月光|月色|月|moon|moonlight
烟花|花火|烟火|煙火|firework|fireworks
桥梁|大桥|木桥|桥|橋|bridge
船|舟|小船|渔船|boat|boats|ship
树林|森林|林间|森|forest|woods
树枝|枝条|枯枝|枝|branch|branches
树|树木|樹木|樹|tree|trees
红叶|红枫|枫叶|枫树|紅葉|もみじ|maple
樱花|櫻花|桜|さくら|sakura|cherry blossom
牡丹|牡丹花|peony|peonies
花瓣|落花|花びら|petals|petal
花卉|鲜花|花朵|花|flowers|flower|floral
蝴蝶|蝶々|蝶|butterfly
白鹭|白鷺|egret|egrets|heron|herons
乌鸦|烏鴉|カラス|鴉|crow|raven
鸟|鳥|飞鸟|鸟群|bird|birds
猫|貓|猫咪|ねこ|ネコ|cat|kitten
窗|窗户|窗台|窓|window
女性|女孩子|美少女|女生|少女|女孩|女子|女人|女の子|女の人|女骑士|女騎士|女剣士|미소녀|소녀|여자|여기사|girl|girls|1girl|animegirl|female|woman|lady
男性|少年|男子|男孩|男生|男人|男の子|소년|남자|boy|1boy|male|man
人物|角色|キャラクター|キャラ|캐릭터|person|character|characters
短发|短髪|ショートヘア|short hair|shorthair
长发|长头发|長髪|ロングヘア|long hair|longhair
双马尾|雙馬尾|ツインテール|twintails|twin tails
马尾|馬尾|ポニーテール|ponytail
头饰|发饰|髪飾り|headdress|hair ornament
珠宝|首饰|宝石|ジュエリー|jewels|jewelry
星座|黄道十二宫|十二星座|星盘|zodiac|constellations
金发|金髮|金髪|금발|blonde|blond
白发|银发|白髮|銀髮|白髪|銀髪|백발|은발|흰머리|white hair|silver hair|white-haired|silver-haired|whitehaired|whitehair|silverhair
黑发|黑长直|黒髪|흑발|black hair
红发|赤髪|적발|red hair|redhead
蓝发|青髪|청발|blue hair
粉发|桃髪|ピンク髪|분홍머리|pink hair
紫发|紫髪|보라머리|purple hair
和服|浴衣|着物|kimono|yukata
武士|侍|サムライ|samurai
剑|劍|大剑|长剑|持剑|握剑|执剑|佩刀|刀剑|太刀|日本刀|剣|검사|검을|검객|대검|장검|sword|swords|swordsman|swordswoman|greatsword|katana
持刀|握刀|刀を持つ|칼을 든|holding a blade|holding a katana
挥剑|挥砍|揮劍|剣を振る|검 휘두르기|sword swing|swinging sword
拔剑|拔劍|抜剣|발검|drawing sword|drawing a sword|unsheathing
拔刀|抜刀|발도|drawing a katana
双刀|双剑|二刀流|쌍검|dual blades|dual swords|dual wielding
盾牌|盾|shield
长枪|長槍|槍|spear|lance
斗篷|披风|マント|망토|cape|cloak
裙摆|スカートの裾|치맛자락|skirt hem
翅膀|羽翼|翼|날개|wings
战斗|战场|格斗|戦闘|battle|combat|fighting
攻击|斩击|攻撃|attack|slash
盔甲|铠甲|重甲|鎧|armor|armour
骑士|騎士|기사|knight
魔法师|法师|魔女|魔術師|魔法使い|mage|witch|wizard
城堡|古堡|城池|お城|古城|고성|castle|fortress
教堂|教会|教會|聖堂|church|cathedral
塔楼|尖塔|高塔|塔|tower|spire
建筑|建物|建築|architecture|building
雾|薄雾|浓雾|霧|mist|fog|misty|foggy
遗迹|废墟|遺跡|ruins
城市|都市|街景|街並み|city|cityscape
哥特|哥特式|哥特风|哥德式|ゴシック|고딕|gothic
奇幻|幻想|ファンタジー|fantasy
科幻|サイエンスフィクション|sci fi|sci-fi|scifi
赛博朋克|赛博|サイバーパンク|cyberpunk
二次元|动漫|动画|アニメ|애니|anime|animeart
像素|像素画|像素风|ドット絵|ピクセル|픽셀아트|pixelart|pixel art|pixel
游戏|ゲーム|game|games|gamedev
立绘|立繪|立ち絵|캐릭터 일러스트|character art|character sprite|character illustration
角色设计|角色设定|人设|キャラクターデザイン|キャラデザ|캐릭터디자인|character design|characterdesign
概念设计|原画|概念美术|コンセプトアート|concept art|conceptart
赛璐璐|三渲二|セル画|セルルック|cel shading|cel shaded
风景|景色|场景|背景|風景|環境|landscape|scenery|background|environment
插画|插圖|插图|イラスト|일러스트|illustration|artwork
日式|日系|日风|和风|日本|和風|日本風|japanese|japan
韩系|韩式|韩风|韩漫|韓国風|韓国イラスト|한국|웹툰|korean|manhwa
制服|校服|水手服|セーラー服|교복|school uniform|uniform
战斗姿势|战斗姿态|構え|전투 자세|fighting stance|battle pose
三视图|三視図|三面図|turnaround|model sheet
浮世绘|浮世絵|ukiyo-e|ukiyoe
新艺术|新藝術|art nouveau
水彩|watercolor|watercolour
人体|人體|人体デッサン|figure drawing|human figure|인체 드로잉|anatomy|人体结构|人体構造|인체 구조
人体动态|人體動態|gesture drawing|ポーズ練習|인체 포즈
躯干|胴体|torso|軀幹|몸통
手部|手の描き方|hand drawing|手部结构|손 그리기|手部练习|手掌|hand anatomy|hand studies|hand study|hands study|hand sketches
足部|足の描き方|foot drawing|脚部结构|발 그리기|脚部|足部结构|foot study|foot anatomy|feet study
线稿|草稿|速写|線画|ラフ|sketch|lineart
全身|全身像|전신|full body|full-body|fullbody
半身|上半身|バストアップ|반신|half body|bust
肖像|人像|ポートレート|portrait
侧脸|侧面|侧颜|側面|横顔|옆모습|profile view|side view
回头|回眸|振り向き|돌아보기|looking back
正面|正脸|正面像|정면|front view|facing viewer
背影|背面|背对|背身|後ろ姿|後ろ向き|背中|뒷모습|back view|rear view|backview|from behind|facing away
站姿|站立|立ち姿|서있는|standing
坐姿|坐着|座る|座り|앉아|sitting|seated
奔跑|跑步|疾跑|走る|달리기|running|sprinting
跳跃|腾空|跃起|跳起|ジャンプ|점프|jumping|leaping
特写|近景|アップ|close up|close-up
远景|遠景|wide shot|long shot
俯视|俯瞰|鸟瞰|부감|from above|high angle
仰视|仰拍|低视角|あおり|アオリ|앙각|low angle
留白|负空间|余白|negative space
对角线|斜构图|对角构图|斜め|diagonal
框景|框架构图|framing
竖构图|竖版|竖屏|竖图|縦長|vertical
横构图|横版|横屏|横图|横長|horizontal
正方形|方图|方形|square
逆光|背光|역광|backlight|backlit
剪影|シルエット|silhouette
动态|动势|动作|アクション|action|dynamic
穆夏|慕夏|ミュシャ|mucha
北斋|北齋|hokusai
广重|広重|hiroshige`.trim().split('\n').map(s=>s.split('|'));
 const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[_#]/g,' ').replace(/\s+/g,' ').trim();
 const terms=new Map();
 for(const group of [...dict,...subjects])for(const v of group)terms.set(norm(v),group);
 const stop=/^(?:请|帮我|给我|找一下|查找|寻找|搜索|想要|我想|找|看看|一个|一张|一些|那种|那样|那类|带有|有|和|与|的|里|上|中|以及|参考图|参考|图像|图片|画面|作品|美图|风格|构图|图|画|是|为|の|と|に|を|a|and|an|the|in|on|of|with|from|art|image|reference)$/;
 const keys=[...terms.keys()].sort((a,b)=>b.length-a.length);
 let latest=null;
 const literal=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
 const bounded=v=>(/^[a-z0-9]/.test(v)?'\\b':'')+literal(v)+(/[a-z0-9]$/.test(v)?'\\b':'');
 const match=new RegExp(keys.map(bounded).join('|')+'|帮我|给我|找一下|查找|寻找|搜索|想要|我想|看看|一个|一张|一些|那种|带有|以及|参考图?|图像|图片|画面|作品|美图|风格|构图|[请找有和与的里上中为是のとにを]|[a-z0-9]+','gu');
 const linked={
  '游戏王':['青眼白龙','青眼究极龙','真红眼黑龙','星尘龙','黑魔导女孩','武藤游戏','海马濑人'],
  '宝可梦':['喷火龙','皮卡丘'],'东方project':['博丽灵梦','魂魄妖梦'],
  '龙':['青眼白龙','青眼究极龙','真红眼黑龙','星尘龙','喷火龙']
 };
 function testsFor(word){
  const group=terms.get(word)||[word];
  const children=Object.hasOwn(linked,norm(group[0]))?linked[norm(group[0])]:[];
  const aliases=[...group,...children.flatMap(k=>terms.get(k)||[])];
  return [...new Set(aliases.map(norm))].map(v=>v==='海'?/海(?!报|報)/:v==='川'?/(?<!奈)川/:/^[a-z0-9]|[a-z0-9]$/.test(v)?new RegExp(bounded(v)):v);
 }
 // A missing attribute is different from a conflicting one. Only the default
 // mode uses this signal. “Any” remains useful for inspecting weak matches.
 const contrasts=[['白发','黑发','蓝发','金发','红发','粉发','紫发'],['短发','长发'],
  ['女性','男性'],['全身','半身'],['正面','背影','侧脸'],['俯视','仰视'],
  ['横构图','竖构图','正方形']].map(labels=>labels.map(label=>({label,checks:testsFor(label)})));
 function tokenize(text){
  const wanted=new Map();
  function add(word){
   if(!word||stop.test(word))return;
   const label=terms.get(word)?.[0]||word;
   const weight=/^(人物|插画|游戏|日式|韩系|二次元|风景)$/.test(label) ? .42 : /色$/.test(label) ? .8 : 1;
   wanted.set(label,{label,weight,tests:testsFor(word)});
   if(/^(女骑士|女騎士|여기사)$/.test(word))add('骑士');
  }
  function rest(s){for(const w of s.split(/[^\p{L}\p{N}]+/u))add(w)}
  let at=0;
  for(const m of text.matchAll(match)){rest(text.slice(at,m.index));add(m[0]);at=m.index+m[0].length}
  rest(text.slice(at));return [...wanted.values()];
 }
 function prepare(input){
  const raw=String(input||'').normalize('NFKC').trim().slice(0,240);
  if(latest?.raw===raw)return latest;
  const blocked=new Map();
  // Match only at term boundaries, keeping “sci-fi” and regular hashtags intact.
  const network=raw.replace(/(^|[\s,、;])[-−](?:"([^"]+)"|“([^”]+)”|「([^」]+)」|([^\s,、;]+))/gu,(_,gap,...parts)=>{
   const word=norm(parts.slice(0,4).find(Boolean));
   if(word)blocked.set(word,testsFor(word));
   return gap;
  }).replace(/^[,、;\s]+|[,、;\s]+$/gu,'').replace(/\s+/g,' ').trim();
  const wanted=tokenize(norm(network));
  const requested=new Set(wanted.map(t=>t.label));
  const checkFor=contrasts.filter(group=>group.some(t=>requested.has(t.label)));
  return latest={raw,network,wanted,blocked,checkFor,total:wanted.reduce((n,v)=>n+v.weight,0),specific:wanted.filter(v=>v.weight===1).length};
 }
 function test(text,checks){return checks.some(t=>typeof t==='string'?text.includes(t):t.test(text))}
 function score(query,item){
  const plan=typeof query==='string'?prepare(query):query;
  const note=Object.hasOwn(notes,item.id)?notes[item.id]+(item.id==='print-e0'?'':' 日式 浮世绘 木版画'):'';
  const shape=item.width&&item.height?(item.width>item.height?'横图':item.width<item.height?'竖图':'方图'):'';
  let text=norm([item.title,item.author,item.style,item.extra,item.text,Array.isArray(item.hashtags)?item.hashtags.join(' '):'',note,shape].join(' '));
  if(typeof Subject!=='undefined')text+=' '+Subject.categories(item).join(' ');
  if(/满月|弯月|月亮|月光|月色|満月|보름달|\bmoon\b/.test(text)&&/夜|밤|\bnight\b/.test(text))text+=' 月夜';
  for(const [term,tests] of plan.blocked)if(test(text,tests))return {excluded:term,score:0,hits:[],all:false,related:false};
  const hits=[];
  let got=0,strong=0;
  for(const {label,weight,tests} of plan.wanted){
   if(test(text,tests)){
    hits.push(label);got+=weight;
    if(weight===1)strong++;
   }
  }
  const score=plan.total?got/plan.total:0;
  // A generic style such as “anime” cannot stand in for a requested subject.
  const conflict=plan.checkFor.some(group=>!group.some(t=>hits.includes(t.label))&&group.some(t=>test(text,t.checks)));
  const studyHit=!!plan.study&&ArtFocus.studyMatch(plan.study,hits,text);
  const related=!conflict&&(studyHit||score>=.45&&(!plan.specific||strong>plan.specific/2));
  return {score:studyHit?Math.max(score,.46):score,hits,all:!!hits.length&&hits.length===plan.wanted.length,related,excluded:'',conflict,studyHit};
 }
 return Object.freeze({prepare,score,subjects});
})();
