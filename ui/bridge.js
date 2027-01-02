'use strict';
// Only the packaged UI uses this bridge. Network and page permissions are also enforced by the host.
const Desktop = (() => {
  const port = globalThis.chrome?.webview;
  const available = !!port?.postMessage;
  const pending = new Map(), cancelledOpens = new Set();
  const key = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  let serial = 0;
  const nextId = () => key + '-' + (++serial);
  const time = {open:25000, status:7000, collect:10000, close:4500, get:22000, model:115000};
  function notify(op, data) {
    try { port.postMessage({id:nextId(), op, data}); } catch {}
  }
  function remove(id) {
    const req = pending.get(id);
    if (!req) return;
    pending.delete(id);
    clearTimeout(req.timer);
    req.signal?.removeEventListener('abort', req.abort);
    return req;
  }
  function cancel(id, reason) {
    const req = remove(id);
    if (!req) return;
    if (req.op === 'open') {
      // An open reply can already be in transit. Only a late successful reply needs an extra close.
      if (cancelledOpens.size >= 32) cancelledOpens.delete(cancelledOpens.values().next().value);
      cancelledOpens.add(id);
    }
    if (req.op !== 'close') notify('cancel', {target:id});
    req.reject(reason || new DOMException('操作已取消', 'AbortError'));
  }
  if (available) {
    port.addEventListener('message', event => {
      const msg = event.data;
      if (!msg || typeof msg.id !== 'string' || typeof msg.ok !== 'boolean') return;
      const req = remove(msg.id);
      if (!req) {
        if (cancelledOpens.delete(msg.id) && msg.ok && typeof msg.result === 'string' && msg.result)
          notify('close', {token:msg.result});
        return;
      }
      if (msg.ok) req.resolve(msg.result);
      else req.reject(Error(String(msg.error || '桌面服务请求失败').slice(0, 320)));
    });
    globalThis.addEventListener?.('pagehide', () => {
      for (const id of [...pending.keys()]) cancel(id, new DOMException('已离开画廊', 'AbortError'));
    });
  }
  function call(op, data = {}, signal) {
    return new Promise((resolve, reject) => {
      signal?.throwIfAborted();
      if (!available) throw Error('请从绘迷咖桌面程序打开');
      const id = nextId();
      const abort = () => cancel(id, signal.reason);
      const timer = op.startsWith("shelf") ? undefined : setTimeout(() => cancel(id, new DOMException('桌面服务响应超时', 'TimeoutError')),
        Object.hasOwn(time, op) ? time[op] : 30000);
      pending.set(id, {op, resolve, reject, timer, signal, abort});
      signal?.addEventListener('abort', abort, {once:true});
      try { port.postMessage({id, op, data}); }
      catch (e) { remove(id); reject(e); }
    });
  }
  const imageHost = /(^|\.)(?:mihuashi\.com|artstation\.com|pximg\.net|xhscdn\.com|xiaohongshu\.com|huabanimg\.com|huaban\.com|pinimg\.com)$/i;
  async function request(input, opts = {}) {
    const signal = opts.signal;
    signal?.throwIfAborted();
    const url = new URL(input);
    url.hash = '';
    if (url.username || url.password) throw Error('网址不能包含登录信息');
    const method = String(opts.method || 'GET').toUpperCase();
    let reply;
    if (url.origin === 'http://127.0.0.1:11434' && !url.search &&
        (method === 'GET' && url.pathname === '/api/tags' && opts.body == null ||
         method === 'POST' && /^\/api\/(?:show|chat)$/.test(url.pathname) && typeof opts.body === 'string' && opts.body)) {
      reply = await call('model', {url:url.href, body:opts.body || ''}, signal);
    } else if (method === 'GET' && opts.body == null && url.protocol === 'https:' && !url.port &&
        (url.hostname === 'public.api.bsky.app' || url.hostname === 'cdn.bsky.app' ||
         ['safebooru.org','www.safebooru.org','api.openverse.org'].includes(url.hostname))) {
      reply = await call('get', {url:url.href,artwork:opts.artwork||''}, signal);
    } else throw Error('此请求超出可用的画师、图片或本机模型来源范围');
    signal?.throwIfAborted();
    const status = reply?.status;
    if (!Number.isInteger(status) || status < 200 || status > 599) throw Error('桌面服务返回状态异常');
    if (status >= 300 && status < 400 && status !== 304) throw Error('来源发生跳转，请检查原始地址');
    let bytes = null;
    if (![204,205,304].includes(status)) {
      const content = reply.base64 ?? '';
      if (typeof content !== 'string' || content.length > 52 * 1024 * 1024) throw Error('来源内容过大或格式异常');
      if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(content);
      else {
        const raw = atob(content);
        bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      }
    }
    return new Response(bytes, {status, headers:{'Content-Type':reply.type || 'application/octet-stream'}});
  }
  return Object.freeze({available, call, fetch:request});
})();

if(Desktop.available)window.addEventListener('error',e=>{Desktop.call('startupError',{message:String(e.message||'script error').slice(0,240)}).catch(()=>{})});
