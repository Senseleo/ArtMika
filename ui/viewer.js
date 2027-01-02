function openView(i) { Quick.hide(); artViewer.open(i); }

const artViewer = (() => {
  const stage = $('#stage'), image = $('#art'), save = $('#save'), original = $('#original');
  const gray = $('#grey'), flip = $('#mirror'), percent = $('#scale');
  gray.title = '黑白明度  G';
  gray.setAttribute('aria-label',gray.title);
  flip.setAttribute('aria-label',flip.title);
  const similar = document.createElement('button');
  similar.id = 'viewSimilar';
  similar.type = 'button';
  similar.title = '以当前图找参考';
  similar.setAttribute('aria-label', similar.title);
  similar.innerHTML = icon('search',16) + '<span>以图找参考</span>';
  save.before(similar);
  let pendingRef = null, nativeSize = false, mirrored = false;
  function grayscale() {
    gray.setAttribute('aria-pressed',String(image.classList.toggle('cmpMonoView')));
  }
  function mirror() {
    mirrored = !mirrored;
    flip.setAttribute('aria-pressed',String(mirrored));
    x = -x;
    drag = null;
    paint();
  }
  gray.onclick = grayscale;
  flip.onclick = mirror;
  similar.onclick = () => {
    if (!current || !view.open) return;
    if (busy) return toast('请先结束当前搜索');
    pendingRef = current;
    view.close();
  };
  let scale = 1, x = 0, y = 0, drag, current, ownedFull = false;
  const limit = (n, max) => Math.max(-max, Math.min(max, n));

  // The displayed image is initially object-fit: contain. At 100% one image
  // pixel occupies one display pixel, including on Windows high-DPI screens.
  function geometry() {
    const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    const iw = image.naturalWidth || w, ih = image.naturalHeight || h;
    const fit = Math.min(w / iw, h / ih);
    const actual = 1 / (fit * (window.devicePixelRatio || 1));
    return {w, h, iw, ih, fit, actual, min:Math.min(1,actual), max:Math.max(8,actual)};
  }
  function paint() {
    const {w,h,iw,ih,fit,actual,min,max} = geometry();
    scale = nativeSize ? actual : Math.max(min, Math.min(max, scale));
    x = limit(x, Math.max(0, (iw * fit * scale - w) / 2));
    y = limit(y, Math.max(0, (ih * fit * scale - h) / 2));
    image.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' + (mirrored ? ' scaleX(-1)' : '');
    stage.style.cursor = scale <= 1 ? 'default' : drag ? 'grabbing' : 'grab';
    percent.textContent = image.naturalWidth ? Math.max(.1,Math.round(scale / actual * 1000) / 10) + '%' : '…';
    percent.title = (nativeSize ? '原始像素' : scale === 1 ? '适应窗口' : '自定义缩放') +
      ' · 点击或按 0 适应窗口，按 1 切换原始像素';
    percent.setAttribute('aria-label', percent.textContent + ' ' + percent.title);
    $('#minus').disabled = scale <= min;
    $('#plus').disabled = scale >= max;
  }
  function zoom(factor, event) {
    const {min,max} = geometry();
    const next = Math.max(min, Math.min(max, scale * factor));
    if (scale === next) return;
    drag = null;
    nativeSize = false;
    const rect = stage.getBoundingClientRect();
    const cx = event ? event.clientX - rect.left - rect.width / 2 : 0;
    const cy = event ? event.clientY - rect.top - rect.height / 2 : 0;
    x = cx - (cx - x) * next / scale;
    y = cy - (cy - y) * next / scale;
    scale = next;
    paint();
  }
  function reset() { nativeSize = false; scale = 1; x = y = 0; drag = null; paint(); }
  function actualPixels() {
    if (nativeSize || (image.naturalWidth && Math.abs(scale - geometry().actual) < .0001)) return reset();
    nativeSize = true; x = y = 0; drag = null; paint();
  }
  function starState() {
    const marked = Vault.marked(current);
    save.classList.toggle('on', marked);
    save.title = marked ? '取消收藏 S' : '收藏 S';
    save.setAttribute('aria-label', save.title);
    save.setAttribute('aria-pressed', String(marked));
  }

  let request=null,displayURL='',largeFile=null;
  function stopRequest(){
    if(request){clearTimeout(request.timer);request.abort();request=null}
    if(displayURL)URL.revokeObjectURL(displayURL);
    displayURL='';largeFile=null;
  }
  function quality(row,state=''){
    const label=state||(row.disk?'本地文件':row.imageTier==='原图链接'?'平台原图':Originals.needed(row)?'预览图':row.imageTier||'');
    const status=[label,row.width&&row.height?row.width+' × '+row.height:'',row.author,SITES[row.site]?.name,row.license,row.provenance,row.style,row.reason,row.vision&&'视觉复筛 · '+row.vision].filter(Boolean).join('　·　');
    $('#artInfo').textContent=$('#artInfo').title=status;
  }
  function upgradeView(row){
    if(!AnonymousSources.isAuto(row.site)||row.site==='openverse'){quality(row);return}
    if(!Originals.needed(row)){quality(row);return}
    const task=request=new AbortController();
    const active=()=>request===task&&current===row&&view.open&&!task.signal.aborted;
    quality(row,'预览图 · 正在读取大图');
    task.timer=setTimeout(async()=>{
      if(!active())return;
      let u='';
      try{
        const larger=await Originals.obtain(row,task.signal);
        if(!active())return;
        if(larger===row||!larger.blob){quality(row,'预览图 · 暂无更大版本');return}
        u=URL.createObjectURL(larger.blob);
        const next=new Image();next.src=u;await next.decode();
        if(!active())return;
        image.src=displayURL=u;u='';largeFile=larger;quality(larger);
      }catch(err){
        if(active())quality(row,err.message==='大图未通过筛选'?'预览图 · 大图未通过筛选':'预览图 · 大图暂不可用');
      }finally{if(u)URL.revokeObjectURL(u)}
    },Originals.retained(row)?0:140);
  }
  function open(i) {
    const r = shown[i];
    if (!r) return;
    stopRequest();position = i;
    current = r;
    $('#saveOriginal').onclick=()=>Vault.save(current,largeFile);
    $('#traceOriginal').textContent=r.site==='local'?'定位文件':r.site==='huaban'?'查看采集':'溯源原图';
    $('#saveOriginal').textContent=r.site==='local'?'另存为':'保存原图';
    $('#saveOriginal').title=$('#saveOriginal').textContent+' · Ctrl+S';
    $('#traceOriginal').onclick=()=>Vault.trace(largeFile||current);
    if (!view.open) {
      view.showModal();
      const note = $('#toast');
      if (note) view.append(note);
    }
    $('#counter').textContent = (i + 1) + ' / ' + shown.length;
    $('#prev').disabled = $('#next').disabled = shown.length < 2;
    $('#artTitle').textContent = titleOf(r);
     image.alt = titleOf(r);
    image.src = workURL(r);upgradeView(r);
    starState();
    original.hidden = !/^https:\/\//i.test(r.url || '');
    if (original.hidden) original.removeAttribute('href');
    else original.href = r.url;
    $('#mute').hidden = !!r.disk;
    reset();
  }
  function step(delta) {
    if (!shown.length) return view.close();
    open((position + delta + shown.length) % shown.length);
  }
  async function star() {
    if (!current) return;
    const i = shown.findIndex(r => r.id === current.id);
    if (i < 0) return;
    await Vault.star(current,largeFile);
    if (!view.open || !current) return;
    // Update the filtered list before advancing past an item just removed.
    if (page === 'stars') render();
    if (!shown.some(r => r.id === current.id)) {
      if (!shown.length) view.close();
      else open(Math.min(i, shown.length - 1));
    } else starState();
  }
  async function full() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        ownedFull = false;
      } else {
        await document.documentElement.requestFullscreen();
        ownedFull = true;
        if (!view.open && document.fullscreenElement) await document.exitFullscreen();
      }
    } catch { toast('暂时无法进入全屏，可先将窗口最大化'); }
  }
  $('#mute').onclick = () => Dismiss.open(current);
  save.onclick = star;
  $('#prev').onclick = () => step(-1);
  $('#next').onclick = () => step(1);
  $('#plus').onclick = () => zoom(1.25);
  $('#minus').onclick = () => zoom(0.8);
  $('#scale').onclick = stage.ondblclick = reset;
  $('#full').onclick = full;
  $('[data-dismiss="view"]').onclick = () => view.close();
  image.onload = paint;
  image.onerror = () => { if (view.open) toast('图片无法加载，可以打开原帖查看'); };
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(Math.exp(-limit(e.deltaY * (e.deltaMode ? 16 : 1), 160) * 0.002), e);
  }, {passive:false});
  stage.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary) return;
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, ox:x, oy:y};
    stage.setPointerCapture(e.pointerId);
    paint();
  };
  stage.onpointermove = e => {
    if (drag?.id !== e.pointerId || scale <= 1) return;
    x = drag.ox + e.clientX - drag.x;
    y = drag.oy + e.clientY - drag.y;
    paint();
  };
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = null;
    if (e.type === 'pointerup' && scale <= 1 && Math.abs(dx) > Math.max(55, Math.abs(dy) * 1.5)) step(dx < 0 ? 1 : -1);
    else paint();
  };
  window.addEventListener('resize', () => { if (view.open) paint(); });
  document.addEventListener('keydown', e => {
    if (!view.open || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented ||
        e.target.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]:not(#view)')) return;
    const key = e.key.toLowerCase();
    const action = {
      arrowleft: () => step(-1), arrowright: () => step(1),
      ' ': () => view.close(), escape: () => view.close(), d:()=>Dismiss.open(current), s:star, f:full, g:grayscale, h:mirror,
      '+': () => zoom(1.25), '=': () => zoom(1.25), '-': () => zoom(0.8), '0':reset, '1':actualPixels
    }[key];
    if (!action) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat || !['d','s','f','g','h','1',' ','escape'].includes(key)) action();
  }, true);
  view.addEventListener('close', () => {
    if (view.open) return;
    if (ownedFull && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    ownedFull = false;
    gray.setAttribute('aria-pressed','false');
    flip.setAttribute('aria-pressed','false');
    mirrored = nativeSize = false;
    image.classList.remove('cmpMonoView');
    image.style.transform = '';
    const note = $('#toast');
    if (note && note.parentNode === view) document.body.append(note);
    stopRequest();image.removeAttribute('src');
    render();
    const i = shown.findIndex(r => r.id === current?.id);
    current = drag = null;
    if (shown.length) selectItem(i >= 0 ? i : Math.max(0, Math.min(position, shown.length - 1)));
    if (pendingRef) {
      const target = pendingRef;
      pendingRef = null;
      if (shown.includes(target) && !hidden(target)) Refs.similar(target);
    }
  });
  return {open};
})();
