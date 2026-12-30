'use strict';
// Compare by post ID and content, never by a position in a re-sorted gallery.
const Compare = (() => {
  const pairIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="4" width="8" height="16" rx="1.4"/><rect x="14" y="4" width="8" height="16" rx="1.4"/></svg>';
  const swapIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h17l-4-4M21 17H4l4 4"/></svg>';
  const key = row => row.fingerprint || row.image || row.id;
  const ref = row => ({id:row.id, key:key(row)});
  const safe = row => row && (row.site === 'prints' || row.status === 'ok') && !hidden(row,page==='stars'||page==='board');
  let pin, other, modal, panes, drag;
  let scale = 1, centerX = 0, centerY = 0;

  function resolve(saved) {
    if (!saved) return;
    const r = rows.find(x => x.id === saved.id) || PRINTS.find(x => x.id === saved.id);
    if (!safe(r) || key(r) !== saved.key) return;
    if (prefs.stars.includes(r.id) || prefs.boards?.some(b => b.ids?.includes(r.id))) return r;
    if (r.site === 'prints') return prefs.prints ? r : undefined;
    return r.source === 'discover:' + r.site || subscriptions().some(s => s.id === r.source) ? r : undefined;
  }
  function current() {
    if (page === 'filtered') return;
    const row = shown.find(r => r.id === selected);
    if (safe(row)) return row;
  }
  function controls(row) {
    if (!safe(row)) return '';
    const a = resolve(pin);
    const first = '<button class="cmpFirst" type="button" data-compare="pin" title="固定为对比图 A（C）">' +
      pairIcon + '固定为对比图<kbd>C</kbd></button>';
    if (!a) return first;
    const label = esc(titleOf(a));
    const actions = key(a) === key(row)
      ? '<span class="cmpHint">再选一幅作品，按 C 对比</span>'
      : '<button class="cmpStart" data-compare="start" type="button">' + pairIcon +
        '并排对比<kbd>C</kbd></button><button class="cmpReplace" data-compare="pin" type="button">替换 A</button>';
    return '<div class="cmpPinned"><div><img alt="" src="' + esc(workURL(a)) +
      '"><span title="' + label + '"><small>已固定 A</small>' + label +
      '</span><button type="button" data-compare="clear" aria-label="清除对比图" title="清除对比图">' +
      icon('close',15) + '</button></div><div>' + actions + '</div></div>';
  }

  function act(cmd) {
    if (document.querySelector('dialog[open]')) return;
    const row = current(), a = resolve(pin);
    if (cmd === 'clear' || cmd === 'key' && row && a && key(a) === key(row)) {
      pin = null;
      details();
      toast('已取消固定', 1200);
    } else if (row && (!a || cmd === 'pin')) {
      pin = ref(row);
      details();
      toast('已固定 A，选另一幅作品按 C 对比', 2200);
    } else if (row && a && key(row) !== key(a)) {
      if (!modal) createDialog();
      other = ref(row);
      modal.classList.remove('cmpFlipped', 'cmpMono');
      modal.querySelector('[data-cmp="gray"]').setAttribute('aria-pressed', 'false');
      modal.showModal();
      reset();
      update(a, row);
    }
  }
  document.addEventListener('click', e => {
    const btn = e.target.closest?.('#details button[data-compare]');
    if (btn) act(btn.dataset.compare);
  });

  // A shared relative offset keeps the same part of each composition in view.
  // Letterboxed axes clamp independently so dragging cannot lose either image.
  const clamp = (n, max) => Math.max(-max, Math.min(max, n));
  function geometry(pane) {
    const w = pane.stage.clientWidth || 1, h = pane.stage.clientHeight || 1;
    const iw = pane.img.naturalWidth || w, ih = pane.img.naturalHeight || h;
    const fit = Math.min(w / iw, h / ih) * scale;
    const width = iw * fit, height = ih * fit;
    const mx = Math.max(0, (width - w) / 2), my = Math.max(0, (height - h) / 2);
    return {width, height, mx, my, x:clamp(width * centerX, mx), y:clamp(height * centerY, my)};
  }
  function paint() {
    if (!modal?.open) return;
    for (const p of panes) {
      const g = geometry(p);
      p.img.style.transform = 'translate(' + g.x + 'px,' + g.y + 'px) scale(' + scale + ')';
      p.stage.style.cursor = drag ? 'grabbing' : scale > 1 ? 'grab' : 'default';
    }
    modal.querySelector('[data-cmp="reset"]').textContent = Math.round(scale * 100) + '%';
    modal.querySelector('[data-cmp="minus"]').disabled = scale <= 1;
    modal.querySelector('[data-cmp="plus"]').disabled = scale >= 8;
  }
  function reset() {
    scale = 1; centerX = centerY = 0; drag = null;
    paint();
  }
  function zoom(factor, pane, e) {
    const next = Math.max(1, Math.min(8, scale * factor));
    if (next === scale) return;
    if (next === 1) return reset();
    if (e) {
      const rect = pane.stage.getBoundingClientRect(), g = geometry(pane);
      const dx = e.clientX - rect.left - rect.width / 2;
      const dy = e.clientY - rect.top - rect.height / 2;
      const k = 1 - scale / next;
      centerX = (g.x - dx * k) / g.width;
      centerY = (g.y - dy * k) / g.height;
    }
    drag = null; scale = next;
    const extents = panes.map(geometry);
    centerX = clamp(centerX, Math.max(...extents.map(g => g.mx / g.width)));
    centerY = clamp(centerY, Math.max(...extents.map(g => g.my / g.height)));
    paint();
  }
  function attachPane(el) {
    const pane = {el, stage:el.querySelector('.cmpStage'), img:el.querySelector('img')};
    const {stage, img} = pane;
    img.onload = () => { el.classList.remove('cmpBroken'); paint(); };
    img.onerror = () => { if (modal.open && img.hasAttribute('src')) el.classList.add('cmpBroken'); };
    stage.addEventListener('wheel', e => {
      e.preventDefault();
      zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), 160) * .002), pane, e);
    }, {passive:false});
    stage.ondblclick = reset;
    stage.onpointerdown = e => {
      if (scale <= 1 || !e.isPrimary || e.button !== 0) return;
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, from:geometry(pane)};
      stage.setPointerCapture(e.pointerId);
      paint();
    };
    stage.onpointermove = e => {
      if (drag?.id !== e.pointerId) return;
      const g = drag.from;
      if (g.mx) centerX = clamp(g.x + e.clientX - drag.x, g.mx) / g.width;
      if (g.my) centerY = clamp(g.y + e.clientY - drag.y, g.my) / g.height;
      paint();
    };
    stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = e => {
      if (drag?.id === e.pointerId) { drag = null; paint(); }
    };
    return pane;
  }
  function setPane(p, row) {
    const src = workURL(row);
    if (p.img.getAttribute('src') !== src) {
      p.el.classList.remove('cmpBroken');
      p.img.src = src;
    }
    p.el.querySelector('b').textContent = p.img.alt = titleOf(row);
    p.el.querySelector('small').textContent = [row.author, SITES[row.site]?.name,
      row.width && row.height ? row.width + ' × ' + row.height : ''].filter(Boolean).join(' · ');
  }
  function update(a, b) {
    setPane(panes[0], a);
    setPane(panes[1], b);
    const more = shown.some(r => key(r) !== key(a) && key(r) !== key(b) && safe(r));
    modal.querySelector('[data-cmp="prev"]').disabled = !more;
    modal.querySelector('[data-cmp="next"]').disabled = !more;
    paint();
  }
  function step(delta) {
    const a = resolve(pin);
    if (!a) return refresh();
    const choices = shown.filter(r => key(r) !== key(a) && safe(r));
    if (!choices.length) return;
    const i = choices.findIndex(r => key(r) === other.key);
    const b = choices[(i < 0 ? delta > 0 ? 0 : choices.length - 1 : i + delta + choices.length) % choices.length];
    other = ref(b);
    drag = null;
    update(a,b);
  }
  function refresh() {
    if (!pin) return;
    const a = resolve(pin);
    if (!a) pin = null;
    if (!modal?.open) return;
    const b = resolve(other);
    if (!a || !b) {
      modal.close();
      toast('作品已移除或被筛选，已退出对比');
      return;
    }
    update(a,b);
  }

  const actions = {
    close: () => modal.close(),
    gray: () => modal.querySelector('[data-cmp="gray"]').setAttribute('aria-pressed', String(modal.classList.toggle('cmpMono'))),
    swap: () => modal.classList.toggle('cmpFlipped'),
    reset, plus:() => zoom(1.25), minus:() => zoom(.8), prev:() => step(-1), next:() => step(1)
  };
  function createDialog() {
    modal = document.createElement('dialog');
    modal.id = 'cmpDialog';
    modal.setAttribute('aria-label','两幅作品对比');
    const button = (key, name, body) => '<button type="button" data-cmp="' + key + '" title="' + name +
      '" aria-label="' + name + '">' + body + '</button>';
    const pane = (letter, label) => '<div class="cmpPane"><div class="cmpStage"><img draggable="false" alt="">' +
      '<span>本机图片无法读取</span></div><div class="cmpCaption"><i title="' + label + '">' + letter +
      '</i><div><b></b><small></small></div></div></div>';
    modal.innerHTML = '<div class="cmpBar"><strong>' + pairIcon + '作品对比</strong><span>同步缩放与平移</span>' +
      '<div class="cmpZoom">' + button('minus','缩小  −',icon('minus')) + button('reset','还原  0','100%') +
      button('plus','放大  +',icon('plus')) + '</div>' +
      button('gray','切换黑白  G','<i></i>黑白') + button('swap','交换左右  X',swapIcon+'交换') +
      '<div class="cmpArrows">' + button('prev','上一幅 B  ←',icon('left')) + '换图 B' +
      button('next','下一幅 B  →',icon('right')) + '</div>' + button('close','退出对比  Esc',icon('close')) +
      '</div><div class="cmpPair">' + pane('A','固定图') + pane('B','对比图') + '</div>';
    document.body.append(modal);
    panes = Array.from(modal.querySelectorAll('.cmpPane'), attachPane);
    modal.onclick = e => {
      const b = e.target.closest('button[data-cmp]');
      if (b && !b.disabled) actions[b.dataset.cmp]();
    };
    modal.addEventListener('close', () => {
      if (modal.open) return;
      const index = shown.findIndex(r => r.id === other?.id && key(r) === other.key);
      other = drag = null;
      for (const p of panes) p.img.removeAttribute('src');
      if (index >= 0 && page !== 'filtered') {
        selectItem(index);
        grid.querySelector('.selected')?.scrollIntoView({block:'nearest'});
      }
    });
    window.addEventListener('resize',paint);
  }
  document.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    const modified = e.ctrlKey || e.metaKey || e.altKey || e.isComposing;
    if (modal?.open) {
      e.stopImmediatePropagation();
      if (modified) return;
      const cmd = {escape:'close',g:'gray',x:'swap','0':'reset','+':'plus','=':'plus','-':'minus',
        arrowleft:'prev',arrowright:'next'}[key];
      if (!cmd) return;
      e.preventDefault();
      if (!e.repeat || !['gray','swap','close'].includes(cmd)) actions[cmd]();
      return;
    }
    if (modified || e.shiftKey || e.repeat || key !== 'c' || e.defaultPrevented ||
        e.target.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]') || !current()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    act('key');
  }, true);
  for (const event of ['paste','dragenter','dragover','dragleave','drop']) {
    document.addEventListener(event, e => {
      if (modal?.open) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }
  return Object.freeze({controls, refresh});
})();
