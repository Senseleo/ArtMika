// Textual evidence only. A missing marker says nothing about who made an image.
const Signals = (() => {
  'use strict';
  function normalize(value) {
    return String(value ?? '').normalize('NFKC').toLowerCase()
      .replace(/[\p{Cf}\u034f\ufe0e\ufe0f]/gu, '')
      .replace(/[’‘]/g, "'").replace(/[‐‑–—_]/g, '-')
      .replace(/(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])[ \t]+(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])/gu, '')
      .replace(/(?<![a-z0-9])[aаα][ \t.·\-]*[iіι](?=[^a-z]|$|art|gen|assist|illust|gc)/gu, 'ai')
      .replace(/ai\.(?=\s|$)/g, 'ai').replace(/[ \t-]+/g, ' ')
      .replace(/(生成[式系]?|생성형?) (?=ai\b)/g, '$1');
  }

  // Mask only the matched policy/denial, so a separate generation disclosure still wins.
  const policies = [
    /ai\s*(?:生成(?:作品|画像|絵|イラスト)?|绘画|繪畫|绘图|繪圖|作画|作畫|画|畫)\s*(?:禁止|严禁|嚴禁|厳禁|不可|拒否|不許可|お断り|禁止使用|금지|ng\b)/g,
    /(?:生成系?|画像生成)?ai\s*(?:への|での|による|用|模型|机器|機器|無断|無許可|画像|イラスト|絵|使用|学習|學習|学习|訓練|训练|利用|転載|加工|取込|取り込み|データ|及び|等|[・、/とやもはにをの 及和]){0,16}(?:禁止|厳禁|禁用|不可|拒否|お断り|しないで|ご遠慮|不許可|ng\b|❌|🚫|✕|×|금지|거부|불가)/g,
    /(?:禁止|严禁|嚴禁|禁|拒绝|拒絕|勿|请勿|請勿|不得|不允许|不允許|不授权|不授權|不能|不可|谢绝|謝絕|反对|反對)\s*(?:用于|用於|使用|用作|拿去|将作品用于|二传|二傳|投喂|投餵|喂|餵|训练|訓練|给|給|为|為|[、/和与及 ]){0,8}(?:生成式?)?ai\s*(?:学习|學習|训练|訓練|绘图|繪圖|作画|商用|改图|改圖|用途|使用|加工|生成|投喂|投餵)?/g,
    /(?:생성형?)?ai\s*(?:학습|사용|그림|이미지|도용|무단|활용|및|금지|재업로드|데이터|[ /,·]){0,10}(?:금지|거부|불가|안됨)/g,
    /\b(?:do not|don't|never|please don't|don’t) (?:use(?: my (?:art|work|images?))? (?:for|to) |feed [^\n.,;]{0,45}? (?:to|into) |train )(?:train(?:ing)? )?(?:gen(?:erative)? ?)?ai(?: training| models?)?\b/g,
    /\b(?:no|anti|stop|against) ?(?:gen(?:erative|erated)? ?)?ai(?! (?:was |is |has been |ever )?used\b)(?: ?(?:art|training|learning|scraping|gen(?:erated)?|usage|use|reposts?|please|allowed|images?))*\b/g,
    /\b(?:gen(?:erative)? ?)?ai (?:training|learning|use|art|scraping|generation) (?:is )?(?:not allowed|prohibited|forbidden|banned|blocked|not permitted)\b/g,
    /(?:🚫|❌|⛔|🙅)\s*(?:生成)?ai(?:学習|学习|训练|訓練| training)?/g,
    /\bai (?:weiwei|hoshino)\b/g
  ];
  const denials = [
    /(?:并非|並非|不是|非|不用|不靠|不使用|未使用|没用|沒用|无|無|没有用|沒有用|没有使用|沒有使用|不含|零|不借助|未用|未采用|未採用)\s*(?:任何|过|過)?\s*(?:生成式?)?ai(?:gc|绘画|繪畫|生成|辅助|輔助|作画|絵|イラスト|创作|創作|画|技术|技術)?(?![a-z])/g,
    /(?:生成系?)?ai\s*(?:イラスト|絵|画像|生成|技術|ツール|辅助|輔助|加工|使用)?(?:は|を|で|も|一切|一度も|まったく|全く|、| ){0,8}(?:不使用|未使用|(?:描いて|使って)(?:い)?(?:ません|ない)|使用し(?:て(?:い)?)?(?:ません|ない)|使用せず|無し|なし|では(?:ない|ありません)|じゃない|미사용|사용안함|사용하지않(?:음|았음|았습니다|습니다)|안씀|안씁니다)/g,
    /\b(?:(?:do not|don't|did not|didn't|does not|doesn't|never) (?:ever )?(?:use|used|rely on)|without(?: using)?|non|not(?: (?:made|drawn|generated) (?:with|by|using))?|free of) ?(?:any )?(?:gen(?:erative)? ?)?ai(?: ?(?:art|generated|assisted|made|drawn|generation|tools?))*\b/g,
    /\b(?:no )?(?:gen(?:erative)? ?)?ai (?:was |is |has been |ever )?(?:not used|free)\b|\bno ?(?:gen(?:erative)? ?)?ai (?:was |is |has been |ever )?used\b/g
  ];
  const tools = /mid[\s.]*journey|niji ?journey|novel ?ai|stable ?diffusion|スタブルディフュージョン|스테이블디퓨전|미드저니|노벨ai|comfy ?ui|automatic ?1111|invoke ?ai|leonardo[ .]?ai|nai ?diffusion|dall[ .]?e(?:\b|\d)|open ?ai|chat ?gpt|gpt ?image|nano ?banana|imagen ?[234]|adobe ?firefly|google ?gemini|seaart|civitai|liblibai|tensor\.?art|pixai|holara ?ai|dream ?studio|即梦|即夢|豆包(?:生图|绘画|作图)|通义万相|通義萬相|文心一格|可灵(?:ai|生图)|堆友ai|无界ai|魔法咒语|炼丹出图|模型炼丹|<lora:|\b(?:lora|sdxl|sd ?[123]\.?[015]?|sd ?webui|flux[ .]?[12]|flux dev|flux schnell|pony ?diffusion|illustrious ?xl|noobai|waifu ?diffusion|txt2img|img2img|controlnet|inpainting ai|mj ?v?\d+|a1111|nijijourney|nai ?v?\d+)\b|#(?:flux|gemini|firefly|mj|nijiv\d|生成絵|呪文公開)\b/;
  const generation = /人工智[能慧](?:绘|繪|生成|作|画|画图|輔|辅助|創作|创作)|人工知能(?:絵|イラスト|生成)|인공지능(?:그림|생성|작품)|生成式?(?:填充|填色|扩图|擴圖|绘画|繪畫|创作|創作|图像|画像|補完|塗りつぶし|拡張)|生成系? ?ai|机器生成|機器生成|图生图|圖生圖|文生图|文生圖|文生画|扩散模型|拡散モデル|생성형 ?ai|생성형채우기|疑似 ?ai|疑似机绘|ai味|機繪|机绘|咒术师出图|跑图出货|\b(?:gen ?ai|generative (?:fill|expand|artificial intelligence)|artificial intelligence|diffusion model|text to image|image to image|deepfake|prompt engineering)\b/;
  const ai = /(?:^|[^a-z0-9])ai(?:\b|art|assist|gen|draw|illust|paint|creat|work|girl|image|photo|pic|anime|manga|design|render|model|prompt|tool|edit|digital|comic|fanart|gc|made|enhanc|sketch|generated|filter|retouch|upscal|mix|video)|(?:madeby|with|using|generatedby|artby|createdby|digitalart|anime|illust|drawnby|draw|art|image|prompt|artist|generative|suspected)ai\b/;
  const byHand = /手[绘繪描書画]|纯手工|純手工|亲手画|親手畫|手で描|自分で描|손그림|직접그린|직접그렸|\b(?:hand ?(?:drawn|painted|drawing|painting)|(?:painted|drawn|made) by hand|human ?(?:made|drawn|art(?:ist)?)|[0-9]+% human)\b/;
  const process = /绘画过程|繪畫過程|绘制过程|繪製過程|作画过程|作畫過程|绘图过程|上色过[程場]|上色過程|过程图|過程圖|过程视频|過程影片|绘画步骤|繪畫步驟|步骤图|步驟圖|草稿|打稿|起稿|草图|草圖|线稿|線稿|線画|下描[きく]|下書き|作画過程|制作過程|描画過程|メイキング|途中経過|タイムラプス|イラスト進捗|작업과정|그림과정|그리는과정|타임랩스|러프스케치|\b(?:wip|work ?in ?progress|in progress|speed ?(?:paint(?:ing)?|draw(?:ing)?)|time ?lapse|making ?of|(?:drawing|painting|art|work) ?process|process (?:video|shots?|gif)|sketch to final|line ?art|step ?by ?step|rough sketch)\b/;
  const art = /插[画畫图圖]|画师|畫師|画[稿作图画]|畫[稿作圖畫]|绘[画本图制师]|繪[畫本圖製師]|厚涂|厚塗|板绘|板繪|原[画畫]|立[绘繪]|涂鸦|塗鴉|素描|速写|速寫|水[彩墨粉]|油[画畫]|人设|人設|角色设计|角色設計|同人|二创|二創|像素画|漫画|漫畫|约稿|約稿|練習絵|創作絵|イラスト|お絵かき|絵描|描いた|描きました|ファンアート|落書き|らくがき|デッサン|スケッチ|그림|일러스트|팬아트|드로잉|낙서|스케치|\b(?:arts?|artist|artworks?|illustrat(?:ion|ions|or|ed)|draw(?:ings?|s|n)?|drew|paint(?:ings?|ed|er)?|sketch(?:es|ing|book)?|doodle(?:s|d)?|watercolou?rs?|gouache|acrylics?|ink(?:ing|ed)?|procreate|clip ?studio(?: ?paint)?|portrait|commissions?|comics?|manga|oc|inktober|artshare|artfight|character ?design|(?:fan|concept|digital|traditional|pixel|character|original|anime|game|fantasy|oc|my|clipstudio|cover|2d|3d) ?(?:arts?|work|paint(?:ing)?s?|drawings?|illustration))\b/;
  const repost = /搬运|搬運|转载|轉載|转发自|轉發自|转自|轉自|侵删|侵刪|非本人|非原创|非原創|代发|代發|まとめサイト|転載|拾い画|拾い絵|퍼옴|재업로드|\b(?:repost(?:ed|ing|s)?|reupload(?:ed|s)?|reblog|not (?:my|mine)|via pinterest|art archive)\b/;
  const unsafe = /\b(?:n[ .]?s[ .]?f[ .]?w|lewd\w*|hentai|porn\w*|explicit|nudes?|nudity|erotica?|fetish\w*|gore|guro|ecchi|rule ?34|r ?18g?|18 ?plus|adult only|adults only)\b|(?:^|[^\d])18\s*\+|未满18|未滿18|18[岁歲歳]?(?:禁|以上限定|未満禁止)|成人[向用級级]|色情|露点|露點|裸[体體露]|全裸|性爱|性愛|性描[写寫]|エロ|アダルト|すけべ|スケベ|センシティブ|후방주의|성인용|야짤|19금|🔞/;

  function check(text) {
    const s = normalize(text);
    let rest = s;
    for (const pattern of policies) rest = rest.replace(pattern, ' | ');
    let hand = byHand.test(s);
    for (const pattern of denials) {
      rest = rest.replace(pattern, () => { hand = true; return ' | '; });
    }
    const model = tools.test(rest), generated = generation.test(rest) || /#(?:生成絵|呪文公開)/.test(rest);
    const risk = model ? '提及生成工具或模型'
      : generated ? '含生成式创作或疑似 AI 标记'
      : ai.test(rest) ? '含 AI 相关字样，需复核' : '';
    const progress = process.test(s);
    const credit = s.replace(/(?:禁止|严禁|嚴禁|不准|勿|拒绝|拒絕|請勿|请勿|谢绝|謝絕|無断|無許可|未经授权|未經授權)\s*(?:转载|轉載|搬运|搬運|転載)|(?:転載|搬运|搬運|转载|轉載|재업로드)\s*(?:禁止|不可|厳禁|금지)|\b(?:no|don't|do not|please don't|never) (?:repost|reupload|reblog)\w*|\b(?:reposting|reposts?|reuploads?) (?:is |are )?(?:not allowed|prohibited|forbidden)/g, ' ');
    const sensitive = s.replace(/\b(?:no nsfw|nsfw free|sfw only|no nudity|no gore|gore free)\b/g, ' ');
    const declared=/(?:ai\s*(?:生成|作画|作畫|絵|画像|画|畫|绘[画图制]?|繪[畫圖製]?|イラスト|製作|制作|で生成|で描|が描|産|생성|그림)|生成ai(?:を使|使用|作品|による)|(?:由|使用)ai(?:完成|创作|創作|制作)|(?:^|[^a-z0-9])(?:aigc|ai ?(?:generated|artwork|art|image|illust(?:ration)?|drawing|painting|generation|created))(?:\b|$)|(?:generated|created|drawn|made) (?:by|with|using) (?:an? )?ai\b|(?:^|[#\s])(?:midjourney|novelai|stablediffusion|sdxl|nai diffusion|nijijourney|comfyui|stable diffusion|niji journey)(?:$|[\s#,.、，])|<lora:|txt2img\b|img2img\b)/i.test(rest);
    const strongRisk=declared||model||generated||/(?:^|[^a-z0-9])ai\s*(?:辅助|輔助|合成|扩图|改图|加工|助手|插[画畫]|作品|出[图圖]|assisted|upscaled|enhanced|made|render|artists?\b|art\b|illustrators?\b|manga\b|comic\b)|(?:疑似|可能为|疑いのある)\s*ai/.test(rest);
    return {declared,strongRisk,risk, hand, process: progress, art: hand || progress || art.test(s) ||
      /(?:稿件|委[托託]|背景[练練][习習]|マンガ|まんが|四コマ|웹툰|만화|(?:^|[^a-z])(?:skeb|webtoons?|manhwa)(?![a-z]))/.test(s),
      repost: repost.test(credit.replace(/无断転載/g, ' ')),
      unsafe: unsafe.test(sensitive)};
  }

  function metadata(bytes) {
    if (!bytes || !bytes.length) return '';
    // Decode only bounded windows. Do not infer AI from ordinary EXIF, a C2PA
    // signature, Photoshop, a generic prompt, or a missing camera model.
    const decoder = new TextDecoder();
    const size = 524288;
    const chunks = [bytes.subarray(0, size)];
    if (bytes.length > size) chunks.push(bytes.subarray(Math.max(size - 512, bytes.length - size)));
    for (const chunk of chunks) {
      const raw = decoder.decode(chunk).toLowerCase();
      const s = raw.includes('\0') ? raw.replace(/\0/g, '') : raw;
      if (/(?:compositewith)?trainedalgorithmicmedia|trained algorithmic media|made with google ai|(?:digital.?source.?type|c2pa\.created)[\s\S]{0,120}generativeai/.test(s)) return '图像含 AI 生成或合成来源声明';
      if (/comfyui|ksampler(?:advanced)?|checkpointloadersimple|cliptextencode|stable[ _-]?diffusion|automatic1111|novelai|midjourney|invokeai|nai diffusion|dall[ ._-]?e[\s\d]|adobe firefly|generative fill|生成式填充/.test(s)) return '图像含生成工具或工作流标记';
      if (/steps:\s*\d{1,5},\s*sampler:[^\r\n]{1,200}(?:cfg scale|seed):|negative prompt:[\s\S]{0,2048}(?:cfg scale|model hash):|<lora:[^<>]{1,128}:[\d.]+>/.test(s)) return '图像含扩散模型生成参数';
    }
    return '';
  }
  return Object.freeze({check, metadata});
})();
