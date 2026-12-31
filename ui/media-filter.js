'use strict';
// Contrast each non-art format with the artwork that can look most like it.
// The same CLIP image vector also drives reference search and categorization.
const MediaFilter=(()=>{
 const prompts={
  "magnet": "a photo of collectible pins and fridge magnets, colorful souvenirs on a table",
  "plastic": "a photograph of packaged anime merchandise in clear plastic on a wooden desk",
  "souvenir": "a photo of a small Japanese wooden souvenir plaque on a table, a pen next to it",
  "things": "a close up photo of physical merchandise, toys, keychains or accessories",
  "pinArt": "a clean digital design sheet of stickers and enamel pin illustrations",
  "club": "a fitness photo of a man working out at a gym",
  "fit": "a full body photo of a real person in sportswear posing for the camera",
  "gym": "a photograph of a muscular person taking a gym selfie",
  "anatomyFit": "a figure drawing or digital painting of a muscular athlete, character anatomy art",
  "tcg": "a photo of a physical trading card on a table, card borders, small text and stats",
  "alter": "a photo of a hand painted altered collectible trading card on a desk",
  "card": "a printed Japanese trading card with card name, stats, game rules, icons and text",
  "cardUI": "a digital game user interface with a card frame and icons",
  "illus": "a full bleed digital fantasy painting for a trading card with no border or text",
  "words": "a poster with a large Chinese headline superimposed on a picture",
  "thumb": "a clickbait video thumbnail with big Chinese captions outlined in black",
  "clean": "a clean illustration of anime characters with a detailed background, no text",
  "festival": "a candid photo of a Japanese outdoor festival, a stage and audience",
  "event": "an event photograph of a crowd and a live performance",
  "tour": "a vacation photograph of sightseeing at a Japanese shrine",
  "diary": "a blog post thumbnail with the date in large numbers over a manga panel",
  "diary2": "a Japanese manga diary cover with text and a large date",
  "voxel": "an unfinished blocky pixel art mockup on a plain gray backdrop",
  "sheet": "a sprite sheet of detailed pixel art game icons on a flat background",
  "sketchPix": "a low detail pixel art sprite, rough blocky shapes and large empty space",
  "iso": "a tiny isometric pixel art object on an empty background",
  "tweet": "a screenshot of a tweet on twitter with text, a profile picture, and social media buttons",
  "text": "a screenshot of a social media post, text only, paragraphs on a plain background",
  "notice": "a photograph of a handwritten Japanese sign with a message and small doodles",
  "hand": "a handwritten note, mostly text on a whiteboard",
  "map": "a hand drawn map with directions, arrows and labels",
  "chart": "a simple diagram of connected boxes and text, a flowchart",
  "book": "a photograph of a printed book cover with a title and author",
  "page": "a page from a Japanese paperback novel or magazine with printed text",
  "print": "a Japanese book cover with a title in vertical lettering",
  "stall": "a photo of a booth selling anime goods at a comic convention",
  "goods": "a photo of merchandise, posters and collectibles for sale on a table in a shop",
  "device": "a casual photo of an everyday object or a piece of equipment",
  "gadget": "a close up photo of a digital display, a gadget or an electronic device",
  "street": "a photo of an ordinary city street with buildings and cars",
  "city": "an outdoor photograph of buildings, urban architecture and roads under the sky",
  "outdoor": "a real photograph of scenery, a place, a building or a landscape",
  "casual": "a real life photo of daily objects, food, pets or a room taken with a mobile phone",
  "dot": "a crude black and white dithered pixelated face, a low resolution halftone portrait",
  "bw": "a high contrast one bit bitmap of a face with a checkerboard pattern",
  "bg": "a digital painting of a city street, buildings and scenery, anime background art",
  "scene": "a 3d render of an environment, an architectural visualization or a video game level",
  "prop": "concept art of a prop, a piece of equipment or a 3d model of a device",
  "ui": "a video game interface, decorative icons, frames and graphic design elements",
  "comics": "a manga page with illustrated panels, speech bubbles and dialogue",
  "line": "a black and white manga illustration of a character, ink drawing or line art",
  "vintage": "a vintage art print, a Japanese woodblock painting or art nouveau poster",
  "pixel": "a pixel art character sprite, landscape or game assets",
  "portrait": "an anime illustration of a character, portrait or fan art",
  "food": "a real photo of my food, a meal, coffee or dessert on a table",
  "pet": "an everyday photograph of a real pet dog or cat",
  "indoors": "a phone photo of my desk or my room with personal belongings",
  "human": "a photographic headshot of a real person, a stock photo portrait",
  "snap": "an unedited snapshot of a real person, a face, an outfit or a group of people",
  "real": "a photo of a real person",
  "painted": "a detailed realistic painting or a 3d render of a human face, character art",
  "note": "a handwritten message in Japanese text on a piece of paper",
  "phone": "a screenshot of a text post in a Chinese social media app with paragraphs of Chinese text",
  "document": "a full page of text in a Chinese article, a printed document",
  "anime": "a detailed anime illustration or a manga drawing with Japanese text"
 };
 const reasons={
  '-1':'疑似真人自拍或生活随拍',
  '-2':'疑似强烈血腥画面',
  '-3':'文字帖、推文或聊天截图',
  '-4':'手写告示或文字公告',
  '-5':'路线图或文字示意图',
  '-6':'书刊封面或读物内页',
  '-7':'展位或周边陈列实拍',
  '-8':'日常物品或设备实拍',
  '-9':'城市街景或建筑实拍',
  '-10':'低清黑白网点头像',
  '-11':'周边、纪念品或小物实拍',
  '-12':'实体卡牌或手绘改卡实拍',
  '-13':'真人运动或健身照',
  '-14':'活动现场或旅行摄影',
  '-15':'大字教程或图文封面',
  '-16':'创作日记封面',
  '-17':'疑似低完成度像素小稿'
 };
 const reason=code=>reasons[code]||'';
 const stamp=r=>'3/'+PostFilter.hint(r);
 const current=r=>!!r.photoScreen&&r.screenVersion===stamp(r);
 const eligible=r=>!r.disk&&r.site!=='local'&&r.site!=='prints';
 // Keep saved works accessible while older thumbnails wait for a local check.
 const pending=r=>eligible(r)&&r.status==='ok'&&!r.contentHold&&!(r.photoScreen<0)&&
  /^[0-9a-f]{64}\.(?:jpe?g|png|bmp|avif|gif|webp)$/.test(r.cacheFile)&&!current(r)&&!PostFilter.reason(r);

 // Confirm a mostly empty neutral backdrop on a visually rough pixel study.
 // Ignore outer overlays and transparent sprite canvases.
 function sparseStudy(img){
  const c=document.createElement('canvas');
  c.width=c.height=96;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(img,0,0,96,96);
  const data=g.getImageData(0,0,96,96).data;
  let flat=0,total=0;
  for(let y=4;y<86;y++)for(let x=4;x<92;x++){
   const i=4*(y*96+x),v=data[i+1];
   total++;
   if(data[i+3]<245||v<40||v>221||Math.abs(data[i]-v)>9||Math.abs(data[i+2]-v)>9)continue;
   if(Math.abs(v-data[i+5])<=3&&Math.abs(v-data[i+385])<=3)flat++;
  }
  return flat>total*.44;
 }

 // Narrow the low-detail rule to coarse, two-tone, regularly dithered faces.
 // A monochrome drawing, a small thumbnail or a pixel-art label is insufficient.
 function coarse(img){
  const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
  const scale=Math.min(1,512/Math.max(w,h));
  const c=document.createElement('canvas');
  const W=c.width=Math.round(w*scale),H=c.height=Math.round(h*scale);
  const g=c.getContext('2d',{willReadFrequently:true});
  g.fillStyle='white';g.fillRect(0,0,W,H);g.drawImage(img,0,0,W,H);
  const p=g.getImageData(0,0,W,H).data,mask=new Int8Array(W*H);
  let black=0,white=0,color=0;
  for(let i=0,j=0;i<p.length;i+=4,j++){
   const r=p[i],b=p[i+2],v=p[i+1];
   if(Math.max(r,b,v)-Math.min(r,b,v)>28)color++;
   if(v<47){mask[j]=-1;black++}
   else if(v>208){mask[j]=1;white++}
  }
  if(color>.04*mask.length||Math.min(black,white)<.16*mask.length||black+white<.61*mask.length)return false;
  // Count opposite corners of real checker cells, not simply high contrast.
  for(let d=1;d<=Math.min(12,Math.floor(Math.min(W,H)/24));d++){
   let alternating=0;
   for(let y=0;y<H-d;y++)for(let x=0,i=y*W;x<W-d;x++,i++){
    const a=mask[i];
    if(a&&mask[i+d]===-a&&mask[i+d*W]===-a&&mask[i+d*W+d]===a)alternating++;
   }
   if(alternating>.012*(W-d)*(H-d))return true;
  }
  return false;
 }
 // Scores are cosine similarities in thousandths. A weak caption only changes
 // the margin for its own class, never the requirement for visual evidence.
 function decide(s,hint,baseline){
  if(baseline===-2)return -2;
  const basic=Math.max(s.design,s.drawing,s.study,s.paint,s.beast,s.anatomy,s.portrait,s.selfie);
  const ink=Math.max(basic,s.line,s.comics);
  const art=Math.max(ink,s.pixel,s.ui,s.vintage,s.prop);
  const adj=key=>hint===key?9:0;
  const drawing=Math.max(art,s.anime,s.clean,s.illus);
  const card=Math.max(s.card,s.alter);
  if(card>=276-adj('card')&&s.tcg>=242-adj('card')&&s.alter>=256-adj('card')&&
     card-Math.max(drawing,s.cardUI)>=14-adj('card'))return -12;
  const goods=Math.max(s.magnet,s.plastic,s.things);
  if(goods>=253-adj('merch')&&Math.min(s.magnet,s.plastic,s.things)>=238-adj('merch')&&
     goods-Math.max(drawing,s.pinArt,s.cardUI)>=13-adj('merch'))return -11;
  if(s.souvenir>=281-adj('merch')&&Math.max(s.plastic,s.things)>=238&&
     s.souvenir-Math.max(drawing,s.pinArt)>=21-adj('merch'))return -11;
  const sports=Math.max(s.club,s.gym,s.fit);
  if(sports>=251-adj('fitness')&&Math.min(s.club,s.gym)>=224&&s.fit>=224&&
     s.snap>=215&&sports-Math.max(drawing,s.anatomyFit,s.painted)>=19-adj('fitness'))return -13;
  const event=Math.max(s.festival,s.event,s.tour);
  if(event>=267-adj('photo')&&Math.min(s.festival,Math.max(s.event,s.tour))>=226-adj('photo')&&
     Math.max(s.outdoor,s.person,s.photo)>=199&&event-Math.max(drawing,s.bg,s.scene)>=25-adj('photo'))return -14;
  if(s.words>=273-adj('cover')&&Math.max(s.phone,s.document)>=247-adj('cover')&&s.thumb>=219-adj('cover')&&
     s.words-Math.max(drawing,s.bg)>=13-adj('cover'))return -15;
  if(s.diary>=279&&s.diary2>=249&&s.comics>=233&&s.diary-drawing>=10)return -16;
  if(s.sketchPix>=280&&s.pixel>=254&&Math.min(s.iso,s.voxel)>=252&&
     s.sketchPix-Math.max(s.sheet,s.ui,s.bg,s.scene,s.clean)>=15)return -17;
  if(Math.max(s.tweet,s.text)>=262-adj('post')&&Math.min(s.tweet,s.text)>=232&&
     Math.max(s.tweet,s.text)-art>=14-adj('post'))return -3;
  if(s.map>=252-adj('diagram')&&s.chart>=249-adj('diagram')&&
     Math.max(s.map,s.chart)-art>=12-adj('diagram'))return -5;
  const note=Math.max(s.note,s.notice,s.hand);
  if(note>=268-adj('post')&&Math.max(Math.min(s.note,s.notice),s.hand)>=237&&
     note-art>=14-adj('post')&&note>=s.anime+4-adj('post'))return -4;
  if(Math.max(s.phone,s.document)>=270-adj('post')&&Math.max(s.text,s.document)>=233&&
     Math.max(s.phone,s.document)-art>=19-adj('post')&&Math.max(s.phone,s.document)>s.anime+8)return -3;
  const reading=Math.max(s.page,s.book,s.print);
  if(reading>=269-adj('book')&&Math.min(s.page,Math.max(s.print,s.book))>=237&&
     reading-Math.max(ink,s.ui,s.pixel)>=17-adj('book')&&reading>=s.vintage-5-adj('book')&&
     (s.book>=238||s.page>=286||hint==='book'))return -6;
  if(Math.max(s.stall,s.goods)>=262-adj('booth')&&Math.min(s.stall,s.goods)>=225&&
     Math.max(s.stall,s.goods)-art>=16-adj('booth'))return -7;
  const urban=Math.max(s.city,s.street),scenery=Math.max(s.bg,s.scene);
  if(urban>=246-adj('photo')&&Math.min(s.street,s.city)>=222&&s.outdoor>=235-adj('photo')&&
     s.photo>=219&&s.photo-s.paint>=9&&urban>=scenery-adj('photo')&&urban-art>=17)return -9;
  const human=Math.max(s.human,s.snap);
  const portraitMargin=human-Math.max(art,s.painted);
  if(human>=230&&s.person>=215&&s.photo>=208&&s.person-s.selfie>=9&&
     (portraitMargin>=32||portraitMargin>=17&&Math.max(s.person,s.real)>=222))return -1;
  const object=Math.max(s.device,s.gadget);
  if(object>=238-adj('photo')&&Math.min(s.device,s.gadget)>=216&&s.photo>=208&&
     Math.max(s.life,s.casual)>=222-adj('photo')&&object-Math.max(art,scenery)>=20-adj('photo'))return -8;
  if(Math.max(s.life,s.casual)>=249-adj('photo')&&Math.min(s.life,s.casual)>=216&&
     s.photo>=214&&Math.max(s.life,s.casual)-Math.max(art,scenery)>=21-adj('photo'))return -1;
  const daily=Math.max(s.food,s.pet,s.indoors);
  if(daily>=252-adj('photo')&&Math.max(s.casual,s.life)>=218&&s.photo>=210&&
     daily-Math.max(art,scenery,s.painted)>=21-adj('photo'))return -1;
  if(s.dot>=257&&s.bw>=226&&s.dot-art>=15)return -10;
  return baseline;
 }
 async function check(r,img,s,baseline){
  const code=decide(s,PostFilter.hint(r),baseline);
  if(code!==-10&&code!==-17)return code;
  if(!img){
   if(!/^[a-f0-9]{64}\.(?:jpg|jpeg|png|bmp|avif|gif|webp)$/.test(r.cacheFile))return baseline;
   img=new Image();img.src=workURL(r);await img.decode();
  }
  return (code===-17?sparseStudy(img):coarse(img))?code:baseline;
 }
 return Object.freeze({prompts:Object.freeze(prompts),reason,current,stamp,eligible,pending,check});
})();
