'use strict';
// The host owns the catalog and images. Only content-addressed filenames cross the bridge.
const storeDB = (() => {
  let committedJSON=null;
  const serialize=list=>JSON.stringify(list,(k,v)=>k==='blob'?undefined:v);
  const filename = /^([a-f0-9]{64})\.(?:jpg|jpeg|webp|png|gif|bmp|avif)$/;
  function cached(r) {
    if (r?.status !== 'ok' || typeof r.cacheFile !== 'string') return '';
    const match = filename.exec(r.cacheFile);
    return match && (!r.fingerprint || r.fingerprint === match[1]) ? r.cacheFile : '';
  }
  function pictureName(r) {
    const match = /^image\/(jpg|jpeg|webp|png|gif|bmp|avif)$/i.exec(r.blob.type);
    const file = match && r.fingerprint + '.' + match[1].toLowerCase().replace(/^jpeg$/, 'jpg');
    if (!file || !filename.test(file) || typeof r.fingerprint !== 'string') throw Error('作品指纹或图片格式无效');
    return file;
  }
  function base64Of(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error || Error('图片读取失败'));
      reader.onabort = () => reject(Error('已取消读取图片'));
      reader.onload = () => {
        const data = String(reader.result || '');
        const cut = data.indexOf(';base64,');
        if (cut < 0 || cut + 8 >= data.length) reject(Error('图片内容为空'));
        else resolve(data.slice(cut + 8));
      };
      reader.readAsDataURL(blob);
    });
  }
  async function read(key, empty) {
    const raw = await Desktop.call('catalogLoad', {key});
    if (raw == null || raw === '') return empty;
    if (typeof raw !== 'string') throw Error('本机图库返回格式错误');
    return JSON.parse(raw.replace(/^\uFEFF/, ''));
  }
  async function open() {
    const saved = await read('prefs', {});
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw Error('偏好设置格式错误');
    delete saved.__proto__;
    delete saved.constructor;
    delete saved.prototype;
    Object.assign(prefs, saved);
    return true;
  }
  const obsoleteReason=/^(?:未找到创作过程或非\s*AI\s*声明|缺少可追溯的画师署名|缺少日韩二次元画风线索|缺少日韩二次元要素|缺少日系或韩系二次元画风线索)$/i;
  function migrateRecord(row){
    if(row.fileRisk||row.pixivAI||row.disk)return;
    const oldReason=obsoleteReason.test(row.reason)||row.status==='style';
    const oldWarning=obsoleteReason.test(row.aiWarning);
    if(!oldReason&&!oldWarning)return;
    if(!['ok','unknown','style'].includes(row.status))return;
    if(row.aiWarning&&!oldWarning)return;
    if(row.site==='huaban'&&!huabanEnabled())return;
    const [status,reason,admission]=judge(row);
    if(status!=='ok'){
      if(row.status!=='ok'){row.status=status;row.reason=reason}
      return;
    }
    if(oldWarning)delete row.aiWarning;
    // Only known good cache entries can appear immediately. Metadata-only
    // records have to pass file and on-device checks before becoming visible.
    if(row.status==='ok'&&cached(row)){
      row.admission=admission||'';row.reason=reason;delete row.needsReview;
    }else if(row.image){
      row.status='unknown';row.reason='旧规则已取消 · 待重新筛选';row.needsReview=true;
    }else if(row.status!=='ok')row.reason='旧记录没有预览地址 · 请刷新来源';
  }
  async function load() {
    const list = await read('works', []);
    if (!Array.isArray(list)) throw Error('作品目录格式错误');
    committedJSON=serialize(list);
    for (const row of list) {
      if (!row || typeof row.id !== 'string' || !row.id) throw Error('作品记录缺少编号');
      delete row.blob;
      migrateRecord(row);
      if (!cached(row)) delete row.cacheFile;
      else row.fingerprint ||= row.cacheFile.slice(0, 64);
    }
    return list;
  }
  async function put(updates = [], remove = []) {
    const merged = new Map(rows.map(r => [r.id, {...r}]));
    const onDisk = new Set(rows.map(cached).filter(Boolean));
    for (const id of remove) merged.delete(id);
    for (const update of updates) {
      if (typeof update?.id !== 'string' || !update.id) throw Error('作品记录缺少编号');
      const prior = merged.get(update.id);
      const next = {...update};
      if (prior?.status === 'ok' && next.status === 'ok') {
        const same = next.fingerprint ? next.fingerprint === prior.fingerprint :
          !next.blob && (!next.image || next.image === prior.image);
        if (same) {
          next.fingerprint ||= prior.fingerprint;
          next.blob ||= prior.blob;
          next.cacheFile ||= cached(prior);
        }
      }
      merged.set(next.id, next);
    }
    const keep = new Set();
    for (const r of merged.values()) {
      if (r.status !== 'ok') {
        delete r.blob;
        delete r.cacheFile;
        continue;
      }
      const file = cached(r);
      if (file && (!r.blob || onDisk.has(file))) {
        keep.add(file);
        r.fingerprint ||= file.slice(0, 64);
      } else delete r.cacheFile;
    }
    // Save blobs first. A failed write must not replace the old catalog or remove its files.
    for (const r of merged.values()) {
      if (!r.blob || r.cacheFile) continue;
      if (!(r.blob instanceof Blob)) throw Error('作品图片数据无效');
      const file = pictureName(r);
      if (!keep.has(file)) {
        const base64 = await base64Of(r.blob);
        if (await Desktop.call('putPicture', {file,base64}) === false) throw Error('本机图片保存失败');
        keep.add(file);
      }
      r.cacheFile = file;
    }
    const json=serialize([...merged.values()]);
    // Compare against the last confirmed disk snapshot, not mutable UI rows.
    // An unchanged refresh need not rewrite the full catalog or scan its files.
    if(json!==committedJSON){
      if(await Desktop.call('catalogSave',{key:'works',json,keep:[...keep]})===false)
        throw Error('作品目录保存失败');
      committedJSON=json;
    }
    // refresh.js reuses these objects after commit. Never copy an old image to a blocked record.
    const sync = r => {
      const saved = merged.get(r.id);
      if (!saved) return;
      if (r.status !== 'ok' || saved.status !== 'ok') {
        delete r.cacheFile;
        delete r.blob;
        return;
      }
      // Release large image blobs as soon as the content-addressed disk copy is committed.
      for (const key of ['cacheFile','fingerprint','blob']) {
        if(key==='blob'&&cached(saved)){delete r.blob;continue}
        if (saved[key]) r[key] = saved[key];
        else delete r[key];
      }
    };
    const changed = new Set(updates.map(r => r.id));
    for (const r of rows) if (!changed.has(r.id)) sync(r);
    for (const r of updates) sync(r);
    return true;
  }
  return Object.freeze({open,load,put});
})();
