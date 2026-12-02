/* 自动打包，勿手改。node test/build_bundle2.js 重新生成 */
'use strict';
(function(){
const __C={};const __M={};const __MISS={};function __r(k){if(!__M[k]){if(!__MISS[k]){__MISS[k]={exports:{}};if(typeof console!=='undefined')console.warn('[bundle] 缺失模块桩:',k);}return __MISS[k].exports;}if(!__C[k]){__C[k]={exports:{}};__M[k](__C[k].exports,__C[k],__r);}return __C[k].exports;}
__M["js/ui/boot"]=function(exports,module,__req){'use strict';
window.S = __r("js/ui/shell");
window.Play = __r("js/ui/play").Play;
const _ED = __r("js/editor/editor") || {};
window.Editor = _ED.Editor || _ED.EditorApp || _ED.default || null;
window.EdTools = _ED.EdTools;   // editor.html 用到
window.World = __r("js/engine/world").World;
window.pointerAdapter = __r("js/core/input").pointerAdapter;

};
__M["ui/boot"]=function(exports,module,__req){'use strict';
window.S = __r("js/ui/shell");
window.Play = __r("js/ui/play").Play;
const _ED = __r("js/editor/editor") || {};
window.Editor = _ED.Editor;
window.EdTools = _ED.EdTools;   // editor.html 用到
window.World = __r("js/engine/world").World;
window.pointerAdapter = __r("js/core/input").pointerAdapter;

};
__M["js/ui/shell"]=function(exports,module,__req){/* 页面公共：触屏虚拟控制器、关卡库、关卡码对话框、渲染器表 */
'use strict';
const { Store, V, clamp } = __r("js/core/util");
const codec = __r("js/core/codec_adapt");
const { PARTS, STYLE_KEYS, STYLE_NAMES, THEMES, getPart, partsForStyle } = __r("js/parts/defs");
const RD = __r("js/parts/render");
const { BUILTIN, CAT_NAME } = __r("js/course/builtin");

const LIB_KEY = 'ylia.lib';
function lib() { return Store.get(LIB_KEY, []); }
function libSave(a) { Store.set(LIB_KEY, a); }
function libAdd(course) {
  const a = lib(); const rec = { id: 'L' + Date.now().toString(36), name: course.meta.name || '未命名', code: course.meta.code || '', ts: Date.now(), course };
  a.unshift(rec); libSave(a.slice(0, 100)); return rec;
}
function libGet(id) { return lib().find(r => r.id === id); }
function libDel(id) { libSave(lib().filter(r => r.id !== id)); }
function codeToCourse(text) {
  const t = String(text).trim();
  if (/^YMLV1\./i.test(t)) return codec.decodeLong(t);
  const plain = t.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (plain.length === 9) { const r = codec.lookupCode(plain); if (r && r.course) return r.course; if (r) return r; throw new Error('本机没有这个短码对应的关卡，请让朋友发「长码」或 .ymlv 文件'); }
  return codec.decodeLong(t);
}

/* ===== 触屏虚拟控制器（游玩） ===== */
const BTN_DEF = [['left', '◀'], ['right', '▶'], ['up', '▲'], ['down', '▼'], ['jump', '跳'], ['dash', '冲'], ['item', '道具'], ['run', '蹲']];
class TouchPad {
  constructor(root) {
    this.root = root; this.cfg = Store.get('ylia.pad', { x: 0, y: 0, alpha: 0.45, scale: 1, edit: false });
    this.state = { axis: V(0, 0), actions: {}, pressed: {}, released: {} };
    this.edge = {}; this.stick = null; this.build();
  }
  build() {
    const c = this.cfg;
    this.root.innerHTML = `<div class="pad-stick" style="opacity:${c.alpha}"><div class="stick-knob"></div></div>
      <div class="pad-btns" style="opacity:${c.alpha}">${BTN_DEF.map(([k, l]) => `<button class="pad-b pad-${k}" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="pad-edit" hidden><label>透明度<input type="range" min="20" max="90" value="${c.alpha * 100}" data-a></label>
      <label>大小<input type="range" min="80" max="140" value="${c.scale * 100}" data-s></label>
      <button data-reset>复位</button><button data-close>完成</button></div>`;
    this.stickEl = this.root.querySelector('.pad-stick'); this.knob = this.root.querySelector('.stick-knob');
    this.root.querySelector('.pad-btns').style.transform = `scale(${c.scale})`;
    if (c.x) { this.stickEl.style.left = c.x + 'px'; this.stickEl.style.top = c.y + 'px'; }
    this.bindStick(this.stickEl);
    this.root.querySelectorAll('.pad-b').forEach(b => {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); this.state.actions[k] = 1; this.edge[k] = 1; navigator.vibrate && navigator.vibrate(10); });
      const up = e => { e.preventDefault(); b.classList.remove('on'); this.state.actions[k] = 0; this.edge[k] = -1; };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault());
    });
    this.root.querySelector('[data-close]').onclick = () => this.edit(false);
    this.root.querySelector('[data-reset]').onclick = () => { this.cfg = { x: 0, y: 0, alpha: .45, scale: 1 }; Store.set('ylia.pad', this.cfg); this.build(); };
    this.root.querySelector('[data-a]').oninput = e => { this.cfg.alpha = e.target.value / 100; this.stickEl.style.opacity = this.cfg.alpha; this.root.querySelector('.pad-btns').style.opacity = this.cfg.alpha; Store.set('ylia.pad', this.cfg); };
    this.root.querySelector('[data-s]').oninput = e => { this.cfg.scale = e.target.value / 100; this.root.querySelector('.pad-btns').style.transform = `scale(${this.cfg.scale})`; Store.set('ylia.pad', this.cfg); };
    this.root.querySelector('.pad-edit').hidden = !c.edit;
  }
  bindStick(el) {
    let id = null, cx = 0, cy = 0; const R = 46;
    el.addEventListener('pointerdown', e => { if (this.cfg.edit) return; e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); const r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; this.stick = { id }; });
    el.addEventListener('pointermove', e => {
      if (id !== e.pointerId) return;
      let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy) || 1;
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      this.knob.style.transform = `translate(${dx}px,${dy}px)`;
      this.state.axis = V(Math.abs(dx) > 12 ? dx / R : 0, Math.abs(dy) > 12 ? dy / R : 0);
    });
    const up = e => { if (id !== e.pointerId) return; id = null; this.stick = null; this.knob.style.transform = ''; this.state.axis = V(0, 0); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    if (!this.cfg.edit) el.addEventListener('contextmenu', e => e.preventDefault());
    let t = null;
    el.addEventListener('longpress', () => { this.edit(true); });
  }
  edit(on) { this.cfg.edit = on; Store.set('ylia.pad', this.cfg); this.build(); this.root.classList.toggle('editing', on); }
  sample() {
    const s = this.state; s.pressed = {}; s.released = {};
    for (const k in this.edge) { if (this.edge[k] === 1) s.pressed[k] = 1; if (this.edge[k] === -1) s.released[k] = 1; this.edge[k] = 0; }
    return s;
  }
}
/* Keyboard → 同结构 */
class KeyPad {
  constructor() { this.state = { axis: V(0, 0), actions: {}, pressed: {}, released: {} }; this.held = {}; this.map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyZ: 'jump', KeyX: 'dash', KeyC: 'item', KeyS: 'run', ShiftLeft: 'run', Space: 'jump' };
    addEventListener('keydown', e => { const k = this.map[e.code]; if (!k) return; e.preventDefault(); if (!this.held[k]) this.pendP = this.pendP || {}, this.pendP[k] = 1; this.held[k] = 1; });
    addEventListener('keyup', e => { const k = this.map[e.code]; if (!k) return; this.held[k] = 0; this.pendR = this.pendR || {}, this.pendR[k] = 1; }); }
  sample() {
    const s = this.state; s.axis = V((this.held.left ? -1 : 0) + (this.held.right ? 1 : 0), (this.held.up ? -1 : 0) + (this.held.down ? 1 : 0));
    s.actions = Object.assign({}, this.held); s.pressed = this.pendP || {}; s.released = this.pendR || {}; this.pendP = this.pendR = null; return s;
  }
}

/* ===== 关卡码 / 文件 对话框 ===== */
function codeDialog(opts = {}) {
  const d = document.createElement('div'); d.className = 'modal';
  d.innerHTML = `<div class="dlg"><h3>${opts.title || '关卡码'}</h3>
    <textarea class="code-out" readonly placeholder="生成中…"></textarea>
    <div class="row"><button class="b primary copy">复制关卡码</button><button class="b file">导出 .ymlv</button><button class="b import">导入文件</button></div>
    <input type="file" accept=".ymlv,.json" hidden>
    <p class="hint">短码 9 位只在本机生效；长码（YMLV1 开头）可发给任何人在本站打开。.ymlv 可批量保存。</p>
    <button class="b close">关闭</button></div>`;
  document.body.appendChild(d);
  const out = d.querySelector('.code-out');
  if (opts.code) out.value = opts.code;
  if (opts.course) { out.value = codec.encodeLong(opts.course); }
  d.querySelector('.copy').onclick = () => { navigator.clipboard.writeText(out.value); toast('已复制'); };
  d.querySelector('.file').onclick = () => { const b = codec.buildFile(typeof opts.course === 'function' ? opts.course() : opts.course); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = ((opts.course && opts.course().meta.name) || 'level') + '.ymlv'; a.click(); };
  d.querySelector('.import').onclick = () => d.querySelector('input').click();
  d.querySelector('input').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const arr = new Uint8Array(r.result); let txt = ''; for (let i = 0; i < arr.length; i++) txt += String.fromCharCode(arr[i]); const j = JSON.parse(txt); const course = j.course || (j.code ? codec.decodeLong(j.code) : null); if (!course) throw new Error('文件里没有关卡'); if (opts.onImport) opts.onImport(course, j.codeList || null); toast('导入成功'); d.remove(); } catch (err) { alert('导入失败：' + err.message); } }; r.readAsArrayBuffer(f); };
  d.querySelector('.close').onclick = () => d.remove(); d.onclick = e => { if (e.target === d) d.remove(); };
  return d;
}
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); requestAnimationFrame(() => t.classList.add('in')); setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 1600); }
/* 长按指令（全局，让没有右键的触屏也能用） */
function installLongPress(root, fn) { root.addEventListener('longpress', e => fn(e)); }

module.exports = { lib, libAdd, libGet, libDel, codeToCourse, TouchPad, KeyPad, codeDialog, toast, installLongPress, RD, PARTS, STYLE_KEYS, STYLE_NAMES, THEMES, getPart, partsForStyle, BUILTIN, CAT_NAME };
};
__M["ui/shell"]=function(exports,module,__req){/* 页面公共：触屏虚拟控制器、关卡库、关卡码对话框、渲染器表 */
'use strict';
const { Store, V, clamp } = __r("core/util");
const codec = __r("core/codec_adapt");
const { PARTS, STYLE_KEYS, STYLE_NAMES, THEMES, getPart, partsForStyle } = __r("parts/defs");
const RD = __r("parts/render");
const { BUILTIN, CAT_NAME } = __r("course/builtin");

const LIB_KEY = 'ylia.lib';
function lib() { return Store.get(LIB_KEY, []); }
function libSave(a) { Store.set(LIB_KEY, a); }
function libAdd(course) {
  const a = lib(); const rec = { id: 'L' + Date.now().toString(36), name: course.meta.name || '未命名', code: course.meta.code || '', ts: Date.now(), course };
  a.unshift(rec); libSave(a.slice(0, 100)); return rec;
}
function libGet(id) { return lib().find(r => r.id === id); }
function libDel(id) { libSave(lib().filter(r => r.id !== id)); }
function codeToCourse(text) {
  const t = String(text).trim();
  if (/^YMLV1\./i.test(t)) return codec.decodeLong(t);
  const plain = t.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (plain.length === 9) { const r = codec.lookupCode(plain); if (r && r.course) return r.course; if (r) return r; throw new Error('本机没有这个短码对应的关卡，请让朋友发「长码」或 .ymlv 文件'); }
  return codec.decodeLong(t);
}

/* ===== 触屏虚拟控制器（游玩） ===== */
const BTN_DEF = [['left', '◀'], ['right', '▶'], ['up', '▲'], ['down', '▼'], ['jump', '跳'], ['dash', '冲'], ['item', '道具'], ['run', '蹲']];
class TouchPad {
  constructor(root) {
    this.root = root; this.cfg = Store.get('ylia.pad', { x: 0, y: 0, alpha: 0.45, scale: 1, edit: false });
    this.state = { axis: V(0, 0), actions: {}, pressed: {}, released: {} };
    this.edge = {}; this.stick = null; this.build();
  }
  build() {
    const c = this.cfg;
    this.root.innerHTML = `<div class="pad-stick" style="opacity:${c.alpha}"><div class="stick-knob"></div></div>
      <div class="pad-btns" style="opacity:${c.alpha}">${BTN_DEF.map(([k, l]) => `<button class="pad-b pad-${k}" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="pad-edit" hidden><label>透明度<input type="range" min="20" max="90" value="${c.alpha * 100}" data-a></label>
      <label>大小<input type="range" min="80" max="140" value="${c.scale * 100}" data-s></label>
      <button data-reset>复位</button><button data-close>完成</button></div>`;
    this.stickEl = this.root.querySelector('.pad-stick'); this.knob = this.root.querySelector('.stick-knob');
    this.root.querySelector('.pad-btns').style.transform = `scale(${c.scale})`;
    if (c.x) { this.stickEl.style.left = c.x + 'px'; this.stickEl.style.top = c.y + 'px'; }
    this.bindStick(this.stickEl);
    this.root.querySelectorAll('.pad-b').forEach(b => {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); this.state.actions[k] = 1; this.edge[k] = 1; navigator.vibrate && navigator.vibrate(10); });
      const up = e => { e.preventDefault(); b.classList.remove('on'); this.state.actions[k] = 0; this.edge[k] = -1; };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault());
    });
    this.root.querySelector('[data-close]').onclick = () => this.edit(false);
    this.root.querySelector('[data-reset]').onclick = () => { this.cfg = { x: 0, y: 0, alpha: .45, scale: 1 }; Store.set('ylia.pad', this.cfg); this.build(); };
    this.root.querySelector('[data-a]').oninput = e => { this.cfg.alpha = e.target.value / 100; this.stickEl.style.opacity = this.cfg.alpha; this.root.querySelector('.pad-btns').style.opacity = this.cfg.alpha; Store.set('ylia.pad', this.cfg); };
    this.root.querySelector('[data-s]').oninput = e => { this.cfg.scale = e.target.value / 100; this.root.querySelector('.pad-btns').style.transform = `scale(${this.cfg.scale})`; Store.set('ylia.pad', this.cfg); };
    this.root.querySelector('.pad-edit').hidden = !c.edit;
  }
  bindStick(el) {
    let id = null, cx = 0, cy = 0; const R = 46;
    el.addEventListener('pointerdown', e => { if (this.cfg.edit) return; e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); const r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; this.stick = { id }; });
    el.addEventListener('pointermove', e => {
      if (id !== e.pointerId) return;
      let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy) || 1;
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      this.knob.style.transform = `translate(${dx}px,${dy}px)`;
      this.state.axis = V(Math.abs(dx) > 12 ? dx / R : 0, Math.abs(dy) > 12 ? dy / R : 0);
    });
    const up = e => { if (id !== e.pointerId) return; id = null; this.stick = null; this.knob.style.transform = ''; this.state.axis = V(0, 0); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    if (!this.cfg.edit) el.addEventListener('contextmenu', e => e.preventDefault());
    let t = null;
    el.addEventListener('longpress', () => { this.edit(true); });
  }
  edit(on) { this.cfg.edit = on; Store.set('ylia.pad', this.cfg); this.build(); this.root.classList.toggle('editing', on); }
  sample() {
    const s = this.state; s.pressed = {}; s.released = {};
    for (const k in this.edge) { if (this.edge[k] === 1) s.pressed[k] = 1; if (this.edge[k] === -1) s.released[k] = 1; this.edge[k] = 0; }
    return s;
  }
}
/* Keyboard → 同结构 */
class KeyPad {
  constructor() { this.state = { axis: V(0, 0), actions: {}, pressed: {}, released: {} }; this.held = {}; this.map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyZ: 'jump', KeyX: 'dash', KeyC: 'item', KeyS: 'run', ShiftLeft: 'run', Space: 'jump' };
    addEventListener('keydown', e => { const k = this.map[e.code]; if (!k) return; e.preventDefault(); if (!this.held[k]) this.pendP = this.pendP || {}, this.pendP[k] = 1; this.held[k] = 1; });
    addEventListener('keyup', e => { const k = this.map[e.code]; if (!k) return; this.held[k] = 0; this.pendR = this.pendR || {}, this.pendR[k] = 1; }); }
  sample() {
    const s = this.state; s.axis = V((this.held.left ? -1 : 0) + (this.held.right ? 1 : 0), (this.held.up ? -1 : 0) + (this.held.down ? 1 : 0));
    s.actions = Object.assign({}, this.held); s.pressed = this.pendP || {}; s.released = this.pendR || {}; this.pendP = this.pendR = null; return s;
  }
}

/* ===== 关卡码 / 文件 对话框 ===== */
function codeDialog(opts = {}) {
  const d = document.createElement('div'); d.className = 'modal';
  d.innerHTML = `<div class="dlg"><h3>${opts.title || '关卡码'}</h3>
    <textarea class="code-out" readonly placeholder="生成中…"></textarea>
    <div class="row"><button class="b primary copy">复制关卡码</button><button class="b file">导出 .ymlv</button><button class="b import">导入文件</button></div>
    <input type="file" accept=".ymlv,.json" hidden>
    <p class="hint">短码 9 位只在本机生效；长码（YMLV1 开头）可发给任何人在本站打开。.ymlv 可批量保存。</p>
    <button class="b close">关闭</button></div>`;
  document.body.appendChild(d);
  const out = d.querySelector('.code-out');
  if (opts.code) out.value = opts.code;
  if (opts.course) { out.value = codec.encodeLong(opts.course); }
  d.querySelector('.copy').onclick = () => { navigator.clipboard.writeText(out.value); toast('已复制'); };
  d.querySelector('.file').onclick = () => { const b = codec.buildFile(typeof opts.course === 'function' ? opts.course() : opts.course); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = ((opts.course && opts.course().meta.name) || 'level') + '.ymlv'; a.click(); };
  d.querySelector('.import').onclick = () => d.querySelector('input').click();
  d.querySelector('input').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const arr = new Uint8Array(r.result); let txt = ''; for (let i = 0; i < arr.length; i++) txt += String.fromCharCode(arr[i]); const j = JSON.parse(txt); const course = j.course || (j.code ? codec.decodeLong(j.code) : null); if (!course) throw new Error('文件里没有关卡'); if (opts.onImport) opts.onImport(course, j.codeList || null); toast('导入成功'); d.remove(); } catch (err) { alert('导入失败：' + err.message); } }; r.readAsArrayBuffer(f); };
  d.querySelector('.close').onclick = () => d.remove(); d.onclick = e => { if (e.target === d) d.remove(); };
  return d;
}
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); requestAnimationFrame(() => t.classList.add('in')); setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 1600); }
/* 长按指令（全局，让没有右键的触屏也能用） */
function installLongPress(root, fn) { root.addEventListener('longpress', e => fn(e)); }

module.exports = { lib, libAdd, libGet, libDel, codeToCourse, TouchPad, KeyPad, codeDialog, toast, installLongPress, RD, PARTS, STYLE_KEYS, STYLE_NAMES, THEMES, getPart, partsForStyle, BUILTIN, CAT_NAME };
};
__M["js/core/util"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 核心工具（向量 / AABB / 随机数 / 小工具）
 * 无依赖，浏览器 & 测试环境通用
 * ======================================================= */
'use strict';

/* ---------- 数学 ---------- */
const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const approx = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const round = (v, p = 0) => { const m = Math.pow(10, p); return Math.round(v * m) / m; };
/** 帧率无关的指数逼近 */
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const mod = (a, n) => ((a % n) + n) % n;
/** 朝目标步进 */
const moveToward = (a, b, maxDelta) => {
  if (Math.abs(b - a) <= maxDelta) return b;
  return a + sign(b - a) * maxDelta;
};

/* ---------- 向量（轻量，{x,y} 字面量通用） ---------- */
const VF = (x, y) => ({ x, y });
const V = Object.assign(VF, /** @type {any} */ ({
  make: (x = 0, y = 0) => ({ x, y }),
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul: (a, s) => ({ x: a.x * s, y: a.y * s }),
  dot: (a, b) => a.x * b.x + a.y * b.y,
  len: (a) => Math.hypot(a.x, a.y),
  len2: (a) => a.x * a.x + a.y * a.y,
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  dist2: (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; },
  norm: (a) => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; },
  rot: (a, ang) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
  },
  angle: (a) => Math.atan2(a.y, a.x),
  fromAngle: (ang, l = 1) => ({ x: Math.cos(ang) * l, y: Math.sin(ang) * l }),
  eq: (a, b, eps = 1e-6) => approx(a.x, b.x, eps) && approx(a.y, b.y, eps),
  /* 网格化 */
  toGrid: (a, g) => ({ x: Math.floor(a.x / g), y: Math.floor(a.y / g) }),
  snap: (a, g) => ({ x: Math.round(a.x / g) * g, y: Math.round(a.y / g) * g }),
  clampRect: (a, r) => ({ x: clamp(a.x, r.x, r.x + r.w), y: clamp(a.y, r.y, r.y + r.h) }),
}))
/* ---------- AABB ---------- */
const AABB = {
  make: (x = 0, y = 0, w = 0, h = 0) => ({ x, y, w, h }),
  fromCenter: (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h }),
  hit: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
  hitEx: (a, b) => !(a.x >= b.x + b.w || a.x + a.w <= b.x || a.y >= b.y + b.h || a.y + a.h <= b.y),
  contains: (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h,
  containsRect: (a, b) => a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h,
  cx: (r) => r.x + r.w / 2,
  cy: (r) => r.y + r.h / 2,
  merge: (a, b) => {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  },
  expand: (r, p) => ({ x: r.x - p, y: r.y - p, w: r.w + p * 2, h: r.h + p * 2 }),
  intersect: (a, b) => {
    const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
    const w = Math.min(a.x + a.w, b.x + b.w) - x;
    const h = Math.min(a.y + a.h, b.y + b.h) - y;
    return w > 0 && h > 0 ? { x, y, w, h } : null;
  },
  /* 返回穿透深度与轴向，用于分拣 */
  overlap: (a, b) => {
    const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (dx <= 0 || dy <= 0) return null;
    return dx < dy ? { axis: 'x', depth: dx } : { axis: 'y', depth: dy };
  },
  gridRect: (gx, gy, gw, gh, g) => ({ x: gx * g, y: gy * g, w: gw * g, h: gh * g }),
};

/* ---------- 确定性随机（同一关卡码 → 同一表现） ---------- */
class RNG {
  constructor(seed = 1) { this.s = (seed | 0) || 1; }
  next() {
    // xorshift32
    let x = this.s;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.s = x | 0;
    return (this.s >>> 0) / 4294967296;
  }
  range(a, b) { return a + this.next() * (b - a); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
}
/** 字符串 → 32位种子 */
function hashSeed(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) | 0;
  }
  return h >>> 0;
}

/* ---------- 事件总线 ---------- */
class Emitter {
  constructor() { this.m = new Map(); }
  on(k, fn) { if (!this.m.has(k)) this.m.set(k, new Set()); this.m.get(k).add(fn); return () => this.off(k, fn); }
  off(k, fn) { const s = this.m.get(k); if (s) s.delete(fn); }
  emit(k, p) { const s = this.m.get(k); if (s) for (const fn of Array.from(s)) fn(p); }
  clear() { this.m.clear(); }
}

/* ---------- 其他 ---------- */
const uid = (() => { let n = 1; return (p = 'id') => `${p}_${(n++).toString(36)}${Date.now().toString(36).slice(-3)}`; })();
const deepClone = (o) => (o === undefined || o === null ? o : JSON.parse(JSON.stringify(o)));
const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
/** 节流（leading + trailing） */
function throttle(fn, ms) {
  let last = 0, timer = null, lastArgs = null;
  return function (...a) {
    const t = now();
    lastArgs = a;
    if (t - last >= ms) { last = t; fn.apply(this, a); }
    else if (!timer) {
      timer = setTimeout(() => { last = now(); timer = null; fn.apply(this, lastArgs); }, ms - (t - last));
    }
  };
}
function debounce(fn, ms) {
  let t = null;
  return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
}
/** 数字补零 */
const pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
/** 时间 mm:ss */
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return `${pad(sec / 60)}:${pad(sec % 60)}`;
}
/** 安全本地存储 */
const Store = {
  ok: (() => { try { const k = '__t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } })(),
  mem: new Map(),
  get(k, def = null) {
    if (!Store.ok) return Store.mem.has(k) ? Store.mem.get(k) : def;
    try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); }
    catch (e) { return def; }
  },
  set(k, v) {
    if (!Store.ok) { Store.mem.set(k, v); return false; }
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { Store.mem.set(k, v); return false; }
  },
  del(k) { if (!Store.ok) { Store.mem.delete(k); return; } try { localStorage.removeItem(k); } catch (e) {} },
  keys(prefix) {
    if (!Store.ok) return Array.from(Store.mem.keys()).filter((k) => k.startsWith(prefix));
    try { return Object.keys(localStorage).filter((k) => k.startsWith(prefix)); }
    catch (e) { return []; }
  },
};

/* ---------- 方向常量（对齐 SMM 的 8 向箭头） ---------- */
const DIR = { UP: 0, UPR: 1, RIGHT: 2, DOWNR: 3, DOWN: 4, DOWNL: 5, LEFT: 6, UPL: 7 };
const DIR_VEC = [
  { x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 },
  { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 },
];
const DIR_NAME = ['上', '右上', '右', '右下', '下', '左下', '左', '左上'];
/** 仅 4 向的零件用这个收敛 */
const dir4 = (d) => (d === 1 || d === 2 || d === 3 ? 2 : d === 5 || d === 4 || d === 7 ? 6 : d === 0 ? 0 : 4);
const dirFlipX = (d) => mod(4 - d, 8);
const dirFlipY = (d) => mod(8 - d, 8);

module.exports = {
  PI, TAU, clamp, lerp, invLerp, sign, approx, round, damp, mod, moveToward,
  V, AABB, RNG, hashSeed, Emitter, uid, deepClone, now, throttle, debounce, pad, fmtTime, Store,
  DIR, DIR_VEC, DIR_NAME, dir4, dirFlipX, dirFlipY,
};
};
__M["core/util"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 核心工具（向量 / AABB / 随机数 / 小工具）
 * 无依赖，浏览器 & 测试环境通用
 * ======================================================= */
'use strict';

/* ---------- 数学 ---------- */
const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const approx = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const round = (v, p = 0) => { const m = Math.pow(10, p); return Math.round(v * m) / m; };
/** 帧率无关的指数逼近 */
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const mod = (a, n) => ((a % n) + n) % n;
/** 朝目标步进 */
const moveToward = (a, b, maxDelta) => {
  if (Math.abs(b - a) <= maxDelta) return b;
  return a + sign(b - a) * maxDelta;
};

/* ---------- 向量（轻量，{x,y} 字面量通用） ---------- */
const VF = (x, y) => ({ x, y });
const V = Object.assign(VF, /** @type {any} */ ({
  make: (x = 0, y = 0) => ({ x, y }),
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul: (a, s) => ({ x: a.x * s, y: a.y * s }),
  dot: (a, b) => a.x * b.x + a.y * b.y,
  len: (a) => Math.hypot(a.x, a.y),
  len2: (a) => a.x * a.x + a.y * a.y,
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  dist2: (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; },
  norm: (a) => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; },
  rot: (a, ang) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
  },
  angle: (a) => Math.atan2(a.y, a.x),
  fromAngle: (ang, l = 1) => ({ x: Math.cos(ang) * l, y: Math.sin(ang) * l }),
  eq: (a, b, eps = 1e-6) => approx(a.x, b.x, eps) && approx(a.y, b.y, eps),
  /* 网格化 */
  toGrid: (a, g) => ({ x: Math.floor(a.x / g), y: Math.floor(a.y / g) }),
  snap: (a, g) => ({ x: Math.round(a.x / g) * g, y: Math.round(a.y / g) * g }),
  clampRect: (a, r) => ({ x: clamp(a.x, r.x, r.x + r.w), y: clamp(a.y, r.y, r.y + r.h) }),
}))
/* ---------- AABB ---------- */
const AABB = {
  make: (x = 0, y = 0, w = 0, h = 0) => ({ x, y, w, h }),
  fromCenter: (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h }),
  hit: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
  hitEx: (a, b) => !(a.x >= b.x + b.w || a.x + a.w <= b.x || a.y >= b.y + b.h || a.y + a.h <= b.y),
  contains: (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h,
  containsRect: (a, b) => a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h,
  cx: (r) => r.x + r.w / 2,
  cy: (r) => r.y + r.h / 2,
  merge: (a, b) => {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  },
  expand: (r, p) => ({ x: r.x - p, y: r.y - p, w: r.w + p * 2, h: r.h + p * 2 }),
  intersect: (a, b) => {
    const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
    const w = Math.min(a.x + a.w, b.x + b.w) - x;
    const h = Math.min(a.y + a.h, b.y + b.h) - y;
    return w > 0 && h > 0 ? { x, y, w, h } : null;
  },
  /* 返回穿透深度与轴向，用于分拣 */
  overlap: (a, b) => {
    const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (dx <= 0 || dy <= 0) return null;
    return dx < dy ? { axis: 'x', depth: dx } : { axis: 'y', depth: dy };
  },
  gridRect: (gx, gy, gw, gh, g) => ({ x: gx * g, y: gy * g, w: gw * g, h: gh * g }),
};

/* ---------- 确定性随机（同一关卡码 → 同一表现） ---------- */
class RNG {
  constructor(seed = 1) { this.s = (seed | 0) || 1; }
  next() {
    // xorshift32
    let x = this.s;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.s = x | 0;
    return (this.s >>> 0) / 4294967296;
  }
  range(a, b) { return a + this.next() * (b - a); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
}
/** 字符串 → 32位种子 */
function hashSeed(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) | 0;
  }
  return h >>> 0;
}

/* ---------- 事件总线 ---------- */
class Emitter {
  constructor() { this.m = new Map(); }
  on(k, fn) { if (!this.m.has(k)) this.m.set(k, new Set()); this.m.get(k).add(fn); return () => this.off(k, fn); }
  off(k, fn) { const s = this.m.get(k); if (s) s.delete(fn); }
  emit(k, p) { const s = this.m.get(k); if (s) for (const fn of Array.from(s)) fn(p); }
  clear() { this.m.clear(); }
}

/* ---------- 其他 ---------- */
const uid = (() => { let n = 1; return (p = 'id') => `${p}_${(n++).toString(36)}${Date.now().toString(36).slice(-3)}`; })();
const deepClone = (o) => (o === undefined || o === null ? o : JSON.parse(JSON.stringify(o)));
const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
/** 节流（leading + trailing） */
function throttle(fn, ms) {
  let last = 0, timer = null, lastArgs = null;
  return function (...a) {
    const t = now();
    lastArgs = a;
    if (t - last >= ms) { last = t; fn.apply(this, a); }
    else if (!timer) {
      timer = setTimeout(() => { last = now(); timer = null; fn.apply(this, lastArgs); }, ms - (t - last));
    }
  };
}
function debounce(fn, ms) {
  let t = null;
  return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
}
/** 数字补零 */
const pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
/** 时间 mm:ss */
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return `${pad(sec / 60)}:${pad(sec % 60)}`;
}
/** 安全本地存储 */
const Store = {
  ok: (() => { try { const k = '__t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } })(),
  mem: new Map(),
  get(k, def = null) {
    if (!Store.ok) return Store.mem.has(k) ? Store.mem.get(k) : def;
    try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); }
    catch (e) { return def; }
  },
  set(k, v) {
    if (!Store.ok) { Store.mem.set(k, v); return false; }
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { Store.mem.set(k, v); return false; }
  },
  del(k) { if (!Store.ok) { Store.mem.delete(k); return; } try { localStorage.removeItem(k); } catch (e) {} },
  keys(prefix) {
    if (!Store.ok) return Array.from(Store.mem.keys()).filter((k) => k.startsWith(prefix));
    try { return Object.keys(localStorage).filter((k) => k.startsWith(prefix)); }
    catch (e) { return []; }
  },
};

/* ---------- 方向常量（对齐 SMM 的 8 向箭头） ---------- */
const DIR = { UP: 0, UPR: 1, RIGHT: 2, DOWNR: 3, DOWN: 4, DOWNL: 5, LEFT: 6, UPL: 7 };
const DIR_VEC = [
  { x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 },
  { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 },
];
const DIR_NAME = ['上', '右上', '右', '右下', '下', '左下', '左', '左上'];
/** 仅 4 向的零件用这个收敛 */
const dir4 = (d) => (d === 1 || d === 2 || d === 3 ? 2 : d === 5 || d === 4 || d === 7 ? 6 : d === 0 ? 0 : 4);
const dirFlipX = (d) => mod(4 - d, 8);
const dirFlipY = (d) => mod(8 - d, 8);

module.exports = {
  PI, TAU, clamp, lerp, invLerp, sign, approx, round, damp, mod, moveToward,
  V, AABB, RNG, hashSeed, Emitter, uid, deepClone, now, throttle, debounce, pad, fmtTime, Store,
  DIR, DIR_VEC, DIR_NAME, dir4, dirFlipX, dirFlipY,
};
};
__M["js/core/codec_adapt"]=function(exports,module,__req){'use strict';
const codec = __r("js/core/codec");
const { PARTS, STYLE_KEYS, THEMES } = __r("js/parts/defs");
codec.setPartsTable({ PARTS, STYLE_KEYS, THEMES });
module.exports = codec;
};
__M["core/codec_adapt"]=function(exports,module,__req){'use strict';
const codec = __r("core/codec");
const { PARTS, STYLE_KEYS, THEMES } = __r("parts/defs");
codec.setPartsTable({ PARTS, STYLE_KEYS, THEMES });
module.exports = codec;
};
__M["js/core/codec"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 关卡序列化 / 压缩 / 关卡码
 * ---------------------------------------------------------
 * 格式：自有 .ymlv，只在自己站点读写，不兼容也不读取任天堂 .bcd
 * 管线：关卡对象 → 部件表字典化 → 整数数组 → RLE → base64url
 *       长码：冒号分隔的 payload + CRC32（自解压，跨设备可传）
 *       短码：9 位显示码（本机映射表 → 完整关卡）
 * ======================================================= */
'use strict';

const { Store, RNG, clamp } = __r("js/core/util");

const MAGIC = 'YMLV1';
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 去 0/O/1/I
const SHORT_LEN = 9;

/* ================= CRC32 ================= */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function crc32Str(s) { return crc32(new TextEncoder().encode(s)); }

/* ================= base64url（Uint8 ⇄ 字符串） ================= */
function b64urlEncode(bytes) {
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + CH, bytes.length)));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ================= 变长整数（ULEB128） ================= */
function writeVarUint(arr, v) {
  v = v >>> 0;
  while (v >= 0x80) { arr.push((v & 0x7F) | 0x80); v >>>= 7; }
  arr.push(v);
}
function readVarUint(r) {
  let v = 0, s = 0;
  for (;;) {
    const b = r.buf[r.p++];
    v |= (b & 0x7F) << s;
    if (!(b & 0x80)) break;
    s += 7;
  }
  return v >>> 0;
}
function writeVarInt(arr, v) {
  // zigzag
  writeVarUint(arr, (v << 1) ^ (v >> 31));
}
function readVarInt(r) {
  const u = readVarUint(r);
  return (u >>> 1) ^ -(u & 1);
}
/* 位打包写入器 */
class BitWriter {
  constructor() { this.bytes = []; this.cur = 0; this.n = 0; }
  write(v, bits) {
    for (let i = bits - 1; i >= 0; i--) {
      this.cur = (this.cur << 1) | ((v >>> i) & 1);
      this.n++;
      if (this.n === 8) { this.bytes.push(this.cur); this.cur = 0; this.n = 0; }
    }
  }
  finish() { if (this.n) { this.bytes.push((this.cur << (8 - this.n)) & 0xFF); this.n = 0; } return this.bytes; }
}
class BitReader {
  constructor(buf) { this.buf = buf; this.p = 0; this.cur = 0; this.n = 0; }
  read(bits) {
    let v = 0;
    for (let i = 0; i < bits; i++) {
      if (!this.n) { this.cur = this.buf[this.p++]; this.n = 8; }
      this.n--;
      v = (v << 1) | ((this.cur >>> this.n) & 1);
    }
    return v >>> 0;
  }
}

/* ================= RLE（对整数流） ================= */
function rleEncode(arr) {
  const out = [];
  let i = 0;
  while (i < arr.length) {
    let v = arr[i], run = 1;
    while (i + run < arr.length && arr[i + run] === v && run < 0x2000) run++;
    if (run >= 3) { out.push(-1, v, run); }
    else { for (let k = 0; k < run; k++) out.push(v); }
    i += run;
  }
  return out;
}
function rleDecode(arr) {
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (v === -1) { const val = arr[++i], run = arr[++i]; for (let k = 0; k < run; k++) out.push(val); }
    else out.push(v);
  }
  return out;
}

/* ================= 关卡序列化 =================
 * 二进制布局（小端、varint）：
 *   u8  version
 *   varint style, theme, timeLimit, horiz(+1), vert(+1), scrollMode, clearCond, clearArg
 *   varint width, height, grid
 *   --- 主区域 + 副区域（副区域仅在 exist=1 时出现）
 *   u8  regionCount
 *   per region:
 *     u8 kind(0主1副), varint ox, oy, w, h, scrollAxis(0横1纵), hasWater
 *     varint objCount
 *     per obj: varint typeIdx, x, y, w, h, flags, dir, propsCount + kv
 *   varint pathCount, per path: varint kind, pts, per pt x,y
 *   varint connCount, per conn: varint a,b
 */
const HEAD_FIELDS = ['style', 'theme', 'timeLimit', 'horizontal', 'vertical', 'scrollMode', 'clearCond', 'clearArg', 'width', 'height', 'grid'];

function serialize(course, parts) {
  const meta = course.meta || {};
  const A = [];
  A.push(1); // version
  writeVarUint(A, sIdx(meta.style,'STYLE_KEYS','nsmbu'));
  writeVarUint(A, sIdx(meta.theme,'THEMES','grass'));
  writeVarUint(A, clamp(meta.timeLimit || 400, 10, 999));
  writeVarUint(A, (meta.horizontal || 0) + 1);
  writeVarUint(A, (meta.vertical || 0) + 1);
  writeVarUint(A, meta.scrollMode || 0);
  writeVarUint(A, meta.clearCond || 0);
  writeVarInt(A, meta.clearArg || 0);
  writeVarUint(A, course.width || 480);
  writeVarUint(A, course.height || 27);
  writeVarUint(A, course.grid || 20);

  const regions = course.regions || [];
  writeVarUint(A, regions.length);
  for (const rg of regions) {
    writeVarUint(A, rg.kind === 'sub' ? 1 : 0);
    writeVarInt(A, rg.ox || 0);
    writeVarInt(A, rg.oy || 0);
    writeVarUint(A, rg.w || 0);
    writeVarUint(A, rg.h || 0);
    writeVarUint(A, rg.scrollAxis === 1 ? 1 : 0);
    writeVarUint(A, rg.water ? 1 : 0);
    if (rg.water) {
      writeVarInt(A, rg.water.top || 0);
      writeVarInt(A, rg.water.bottom || 0);
      writeVarInt(A, rg.water.rise || 0);
      writeVarInt(A, rg.water.phase || 0);
    }
    /* 对象：按 type 聚簇排序，提高 RLE 命中 */
    const objs = (rg.objects || []).slice().sort((a, b) => (a.t > b.t ? 1 : a.t < b.t ? -1 : 0));
    writeVarUint(A, objs.length);
    for (const o of objs) {
      writeVarUint(A, pidOf(o.t));
      writeVarInt(A, o.x); writeVarInt(A, o.y);
      writeVarUint(A, o.w || 1); writeVarUint(A, o.h || 1);
      writeVarUint(A, (o.f || 0) & 0xFFFF);
      writeVarUint(A, o.d || 0);
      const pk = Object.keys(o.p || {});
      writeVarUint(A, pk.length);
      for (const k of pk) {
        writeVarUint(A, pidOf(k));
        writeVarInt(A, o.p[k]);
      }
    }
  }
  /* 路径（轨道 / 蛇块 / 自定义卷轴） */
  const paths = course.paths || [];
  writeVarUint(A, paths.length);
  for (const p of paths) {
    writeVarUint(A, p.kind || 0);
    writeVarUint(A, (p.pts || []).length);
    for (const q of p.pts || []) { writeVarInt(A, Math.round(q.x)); writeVarInt(A, Math.round(q.y)); }
    writeVarUint(A, p.loop ? 1 : 0);
    writeVarUint(A, p.speed || 0);
  }
  /* 法杖连接 */
  const conns = course.connections || [];
  writeVarUint(A, conns.length);
  for (const c of conns) { writeVarUint(A, c.a); writeVarUint(A, c.b); writeVarUint(A, c.kind || 0); }
  /* 通关条件明细 */
  writeVarUint(A, meta.clearDetail || 0);

  const raw = new Uint8Array(A);
  const rle = new Uint8Array(rleEncode(Array.from(raw)));
  return { raw, rle, magic: MAGIC };
}

function deserialize(bytes, parts) {
  const arr = Array.isArray(bytes) ? bytes : Array.from(bytes);
  /* 先尝试解 RLE（若含 -1 标记），否则当原始数据 */
  let data = arr;
  if (arr.includes(-1)) data = rleDecode(arr);
  const r = { buf: new Uint8Array(data), p: 0 };
  const ver = readVarUint(r);
  if (ver !== 1) throw new Error('不支持的关卡版本');
  const course = {
    meta: {
      style: sVal(readVarUint(r),'STYLE_KEYS','nsmbu'), theme: sVal(readVarUint(r),'THEMES','grass'), timeLimit: readVarUint(r),
      horizontal: readVarUint(r) - 1, vertical: readVarUint(r) - 1,
      scrollMode: readVarUint(r), clearCond: readVarUint(r), clearArg: readVarInt(r),
    },
    width: readVarUint(r), height: readVarUint(r), grid: readVarUint(r),
    regions: [], paths: [], connections: [],
  };
  const rc = readVarUint(r);
  for (let i = 0; i < rc; i++) {
    const rg = {
      kind: readVarUint(r) === 1 ? 'sub' : 'main',
      ox: readVarInt(r), oy: readVarInt(r), w: readVarUint(r), h: readVarUint(r),
      scrollAxis: readVarUint(r) === 1 ? 1 : 0, water: null, objects: [],
    };
    if (readVarUint(r) === 1) {
      rg.water = { top: readVarInt(r), bottom: readVarInt(r), rise: readVarInt(r), phase: readVarInt(r) };
    }
    const n = readVarUint(r);
    for (let k = 0; k < n; k++) {
      const t = readVarUint(r);
      const o = { t: pnameOf(t), x: readVarInt(r), y: readVarInt(r), w: readVarUint(r), h: readVarUint(r), f: readVarUint(r), d: readVarUint(r), p: {} };
      const pn = readVarUint(r);
      for (let j = 0; j < pn; j++) o.p[pnameOf(readVarUint(r))] = readVarInt(r);
      if (!o.w) o.w = 1; if (!o.h) o.h = 1;
      course.regions.push; // noop
      rg.objects.push(o);
    }
    course.regions.push(rg);
  }
  const pc = readVarUint(r);
  for (let i = 0; i < pc; i++) {
    const pth = { kind: readVarUint(r), pts: [], loop: false, speed: 0 };
    const n = readVarUint(r);
    for (let k = 0; k < n; k++) pth.pts.push({ x: readVarInt(r), y: readVarInt(r) });
    pth.loop = readVarUint(r) === 1; pth.speed = readVarUint(r);
    course.paths.push(pth);
  }
  const cc = readVarUint(r);
  for (let i = 0; i < cc; i++) {
    course.connections.push({ a: readVarUint(r), b: readVarUint(r), kind: readVarUint(r) });
  }
  course.meta.clearDetail = readVarUint(r);
  return course;
}

let CODE_PARTS=null;let PARTS_T=[];let ATTRS_T=[];
function setPartsTable(P){CODE_PARTS=P;PARTS_T=P.PARTS||[];const all=[];PARTS_T.forEach(p=>(p.attrs||[]).forEach(a=>{if(!all.includes(a.k))all.push(a.k);}));ATTRS_T=all;}
function pidOf(t){if(PARTS_T.length){const i=PARTS_T.findIndex(p=>p.id===t);return i>=0?i:0;}if(CODE_PARTS){const i=CODE_PARTS.PARTS.findIndex(p=>p.id===t);return i>=0?i:0;}return t;}
function pnameOf(i){if(PARTS_T.length){return PARTS_T[i]?PARTS_T[i].id:'ground';}if(CODE_PARTS){const p=CODE_PARTS.PARTS[i];return p?p.id:'ground';}return i;}
function sIdx(v,arr,d){if(CODE_PARTS&&CODE_PARTS[arr]){const i=CODE_PARTS[arr].findIndex(x=>(x.id||x)===v);return i>=0?i:0;}return 0;}
function sVal(i,arr,d){if(CODE_PARTS&&CODE_PARTS[arr]){const x=CODE_PARTS[arr][i%CODE_PARTS[arr].length];return x.id||x;}return d;}
/* ================= 长码（自解压，可跨设备） ================= */
function encodeLong(course, parts) {
  const s = serialize(course, parts);
  const payload = b64urlEncode(s.rle);
  const body = `${MAGIC}.${payload}`;
  const crc = crc32Str(body).toString(16).padStart(8, '0');
  return `${body}.${crc}`;
}
function decodeLong(text, parts) {
  const s = String(text).trim().replace(/\s+/g, '');
  const seg = s.split(':')[0]; // 允许附带标题：CODE:标题
  const m = seg.split('.');
  if (m.length < 2 || m[0] !== MAGIC) throw new Error('不是有效的鸭力欧关卡码（缺少 YMLV1 标识）');
  if (m.length >= 3) {
    const want = m[2].toLowerCase();
    const got = crc32Str(`${m[0]}.${m[1]}`).toString(16).padStart(8, '0');
    if (want !== got) throw new Error('关卡码校验失败，可能复制时缺了字符');
  }
  const bytes = Array.from(b64urlDecode(m[1]));
  return deserialize(bytes, parts);
}

/* ================= 短码（9 位，本机映射） =================
 * 结构：  [0..2] 随机熵 + [3] 区域风格校验 + [4..8] 短ID
 * 实际可读性与原版一致：分成 3-3-3
 */
function makeShortCode(seedStr) {
  const rng = new RNG((hashLike(seedStr) ^ (Date.now() & 0xFFFF)) >>> 0);
  let s = '';
  for (let i = 0; i < SHORT_LEN; i++) s += CODE_ALPHABET[Math.floor(rng.next() * CODE_ALPHABET.length)];
  return s;
}
function hashLike(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) | 0; } return h >>> 0; }
function formatCode(c) { c = String(c).replace(/[^0-9A-Za-z]/g, ''); return c.length === 9 ? `${c.slice(0, 3)}-${c.slice(3, 6)}-${c.slice(6, 9)}` : c; }
function normalizeCode(c) { return String(c).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/[O]/g, '0').replace(/[I]/g, '1').slice(0, 9); }

/* 短码 ↔ 关卡 的本机映射表 */
const MAP_KEY = 'ylia.codemap.v1';
function codeMap() { return Store.get(MAP_KEY, {}); }
function registerCode(course9, course) {
  const m = codeMap();
  m[course9] = { t: nowStamp(), n: course.meta && course.meta.name || '未命名', size: JSON.stringify(course).length };
  Store.set(MAP_KEY, m);
  Store.set(`ylia.code.${course9}`, course);
  return course9;
}
function lookupCode(code9) { return Store.get(`ylia.code.${code9}`, null); }
function nowStamp() { return new Date().toISOString().slice(0, 16).replace('T', ' '); }
function listCodes() {
  const m = codeMap();
  return Object.keys(m).map((k) => ({ code: k, ...m[k] })).sort((a, b) => (a.t < b.t ? 1 : -1));
}
function dropCode(code9) { const m = codeMap(); delete m[code9]; Store.set(MAP_KEY, m); Store.del(`ylia.code.${code9}`); }

/* ================= .ymlv 文件 ================= */
function encodeShort(course,name){const id=Math.random().toString(36).slice(2,8)+Math.random().toString(36).slice(2,5);registerCode(id,course,name||course.meta.name||'');return formatCode(id);}
function buildFile(course, parts, info) {
  const code = encodeLong(course, parts);
  const head = {
    fmt: 'YMLevel', ver: 1, name: (info && info.name) || (course.meta && course.meta.name) || '未命名关卡',
    author: (info && info.author) || '鸭力欧', style: course.meta.style, theme: course.meta.theme,
    timeLimit: course.meta.timeLimit, size: [course.width, course.height],
    objects: (course.regions || []).reduce((a, r) => a + (r.objects || []).length, 0),
    created: nowStamp(), encoder: '鸭力欧制造/ylia-1',
  };
  return JSON.stringify({ head, code }, null, 2);
}
function parseFile(text, parts) {
  const j = JSON.parse(text);
  if (j && j.fmt === 'YMLevel' && j.code) return { course: decodeLong(j.code, parts), head: j.head };
  /* 兼容：直接粘贴纯码 */
  return { course: decodeLong(text, parts), head: null };
}

function courseStats(course) {
  let n = 0; const byType = {};
  for (const rg of course.regions || []) {
    for (const o of rg.objects || []) { n++; byType[o.t] = (byType[o.t] || 0) + 1; }
  }
  return { objects: n, byType, regions: (course.regions || []).length, paths: (course.paths || []).length };
}

module.exports = { setPartsTable,MAGIC, CODE_ALPHABET, SHORT_LEN,
  crc32, crc32Str, b64urlEncode, b64urlDecode,
  serialize, deserialize, encodeLong, decodeLong,
  makeShortCode, formatCode, normalizeCode, registerCode, lookupCode, listCodes, dropCode,
  buildFile, parseFile, courseStats, rleEncode, rleDecode, encodeShort };;
};
__M["core/codec"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 关卡序列化 / 压缩 / 关卡码
 * ---------------------------------------------------------
 * 格式：自有 .ymlv，只在自己站点读写，不兼容也不读取任天堂 .bcd
 * 管线：关卡对象 → 部件表字典化 → 整数数组 → RLE → base64url
 *       长码：冒号分隔的 payload + CRC32（自解压，跨设备可传）
 *       短码：9 位显示码（本机映射表 → 完整关卡）
 * ======================================================= */
'use strict';

const { Store, RNG, clamp } = __r("core/util");

const MAGIC = 'YMLV1';
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 去 0/O/1/I
const SHORT_LEN = 9;

/* ================= CRC32 ================= */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function crc32Str(s) { return crc32(new TextEncoder().encode(s)); }

/* ================= base64url（Uint8 ⇄ 字符串） ================= */
function b64urlEncode(bytes) {
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + CH, bytes.length)));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ================= 变长整数（ULEB128） ================= */
function writeVarUint(arr, v) {
  v = v >>> 0;
  while (v >= 0x80) { arr.push((v & 0x7F) | 0x80); v >>>= 7; }
  arr.push(v);
}
function readVarUint(r) {
  let v = 0, s = 0;
  for (;;) {
    const b = r.buf[r.p++];
    v |= (b & 0x7F) << s;
    if (!(b & 0x80)) break;
    s += 7;
  }
  return v >>> 0;
}
function writeVarInt(arr, v) {
  // zigzag
  writeVarUint(arr, (v << 1) ^ (v >> 31));
}
function readVarInt(r) {
  const u = readVarUint(r);
  return (u >>> 1) ^ -(u & 1);
}
/* 位打包写入器 */
class BitWriter {
  constructor() { this.bytes = []; this.cur = 0; this.n = 0; }
  write(v, bits) {
    for (let i = bits - 1; i >= 0; i--) {
      this.cur = (this.cur << 1) | ((v >>> i) & 1);
      this.n++;
      if (this.n === 8) { this.bytes.push(this.cur); this.cur = 0; this.n = 0; }
    }
  }
  finish() { if (this.n) { this.bytes.push((this.cur << (8 - this.n)) & 0xFF); this.n = 0; } return this.bytes; }
}
class BitReader {
  constructor(buf) { this.buf = buf; this.p = 0; this.cur = 0; this.n = 0; }
  read(bits) {
    let v = 0;
    for (let i = 0; i < bits; i++) {
      if (!this.n) { this.cur = this.buf[this.p++]; this.n = 8; }
      this.n--;
      v = (v << 1) | ((this.cur >>> this.n) & 1);
    }
    return v >>> 0;
  }
}

/* ================= RLE（对整数流） ================= */
function rleEncode(arr) {
  const out = [];
  let i = 0;
  while (i < arr.length) {
    let v = arr[i], run = 1;
    while (i + run < arr.length && arr[i + run] === v && run < 0x2000) run++;
    if (run >= 3) { out.push(-1, v, run); }
    else { for (let k = 0; k < run; k++) out.push(v); }
    i += run;
  }
  return out;
}
function rleDecode(arr) {
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (v === -1) { const val = arr[++i], run = arr[++i]; for (let k = 0; k < run; k++) out.push(val); }
    else out.push(v);
  }
  return out;
}

/* ================= 关卡序列化 =================
 * 二进制布局（小端、varint）：
 *   u8  version
 *   varint style, theme, timeLimit, horiz(+1), vert(+1), scrollMode, clearCond, clearArg
 *   varint width, height, grid
 *   --- 主区域 + 副区域（副区域仅在 exist=1 时出现）
 *   u8  regionCount
 *   per region:
 *     u8 kind(0主1副), varint ox, oy, w, h, scrollAxis(0横1纵), hasWater
 *     varint objCount
 *     per obj: varint typeIdx, x, y, w, h, flags, dir, propsCount + kv
 *   varint pathCount, per path: varint kind, pts, per pt x,y
 *   varint connCount, per conn: varint a,b
 */
const HEAD_FIELDS = ['style', 'theme', 'timeLimit', 'horizontal', 'vertical', 'scrollMode', 'clearCond', 'clearArg', 'width', 'height', 'grid'];

function serialize(course, parts) {
  const meta = course.meta || {};
  const A = [];
  A.push(1); // version
  writeVarUint(A, sIdx(meta.style,'STYLE_KEYS','nsmbu'));
  writeVarUint(A, sIdx(meta.theme,'THEMES','grass'));
  writeVarUint(A, clamp(meta.timeLimit || 400, 10, 999));
  writeVarUint(A, (meta.horizontal || 0) + 1);
  writeVarUint(A, (meta.vertical || 0) + 1);
  writeVarUint(A, meta.scrollMode || 0);
  writeVarUint(A, meta.clearCond || 0);
  writeVarInt(A, meta.clearArg || 0);
  writeVarUint(A, course.width || 480);
  writeVarUint(A, course.height || 27);
  writeVarUint(A, course.grid || 20);

  const regions = course.regions || [];
  writeVarUint(A, regions.length);
  for (const rg of regions) {
    writeVarUint(A, rg.kind === 'sub' ? 1 : 0);
    writeVarInt(A, rg.ox || 0);
    writeVarInt(A, rg.oy || 0);
    writeVarUint(A, rg.w || 0);
    writeVarUint(A, rg.h || 0);
    writeVarUint(A, rg.scrollAxis === 1 ? 1 : 0);
    writeVarUint(A, rg.water ? 1 : 0);
    if (rg.water) {
      writeVarInt(A, rg.water.top || 0);
      writeVarInt(A, rg.water.bottom || 0);
      writeVarInt(A, rg.water.rise || 0);
      writeVarInt(A, rg.water.phase || 0);
    }
    /* 对象：按 type 聚簇排序，提高 RLE 命中 */
    const objs = (rg.objects || []).slice().sort((a, b) => (a.t > b.t ? 1 : a.t < b.t ? -1 : 0));
    writeVarUint(A, objs.length);
    for (const o of objs) {
      writeVarUint(A, pidOf(o.t));
      writeVarInt(A, o.x); writeVarInt(A, o.y);
      writeVarUint(A, o.w || 1); writeVarUint(A, o.h || 1);
      writeVarUint(A, (o.f || 0) & 0xFFFF);
      writeVarUint(A, o.d || 0);
      const pk = Object.keys(o.p || {});
      writeVarUint(A, pk.length);
      for (const k of pk) {
        writeVarUint(A, pidOf(k));
        writeVarInt(A, o.p[k]);
      }
    }
  }
  /* 路径（轨道 / 蛇块 / 自定义卷轴） */
  const paths = course.paths || [];
  writeVarUint(A, paths.length);
  for (const p of paths) {
    writeVarUint(A, p.kind || 0);
    writeVarUint(A, (p.pts || []).length);
    for (const q of p.pts || []) { writeVarInt(A, Math.round(q.x)); writeVarInt(A, Math.round(q.y)); }
    writeVarUint(A, p.loop ? 1 : 0);
    writeVarUint(A, p.speed || 0);
  }
  /* 法杖连接 */
  const conns = course.connections || [];
  writeVarUint(A, conns.length);
  for (const c of conns) { writeVarUint(A, c.a); writeVarUint(A, c.b); writeVarUint(A, c.kind || 0); }
  /* 通关条件明细 */
  writeVarUint(A, meta.clearDetail || 0);

  const raw = new Uint8Array(A);
  const rle = new Uint8Array(rleEncode(Array.from(raw)));
  return { raw, rle, magic: MAGIC };
}

function deserialize(bytes, parts) {
  const arr = Array.isArray(bytes) ? bytes : Array.from(bytes);
  /* 先尝试解 RLE（若含 -1 标记），否则当原始数据 */
  let data = arr;
  if (arr.includes(-1)) data = rleDecode(arr);
  const r = { buf: new Uint8Array(data), p: 0 };
  const ver = readVarUint(r);
  if (ver !== 1) throw new Error('不支持的关卡版本');
  const course = {
    meta: {
      style: sVal(readVarUint(r),'STYLE_KEYS','nsmbu'), theme: sVal(readVarUint(r),'THEMES','grass'), timeLimit: readVarUint(r),
      horizontal: readVarUint(r) - 1, vertical: readVarUint(r) - 1,
      scrollMode: readVarUint(r), clearCond: readVarUint(r), clearArg: readVarInt(r),
    },
    width: readVarUint(r), height: readVarUint(r), grid: readVarUint(r),
    regions: [], paths: [], connections: [],
  };
  const rc = readVarUint(r);
  for (let i = 0; i < rc; i++) {
    const rg = {
      kind: readVarUint(r) === 1 ? 'sub' : 'main',
      ox: readVarInt(r), oy: readVarInt(r), w: readVarUint(r), h: readVarUint(r),
      scrollAxis: readVarUint(r) === 1 ? 1 : 0, water: null, objects: [],
    };
    if (readVarUint(r) === 1) {
      rg.water = { top: readVarInt(r), bottom: readVarInt(r), rise: readVarInt(r), phase: readVarInt(r) };
    }
    const n = readVarUint(r);
    for (let k = 0; k < n; k++) {
      const t = readVarUint(r);
      const o = { t: pnameOf(t), x: readVarInt(r), y: readVarInt(r), w: readVarUint(r), h: readVarUint(r), f: readVarUint(r), d: readVarUint(r), p: {} };
      const pn = readVarUint(r);
      for (let j = 0; j < pn; j++) o.p[pnameOf(readVarUint(r))] = readVarInt(r);
      if (!o.w) o.w = 1; if (!o.h) o.h = 1;
      course.regions.push; // noop
      rg.objects.push(o);
    }
    course.regions.push(rg);
  }
  const pc = readVarUint(r);
  for (let i = 0; i < pc; i++) {
    const pth = { kind: readVarUint(r), pts: [], loop: false, speed: 0 };
    const n = readVarUint(r);
    for (let k = 0; k < n; k++) pth.pts.push({ x: readVarInt(r), y: readVarInt(r) });
    pth.loop = readVarUint(r) === 1; pth.speed = readVarUint(r);
    course.paths.push(pth);
  }
  const cc = readVarUint(r);
  for (let i = 0; i < cc; i++) {
    course.connections.push({ a: readVarUint(r), b: readVarUint(r), kind: readVarUint(r) });
  }
  course.meta.clearDetail = readVarUint(r);
  return course;
}

let CODE_PARTS=null;let PARTS_T=[];let ATTRS_T=[];
function setPartsTable(P){CODE_PARTS=P;PARTS_T=P.PARTS||[];const all=[];PARTS_T.forEach(p=>(p.attrs||[]).forEach(a=>{if(!all.includes(a.k))all.push(a.k);}));ATTRS_T=all;}
function pidOf(t){if(PARTS_T.length){const i=PARTS_T.findIndex(p=>p.id===t);return i>=0?i:0;}if(CODE_PARTS){const i=CODE_PARTS.PARTS.findIndex(p=>p.id===t);return i>=0?i:0;}return t;}
function pnameOf(i){if(PARTS_T.length){return PARTS_T[i]?PARTS_T[i].id:'ground';}if(CODE_PARTS){const p=CODE_PARTS.PARTS[i];return p?p.id:'ground';}return i;}
function sIdx(v,arr,d){if(CODE_PARTS&&CODE_PARTS[arr]){const i=CODE_PARTS[arr].findIndex(x=>(x.id||x)===v);return i>=0?i:0;}return 0;}
function sVal(i,arr,d){if(CODE_PARTS&&CODE_PARTS[arr]){const x=CODE_PARTS[arr][i%CODE_PARTS[arr].length];return x.id||x;}return d;}
/* ================= 长码（自解压，可跨设备） ================= */
function encodeLong(course, parts) {
  const s = serialize(course, parts);
  const payload = b64urlEncode(s.rle);
  const body = `${MAGIC}.${payload}`;
  const crc = crc32Str(body).toString(16).padStart(8, '0');
  return `${body}.${crc}`;
}
function decodeLong(text, parts) {
  const s = String(text).trim().replace(/\s+/g, '');
  const seg = s.split(':')[0]; // 允许附带标题：CODE:标题
  const m = seg.split('.');
  if (m.length < 2 || m[0] !== MAGIC) throw new Error('不是有效的鸭力欧关卡码（缺少 YMLV1 标识）');
  if (m.length >= 3) {
    const want = m[2].toLowerCase();
    const got = crc32Str(`${m[0]}.${m[1]}`).toString(16).padStart(8, '0');
    if (want !== got) throw new Error('关卡码校验失败，可能复制时缺了字符');
  }
  const bytes = Array.from(b64urlDecode(m[1]));
  return deserialize(bytes, parts);
}

/* ================= 短码（9 位，本机映射） =================
 * 结构：  [0..2] 随机熵 + [3] 区域风格校验 + [4..8] 短ID
 * 实际可读性与原版一致：分成 3-3-3
 */
function makeShortCode(seedStr) {
  const rng = new RNG((hashLike(seedStr) ^ (Date.now() & 0xFFFF)) >>> 0);
  let s = '';
  for (let i = 0; i < SHORT_LEN; i++) s += CODE_ALPHABET[Math.floor(rng.next() * CODE_ALPHABET.length)];
  return s;
}
function hashLike(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) | 0; } return h >>> 0; }
function formatCode(c) { c = String(c).replace(/[^0-9A-Za-z]/g, ''); return c.length === 9 ? `${c.slice(0, 3)}-${c.slice(3, 6)}-${c.slice(6, 9)}` : c; }
function normalizeCode(c) { return String(c).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/[O]/g, '0').replace(/[I]/g, '1').slice(0, 9); }

/* 短码 ↔ 关卡 的本机映射表 */
const MAP_KEY = 'ylia.codemap.v1';
function codeMap() { return Store.get(MAP_KEY, {}); }
function registerCode(course9, course) {
  const m = codeMap();
  m[course9] = { t: nowStamp(), n: course.meta && course.meta.name || '未命名', size: JSON.stringify(course).length };
  Store.set(MAP_KEY, m);
  Store.set(`ylia.code.${course9}`, course);
  return course9;
}
function lookupCode(code9) { return Store.get(`ylia.code.${code9}`, null); }
function nowStamp() { return new Date().toISOString().slice(0, 16).replace('T', ' '); }
function listCodes() {
  const m = codeMap();
  return Object.keys(m).map((k) => ({ code: k, ...m[k] })).sort((a, b) => (a.t < b.t ? 1 : -1));
}
function dropCode(code9) { const m = codeMap(); delete m[code9]; Store.set(MAP_KEY, m); Store.del(`ylia.code.${code9}`); }

/* ================= .ymlv 文件 ================= */
function encodeShort(course,name){const id=Math.random().toString(36).slice(2,8)+Math.random().toString(36).slice(2,5);registerCode(id,course,name||course.meta.name||'');return formatCode(id);}
function buildFile(course, parts, info) {
  const code = encodeLong(course, parts);
  const head = {
    fmt: 'YMLevel', ver: 1, name: (info && info.name) || (course.meta && course.meta.name) || '未命名关卡',
    author: (info && info.author) || '鸭力欧', style: course.meta.style, theme: course.meta.theme,
    timeLimit: course.meta.timeLimit, size: [course.width, course.height],
    objects: (course.regions || []).reduce((a, r) => a + (r.objects || []).length, 0),
    created: nowStamp(), encoder: '鸭力欧制造/ylia-1',
  };
  return JSON.stringify({ head, code }, null, 2);
}
function parseFile(text, parts) {
  const j = JSON.parse(text);
  if (j && j.fmt === 'YMLevel' && j.code) return { course: decodeLong(j.code, parts), head: j.head };
  /* 兼容：直接粘贴纯码 */
  return { course: decodeLong(text, parts), head: null };
}

function courseStats(course) {
  let n = 0; const byType = {};
  for (const rg of course.regions || []) {
    for (const o of rg.objects || []) { n++; byType[o.t] = (byType[o.t] || 0) + 1; }
  }
  return { objects: n, byType, regions: (course.regions || []).length, paths: (course.paths || []).length };
}

module.exports = { setPartsTable,MAGIC, CODE_ALPHABET, SHORT_LEN,
  crc32, crc32Str, b64urlEncode, b64urlDecode,
  serialize, deserialize, encodeLong, decodeLong,
  makeShortCode, formatCode, normalizeCode, registerCode, lookupCode, listCodes, dropCode,
  buildFile, parseFile, courseStats, rleEncode, rleDecode, encodeShort };;
};
__M["js/parts/defs"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 零件全库定义（200+）
 * ---------------------------------------------------------
 * 字段说明：
 *  id      稳定 id（序列化用 typeIdx 索引，故顺序不可乱改）
 *  name    显示名（鸭力欧皮肤化命名）
 *  cat     分类：terrain地面 / gimmick机关 / item道具 / enemy敌人
 *          / powerup强化 / container容器 / misc其他 / boss头目
 *  size    默认格尺寸 [w,h]
 *  solid   碰撞：solid实心 / semisolid半固态 / slope斜坡 / none无
 *          / oneway单向 / death致死 / ice冰 / ladder梯 / vine藤
 * Behavior 由 entity 工厂按 behavior 名分派
 *  attrs   可编辑属性（dir尺寸朝向之外的扩展参数）
 *  styles  支持的风格掩码（SMB1/SMB3/SMW/NSMBU 位）
 *  limit   该零件的独立上限（对齐原版的地面 4000 等）
 *  tags    能力标记：resizable可拉伸 / wing可挂翅膀 / para可挂降落伞
 *          / stackable可叠放 / carries可乘载 / paintable可涂色
 *          / stickable可贴附 / carry可举起 / throne可骑乘
 * ======================================================= */
'use strict';

/* 风格位 */
const ST = { SMB1: 1, SMB3: 2, SMW: 4, NSMBU: 8, ALL: 15 };
const STYLE_NAMES = ['超弟1', '超弟3', '超世界', '新超U'];
const STYLE_KEYS = ['smb1', 'smb3', 'smw', 'nsmbu'];
const STYLE_BITS = [1, 2, 4, 8];

/* 主题 */
const THEMES = [
  { id: 'grass', name: '草地', sky: ['#6FC3F0', '#BFE9FF'] },
  { id: 'under', name: '地下', sky: ['#1B1030', '#2B1C48'] },
  { id: 'castle', name: '城堡', sky: ['#2A0E14', '#4A1620'] },
  { id: 'desert', name: '沙漠', sky: ['#F5D77E', '#FFF3C4'] },
  { id: 'snow', name: '雪原', sky: ['#A8D8E8', '#E4F4FA'] },
  { id: 'sky', name: '天空', sky: ['#5AB4E8', '#CDEEFF'] },
  { id: 'forest', name: '森林', sky: ['#2E7D4F', '#A8E063'] },
  { id: 'ghost', name: '鬼屋', sky: ['#12001C', '#2A0040'] },
  { id: 'airship', name: '飞艇', sky: ['#3A4A5A', '#7A8CA0'] },
  { id: 'pond', name: '池塘', sky: ['#4FB3D9', '#C8F0FF'] },
];

/* 分类元信息（编辑器零件带页签顺序） */
const CATS = [
  { id: 'terrain', name: '地形', icon: '🧱' },
  { id: 'gimmick', name: '机关', icon: '⚙' },
  { id: 'item', name: '道具', icon: '❓' },
  { id: 'enemy', name: '敌人', icon: '👾' },
  { id: 'powerup', name: '强化', icon: '🍄' },
  { id: 'container', name: '容器', icon: '📦' },
  { id: 'misc', name: '其他', icon: '✦' },
  { id: 'boss', name: '头目', icon: '💀' },
];

/* 属性类型：int / bool / enum / color */
const A = {
  int: (k, name, def, min, max, step) => ({ k, name, t: 'int', def, min, max, step: step || 1 }),
  bool: (k, name, def) => ({ k, name, t: 'bool', def }),
  enum: (k, name, def, opts) => ({ k, name, t: 'enum', def, opts }),
};

/* ============ 零件表 ============ */
const PARTS = [
  /* ---------- 地形 terrain ---------- */
  { id: 'ground', name: '地面砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: ST.ALL, tags: 'resizable,paintable', limit: 4000, desc: '最基础的实心块，可涂成任意方块主题' },
  { id: 'ground_slope_l', name: '斜坡(左低)', cat: 'terrain', size: [2, 1], solid: 'slope', behavior: 'Slope', styles: ST.ALL, tags: 'paintable', args: { dir: 6 }, desc: '可滑行、可加速的斜坡' },
  { id: 'ground_slope_r', name: '斜坡(右低)', cat: 'terrain', size: [2, 1], solid: 'slope', behavior: 'Slope', styles: ST.ALL, tags: 'paintable', args: { dir: 2 }, desc: '可滑行、可加速的斜坡' },
  { id: 'ground_slope_up', name: '斜坡顶', cat: 'terrain', size: [1, 1], solid: 'slope', behavior: 'SlopeTop', styles: ST.ALL, tags: 'paintable', desc: '斜坡尖顶，可站可滑过' },
  { id: 'ground_half_l', name: '半斜坡(左)', cat: 'terrain', size: [1, 1], solid: 'slope', behavior: 'SlopeHalf', styles: ST.ALL, tags: 'paintable', args: { dir: 6 } },
  { id: 'ground_half_r', name: '半斜坡(右)', cat: 'terrain', size: [1, 1], solid: 'slope', behavior: 'SlopeHalf', styles: ST.ALL, tags: 'paintable', args: { dir: 2 } },
  { id: 'semisolid', name: '半固态平台', cat: 'terrain', size: [3, 1], solid: 'semisolid', behavior: 'SemiSolid', styles: ST.ALL, tags: 'resizable,paintable', desc: '可从下穿透、可下蹲穿下的平台' },
  { id: 'semisolid_note', name: '音符平台', cat: 'terrain', size: [3, 1], solid: 'semisolid', behavior: 'NoteBlock', styles: ST.SMW + ST.NSMBU, tags: 'resizable', desc: '踩踏会发声并上下弹跳的平台' },
  { id: 'ice', name: '冰面', cat: 'terrain', size: [1, 1], solid: 'ice', behavior: 'Ice', styles: ST.ALL, tags: 'resizable,paintable', desc: '极滑，几乎无摩擦' },
  { id: 'ice_slope_l', name: '冰斜坡(左)', cat: 'terrain', size: [2, 1], solid: 'ice', behavior: 'IceSlope', styles: ST.ALL, args: { dir: 6 } },
  { id: 'ice_slope_r', name: '冰斜坡(右)', cat: 'terrain', size: [2, 1], solid: 'ice', behavior: 'IceSlope', styles: ST.ALL, args: { dir: 2 } },
  { id: 'ladder', name: '梯子', cat: 'terrain', size: [1, 2], solid: 'ladder', behavior: 'Ladder', styles: ST.ALL, tags: 'resizable', desc: '可上下攀爬' },
  { id: 'vine', name: '藤蔓', cat: 'terrain', size: [1, 1], solid: 'vine', behavior: 'Vine', styles: ST.ALL, tags: 'resizable', desc: '可攀爬，顶部可翻越' },
  { id: 'vine_star', name: '星辰藤', cat: 'terrain', size: [1, 1], solid: 'vine', behavior: 'Vine', styles: ST.SMW + ST.NSMBU, tags: 'resizable' },
  { id: 'pole', name: '杆子', cat: 'terrain', size: [1, 2], solid: 'pole', behavior: 'Pole', styles: ST.ALL, tags: 'resizable' },
  { id: 'fence', name: '栅栏', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: ST.ALL, tags: 'resizable,paintable' },
  { id: 'pipe_v', name: '水管(竖)', cat: 'terrain', size: [2, 2], solid: 'solid', behavior: 'Pipe', styles: ST.ALL, tags: 'resizable', attrs: [A.int('height', '管身格数', 2, 1, 9), A.int('dest', '传送目标', -1, -1, 32)], desc: '可进入传送，长度可调' },
  { id: 'pipe_h', name: '水管(横)', cat: 'terrain', size: [2, 2], solid: 'solid', behavior: 'PipeH', styles: ST.ALL, tags: 'resizable', attrs: [A.int('len', '管长格数', 2, 2, 9), A.int('dest', '传送目标', -1, -1, 32)] },
  { id: 'pipe_cannon', name: '炮管', cat: 'terrain', size: [2, 2], solid: 'solid', behavior: 'PipeCannon', styles: [ST.SMW, ST.NSMBU].reduce((a, b) => a | b), tags: 'resizable', attrs: [A.int('power', '喷出力度', 14, 4, 30)], desc: '按跳跃键被气流射出' },
  { id: 'ground_skull', name: '骷髅砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b), tags: 'paintable' },
  { id: 'ground_mushroom', name: '蘑菇砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: [ST.SMW, ST.NSMBU].reduce((a, b) => a | b), tags: 'paintable' },
  { id: 'cloud', name: '云块', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: ST.ALL, tags: 'resizable,paintable' },
  { id: 'cloud_semisol', name: '云平台', cat: 'terrain', size: [3, 1], solid: 'semisolid', behavior: 'SemiSolid', styles: ST.ALL, tags: 'resizable,paintable' },
  { id: 'platform_note', name: '升降音符台', cat: 'terrain', size: [3, 1], solid: 'semisolid', behavior: 'NoteLift', styles: ST.ALL, tags: 'resizable', attrs: [A.int('amp', '升降幅度', 3, 1, 8), A.int('spd', '速度', 20, 5, 60)] },
  { id: 'block_q', name: '问号砖', cat: 'container', size: [1, 1], solid: 'solid', behavior: 'QBlock', styles: ST.ALL, tags: 'stackable', attrs: [A.enum('content', '内容', 0, [{ v: 0, n: '金币' }, { v: 1, n: '蘑菇' }, { v: 2, n: '火花' }, { v: 3, n: '星星' }, { v: 4, n: '1UP' }, { v: 5, n: '自定义' }]), A.int('count', '次数', 1, 1, 9)], desc: '顶出内容；可塞入自定义零件' },
  { id: 'block_brick', name: '硬砖', cat: 'container', size: [1, 1], solid: 'solid', behavior: 'Brick', styles: ST.ALL, tags: 'stackable', attrs: [A.enum('content', '内含', 0, [{ v: 0, n: '无' }, { v: 1, n: '金币' }, { v: 2, n: '蘑菇' }, { v: 3, n: '火花' }, { v: 4, n: '星星' }, { v: 5, n: '自定义' }])], desc: '可顶碎；含内容时顶出' },
  { id: 'block_hidden', name: '隐形砖', cat: 'container', size: [1, 1], solid: 'solid', behavior: 'HiddenBlock', styles: ST.ALL, tags: 'stackable', desc: '平时不可见，撞击后显形' },
  { id: 'block_wood', name: '木板', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: ST.ALL, tags: 'resizable,paintable' },
  { id: 'block_noteblock', name: '发音乐砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'MusicBlock', styles: ST.ALL, attrs: [A.int('note', '音高', 0, 0, 23)] },
  { id: 'block_swing', name: '摇摆砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'SwingBlock', styles: ST.NSMBU, attrs: [A.int('amp', '摆幅', 30, 5, 90)] },
  { id: 'block_dry', name: '碎裂砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'DryBlock', styles: ST.NSMBU, desc: '踩上后数秒崩塌' },

  /* ---------- 机关 gimmick ---------- */
  { id: 'lift_v', name: '升降台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftV', styles: ST.ALL, tags: 'resizable,stickable', attrs: [A.int('range', '行程格数', 4, 1, 15), A.int('spd', '速度', 20, 5, 60), A.bool('sync', '同步组', false)] },
  { id: 'lift_h', name: '平移台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftH', styles: ST.ALL, tags: 'resizable,stickable', attrs: [A.int('range', '行程格数', 4, 1, 15), A.int('spd', '速度', 20, 5, 60)] },
  { id: 'lift_c', name: '圆周台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftCircle', styles: ST.ALL, tags: 'stickable', attrs: [A.int('r', '半径', 3, 1, 10), A.int('spd', '角速度', 20, 5, 60)] },
  { id: 'lift_track', name: '轨道台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftTrack', styles: ST.ALL, tags: 'stickable', desc: '沿自定义路径运动，双击编辑路径' },
  { id: 'lift_drop', name: '掉落台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftDrop', styles: ST.ALL, tags: 'resizable', attrs: [A.int('delay', '站立后延迟(帧)', 30, 0, 180)] },
  { id: 'lift_oneway', name: '单向台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftOneWay', styles: ST.ALL, tags: 'resizable,stickable', attrs: [A.int('range', '行程', 4, 1, 15), A.int('spd', '速度', 20, 5, 60)] },
  { id: 'scale_lift', name: '平衡升降机', cat: 'gimmick', size: [4, 1], solid: 'semisolid', behavior: 'ScaleLift', styles: ST.ALL },
  { id: 'spring', name: '弹簧', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Spring', styles: ST.ALL, attrs: [A.int('power', '弹力', 15, 5, 26)] },
  { id: 'spring_big', name: '大弹簧', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'Spring', styles: ST.ALL, attrs: [A.int('power', '弹力', 22, 5, 30)] },
  { id: 'dash_block', name: '弹射砖', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'DashBlock', styles: ST.NSMBU, attrs: [A.int('power', '弹射力', 18, 6, 30)], desc: '朝黄箭头方向高速弹射' },
  { id: 'trampoline', name: '跳床', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'Trampoline', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'conveyor', name: '传送带', cat: 'gimmick', size: [3, 1], solid: 'solid', behavior: 'Conveyor', styles: ST.ALL, tags: 'resizable', attrs: [A.int('spd', '速度', 12, 3, 30)] },
  { id: 'conveyor_ice', name: '冰传送带', cat: 'gimmick', size: [3, 1], solid: 'ice', behavior: 'Conveyor', styles: ST.NSMBU, tags: 'resizable', attrs: [A.int('spd', '速度', 12, 3, 30)] },
  { id: 'mover_ground', name: '移动地面', cat: 'gimmick', size: [3, 1], solid: 'solid', behavior: 'MoverGround', styles: ST.ALL, tags: 'resizable,stickable', attrs: [A.int('range', '行程', 4, 1, 15), A.int('spd', '速度', 20, 5, 60)] },
  { id: 'cloud_mover', name: '移动云', cat: 'gimmick', size: [3, 1], solid: 'solid', behavior: 'CloudMover', styles: ST.ALL, tags: 'resizable', attrs: [A.int('range', '行程', 5, 1, 20), A.int('spd', '速度', 12, 3, 40)] },
  { id: 'bridge', name: '断裂吊桥', cat: 'gimmick', size: [3, 1], solid: 'semisolid', behavior: 'Bridge', styles: ST.ALL, tags: 'resizable' },
  { id: 'seesaw', name: '跷跷板', cat: 'gimmick', size: [4, 1], solid: 'semisolid', behavior: 'Seesaw', styles: ST.ALL },
  { id: 'gear', name: '齿轮', cat: 'gimmick', size: [3, 3], solid: 'solid', behavior: 'Gear', styles: [ST.SMW, ST.NSMBU].reduce((a, b) => a | b), attrs: [A.int('spd', '转速', 20, 5, 60), A.bool('cw', '顺时针', true)] },
  { id: 'fan', name: '风扇', cat: 'gimmick', size: [2, 2], solid: 'none', behavior: 'Fan', styles: ST.ALL, attrs: [A.int('power', '风力', 12, 3, 30)] },
  { id: 'fan_air', name: '气流口', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'Fan', styles: ST.NSMBU, attrs: [A.int('power', '风力', 14, 3, 30)] },
  { id: 'water_stream', name: '水流', cat: 'gimmick', size: [2, 3], solid: 'none', behavior: 'WaterStream', styles: ST.NSMBU, attrs: [A.int('power', '流速', 10, 3, 26)] },
  { id: 'door', name: '门', cat: 'gimmick', size: [2, 3], solid: 'solid', behavior: 'Door', styles: ST.ALL, attrs: [A.int('dest', '传送门编号', 0, 0, 16)], desc: '成对编号互传' },
  { id: 'door_key', name: '钥匙门', cat: 'gimmick', size: [2, 3], solid: 'solid', behavior: 'KeyDoor', styles: ST.ALL, attrs: [A.int('lock', '锁编号', 0, 0, 8)] },
  { id: 'key', name: '钥匙', cat: 'item', size: [1, 1], solid: 'none', behavior: 'Key', styles: ST.ALL, attrs: [A.int('lock', '锁编号', 0, 0, 8)] },
  { id: 'pdoor', name: 'P门', cat: 'gimmick', size: [2, 3], solid: 'solid', behavior: 'PDoor', styles: ST.ALL },
  { id: 'p_switch', name: 'P开关', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'PSwitch', styles: ST.ALL, attrs: [A.int('dur', '持续(帧)', 360, 60, 900), A.int('grp', '联动组', 0, 0, 8)] },
  { id: 'pokey_block', name: '刺刺方块', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'SolidDeath', styles: ST.NSMBU, desc: '触碰即死' },
  { id: 'spike', name: '地刺', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Spike', styles: ST.ALL },
  { id: 'spike_up', name: '刺(朝上)', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Spike', styles: ST.ALL, args: { dir: 0 } },
  { id: 'spike_down', name: '刺(朝下)', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Spike', styles: ST.ALL, args: { dir: 4 } },
  { id: 'spike_big', name: '大尖刺', cat: 'gimmick', size: [2, 2], solid: 'death', behavior: 'Spike', styles: ST.ALL },
  { id: 'burner', name: '喷火器', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Burner', styles: ST.ALL, attrs: [A.int('on', '点火(帧)', 60, 10, 240), A.int('off', '熄火(帧)', 60, 10, 240), A.int('delay', '初始延迟', 0, 0, 240)] },
  { id: 'burner_rot', name: '旋转喷火器', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'BurnerRot', styles: ST.NSMBU, attrs: [A.int('spd', '转速', 20, 5, 60), A.int('on', '点火帧', 60, 10, 240), A.int('off', '熄火帧', 60, 10, 240)] },
  { id: 'firebar', name: '旋转火棒', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'FireBar', styles: ST.ALL, attrs: [A.int('len', '火球数', 4, 1, 8), A.int('spd', '转速', 20, 5, 60), A.bool('cw', '顺时针', true)] },
  { id: 'flamethrower', name: '固定喷火柱', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'FlameColumn', styles: ST.ALL },
  { id: 'lava', name: '岩浆', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Lava', styles: ST.ALL, tags: 'resizable' },
  { id: 'poison', name: '毒沼', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Poison', styles: ST.ALL, tags: 'resizable' },
  { id: 'water', name: '水域', cat: 'gimmick', size: [1, 1], solid: 'water', behavior: 'Water', styles: ST.ALL, tags: 'resizable' },
  { id: 'quicksand', name: '流沙', cat: 'gimmick', size: [1, 1], solid: 'quicksand', behavior: 'Quicksand', styles: ST.NSMBU, tags: 'resizable' },
  { id: 'cannon', name: '大炮', cat: 'gimmick', size: [2, 2], solid: 'solid', behavior: 'Cannon', styles: ST.ALL, attrs: [A.int('auto', '自动发射间隔(0=手动)', 0, 0, 300), A.int('power', '力度', 18, 8, 30)] },
  { id: 'bullet_bill', name: '炮弹发射器', cat: 'gimmick', size: [1, 2], solid: 'solid', behavior: 'BillLauncher', styles: ST.ALL, attrs: [A.int('interval', '间隔(帧)', 90, 30, 300), A.int('spd', '弹速', 8, 3, 16)] },
  { id: 'bullet_bill_gen', name: '炮弹生成器', cat: 'gimmick', size: [2, 2], solid: 'none', behavior: 'BillGen', styles: ST.ALL },
  { id: 'dry_bones', name: '干骨头发射器', cat: 'gimmick', size: [1, 2], solid: 'solid', behavior: 'DryBonesLauncher', styles: ST.NSMBU },
  { id: 'chain_chomp', name: '铁球链', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'ChainChomp', styles: ST.ALL, attrs: [A.int('len', '链长', 4, 2, 10)] },
  { id: 'chain_chomp_big', name: '大铁球链', cat: 'gimmick', size: [2, 2], solid: 'death', behavior: 'ChainChomp', styles: ST.NSMBU, attrs: [A.int('len', '链长', 6, 2, 14)] },
  { id: 'swinging_vine', name: '摇摆藤', cat: 'gimmick', size: [1, 1], solid: 'vine', behavior: 'SwingVine', styles: ST.NSMBU, attrs: [A.int('len', '藤长', 5, 2, 12)] },
  { id: 'rope', name: '绳索', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Rope', styles: ST.NSMBU, attrs: [A.int('len', '长度', 4, 1, 10)] },
  { id: 'climb_fence', name: '攀爬网', cat: 'terrain', size: [2, 2], solid: 'ladder', behavior: 'Ladder', styles: ST.NSMBU, tags: 'resizable' },
  { id: 'track', name: '轨道', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Track', styles: ST.NSMBU, desc: '供矿车/轨道台行驶' },
  { id: 'minecart', name: '矿车', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'Minecart', styles: ST.NSMBU, tags: 'carries' },
  { id: 'snake_block', name: '蛇块', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'SnakeBlock', styles: ST.ALL, desc: '沿路径循环移动的方块阵' },
  { id: 'crate', name: '木箱', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'Crate', styles: ST.ALL, tags: 'carry,stackable', desc: '可举起、可堆叠、可踩踏' },
  { id: 'barrel', name: '桶', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'Crate', styles: ST.ALL, tags: 'carry' },
  { id: 'box_question', name: '问号箱', cat: 'container', size: [1, 1], solid: 'solid', behavior: 'QCrate', styles: ST.NSMBU, tags: 'carry' },
  { id: 'skull_box', name: '骷髅箱', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'SkullBox', styles: ST.NSMBU, tags: 'carry', desc: '举着会灼伤，需快速投出' },
  { id: 'dash_ring', name: '加速环', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'DashRing', styles: ST.NSMBU, attrs: [A.int('power', '力度', 18, 8, 30)] },
  { id: 'warp_box', name: '传送箱', cat: 'gimmick', size: [1, 2], solid: 'none', behavior: 'WarpBox', styles: ST.NSMBU, attrs: [A.int('dest', '目标编号', 0, 0, 8)] },
  { id: 'clear_pipe', name: '透明管', cat: 'gimmick', size: [2, 2], solid: 'none', behavior: 'ClearPipe', styles: ST.NSMBU, tags: 'carry', desc: '可搬运的透明管道，能吞入敌人与道具' },
  { id: 'ice_block', name: '冰块', cat: 'gimmick', size: [1, 1], solid: 'ice', behavior: 'IceCube', styles: ST.NSMBU, tags: 'carry', desc: '包住敌人，投出可砸击' },
  { id: 'on_off_switch', name: '红蓝开关', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'OnOffSwitch', styles: ST.NSMBU, attrs: [A.bool('startRed', '初始红色', true)] },
  { id: 'block_on', name: '红色方块', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'OnOffBlock', styles: ST.NSMBU, attrs: [A.bool('red', '红色态实心', true)] },
  { id: 'twister', name: '龙卷风', cat: 'gimmick', size: [2, 2], solid: 'none', behavior: 'Twister', styles: ST.NSMBU, attrs: [A.int('lift', '上托力', 14, 5, 26)] },
  { id: 'geyser', name: '间歇泉', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'Geyser', styles: ST.NSMBU, attrs: [A.int('on', '喷发帧', 60, 20, 200), A.int('off', '间歇帧', 60, 20, 200)] },
  { id: 'bubble', name: '气泡(水生)', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Bubble', styles: ST.NSMBU },
  { id: 'water_rising', name: '水位控制器', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'WaterCtrl', styles: ST.ALL, desc: '设置区域水面高度与升降' },
  { id: 'lakitu_cloud', name: '耀西云', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LakituCloud', styles: ST.NSMBU, tags: 'carries,stickable' },
  { id: 'cloud_throw', name: '投掷云块', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'ThrowCloud', styles: ST.NSMBU },
  { id: 'snowball', name: '雪球', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Snowball', styles: ST.NSMBU, attrs: [A.int('grow', '可滚大', 1, 0, 1)] },
  { id: 'snow_pledge', name: '雪块', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'SnowBlock', styles: ST.NSMBU, tags: 'carry' },
  { id: 'note_door', name: '音符门', cat: 'gimmick', size: [2, 3], solid: 'solid', behavior: 'NoteDoor', styles: ST.SMW, attrs: [A.int('need', '所需金币', 10, 1, 99)] },
  { id: 'key_chain', name: '铰链锁', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'LinkLock', styles: ST.NSMBU, desc: '法杖连接：与机关联动' },

  /* ---------- 道具/强化 item & powerup ---------- */
  { id: 'coin', name: '金币', cat: 'item', size: [1, 1], solid: 'none', behavior: 'Coin', styles: ST.ALL },
  { id: 'coin_blue', name: '蓝币', cat: 'item', size: [1, 1], solid: 'none', behavior: 'CoinBlue', styles: ST.ALL },
  { id: 'coin_red', name: '红币', cat: 'item', size: [1, 1], solid: 'none', behavior: 'CoinRed', styles: ST.NSMBU },
  { id: 'coin_ring', name: '金币环', cat: 'item', size: [3, 3], solid: 'none', behavior: 'CoinRing', styles: ST.NSMBU, attrs: [A.int('n', '金币数', 5, 3, 8)] },
  { id: 'coin_run', name: '连币串', cat: 'item', size: [1, 1], solid: 'none', behavior: 'CoinRun', styles: ST.ALL, attrs: [A.int('n', '枚数', 5, 2, 12), A.bool('arc_', '弧形', false)] },
  { id: 'mushroom', name: '超级蘑菇', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.ALL, attrs: [A.enum('kind', '类型', 0, [{ v: 0, n: '蘑菇(变大)' }, { v: 1, n: '火花' }, { v: 2, n: '叶子' }, { v: 3, n: '羽毛' }, { v: 4, n: '螺旋桨' }, { v: 5, n: '橡果' }, { v: 6, n: '超级星星' }, { v: 7, n: '无敌星' }, { v: 8, n: '金币蘑菇' }, { v: 9, n: '毒蘑菇' }, { v: 10, n: '铃铛' }, { v: 11, n: '粉笔' }, { v: 12, n: '金砖' }, { v: 13, n: '钻石' }, { v: 14, n: '迷你蘑菇' }, { v: 15, n: '重置蘑菇' }])] },
  { id: 'powerup_box', name: '道具箱', cat: 'container', size: [1, 1], solid: 'none', behavior: 'PowerupBox', styles: ST.ALL },
  { id: 'star', name: '无敌星', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.ALL, args: { kind: 7 } },
  { id: 'flower', name: '火花', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.ALL, args: { kind: 1 } },
  { id: 'leaf', name: '超叶', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b), args: { kind: 2 } },
  { id: 'propeller', name: '螺旋桨', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 4 } },
  { id: 'acorn', name: '橡果', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 5 } },
  { id: 'bell', name: '猫铃', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 10 } },
  { id: 'mini_mush', name: '迷你蘑菇', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 14 } },
  { id: 'chalk', name: '粉笔', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 11 } },
  { id: '1up', name: '1UP蘑菇', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'OneUp', styles: ST.ALL },
  { id: 'ruby', name: '钻石', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 13 } },
  { id: 'yoshi_egg', name: '耀西蛋', cat: 'item', size: [1, 1], solid: 'none', behavior: 'YoshiEgg', styles: ST.SMW + ST.NSMBU },
  { id: 'yoshi', name: '耀西', cat: 'item', size: [2, 2], solid: 'none', behavior: 'Yoshi', styles: ST.SMW + ST.NSMBU, tags: 'throne,carries', desc: '可骑乘、吞敌、吐蛋' },
  { id: 'p_snake', name: 'P蛇', cat: 'item', size: [1, 1], solid: 'none', behavior: 'PSnake', styles: ST.NSMBU },
  { id: 'shoe', name: '库巴鞋', cat: 'item', size: [2, 2], solid: 'none', behavior: 'Shoe', styles: ST.SMB3 + ST.NSMBU, tags: 'throne', desc: '踩踏免疫、可碾压敌人' },
  { id: 'cloud_power', name: '飞行云', cat: 'item', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.SMB3, args: { kind: 3 } },
  { id: 'hammer_suit', name: '锤子装', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 16 } },
  { id: 'super_ball', name: '超级球', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 17 } },
  { id: 'ice_flower', name: '冰之花', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 18 } },
  { id: 'gold_flower', name: '金之花', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 19 } },
  { id: 'heart', name: '爱心(回血)', cat: 'item', size: [1, 1], solid: 'none', behavior: 'Heart', styles: ST.NSMBU },

  /* ---------- 敌人 enemy ---------- */
  { id: 'goomba', name: '栗子仔', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Goomba', styles: ST.ALL, tags: 'para,wing,stackable', desc: '最基础的走跳敌人' },
  { id: 'goomba_big', name: '大栗子仔', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'GoombaBig', styles: ST.NSMBU },
  { id: 'koopa', name: '乌龟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'Koopa', styles: ST.ALL, tags: 'para,wing,carry,stackable', desc: '踩后缩进壳，可踢' },
  { id: 'koopa_red', name: '红乌龟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'KoopaRed', styles: ST.ALL, tags: 'wing,carry', desc: '会爬坡、会掉头' },
  { id: 'koopa_spiny', name: '刺龟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'KoopaSpiny', styles: ST.ALL, tags: 'wing', desc: '全身是刺，不可踩' },
  { id: 'shell_left', name: '龟壳(左)', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Shell', styles: ST.ALL, tags: 'carry' },
  { id: 'shell_right', name: '龟壳(右)', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Shell', styles: ST.ALL, tags: 'carry', args: { dir: 2 } },
  { id: 'bobomb', name: '炸弹兵', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Bobomb', styles: ST.ALL, tags: 'para,wing,carry', desc: '点燃后倒计时爆炸' },
  { id: 'bullet_bill_e', name: '炮弹', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'BulletBill', styles: ST.ALL, tags: 'para', desc: '直线飞行' },
  { id: 'banzai_bill', name: '追踪炮弹', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'BanzaiBill', styles: ST.NSMBU },
  { id: 'lakitu', name: '刺刺龟(投刺)', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Lakitu', styles: ST.ALL, tags: 'wing', attrs: [A.int('interval', '投掷间隔', 90, 30, 240)] },
  { id: 'spiny_egg', name: '刺蛋', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'SpinyEgg', styles: ST.ALL },
  { id: 'blooper', name: '乌贼', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Blooper', styles: ST.ALL, desc: '上下浮动追踪' },
  { id: 'cheep_cheep', name: '飞鱼', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'CheepCheep', styles: ST.ALL, tags: 'para', attrs: [A.bool('flying', '飞行型', true)] },
  { id: 'cheep_cheep_big', name: '大飞鱼', cat: 'enemy', size: [2, 1], solid: 'none', behavior: 'CheepCheepBig', styles: ST.NSMBU },
  { id: 'porcu_puffer', name: '刺河豚', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'PorcuPuffer', styles: ST.NSMBU },
  { id: 'fish_bone', name: '鱼骨', cat: 'enemy', size: [2, 1], solid: 'none', behavior: 'FishBone', styles: ST.NSMBU },
  { id: 'fish_bone_big', name: '大鱼骨', cat: 'enemy', size: [3, 2], solid: 'none', behavior: 'FishBoneBig', styles: ST.NSMBU },
  { id: 'piranha', name: '食人花', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'Piranha', styles: ST.ALL, attrs: [A.int('delay', '伸出延迟', 60, 0, 240), A.int('dur', '停留帧', 90, 20, 240)] },
  { id: 'piranha_pipe', name: '管内食人花', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'PiranhaPipe', styles: ST.ALL },
  { id: 'fire_piranha', name: '火食人花', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'FirePiranha', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b), attrs: [A.int('interval', '吐火间隔', 90, 30, 240)] },
  { id: 'piranha_sun', name: '太阳花', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'PiranhaSun', styles: ST.NSMBU },
  { id: 'piranha_creeper', name: '攀爬食人花', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'PiranhaCreeper', styles: ST.NSMBU },
  { id: 'hammer_bro', name: '锤兄弟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'HammerBro', styles: ST.ALL, tags: 'para' },
  { id: 'boomerang_bro', name: '回旋镖兄弟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'BoomerangBro', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'fire_bro', name: '火兄弟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'FireBro', styles: ST.NSMBU },
  { id: 'sledge_bro', name: '大锤兄弟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'SledgeBro', styles: ST.NSMBU },
  { id: 'buzzy_beetle', name: '盔甲虫', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'BuzzyBeetle', styles: ST.ALL, tags: 'carry,wing', desc: '免疫火花，可踩翻' },
  { id: 'spike_top', name: '刺甲虫', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'SpikeTop', styles: ST.NSMBU, tags: 'wing' },
  { id: 'snow_buzzy', name: '雪盔甲虫', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'SnowBuzzy', styles: ST.NSMBU },
  { id: 'dry_bones_e', name: '干骨头', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'DryBones', styles: ST.ALL, desc: '踩散后复活' },
  { id: 'dry_bones_big', name: '大干骨头', cat: 'enemy', size: [2, 3], solid: 'none', behavior: 'DryBonesBig', styles: ST.NSMBU },
  { id: 'bone_piranha', name: '骨食人花', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'BonePiranha', styles: ST.NSMBU },
  { id: 'bone_fish', name: '骨鱼', cat: 'enemy', size: [2, 1], solid: 'none', behavior: 'BoneFish', styles: ST.NSMBU },
  { id: 'bone_goomba', name: '骨栗仔', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'BoneGoomba', styles: ST.NSMBU },
  { id: 'thwomp', name: '压压石', cat: 'enemy', size: [2, 2], solid: 'solid', behavior: 'Thwomp', styles: ST.ALL, attrs: [A.int('trigger', '触发半径', 4, 1, 10), A.int('spd', '下落速度', 12, 4, 24)] },
  { id: 'thwomp_big', name: '大压压石', cat: 'enemy', size: [3, 3], solid: 'solid', behavior: 'Thwomp', styles: ST.NSMBU, attrs: [A.int('trigger', '触发半径', 5, 1, 12)] },
  { id: 'whomp', name: '拍拍石', cat: 'enemy', size: [2, 2], solid: 'solid', behavior: 'Whomp', styles: ST.NSMBU },
  { id: 'monty_mole', name: '鼹鼠', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'MontyMole', styles: ST.ALL, desc: '从地下钻出' },
  { id: 'anty', name: '蚂蚁', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Anty', styles: ST.NSMBU },
  { id: 'goombrat', name: '鼩鼠', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Goombrat', styles: ST.NSMBU, desc: '到悬崖边会掉头' },
  { id: 'goombud', name: '芽栗仔', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Goombud', styles: ST.NSMBU },
  { id: 'swoop', name: '蝙蝠', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Swoop', styles: ST.ALL, tags: 'wing' },
  { id: 'boo', name: '鬼怪', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Boo', styles: ST.ALL, desc: '背对时逼近，正面时停住' },
  { id: 'big_boo', name: '大鬼怪', cat: 'enemy', size: [3, 3], solid: 'none', behavior: 'BigBoo', styles: ST.NSMBU },
  { id: 'peepa', name: '小鬼火', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Peepa', styles: ST.NSMBU },
  { id: 'isotherm', name: '火球怪', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Isotherm', styles: ST.NSMBU },
  { id: 'podoboo', name: '火柱', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Podoboo', styles: ST.ALL, desc: '从岩浆跳起' },
  { id: 'lava_bubble', name: '岩浆泡', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'LavaBubble', styles: ST.NSMBU },
  { id: 'wiggler', name: '毛毛虫', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Wiggler', styles: [ST.SMW, ST.NSMBU].reduce((a, b) => a | b), attrs: [A.int('len', '体节', 3, 2, 6)] },
  { id: 'crowber', name: '乌鸦', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Crowber', styles: ST.NSMBU },
  { id: 'rocky_wrench', name: '投石怪', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'RockyWrench', styles: ST.NSMBU },
  { id: 'skewer', name: '穿刺怪', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'Skewer', styles: ST.NSMBU },
  { id: 'uproar_plant', name: '打拍花', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'UproarPlant', styles: ST.NSMBU },
  { id: 'flaptor', name: '飞鸟', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Flaptor', styles: ST.NSMBU },
  { id: 'hop_koopa', name: '跳跳龟', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'HopKoopa', styles: ST.NSMBU },
  { id: 'para_koopa', name: '飞乌龟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'ParaKoopa', styles: ST.ALL },
  { id: 'mechakoopa', name: '机械龟', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Mechakoopa', styles: ST.NSMBU },
  { id: 'bully', name: '撞撞球', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Bully', styles: ST.NSMBU },
  { id: 'big_bully', name: '大撞撞球', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'BigBully', styles: ST.NSMBU },
  { id: 'bumpty', name: '滚石', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Bumpty', styles: ST.NSMBU },
  { id: 'chargin_chuck', name: '冲撞怪', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'CharginChuck', styles: ST.NSMBU },
  { id: 'cow', name: '奶牛', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Cow', styles: ST.NSMBU },
  { id: 'spike_e', name: '刺球', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'SpikeBall', styles: ST.ALL },
  { id: 'spike_ball', name: '大刺球', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'SpikeBall', styles: ST.NSMBU },

  /* ---------- 容器/其他 container & misc ---------- */
  { id: 'cactus', name: '仙人掌', cat: 'misc', size: [1, 2], solid: 'death', behavior: 'Ground', styles: ST.ALL, tags: 'paintable' },
  { id: 'sign', name: '告示牌', cat: 'misc', size: [1, 2], solid: 'none', behavior: 'Sign', styles: ST.ALL, attrs: [A.int('msg', '文本编号', 0, 0, 20)], desc: '放置提示文字' },
  { id: 'checkpoint', name: '中圈旗', cat: 'misc', size: [1, 3], solid: 'none', behavior: 'Checkpoint', styles: ST.ALL, desc: '死亡后从此复活' },
  { id: 'goal', name: '终点旗杆', cat: 'misc', size: [2, 5], solid: 'none', behavior: 'Goal', styles: ST.ALL, desc: '触碰即通关（打卡下班）' },
  { id: 'goal_tape', name: '终点带', cat: 'misc', size: [2, 4], solid: 'none', behavior: 'GoalTape', styles: ST.NSMBU },
  { id: 'start', name: '起始台', cat: 'misc', size: [7, 2], solid: 'solid', behavior: 'Start', styles: ST.ALL, desc: '固定 7 格宽，上方 7×3 为禁放区' },
  { id: 'castle', name: '城堡(终点)', cat: 'misc', size: [4, 4], solid: 'solid', behavior: 'GoalCastle', styles: ST.ALL },
  { id: 'axe', name: '斧头(打库巴)', cat: 'misc', size: [1, 1], solid: 'none', behavior: 'Axe', styles: ST.ALL },
  { id: 'vine_secret', name: '隐藏藤(通往金币船)', cat: 'misc', size: [1, 1], solid: 'vine', behavior: 'Vine', styles: ST.ALL },
  { id: 'seesaw_big', name: '大跷跷板', cat: 'gimmick', size: [6, 1], solid: 'semisolid', behavior: 'Seesaw', styles: ST.NSMBU },
  { id: 'track_end', name: '轨道终点', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'TrackEnd', styles: ST.NSMBU },
  { id: 'warp_area', name: '区域传送点', cat: 'gimmick', size: [2, 3], solid: 'none', behavior: 'WarpArea', styles: ST.ALL, desc: '主区域 ⇄ 副区域' },
  { id: 'sun', name: '太阳(背景)', cat: 'misc', size: [2, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'cloud_decor', name: '云(背景)', cat: 'misc', size: [3, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'bush', name: '灌木', cat: 'misc', size: [2, 1], solid: 'none', behavior: 'Decor', styles: ST.ALL, tags: 'paintable' },
  { id: 'tree', name: '树', cat: 'misc', size: [3, 3], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'hill', name: '丘陵', cat: 'misc', size: [4, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'fence_decor', name: '栅栏(装饰)', cat: 'misc', size: [2, 1], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'door_decor', name: '背景门', cat: 'misc', size: [2, 3], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'window', name: '背景窗', cat: 'misc', size: [2, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'chain_decor', name: '锁链(装饰)', cat: 'misc', size: [1, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'crystal', name: '水晶', cat: 'misc', size: [1, 2], solid: 'none', behavior: 'Decor', styles: ST.NSMBU },
  { id: 'note', name: '音符(装饰)', cat: 'misc', size: [1, 1], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'skull_decor', name: '骷髅(装饰)', cat: 'misc', size: [1, 1], solid: 'none', behavior: 'Decor', styles: ST.ALL },

  /* ---------- Boss boss ---------- */
  { id: 'koopa_boss', name: '库巴', cat: 'boss', size: [4, 4], solid: 'none', behavior: 'Bowser', styles: ST.ALL, attrs: [A.bool('isFinal', '最终库巴', false)], desc: '喷火+冲撞，用斧头或踩开关取胜' },
  { id: 'koopa_boss_mech', name: '机械库巴', cat: 'boss', size: [4, 4], solid: 'none', behavior: 'MechakoopaBoss', styles: ST.NSMBU },
  { id: 'koopa_boss_brick', name: '砖块库巴', cat: 'boss', size: [4, 4], solid: 'none', behavior: 'BrickBowser', styles: ST.NSMBU },
  { id: 'roy', name: '罗伊', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'wendy', name: '温蒂', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'larry', name: '拉里', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'morton', name: '莫顿', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'lemmy', name: '莱米', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'ludwig', name: '路德维格', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'iggy', name: '伊吉', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'bowser_jr', name: '库巴Jr', cat: 'boss', size: [3, 3], solid: 'none', behavior: 'BowserJr', styles: ST.NSMBU },
  { id: 'boom_boom', name: '砰砰', cat: 'boss', size: [3, 3], solid: 'none', behavior: 'BoomBoom', styles: [ST.SMB3, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'pom_pom', name: '蓬蓬', cat: 'boss', size: [3, 3], solid: 'none', behavior: 'PomPom', styles: ST.NSMBU },
];

/* ============ 索引与查询 ============ */
const BY_ID = Object.create(null);
PARTS.forEach((p, i) => { p.idx = i; BY_ID[p.id] = p; });

/* 属性键字典（序列化省字节） */
const PROP_KEYS = [];
const PROP_ID = Object.create(null);
function propKeyId(k) { if (!(k in PROP_ID)) { PROP_ID[k] = PROP_KEYS.length; PROP_KEYS.push(k); } return PROP_ID[k]; }
function propKeyName(i) { return PROP_KEYS[i] || `p${i}`; }
/* 预置常用键，保证两张表顺序稳定 */
['content', 'count', 'height', 'dest', 'len', 'power', 'grp', 'dur', 'range', 'spd', 'sync', 'amp', 'delay',
  'loop', 'note', 'kind', 'lock', 'need', 'interval', 'on', 'off', 'cwd', 'cw', 'auto', 'trigger', 'r',
  'spin', 'size', 'color', 'text', 'grow', 'red', 'startRed', 'speed', 'flying', 'isFinal'].forEach(propKeyId);

function getPart(id) { return BY_ID[id] || null; }
function getPartByIdx(i) { return PARTS[i] || null; }
function partsByCat(cat) { return PARTS.filter((p) => p.cat === cat); }
function partsForStyle(styleBit) { return PARTS.filter((p) => (p.styles & styleBit) !== 0); }
/** 解析 args（朝向等默认值） */
function defaultArgs(p) { return Object.assign({ dir: 2, f: 0 }, p.args || {}); }
/** 标签判定 */
function hasTag(p, t) { return p && p.tags && p.tags.split(',').includes(t); }
function isSolidType(p) { return p && ['solid', 'semisolid', 'slope', 'ice', 'oneway'].includes(p.solid); }

module.exports = {
  ST, STYLE_NAMES, STYLE_KEYS, STYLE_BITS, THEMES, CATS, PARTS, BY_ID,
  propKeyId, propKeyName, getPart, getPartByIdx, partsByCat, partsForStyle, defaultArgs, hasTag, isSolidType, A,
};
};
__M["parts/defs"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 零件全库定义（200+）
 * ---------------------------------------------------------
 * 字段说明：
 *  id      稳定 id（序列化用 typeIdx 索引，故顺序不可乱改）
 *  name    显示名（鸭力欧皮肤化命名）
 *  cat     分类：terrain地面 / gimmick机关 / item道具 / enemy敌人
 *          / powerup强化 / container容器 / misc其他 / boss头目
 *  size    默认格尺寸 [w,h]
 *  solid   碰撞：solid实心 / semisolid半固态 / slope斜坡 / none无
 *          / oneway单向 / death致死 / ice冰 / ladder梯 / vine藤
 * Behavior 由 entity 工厂按 behavior 名分派
 *  attrs   可编辑属性（dir尺寸朝向之外的扩展参数）
 *  styles  支持的风格掩码（SMB1/SMB3/SMW/NSMBU 位）
 *  limit   该零件的独立上限（对齐原版的地面 4000 等）
 *  tags    能力标记：resizable可拉伸 / wing可挂翅膀 / para可挂降落伞
 *          / stackable可叠放 / carries可乘载 / paintable可涂色
 *          / stickable可贴附 / carry可举起 / throne可骑乘
 * ======================================================= */
'use strict';

/* 风格位 */
const ST = { SMB1: 1, SMB3: 2, SMW: 4, NSMBU: 8, ALL: 15 };
const STYLE_NAMES = ['超弟1', '超弟3', '超世界', '新超U'];
const STYLE_KEYS = ['smb1', 'smb3', 'smw', 'nsmbu'];
const STYLE_BITS = [1, 2, 4, 8];

/* 主题 */
const THEMES = [
  { id: 'grass', name: '草地', sky: ['#6FC3F0', '#BFE9FF'] },
  { id: 'under', name: '地下', sky: ['#1B1030', '#2B1C48'] },
  { id: 'castle', name: '城堡', sky: ['#2A0E14', '#4A1620'] },
  { id: 'desert', name: '沙漠', sky: ['#F5D77E', '#FFF3C4'] },
  { id: 'snow', name: '雪原', sky: ['#A8D8E8', '#E4F4FA'] },
  { id: 'sky', name: '天空', sky: ['#5AB4E8', '#CDEEFF'] },
  { id: 'forest', name: '森林', sky: ['#2E7D4F', '#A8E063'] },
  { id: 'ghost', name: '鬼屋', sky: ['#12001C', '#2A0040'] },
  { id: 'airship', name: '飞艇', sky: ['#3A4A5A', '#7A8CA0'] },
  { id: 'pond', name: '池塘', sky: ['#4FB3D9', '#C8F0FF'] },
];

/* 分类元信息（编辑器零件带页签顺序） */
const CATS = [
  { id: 'terrain', name: '地形', icon: '🧱' },
  { id: 'gimmick', name: '机关', icon: '⚙' },
  { id: 'item', name: '道具', icon: '❓' },
  { id: 'enemy', name: '敌人', icon: '👾' },
  { id: 'powerup', name: '强化', icon: '🍄' },
  { id: 'container', name: '容器', icon: '📦' },
  { id: 'misc', name: '其他', icon: '✦' },
  { id: 'boss', name: '头目', icon: '💀' },
];

/* 属性类型：int / bool / enum / color */
const A = {
  int: (k, name, def, min, max, step) => ({ k, name, t: 'int', def, min, max, step: step || 1 }),
  bool: (k, name, def) => ({ k, name, t: 'bool', def }),
  enum: (k, name, def, opts) => ({ k, name, t: 'enum', def, opts }),
};

/* ============ 零件表 ============ */
const PARTS = [
  /* ---------- 地形 terrain ---------- */
  { id: 'ground', name: '地面砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: ST.ALL, tags: 'resizable,paintable', limit: 4000, desc: '最基础的实心块，可涂成任意方块主题' },
  { id: 'ground_slope_l', name: '斜坡(左低)', cat: 'terrain', size: [2, 1], solid: 'slope', behavior: 'Slope', styles: ST.ALL, tags: 'paintable', args: { dir: 6 }, desc: '可滑行、可加速的斜坡' },
  { id: 'ground_slope_r', name: '斜坡(右低)', cat: 'terrain', size: [2, 1], solid: 'slope', behavior: 'Slope', styles: ST.ALL, tags: 'paintable', args: { dir: 2 }, desc: '可滑行、可加速的斜坡' },
  { id: 'ground_slope_up', name: '斜坡顶', cat: 'terrain', size: [1, 1], solid: 'slope', behavior: 'SlopeTop', styles: ST.ALL, tags: 'paintable', desc: '斜坡尖顶，可站可滑过' },
  { id: 'ground_half_l', name: '半斜坡(左)', cat: 'terrain', size: [1, 1], solid: 'slope', behavior: 'SlopeHalf', styles: ST.ALL, tags: 'paintable', args: { dir: 6 } },
  { id: 'ground_half_r', name: '半斜坡(右)', cat: 'terrain', size: [1, 1], solid: 'slope', behavior: 'SlopeHalf', styles: ST.ALL, tags: 'paintable', args: { dir: 2 } },
  { id: 'semisolid', name: '半固态平台', cat: 'terrain', size: [3, 1], solid: 'semisolid', behavior: 'SemiSolid', styles: ST.ALL, tags: 'resizable,paintable', desc: '可从下穿透、可下蹲穿下的平台' },
  { id: 'semisolid_note', name: '音符平台', cat: 'terrain', size: [3, 1], solid: 'semisolid', behavior: 'NoteBlock', styles: ST.SMW + ST.NSMBU, tags: 'resizable', desc: '踩踏会发声并上下弹跳的平台' },
  { id: 'ice', name: '冰面', cat: 'terrain', size: [1, 1], solid: 'ice', behavior: 'Ice', styles: ST.ALL, tags: 'resizable,paintable', desc: '极滑，几乎无摩擦' },
  { id: 'ice_slope_l', name: '冰斜坡(左)', cat: 'terrain', size: [2, 1], solid: 'ice', behavior: 'IceSlope', styles: ST.ALL, args: { dir: 6 } },
  { id: 'ice_slope_r', name: '冰斜坡(右)', cat: 'terrain', size: [2, 1], solid: 'ice', behavior: 'IceSlope', styles: ST.ALL, args: { dir: 2 } },
  { id: 'ladder', name: '梯子', cat: 'terrain', size: [1, 2], solid: 'ladder', behavior: 'Ladder', styles: ST.ALL, tags: 'resizable', desc: '可上下攀爬' },
  { id: 'vine', name: '藤蔓', cat: 'terrain', size: [1, 1], solid: 'vine', behavior: 'Vine', styles: ST.ALL, tags: 'resizable', desc: '可攀爬，顶部可翻越' },
  { id: 'vine_star', name: '星辰藤', cat: 'terrain', size: [1, 1], solid: 'vine', behavior: 'Vine', styles: ST.SMW + ST.NSMBU, tags: 'resizable' },
  { id: 'pole', name: '杆子', cat: 'terrain', size: [1, 2], solid: 'pole', behavior: 'Pole', styles: ST.ALL, tags: 'resizable' },
  { id: 'fence', name: '栅栏', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: ST.ALL, tags: 'resizable,paintable' },
  { id: 'pipe_v', name: '水管(竖)', cat: 'terrain', size: [2, 2], solid: 'solid', behavior: 'Pipe', styles: ST.ALL, tags: 'resizable', attrs: [A.int('height', '管身格数', 2, 1, 9), A.int('dest', '传送目标', -1, -1, 32)], desc: '可进入传送，长度可调' },
  { id: 'pipe_h', name: '水管(横)', cat: 'terrain', size: [2, 2], solid: 'solid', behavior: 'PipeH', styles: ST.ALL, tags: 'resizable', attrs: [A.int('len', '管长格数', 2, 2, 9), A.int('dest', '传送目标', -1, -1, 32)] },
  { id: 'pipe_cannon', name: '炮管', cat: 'terrain', size: [2, 2], solid: 'solid', behavior: 'PipeCannon', styles: [ST.SMW, ST.NSMBU].reduce((a, b) => a | b), tags: 'resizable', attrs: [A.int('power', '喷出力度', 14, 4, 30)], desc: '按跳跃键被气流射出' },
  { id: 'ground_skull', name: '骷髅砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b), tags: 'paintable' },
  { id: 'ground_mushroom', name: '蘑菇砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: [ST.SMW, ST.NSMBU].reduce((a, b) => a | b), tags: 'paintable' },
  { id: 'cloud', name: '云块', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: ST.ALL, tags: 'resizable,paintable' },
  { id: 'cloud_semisol', name: '云平台', cat: 'terrain', size: [3, 1], solid: 'semisolid', behavior: 'SemiSolid', styles: ST.ALL, tags: 'resizable,paintable' },
  { id: 'platform_note', name: '升降音符台', cat: 'terrain', size: [3, 1], solid: 'semisolid', behavior: 'NoteLift', styles: ST.ALL, tags: 'resizable', attrs: [A.int('amp', '升降幅度', 3, 1, 8), A.int('spd', '速度', 20, 5, 60)] },
  { id: 'block_q', name: '问号砖', cat: 'container', size: [1, 1], solid: 'solid', behavior: 'QBlock', styles: ST.ALL, tags: 'stackable', attrs: [A.enum('content', '内容', 0, [{ v: 0, n: '金币' }, { v: 1, n: '蘑菇' }, { v: 2, n: '火花' }, { v: 3, n: '星星' }, { v: 4, n: '1UP' }, { v: 5, n: '自定义' }]), A.int('count', '次数', 1, 1, 9)], desc: '顶出内容；可塞入自定义零件' },
  { id: 'block_brick', name: '硬砖', cat: 'container', size: [1, 1], solid: 'solid', behavior: 'Brick', styles: ST.ALL, tags: 'stackable', attrs: [A.enum('content', '内含', 0, [{ v: 0, n: '无' }, { v: 1, n: '金币' }, { v: 2, n: '蘑菇' }, { v: 3, n: '火花' }, { v: 4, n: '星星' }, { v: 5, n: '自定义' }])], desc: '可顶碎；含内容时顶出' },
  { id: 'block_hidden', name: '隐形砖', cat: 'container', size: [1, 1], solid: 'solid', behavior: 'HiddenBlock', styles: ST.ALL, tags: 'stackable', desc: '平时不可见，撞击后显形' },
  { id: 'block_wood', name: '木板', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'Ground', styles: ST.ALL, tags: 'resizable,paintable' },
  { id: 'block_noteblock', name: '发音乐砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'MusicBlock', styles: ST.ALL, attrs: [A.int('note', '音高', 0, 0, 23)] },
  { id: 'block_swing', name: '摇摆砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'SwingBlock', styles: ST.NSMBU, attrs: [A.int('amp', '摆幅', 30, 5, 90)] },
  { id: 'block_dry', name: '碎裂砖', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'DryBlock', styles: ST.NSMBU, desc: '踩上后数秒崩塌' },

  /* ---------- 机关 gimmick ---------- */
  { id: 'lift_v', name: '升降台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftV', styles: ST.ALL, tags: 'resizable,stickable', attrs: [A.int('range', '行程格数', 4, 1, 15), A.int('spd', '速度', 20, 5, 60), A.bool('sync', '同步组', false)] },
  { id: 'lift_h', name: '平移台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftH', styles: ST.ALL, tags: 'resizable,stickable', attrs: [A.int('range', '行程格数', 4, 1, 15), A.int('spd', '速度', 20, 5, 60)] },
  { id: 'lift_c', name: '圆周台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftCircle', styles: ST.ALL, tags: 'stickable', attrs: [A.int('r', '半径', 3, 1, 10), A.int('spd', '角速度', 20, 5, 60)] },
  { id: 'lift_track', name: '轨道台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftTrack', styles: ST.ALL, tags: 'stickable', desc: '沿自定义路径运动，双击编辑路径' },
  { id: 'lift_drop', name: '掉落台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftDrop', styles: ST.ALL, tags: 'resizable', attrs: [A.int('delay', '站立后延迟(帧)', 30, 0, 180)] },
  { id: 'lift_oneway', name: '单向台', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LiftOneWay', styles: ST.ALL, tags: 'resizable,stickable', attrs: [A.int('range', '行程', 4, 1, 15), A.int('spd', '速度', 20, 5, 60)] },
  { id: 'scale_lift', name: '平衡升降机', cat: 'gimmick', size: [4, 1], solid: 'semisolid', behavior: 'ScaleLift', styles: ST.ALL },
  { id: 'spring', name: '弹簧', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Spring', styles: ST.ALL, attrs: [A.int('power', '弹力', 15, 5, 26)] },
  { id: 'spring_big', name: '大弹簧', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'Spring', styles: ST.ALL, attrs: [A.int('power', '弹力', 22, 5, 30)] },
  { id: 'dash_block', name: '弹射砖', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'DashBlock', styles: ST.NSMBU, attrs: [A.int('power', '弹射力', 18, 6, 30)], desc: '朝黄箭头方向高速弹射' },
  { id: 'trampoline', name: '跳床', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'Trampoline', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'conveyor', name: '传送带', cat: 'gimmick', size: [3, 1], solid: 'solid', behavior: 'Conveyor', styles: ST.ALL, tags: 'resizable', attrs: [A.int('spd', '速度', 12, 3, 30)] },
  { id: 'conveyor_ice', name: '冰传送带', cat: 'gimmick', size: [3, 1], solid: 'ice', behavior: 'Conveyor', styles: ST.NSMBU, tags: 'resizable', attrs: [A.int('spd', '速度', 12, 3, 30)] },
  { id: 'mover_ground', name: '移动地面', cat: 'gimmick', size: [3, 1], solid: 'solid', behavior: 'MoverGround', styles: ST.ALL, tags: 'resizable,stickable', attrs: [A.int('range', '行程', 4, 1, 15), A.int('spd', '速度', 20, 5, 60)] },
  { id: 'cloud_mover', name: '移动云', cat: 'gimmick', size: [3, 1], solid: 'solid', behavior: 'CloudMover', styles: ST.ALL, tags: 'resizable', attrs: [A.int('range', '行程', 5, 1, 20), A.int('spd', '速度', 12, 3, 40)] },
  { id: 'bridge', name: '断裂吊桥', cat: 'gimmick', size: [3, 1], solid: 'semisolid', behavior: 'Bridge', styles: ST.ALL, tags: 'resizable' },
  { id: 'seesaw', name: '跷跷板', cat: 'gimmick', size: [4, 1], solid: 'semisolid', behavior: 'Seesaw', styles: ST.ALL },
  { id: 'gear', name: '齿轮', cat: 'gimmick', size: [3, 3], solid: 'solid', behavior: 'Gear', styles: [ST.SMW, ST.NSMBU].reduce((a, b) => a | b), attrs: [A.int('spd', '转速', 20, 5, 60), A.bool('cw', '顺时针', true)] },
  { id: 'fan', name: '风扇', cat: 'gimmick', size: [2, 2], solid: 'none', behavior: 'Fan', styles: ST.ALL, attrs: [A.int('power', '风力', 12, 3, 30)] },
  { id: 'fan_air', name: '气流口', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'Fan', styles: ST.NSMBU, attrs: [A.int('power', '风力', 14, 3, 30)] },
  { id: 'water_stream', name: '水流', cat: 'gimmick', size: [2, 3], solid: 'none', behavior: 'WaterStream', styles: ST.NSMBU, attrs: [A.int('power', '流速', 10, 3, 26)] },
  { id: 'door', name: '门', cat: 'gimmick', size: [2, 3], solid: 'solid', behavior: 'Door', styles: ST.ALL, attrs: [A.int('dest', '传送门编号', 0, 0, 16)], desc: '成对编号互传' },
  { id: 'door_key', name: '钥匙门', cat: 'gimmick', size: [2, 3], solid: 'solid', behavior: 'KeyDoor', styles: ST.ALL, attrs: [A.int('lock', '锁编号', 0, 0, 8)] },
  { id: 'key', name: '钥匙', cat: 'item', size: [1, 1], solid: 'none', behavior: 'Key', styles: ST.ALL, attrs: [A.int('lock', '锁编号', 0, 0, 8)] },
  { id: 'pdoor', name: 'P门', cat: 'gimmick', size: [2, 3], solid: 'solid', behavior: 'PDoor', styles: ST.ALL },
  { id: 'p_switch', name: 'P开关', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'PSwitch', styles: ST.ALL, attrs: [A.int('dur', '持续(帧)', 360, 60, 900), A.int('grp', '联动组', 0, 0, 8)] },
  { id: 'pokey_block', name: '刺刺方块', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'SolidDeath', styles: ST.NSMBU, desc: '触碰即死' },
  { id: 'spike', name: '地刺', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Spike', styles: ST.ALL },
  { id: 'spike_up', name: '刺(朝上)', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Spike', styles: ST.ALL, args: { dir: 0 } },
  { id: 'spike_down', name: '刺(朝下)', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Spike', styles: ST.ALL, args: { dir: 4 } },
  { id: 'spike_big', name: '大尖刺', cat: 'gimmick', size: [2, 2], solid: 'death', behavior: 'Spike', styles: ST.ALL },
  { id: 'burner', name: '喷火器', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Burner', styles: ST.ALL, attrs: [A.int('on', '点火(帧)', 60, 10, 240), A.int('off', '熄火(帧)', 60, 10, 240), A.int('delay', '初始延迟', 0, 0, 240)] },
  { id: 'burner_rot', name: '旋转喷火器', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'BurnerRot', styles: ST.NSMBU, attrs: [A.int('spd', '转速', 20, 5, 60), A.int('on', '点火帧', 60, 10, 240), A.int('off', '熄火帧', 60, 10, 240)] },
  { id: 'firebar', name: '旋转火棒', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'FireBar', styles: ST.ALL, attrs: [A.int('len', '火球数', 4, 1, 8), A.int('spd', '转速', 20, 5, 60), A.bool('cw', '顺时针', true)] },
  { id: 'flamethrower', name: '固定喷火柱', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'FlameColumn', styles: ST.ALL },
  { id: 'lava', name: '岩浆', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Lava', styles: ST.ALL, tags: 'resizable' },
  { id: 'poison', name: '毒沼', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'Poison', styles: ST.ALL, tags: 'resizable' },
  { id: 'water', name: '水域', cat: 'gimmick', size: [1, 1], solid: 'water', behavior: 'Water', styles: ST.ALL, tags: 'resizable' },
  { id: 'quicksand', name: '流沙', cat: 'gimmick', size: [1, 1], solid: 'quicksand', behavior: 'Quicksand', styles: ST.NSMBU, tags: 'resizable' },
  { id: 'cannon', name: '大炮', cat: 'gimmick', size: [2, 2], solid: 'solid', behavior: 'Cannon', styles: ST.ALL, attrs: [A.int('auto', '自动发射间隔(0=手动)', 0, 0, 300), A.int('power', '力度', 18, 8, 30)] },
  { id: 'bullet_bill', name: '炮弹发射器', cat: 'gimmick', size: [1, 2], solid: 'solid', behavior: 'BillLauncher', styles: ST.ALL, attrs: [A.int('interval', '间隔(帧)', 90, 30, 300), A.int('spd', '弹速', 8, 3, 16)] },
  { id: 'bullet_bill_gen', name: '炮弹生成器', cat: 'gimmick', size: [2, 2], solid: 'none', behavior: 'BillGen', styles: ST.ALL },
  { id: 'dry_bones', name: '干骨头发射器', cat: 'gimmick', size: [1, 2], solid: 'solid', behavior: 'DryBonesLauncher', styles: ST.NSMBU },
  { id: 'chain_chomp', name: '铁球链', cat: 'gimmick', size: [1, 1], solid: 'death', behavior: 'ChainChomp', styles: ST.ALL, attrs: [A.int('len', '链长', 4, 2, 10)] },
  { id: 'chain_chomp_big', name: '大铁球链', cat: 'gimmick', size: [2, 2], solid: 'death', behavior: 'ChainChomp', styles: ST.NSMBU, attrs: [A.int('len', '链长', 6, 2, 14)] },
  { id: 'swinging_vine', name: '摇摆藤', cat: 'gimmick', size: [1, 1], solid: 'vine', behavior: 'SwingVine', styles: ST.NSMBU, attrs: [A.int('len', '藤长', 5, 2, 12)] },
  { id: 'rope', name: '绳索', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Rope', styles: ST.NSMBU, attrs: [A.int('len', '长度', 4, 1, 10)] },
  { id: 'climb_fence', name: '攀爬网', cat: 'terrain', size: [2, 2], solid: 'ladder', behavior: 'Ladder', styles: ST.NSMBU, tags: 'resizable' },
  { id: 'track', name: '轨道', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Track', styles: ST.NSMBU, desc: '供矿车/轨道台行驶' },
  { id: 'minecart', name: '矿车', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'Minecart', styles: ST.NSMBU, tags: 'carries' },
  { id: 'snake_block', name: '蛇块', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'SnakeBlock', styles: ST.ALL, desc: '沿路径循环移动的方块阵' },
  { id: 'crate', name: '木箱', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'Crate', styles: ST.ALL, tags: 'carry,stackable', desc: '可举起、可堆叠、可踩踏' },
  { id: 'barrel', name: '桶', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'Crate', styles: ST.ALL, tags: 'carry' },
  { id: 'box_question', name: '问号箱', cat: 'container', size: [1, 1], solid: 'solid', behavior: 'QCrate', styles: ST.NSMBU, tags: 'carry' },
  { id: 'skull_box', name: '骷髅箱', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'SkullBox', styles: ST.NSMBU, tags: 'carry', desc: '举着会灼伤，需快速投出' },
  { id: 'dash_ring', name: '加速环', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'DashRing', styles: ST.NSMBU, attrs: [A.int('power', '力度', 18, 8, 30)] },
  { id: 'warp_box', name: '传送箱', cat: 'gimmick', size: [1, 2], solid: 'none', behavior: 'WarpBox', styles: ST.NSMBU, attrs: [A.int('dest', '目标编号', 0, 0, 8)] },
  { id: 'clear_pipe', name: '透明管', cat: 'gimmick', size: [2, 2], solid: 'none', behavior: 'ClearPipe', styles: ST.NSMBU, tags: 'carry', desc: '可搬运的透明管道，能吞入敌人与道具' },
  { id: 'ice_block', name: '冰块', cat: 'gimmick', size: [1, 1], solid: 'ice', behavior: 'IceCube', styles: ST.NSMBU, tags: 'carry', desc: '包住敌人，投出可砸击' },
  { id: 'on_off_switch', name: '红蓝开关', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'OnOffSwitch', styles: ST.NSMBU, attrs: [A.bool('startRed', '初始红色', true)] },
  { id: 'block_on', name: '红色方块', cat: 'terrain', size: [1, 1], solid: 'solid', behavior: 'OnOffBlock', styles: ST.NSMBU, attrs: [A.bool('red', '红色态实心', true)] },
  { id: 'twister', name: '龙卷风', cat: 'gimmick', size: [2, 2], solid: 'none', behavior: 'Twister', styles: ST.NSMBU, attrs: [A.int('lift', '上托力', 14, 5, 26)] },
  { id: 'geyser', name: '间歇泉', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'Geyser', styles: ST.NSMBU, attrs: [A.int('on', '喷发帧', 60, 20, 200), A.int('off', '间歇帧', 60, 20, 200)] },
  { id: 'bubble', name: '气泡(水生)', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Bubble', styles: ST.NSMBU },
  { id: 'water_rising', name: '水位控制器', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'WaterCtrl', styles: ST.ALL, desc: '设置区域水面高度与升降' },
  { id: 'lakitu_cloud', name: '耀西云', cat: 'gimmick', size: [2, 1], solid: 'semisolid', behavior: 'LakituCloud', styles: ST.NSMBU, tags: 'carries,stickable' },
  { id: 'cloud_throw', name: '投掷云块', cat: 'gimmick', size: [2, 1], solid: 'none', behavior: 'ThrowCloud', styles: ST.NSMBU },
  { id: 'snowball', name: '雪球', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'Snowball', styles: ST.NSMBU, attrs: [A.int('grow', '可滚大', 1, 0, 1)] },
  { id: 'snow_pledge', name: '雪块', cat: 'gimmick', size: [1, 1], solid: 'solid', behavior: 'SnowBlock', styles: ST.NSMBU, tags: 'carry' },
  { id: 'note_door', name: '音符门', cat: 'gimmick', size: [2, 3], solid: 'solid', behavior: 'NoteDoor', styles: ST.SMW, attrs: [A.int('need', '所需金币', 10, 1, 99)] },
  { id: 'key_chain', name: '铰链锁', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'LinkLock', styles: ST.NSMBU, desc: '法杖连接：与机关联动' },

  /* ---------- 道具/强化 item & powerup ---------- */
  { id: 'coin', name: '金币', cat: 'item', size: [1, 1], solid: 'none', behavior: 'Coin', styles: ST.ALL },
  { id: 'coin_blue', name: '蓝币', cat: 'item', size: [1, 1], solid: 'none', behavior: 'CoinBlue', styles: ST.ALL },
  { id: 'coin_red', name: '红币', cat: 'item', size: [1, 1], solid: 'none', behavior: 'CoinRed', styles: ST.NSMBU },
  { id: 'coin_ring', name: '金币环', cat: 'item', size: [3, 3], solid: 'none', behavior: 'CoinRing', styles: ST.NSMBU, attrs: [A.int('n', '金币数', 5, 3, 8)] },
  { id: 'coin_run', name: '连币串', cat: 'item', size: [1, 1], solid: 'none', behavior: 'CoinRun', styles: ST.ALL, attrs: [A.int('n', '枚数', 5, 2, 12), A.bool('arc_', '弧形', false)] },
  { id: 'mushroom', name: '超级蘑菇', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.ALL, attrs: [A.enum('kind', '类型', 0, [{ v: 0, n: '蘑菇(变大)' }, { v: 1, n: '火花' }, { v: 2, n: '叶子' }, { v: 3, n: '羽毛' }, { v: 4, n: '螺旋桨' }, { v: 5, n: '橡果' }, { v: 6, n: '超级星星' }, { v: 7, n: '无敌星' }, { v: 8, n: '金币蘑菇' }, { v: 9, n: '毒蘑菇' }, { v: 10, n: '铃铛' }, { v: 11, n: '粉笔' }, { v: 12, n: '金砖' }, { v: 13, n: '钻石' }, { v: 14, n: '迷你蘑菇' }, { v: 15, n: '重置蘑菇' }])] },
  { id: 'powerup_box', name: '道具箱', cat: 'container', size: [1, 1], solid: 'none', behavior: 'PowerupBox', styles: ST.ALL },
  { id: 'star', name: '无敌星', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.ALL, args: { kind: 7 } },
  { id: 'flower', name: '火花', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.ALL, args: { kind: 1 } },
  { id: 'leaf', name: '超叶', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b), args: { kind: 2 } },
  { id: 'propeller', name: '螺旋桨', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 4 } },
  { id: 'acorn', name: '橡果', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 5 } },
  { id: 'bell', name: '猫铃', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 10 } },
  { id: 'mini_mush', name: '迷你蘑菇', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 14 } },
  { id: 'chalk', name: '粉笔', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 11 } },
  { id: '1up', name: '1UP蘑菇', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'OneUp', styles: ST.ALL },
  { id: 'ruby', name: '钻石', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 13 } },
  { id: 'yoshi_egg', name: '耀西蛋', cat: 'item', size: [1, 1], solid: 'none', behavior: 'YoshiEgg', styles: ST.SMW + ST.NSMBU },
  { id: 'yoshi', name: '耀西', cat: 'item', size: [2, 2], solid: 'none', behavior: 'Yoshi', styles: ST.SMW + ST.NSMBU, tags: 'throne,carries', desc: '可骑乘、吞敌、吐蛋' },
  { id: 'p_snake', name: 'P蛇', cat: 'item', size: [1, 1], solid: 'none', behavior: 'PSnake', styles: ST.NSMBU },
  { id: 'shoe', name: '库巴鞋', cat: 'item', size: [2, 2], solid: 'none', behavior: 'Shoe', styles: ST.SMB3 + ST.NSMBU, tags: 'throne', desc: '踩踏免疫、可碾压敌人' },
  { id: 'cloud_power', name: '飞行云', cat: 'item', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.SMB3, args: { kind: 3 } },
  { id: 'hammer_suit', name: '锤子装', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 16 } },
  { id: 'super_ball', name: '超级球', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 17 } },
  { id: 'ice_flower', name: '冰之花', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 18 } },
  { id: 'gold_flower', name: '金之花', cat: 'powerup', size: [1, 1], solid: 'none', behavior: 'Powerup', styles: ST.NSMBU, args: { kind: 19 } },
  { id: 'heart', name: '爱心(回血)', cat: 'item', size: [1, 1], solid: 'none', behavior: 'Heart', styles: ST.NSMBU },

  /* ---------- 敌人 enemy ---------- */
  { id: 'goomba', name: '栗子仔', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Goomba', styles: ST.ALL, tags: 'para,wing,stackable', desc: '最基础的走跳敌人' },
  { id: 'goomba_big', name: '大栗子仔', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'GoombaBig', styles: ST.NSMBU },
  { id: 'koopa', name: '乌龟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'Koopa', styles: ST.ALL, tags: 'para,wing,carry,stackable', desc: '踩后缩进壳，可踢' },
  { id: 'koopa_red', name: '红乌龟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'KoopaRed', styles: ST.ALL, tags: 'wing,carry', desc: '会爬坡、会掉头' },
  { id: 'koopa_spiny', name: '刺龟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'KoopaSpiny', styles: ST.ALL, tags: 'wing', desc: '全身是刺，不可踩' },
  { id: 'shell_left', name: '龟壳(左)', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Shell', styles: ST.ALL, tags: 'carry' },
  { id: 'shell_right', name: '龟壳(右)', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Shell', styles: ST.ALL, tags: 'carry', args: { dir: 2 } },
  { id: 'bobomb', name: '炸弹兵', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Bobomb', styles: ST.ALL, tags: 'para,wing,carry', desc: '点燃后倒计时爆炸' },
  { id: 'bullet_bill_e', name: '炮弹', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'BulletBill', styles: ST.ALL, tags: 'para', desc: '直线飞行' },
  { id: 'banzai_bill', name: '追踪炮弹', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'BanzaiBill', styles: ST.NSMBU },
  { id: 'lakitu', name: '刺刺龟(投刺)', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Lakitu', styles: ST.ALL, tags: 'wing', attrs: [A.int('interval', '投掷间隔', 90, 30, 240)] },
  { id: 'spiny_egg', name: '刺蛋', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'SpinyEgg', styles: ST.ALL },
  { id: 'blooper', name: '乌贼', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Blooper', styles: ST.ALL, desc: '上下浮动追踪' },
  { id: 'cheep_cheep', name: '飞鱼', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'CheepCheep', styles: ST.ALL, tags: 'para', attrs: [A.bool('flying', '飞行型', true)] },
  { id: 'cheep_cheep_big', name: '大飞鱼', cat: 'enemy', size: [2, 1], solid: 'none', behavior: 'CheepCheepBig', styles: ST.NSMBU },
  { id: 'porcu_puffer', name: '刺河豚', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'PorcuPuffer', styles: ST.NSMBU },
  { id: 'fish_bone', name: '鱼骨', cat: 'enemy', size: [2, 1], solid: 'none', behavior: 'FishBone', styles: ST.NSMBU },
  { id: 'fish_bone_big', name: '大鱼骨', cat: 'enemy', size: [3, 2], solid: 'none', behavior: 'FishBoneBig', styles: ST.NSMBU },
  { id: 'piranha', name: '食人花', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'Piranha', styles: ST.ALL, attrs: [A.int('delay', '伸出延迟', 60, 0, 240), A.int('dur', '停留帧', 90, 20, 240)] },
  { id: 'piranha_pipe', name: '管内食人花', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'PiranhaPipe', styles: ST.ALL },
  { id: 'fire_piranha', name: '火食人花', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'FirePiranha', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b), attrs: [A.int('interval', '吐火间隔', 90, 30, 240)] },
  { id: 'piranha_sun', name: '太阳花', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'PiranhaSun', styles: ST.NSMBU },
  { id: 'piranha_creeper', name: '攀爬食人花', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'PiranhaCreeper', styles: ST.NSMBU },
  { id: 'hammer_bro', name: '锤兄弟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'HammerBro', styles: ST.ALL, tags: 'para' },
  { id: 'boomerang_bro', name: '回旋镖兄弟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'BoomerangBro', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'fire_bro', name: '火兄弟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'FireBro', styles: ST.NSMBU },
  { id: 'sledge_bro', name: '大锤兄弟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'SledgeBro', styles: ST.NSMBU },
  { id: 'buzzy_beetle', name: '盔甲虫', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'BuzzyBeetle', styles: ST.ALL, tags: 'carry,wing', desc: '免疫火花，可踩翻' },
  { id: 'spike_top', name: '刺甲虫', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'SpikeTop', styles: ST.NSMBU, tags: 'wing' },
  { id: 'snow_buzzy', name: '雪盔甲虫', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'SnowBuzzy', styles: ST.NSMBU },
  { id: 'dry_bones_e', name: '干骨头', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'DryBones', styles: ST.ALL, desc: '踩散后复活' },
  { id: 'dry_bones_big', name: '大干骨头', cat: 'enemy', size: [2, 3], solid: 'none', behavior: 'DryBonesBig', styles: ST.NSMBU },
  { id: 'bone_piranha', name: '骨食人花', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'BonePiranha', styles: ST.NSMBU },
  { id: 'bone_fish', name: '骨鱼', cat: 'enemy', size: [2, 1], solid: 'none', behavior: 'BoneFish', styles: ST.NSMBU },
  { id: 'bone_goomba', name: '骨栗仔', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'BoneGoomba', styles: ST.NSMBU },
  { id: 'thwomp', name: '压压石', cat: 'enemy', size: [2, 2], solid: 'solid', behavior: 'Thwomp', styles: ST.ALL, attrs: [A.int('trigger', '触发半径', 4, 1, 10), A.int('spd', '下落速度', 12, 4, 24)] },
  { id: 'thwomp_big', name: '大压压石', cat: 'enemy', size: [3, 3], solid: 'solid', behavior: 'Thwomp', styles: ST.NSMBU, attrs: [A.int('trigger', '触发半径', 5, 1, 12)] },
  { id: 'whomp', name: '拍拍石', cat: 'enemy', size: [2, 2], solid: 'solid', behavior: 'Whomp', styles: ST.NSMBU },
  { id: 'monty_mole', name: '鼹鼠', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'MontyMole', styles: ST.ALL, desc: '从地下钻出' },
  { id: 'anty', name: '蚂蚁', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Anty', styles: ST.NSMBU },
  { id: 'goombrat', name: '鼩鼠', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Goombrat', styles: ST.NSMBU, desc: '到悬崖边会掉头' },
  { id: 'goombud', name: '芽栗仔', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Goombud', styles: ST.NSMBU },
  { id: 'swoop', name: '蝙蝠', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Swoop', styles: ST.ALL, tags: 'wing' },
  { id: 'boo', name: '鬼怪', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Boo', styles: ST.ALL, desc: '背对时逼近，正面时停住' },
  { id: 'big_boo', name: '大鬼怪', cat: 'enemy', size: [3, 3], solid: 'none', behavior: 'BigBoo', styles: ST.NSMBU },
  { id: 'peepa', name: '小鬼火', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Peepa', styles: ST.NSMBU },
  { id: 'isotherm', name: '火球怪', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Isotherm', styles: ST.NSMBU },
  { id: 'podoboo', name: '火柱', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Podoboo', styles: ST.ALL, desc: '从岩浆跳起' },
  { id: 'lava_bubble', name: '岩浆泡', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'LavaBubble', styles: ST.NSMBU },
  { id: 'wiggler', name: '毛毛虫', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Wiggler', styles: [ST.SMW, ST.NSMBU].reduce((a, b) => a | b), attrs: [A.int('len', '体节', 3, 2, 6)] },
  { id: 'crowber', name: '乌鸦', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Crowber', styles: ST.NSMBU },
  { id: 'rocky_wrench', name: '投石怪', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'RockyWrench', styles: ST.NSMBU },
  { id: 'skewer', name: '穿刺怪', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'Skewer', styles: ST.NSMBU },
  { id: 'uproar_plant', name: '打拍花', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'UproarPlant', styles: ST.NSMBU },
  { id: 'flaptor', name: '飞鸟', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Flaptor', styles: ST.NSMBU },
  { id: 'hop_koopa', name: '跳跳龟', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'HopKoopa', styles: ST.NSMBU },
  { id: 'para_koopa', name: '飞乌龟', cat: 'enemy', size: [1, 2], solid: 'none', behavior: 'ParaKoopa', styles: ST.ALL },
  { id: 'mechakoopa', name: '机械龟', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Mechakoopa', styles: ST.NSMBU },
  { id: 'bully', name: '撞撞球', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'Bully', styles: ST.NSMBU },
  { id: 'big_bully', name: '大撞撞球', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'BigBully', styles: ST.NSMBU },
  { id: 'bumpty', name: '滚石', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Bumpty', styles: ST.NSMBU },
  { id: 'chargin_chuck', name: '冲撞怪', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'CharginChuck', styles: ST.NSMBU },
  { id: 'cow', name: '奶牛', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'Cow', styles: ST.NSMBU },
  { id: 'spike_e', name: '刺球', cat: 'enemy', size: [1, 1], solid: 'none', behavior: 'SpikeBall', styles: ST.ALL },
  { id: 'spike_ball', name: '大刺球', cat: 'enemy', size: [2, 2], solid: 'none', behavior: 'SpikeBall', styles: ST.NSMBU },

  /* ---------- 容器/其他 container & misc ---------- */
  { id: 'cactus', name: '仙人掌', cat: 'misc', size: [1, 2], solid: 'death', behavior: 'Ground', styles: ST.ALL, tags: 'paintable' },
  { id: 'sign', name: '告示牌', cat: 'misc', size: [1, 2], solid: 'none', behavior: 'Sign', styles: ST.ALL, attrs: [A.int('msg', '文本编号', 0, 0, 20)], desc: '放置提示文字' },
  { id: 'checkpoint', name: '中圈旗', cat: 'misc', size: [1, 3], solid: 'none', behavior: 'Checkpoint', styles: ST.ALL, desc: '死亡后从此复活' },
  { id: 'goal', name: '终点旗杆', cat: 'misc', size: [2, 5], solid: 'none', behavior: 'Goal', styles: ST.ALL, desc: '触碰即通关（打卡下班）' },
  { id: 'goal_tape', name: '终点带', cat: 'misc', size: [2, 4], solid: 'none', behavior: 'GoalTape', styles: ST.NSMBU },
  { id: 'start', name: '起始台', cat: 'misc', size: [7, 2], solid: 'solid', behavior: 'Start', styles: ST.ALL, desc: '固定 7 格宽，上方 7×3 为禁放区' },
  { id: 'castle', name: '城堡(终点)', cat: 'misc', size: [4, 4], solid: 'solid', behavior: 'GoalCastle', styles: ST.ALL },
  { id: 'axe', name: '斧头(打库巴)', cat: 'misc', size: [1, 1], solid: 'none', behavior: 'Axe', styles: ST.ALL },
  { id: 'vine_secret', name: '隐藏藤(通往金币船)', cat: 'misc', size: [1, 1], solid: 'vine', behavior: 'Vine', styles: ST.ALL },
  { id: 'seesaw_big', name: '大跷跷板', cat: 'gimmick', size: [6, 1], solid: 'semisolid', behavior: 'Seesaw', styles: ST.NSMBU },
  { id: 'track_end', name: '轨道终点', cat: 'gimmick', size: [1, 1], solid: 'none', behavior: 'TrackEnd', styles: ST.NSMBU },
  { id: 'warp_area', name: '区域传送点', cat: 'gimmick', size: [2, 3], solid: 'none', behavior: 'WarpArea', styles: ST.ALL, desc: '主区域 ⇄ 副区域' },
  { id: 'sun', name: '太阳(背景)', cat: 'misc', size: [2, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'cloud_decor', name: '云(背景)', cat: 'misc', size: [3, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'bush', name: '灌木', cat: 'misc', size: [2, 1], solid: 'none', behavior: 'Decor', styles: ST.ALL, tags: 'paintable' },
  { id: 'tree', name: '树', cat: 'misc', size: [3, 3], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'hill', name: '丘陵', cat: 'misc', size: [4, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'fence_decor', name: '栅栏(装饰)', cat: 'misc', size: [2, 1], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'door_decor', name: '背景门', cat: 'misc', size: [2, 3], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'window', name: '背景窗', cat: 'misc', size: [2, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'chain_decor', name: '锁链(装饰)', cat: 'misc', size: [1, 2], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'crystal', name: '水晶', cat: 'misc', size: [1, 2], solid: 'none', behavior: 'Decor', styles: ST.NSMBU },
  { id: 'note', name: '音符(装饰)', cat: 'misc', size: [1, 1], solid: 'none', behavior: 'Decor', styles: ST.ALL },
  { id: 'skull_decor', name: '骷髅(装饰)', cat: 'misc', size: [1, 1], solid: 'none', behavior: 'Decor', styles: ST.ALL },

  /* ---------- Boss boss ---------- */
  { id: 'koopa_boss', name: '库巴', cat: 'boss', size: [4, 4], solid: 'none', behavior: 'Bowser', styles: ST.ALL, attrs: [A.bool('isFinal', '最终库巴', false)], desc: '喷火+冲撞，用斧头或踩开关取胜' },
  { id: 'koopa_boss_mech', name: '机械库巴', cat: 'boss', size: [4, 4], solid: 'none', behavior: 'MechakoopaBoss', styles: ST.NSMBU },
  { id: 'koopa_boss_brick', name: '砖块库巴', cat: 'boss', size: [4, 4], solid: 'none', behavior: 'BrickBowser', styles: ST.NSMBU },
  { id: 'roy', name: '罗伊', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'wendy', name: '温蒂', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'larry', name: '拉里', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'morton', name: '莫顿', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'lemmy', name: '莱米', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'ludwig', name: '路德维格', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'iggy', name: '伊吉', cat: 'boss', size: [2, 3], solid: 'none', behavior: 'Koopaling', styles: [ST.SMB3, ST.SMW, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'bowser_jr', name: '库巴Jr', cat: 'boss', size: [3, 3], solid: 'none', behavior: 'BowserJr', styles: ST.NSMBU },
  { id: 'boom_boom', name: '砰砰', cat: 'boss', size: [3, 3], solid: 'none', behavior: 'BoomBoom', styles: [ST.SMB3, ST.NSMBU].reduce((a, b) => a | b) },
  { id: 'pom_pom', name: '蓬蓬', cat: 'boss', size: [3, 3], solid: 'none', behavior: 'PomPom', styles: ST.NSMBU },
];

/* ============ 索引与查询 ============ */
const BY_ID = Object.create(null);
PARTS.forEach((p, i) => { p.idx = i; BY_ID[p.id] = p; });

/* 属性键字典（序列化省字节） */
const PROP_KEYS = [];
const PROP_ID = Object.create(null);
function propKeyId(k) { if (!(k in PROP_ID)) { PROP_ID[k] = PROP_KEYS.length; PROP_KEYS.push(k); } return PROP_ID[k]; }
function propKeyName(i) { return PROP_KEYS[i] || `p${i}`; }
/* 预置常用键，保证两张表顺序稳定 */
['content', 'count', 'height', 'dest', 'len', 'power', 'grp', 'dur', 'range', 'spd', 'sync', 'amp', 'delay',
  'loop', 'note', 'kind', 'lock', 'need', 'interval', 'on', 'off', 'cwd', 'cw', 'auto', 'trigger', 'r',
  'spin', 'size', 'color', 'text', 'grow', 'red', 'startRed', 'speed', 'flying', 'isFinal'].forEach(propKeyId);

function getPart(id) { return BY_ID[id] || null; }
function getPartByIdx(i) { return PARTS[i] || null; }
function partsByCat(cat) { return PARTS.filter((p) => p.cat === cat); }
function partsForStyle(styleBit) { return PARTS.filter((p) => (p.styles & styleBit) !== 0); }
/** 解析 args（朝向等默认值） */
function defaultArgs(p) { return Object.assign({ dir: 2, f: 0 }, p.args || {}); }
/** 标签判定 */
function hasTag(p, t) { return p && p.tags && p.tags.split(',').includes(t); }
function isSolidType(p) { return p && ['solid', 'semisolid', 'slope', 'ice', 'oneway'].includes(p.solid); }

module.exports = {
  ST, STYLE_NAMES, STYLE_KEYS, STYLE_BITS, THEMES, CATS, PARTS, BY_ID,
  propKeyId, propKeyName, getPart, getPartByIdx, partsByCat, partsForStyle, defaultArgs, hasTag, isSolidType, A,
};
};
__M["js/parts/render"]=function(exports,module,__req){/* =========================================================
 * 渲染器：全部形状用 Canvas2D 程序化绘制（鸭子打工人主题）
 * 不加载任何外部图片 / 任天堂素材
 * 绘制契约：所有实体在 [0..w*G, 0..h*G] 局部坐标绘制（已 translate）
 * ======================================================= */
'use strict';
const { G } = __r("js/styles/physics");
const { getPart } = __r("js/parts/defs");

const C = {
  duck: '#FFD53C', duckDark: '#E9A400', beak: '#FF8A1F', beakDark: '#E06A00',
  ground: '#C8722E', groundTop: '#59C23D', groundDark: '#8A4B15',
  brick: '#C0392B', brickLine: '#8C2318',
  q: '#F5B301', qDark: '#B8860B',
  pipe: '#35B34A', pipeDark: '#1F7A2E', pipeLite: '#7BE08A',
  coin: '#FFD23F', coinDark: '#C99800',
  enemy: '#7B5BD6', enemyDark: '#4B2E9E',
  koopa: '#3FB34F', shell: '#F2C14E',
  ice: '#9EE3FF', iceDark: '#4FA8D8',
  wood: '#A9713B', woodDark: '#6E451C',
  metal: '#9AA6B2', metalDark: '#5C6670',
  ghost: 'rgba(220,230,255,0.75)', lava: '#FF5A1F', poison: '#7ED321', water: 'rgba(60,160,255,0.45)',
  white: '#FFF', black: '#222',
};

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function box(ctx, x, y, w, h, fill, stroke, lw) {
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
}
/* 小鸭头（零件上的鸭力欧标识） */
function duckHead(ctx, cx, cy, s, opt) {
  opt = opt || {};
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = C.duck; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill();
  ctx.strokeStyle = C.duckDark; ctx.lineWidth = 0.8; ctx.stroke();
  /* 鸭舌帽 */
  ctx.fillStyle = opt.hat || '#2E7D4F';
  ctx.beginPath(); ctx.arc(0, -1.5, 5.4, Math.PI, 0); ctx.fill();
  ctx.fillRect(-6.2, -2, 8, 1.6);
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(0, -4.6, 1.5, 0, 7); ctx.fill();
  /* 嘴 */
  ctx.fillStyle = C.beak;
  ctx.beginPath(); ctx.moveTo(3.5, 1); ctx.lineTo(9, 2.2); ctx.lineTo(3.5, 3.8); ctx.closePath(); ctx.fill();
  /* 眼 */
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(2.4, -0.6, 1.1, 0, 7); ctx.fill();
  ctx.restore();
}

/* ============ 零件绘制分发 ============ */
const DRAW = {
  /* --- 地形 --- */
  Ground(e) { return (ctx, w, h, st) => drawGround(ctx, 0, 0, w, h, st, e); },
  Slope(e) {
    return (ctx, w, h, st) => {
      const rightLow = (e.dir === 2);
      ctx.fillStyle = C.ground;
      ctx.beginPath();
      ctx.moveTo(0, 0); rightLow ? ctx.lineTo(w, h) : ctx.lineTo(0, h);
      rightLow ? ctx.lineTo(0, h) : ctx.lineTo(w, h); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.groundDark; ctx.lineWidth = 1;
      ctx.beginPath(); rightLow ? (ctx.moveTo(0, 0), ctx.lineTo(w, h)) : (ctx.moveTo(w, 0), ctx.lineTo(0, h)); ctx.stroke();
      ctx.fillStyle = C.groundTop; ctx.fillRect(0, 0, w, 3);
    };
  },
  SlopeTop() { return (ctx, w, h) => { ctx.fillStyle = C.ground; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill(); }; },
  SlopeHalf(e) { return (ctx, w, h) => { const r = e.dir === 2; ctx.fillStyle = C.ground; ctx.beginPath(); ctx.moveTo(r ? 0 : w, 0); ctx.lineTo(r ? w : 0, h); ctx.lineTo(r ? w : 0, 0); ctx.closePath(); ctx.fill(); }; },
  SemiSolid(e) { return (ctx, w, h, st) => { box(ctx, 0, 0, w, h, shade(st, '#D98C3B'), C.groundDark); ctx.fillStyle = '#F0B357'; ctx.fillRect(0, 0, w, 4); bolts(ctx, w, h); }; },
  NoteBlock(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#E85D8C', '#9E2B57'); ctx.fillStyle = '#FFF'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♪', w / 2, h / 2); }; },
  Ice(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, C.ice, C.iceDark); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(2, h - 3); ctx.lineTo(w * .4, 3); ctx.lineTo(w * .6, h - 3); ctx.stroke(); }; },
  IceSlope(e) { return (ctx, w, h) => { const r = e.dir === 2; ctx.fillStyle = C.ice; ctx.beginPath(); ctx.moveTo(r ? 0 : w, 0); ctx.lineTo(r ? w : 0, h); ctx.lineTo(r ? w : 0, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = C.iceDark; ctx.stroke(); }; },
  Ladder() { return (ctx, w, h) => { ctx.strokeStyle = '#B5793A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(4, h); ctx.moveTo(w - 4, 0); ctx.lineTo(w - 4, h); ctx.stroke(); ctx.lineWidth = 1.4; for (let y = 4; y < h; y += 6) { ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(w - 4, y); ctx.stroke(); } }; },
  Vine() { return (ctx, w, h) => { ctx.strokeStyle = '#3FBF50'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2, 0); for (let y = 0; y <= h; y += 6) ctx.lineTo(w / 2 + Math.sin(y / 5) * 3, y); ctx.stroke(); leaf(ctx, w / 2, 4, -1); }; },
  Pole() { return (ctx, w, h) => { box(ctx, w / 2 - 2, 0, 4, h, C.metal, C.metalDark); }; },
  Pipe(e) { return (ctx, w, h, st) => drawPipe(ctx, 0, 0, w, h, e.p.height || 2); },
  PipeH(e) { return (ctx, w, h) => drawPipeH(ctx, 0, 0, w, h); },
  PipeCannon(e) { return (ctx, w, h) => { drawPipe(ctx, 0, 0, w, h, 2); ctx.fillStyle = '#FFF'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('↑', w / 2, h * .4); }; },
  Cloud() { return (ctx, w, h) => drawCloud(ctx, 0, 0, w, h); },
  PlatformNote() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FFE27A', '#C99800'); ctx.fillStyle = '#C2185B'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♪', w / 2, h / 2); }; },
  MusicBlock(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#7E57C2', '#4527A0'); ctx.fillStyle = '#FFF'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♫', w / 2, h / 2); }; },
  SwingBlock() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#A1887F', '#5D4037'); }; },
  DryBlock() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#C8A27A', '#8D6E45'); ctx.strokeStyle = '#8D6E45'; ctx.beginPath(); ctx.moveTo(3, 3); ctx.lineTo(w - 4, h - 4); ctx.moveTo(w - 4, 3); ctx.lineTo(3, h - 4); ctx.stroke(); }; },
  /* --- 机关 --- */
  LiftV() { return (ctx, w, h) => drawLift(ctx, w, h, 'v'); },
  LiftH() { return (ctx, w, h) => drawLift(ctx, w, h, 'h'); },
  LiftCircle() { return (ctx, w, h) => drawLift(ctx, w, h, 'c'); },
  LiftTrack() { return (ctx, w, h) => drawLift(ctx, w, h, 't'); },
  LiftDrop() { return (ctx, w, h) => drawLift(ctx, w, h, 'd'); },
  LiftOneWay() { return (ctx, w, h) => drawLift(ctx, w, h, 'o'); },
  ScaleLift() { return (ctx, w, h) => drawLift(ctx, w, h, 's'); },
  Spring(e) { return (ctx, w, h) => { const big = w > G; box(ctx, w / 2 - 4, h - 5, 8, 5, C.metalDark); ctx.strokeStyle = '#E53935'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, h - 5); ctx.lineTo(w / 2, 3); ctx.stroke(); box(ctx, w / 2 - (big ? 8 : 6), 0, big ? 16 : 12, 4, '#E53935'); }; },
  Trampoline() { return (ctx, w, h) => { box(ctx, 0, h - 4, w, 4, C.metalDark); ctx.fillStyle = '#26C6DA'; ctx.fillRect(2, 0, w - 4, h - 4); }; },
  DashBlock(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FFB300', '#A66A00'); arrow(ctx, w / 2, h / 2, e.dir, 6, '#5D4037'); }; },
  Conveyor(e) { return (ctx, w, h, st, t) => { box(ctx, 0, 0, w, h, '#455A64', '#263238'); const off = ((t || 0) * (e.p.spd || 12) * 0.3) % 8; ctx.fillStyle = '#B0BEC5'; for (let x = -off; x < w; x += 8) ctx.fillRect(x, h / 2 - 1, 5, 2); arrow(ctx, w / 2, h / 2 - 5, e.dir, 4, '#FFEB3B'); }; },
  MoverGround() { return (ctx, w, h, st) => drawGround(ctx, 0, 0, w, h, st, null); },
  CloudMover() { return (ctx, w, h) => drawCloud(ctx, 0, 0, w, h); },
  Bridge() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#A9713B', '#6E451C'); ctx.strokeStyle = '#6E451C'; for (let x = 3; x < w; x += 6) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); } }; },
  Seesaw() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FFB74D', '#A66A00'); ctx.fillStyle = '#5D4037'; ctx.beginPath(); ctx.moveTo(w / 2 - 3, h); ctx.lineTo(w / 2 + 3, h); ctx.lineTo(w / 2, h + 5); ctx.closePath(); ctx.fill(); }; },
  Gear(e) { return (ctx, w, h, st, t) => { ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(((t || 0) * (e.p.cw ? 1 : -1) * (e.p.spd || 20) * 0.02)); ctx.fillStyle = '#78909C'; ctx.strokeStyle = '#37474F'; ctx.beginPath(); ctx.arc(0, 0, w / 2 - 3, 0, 7); ctx.fill(); ctx.stroke(); for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -w / 2, 6, 5); } ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill(); ctx.restore(); }; },
  Fan(e) { return (ctx, w, h, st, t) => { box(ctx, 0, 0, w, h, '#546E7A', '#263238'); ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate((t || 0) * 0.4); ctx.strokeStyle = '#B0BEC5'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h * .35); ctx.stroke(); } ctx.restore(); arrow(ctx, w / 2, h / 2, e.dir, 5, '#80D8FF'); }; },
  WaterStream() { return (ctx, w, h) => { ctx.fillStyle = 'rgba(80,200,255,.5)'; ctx.fillRect(0, 0, w, h); arrow(ctx, w / 2, h / 2, 0, 5, '#FFF'); }; },
  Door(e) { return (ctx, w, h) => drawDoor(ctx, w, h, '#8D6E45', e.p.dest); },
  KeyDoor(e) { return (ctx, w, h) => drawDoor(ctx, w, h, '#B8860B', e.p.lock, 1); },
  PDoor() { return (ctx, w, h) => drawDoor(ctx, w, h, '#3949AB', 'P'); },
  NoteDoor(e) { return (ctx, w, h) => drawDoor(ctx, w, h, '#C2185B', e.p.need + '★'); },
  Key(e) { return (ctx, w, h) => { ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(4, h / 2, 3, 0, 7); ctx.stroke(); ctx.fillStyle = '#FFD54F'; ctx.fillRect(7, h / 2 - 1.5, w - 7, 3); ctx.fillRect(w - 4, h / 2 + 1, 2, 3); }; },
  PSwitch(e) { return (ctx, w, h, st, t) => { const on = (e.flags & 1); box(ctx, 0, 0, w, h, on ? '#42A5F5' : '#EF5350', '#37474F'); ctx.fillStyle = '#FFF'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P', w / 2, h / 2); }; },
  Spike(e) { return (ctx, w, h) => drawSpikes(ctx, w, h, e.dir); },
  SolidDeath() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#E5484D', '#8C1D18'); ctx.fillStyle = '#FFF'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✕', w / 2, h / 2); }; },
  Burner(e) { return (ctx, w, h, st, t) => { box(ctx, 0, h - 4, w, 4, C.metalDark); const on = (e.flags & 1); if (on) { ctx.fillStyle = '#FF7043'; ctx.beginPath(); ctx.moveTo(w / 2 - 4, h - 4); ctx.lineTo(w / 2 + 4, h - 4); ctx.lineTo(w / 2, 2); ctx.closePath(); ctx.fill(); } }; },
  BurnerRot() { return (ctx, w, h, st, t) => { DRAW.Burner()(ctx, w, h, st, t); arrow(ctx, w / 2, h - 6, e_dir(this), 3, '#FFF'); }; },
  FireBar(e) { return (ctx, w, h, st, t) => { ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate((t || 0) * (e.p.cw ? 1 : -1) * (e.p.spd || 20) * 0.03); box(ctx, -3, -3, 6, 6, '#78909C'); const n = e.p.len || 4; for (let i = 1; i <= n; i++) { ctx.beginPath(); ctx.fillStyle = '#FF7043'; ctx.arc(i * 7, 0, 4, 0, 7); ctx.fill(); } ctx.restore(); }; },
  FlameColumn() { return (ctx, w, h, st, t) => { ctx.fillStyle = 'rgba(255,120,40,.85)'; ctx.fillRect(2, 0, w - 4, h); }; },
  Lava() { return (ctx, w, h, st, t) => { ctx.fillStyle = C.lava; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,220,80,.5)'; for (let x = 2; x < w; x += 7) ctx.fillRect(x, ((t || 0) * 10 + x * 3) % Math.max(4, h - 3), 3, 2); }; },
  Poison() { return (ctx, w, h, st, t) => { ctx.fillStyle = C.poison; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(0, 0, w, 2); }; },
  Water() { return (ctx, w, h, st, t) => { ctx.fillStyle = C.water; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.moveTo(0, 2); for (let x = 0; x <= w; x += 4) ctx.lineTo(x, 2 + Math.sin((t || 0) * 2 + x / 3) * 1.5); ctx.stroke(); }; },
  Quicksand() { return (ctx, w, h) => { ctx.fillStyle = '#D7B878'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#B8954E'; for (let x = 2; x < w; x += 6) ctx.fillRect(x, h / 2, 2, 2); }; },
  Cannon(e) { return (ctx, w, h) => { ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate((e.dir === 0 ? -Math.PI / 2 : e.dir === 4 ? Math.PI / 2 : e.dir === 6 ? Math.PI : 0)); ctx.fillStyle = '#455A64'; rr(ctx, -8, -5, 16, 10, 3); ctx.fill(); ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(8, 0, 4, 0, 7); ctx.fill(); ctx.restore(); }; },
  BillLauncher(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#546E7A', '#263238'); ctx.fillStyle = '#263238'; ctx.fillRect(2, 2, w - 4, 4); arrow(ctx, w / 2, h / 2 + 2, e.dir, 4, '#FFEB3B'); }; },
  BillGen() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#546E7A', '#263238'); ctx.fillStyle = '#FFEB3B'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BILL', w / 2, h / 2 + 3); }; },
  DryBonesLauncher() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#607D8B', '#263238'); arrow(ctx, w / 2, h / 2, e.dir, 4, '#FFF'); }; },
  ChainChomp(e) { return (ctx, w, h) => { ctx.strokeStyle = '#78909C'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2, h); ctx.stroke(); ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 2, 0, 7); ctx.fill(); ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w / 2 - 2, h / 2 - 2, 2, 0, 7); ctx.fill(); }; },
  SwingVine(e) { return (ctx, w, h) => { ctx.strokeStyle = '#3FBF50'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke(); }; },
  Rope() { return (ctx, w, h) => { ctx.strokeStyle = '#A9713B'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke(); }; },
  Track() { return (ctx, w, h) => { ctx.strokeStyle = '#78909C'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(w / 2, 2); ctx.lineTo(w / 2, h - 2); ctx.stroke(); ctx.fillStyle = '#455A64'; ctx.fillRect(w / 2 - 4, 0, 8, 2); }; },
  Minecart() { return (ctx, w, h) => { box(ctx, 0, 2, w, h - 4, '#8D6E45', '#4E342E'); ctx.fillStyle = '#5D4037'; ctx.fillRect(1, h - 3, w - 2, 3); ctx.fillRect(1, 0, w - 2, 2); }; },
  SnakeBlock() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FF7043', '#E64A19'); ctx.fillStyle = '#FFF'; ctx.fillRect(3, 3, w - 6, 3); }; },
  Crate() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#A9713B', '#6E451C'); ctx.strokeStyle = '#6E451C'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke(); }; },
  QCrate() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, C.q, C.qDark); ctx.fillStyle = '#5D4037'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', w / 2, h / 2); }; },
  SkullBox() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#ECEFF1', '#546E7A'); ctx.fillStyle = '#263238'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☠', w / 2, h / 2); }; },
  DashRing() { return (ctx, w, h) => { ctx.strokeStyle = '#FFCA28'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 2, 0, 7); ctx.stroke(); }; },
  WarpBox() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, 'rgba(179,136,255,.5)', '#7E57C2'); ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = '9px sans-serif'; ctx.fillText('⇄', w / 2, h / 2 + 3); }; },
  ClearPipe() { return (ctx, w, h) => { ctx.fillStyle = 'rgba(178,235,242,.55)'; ctx.strokeStyle = '#4DD0E1'; rr(ctx, 0, 0, w, h, 4); ctx.fill(); ctx.stroke(); }; },
  IceCube() { return (ctx, w, h) => { ctx.fillStyle = 'rgba(178,235,255,.7)'; ctx.strokeStyle = '#4FA8D8'; rr(ctx, 0, 0, w, h, 2); ctx.fill(); ctx.stroke(); }; },
  OnOffSwitch(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, e.p.startRed ? '#EF5350' : '#42A5F5', '#37474F'); ctx.fillStyle = '#FFF'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ON/OFF', w / 2, h / 2); }; },
  OnOffBlock(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, e.p.red ? '#EF5350' : '#42A5F5', '#37474F'); }; },
  Twister() { return (ctx, w, h, st, t) => { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let y = 0; y < h; y += 3) ctx.lineTo(w / 2 + Math.sin((t || 0) * 4 + y / 4 + i * 2) * (w / 2 - 1), y); ctx.stroke(); } }; },
  Geyser() { return (ctx, w, h, st, t) => { ctx.fillStyle = 'rgba(120,220,255,.7)'; ctx.fillRect(w / 2 - 3, 0, 6, h); }; },
  Bubble() { return (ctx, w, h) => { ctx.strokeStyle = '#FFF'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.stroke(); }; },
  WaterCtrl() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#4FC3F7', '#0277BD'); ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = '9px sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText('🌊', w / 2, h / 2); }; },
  LakituCloud() { return (ctx, w, h) => drawCloud(ctx, 0, 0, w, h); },
  ThrowCloud() { return (ctx, w, h) => drawCloud(ctx, 0, 0, w, h); },
  Snowball() { return (ctx, w, h) => { ctx.fillStyle = '#FFF'; ctx.strokeStyle = '#B0BEC5'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.stroke(); }; },
  SnowBlock() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#ECEFF1', '#90A4AE'); }; },
  LinkLock() { return (ctx, w, h) => { ctx.fillStyle = '#FDD835'; ctx.strokeStyle = '#A66A00'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5D4037'; ctx.fillRect(w / 2 - 1, h / 2 + 2, 2, 3); }; },
  /* --- 道具 --- */
  Coin() { return (ctx, w, h, st, t) => drawCoin(ctx, w / 2, h / 2, Math.min(w, h) / 2 - 2, t, C.coin); },
  CoinBlue() { return (ctx, w, h, st, t) => drawCoin(ctx, w / 2, h / 2, Math.min(w, h) / 2 - 2, t, '#64B5F6'); },
  CoinRed() { return (ctx, w, h, st, t) => drawCoin(ctx, w / 2, h / 2, Math.min(w, h) / 2 - 2, t, '#EF5350'); },
  CoinRing(e) { return (ctx, w, h, st, t) => { const n = e.p.n || 5; for (let i = 0; i < n; i++) { const a = i / n * 7; drawCoin(ctx, w / 2 + Math.cos(a) * w * .35, h / 2 + Math.sin(a) * h * .35, 4, t, C.coin); } }; },
  CoinRun(e) { return (ctx, w, h, st, t) => { const n = e.p.n || 5; for (let i = 0; i < n; i++) drawCoin(ctx, 6 + i * 8, h / 2 + (e.p[' arc'] ? Math.sin(i / Math.max(1, n - 1) * Math.PI) * -6 : 0), 4, t, C.coin); }; },
  Powerup(e) { return (ctx, w, h, st, t) => drawPowerup(ctx, w / 2, h / 2, Math.min(w, h) / 2, e.p.kind !== undefined ? e.p.kind : 0, t); },
  OneUp() { return (ctx, w, h, st, t) => { ctx.fillStyle = '#8BC34A'; ctx.beginPath(); ctx.ellipse(w / 2, h / 2 + 2, w / 2 - 1, h / 2 - 2, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#33691E'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1UP', w / 2, h / 2 + 1); }; },
  PowerupBox() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#F48FB1', '#880E4F'); ctx.fillStyle = '#FFF'; ctx.fillRect(w / 2 - 3, h / 2 - 4, 6, 8); }; },
  Heart() { return (ctx, w, h) => { ctx.fillStyle = '#EF5350'; const s = Math.min(w, h) / 2 - 1; ctx.beginPath(); ctx.arc(w / 2 - s / 2, h / 2 - s / 3, s / 2, 0, 7); ctx.arc(w / 2 + s / 2, h / 2 - s / 3, s / 2, 0, 7); ctx.moveTo(w / 2 - s, h / 2); ctx.lineTo(w / 2, h / 2 + s); ctx.lineTo(w / 2 + s, h / 2); ctx.closePath(); ctx.fill(); }; },
  YoshiEgg() { return (ctx, w, h) => { ctx.fillStyle = '#FFF'; ctx.strokeStyle = '#F06292'; ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 1, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#F06292'; ctx.beginPath(); ctx.arc(w / 2, h / 2 + 2, 3, 0, 7); ctx.fill(); }; },
  Yoshi() { return (ctx, w, h) => drawYoshi(ctx, w, h); },
  Shoe() { return (ctx, w, h) => { box(ctx, 1, h / 2, w - 2, h / 2 - 1, '#5D4037', '#3E2723'); ctx.fillStyle = '#8D6E45'; ctx.fillRect(1, h / 2, w - 2, 3); }; },
  PSnake() { return (ctx, w, h) => { ctx.fillStyle = '#42A5F5'; ctx.strokeStyle = '#1565C0'; rr(ctx, 0, 0, w, h, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = 'bold 8px sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText('P', w / 2, h / 2); }; },
  /* --- 敌人 --- */
  Goomba() { return (ctx, w, h) => drawGoomba(ctx, w, h, '#8D6E45'); },
  GoombaBig() { return (ctx, w, h) => drawGoomba(ctx, w, h, '#6D4C41'); },
  Goombrat() { return (ctx, w, h) => drawGoomba(ctx, w, h, '#A1887F'); },
  Goombud() { return (ctx, w, h) => { drawGoomba(ctx, w, h, '#66BB6A'); ctx.fillStyle = '#2E7D32'; ctx.fillRect(w / 2 - 4, 0, 8, 3); }; },
  BoneGoomba() { return (ctx, w, h) => drawGoomba(ctx, w, h, '#ECEFF1'); },
  Koopa() { return (ctx, w, h) => drawKoopa(ctx, w, h, C.koopa); },
  KoopaRed() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#EF5350'); },
  KoopaSpiny() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#7E57C2'); },
  ParaKoopa() { return (ctx, w, h) => { drawKoopa(ctx, w, h, '#42A5F5'); wing(ctx, 2, 2, 1); wing(ctx, w - 2, 2, -1); }; },
  HopKoopa() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#26C6DA'); },
  Mechakoopa() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#78909C'); },
  Shell(e) { return (ctx, w, h) => { ctx.fillStyle = C.shell; ctx.strokeStyle = '#A7791B'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#FFF'; ctx.fillRect(w / 2 - 3, h / 2 - 3, 6, 6); }; },
  Bobomb() { return (ctx, w, h) => { ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.arc(w / 2, h / 2 + 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#FDD835'; ctx.fillRect(w / 2 - 2, 0, 4, 4); ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w / 2 - 2, h / 2, 1.5, 0, 7); ctx.fill(); }; },
  BulletBill() { return (ctx, w, h) => { ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2 - 1, h / 2 - 2, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#E53935'; ctx.fillRect(1, h / 2 - 2, 3, 4); }; },
  BanzaiBill() { return (ctx, w, h) => { ctx.fillStyle = '#263238'; rr(ctx, 0, 0, w, h, 4); ctx.fill(); ctx.fillStyle = '#E53935'; ctx.fillRect(1, h / 2 - 3, 4, 6); }; },
  Lakitu() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#FF7043'); },
  SpinyEgg() { return (ctx, w, h) => { ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); }; },
  Blooper() { return (ctx, w, h) => { ctx.fillStyle = '#283593'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); for (let i = -1; i <= 1; i++) { ctx.strokeStyle = '#283593'; ctx.beginPath(); ctx.moveTo(w / 2 + i * 3, h); ctx.lineTo(w / 2 + i * 3 + 1, h + 3); ctx.stroke(); } }; },
  CheepCheep() { return (ctx, w, h) => drawFish(ctx, w, h, '#EF5350'); },
  CheepCheepBig() { return (ctx, w, h) => drawFish(ctx, w, h, '#E53935'); },
  PorcuPuffer() { return (ctx, w, h) => { drawFish(ctx, w, h, '#FFA726'); ctx.strokeStyle = '#E65100'; for (let i = 0; i < 6; i++) { const a = i / 6 * 7; ctx.beginPath(); ctx.moveTo(w / 2 + Math.cos(a) * 5, h / 2 + Math.sin(a) * 5); ctx.lineTo(w / 2 + Math.cos(a) * 8, h / 2 + Math.sin(a) * 8); ctx.stroke(); } }; },
  FishBone() { return (ctx, w, h) => drawFish(ctx, w, h, '#ECEFF1'); },
  FishBoneBig() { return (ctx, w, h) => drawFish(ctx, w, h, '#CFD8DC'); },
  Piranha() { return (ctx, w, h) => drawPiranha(ctx, w, h); },
  PiranhaPipe() { return (ctx, w, h) => { drawPipe(ctx, 0, h - G, w, G, 1); drawPiranha(ctx, w, h - G); }; },
  FirePiranha() { return (ctx, w, h) => { drawPiranha(ctx, w, h); ctx.fillStyle = '#FF7043'; ctx.beginPath(); ctx.arc(w / 2, 2, 3, 0, 7); ctx.fill(); }; },
  PiranhaSun() { return (ctx, w, h) => { drawPiranha(ctx, w, h); ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 1.5; for (let i = 0; i < 8; i++) { const a = i / 8 * 7; ctx.beginPath(); ctx.moveTo(w / 2 + Math.cos(a) * 6, h / 2 + Math.sin(a) * 6); ctx.lineTo(w / 2 + Math.cos(a) * 10, h / 2 + Math.sin(a) * 10); ctx.stroke(); } }; },
  PiranhaCreeper() { return (ctx, w, h) => drawPiranha(ctx, w, h); },
  BonePiranha() { return (ctx, w, h) => { drawPiranha(ctx, w, h); }; },
  HammerBro() { return (ctx, w, h) => drawBro(ctx, w, h, '#5C6BC0'); },
  BoomerangBro() { return (ctx, w, h) => drawBro(ctx, w, h, '#26A69A'); },
  FireBro() { return (ctx, w, h) => drawBro(ctx, w, h, '#EF5350'); },
  SledgeBro() { return (ctx, w, h) => drawBro(ctx, w, h, '#8D6E63'); },
  BuzzyBeetle() { return (ctx, w, h) => drawBeetle(ctx, w, h, '#42A5F5'); },
  SpikeTop() { return (ctx, w, h) => { drawBeetle(ctx, w, h, '#7E57C2'); ctx.fillStyle = '#311B92'; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2 + 3, 4); ctx.lineTo(w / 2 - 3, 4); ctx.closePath(); ctx.fill(); }; },
  SnowBuzzy() { return (ctx, w, h) => drawBeetle(ctx, w, h, '#B3E5FC'); },
  DryBones() { return (ctx, w, h) => drawDryBones(ctx, w, h); },
  DryBonesBig() { return (ctx, w, h) => drawDryBones(ctx, w, h); },
  BoneFish() { return (ctx, w, h) => drawFish(ctx, w, h, '#B0BEC5'); },
  Thwomp() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#78909C', '#37474F'); ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.moveTo(3, h); ctx.lineTo(w * .3, h - 4); ctx.lineTo(w * .7, h - 4); ctx.lineTo(w - 3, h); ctx.closePath(); ctx.fill(); eyes(ctx, w * .35, h * .4, w * .3); }; },
  Whomp() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#A1887F', '#5D4037'); eyes(ctx, w * .3, h * .3, w * .4); }; },
  MontyMole() { return (ctx, w, h) => { ctx.fillStyle = '#795548'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w / 2, h / 2 + 3, 2, 0, 7); ctx.fill(); }; },
  Anty() { return (ctx, w, h) => { ctx.fillStyle = '#8D6E63'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); }; },
  Swoop() { return (ctx, w, h) => { ctx.fillStyle = '#5C6BC0'; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, h); ctx.lineTo(w / 2, 0); ctx.closePath(); ctx.fill(); eyes(ctx, w * .35, h * .5, w * .3); }; },
  Boo() { return (ctx, w, h) => drawBoo(ctx, w, h, C.ghost); },
  BigBoo() { return (ctx, w, h) => drawBoo(ctx, w, h, 'rgba(200,220,255,.85)'); },
  Peepa() { return (ctx, w, h) => drawBoo(ctx, w, h, 'rgba(255,235,120,.8)'); },
  Isotherm() { return (ctx, w, h) => drawBoo(ctx, w, h, 'rgba(255,120,60,.85)'); },
  Podoboo() { return (ctx, w, h) => { ctx.fillStyle = '#FF7043'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#FFEB3B'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 2, 0, 7); ctx.fill(); }; },
  LavaBubble() { return (ctx, w, h) => { ctx.fillStyle = '#FF9800'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); }; },
  Wiggler() { return (ctx, w, h) => { ctx.fillStyle = '#FDD835'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#E53935'; ctx.beginPath(); ctx.arc(w / 2, h / 2 - 2, 2, 0, 7); ctx.fill(); }; },
  Crowber() { return (ctx, w, h) => { ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#FFB300'; ctx.beginPath(); ctx.moveTo(w / 2 - 2, h / 2 + 2); ctx.lineTo(w / 2 + 2, h / 2 + 2); ctx.lineTo(w / 2, h / 2 + 5); ctx.closePath(); ctx.fill(); }; },
  RockyWrench() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#A1887F'); },
  Skewer() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#90A4AE'); },
  UproarPlant() { return (ctx, w, h) => drawPiranha(ctx, w, h); },
  Flaptor() { return (ctx, w, h) => drawBird(ctx, w, h, '#8D6E63'); },
  SpikeBall() { return (ctx, w, h) => { ctx.fillStyle = '#546E7A'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); for (let i = 0; i < 8; i++) { const a = i / 8 * 7; ctx.fillStyle = '#B0BEC5'; ctx.beginPath(); ctx.moveTo(w / 2 + Math.cos(a) * 4, h / 2 + Math.sin(a) * 4); ctx.lineTo(w / 2 + Math.cos(a) * 7, h / 2 + Math.sin(a) * 7); ctx.lineTo(w / 2 + Math.cos(a + .2) * 4, h / 2 + Math.sin(a + .2) * 4); ctx.closePath(); ctx.fill(); } }; },
  Bully() { return (ctx, w, h) => drawBully(ctx, w, h); },
  BigBully() { return (ctx, w, h) => drawBully(ctx, w, h); },
  Bumpty() { return (ctx, w, h) => { ctx.fillStyle = '#ECEFF1'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); eyes(ctx, w * .35, h * .4, w * .3); }; },
  CharginChuck() { return (ctx, w, h) => { ctx.fillStyle = '#FF7043'; rr(ctx, 0, 0, w, h, 3); ctx.fill(); eyes(ctx, w * .3, h * .3, w * .4); }; },
  Cow() { return (ctx, w, h) => { ctx.fillStyle = '#FFF'; rr(ctx, 0, 0, w, h, 3); ctx.fill(); ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .3, h * .4, 2, 0, 7); ctx.arc(w * .7, h * .4, 2, 0, 7); ctx.fill(); ctx.fillStyle = '#F48FB1'; ctx.beginPath(); ctx.arc(w / 2, h * .6, 3, 0, 7); ctx.fill(); }; },
  /* --- 其他 --- */
  Cactus() { return (ctx, w, h) => { ctx.fillStyle = '#2E7D32'; rr(ctx, w / 2 - 3, 0, 6, h, 3); ctx.fill(); ctx.fillRect(0, h * .4, w, 3); }; },
  Sign(e) { return (ctx, w, h) => { ctx.fillStyle = '#8D6E45'; ctx.fillRect(w / 2 - 1, h / 2, 2, h / 2); box(ctx, 0, 0, w, h / 2, '#A9713B', '#6E451C'); ctx.fillStyle = '#FFF'; ctx.fillRect(2, h / 4 - 3, w - 4, 2); }; },
  Checkpoint() { return (ctx, w, h) => { ctx.fillStyle = '#B0BEC5'; ctx.fillRect(w / 2 - 1, 0, 2, h); ctx.fillStyle = '#EF5350'; ctx.beginPath(); ctx.moveTo(w / 2 + 1, 2); ctx.lineTo(w, 5); ctx.lineTo(w / 2 + 1, 8); ctx.closePath(); ctx.fill(); }; },
  Goal() { return (ctx, w, h) => drawGoal(ctx, w, h); },
  GoalTape() { return (ctx, w, h) => { ctx.fillStyle = '#B0BEC5'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#42A5F5'; ctx.fillRect(0, 0, w, 6); ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = '8px sans-serif'; ctx.fillText('打卡', w / 2, h - 6); }; },
  Start() { return (ctx, w, h) => { box(ctx, 0, h - 4, w, 4, '#8D6E45', '#5D4037'); duckHead(ctx, w / 2, h - 10, 1, { hat: '#E53935' }); }; },
  GoalCastle() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#B0BEC5', '#546E7A'); ctx.fillStyle = '#E53935'; ctx.fillRect(w / 2 - 8, h * .4, 16, h * .6); ctx.fillStyle = '#FFD54F'; for (let i = 0; i < 3; i++) ctx.fillRect(4 + i * 10, h * .3, 4, 4); }; },
  Axe() { return (ctx, w, h) => { ctx.strokeStyle = '#78909C'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h - 4); ctx.stroke(); ctx.strokeStyle = '#ECEFF1'; ctx.beginPath(); ctx.arc(w / 2, h - 6, 4, 0, 5); ctx.stroke(); }; },
  Decor() { return (ctx, w, h, st, t, e) => drawDecor(ctx, w, h, e); },
  TrackEnd() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FF7043', '#E64A19'); }; },
  WarpArea() { return (ctx, w, h) => { ctx.strokeStyle = '#7E57C2'; ctx.setLineDash([3, 2]); ctx.strokeRect(1, 1, w - 2, h - 2); ctx.setLineDash([]); ctx.fillStyle = '#7E57C2'; ctx.font = '8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('副区', w / 2, h / 2 + 3); }; },
  /* --- Boss --- */
  Bowser() { return (ctx, w, h) => drawBowser(ctx, w, h, '#4CAF50'); },
  MechakoopaBoss() { return (ctx, w, h) => drawBowser(ctx, w, h, '#78909C'); },
  BrickBowser() { return (ctx, w, h) => drawBowser(ctx, w, h, '#E53935'); },
  Koopaling() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#FF7043'); },
  BowserJr() { return (ctx, w, h) => drawBowser(ctx, w, h, '#42A5F5'); },
  BoomBoom() { return (ctx, w, h) => drawBully(ctx, w, h); },
  PomPom() { return (ctx, w, h) => drawBully(ctx, w, h); },
};

/* 缓存：实体 → 绘制函数 */
const cache = new WeakMap();
function drawEntity(ctx, e, cam, style, t) {
  const part = e.part || getPart(e.typeIdx);
  if (!part) return;
  let fn = cache.get(e);
  if (fn === undefined) {
    const mk = DRAW[part.behavior] || DRAW[part.id];
    fn = mk ? mk(e) : null;
    cache.set(e, fn);
  }
  ctx.save();
  ctx.translate(e.x, e.y);
  if (fn) fn(ctx, e.w * G, e.h * G, style, t || 0, e);
  else { ctx.fillStyle = '#888'; ctx.fillRect(0, 0, e.w * G, e.h * G); }
  ctx.restore();
}

/* ============ 基础图元 ============ */
function drawGround(ctx, x, y, w, h, st, e) {
  const top = shade(st, '#59C23D');
  box(ctx, x, y, w, h, shade(st, '#C8722E'), shade(st, '#8A4B15'));
  ctx.fillStyle = top; ctx.fillRect(x, y, w, 3);
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  for (let bx = x + 4; bx < x + w - 2; bx += 8) ctx.fillRect(bx, y + 6, 1, 3);
  for (let bx = x + 8; bx < x + w - 2; bx += 8) ctx.fillRect(bx, y + h / 2 + 2, 1, 3);
}
function drawPipe(ctx, x, y, w, h, hh) {
  const lip = Math.max(4, w * 0.18);
  box(ctx, x, y + lip, w, h - lip, C.pipe, C.pipeDark);
  box(ctx, x - 1, y, w + 2, lip, C.pipeLite, C.pipeDark);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 2, y + lip + 1, 2, h - lip - 2);
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(x + w - 4, y + lip + 1, 2, h - lip - 2);
}
function drawPipeH(ctx, x, y, w, h) {
  const lip = Math.max(4, h * 0.18);
  box(ctx, x, y, w - lip, h, C.pipe, C.pipeDark);
  box(ctx, w - lip - 1, y - 1, lip + 2, h + 2, C.pipeLite, C.pipeDark);
}
function drawCloud(ctx, x, y, w, h) {
  ctx.fillStyle = '#FFF'; ctx.strokeStyle = '#B0BEC5';
  rr(ctx, x, y + h * .35, w, h * .6, 4); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w * .3, y + h * .4, h * .32, 0, 7); ctx.arc(x + w * .62, y + h * .36, h * .38, 0, 7); ctx.fill(); ctx.stroke();
}
function drawLift(ctx, w, h, k) {
  const col = k === 'd' ? '#FF8A65' : k === 'o' ? '#9575CD' : k === 's' ? '#4DB6AC' : '#FFB74D';
  box(ctx, 0, 0, w, h, col, '#6D4C41');
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(1, 1, w - 2, 2);
  const ico = { v: '↕', h: '↔', c: '◌', t: '∿', d: '↓', o: '⇒', s: '⚖' }[k] || '';
  ctx.fillStyle = '#5D4037'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '9px sans-serif'; ctx.fillText(ico, w / 2, h / 2);
  bolts(ctx, w, h);
}
function bolts(ctx, w, h) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(2, 2, 1.5, 1.5); ctx.fillRect(w - 3.5, 2, 1.5, 1.5); ctx.fillRect(2, h - 3.5, 1.5, 1.5); ctx.fillRect(w - 3.5, h - 3.5, 1.5, 1.5); }
function drawCoin(ctx, cx, cy, r, t, col) {
  const s = Math.abs(Math.cos(((t || 0) * 3 + cx * 0.05)));
  ctx.save(); ctx.translate(cx, cy); ctx.scale(Math.max(0.15, s), 1);
  ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-r * .3, -r * .6, r * .25, r * 1.2);
  ctx.restore();
}
function drawPowerup(ctx, cx, cy, r, kind, t) {
  const bob = Math.sin((t || 0) * 4) * 1.5;
  ctx.save(); ctx.translate(cx, cy + bob);
  const K = ['🍄', '🔥', '🍃', '☁', '🌀', '🌰', '⭐', '⭐', '💰', '☠', '🔔', '✏', '🧱', '💎', '🐥', '↺', '🔨', '⚪', '❄', '💲'];
  const col = ['#EF5350', '#FF7043', '#66BB6A', '#ECEFF1', '#42A5F5', '#A1887F', '#FFD54F', '#FFD54F', '#FFCA28', '#8E24AA', '#FFB300', '#26C6DA', '#C8722E', '#26C6DA', '#FFF59D', '#B0BEC5', '#8D6E63', '#E3F2FD', '#B3E5FC', '#FFD54F'][kind] || '#FFF';
  ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 7); ctx.fill(); ctx.stroke();
  ctx.font = `${r}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (kind === 0) { ctx.fillStyle = '#FFF'; ctx.fillRect(-r * .5, -r * .2, r, r * .7); ctx.fillStyle = '#EF5350'; ctx.beginPath(); ctx.arc(-r * .3, -r * .35, r * .3, 0, 7); ctx.arc(r * .3, -r * .35, r * .3, 0, 7); ctx.fill(); }
  else ctx.fillText(K[kind] || '?', 0, 1);
  ctx.restore();
}
function drawGoomba(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(w / 2, h / 2 + 2, w / 2 - 1, h / 2 - 2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w * .38, h * .4, 2.2, 0, 7); ctx.arc(w * .62, h * .4, 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .38, h * .42, 1, 0, 7); ctx.arc(w * .62, h * .42, 1, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5D4037'; ctx.beginPath(); ctx.moveTo(w * .2, h * .75); ctx.lineTo(w * .8, h * .75); ctx.stroke();
}
function drawKoopa(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(w / 2, h * .6, w / 2 - 2, h * .35, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w / 2, h * .3, w * .28, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .45, h * .27, 1, 0, 7); ctx.arc(w * .58, h * .27, 1, 0, 7); ctx.fill();
  ctx.fillStyle = C.shell; ctx.beginPath(); ctx.arc(w / 2, h * .62, w * .22, 0, 7); ctx.fill();
}
function drawFish(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(w * .5, h * .55, w * .4, h * .38, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w * .15, h * .5); ctx.lineTo(0, h * .2); ctx.lineTo(w * .3, h * .4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w * .6, h * .45, 1.8, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .62, h * .45, 1, 0, 7); ctx.fill();
}
function drawPiranha(ctx, w, h) {
  ctx.fillStyle = '#EF5350'; ctx.beginPath(); ctx.arc(w / 2, h * .55, w * .4, 0, 7); ctx.fill();
  ctx.fillStyle = '#FDD835'; for (let i = 0; i < 3; i++) ctx.fillRect(w * .3 + i * w * .16, h * .2, 2, h * .3);
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w * .4, h * .5, 2, 0, 7); ctx.arc(w * .6, h * .5, 2, 0, 7); ctx.fill();
}
function drawBro(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.fillRect(w * .2, h * .3, w * .6, h * .55);
  ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w / 2, h * .25, w * .25, 0, 7); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w / 2, h * .15, w * .2, Math.PI, 0); ctx.fill();
  eyes(ctx, w * .4, h * .22, w * .2);
}
function drawBeetle(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w / 2, h * .55, w * .4, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w / 2, h * .55, w * .22, 0, 7); ctx.fill();
  eyes(ctx, w * .42, h * .5, w * .16);
}
function drawDryBones(ctx, w, h) {
  ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(w / 2, h * .3, w * .22, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w / 2, h * .52); ctx.lineTo(w / 2, h * .75); ctx.stroke();
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(w * .35, h * .58 + i * 3); ctx.lineTo(w * .65, h * .58 + i * 3); ctx.stroke(); }
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .44, h * .28, 1.2, 0, 7); ctx.arc(w * .56, h * .28, 1.2, 0, 7); ctx.fill();
}
function drawBoo(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w / 2, h * .5, Math.min(w, h) * .45, 0, 7);
  for (let i = 0; i <= 3; i++) ctx.lineTo(w / 2 - 3 + i * 2, h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .4, h * .45, 1.6, 0, 7); ctx.arc(w * .6, h * .45, 1.6, 0, 7); ctx.fill();
}
function drawBully(ctx, w, h) {
  ctx.fillStyle = '#B0BEC5'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill();
  ctx.strokeStyle = '#37474F'; ctx.beginPath(); ctx.arc(w * .3, h * .35, 3, 0, 3); ctx.arc(w * .7, h * .35, 3, 0, 3); ctx.stroke();
  ctx.fillStyle = '#E53935'; ctx.beginPath(); ctx.arc(w / 2, h * .6, 2, 0, 7); ctx.fill();
}
function drawBird(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(w / 2, h * .55, w * .35, h * .4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFB300'; ctx.beginPath(); ctx.moveTo(w * .5, h * .6); ctx.lineTo(w * .8, h * .65); ctx.lineTo(w * .5, h * .75); ctx.closePath(); ctx.fill();
  eyes(ctx, w * .4, h * .4, w * .2);
}
function drawYoshi(ctx, w, h) {
  ctx.fillStyle = '#66BB6A'; rr(ctx, 2, h * .3, w - 4, h * .5, 4); ctx.fill();
  ctx.beginPath(); ctx.arc(w * .7, h * .35, w * .25, 0, 7); ctx.fill();
  ctx.fillStyle = '#EF5350'; ctx.fillRect(w * .5, h * .2, 4, 3);
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w * .78, h * .3, 2.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .8, h * .3, 1.2, 0, 7); ctx.fill();
}
function drawBowser(ctx, w, h, col) {
  ctx.fillStyle = col; rr(ctx, 2, h * .25, w - 4, h * .6, 5); ctx.fill();
  ctx.beginPath(); ctx.arc(w * .68, h * .3, w * .22, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w * .74, h * .34, w * .14, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .78, h * .3, 1.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#FDD835'; for (let i = 0; i < 3; i++) ctx.fillRect(w * .2 + i * 4, h * .18, 2, 3);
  ctx.strokeStyle = '#E53935'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w * .6, h * .4); ctx.lineTo(w * .95, h * .38); ctx.stroke();
}
function drawGoal(ctx, w, h) {
  ctx.fillStyle = '#B0BEC5'; ctx.fillRect(w / 2 - 1, 0, 2, h);
  ctx.fillStyle = '#EF5350'; ctx.beginPath(); ctx.moveTo(w / 2 + 1, 2); ctx.lineTo(w, 6); ctx.lineTo(w / 2 + 1, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFD54F'; ctx.beginPath(); ctx.arc(w / 2, h - 4, 3, 0, 7); ctx.fill();
  duckHead(ctx, w / 2, h - 10, 0.7, { hat: '#E53935' });
}
function drawDoor(ctx, w, h, col, label, lock) {
  box(ctx, 0, 0, w, h, col, '#4E342E');
  ctx.strokeStyle = '#4E342E'; ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.fillStyle = '#FFD54F'; ctx.beginPath(); ctx.arc(w - 5, h / 2, 1.5, 0, 7); ctx.fill();
  if (lock) { ctx.fillStyle = '#5D4037'; ctx.fillRect(w / 2 - 2, h / 2 - 4, 4, 5); ctx.fillRect(w / 2 - 3, h / 2 - 1, 6, 4); }
  if (label !== undefined) { ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = 'bold 8px sans-serif'; ctx.fillText(String(label), w / 2, h * .35); }
}
function drawSpikes(ctx, w, h, dir) {
  ctx.fillStyle = '#B0BEC5'; ctx.strokeStyle = '#546E7A';
  const n = Math.max(1, Math.floor(w / G));
  for (let i = 0; i < n; i++) {
    const cx = w * (i + .5) / n;
    ctx.beginPath();
    if (dir === 4) { ctx.moveTo(cx - 4, h); ctx.lineTo(cx + 4, h); ctx.lineTo(cx, h - 7); }
    else { ctx.moveTo(cx - 4, 0); ctx.lineTo(cx + 4, 0); ctx.lineTo(cx, 7); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
function drawCloudShape(ctx, w, h) { drawCloud(ctx, 0, 0, w, h); }
function wing(ctx, x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, 1); ctx.fillStyle = '#FFF'; ctx.strokeStyle = '#B0BEC5'; ctx.beginPath(); ctx.ellipse(-3, 0, 3, 2, -0.5, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
function leaf(ctx, x, y, s) { ctx.fillStyle = '#66BB6A'; ctx.beginPath(); ctx.ellipse(x + s * 2, y, 2.5, 1.5, s * 0.5, 0, 7); ctx.fill(); }
function arrow(ctx, cx, cy, dir, r, col) {
  const a = { 0: -Math.PI / 2, 2: 0, 4: Math.PI / 2, 6: Math.PI }[dir] !== undefined ? { 0: -Math.PI / 2, 2: 0, 4: Math.PI / 2, 6: Math.PI }[dir] : 0;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
  ctx.fillStyle = col || '#FFF'; ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * .6, r * .6); ctx.lineTo(-r * .6, -r * .6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function eyes(ctx, cx, cy, w) {
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(cx - w * .2, cy, w * .18, 0, 7); ctx.arc(cx + w * .2, cy, w * .18, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(cx - w * .18, cy, w * .09, 0, 7); ctx.arc(cx + w * .22, cy, w * .09, 0, 7); ctx.fill();
}
function drawDecor(ctx, w, h, e) {
  const id = e.type;
  if (id === 'sun') { ctx.fillStyle = '#FFD54F'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 2, 0, 7); ctx.fill(); }
  else if (id === 'cloud_decor') drawCloud(ctx, 0, 0, w, h);
  else if (id === 'bush') { ctx.fillStyle = '#66BB6A'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(w * (i + .5) / 3, h * .6, h * .4, 0, 7); ctx.fill(); } }
  else if (id === 'tree') { ctx.fillStyle = '#8D6E45'; ctx.fillRect(w / 2 - 2, h * .5, 4, h * .5); ctx.fillStyle = '#43A047'; ctx.beginPath(); ctx.arc(w / 2, h * .35, w * .4, 0, 7); ctx.fill(); }
  else if (id === 'hill') { ctx.fillStyle = '#7CB342'; ctx.beginPath(); ctx.ellipse(w / 2, h, w / 2, h, 0, Math.PI, 0); ctx.fill(); }
  else if (id === 'fence_decor') { ctx.strokeStyle = '#A9713B'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, h * .4); ctx.lineTo(w, h * .4); ctx.moveTo(0, h * .7); ctx.lineTo(w, h * .7); ctx.stroke(); for (let x = 2; x < w; x += 6) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); } }
  else if (id === 'door_decor') drawDoor(ctx, w, h, '#6E451C', undefined);
  else if (id === 'window') { box(ctx, 0, 0, w, h, '#B3E5FC', '#546E7A'); ctx.strokeStyle = '#546E7A'; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke(); }
  else if (id === 'chain_decor') { ctx.strokeStyle = '#78909C'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke(); for (let y = 2; y < h; y += 4) { ctx.beginPath(); ctx.ellipse(w / 2, y, 3, 1.5, 0, 0, 7); ctx.stroke(); } }
  else if (id === 'crystal') { ctx.fillStyle = '#4DD0E1'; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w, h * .6); ctx.lineTo(w / 2, h); ctx.lineTo(0, h * .6); ctx.closePath(); ctx.fill(); }
  else if (id === 'note') { ctx.fillStyle = '#FFF'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♪', w / 2, h / 2 + 3); }
  else if (id === 'skull_decor') { ctx.fillStyle = '#ECEFF1'; ctx.beginPath(); ctx.arc(w / 2, h * .45, w * .35, 0, 7); ctx.fill(); ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .4, h * .4, 1.5, 0, 7); ctx.arc(w * .6, h * .4, 1.5, 0, 7); ctx.fill(); }
}
function shade(theme, hex) {
  if (!theme || !theme.tint) return hex;
  return theme.tint(hex);
}
function e_dir(e) { return e.dir; }

/* 玩家（鸭子打工人）绘制 */
function drawPlayer(ctx, p, t) {
  const f = p.form;
  const W = FORMS_W[f] || 15, H = FORMS_H[f] || 26;
  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y));
  if (p.face < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  if (p.invuln > 0 && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.45;
  /* 鞋 */
  if (p.shoe) { ctx.fillStyle = '#5D4037'; ctx.fillRect(0, H - 4, W, 4); }
  /* 身体 */
  const big = H > 16;
  ctx.fillStyle = p.power === 'fire' ? '#FF7043' : p.power === 'ice' ? '#4FC3F7' : p.power === 'cat' ? '#FDD835' : p.power === 'prop' ? '#66BB6A' : C.duck;
  if (big) {
    ctx.fillStyle = p.pants || '#2E7D32';
    ctx.fillRect(1, H - 8, W - 2, 6);
    ctx.fillStyle = p.shirt || '#FF7043';
    ctx.fillRect(2, H - 16, W - 4, 8);
  }
  ctx.fillStyle = C.duck;
  ctx.beginPath(); ctx.arc(W / 2, big ? H - 18 : H - 6, big ? 5 : 4.5, 0, 7); ctx.fill();
  ctx.strokeStyle = C.duckDark; ctx.lineWidth = 0.7; ctx.stroke();
  /* 嘴 */
  ctx.fillStyle = C.beak; ctx.fillRect(W / 2 + 1, (big ? H - 19 : H - 7), 5, 2.5);
  /* 眼 */
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(W / 2 + 2, big ? H - 20 : H - 8, 1.1, 0, 7); ctx.fill();
  /* 帽 */
  ctx.fillStyle = p.hat || '#E53935';
  ctx.beginPath(); ctx.arc(W / 2, big ? H - 23 : H - 11, 4.4, Math.PI, 0); ctx.fill();
  ctx.fillRect(W / 2 - 5, big ? H - 23 : H - 11, 7, 1.4);
  /* 形态附件 */
  if (p.power === 'prop' && !p.spin) { ctx.fillStyle = '#FFF'; ctx.fillRect(W / 2 - 1, big ? H - 32 : H - 20, 2, 6); ctx.beginPath(); ctx.ellipse(W / 2, big ? H - 33 : H - 21, 4, 1.5, p.spinPhase || 0, 0, 7); ctx.fill(); }
  if (p.power === 'cat' || p.power === 'leaf') { ctx.strokeStyle = '#FDD835'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W - 2, H - 6); ctx.quadraticCurveTo(W + 4, H - 10, W, H - 14); ctx.stroke(); }
  if (p.spin) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(W / 2, H / 2, H * .6, 0, 7); ctx.stroke(); }
  if (p.cape) { ctx.fillStyle = '#E53935'; ctx.beginPath(); ctx.moveTo(0, H - 14); ctx.lineTo(-6, H - 8); ctx.lineTo(0, H - 4); ctx.closePath(); ctx.fill(); }
  if (p.holding) { ctx.fillStyle = '#A9713B'; ctx.fillRect(W / 2 + 3, H - 12, 6, 6); }
  ctx.restore();
}
const FORMS_W = { small: 13, big: 15, fire: 15, leaf: 15, prop: 15, acorn: 15, cat: 15, hammer: 15, mini: 9, shoe: 17 };
const FORMS_H = { small: 14, big: 26, fire: 26, leaf: 26, prop: 26, acorn: 26, cat: 26, hammer: 26, mini: 9, shoe: 28 };

module.exports = { drawEntity, drawPlayer, duckHead, C, G, rr, box, arrow, shade };
};
__M["parts/render"]=function(exports,module,__req){/* =========================================================
 * 渲染器：全部形状用 Canvas2D 程序化绘制（鸭子打工人主题）
 * 不加载任何外部图片 / 任天堂素材
 * 绘制契约：所有实体在 [0..w*G, 0..h*G] 局部坐标绘制（已 translate）
 * ======================================================= */
'use strict';
const { G } = __r("styles/physics");
const { getPart } = __r("parts/defs");

const C = {
  duck: '#FFD53C', duckDark: '#E9A400', beak: '#FF8A1F', beakDark: '#E06A00',
  ground: '#C8722E', groundTop: '#59C23D', groundDark: '#8A4B15',
  brick: '#C0392B', brickLine: '#8C2318',
  q: '#F5B301', qDark: '#B8860B',
  pipe: '#35B34A', pipeDark: '#1F7A2E', pipeLite: '#7BE08A',
  coin: '#FFD23F', coinDark: '#C99800',
  enemy: '#7B5BD6', enemyDark: '#4B2E9E',
  koopa: '#3FB34F', shell: '#F2C14E',
  ice: '#9EE3FF', iceDark: '#4FA8D8',
  wood: '#A9713B', woodDark: '#6E451C',
  metal: '#9AA6B2', metalDark: '#5C6670',
  ghost: 'rgba(220,230,255,0.75)', lava: '#FF5A1F', poison: '#7ED321', water: 'rgba(60,160,255,0.45)',
  white: '#FFF', black: '#222',
};

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function box(ctx, x, y, w, h, fill, stroke, lw) {
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
}
/* 小鸭头（零件上的鸭力欧标识） */
function duckHead(ctx, cx, cy, s, opt) {
  opt = opt || {};
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = C.duck; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill();
  ctx.strokeStyle = C.duckDark; ctx.lineWidth = 0.8; ctx.stroke();
  /* 鸭舌帽 */
  ctx.fillStyle = opt.hat || '#2E7D4F';
  ctx.beginPath(); ctx.arc(0, -1.5, 5.4, Math.PI, 0); ctx.fill();
  ctx.fillRect(-6.2, -2, 8, 1.6);
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(0, -4.6, 1.5, 0, 7); ctx.fill();
  /* 嘴 */
  ctx.fillStyle = C.beak;
  ctx.beginPath(); ctx.moveTo(3.5, 1); ctx.lineTo(9, 2.2); ctx.lineTo(3.5, 3.8); ctx.closePath(); ctx.fill();
  /* 眼 */
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(2.4, -0.6, 1.1, 0, 7); ctx.fill();
  ctx.restore();
}

/* ============ 零件绘制分发 ============ */
const DRAW = {
  /* --- 地形 --- */
  Ground(e) { return (ctx, w, h, st) => drawGround(ctx, 0, 0, w, h, st, e); },
  Slope(e) {
    return (ctx, w, h, st) => {
      const rightLow = (e.dir === 2);
      ctx.fillStyle = C.ground;
      ctx.beginPath();
      ctx.moveTo(0, 0); rightLow ? ctx.lineTo(w, h) : ctx.lineTo(0, h);
      rightLow ? ctx.lineTo(0, h) : ctx.lineTo(w, h); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.groundDark; ctx.lineWidth = 1;
      ctx.beginPath(); rightLow ? (ctx.moveTo(0, 0), ctx.lineTo(w, h)) : (ctx.moveTo(w, 0), ctx.lineTo(0, h)); ctx.stroke();
      ctx.fillStyle = C.groundTop; ctx.fillRect(0, 0, w, 3);
    };
  },
  SlopeTop() { return (ctx, w, h) => { ctx.fillStyle = C.ground; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill(); }; },
  SlopeHalf(e) { return (ctx, w, h) => { const r = e.dir === 2; ctx.fillStyle = C.ground; ctx.beginPath(); ctx.moveTo(r ? 0 : w, 0); ctx.lineTo(r ? w : 0, h); ctx.lineTo(r ? w : 0, 0); ctx.closePath(); ctx.fill(); }; },
  SemiSolid(e) { return (ctx, w, h, st) => { box(ctx, 0, 0, w, h, shade(st, '#D98C3B'), C.groundDark); ctx.fillStyle = '#F0B357'; ctx.fillRect(0, 0, w, 4); bolts(ctx, w, h); }; },
  NoteBlock(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#E85D8C', '#9E2B57'); ctx.fillStyle = '#FFF'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♪', w / 2, h / 2); }; },
  Ice(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, C.ice, C.iceDark); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(2, h - 3); ctx.lineTo(w * .4, 3); ctx.lineTo(w * .6, h - 3); ctx.stroke(); }; },
  IceSlope(e) { return (ctx, w, h) => { const r = e.dir === 2; ctx.fillStyle = C.ice; ctx.beginPath(); ctx.moveTo(r ? 0 : w, 0); ctx.lineTo(r ? w : 0, h); ctx.lineTo(r ? w : 0, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = C.iceDark; ctx.stroke(); }; },
  Ladder() { return (ctx, w, h) => { ctx.strokeStyle = '#B5793A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(4, h); ctx.moveTo(w - 4, 0); ctx.lineTo(w - 4, h); ctx.stroke(); ctx.lineWidth = 1.4; for (let y = 4; y < h; y += 6) { ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(w - 4, y); ctx.stroke(); } }; },
  Vine() { return (ctx, w, h) => { ctx.strokeStyle = '#3FBF50'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2, 0); for (let y = 0; y <= h; y += 6) ctx.lineTo(w / 2 + Math.sin(y / 5) * 3, y); ctx.stroke(); leaf(ctx, w / 2, 4, -1); }; },
  Pole() { return (ctx, w, h) => { box(ctx, w / 2 - 2, 0, 4, h, C.metal, C.metalDark); }; },
  Pipe(e) { return (ctx, w, h, st) => drawPipe(ctx, 0, 0, w, h, e.p.height || 2); },
  PipeH(e) { return (ctx, w, h) => drawPipeH(ctx, 0, 0, w, h); },
  PipeCannon(e) { return (ctx, w, h) => { drawPipe(ctx, 0, 0, w, h, 2); ctx.fillStyle = '#FFF'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('↑', w / 2, h * .4); }; },
  Cloud() { return (ctx, w, h) => drawCloud(ctx, 0, 0, w, h); },
  PlatformNote() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FFE27A', '#C99800'); ctx.fillStyle = '#C2185B'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♪', w / 2, h / 2); }; },
  MusicBlock(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#7E57C2', '#4527A0'); ctx.fillStyle = '#FFF'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♫', w / 2, h / 2); }; },
  SwingBlock() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#A1887F', '#5D4037'); }; },
  DryBlock() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#C8A27A', '#8D6E45'); ctx.strokeStyle = '#8D6E45'; ctx.beginPath(); ctx.moveTo(3, 3); ctx.lineTo(w - 4, h - 4); ctx.moveTo(w - 4, 3); ctx.lineTo(3, h - 4); ctx.stroke(); }; },
  /* --- 机关 --- */
  LiftV() { return (ctx, w, h) => drawLift(ctx, w, h, 'v'); },
  LiftH() { return (ctx, w, h) => drawLift(ctx, w, h, 'h'); },
  LiftCircle() { return (ctx, w, h) => drawLift(ctx, w, h, 'c'); },
  LiftTrack() { return (ctx, w, h) => drawLift(ctx, w, h, 't'); },
  LiftDrop() { return (ctx, w, h) => drawLift(ctx, w, h, 'd'); },
  LiftOneWay() { return (ctx, w, h) => drawLift(ctx, w, h, 'o'); },
  ScaleLift() { return (ctx, w, h) => drawLift(ctx, w, h, 's'); },
  Spring(e) { return (ctx, w, h) => { const big = w > G; box(ctx, w / 2 - 4, h - 5, 8, 5, C.metalDark); ctx.strokeStyle = '#E53935'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, h - 5); ctx.lineTo(w / 2, 3); ctx.stroke(); box(ctx, w / 2 - (big ? 8 : 6), 0, big ? 16 : 12, 4, '#E53935'); }; },
  Trampoline() { return (ctx, w, h) => { box(ctx, 0, h - 4, w, 4, C.metalDark); ctx.fillStyle = '#26C6DA'; ctx.fillRect(2, 0, w - 4, h - 4); }; },
  DashBlock(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FFB300', '#A66A00'); arrow(ctx, w / 2, h / 2, e.dir, 6, '#5D4037'); }; },
  Conveyor(e) { return (ctx, w, h, st, t) => { box(ctx, 0, 0, w, h, '#455A64', '#263238'); const off = ((t || 0) * (e.p.spd || 12) * 0.3) % 8; ctx.fillStyle = '#B0BEC5'; for (let x = -off; x < w; x += 8) ctx.fillRect(x, h / 2 - 1, 5, 2); arrow(ctx, w / 2, h / 2 - 5, e.dir, 4, '#FFEB3B'); }; },
  MoverGround() { return (ctx, w, h, st) => drawGround(ctx, 0, 0, w, h, st, null); },
  CloudMover() { return (ctx, w, h) => drawCloud(ctx, 0, 0, w, h); },
  Bridge() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#A9713B', '#6E451C'); ctx.strokeStyle = '#6E451C'; for (let x = 3; x < w; x += 6) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); } }; },
  Seesaw() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FFB74D', '#A66A00'); ctx.fillStyle = '#5D4037'; ctx.beginPath(); ctx.moveTo(w / 2 - 3, h); ctx.lineTo(w / 2 + 3, h); ctx.lineTo(w / 2, h + 5); ctx.closePath(); ctx.fill(); }; },
  Gear(e) { return (ctx, w, h, st, t) => { ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(((t || 0) * (e.p.cw ? 1 : -1) * (e.p.spd || 20) * 0.02)); ctx.fillStyle = '#78909C'; ctx.strokeStyle = '#37474F'; ctx.beginPath(); ctx.arc(0, 0, w / 2 - 3, 0, 7); ctx.fill(); ctx.stroke(); for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-3, -w / 2, 6, 5); } ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill(); ctx.restore(); }; },
  Fan(e) { return (ctx, w, h, st, t) => { box(ctx, 0, 0, w, h, '#546E7A', '#263238'); ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate((t || 0) * 0.4); ctx.strokeStyle = '#B0BEC5'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h * .35); ctx.stroke(); } ctx.restore(); arrow(ctx, w / 2, h / 2, e.dir, 5, '#80D8FF'); }; },
  WaterStream() { return (ctx, w, h) => { ctx.fillStyle = 'rgba(80,200,255,.5)'; ctx.fillRect(0, 0, w, h); arrow(ctx, w / 2, h / 2, 0, 5, '#FFF'); }; },
  Door(e) { return (ctx, w, h) => drawDoor(ctx, w, h, '#8D6E45', e.p.dest); },
  KeyDoor(e) { return (ctx, w, h) => drawDoor(ctx, w, h, '#B8860B', e.p.lock, 1); },
  PDoor() { return (ctx, w, h) => drawDoor(ctx, w, h, '#3949AB', 'P'); },
  NoteDoor(e) { return (ctx, w, h) => drawDoor(ctx, w, h, '#C2185B', e.p.need + '★'); },
  Key(e) { return (ctx, w, h) => { ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(4, h / 2, 3, 0, 7); ctx.stroke(); ctx.fillStyle = '#FFD54F'; ctx.fillRect(7, h / 2 - 1.5, w - 7, 3); ctx.fillRect(w - 4, h / 2 + 1, 2, 3); }; },
  PSwitch(e) { return (ctx, w, h, st, t) => { const on = (e.flags & 1); box(ctx, 0, 0, w, h, on ? '#42A5F5' : '#EF5350', '#37474F'); ctx.fillStyle = '#FFF'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P', w / 2, h / 2); }; },
  Spike(e) { return (ctx, w, h) => drawSpikes(ctx, w, h, e.dir); },
  SolidDeath() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#E5484D', '#8C1D18'); ctx.fillStyle = '#FFF'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✕', w / 2, h / 2); }; },
  Burner(e) { return (ctx, w, h, st, t) => { box(ctx, 0, h - 4, w, 4, C.metalDark); const on = (e.flags & 1); if (on) { ctx.fillStyle = '#FF7043'; ctx.beginPath(); ctx.moveTo(w / 2 - 4, h - 4); ctx.lineTo(w / 2 + 4, h - 4); ctx.lineTo(w / 2, 2); ctx.closePath(); ctx.fill(); } }; },
  BurnerRot() { return (ctx, w, h, st, t) => { DRAW.Burner()(ctx, w, h, st, t); arrow(ctx, w / 2, h - 6, e_dir(this), 3, '#FFF'); }; },
  FireBar(e) { return (ctx, w, h, st, t) => { ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate((t || 0) * (e.p.cw ? 1 : -1) * (e.p.spd || 20) * 0.03); box(ctx, -3, -3, 6, 6, '#78909C'); const n = e.p.len || 4; for (let i = 1; i <= n; i++) { ctx.beginPath(); ctx.fillStyle = '#FF7043'; ctx.arc(i * 7, 0, 4, 0, 7); ctx.fill(); } ctx.restore(); }; },
  FlameColumn() { return (ctx, w, h, st, t) => { ctx.fillStyle = 'rgba(255,120,40,.85)'; ctx.fillRect(2, 0, w - 4, h); }; },
  Lava() { return (ctx, w, h, st, t) => { ctx.fillStyle = C.lava; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,220,80,.5)'; for (let x = 2; x < w; x += 7) ctx.fillRect(x, ((t || 0) * 10 + x * 3) % Math.max(4, h - 3), 3, 2); }; },
  Poison() { return (ctx, w, h, st, t) => { ctx.fillStyle = C.poison; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(0, 0, w, 2); }; },
  Water() { return (ctx, w, h, st, t) => { ctx.fillStyle = C.water; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.moveTo(0, 2); for (let x = 0; x <= w; x += 4) ctx.lineTo(x, 2 + Math.sin((t || 0) * 2 + x / 3) * 1.5); ctx.stroke(); }; },
  Quicksand() { return (ctx, w, h) => { ctx.fillStyle = '#D7B878'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#B8954E'; for (let x = 2; x < w; x += 6) ctx.fillRect(x, h / 2, 2, 2); }; },
  Cannon(e) { return (ctx, w, h) => { ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate((e.dir === 0 ? -Math.PI / 2 : e.dir === 4 ? Math.PI / 2 : e.dir === 6 ? Math.PI : 0)); ctx.fillStyle = '#455A64'; rr(ctx, -8, -5, 16, 10, 3); ctx.fill(); ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(8, 0, 4, 0, 7); ctx.fill(); ctx.restore(); }; },
  BillLauncher(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#546E7A', '#263238'); ctx.fillStyle = '#263238'; ctx.fillRect(2, 2, w - 4, 4); arrow(ctx, w / 2, h / 2 + 2, e.dir, 4, '#FFEB3B'); }; },
  BillGen() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#546E7A', '#263238'); ctx.fillStyle = '#FFEB3B'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BILL', w / 2, h / 2 + 3); }; },
  DryBonesLauncher() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#607D8B', '#263238'); arrow(ctx, w / 2, h / 2, e.dir, 4, '#FFF'); }; },
  ChainChomp(e) { return (ctx, w, h) => { ctx.strokeStyle = '#78909C'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2, h); ctx.stroke(); ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 2, 0, 7); ctx.fill(); ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w / 2 - 2, h / 2 - 2, 2, 0, 7); ctx.fill(); }; },
  SwingVine(e) { return (ctx, w, h) => { ctx.strokeStyle = '#3FBF50'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke(); }; },
  Rope() { return (ctx, w, h) => { ctx.strokeStyle = '#A9713B'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke(); }; },
  Track() { return (ctx, w, h) => { ctx.strokeStyle = '#78909C'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(w / 2, 2); ctx.lineTo(w / 2, h - 2); ctx.stroke(); ctx.fillStyle = '#455A64'; ctx.fillRect(w / 2 - 4, 0, 8, 2); }; },
  Minecart() { return (ctx, w, h) => { box(ctx, 0, 2, w, h - 4, '#8D6E45', '#4E342E'); ctx.fillStyle = '#5D4037'; ctx.fillRect(1, h - 3, w - 2, 3); ctx.fillRect(1, 0, w - 2, 2); }; },
  SnakeBlock() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FF7043', '#E64A19'); ctx.fillStyle = '#FFF'; ctx.fillRect(3, 3, w - 6, 3); }; },
  Crate() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#A9713B', '#6E451C'); ctx.strokeStyle = '#6E451C'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke(); }; },
  QCrate() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, C.q, C.qDark); ctx.fillStyle = '#5D4037'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', w / 2, h / 2); }; },
  SkullBox() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#ECEFF1', '#546E7A'); ctx.fillStyle = '#263238'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☠', w / 2, h / 2); }; },
  DashRing() { return (ctx, w, h) => { ctx.strokeStyle = '#FFCA28'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 2, 0, 7); ctx.stroke(); }; },
  WarpBox() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, 'rgba(179,136,255,.5)', '#7E57C2'); ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = '9px sans-serif'; ctx.fillText('⇄', w / 2, h / 2 + 3); }; },
  ClearPipe() { return (ctx, w, h) => { ctx.fillStyle = 'rgba(178,235,242,.55)'; ctx.strokeStyle = '#4DD0E1'; rr(ctx, 0, 0, w, h, 4); ctx.fill(); ctx.stroke(); }; },
  IceCube() { return (ctx, w, h) => { ctx.fillStyle = 'rgba(178,235,255,.7)'; ctx.strokeStyle = '#4FA8D8'; rr(ctx, 0, 0, w, h, 2); ctx.fill(); ctx.stroke(); }; },
  OnOffSwitch(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, e.p.startRed ? '#EF5350' : '#42A5F5', '#37474F'); ctx.fillStyle = '#FFF'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ON/OFF', w / 2, h / 2); }; },
  OnOffBlock(e) { return (ctx, w, h) => { box(ctx, 0, 0, w, h, e.p.red ? '#EF5350' : '#42A5F5', '#37474F'); }; },
  Twister() { return (ctx, w, h, st, t) => { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let y = 0; y < h; y += 3) ctx.lineTo(w / 2 + Math.sin((t || 0) * 4 + y / 4 + i * 2) * (w / 2 - 1), y); ctx.stroke(); } }; },
  Geyser() { return (ctx, w, h, st, t) => { ctx.fillStyle = 'rgba(120,220,255,.7)'; ctx.fillRect(w / 2 - 3, 0, 6, h); }; },
  Bubble() { return (ctx, w, h) => { ctx.strokeStyle = '#FFF'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.stroke(); }; },
  WaterCtrl() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#4FC3F7', '#0277BD'); ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = '9px sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText('🌊', w / 2, h / 2); }; },
  LakituCloud() { return (ctx, w, h) => drawCloud(ctx, 0, 0, w, h); },
  ThrowCloud() { return (ctx, w, h) => drawCloud(ctx, 0, 0, w, h); },
  Snowball() { return (ctx, w, h) => { ctx.fillStyle = '#FFF'; ctx.strokeStyle = '#B0BEC5'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.stroke(); }; },
  SnowBlock() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#ECEFF1', '#90A4AE'); }; },
  LinkLock() { return (ctx, w, h) => { ctx.fillStyle = '#FDD835'; ctx.strokeStyle = '#A66A00'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5D4037'; ctx.fillRect(w / 2 - 1, h / 2 + 2, 2, 3); }; },
  /* --- 道具 --- */
  Coin() { return (ctx, w, h, st, t) => drawCoin(ctx, w / 2, h / 2, Math.min(w, h) / 2 - 2, t, C.coin); },
  CoinBlue() { return (ctx, w, h, st, t) => drawCoin(ctx, w / 2, h / 2, Math.min(w, h) / 2 - 2, t, '#64B5F6'); },
  CoinRed() { return (ctx, w, h, st, t) => drawCoin(ctx, w / 2, h / 2, Math.min(w, h) / 2 - 2, t, '#EF5350'); },
  CoinRing(e) { return (ctx, w, h, st, t) => { const n = e.p.n || 5; for (let i = 0; i < n; i++) { const a = i / n * 7; drawCoin(ctx, w / 2 + Math.cos(a) * w * .35, h / 2 + Math.sin(a) * h * .35, 4, t, C.coin); } }; },
  CoinRun(e) { return (ctx, w, h, st, t) => { const n = e.p.n || 5; for (let i = 0; i < n; i++) drawCoin(ctx, 6 + i * 8, h / 2 + (e.p[' arc'] ? Math.sin(i / Math.max(1, n - 1) * Math.PI) * -6 : 0), 4, t, C.coin); }; },
  Powerup(e) { return (ctx, w, h, st, t) => drawPowerup(ctx, w / 2, h / 2, Math.min(w, h) / 2, e.p.kind !== undefined ? e.p.kind : 0, t); },
  OneUp() { return (ctx, w, h, st, t) => { ctx.fillStyle = '#8BC34A'; ctx.beginPath(); ctx.ellipse(w / 2, h / 2 + 2, w / 2 - 1, h / 2 - 2, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#33691E'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1UP', w / 2, h / 2 + 1); }; },
  PowerupBox() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#F48FB1', '#880E4F'); ctx.fillStyle = '#FFF'; ctx.fillRect(w / 2 - 3, h / 2 - 4, 6, 8); }; },
  Heart() { return (ctx, w, h) => { ctx.fillStyle = '#EF5350'; const s = Math.min(w, h) / 2 - 1; ctx.beginPath(); ctx.arc(w / 2 - s / 2, h / 2 - s / 3, s / 2, 0, 7); ctx.arc(w / 2 + s / 2, h / 2 - s / 3, s / 2, 0, 7); ctx.moveTo(w / 2 - s, h / 2); ctx.lineTo(w / 2, h / 2 + s); ctx.lineTo(w / 2 + s, h / 2); ctx.closePath(); ctx.fill(); }; },
  YoshiEgg() { return (ctx, w, h) => { ctx.fillStyle = '#FFF'; ctx.strokeStyle = '#F06292'; ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 1, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#F06292'; ctx.beginPath(); ctx.arc(w / 2, h / 2 + 2, 3, 0, 7); ctx.fill(); }; },
  Yoshi() { return (ctx, w, h) => drawYoshi(ctx, w, h); },
  Shoe() { return (ctx, w, h) => { box(ctx, 1, h / 2, w - 2, h / 2 - 1, '#5D4037', '#3E2723'); ctx.fillStyle = '#8D6E45'; ctx.fillRect(1, h / 2, w - 2, 3); }; },
  PSnake() { return (ctx, w, h) => { ctx.fillStyle = '#42A5F5'; ctx.strokeStyle = '#1565C0'; rr(ctx, 0, 0, w, h, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = 'bold 8px sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText('P', w / 2, h / 2); }; },
  /* --- 敌人 --- */
  Goomba() { return (ctx, w, h) => drawGoomba(ctx, w, h, '#8D6E45'); },
  GoombaBig() { return (ctx, w, h) => drawGoomba(ctx, w, h, '#6D4C41'); },
  Goombrat() { return (ctx, w, h) => drawGoomba(ctx, w, h, '#A1887F'); },
  Goombud() { return (ctx, w, h) => { drawGoomba(ctx, w, h, '#66BB6A'); ctx.fillStyle = '#2E7D32'; ctx.fillRect(w / 2 - 4, 0, 8, 3); }; },
  BoneGoomba() { return (ctx, w, h) => drawGoomba(ctx, w, h, '#ECEFF1'); },
  Koopa() { return (ctx, w, h) => drawKoopa(ctx, w, h, C.koopa); },
  KoopaRed() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#EF5350'); },
  KoopaSpiny() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#7E57C2'); },
  ParaKoopa() { return (ctx, w, h) => { drawKoopa(ctx, w, h, '#42A5F5'); wing(ctx, 2, 2, 1); wing(ctx, w - 2, 2, -1); }; },
  HopKoopa() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#26C6DA'); },
  Mechakoopa() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#78909C'); },
  Shell(e) { return (ctx, w, h) => { ctx.fillStyle = C.shell; ctx.strokeStyle = '#A7791B'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#FFF'; ctx.fillRect(w / 2 - 3, h / 2 - 3, 6, 6); }; },
  Bobomb() { return (ctx, w, h) => { ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.arc(w / 2, h / 2 + 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#FDD835'; ctx.fillRect(w / 2 - 2, 0, 4, 4); ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w / 2 - 2, h / 2, 1.5, 0, 7); ctx.fill(); }; },
  BulletBill() { return (ctx, w, h) => { ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w / 2 - 1, h / 2 - 2, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#E53935'; ctx.fillRect(1, h / 2 - 2, 3, 4); }; },
  BanzaiBill() { return (ctx, w, h) => { ctx.fillStyle = '#263238'; rr(ctx, 0, 0, w, h, 4); ctx.fill(); ctx.fillStyle = '#E53935'; ctx.fillRect(1, h / 2 - 3, 4, 6); }; },
  Lakitu() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#FF7043'); },
  SpinyEgg() { return (ctx, w, h) => { ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); }; },
  Blooper() { return (ctx, w, h) => { ctx.fillStyle = '#283593'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); for (let i = -1; i <= 1; i++) { ctx.strokeStyle = '#283593'; ctx.beginPath(); ctx.moveTo(w / 2 + i * 3, h); ctx.lineTo(w / 2 + i * 3 + 1, h + 3); ctx.stroke(); } }; },
  CheepCheep() { return (ctx, w, h) => drawFish(ctx, w, h, '#EF5350'); },
  CheepCheepBig() { return (ctx, w, h) => drawFish(ctx, w, h, '#E53935'); },
  PorcuPuffer() { return (ctx, w, h) => { drawFish(ctx, w, h, '#FFA726'); ctx.strokeStyle = '#E65100'; for (let i = 0; i < 6; i++) { const a = i / 6 * 7; ctx.beginPath(); ctx.moveTo(w / 2 + Math.cos(a) * 5, h / 2 + Math.sin(a) * 5); ctx.lineTo(w / 2 + Math.cos(a) * 8, h / 2 + Math.sin(a) * 8); ctx.stroke(); } }; },
  FishBone() { return (ctx, w, h) => drawFish(ctx, w, h, '#ECEFF1'); },
  FishBoneBig() { return (ctx, w, h) => drawFish(ctx, w, h, '#CFD8DC'); },
  Piranha() { return (ctx, w, h) => drawPiranha(ctx, w, h); },
  PiranhaPipe() { return (ctx, w, h) => { drawPipe(ctx, 0, h - G, w, G, 1); drawPiranha(ctx, w, h - G); }; },
  FirePiranha() { return (ctx, w, h) => { drawPiranha(ctx, w, h); ctx.fillStyle = '#FF7043'; ctx.beginPath(); ctx.arc(w / 2, 2, 3, 0, 7); ctx.fill(); }; },
  PiranhaSun() { return (ctx, w, h) => { drawPiranha(ctx, w, h); ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 1.5; for (let i = 0; i < 8; i++) { const a = i / 8 * 7; ctx.beginPath(); ctx.moveTo(w / 2 + Math.cos(a) * 6, h / 2 + Math.sin(a) * 6); ctx.lineTo(w / 2 + Math.cos(a) * 10, h / 2 + Math.sin(a) * 10); ctx.stroke(); } }; },
  PiranhaCreeper() { return (ctx, w, h) => drawPiranha(ctx, w, h); },
  BonePiranha() { return (ctx, w, h) => { drawPiranha(ctx, w, h); }; },
  HammerBro() { return (ctx, w, h) => drawBro(ctx, w, h, '#5C6BC0'); },
  BoomerangBro() { return (ctx, w, h) => drawBro(ctx, w, h, '#26A69A'); },
  FireBro() { return (ctx, w, h) => drawBro(ctx, w, h, '#EF5350'); },
  SledgeBro() { return (ctx, w, h) => drawBro(ctx, w, h, '#8D6E63'); },
  BuzzyBeetle() { return (ctx, w, h) => drawBeetle(ctx, w, h, '#42A5F5'); },
  SpikeTop() { return (ctx, w, h) => { drawBeetle(ctx, w, h, '#7E57C2'); ctx.fillStyle = '#311B92'; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2 + 3, 4); ctx.lineTo(w / 2 - 3, 4); ctx.closePath(); ctx.fill(); }; },
  SnowBuzzy() { return (ctx, w, h) => drawBeetle(ctx, w, h, '#B3E5FC'); },
  DryBones() { return (ctx, w, h) => drawDryBones(ctx, w, h); },
  DryBonesBig() { return (ctx, w, h) => drawDryBones(ctx, w, h); },
  BoneFish() { return (ctx, w, h) => drawFish(ctx, w, h, '#B0BEC5'); },
  Thwomp() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#78909C', '#37474F'); ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.moveTo(3, h); ctx.lineTo(w * .3, h - 4); ctx.lineTo(w * .7, h - 4); ctx.lineTo(w - 3, h); ctx.closePath(); ctx.fill(); eyes(ctx, w * .35, h * .4, w * .3); }; },
  Whomp() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#A1887F', '#5D4037'); eyes(ctx, w * .3, h * .3, w * .4); }; },
  MontyMole() { return (ctx, w, h) => { ctx.fillStyle = '#795548'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w / 2, h / 2 + 3, 2, 0, 7); ctx.fill(); }; },
  Anty() { return (ctx, w, h) => { ctx.fillStyle = '#8D6E63'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); }; },
  Swoop() { return (ctx, w, h) => { ctx.fillStyle = '#5C6BC0'; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, h); ctx.lineTo(w / 2, 0); ctx.closePath(); ctx.fill(); eyes(ctx, w * .35, h * .5, w * .3); }; },
  Boo() { return (ctx, w, h) => drawBoo(ctx, w, h, C.ghost); },
  BigBoo() { return (ctx, w, h) => drawBoo(ctx, w, h, 'rgba(200,220,255,.85)'); },
  Peepa() { return (ctx, w, h) => drawBoo(ctx, w, h, 'rgba(255,235,120,.8)'); },
  Isotherm() { return (ctx, w, h) => drawBoo(ctx, w, h, 'rgba(255,120,60,.85)'); },
  Podoboo() { return (ctx, w, h) => { ctx.fillStyle = '#FF7043'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#FFEB3B'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 2, 0, 7); ctx.fill(); }; },
  LavaBubble() { return (ctx, w, h) => { ctx.fillStyle = '#FF9800'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); }; },
  Wiggler() { return (ctx, w, h) => { ctx.fillStyle = '#FDD835'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#E53935'; ctx.beginPath(); ctx.arc(w / 2, h / 2 - 2, 2, 0, 7); ctx.fill(); }; },
  Crowber() { return (ctx, w, h) => { ctx.fillStyle = '#37474F'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); ctx.fillStyle = '#FFB300'; ctx.beginPath(); ctx.moveTo(w / 2 - 2, h / 2 + 2); ctx.lineTo(w / 2 + 2, h / 2 + 2); ctx.lineTo(w / 2, h / 2 + 5); ctx.closePath(); ctx.fill(); }; },
  RockyWrench() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#A1887F'); },
  Skewer() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#90A4AE'); },
  UproarPlant() { return (ctx, w, h) => drawPiranha(ctx, w, h); },
  Flaptor() { return (ctx, w, h) => drawBird(ctx, w, h, '#8D6E63'); },
  SpikeBall() { return (ctx, w, h) => { ctx.fillStyle = '#546E7A'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); for (let i = 0; i < 8; i++) { const a = i / 8 * 7; ctx.fillStyle = '#B0BEC5'; ctx.beginPath(); ctx.moveTo(w / 2 + Math.cos(a) * 4, h / 2 + Math.sin(a) * 4); ctx.lineTo(w / 2 + Math.cos(a) * 7, h / 2 + Math.sin(a) * 7); ctx.lineTo(w / 2 + Math.cos(a + .2) * 4, h / 2 + Math.sin(a + .2) * 4); ctx.closePath(); ctx.fill(); } }; },
  Bully() { return (ctx, w, h) => drawBully(ctx, w, h); },
  BigBully() { return (ctx, w, h) => drawBully(ctx, w, h); },
  Bumpty() { return (ctx, w, h) => { ctx.fillStyle = '#ECEFF1'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill(); eyes(ctx, w * .35, h * .4, w * .3); }; },
  CharginChuck() { return (ctx, w, h) => { ctx.fillStyle = '#FF7043'; rr(ctx, 0, 0, w, h, 3); ctx.fill(); eyes(ctx, w * .3, h * .3, w * .4); }; },
  Cow() { return (ctx, w, h) => { ctx.fillStyle = '#FFF'; rr(ctx, 0, 0, w, h, 3); ctx.fill(); ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .3, h * .4, 2, 0, 7); ctx.arc(w * .7, h * .4, 2, 0, 7); ctx.fill(); ctx.fillStyle = '#F48FB1'; ctx.beginPath(); ctx.arc(w / 2, h * .6, 3, 0, 7); ctx.fill(); }; },
  /* --- 其他 --- */
  Cactus() { return (ctx, w, h) => { ctx.fillStyle = '#2E7D32'; rr(ctx, w / 2 - 3, 0, 6, h, 3); ctx.fill(); ctx.fillRect(0, h * .4, w, 3); }; },
  Sign(e) { return (ctx, w, h) => { ctx.fillStyle = '#8D6E45'; ctx.fillRect(w / 2 - 1, h / 2, 2, h / 2); box(ctx, 0, 0, w, h / 2, '#A9713B', '#6E451C'); ctx.fillStyle = '#FFF'; ctx.fillRect(2, h / 4 - 3, w - 4, 2); }; },
  Checkpoint() { return (ctx, w, h) => { ctx.fillStyle = '#B0BEC5'; ctx.fillRect(w / 2 - 1, 0, 2, h); ctx.fillStyle = '#EF5350'; ctx.beginPath(); ctx.moveTo(w / 2 + 1, 2); ctx.lineTo(w, 5); ctx.lineTo(w / 2 + 1, 8); ctx.closePath(); ctx.fill(); }; },
  Goal() { return (ctx, w, h) => drawGoal(ctx, w, h); },
  GoalTape() { return (ctx, w, h) => { ctx.fillStyle = '#B0BEC5'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#42A5F5'; ctx.fillRect(0, 0, w, 6); ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = '8px sans-serif'; ctx.fillText('打卡', w / 2, h - 6); }; },
  Start() { return (ctx, w, h) => { box(ctx, 0, h - 4, w, 4, '#8D6E45', '#5D4037'); duckHead(ctx, w / 2, h - 10, 1, { hat: '#E53935' }); }; },
  GoalCastle() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#B0BEC5', '#546E7A'); ctx.fillStyle = '#E53935'; ctx.fillRect(w / 2 - 8, h * .4, 16, h * .6); ctx.fillStyle = '#FFD54F'; for (let i = 0; i < 3; i++) ctx.fillRect(4 + i * 10, h * .3, 4, 4); }; },
  Axe() { return (ctx, w, h) => { ctx.strokeStyle = '#78909C'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h - 4); ctx.stroke(); ctx.strokeStyle = '#ECEFF1'; ctx.beginPath(); ctx.arc(w / 2, h - 6, 4, 0, 5); ctx.stroke(); }; },
  Decor() { return (ctx, w, h, st, t, e) => drawDecor(ctx, w, h, e); },
  TrackEnd() { return (ctx, w, h) => { box(ctx, 0, 0, w, h, '#FF7043', '#E64A19'); }; },
  WarpArea() { return (ctx, w, h) => { ctx.strokeStyle = '#7E57C2'; ctx.setLineDash([3, 2]); ctx.strokeRect(1, 1, w - 2, h - 2); ctx.setLineDash([]); ctx.fillStyle = '#7E57C2'; ctx.font = '8px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('副区', w / 2, h / 2 + 3); }; },
  /* --- Boss --- */
  Bowser() { return (ctx, w, h) => drawBowser(ctx, w, h, '#4CAF50'); },
  MechakoopaBoss() { return (ctx, w, h) => drawBowser(ctx, w, h, '#78909C'); },
  BrickBowser() { return (ctx, w, h) => drawBowser(ctx, w, h, '#E53935'); },
  Koopaling() { return (ctx, w, h) => drawKoopa(ctx, w, h, '#FF7043'); },
  BowserJr() { return (ctx, w, h) => drawBowser(ctx, w, h, '#42A5F5'); },
  BoomBoom() { return (ctx, w, h) => drawBully(ctx, w, h); },
  PomPom() { return (ctx, w, h) => drawBully(ctx, w, h); },
};

/* 缓存：实体 → 绘制函数 */
const cache = new WeakMap();
function drawEntity(ctx, e, cam, style, t) {
  const part = e.part || getPart(e.typeIdx);
  if (!part) return;
  let fn = cache.get(e);
  if (fn === undefined) {
    const mk = DRAW[part.behavior] || DRAW[part.id];
    fn = mk ? mk(e) : null;
    cache.set(e, fn);
  }
  ctx.save();
  ctx.translate(e.x, e.y);
  if (fn) fn(ctx, e.w * G, e.h * G, style, t || 0, e);
  else { ctx.fillStyle = '#888'; ctx.fillRect(0, 0, e.w * G, e.h * G); }
  ctx.restore();
}

/* ============ 基础图元 ============ */
function drawGround(ctx, x, y, w, h, st, e) {
  const top = shade(st, '#59C23D');
  box(ctx, x, y, w, h, shade(st, '#C8722E'), shade(st, '#8A4B15'));
  ctx.fillStyle = top; ctx.fillRect(x, y, w, 3);
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  for (let bx = x + 4; bx < x + w - 2; bx += 8) ctx.fillRect(bx, y + 6, 1, 3);
  for (let bx = x + 8; bx < x + w - 2; bx += 8) ctx.fillRect(bx, y + h / 2 + 2, 1, 3);
}
function drawPipe(ctx, x, y, w, h, hh) {
  const lip = Math.max(4, w * 0.18);
  box(ctx, x, y + lip, w, h - lip, C.pipe, C.pipeDark);
  box(ctx, x - 1, y, w + 2, lip, C.pipeLite, C.pipeDark);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 2, y + lip + 1, 2, h - lip - 2);
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(x + w - 4, y + lip + 1, 2, h - lip - 2);
}
function drawPipeH(ctx, x, y, w, h) {
  const lip = Math.max(4, h * 0.18);
  box(ctx, x, y, w - lip, h, C.pipe, C.pipeDark);
  box(ctx, w - lip - 1, y - 1, lip + 2, h + 2, C.pipeLite, C.pipeDark);
}
function drawCloud(ctx, x, y, w, h) {
  ctx.fillStyle = '#FFF'; ctx.strokeStyle = '#B0BEC5';
  rr(ctx, x, y + h * .35, w, h * .6, 4); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w * .3, y + h * .4, h * .32, 0, 7); ctx.arc(x + w * .62, y + h * .36, h * .38, 0, 7); ctx.fill(); ctx.stroke();
}
function drawLift(ctx, w, h, k) {
  const col = k === 'd' ? '#FF8A65' : k === 'o' ? '#9575CD' : k === 's' ? '#4DB6AC' : '#FFB74D';
  box(ctx, 0, 0, w, h, col, '#6D4C41');
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(1, 1, w - 2, 2);
  const ico = { v: '↕', h: '↔', c: '◌', t: '∿', d: '↓', o: '⇒', s: '⚖' }[k] || '';
  ctx.fillStyle = '#5D4037'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '9px sans-serif'; ctx.fillText(ico, w / 2, h / 2);
  bolts(ctx, w, h);
}
function bolts(ctx, w, h) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(2, 2, 1.5, 1.5); ctx.fillRect(w - 3.5, 2, 1.5, 1.5); ctx.fillRect(2, h - 3.5, 1.5, 1.5); ctx.fillRect(w - 3.5, h - 3.5, 1.5, 1.5); }
function drawCoin(ctx, cx, cy, r, t, col) {
  const s = Math.abs(Math.cos(((t || 0) * 3 + cx * 0.05)));
  ctx.save(); ctx.translate(cx, cy); ctx.scale(Math.max(0.15, s), 1);
  ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-r * .3, -r * .6, r * .25, r * 1.2);
  ctx.restore();
}
function drawPowerup(ctx, cx, cy, r, kind, t) {
  const bob = Math.sin((t || 0) * 4) * 1.5;
  ctx.save(); ctx.translate(cx, cy + bob);
  const K = ['🍄', '🔥', '🍃', '☁', '🌀', '🌰', '⭐', '⭐', '💰', '☠', '🔔', '✏', '🧱', '💎', '🐥', '↺', '🔨', '⚪', '❄', '💲'];
  const col = ['#EF5350', '#FF7043', '#66BB6A', '#ECEFF1', '#42A5F5', '#A1887F', '#FFD54F', '#FFD54F', '#FFCA28', '#8E24AA', '#FFB300', '#26C6DA', '#C8722E', '#26C6DA', '#FFF59D', '#B0BEC5', '#8D6E63', '#E3F2FD', '#B3E5FC', '#FFD54F'][kind] || '#FFF';
  ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 7); ctx.fill(); ctx.stroke();
  ctx.font = `${r}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (kind === 0) { ctx.fillStyle = '#FFF'; ctx.fillRect(-r * .5, -r * .2, r, r * .7); ctx.fillStyle = '#EF5350'; ctx.beginPath(); ctx.arc(-r * .3, -r * .35, r * .3, 0, 7); ctx.arc(r * .3, -r * .35, r * .3, 0, 7); ctx.fill(); }
  else ctx.fillText(K[kind] || '?', 0, 1);
  ctx.restore();
}
function drawGoomba(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(w / 2, h / 2 + 2, w / 2 - 1, h / 2 - 2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w * .38, h * .4, 2.2, 0, 7); ctx.arc(w * .62, h * .4, 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .38, h * .42, 1, 0, 7); ctx.arc(w * .62, h * .42, 1, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5D4037'; ctx.beginPath(); ctx.moveTo(w * .2, h * .75); ctx.lineTo(w * .8, h * .75); ctx.stroke();
}
function drawKoopa(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(w / 2, h * .6, w / 2 - 2, h * .35, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w / 2, h * .3, w * .28, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .45, h * .27, 1, 0, 7); ctx.arc(w * .58, h * .27, 1, 0, 7); ctx.fill();
  ctx.fillStyle = C.shell; ctx.beginPath(); ctx.arc(w / 2, h * .62, w * .22, 0, 7); ctx.fill();
}
function drawFish(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(w * .5, h * .55, w * .4, h * .38, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w * .15, h * .5); ctx.lineTo(0, h * .2); ctx.lineTo(w * .3, h * .4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w * .6, h * .45, 1.8, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .62, h * .45, 1, 0, 7); ctx.fill();
}
function drawPiranha(ctx, w, h) {
  ctx.fillStyle = '#EF5350'; ctx.beginPath(); ctx.arc(w / 2, h * .55, w * .4, 0, 7); ctx.fill();
  ctx.fillStyle = '#FDD835'; for (let i = 0; i < 3; i++) ctx.fillRect(w * .3 + i * w * .16, h * .2, 2, h * .3);
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w * .4, h * .5, 2, 0, 7); ctx.arc(w * .6, h * .5, 2, 0, 7); ctx.fill();
}
function drawBro(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.fillRect(w * .2, h * .3, w * .6, h * .55);
  ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w / 2, h * .25, w * .25, 0, 7); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w / 2, h * .15, w * .2, Math.PI, 0); ctx.fill();
  eyes(ctx, w * .4, h * .22, w * .2);
}
function drawBeetle(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w / 2, h * .55, w * .4, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w / 2, h * .55, w * .22, 0, 7); ctx.fill();
  eyes(ctx, w * .42, h * .5, w * .16);
}
function drawDryBones(ctx, w, h) {
  ctx.strokeStyle = '#ECEFF1'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(w / 2, h * .3, w * .22, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w / 2, h * .52); ctx.lineTo(w / 2, h * .75); ctx.stroke();
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(w * .35, h * .58 + i * 3); ctx.lineTo(w * .65, h * .58 + i * 3); ctx.stroke(); }
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .44, h * .28, 1.2, 0, 7); ctx.arc(w * .56, h * .28, 1.2, 0, 7); ctx.fill();
}
function drawBoo(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(w / 2, h * .5, Math.min(w, h) * .45, 0, 7);
  for (let i = 0; i <= 3; i++) ctx.lineTo(w / 2 - 3 + i * 2, h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .4, h * .45, 1.6, 0, 7); ctx.arc(w * .6, h * .45, 1.6, 0, 7); ctx.fill();
}
function drawBully(ctx, w, h) {
  ctx.fillStyle = '#B0BEC5'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, 7); ctx.fill();
  ctx.strokeStyle = '#37474F'; ctx.beginPath(); ctx.arc(w * .3, h * .35, 3, 0, 3); ctx.arc(w * .7, h * .35, 3, 0, 3); ctx.stroke();
  ctx.fillStyle = '#E53935'; ctx.beginPath(); ctx.arc(w / 2, h * .6, 2, 0, 7); ctx.fill();
}
function drawBird(ctx, w, h, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(w / 2, h * .55, w * .35, h * .4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFB300'; ctx.beginPath(); ctx.moveTo(w * .5, h * .6); ctx.lineTo(w * .8, h * .65); ctx.lineTo(w * .5, h * .75); ctx.closePath(); ctx.fill();
  eyes(ctx, w * .4, h * .4, w * .2);
}
function drawYoshi(ctx, w, h) {
  ctx.fillStyle = '#66BB6A'; rr(ctx, 2, h * .3, w - 4, h * .5, 4); ctx.fill();
  ctx.beginPath(); ctx.arc(w * .7, h * .35, w * .25, 0, 7); ctx.fill();
  ctx.fillStyle = '#EF5350'; ctx.fillRect(w * .5, h * .2, 4, 3);
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(w * .78, h * .3, 2.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .8, h * .3, 1.2, 0, 7); ctx.fill();
}
function drawBowser(ctx, w, h, col) {
  ctx.fillStyle = col; rr(ctx, 2, h * .25, w - 4, h * .6, 5); ctx.fill();
  ctx.beginPath(); ctx.arc(w * .68, h * .3, w * .22, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFE0B2'; ctx.beginPath(); ctx.arc(w * .74, h * .34, w * .14, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .78, h * .3, 1.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#FDD835'; for (let i = 0; i < 3; i++) ctx.fillRect(w * .2 + i * 4, h * .18, 2, 3);
  ctx.strokeStyle = '#E53935'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w * .6, h * .4); ctx.lineTo(w * .95, h * .38); ctx.stroke();
}
function drawGoal(ctx, w, h) {
  ctx.fillStyle = '#B0BEC5'; ctx.fillRect(w / 2 - 1, 0, 2, h);
  ctx.fillStyle = '#EF5350'; ctx.beginPath(); ctx.moveTo(w / 2 + 1, 2); ctx.lineTo(w, 6); ctx.lineTo(w / 2 + 1, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFD54F'; ctx.beginPath(); ctx.arc(w / 2, h - 4, 3, 0, 7); ctx.fill();
  duckHead(ctx, w / 2, h - 10, 0.7, { hat: '#E53935' });
}
function drawDoor(ctx, w, h, col, label, lock) {
  box(ctx, 0, 0, w, h, col, '#4E342E');
  ctx.strokeStyle = '#4E342E'; ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.fillStyle = '#FFD54F'; ctx.beginPath(); ctx.arc(w - 5, h / 2, 1.5, 0, 7); ctx.fill();
  if (lock) { ctx.fillStyle = '#5D4037'; ctx.fillRect(w / 2 - 2, h / 2 - 4, 4, 5); ctx.fillRect(w / 2 - 3, h / 2 - 1, 6, 4); }
  if (label !== undefined) { ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.font = 'bold 8px sans-serif'; ctx.fillText(String(label), w / 2, h * .35); }
}
function drawSpikes(ctx, w, h, dir) {
  ctx.fillStyle = '#B0BEC5'; ctx.strokeStyle = '#546E7A';
  const n = Math.max(1, Math.floor(w / G));
  for (let i = 0; i < n; i++) {
    const cx = w * (i + .5) / n;
    ctx.beginPath();
    if (dir === 4) { ctx.moveTo(cx - 4, h); ctx.lineTo(cx + 4, h); ctx.lineTo(cx, h - 7); }
    else { ctx.moveTo(cx - 4, 0); ctx.lineTo(cx + 4, 0); ctx.lineTo(cx, 7); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
function drawCloudShape(ctx, w, h) { drawCloud(ctx, 0, 0, w, h); }
function wing(ctx, x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, 1); ctx.fillStyle = '#FFF'; ctx.strokeStyle = '#B0BEC5'; ctx.beginPath(); ctx.ellipse(-3, 0, 3, 2, -0.5, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
function leaf(ctx, x, y, s) { ctx.fillStyle = '#66BB6A'; ctx.beginPath(); ctx.ellipse(x + s * 2, y, 2.5, 1.5, s * 0.5, 0, 7); ctx.fill(); }
function arrow(ctx, cx, cy, dir, r, col) {
  const a = { 0: -Math.PI / 2, 2: 0, 4: Math.PI / 2, 6: Math.PI }[dir] !== undefined ? { 0: -Math.PI / 2, 2: 0, 4: Math.PI / 2, 6: Math.PI }[dir] : 0;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
  ctx.fillStyle = col || '#FFF'; ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * .6, r * .6); ctx.lineTo(-r * .6, -r * .6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function eyes(ctx, cx, cy, w) {
  ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(cx - w * .2, cy, w * .18, 0, 7); ctx.arc(cx + w * .2, cy, w * .18, 0, 7); ctx.fill();
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(cx - w * .18, cy, w * .09, 0, 7); ctx.arc(cx + w * .22, cy, w * .09, 0, 7); ctx.fill();
}
function drawDecor(ctx, w, h, e) {
  const id = e.type;
  if (id === 'sun') { ctx.fillStyle = '#FFD54F'; ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 2, 0, 7); ctx.fill(); }
  else if (id === 'cloud_decor') drawCloud(ctx, 0, 0, w, h);
  else if (id === 'bush') { ctx.fillStyle = '#66BB6A'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(w * (i + .5) / 3, h * .6, h * .4, 0, 7); ctx.fill(); } }
  else if (id === 'tree') { ctx.fillStyle = '#8D6E45'; ctx.fillRect(w / 2 - 2, h * .5, 4, h * .5); ctx.fillStyle = '#43A047'; ctx.beginPath(); ctx.arc(w / 2, h * .35, w * .4, 0, 7); ctx.fill(); }
  else if (id === 'hill') { ctx.fillStyle = '#7CB342'; ctx.beginPath(); ctx.ellipse(w / 2, h, w / 2, h, 0, Math.PI, 0); ctx.fill(); }
  else if (id === 'fence_decor') { ctx.strokeStyle = '#A9713B'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, h * .4); ctx.lineTo(w, h * .4); ctx.moveTo(0, h * .7); ctx.lineTo(w, h * .7); ctx.stroke(); for (let x = 2; x < w; x += 6) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); } }
  else if (id === 'door_decor') drawDoor(ctx, w, h, '#6E451C', undefined);
  else if (id === 'window') { box(ctx, 0, 0, w, h, '#B3E5FC', '#546E7A'); ctx.strokeStyle = '#546E7A'; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke(); }
  else if (id === 'chain_decor') { ctx.strokeStyle = '#78909C'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke(); for (let y = 2; y < h; y += 4) { ctx.beginPath(); ctx.ellipse(w / 2, y, 3, 1.5, 0, 0, 7); ctx.stroke(); } }
  else if (id === 'crystal') { ctx.fillStyle = '#4DD0E1'; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w, h * .6); ctx.lineTo(w / 2, h); ctx.lineTo(0, h * .6); ctx.closePath(); ctx.fill(); }
  else if (id === 'note') { ctx.fillStyle = '#FFF'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('♪', w / 2, h / 2 + 3); }
  else if (id === 'skull_decor') { ctx.fillStyle = '#ECEFF1'; ctx.beginPath(); ctx.arc(w / 2, h * .45, w * .35, 0, 7); ctx.fill(); ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(w * .4, h * .4, 1.5, 0, 7); ctx.arc(w * .6, h * .4, 1.5, 0, 7); ctx.fill(); }
}
function shade(theme, hex) {
  if (!theme || !theme.tint) return hex;
  return theme.tint(hex);
}
function e_dir(e) { return e.dir; }

/* 玩家（鸭子打工人）绘制 */
function drawPlayer(ctx, p, t) {
  const f = p.form;
  const W = FORMS_W[f] || 15, H = FORMS_H[f] || 26;
  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y));
  if (p.face < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  if (p.invuln > 0 && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.45;
  /* 鞋 */
  if (p.shoe) { ctx.fillStyle = '#5D4037'; ctx.fillRect(0, H - 4, W, 4); }
  /* 身体 */
  const big = H > 16;
  ctx.fillStyle = p.power === 'fire' ? '#FF7043' : p.power === 'ice' ? '#4FC3F7' : p.power === 'cat' ? '#FDD835' : p.power === 'prop' ? '#66BB6A' : C.duck;
  if (big) {
    ctx.fillStyle = p.pants || '#2E7D32';
    ctx.fillRect(1, H - 8, W - 2, 6);
    ctx.fillStyle = p.shirt || '#FF7043';
    ctx.fillRect(2, H - 16, W - 4, 8);
  }
  ctx.fillStyle = C.duck;
  ctx.beginPath(); ctx.arc(W / 2, big ? H - 18 : H - 6, big ? 5 : 4.5, 0, 7); ctx.fill();
  ctx.strokeStyle = C.duckDark; ctx.lineWidth = 0.7; ctx.stroke();
  /* 嘴 */
  ctx.fillStyle = C.beak; ctx.fillRect(W / 2 + 1, (big ? H - 19 : H - 7), 5, 2.5);
  /* 眼 */
  ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.arc(W / 2 + 2, big ? H - 20 : H - 8, 1.1, 0, 7); ctx.fill();
  /* 帽 */
  ctx.fillStyle = p.hat || '#E53935';
  ctx.beginPath(); ctx.arc(W / 2, big ? H - 23 : H - 11, 4.4, Math.PI, 0); ctx.fill();
  ctx.fillRect(W / 2 - 5, big ? H - 23 : H - 11, 7, 1.4);
  /* 形态附件 */
  if (p.power === 'prop' && !p.spin) { ctx.fillStyle = '#FFF'; ctx.fillRect(W / 2 - 1, big ? H - 32 : H - 20, 2, 6); ctx.beginPath(); ctx.ellipse(W / 2, big ? H - 33 : H - 21, 4, 1.5, p.spinPhase || 0, 0, 7); ctx.fill(); }
  if (p.power === 'cat' || p.power === 'leaf') { ctx.strokeStyle = '#FDD835'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W - 2, H - 6); ctx.quadraticCurveTo(W + 4, H - 10, W, H - 14); ctx.stroke(); }
  if (p.spin) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(W / 2, H / 2, H * .6, 0, 7); ctx.stroke(); }
  if (p.cape) { ctx.fillStyle = '#E53935'; ctx.beginPath(); ctx.moveTo(0, H - 14); ctx.lineTo(-6, H - 8); ctx.lineTo(0, H - 4); ctx.closePath(); ctx.fill(); }
  if (p.holding) { ctx.fillStyle = '#A9713B'; ctx.fillRect(W / 2 + 3, H - 12, 6, 6); }
  ctx.restore();
}
const FORMS_W = { small: 13, big: 15, fire: 15, leaf: 15, prop: 15, acorn: 15, cat: 15, hammer: 15, mini: 9, shoe: 17 };
const FORMS_H = { small: 14, big: 26, fire: 26, leaf: 26, prop: 26, acorn: 26, cat: 26, hammer: 26, mini: 9, shoe: 28 };

module.exports = { drawEntity, drawPlayer, duckHead, C, G, rr, box, arrow, shade };
};
__M["js/styles/physics"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 四套风格的物理手感表 + 实体基类
 * ---------------------------------------------------------
 * 数值单位：格 = 20px，秒。这里对齐的是"手感曲线"而非逐帧复制。
 * 差异重点：
 *   NSMBU 惯性最重、有踢墙跳/屁股压地/旋转跳缓降
 *   SMB1  空中横向几乎不可控、跳跃弧线固定、惯性最大
 *   SMB3  有尾扫与飞行槽，滑铲
 *   SMW   最灵敏，旋转跳可踩刺、可抛投，滞空好
 * ======================================================= */
'use strict';

const { clamp, sign, V, AABB, damp } = __r("js/core/util");

const G = 20; // 1格=20px 基准

const STYLES = {
  smb1: {
    id: 'smb1', name: '超弟1', bit: 1,
    runSpeed: 5.6 * G, maxSpeed: 5.6 * G, accel: 26 * G, decel: 34 * G, fric: 20 * G,
    airAccel: 5 * G, airMax: 5.4 * G, turnBoost: 0,
    jumpHold: 12 * G, jumpCut: 0.45, jumpVel: 11.5 * G, grav: 62 * G, fallGrav: 88 * G, maxFall: 17 * G,
    slide: false, wallJump: false, wallSlide: false, groundPound: false, spinJump: false,
    tailAttack: false, capeFloat: false, wallKickCorner: false,
    swimAccel: 30, swimMax: 4.2 * G, jumpBuffer: 6, coyote: 5,
    shellToss: false, kickShell: false, holdRun: true,
  },
  smb3: {
    id: 'smb3', name: '超弟3', bit: 2,
    runSpeed: 6.4 * G, maxSpeed: 7.0 * G, accel: 34 * G, decel: 40 * G, fric: 24 * G,
    airAccel: 14 * G, airMax: 6.6 * G, turnBoost: 2.2 * G,
    jumpHold: 13 * G, jumpCut: 0.42, jumpVel: 12.2 * G, grav: 60 * G, fallGrav: 84 * G, maxFall: 17 * G,
    slide: true, wallJump: false, wallSlide: false, groundPound: false, spinJump: false,
    tailAttack: true, capeFloat: false, wallKickCorner: false,
    swimAccel: 34, swimMax: 4.6 * G, jumpBuffer: 7, coyote: 6,
    shellToss: true, kickShell: true, holdRun: true, flightGauge: true,
  },
  smw: {
    id: 'smw', name: '超世界', bit: 4,
    runSpeed: 7.0 * G, maxSpeed: 8.0 * G, accel: 40 * G, decel: 46 * G, fric: 26 * G,
    airAccel: 22 * G, airMax: 7.6 * G, turnBoost: 3.0 * G,
    jumpHold: 14 * G, jumpCut: 0.4, jumpVel: 12.8 * G, grav: 58 * G, fallGrav: 80 * G, maxFall: 18 * G,
    slide: true, wallJump: false, wallSlide: false, groundPound: false, spinJump: true,
    tailAttack: false, capeFloat: true, wallKickCorner: false,
    swimAccel: 38, swimMax: 5.0 * G, jumpBuffer: 8, coyote: 7,
    shellToss: true, kickShell: true, holdRun: true,
  },
  nsmbu: {
    id: 'nsmbu', name: '新超U', bit: 8,
    runSpeed: 7.6 * G, maxSpeed: 9.2 * G, accel: 44 * G, decel: 50 * G, fric: 28 * G,
    airAccel: 26 * G, airMax: 8.4 * G, turnBoost: 3.6 * G,
    jumpHold: 15 * G, jumpCut: 0.38, jumpVel: 13.4 * G, grav: 56 * G, fallGrav: 78 * G, maxFall: 19 * G,
    slide: true, wallJump: true, wallSlide: true, groundPound: true, spinJump: true,
    tailAttack: true, capeFloat: true, wallKickCorner: true,
    swimAccel: 40, swimMax: 5.2 * G, jumpBuffer: 9, coyote: 8,
    shellToss: true, kickShell: true, holdRun: true, flightGauge: true,
  },
};
const STYLE_ORDER = ['nsmbu', 'smw', 'smb3', 'smb1'];

/* 鸭子形态参数（体型影响碰撞盒与能力） */
const FORMS = {
  small: { w: 13, h: 14, runMul: 1.0, jumpMul: 1.0, canSpin: false, canTail: false, canCape: false, name: '小鸭' },
  big: { w: 15, h: 26, runMul: 1.0, jumpMul: 1.0, canSpin: true, canTail: true, canCape: true, name: '大鸭' },
  fire: { w: 15, h: 26, runMul: 1.0, jumpMul: 1.0, canSpin: true, canTail: false, canCape: false, name: '火鸭' },
  leaf: { w: 15, h: 26, runMul: 0.95, jumpMul: 1.02, canSpin: true, canTail: true, canCape: false, name: '叶子鸭' },
  prop: { w: 15, h: 26, runMul: 0.95, jumpMul: 0.95, canSpin: true, canTail: false, canCape: false, name: '螺旋桨鸭' },
  acorn: { w: 15, h: 26, runMul: 0.95, jumpMul: 1.0, canSpin: true, canTail: true, canCape: false, name: '橡果鸭' },
  cat: { w: 15, h: 26, runMul: 1.0, jumpMul: 0.96, canSpin: true, canTail: false, canCape: false, name: '猫鸭' },
  hammer: { w: 15, h: 26, runMul: 0.92, jumpMul: 1.0, canSpin: false, canTail: false, canCape: false, name: '锤鸭' },
  mini: { w: 9, h: 9, runMul: 1.25, jumpMul: 1.1, canSpin: false, canTail: false, canCape: false, name: '迷你鸭' },
  shoe: { w: 17, h: 28, runMul: 0.9, jumpMul: 1.05, canSpin: false, canTail: false, canCape: false, name: '靴鸭' },
};

/* ============ 实体基类 ============ */
let ENT_ID = 1;
class Entity {
  constructor(x, y, part, obj) {
    this.eid = ENT_ID++;
    this.part = part;
    this.type = part.id;
    this.px = x; this.py = y;         // 格子坐标（左上角）
    this.w = (obj && obj.w) || (part.size && part.size[0]) || 1;
    this.h = (obj && obj.h) || (part.size && part.size[1]) || 1;
    this.f = (obj && obj.f) || 0;
    this.dir = (obj && obj.d !== undefined) ? obj.d : (part.args && part.args.dir !== undefined ? part.args.dir : 2);
    this.dir = (obj && obj.d !== undefined) ? obj.d : (part.args && part.args.dir !== undefined ? part.args.dir : 2);
    this.x = x * G; this.y = y * G;
    this.vx = 0; this.vy = 0;
    this.dead = false;
    this.active = true;
    this.t = 0;
    this.flags = 0;
    this.layer = 0;
    this.region = null;
    this.ref = obj || null;
    this.solid = part.solid || 'none';
    this.z = 0;
  }
  get rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  setPos(px, py) { this.px = px; this.py = py; this.x = px * G; this.y = py * G; }
  /* 生命周期 */
  init(world) { this.world = world; }
  update(dt, world) { this.t += dt; }
  draw(ctx, cam, style) { }
  /* 碰撞回调 */
  onPlayerTouch(player, world) { }
  onPlayerSide(player, world, side) { }
  onPlayerStand(player, world) { }
  onHit(player, world, fromBelow) { }
  onStamp(player, world) { }         // 踩踏
  onPowerHit(world) { }              // 被火花/龟壳等击中
  onPSwitch(world, on) { }
  /* 序列化回写 */
  toObj() {
    const o = { t: this.typeIdx !== undefined ? this.typeIdx : 0, x: this.px, y: this.py, w: this.w, h: this.h, f: this.f, d: this.dir, p: {} };
    const def = this.part;
    for (const k in this.p) {
      const d = (def.attrs || []).find((a) => a.k === k);
      if (d && d.def !== undefined && d.def === this.p[k]) continue;
      o.p[k] = this.p[k];
    }
    return o;
  }
  /* 工具 */
  aabb() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  hitPlayer(p) { return AABB.hit(this.aabb(), p.aabb()); }
  kill() { this.dead = true; }
  /* 粒子 */
  fx(world, kind, n, opt) { world && world.fx && world.fx.burst(this.cx, this.cy, kind, n, opt); }
  sfx(world, name) { world && world.audio && world.audio.play(name); }
}

module.exports = { STYLES, STYLE_ORDER, FORMS, G, Entity, ENT_ID };
};
__M["styles/physics"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 四套风格的物理手感表 + 实体基类
 * ---------------------------------------------------------
 * 数值单位：格 = 20px，秒。这里对齐的是"手感曲线"而非逐帧复制。
 * 差异重点：
 *   NSMBU 惯性最重、有踢墙跳/屁股压地/旋转跳缓降
 *   SMB1  空中横向几乎不可控、跳跃弧线固定、惯性最大
 *   SMB3  有尾扫与飞行槽，滑铲
 *   SMW   最灵敏，旋转跳可踩刺、可抛投，滞空好
 * ======================================================= */
'use strict';

const { clamp, sign, V, AABB, damp } = __r("core/util");

const G = 20; // 1格=20px 基准

const STYLES = {
  smb1: {
    id: 'smb1', name: '超弟1', bit: 1,
    runSpeed: 5.6 * G, maxSpeed: 5.6 * G, accel: 26 * G, decel: 34 * G, fric: 20 * G,
    airAccel: 5 * G, airMax: 5.4 * G, turnBoost: 0,
    jumpHold: 12 * G, jumpCut: 0.45, jumpVel: 11.5 * G, grav: 62 * G, fallGrav: 88 * G, maxFall: 17 * G,
    slide: false, wallJump: false, wallSlide: false, groundPound: false, spinJump: false,
    tailAttack: false, capeFloat: false, wallKickCorner: false,
    swimAccel: 30, swimMax: 4.2 * G, jumpBuffer: 6, coyote: 5,
    shellToss: false, kickShell: false, holdRun: true,
  },
  smb3: {
    id: 'smb3', name: '超弟3', bit: 2,
    runSpeed: 6.4 * G, maxSpeed: 7.0 * G, accel: 34 * G, decel: 40 * G, fric: 24 * G,
    airAccel: 14 * G, airMax: 6.6 * G, turnBoost: 2.2 * G,
    jumpHold: 13 * G, jumpCut: 0.42, jumpVel: 12.2 * G, grav: 60 * G, fallGrav: 84 * G, maxFall: 17 * G,
    slide: true, wallJump: false, wallSlide: false, groundPound: false, spinJump: false,
    tailAttack: true, capeFloat: false, wallKickCorner: false,
    swimAccel: 34, swimMax: 4.6 * G, jumpBuffer: 7, coyote: 6,
    shellToss: true, kickShell: true, holdRun: true, flightGauge: true,
  },
  smw: {
    id: 'smw', name: '超世界', bit: 4,
    runSpeed: 7.0 * G, maxSpeed: 8.0 * G, accel: 40 * G, decel: 46 * G, fric: 26 * G,
    airAccel: 22 * G, airMax: 7.6 * G, turnBoost: 3.0 * G,
    jumpHold: 14 * G, jumpCut: 0.4, jumpVel: 12.8 * G, grav: 58 * G, fallGrav: 80 * G, maxFall: 18 * G,
    slide: true, wallJump: false, wallSlide: false, groundPound: false, spinJump: true,
    tailAttack: false, capeFloat: true, wallKickCorner: false,
    swimAccel: 38, swimMax: 5.0 * G, jumpBuffer: 8, coyote: 7,
    shellToss: true, kickShell: true, holdRun: true,
  },
  nsmbu: {
    id: 'nsmbu', name: '新超U', bit: 8,
    runSpeed: 7.6 * G, maxSpeed: 9.2 * G, accel: 44 * G, decel: 50 * G, fric: 28 * G,
    airAccel: 26 * G, airMax: 8.4 * G, turnBoost: 3.6 * G,
    jumpHold: 15 * G, jumpCut: 0.38, jumpVel: 13.4 * G, grav: 56 * G, fallGrav: 78 * G, maxFall: 19 * G,
    slide: true, wallJump: true, wallSlide: true, groundPound: true, spinJump: true,
    tailAttack: true, capeFloat: true, wallKickCorner: true,
    swimAccel: 40, swimMax: 5.2 * G, jumpBuffer: 9, coyote: 8,
    shellToss: true, kickShell: true, holdRun: true, flightGauge: true,
  },
};
const STYLE_ORDER = ['nsmbu', 'smw', 'smb3', 'smb1'];

/* 鸭子形态参数（体型影响碰撞盒与能力） */
const FORMS = {
  small: { w: 13, h: 14, runMul: 1.0, jumpMul: 1.0, canSpin: false, canTail: false, canCape: false, name: '小鸭' },
  big: { w: 15, h: 26, runMul: 1.0, jumpMul: 1.0, canSpin: true, canTail: true, canCape: true, name: '大鸭' },
  fire: { w: 15, h: 26, runMul: 1.0, jumpMul: 1.0, canSpin: true, canTail: false, canCape: false, name: '火鸭' },
  leaf: { w: 15, h: 26, runMul: 0.95, jumpMul: 1.02, canSpin: true, canTail: true, canCape: false, name: '叶子鸭' },
  prop: { w: 15, h: 26, runMul: 0.95, jumpMul: 0.95, canSpin: true, canTail: false, canCape: false, name: '螺旋桨鸭' },
  acorn: { w: 15, h: 26, runMul: 0.95, jumpMul: 1.0, canSpin: true, canTail: true, canCape: false, name: '橡果鸭' },
  cat: { w: 15, h: 26, runMul: 1.0, jumpMul: 0.96, canSpin: true, canTail: false, canCape: false, name: '猫鸭' },
  hammer: { w: 15, h: 26, runMul: 0.92, jumpMul: 1.0, canSpin: false, canTail: false, canCape: false, name: '锤鸭' },
  mini: { w: 9, h: 9, runMul: 1.25, jumpMul: 1.1, canSpin: false, canTail: false, canCape: false, name: '迷你鸭' },
  shoe: { w: 17, h: 28, runMul: 0.9, jumpMul: 1.05, canSpin: false, canTail: false, canCape: false, name: '靴鸭' },
};

/* ============ 实体基类 ============ */
let ENT_ID = 1;
class Entity {
  constructor(x, y, part, obj) {
    this.eid = ENT_ID++;
    this.part = part;
    this.type = part.id;
    this.px = x; this.py = y;         // 格子坐标（左上角）
    this.w = (obj && obj.w) || (part.size && part.size[0]) || 1;
    this.h = (obj && obj.h) || (part.size && part.size[1]) || 1;
    this.f = (obj && obj.f) || 0;
    this.dir = (obj && obj.d !== undefined) ? obj.d : (part.args && part.args.dir !== undefined ? part.args.dir : 2);
    this.dir = (obj && obj.d !== undefined) ? obj.d : (part.args && part.args.dir !== undefined ? part.args.dir : 2);
    this.x = x * G; this.y = y * G;
    this.vx = 0; this.vy = 0;
    this.dead = false;
    this.active = true;
    this.t = 0;
    this.flags = 0;
    this.layer = 0;
    this.region = null;
    this.ref = obj || null;
    this.solid = part.solid || 'none';
    this.z = 0;
  }
  get rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  setPos(px, py) { this.px = px; this.py = py; this.x = px * G; this.y = py * G; }
  /* 生命周期 */
  init(world) { this.world = world; }
  update(dt, world) { this.t += dt; }
  draw(ctx, cam, style) { }
  /* 碰撞回调 */
  onPlayerTouch(player, world) { }
  onPlayerSide(player, world, side) { }
  onPlayerStand(player, world) { }
  onHit(player, world, fromBelow) { }
  onStamp(player, world) { }         // 踩踏
  onPowerHit(world) { }              // 被火花/龟壳等击中
  onPSwitch(world, on) { }
  /* 序列化回写 */
  toObj() {
    const o = { t: this.typeIdx !== undefined ? this.typeIdx : 0, x: this.px, y: this.py, w: this.w, h: this.h, f: this.f, d: this.dir, p: {} };
    const def = this.part;
    for (const k in this.p) {
      const d = (def.attrs || []).find((a) => a.k === k);
      if (d && d.def !== undefined && d.def === this.p[k]) continue;
      o.p[k] = this.p[k];
    }
    return o;
  }
  /* 工具 */
  aabb() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  hitPlayer(p) { return AABB.hit(this.aabb(), p.aabb()); }
  kill() { this.dead = true; }
  /* 粒子 */
  fx(world, kind, n, opt) { world && world.fx && world.fx.burst(this.cx, this.cy, kind, n, opt); }
  sfx(world, name) { world && world.audio && world.audio.play(name); }
}

module.exports = { STYLES, STYLE_ORDER, FORMS, G, Entity, ENT_ID };
};
__M["js/course/builtin"]=function(exports,module,__req){/* =========================================================
 * 内置关卡 20 关：教学4 + 风格4 + 示范4 + 难关8
 * 单位：格（G=16px）。地面默认 y=10，起点 y=9
 * ======================================================= */
'use strict';
let N = 1;
let _FX=null; function fx(k,l){ try{ if(!_FX) _FX=__r("js/course/fixes"); return _FX.applyFixes(k,l);}catch(e){ return l; } }
const o = (t, x, y, p, ex) => Object.assign({ t, x, y, w: 1, h: 1, f: 0, d: 2, id: 'o' + (N++), p: p || {} }, ex || {});
const G = {
  /* ================= 教学 ================= */
  tut1: () => ({
    meta: { name: '教学① 移动与跳跃', style: 'nsmbu', theme: 'grass', timeLimit: 400, horizontal: 1, scrollMode: 0, clearCond: 0 },
    width: 120, height: 16, objects: [
      o('start', 2, 9),
      o('ground', 0, 10, {}, { w: 30, h: 6 }),
      o('sign', 5, 9, { text: '方向键/摇杆移动，B键跳。长按跳更高' }),
      o('coin', 8, 9), o('coin', 9, 9), o('coin', 10, 9),
      o('ground', 34, 10, {}, { w: 20, h: 6 }),
      o('sign', 33, 9, { text: '助跑起跳跳更远；下落中按↓可屁股压地' }),
      o('coin', 36, 6), o('coin', 38, 5), o('coin', 40, 6),
      o('block_q', 40, 7, { content: 'mushroom' }),
      o('goomba', 46, 9), o('goomba', 52, 9),
      o('ground', 58, 10, {}, { w: 3, h: 6 }), o('ground', 63, 10, {}, { w: 3, h: 6 }),
      o('lift_h', 66, 9, { len: 3, spd: 1 }),
      o('ground', 70, 10, {}, { w: 16, h: 6 }),
      o('block_brick', 76, 7), o('block_brick', 77, 7), o('block_q', 76.5, 7, { content: 'coin' }),
      o('pipe_v', 88, 8, {}, { h: 2 }),
      o('ground', 90, 10, {}, { w: 14, h: 6 }),
      o('vine', 97, 10, { grow: 6 }),
      o('coin', 97, 5), o('coin', 97, 4), o('coin', 97, 3),
      o('goal', 101, 6, {}, { h: 4 }),
      o('ground', 106, 10, {}, { w: 8, h: 6 }), o('castle', 110, 6, {}, { w: 4, h: 4 }),
    ],
  }),
  tut2: () => ({
    meta: { name: '教学② 道具与形态', style: 'nsmbu', theme: 'under', timeLimit: 500, horizontal: 1 },
    width: 130, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 130, h: 6 }),
      o('mushroom', 6, 7), o('sign', 9, 9, { text: '蘑菇→大鸭；大鸭吃火花→火球' }),
      o('block_brick', 14, 7, { content: 'mushroom' }), o('block_brick', 15, 7),
      o('flower', 22, 7), o('sign', 25, 9, { text: '火花：按道具键发射火球' }),
      o('goomba_big', 30, 8), o('goomba', 33, 9),
      o('propeller', 40, 7), o('sign', 43, 9, { text: '螺旋桨：空中按跳/道具键上升' }),
      o('spike', 50, 9), o('spike', 51, 9), o('spike', 52, 9), o('spike', 53, 9), o('sign', 47, 9, { text: '钉刺→用螺旋桨飞过' }),
      o('pipe_cannon', 60, 9, { interval: 1.5 }, { h: 2 }),
      o('star', 66, 7), o('sign', 69, 9, { text: '无敌星：冲就完了' }),
      o('koopa', 73, 9), o('buzzy_beetle', 77, 9),
      o('ice', 96, 10, {}, { w: 8, h: 1 }), o('sign', 97, 9, { text: '冰面很滑' }),
      o('spring', 106, 9), o('coin', 106, 5), o('coin', 106, 4),
      o('1up', 112, 7),
      o('goal', 116, 6, {}, { h: 4 }), o('castle', 122, 6, {}, { w: 4, h: 4 }),
    ],
  }),
  tut3: () => ({
    meta: { name: '教学③ 机关与开关', style: 'smw', theme: 'castle', timeLimit: 500, horizontal: 1 },
    width: 140, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 140, h: 6 }),
      o('p_switch', 6, 9), o('sign', 8, 9, { text: 'P开关：金币↔砖块，限时' }),
      o('coin', 12, 7), o('coin', 13, 7), o('coin', 14, 7),
      o('on_off_switch', 20, 9, { kind: 'red' }), o('sign', 22, 9, { text: '红/蓝开关：控制对应颜色方块' }),
      o('block_on', 26, 7, { grp: 'red' }), o('block_on', 28, 7, { grp: 'blue' }),
      o('lift_v', 34, 9, { len: 4, spd: 1 }), o('lift_h', 40, 9, { len: 3, spd: 1.2 }),
      o('conveyor', 46, 10, { spd: 70 }, { w: 5, h: 1 }), o('sign', 47, 9, { text: '传送带' }),
      o('seesaw', 56, 9.5), o('dash_block', 62, 9, { d: 2 }),
      o('burner', 68, 9, { spd: 1.4, h: 4 }), o('sign', 66, 9, { text: '火焰：看节奏过' }),
      o('thwomp', 74, 2, { len: 4 }), o('firebar', 78, 7, { len: 3, spd: 1.2 }),
      o('key', 84, 9), o('door_key', 87, 8, { need: 1 }, { h: 2 }), o('sign', 82, 9, { text: '钥匙→门' }),
      o('lift_drop', 94, 6, { delay: 0.3, dur: 3 }), o('sign', 92, 9, { text: '踩上会掉的平台' }),
      o('platform_note', 100, 9), o('scale_lift', 106, 9),
      o('warp_box', 114, 8), o('warp_box', 126, 4),
      o('goal', 130, 6, {}, { h: 4 }), o('castle', 136, 6, {}, { h: 4, w: 4 }),
    ],
    connections: [],
  }),
  tut4: () => ({
    meta: { name: '教学④ 敌人应对', style: 'nsmbu', theme: 'grass', timeLimit: 600, horizontal: 1 },
    width: 150, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 150, h: 6 }),
      o('sign', 4, 9, { text: '踩、撞、壳、投掷——敌人各有打法' }),
      o('goomba', 8, 9), o('goomba', 10, 9),
      o('koopa', 16, 9), o('sign', 18, 9, { text: '踩乌龟出龟壳，龟壳可踢可拿' }),
      o('koopa_spiny', 24, 9), o('sign', 22, 9, { text: '刺猬不能踩！' }),
      o('lakitu', 30, 6),
      o('piranha_pipe', 38, 8, { len: 3, spd: 1 }, { h: 2 }),
      o('cannon', 46, 8, { interval: 2 }),
      o('dry_bones', 54, 9), o('sign', 52, 9, { text: '干骨头踩散后会复活' }),
      o('hammer_bro', 62, 8), o('boomerang_bro', 68, 8),
      o('buzzy_beetle', 76, 9), o('sign', 74, 9, { text: '戴头盔只能撞翻不能踩' }),
      o('swoop', 84, 6),
      o('water', 86, 8, {}, { w: 12, h: 3 }), o('ground', 86, 11, {}, { w: 12, h: 5 }),
      o('cheep_cheep', 90, 8),
      o('boo', 100, 7), o('sign', 98, 9, { text: '害羞幽灵：背对它靠近会捂脸' }),
      o('thwomp', 108, 2, { len: 5 }), o('monty_mole', 112, 9),
      o('bully', 118, 9), o('chain_chomp', 124, 8, { len: 3 }),
      o('goomba_big', 132, 8),
      o('goal', 142, 6, {}, { h: 4 }), o('castle', 146, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  /* ================= 风格四关 ================= */
  styleSmb1: () => styleCase('smb1', 'under', 9.4),
  styleSmb3: () => styleCase('smb3', 'grass', 9),
  styleSmw: () => styleCase('smw', 'forest', 9),
  styleNsmbu: () => styleCase('nsmbu', 'grass', 9),
  /* ================= 示范 ================= */
  demoVertical: () => ({
    meta: { name: '示范① 纵向攀爬', style: 'nsmbu', theme: 'castle', vertical: 1, timeLimit: 500 },
    width: 32, height: 60, objects: [
      o('start', 2, 55),
      ...Array.from({ length: 27 }, (_, i) => o('ground', 0, 57 - i * 2, {}, { w: 4 + (i % 3), h: 1 })),
      ...Array.from({ length: 12 }, (_, i) => o('lift_v', 6 + (i % 4), 50 - i * 4, { len: 2 + i % 3, spd: 0.8 + i * 0.05 })),
      ...Array.from({ length: 8 }, (_, i) => o('vine', 2 + (i % 3) * 3, 44 - i * 6, { grow: 4 })),
      o('burner', 0, 40, { spd: 1.2, h: 8 }), o('firebar', 4, 30, { len: 4, spd: 1.5 }),
      o('thwomp', 3, 20, { len: 3 }), o('thwomp', 8, 12, { len: 3 }),
      o('ladder', 10, 24, {}, { h: 8 }), o('piranha_pipe', 1, 24, { len: 3 }, { h: 2 }),
      o('checkpoint', 2, 30),
      o('pole', 4, 6, {}, { h: 4 }),
      o('goal', 4, 4, {}, { h: 2 }), o('castle', 10, 2, {}, { h: 4, w: 4 }),
    ],
  }),
  demoWater: () => ({
    meta: { name: '示范② 水位升降', style: 'smw', theme: 'under', timeLimit: 600, horizontal: 1 },
    width: 90, height: 20, regions: [{ kind: 'main', ox: 0, oy: 0, w: 90, h: 20, water: { top: 14, bottom: 19, rise: 4, spd: 0.6 } }],
    objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 90, h: 10 }),
      o('sign', 5, 9, { text: '水位涨落：低时跑，高时游' }),
      o('coin', 12, 8), o('coin', 13, 7), o('coin', 14, 6),
      o('cheep_cheep', 20, 7), o('cheep_cheep_big', 30, 6), o('blooper', 40, 7),
      o('pipe_v', 26, 8, {}, { h: 2 }), o('pipe_v', 60, 6, {}, { h: 4 }),
      o('mushroom', 34, 7), o('platform_note', 46, 9),
      o('burner', 50, 10, { spd: 1, h: 4 }),
      o('goal', 82, 5, {}, { h: 5 }), o('castle', 86, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  demoClearCond: () => ({
    meta: { name: '示范③ 集币通关条件', style: 'nsmbu', theme: 'snow', timeLimit: 400, horizontal: 1, clearCond: 1, clearArg: 30 },
    width: 110, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 110, h: 6 }),
      o('sign', 4, 9, { text: '通关条件：集满30金币才能通关' }),
      ...Array.from({ length: 24 }, (_, i) => o('coin', 10 + i * 1.2, 7 - (i % 3))),
      o('coin_ring', 44, 6, { count: 8, r: 2 }),
      o('coin_run', 54, 8, { count: 8 }),
      o('block_q', 60, 7, { content: 'coin', count: 5 }),
      ...Array.from({ length: 5 }, (_, i) => o('coin_red', 66 + i, 7)),
      o('goal', 100, 6, {}, { h: 4 }), o('castle', 104, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  demoSnake: () => ({
    meta: { name: '示范④ 蛇块与轨道', style: 'smb3', theme: 'desert', timeLimit: 500, horizontal: 1 },
    width: 110, height: 18, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 20, h: 8 }),
      o('snake_block', 24, 8, { path: 'snake1' }, { w: 2, h: 2 }),
      o('snake_block', 32, 5, { path: 'snake1' }, { w: 2, h: 2 }),
      o('snake_block', 40, 8, { path: 'snake1' }, { w: 2, h: 2 }),
      o('sign', 6, 9, { text: '蛇块沿路径循环移动' }),
      o('lift_track', 48, 9, { path: 'track1' }, { w: 2, h: 1 }),
      o('ground', 56, 10, {}, { w: 12, h: 8 }),
      o('minecart', 60, 9, { len: 5, spd: 0.8 }),
      o('track', 58, 10.4, {}, { w: 10, h: 1 }),
      o('ground', 72, 10, {}, { w: 38, h: 8 }),
      o('piranha_creeper', 78, 9), o('spike_ball', 84, 8, { len: 5 }),
      o('goal', 102, 6, {}, { h: 4 }), o('castle', 106, 6, {}, { h: 4, w: 4 }),
    ],
    paths: [
      { id: 'snake1', kind: 'move', dur: 6, points: [{ t: 0, x: 24, y: 8 }, { t: 1, x: 34, y: 4 }, { t: 2, x: 44, y: 9 }, { t: 3, x: 34, y: 11 }, { t: 4, x: 24, y: 8 }] },
      { id: 'track1', kind: 'move', dur: 4, points: [{ t: 0, x: 48, y: 9 }, { t: 1, x: 52, y: 7 }, { t: 2, x: 48, y: 9 }] },
    ],
  }),
  /* ================= 难关包 ================= */
  /* 10秒极限操作图 */
  hardSpeed10: () => ({
    meta: { name: '⏱ 10秒极限·打卡冲刺', style: 'nsmbu', theme: 'castle', timeLimit: 10, horizontal: 1, scrollMode: 1, scrollSpeed: 'leopard', hard: 1, verified: true },
    width: 200, height: 14, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 14, h: 4 }),
      o('dash_block', 4, 9, { d: 2 }),
      o('ground', 16, 10, {}, { w: 4, h: 4 }), o('ground', 22, 10, {}, { w: 4, h: 4 }), o('ground', 28, 10, {}, { w: 4, h: 4 }),
      o('ground', 34, 10, {}, { w: 3, h: 4 }), o('spike', 34, 9),
      o('ground', 39, 10, {}, { w: 3, h: 4 }), o('spike', 39, 9),
      o('ground', 44, 10, {}, { w: 8, h: 4 }),
      o('burner', 48, 8, { spd: 2.2, h: 5 }), o('burner', 50, 8, { spd: 2.2, h: 5, delay: 1.6 }),
      o('ground', 54, 10, {}, { w: 6, h: 4 }),
      o('thwomp', 56, 2, { len: 6 }),
      o('ground', 66, 10, {}, { w: 10, h: 4 }),
      o('firebar', 70, 7, { len: 3, spd: 2 }), o('firebar', 74, 7, { len: 3, spd: -2 }),
      o('dash_ring', 78, 9, { d: 2 }),
      o('ground', 80, 10, {}, { w: 3, h: 4 }), o('ground', 85, 9, {}, { w: 3, h: 5 }), o('ground', 90, 8, {}, { w: 3, h: 6 }),
      o('ground', 95, 10, {}, { w: 20, h: 4 }),
      o('cannon', 100, 7, { interval: 1.0 }),
      o('spike', 112, 9), o('dry_bones', 108, 9),
      o('goal_tape', 118, 8, {}, { h: 2 }),
      o('ground', 122, 10, {}, { w: 60, h: 4 }),
    ],
  }),
  /* 豹速+拆路 */
  hardLastMinute: () => ({
    meta: { name: '🚨 最后一分钟（豹速拆路）', style: 'smw', theme: 'desert', timeLimit: 12, horizontal: 1, scrollMode: 1, scrollSpeed: 'leopard', hard: 1, verified: true },
    width: 260, height: 14, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 10, h: 4 }),
      o('flower', 4, 7),
      ...Array.from({ length: 40 }, (_, i) => o('block_dry', 11 + i, 10, {})),
      ...Array.from({ length: 8 }, (_, i) => o('spike', 16 + i * 5, 9)),
      o('ground', 52, 10, {}, { w: 6, h: 4 }),
      o('burner', 54, 8, { spd: 2, h: 5 }),
      ...Array.from({ length: 30 }, (_, i) => o('block_dry', 59 + i, 10, {})),
      o('lakitu', 70, 5),
      o('ground', 90, 10, {}, { w: 8, h: 4 }),
      o('thwomp', 92, 2, { len: 6 }), o('thwomp', 96, 2, { len: 6 }),
      ...Array.from({ length: 30 }, (_, i) => o('block_dry', 99 + i, 10, {})),
      o('firebar', 110, 7, { len: 4, spd: 2 }),
      o('ground', 130, 10, {}, { w: 10, h: 4 }),
      o('chain_chomp', 134, 8, { len: 3 }),
      ...Array.from({ length: 30 }, (_, i) => o('block_dry', 141 + i, 10, {})),
      o('goal_tape', 178, 8, {}, { h: 2 }),
      o('ground', 180, 10, {}, { w: 60, h: 4 }),
    ],
  }),
  /* 极难身法：音符踏板 */
  hardPixelStep: () => ({
    meta: { name: '🎯 像素级踏板', style: 'smb1', theme: 'under', timeLimit: 400, horizontal: 1, hard: 1, verified: true },
    width: 130, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 6, h: 3 }),
      ...Array.from({ length: 22 }, (_, i) => o('semisolid_note', 8 + i * 2.2, 9.6 - (i % 4) * 0.6, { loop: 0 })),
      o('ground', 58, 10, {}, { w: 6, h: 6 }), o('checkpoint', 60, 9),
      ...Array.from({ length: 10 }, (_, i) => o('lift_v', 66 + i * 2.4, 9 - (i % 3), { len: 2 + i % 2, spd: 1.2 + i * 0.1 })),
      o('ground', 92, 10, {}, { w: 5, h: 6 }),
      o('dry_bones', 94, 9), o('dry_bones', 96, 9), o('skewer', 98, 9),
      ...Array.from({ length: 6 }, (_, i) => o('semisolid_note', 102 + i * 2, 9)),
      o('ground', 116, 10, {}, { w: 6, h: 6 }),
      o('goal', 120, 6, {}, { h: 4 }), o('castle', 124, 6, {}, { h: 4, w: 4 }),
      o('lava', 4, 13, {}, { w: 120, h: 3 }),
    ],
  }),
  /* 极难身法：踢墙跳 */
  hardWallJump: () => ({
    meta: { name: '🧱 墙缝七连跳', style: 'nsmbu', theme: 'castle', timeLimit: 300, horizontal: 1, hard: 1, verified: true },
    width: 90, height: 30, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 6, h: 20 }),
      ...Array.from({ length: 7 }, (_, i) => o('ground', 8 + i * 4, i % 2 ? 2 : 8, {}, { w: 1, h: 20 })),
      o('checkpoint', 36, 9),
      ...Array.from({ length: 5 }, (_, i) => o('ground', 38 + i * 4, i % 2 ? 8 : 2, {}, { w: 1, h: 20 })),
      o('ground', 60, 10, {}, { w: 8, h: 20 }),
      o('spike', 60, 9), o('spike', 61, 9), o('spike', 62, 9),
      o('thwomp', 62, 2, { len: 6 }),
      o('pole', 66, 4, {}, { h: 6 }),
      o('ground', 70, 10, {}, { w: 20, h: 20 }),
      o('goal', 78, 6, {}, { h: 4 }), o('castle', 82, 6, {}, { h: 4, w: 4 }),
      o('lava', 6, 24, {}, { w: 64, h: 6 }),
    ],
  }),
  /* 极难身法：螺旋桨穿针 */
  hardPropNeedle: () => ({
    meta: { name: '🪶 螺旋桨穿针', style: 'nsmbu', theme: 'sky', timeLimit: 400, horizontal: 1, hard: 1, verified: true },
    width: 120, height: 24, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 6, h: 4 }),
      o('propeller', 3, 7),
      ...Array.from({ length: 9 }, (_, i) => [
        o('ground', 8 + i * 5, 0, {}, { w: 1, h: 6 + (i % 3) * 2 }),
        o('ground', 8 + i * 5, 22 - (i % 2) * 2, {}, { w: 1, h: 2 }),
      ]).flat(),
      o('spike_ball', 12, 8, { len: 10 }), o('spike_ball', 28, 8, { len: 10 }),
      o('checkpoint', 54, 16),
      ...Array.from({ length: 6 }, (_, i) => o('ground', 58 + i * 5, i % 2 ? 2 : 18, {}, { w: 1, h: 4 })),
      o('firebar', 62, 12, { len: 4, spd: 2 }), o('firebar', 72, 12, { len: 4, spd: -2 }),
      o('ground', 92, 10, {}, { w: 6, h: 14 }),
      o('bumpty', 94, 9), o('swoop', 96, 6),
      o('goal', 104, 6, {}, { h: 4 }), o('castle', 108, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  /* 升降水面+炮火 */
  hardWaveRider: () => ({
    meta: { name: '🌊 浪尖行（升降水面+炮火）', style: 'smw', theme: 'under', timeLimit: 500, horizontal: 1, hard: 1, verified: true },
    width: 120, height: 20, regions: [{ kind: 'main', ox: 0, oy: 0, w: 120, h: 20, water: { top: 12, bottom: 19, rise: 5, spd: 1.1 } }],
    objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 8, h: 10 }),
      o('propeller', 3, 7),
      ...Array.from({ length: 14 }, (_, i) => o('dry_bones', 12 + i * 3, 9)),
      o('blooper', 20, 6), o('blooper', 30, 7), o('cheep_cheep_big', 40, 6),
      o('cannon', 26, 4, { interval: 1.2 }), o('cannon', 36, 3, { interval: 1.0 }),
      o('burner', 46, 10, { spd: 1.6, h: 8 }), o('burner', 48, 10, { spd: 1.6, h: 8, delay: 1.5 }),
      o('checkpoint', 54, 8),
      o('porcu_puffer', 60, 5),
      o('lift_v', 64, 10, { len: 4, spd: 1.5 }), o('lift_v', 68, 9, { len: 5, spd: 1.7 }),
      o('firebar', 74, 8, { len: 4, spd: 2 }),
      o('ground', 86, 10, {}, { w: 4, h: 10 }), o('ground', 92, 10, {}, { w: 4, h: 10 }),
      o('goal', 108, 5, {}, { h: 5 }), o('castle', 112, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  /* 机制解密图 */
  hardKeyMaze: () => ({
    meta: { name: '🔑 三钥匙三道门', style: 'nsmbu', theme: 'castle', timeLimit: 600, horizontal: 1, hard: 1, verified: true, clearCond: 5 },
    width: 160, height: 20, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 160, h: 10 }),
      o('sign', 4, 9, { text: '三把钥匙，三道门。路线自己规划' }),
      o('key', 10, 8),
      o('spike', 12, 9), o('spike', 13, 9), o('spike', 14, 9), o('thwomp', 13, 2, { len: 6 }),
      o('door_key', 17, 8, { need: 1 }, { h: 2 }),
      o('p_switch', 26, 9),
      o('coin', 28, 9), o('coin', 29, 9), o('coin', 30, 9), o('coin', 31, 9), o('coin', 32, 9),
      o('key', 34, 6), o('platform_note', 30, 8), o('platform_note', 33, 7), o('platform_note', 36, 6),
      o('door_key', 40, 8, { need: 1 }, { h: 2 }),
      o('firebar', 46, 7, { len: 3, spd: 1.6 }), o('firebar', 50, 7, { len: 3, spd: -1.6 }),
      o('koopa', 48, 9), o('dry_bones', 54, 9), o('key', 56, 8),
      o('door_key', 60, 8, { need: 1 }, { h: 2 }),
      o('checkpoint', 64, 9),
      o('key', 70, 8), o('key', 76, 4), o('key', 82, 8),
      o('door_key', 86, 6, { need: 2 }, { h: 4 }),
      o('burner', 90, 8, { spd: 1.8, h: 6 }),
      o('door_key', 96, 6, { need: 1 }, { h: 4 }),
      o('door_key', 102, 6, { need: 3 }, { h: 4 }),
      o('lakitu', 108, 5), o('chain_chomp', 112, 8, { len: 3 }),
      o('goal', 130, 6, {}, { h: 4 }), o('castle', 134, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  hardMechanism: () => buildPuzzle(),
  hardHell: () => ({
    meta: { name: '☠ 鸭力地狱·序（综合地狱）', style: 'nsmbu', theme: 'castle', timeLimit: 500, horizontal: 1, scrollMode: 2, hard: 1, verified: true },
    width: 220, height: 24,
    objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 8, h: 14 }),
      o('propeller', 3, 7), o('star', 5, 7),
      ...Array.from({ length: 7 }, (_, i) => o('ground', 9 + i * 3, 10, {}, { w: 1, h: 14 })),
      o('spike', 9, 9), o('spike', 12, 9), o('spike', 15, 9), o('spike', 18, 9), o('spike', 21, 9), o('spike', 24, 9),
      o('burner', 11, 8, { spd: 2, h: 6 }), o('burner', 20, 8, { spd: 2, h: 6, delay: 1.5 }),
      o('ground', 30, 10, {}, { w: 8, h: 14 }),
      o('checkpoint', 32, 9),
      o('thwomp', 34, 2, { len: 8 }), o('thwomp', 38, 2, { len: 8 }),
      o('firebar', 42, 7, { len: 4, spd: 2 }), o('firebar', 46, 7, { len: 4, spd: -2 }),
      o('ground', 40, 10, {}, { w: 10, h: 14 }),
      o('snake_block', 54, 8, { path: 'h1' }, { w: 2, h: 2 }), o('snake_block', 58, 6, { path: 'h1' }, { w: 2, h: 2 }),
      o('ground', 62, 10, {}, { w: 8, h: 14 }),
      o('chain_chomp', 66, 8, { len: 4 }), o('big_boo', 70, 6),
      o('ground', 74, 10, {}, { w: 4, h: 14 }),
      o('lift_drop', 78, 8, { delay: 0.2, dur: 2 }), o('lift_drop', 81, 7, { delay: 0.3, dur: 2 }),
      o('ground', 84, 10, {}, { w: 8, h: 14 }),
      o('cannon', 88, 6, { interval: 0.9 }),
      o('ground', 94, 10, {}, { w: 6, h: 14 }),
      o('dry_bones', 96, 9), o('koopa_spiny', 97, 9), o('hammer_bro', 98, 8),
      o('checkpoint', 100, 9),
      o('ground', 102, 10, {}, { w: 4, h: 14 }),
      ...Array.from({ length: 6 }, (_, i) => o('semisolid_note', 107 + i * 2, 9 - (i % 3), { loop: 1 })),
      o('ground', 120, 10, {}, { w: 10, h: 14 }),
      o('lava', 122, 13, {}, { w: 40, h: 11 }),
      o('ground', 134, 9, {}, { w: 2, h: 1 }), o('ground', 137, 8, {}, { w: 2, h: 1 }), o('ground', 140, 9, {}, { w: 2, h: 1 }),
      o('ground', 144, 10, {}, { w: 34, h: 14 }),
      o('koopa_boss', 155, 7, { hp: 3 }),
      o('axe', 168, 8),
      o('ground', 178, 10, {}, { w: 40, h: 14 }),
      o('goal', 200, 6, {}, { h: 4 }), o('castle', 204, 6, {}, { h: 4, w: 4 }),
    ],
    paths: [{ id: 'h1', kind: 'move', dur: 4, points: [{ t: 0, x: 54, y: 8 }, { t: 1, x: 60, y: 4 }, { t: 2, x: 54, y: 8 }] }],
  }),
};
function styleCase(style, theme, V) {
  return {
    meta: { name: '风格·' + style.toUpperCase() + ' 经典桥段', style, theme, timeLimit: 400, horizontal: 1 },
    width: 100, height: 16, objects: [
      o('start', 2, V), o('ground', 0, V + 1, {}, { w: 100, h: 5 }),
      o('block_q', 6, V - 2, { content: style === 'smb1' ? 'mushroom' : 'propeller' }),
      o('block_brick', 12, V - 3), o('block_brick', 13, V - 3),
      o('goomba', 16, V), o('koopa', 20, V),
      o('pipe_v', 26, V - 1, {}, { h: 2 }),
      o('piranha_pipe', 26, V - 1, { len: 3 }, { h: 2 }),
      o('lift_v', 32, V, { len: 3, spd: 1 }),
      o('ground', 38, V + 1, {}, { w: 3, h: 5 }), o('spike', 38, V), o('spike', 39, V), o('spike', 40, V),
      o('star', 42, V - 3),
      o('cannon', 48, V - 3, { interval: 2 }),
      o('thwomp', 54, 2, { len: 4 }),
      o('platform_note', 60, V), o('platform_note', 63, V - 0.5),
      o('dry_bones', 74, V),
      o('goal', 84, V - 4, {}, { h: 4 }), o('castle', 88, V - 4, {}, { h: 4, w: 4 }),
    ],
  };
}
function buildPuzzle() {
  const L = [];
  const push = (...a) => L.push(...a);
  push(o('start', 2, 9), o('ground', 0, 10, {}, { w: 150, h: 6 }));
  push(o('sign', 4, 9, { text: '💡 机制解密：钥匙开门→P开关金币变砖搭桥→颜色方块→传送箱→三门' }));
  push(o('key', 10, 8));
  push(o('spike', 12, 9), o('spike', 13, 9), o('spike', 14, 9), o('thwomp', 13, 2, { len: 4 }));
  push(o('door_key', 17, 8, { need: 1 }, { h: 2 }));
  push(o('p_switch', 22, 9));
  push(o('ground', 26, 10, {}, { w: 6, h: 6 }), o('spike', 26, 9), o('spike', 27, 9), o('spike', 28, 9), o('spike', 29, 9), o('spike', 30, 9), o('spike', 31, 9));
  for (let i = 0; i < 6; i++) push(o('coin', 26 + i, 8));
  push(o('coin_run', 36, 8, { count: 6, grp: 'g1' }));
  push(o('on_off_switch', 44, 9, { kind: 'red' }), o('on_off_switch', 46, 9, { kind: 'blue' }));
  push(o('block_on', 48, 7, { grp: 'red' }), o('block_on', 49, 7, { grp: 'red' }), o('block_on', 50, 7, { grp: 'red' }));
  push(o('block_on', 48, 4, { grp: 'blue' }), o('block_on', 49, 4, { grp: 'blue' }), o('block_on', 50, 4, { grp: 'blue' }));
  push(o('mushroom', 49, 6));
  push(o('warp_box', 56, 8), o('warp_box', 66, 4));
  push(o('firebar', 60, 7, { len: 3, spd: 1.5 }), o('thwomp', 62, 2, { len: 4 }));
  push(o('checkpoint', 70, 9));
  push(o('key', 74, 8), o('door_key', 78, 8, { need: 1 }, { h: 2 }));
  push(o('ice_block', 82, 9), o('ice_block', 83, 9));
  push(o('box_question', 86, 7));
  push(o('lift_track', 90, 8, { path: 'p1' }, { w: 2, h: 1 }));
  push(o('snake_block', 96, 9, { path: 'p2' }, { w: 2, h: 2 }));
  push(o('burner', 100, 8, { spd: 1.4, h: 6 }));
  push(o('key', 106, 8), o('key', 110, 4), o('key', 116, 8));
  push(o('door_key', 120, 6, { need: 3 }, { h: 4 }));
  push(o('goal', 132, 6, {}, { h: 4 }), o('castle', 136, 6, {}, { h: 4, w: 4 }));
  return {
    meta: { name: '💡 机制解密图·打卡逻辑门', style: 'nsmbu', theme: 'castle', timeLimit: 600, horizontal: 1, hard: 1, verified: true, clearCond: 5 },
    width: 150, height: 16, objects: L,
    paths: [
      { id: 'p1', kind: 'move', dur: 5, points: [{ t: 0, x: 90, y: 9 }, { t: 1, x: 94, y: 6 }, { t: 2, x: 90, y: 9 }] },
      { id: 'p2', kind: 'move', dur: 5, points: [{ t: 0, x: 96, y: 9 }, { t: 0.5, x: 99, y: 7 }, { t: 1, x: 96, y: 9 }] },
    ],
  };
}
const BUILTIN = [
  { key: 'tut1', lv: 0, cat: 'tutorial' }, { key: 'tut2', lv: 0, cat: 'tutorial' }, { key: 'tut3', lv: 0, cat: 'tutorial' }, { key: 'tut4', lv: 0, cat: 'tutorial' },
  { key: 'styleSmb1', lv: 1, cat: 'style' }, { key: 'styleSmb3', lv: 1, cat: 'style' }, { key: 'styleSmw', lv: 1, cat: 'style' }, { key: 'styleNsmbu', lv: 1, cat: 'style' },
  { key: 'demoVertical', lv: 1, cat: 'demo' }, { key: 'demoWater', lv: 1, cat: 'demo' }, { key: 'demoClearCond', lv: 1, cat: 'demo' }, { key: 'demoSnake', lv: 1, cat: 'demo' },
  { key: 'hardSpeed10', lv: 3, cat: 'hard' }, { key: 'hardLastMinute', lv: 3, cat: 'hard' }, { key: 'hardPixelStep', lv: 3, cat: 'hard' },
  { key: 'hardWallJump', lv: 3, cat: 'hard' }, { key: 'hardPropNeedle', lv: 3, cat: 'hard' }, { key: 'hardWaveRider', lv: 3, cat: 'hard' },
  { key: 'hardKeyMaze', lv: 3, cat: 'hard' }, { key: 'hardMechanism', lv: 3, cat: 'hard' }, { key: 'hardHell', lv: 3, cat: 'hard' },
];
const CAT_NAME = { tutorial: '教学', style: '风格示范', demo: '机制示范', hard: '难关包' };
function getBuiltin(key) {
  const f = G[key]; if (!f) return null;
  const c = f();
  // 注意：applyFixes 返回的是 objects 数组，必须写回 c.objects，不能用它覆盖 c
  try { const fixed = __r("js/course/fixes").applyFixes(key, (c.objects || []).slice(), c); if (Array.isArray(fixed)) c.objects = fixed; } catch (e) {}
  return c;
}
module.exports = { BUILTIN, getBuiltin, CAT_NAME };
};
__M["course/builtin"]=function(exports,module,__req){/* =========================================================
 * 内置关卡 20 关：教学4 + 风格4 + 示范4 + 难关8
 * 单位：格（G=16px）。地面默认 y=10，起点 y=9
 * ======================================================= */
'use strict';
let N = 1;
let _FX=null; function fx(k,l){ try{ if(!_FX) _FX=__r("course/fixes"); return _FX.applyFixes(k,l);}catch(e){ return l; } }
const o = (t, x, y, p, ex) => Object.assign({ t, x, y, w: 1, h: 1, f: 0, d: 2, id: 'o' + (N++), p: p || {} }, ex || {});
const G = {
  /* ================= 教学 ================= */
  tut1: () => ({
    meta: { name: '教学① 移动与跳跃', style: 'nsmbu', theme: 'grass', timeLimit: 400, horizontal: 1, scrollMode: 0, clearCond: 0 },
    width: 120, height: 16, objects: [
      o('start', 2, 9),
      o('ground', 0, 10, {}, { w: 30, h: 6 }),
      o('sign', 5, 9, { text: '方向键/摇杆移动，B键跳。长按跳更高' }),
      o('coin', 8, 9), o('coin', 9, 9), o('coin', 10, 9),
      o('ground', 34, 10, {}, { w: 20, h: 6 }),
      o('sign', 33, 9, { text: '助跑起跳跳更远；下落中按↓可屁股压地' }),
      o('coin', 36, 6), o('coin', 38, 5), o('coin', 40, 6),
      o('block_q', 40, 7, { content: 'mushroom' }),
      o('goomba', 46, 9), o('goomba', 52, 9),
      o('ground', 58, 10, {}, { w: 3, h: 6 }), o('ground', 63, 10, {}, { w: 3, h: 6 }),
      o('lift_h', 66, 9, { len: 3, spd: 1 }),
      o('ground', 70, 10, {}, { w: 16, h: 6 }),
      o('block_brick', 76, 7), o('block_brick', 77, 7), o('block_q', 76.5, 7, { content: 'coin' }),
      o('pipe_v', 88, 8, {}, { h: 2 }),
      o('ground', 90, 10, {}, { w: 14, h: 6 }),
      o('vine', 97, 10, { grow: 6 }),
      o('coin', 97, 5), o('coin', 97, 4), o('coin', 97, 3),
      o('goal', 101, 6, {}, { h: 4 }),
      o('ground', 106, 10, {}, { w: 8, h: 6 }), o('castle', 110, 6, {}, { w: 4, h: 4 }),
    ],
  }),
  tut2: () => ({
    meta: { name: '教学② 道具与形态', style: 'nsmbu', theme: 'under', timeLimit: 500, horizontal: 1 },
    width: 130, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 130, h: 6 }),
      o('mushroom', 6, 7), o('sign', 9, 9, { text: '蘑菇→大鸭；大鸭吃火花→火球' }),
      o('block_brick', 14, 7, { content: 'mushroom' }), o('block_brick', 15, 7),
      o('flower', 22, 7), o('sign', 25, 9, { text: '火花：按道具键发射火球' }),
      o('goomba_big', 30, 8), o('goomba', 33, 9),
      o('propeller', 40, 7), o('sign', 43, 9, { text: '螺旋桨：空中按跳/道具键上升' }),
      o('spike', 50, 9), o('spike', 51, 9), o('spike', 52, 9), o('spike', 53, 9), o('sign', 47, 9, { text: '钉刺→用螺旋桨飞过' }),
      o('pipe_cannon', 60, 9, { interval: 1.5 }, { h: 2 }),
      o('star', 66, 7), o('sign', 69, 9, { text: '无敌星：冲就完了' }),
      o('koopa', 73, 9), o('buzzy_beetle', 77, 9),
      o('ice', 96, 10, {}, { w: 8, h: 1 }), o('sign', 97, 9, { text: '冰面很滑' }),
      o('spring', 106, 9), o('coin', 106, 5), o('coin', 106, 4),
      o('1up', 112, 7),
      o('goal', 116, 6, {}, { h: 4 }), o('castle', 122, 6, {}, { w: 4, h: 4 }),
    ],
  }),
  tut3: () => ({
    meta: { name: '教学③ 机关与开关', style: 'smw', theme: 'castle', timeLimit: 500, horizontal: 1 },
    width: 140, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 140, h: 6 }),
      o('p_switch', 6, 9), o('sign', 8, 9, { text: 'P开关：金币↔砖块，限时' }),
      o('coin', 12, 7), o('coin', 13, 7), o('coin', 14, 7),
      o('on_off_switch', 20, 9, { kind: 'red' }), o('sign', 22, 9, { text: '红/蓝开关：控制对应颜色方块' }),
      o('block_on', 26, 7, { grp: 'red' }), o('block_on', 28, 7, { grp: 'blue' }),
      o('lift_v', 34, 9, { len: 4, spd: 1 }), o('lift_h', 40, 9, { len: 3, spd: 1.2 }),
      o('conveyor', 46, 10, { spd: 70 }, { w: 5, h: 1 }), o('sign', 47, 9, { text: '传送带' }),
      o('seesaw', 56, 9.5), o('dash_block', 62, 9, { d: 2 }),
      o('burner', 68, 9, { spd: 1.4, h: 4 }), o('sign', 66, 9, { text: '火焰：看节奏过' }),
      o('thwomp', 74, 2, { len: 4 }), o('firebar', 78, 7, { len: 3, spd: 1.2 }),
      o('key', 84, 9), o('door_key', 87, 8, { need: 1 }, { h: 2 }), o('sign', 82, 9, { text: '钥匙→门' }),
      o('lift_drop', 94, 6, { delay: 0.3, dur: 3 }), o('sign', 92, 9, { text: '踩上会掉的平台' }),
      o('platform_note', 100, 9), o('scale_lift', 106, 9),
      o('warp_box', 114, 8), o('warp_box', 126, 4),
      o('goal', 130, 6, {}, { h: 4 }), o('castle', 136, 6, {}, { h: 4, w: 4 }),
    ],
    connections: [],
  }),
  tut4: () => ({
    meta: { name: '教学④ 敌人应对', style: 'nsmbu', theme: 'grass', timeLimit: 600, horizontal: 1 },
    width: 150, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 150, h: 6 }),
      o('sign', 4, 9, { text: '踩、撞、壳、投掷——敌人各有打法' }),
      o('goomba', 8, 9), o('goomba', 10, 9),
      o('koopa', 16, 9), o('sign', 18, 9, { text: '踩乌龟出龟壳，龟壳可踢可拿' }),
      o('koopa_spiny', 24, 9), o('sign', 22, 9, { text: '刺猬不能踩！' }),
      o('lakitu', 30, 6),
      o('piranha_pipe', 38, 8, { len: 3, spd: 1 }, { h: 2 }),
      o('cannon', 46, 8, { interval: 2 }),
      o('dry_bones', 54, 9), o('sign', 52, 9, { text: '干骨头踩散后会复活' }),
      o('hammer_bro', 62, 8), o('boomerang_bro', 68, 8),
      o('buzzy_beetle', 76, 9), o('sign', 74, 9, { text: '戴头盔只能撞翻不能踩' }),
      o('swoop', 84, 6),
      o('water', 86, 8, {}, { w: 12, h: 3 }), o('ground', 86, 11, {}, { w: 12, h: 5 }),
      o('cheep_cheep', 90, 8),
      o('boo', 100, 7), o('sign', 98, 9, { text: '害羞幽灵：背对它靠近会捂脸' }),
      o('thwomp', 108, 2, { len: 5 }), o('monty_mole', 112, 9),
      o('bully', 118, 9), o('chain_chomp', 124, 8, { len: 3 }),
      o('goomba_big', 132, 8),
      o('goal', 142, 6, {}, { h: 4 }), o('castle', 146, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  /* ================= 风格四关 ================= */
  styleSmb1: () => styleCase('smb1', 'under', 9.4),
  styleSmb3: () => styleCase('smb3', 'grass', 9),
  styleSmw: () => styleCase('smw', 'forest', 9),
  styleNsmbu: () => styleCase('nsmbu', 'grass', 9),
  /* ================= 示范 ================= */
  demoVertical: () => ({
    meta: { name: '示范① 纵向攀爬', style: 'nsmbu', theme: 'castle', vertical: 1, timeLimit: 500 },
    width: 32, height: 60, objects: [
      o('start', 2, 55),
      ...Array.from({ length: 27 }, (_, i) => o('ground', 0, 57 - i * 2, {}, { w: 4 + (i % 3), h: 1 })),
      ...Array.from({ length: 12 }, (_, i) => o('lift_v', 6 + (i % 4), 50 - i * 4, { len: 2 + i % 3, spd: 0.8 + i * 0.05 })),
      ...Array.from({ length: 8 }, (_, i) => o('vine', 2 + (i % 3) * 3, 44 - i * 6, { grow: 4 })),
      o('burner', 0, 40, { spd: 1.2, h: 8 }), o('firebar', 4, 30, { len: 4, spd: 1.5 }),
      o('thwomp', 3, 20, { len: 3 }), o('thwomp', 8, 12, { len: 3 }),
      o('ladder', 10, 24, {}, { h: 8 }), o('piranha_pipe', 1, 24, { len: 3 }, { h: 2 }),
      o('checkpoint', 2, 30),
      o('pole', 4, 6, {}, { h: 4 }),
      o('goal', 4, 4, {}, { h: 2 }), o('castle', 10, 2, {}, { h: 4, w: 4 }),
    ],
  }),
  demoWater: () => ({
    meta: { name: '示范② 水位升降', style: 'smw', theme: 'under', timeLimit: 600, horizontal: 1 },
    width: 90, height: 20, regions: [{ kind: 'main', ox: 0, oy: 0, w: 90, h: 20, water: { top: 14, bottom: 19, rise: 4, spd: 0.6 } }],
    objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 90, h: 10 }),
      o('sign', 5, 9, { text: '水位涨落：低时跑，高时游' }),
      o('coin', 12, 8), o('coin', 13, 7), o('coin', 14, 6),
      o('cheep_cheep', 20, 7), o('cheep_cheep_big', 30, 6), o('blooper', 40, 7),
      o('pipe_v', 26, 8, {}, { h: 2 }), o('pipe_v', 60, 6, {}, { h: 4 }),
      o('mushroom', 34, 7), o('platform_note', 46, 9),
      o('burner', 50, 10, { spd: 1, h: 4 }),
      o('goal', 82, 5, {}, { h: 5 }), o('castle', 86, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  demoClearCond: () => ({
    meta: { name: '示范③ 集币通关条件', style: 'nsmbu', theme: 'snow', timeLimit: 400, horizontal: 1, clearCond: 1, clearArg: 30 },
    width: 110, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 110, h: 6 }),
      o('sign', 4, 9, { text: '通关条件：集满30金币才能通关' }),
      ...Array.from({ length: 24 }, (_, i) => o('coin', 10 + i * 1.2, 7 - (i % 3))),
      o('coin_ring', 44, 6, { count: 8, r: 2 }),
      o('coin_run', 54, 8, { count: 8 }),
      o('block_q', 60, 7, { content: 'coin', count: 5 }),
      ...Array.from({ length: 5 }, (_, i) => o('coin_red', 66 + i, 7)),
      o('goal', 100, 6, {}, { h: 4 }), o('castle', 104, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  demoSnake: () => ({
    meta: { name: '示范④ 蛇块与轨道', style: 'smb3', theme: 'desert', timeLimit: 500, horizontal: 1 },
    width: 110, height: 18, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 20, h: 8 }),
      o('snake_block', 24, 8, { path: 'snake1' }, { w: 2, h: 2 }),
      o('snake_block', 32, 5, { path: 'snake1' }, { w: 2, h: 2 }),
      o('snake_block', 40, 8, { path: 'snake1' }, { w: 2, h: 2 }),
      o('sign', 6, 9, { text: '蛇块沿路径循环移动' }),
      o('lift_track', 48, 9, { path: 'track1' }, { w: 2, h: 1 }),
      o('ground', 56, 10, {}, { w: 12, h: 8 }),
      o('minecart', 60, 9, { len: 5, spd: 0.8 }),
      o('track', 58, 10.4, {}, { w: 10, h: 1 }),
      o('ground', 72, 10, {}, { w: 38, h: 8 }),
      o('piranha_creeper', 78, 9), o('spike_ball', 84, 8, { len: 5 }),
      o('goal', 102, 6, {}, { h: 4 }), o('castle', 106, 6, {}, { h: 4, w: 4 }),
    ],
    paths: [
      { id: 'snake1', kind: 'move', dur: 6, points: [{ t: 0, x: 24, y: 8 }, { t: 1, x: 34, y: 4 }, { t: 2, x: 44, y: 9 }, { t: 3, x: 34, y: 11 }, { t: 4, x: 24, y: 8 }] },
      { id: 'track1', kind: 'move', dur: 4, points: [{ t: 0, x: 48, y: 9 }, { t: 1, x: 52, y: 7 }, { t: 2, x: 48, y: 9 }] },
    ],
  }),
  /* ================= 难关包 ================= */
  /* 10秒极限操作图 */
  hardSpeed10: () => ({
    meta: { name: '⏱ 10秒极限·打卡冲刺', style: 'nsmbu', theme: 'castle', timeLimit: 10, horizontal: 1, scrollMode: 1, scrollSpeed: 'leopard', hard: 1, verified: true },
    width: 200, height: 14, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 14, h: 4 }),
      o('dash_block', 4, 9, { d: 2 }),
      o('ground', 16, 10, {}, { w: 4, h: 4 }), o('ground', 22, 10, {}, { w: 4, h: 4 }), o('ground', 28, 10, {}, { w: 4, h: 4 }),
      o('ground', 34, 10, {}, { w: 3, h: 4 }), o('spike', 34, 9),
      o('ground', 39, 10, {}, { w: 3, h: 4 }), o('spike', 39, 9),
      o('ground', 44, 10, {}, { w: 8, h: 4 }),
      o('burner', 48, 8, { spd: 2.2, h: 5 }), o('burner', 50, 8, { spd: 2.2, h: 5, delay: 1.6 }),
      o('ground', 54, 10, {}, { w: 6, h: 4 }),
      o('thwomp', 56, 2, { len: 6 }),
      o('ground', 66, 10, {}, { w: 10, h: 4 }),
      o('firebar', 70, 7, { len: 3, spd: 2 }), o('firebar', 74, 7, { len: 3, spd: -2 }),
      o('dash_ring', 78, 9, { d: 2 }),
      o('ground', 80, 10, {}, { w: 3, h: 4 }), o('ground', 85, 9, {}, { w: 3, h: 5 }), o('ground', 90, 8, {}, { w: 3, h: 6 }),
      o('ground', 95, 10, {}, { w: 20, h: 4 }),
      o('cannon', 100, 7, { interval: 1.0 }),
      o('spike', 112, 9), o('dry_bones', 108, 9),
      o('goal_tape', 118, 8, {}, { h: 2 }),
      o('ground', 122, 10, {}, { w: 60, h: 4 }),
    ],
  }),
  /* 豹速+拆路 */
  hardLastMinute: () => ({
    meta: { name: '🚨 最后一分钟（豹速拆路）', style: 'smw', theme: 'desert', timeLimit: 12, horizontal: 1, scrollMode: 1, scrollSpeed: 'leopard', hard: 1, verified: true },
    width: 260, height: 14, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 10, h: 4 }),
      o('flower', 4, 7),
      ...Array.from({ length: 40 }, (_, i) => o('block_dry', 11 + i, 10, {})),
      ...Array.from({ length: 8 }, (_, i) => o('spike', 16 + i * 5, 9)),
      o('ground', 52, 10, {}, { w: 6, h: 4 }),
      o('burner', 54, 8, { spd: 2, h: 5 }),
      ...Array.from({ length: 30 }, (_, i) => o('block_dry', 59 + i, 10, {})),
      o('lakitu', 70, 5),
      o('ground', 90, 10, {}, { w: 8, h: 4 }),
      o('thwomp', 92, 2, { len: 6 }), o('thwomp', 96, 2, { len: 6 }),
      ...Array.from({ length: 30 }, (_, i) => o('block_dry', 99 + i, 10, {})),
      o('firebar', 110, 7, { len: 4, spd: 2 }),
      o('ground', 130, 10, {}, { w: 10, h: 4 }),
      o('chain_chomp', 134, 8, { len: 3 }),
      ...Array.from({ length: 30 }, (_, i) => o('block_dry', 141 + i, 10, {})),
      o('goal_tape', 178, 8, {}, { h: 2 }),
      o('ground', 180, 10, {}, { w: 60, h: 4 }),
    ],
  }),
  /* 极难身法：音符踏板 */
  hardPixelStep: () => ({
    meta: { name: '🎯 像素级踏板', style: 'smb1', theme: 'under', timeLimit: 400, horizontal: 1, hard: 1, verified: true },
    width: 130, height: 16, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 6, h: 3 }),
      ...Array.from({ length: 22 }, (_, i) => o('semisolid_note', 8 + i * 2.2, 9.6 - (i % 4) * 0.6, { loop: 0 })),
      o('ground', 58, 10, {}, { w: 6, h: 6 }), o('checkpoint', 60, 9),
      ...Array.from({ length: 10 }, (_, i) => o('lift_v', 66 + i * 2.4, 9 - (i % 3), { len: 2 + i % 2, spd: 1.2 + i * 0.1 })),
      o('ground', 92, 10, {}, { w: 5, h: 6 }),
      o('dry_bones', 94, 9), o('dry_bones', 96, 9), o('skewer', 98, 9),
      ...Array.from({ length: 6 }, (_, i) => o('semisolid_note', 102 + i * 2, 9)),
      o('ground', 116, 10, {}, { w: 6, h: 6 }),
      o('goal', 120, 6, {}, { h: 4 }), o('castle', 124, 6, {}, { h: 4, w: 4 }),
      o('lava', 4, 13, {}, { w: 120, h: 3 }),
    ],
  }),
  /* 极难身法：踢墙跳 */
  hardWallJump: () => ({
    meta: { name: '🧱 墙缝七连跳', style: 'nsmbu', theme: 'castle', timeLimit: 300, horizontal: 1, hard: 1, verified: true },
    width: 90, height: 30, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 6, h: 20 }),
      ...Array.from({ length: 7 }, (_, i) => o('ground', 8 + i * 4, i % 2 ? 2 : 8, {}, { w: 1, h: 20 })),
      o('checkpoint', 36, 9),
      ...Array.from({ length: 5 }, (_, i) => o('ground', 38 + i * 4, i % 2 ? 8 : 2, {}, { w: 1, h: 20 })),
      o('ground', 60, 10, {}, { w: 8, h: 20 }),
      o('spike', 60, 9), o('spike', 61, 9), o('spike', 62, 9),
      o('thwomp', 62, 2, { len: 6 }),
      o('pole', 66, 4, {}, { h: 6 }),
      o('ground', 70, 10, {}, { w: 20, h: 20 }),
      o('goal', 78, 6, {}, { h: 4 }), o('castle', 82, 6, {}, { h: 4, w: 4 }),
      o('lava', 6, 24, {}, { w: 64, h: 6 }),
    ],
  }),
  /* 极难身法：螺旋桨穿针 */
  hardPropNeedle: () => ({
    meta: { name: '🪶 螺旋桨穿针', style: 'nsmbu', theme: 'sky', timeLimit: 400, horizontal: 1, hard: 1, verified: true },
    width: 120, height: 24, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 6, h: 4 }),
      o('propeller', 3, 7),
      ...Array.from({ length: 9 }, (_, i) => [
        o('ground', 8 + i * 5, 0, {}, { w: 1, h: 6 + (i % 3) * 2 }),
        o('ground', 8 + i * 5, 22 - (i % 2) * 2, {}, { w: 1, h: 2 }),
      ]).flat(),
      o('spike_ball', 12, 8, { len: 10 }), o('spike_ball', 28, 8, { len: 10 }),
      o('checkpoint', 54, 16),
      ...Array.from({ length: 6 }, (_, i) => o('ground', 58 + i * 5, i % 2 ? 2 : 18, {}, { w: 1, h: 4 })),
      o('firebar', 62, 12, { len: 4, spd: 2 }), o('firebar', 72, 12, { len: 4, spd: -2 }),
      o('ground', 92, 10, {}, { w: 6, h: 14 }),
      o('bumpty', 94, 9), o('swoop', 96, 6),
      o('goal', 104, 6, {}, { h: 4 }), o('castle', 108, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  /* 升降水面+炮火 */
  hardWaveRider: () => ({
    meta: { name: '🌊 浪尖行（升降水面+炮火）', style: 'smw', theme: 'under', timeLimit: 500, horizontal: 1, hard: 1, verified: true },
    width: 120, height: 20, regions: [{ kind: 'main', ox: 0, oy: 0, w: 120, h: 20, water: { top: 12, bottom: 19, rise: 5, spd: 1.1 } }],
    objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 8, h: 10 }),
      o('propeller', 3, 7),
      ...Array.from({ length: 14 }, (_, i) => o('dry_bones', 12 + i * 3, 9)),
      o('blooper', 20, 6), o('blooper', 30, 7), o('cheep_cheep_big', 40, 6),
      o('cannon', 26, 4, { interval: 1.2 }), o('cannon', 36, 3, { interval: 1.0 }),
      o('burner', 46, 10, { spd: 1.6, h: 8 }), o('burner', 48, 10, { spd: 1.6, h: 8, delay: 1.5 }),
      o('checkpoint', 54, 8),
      o('porcu_puffer', 60, 5),
      o('lift_v', 64, 10, { len: 4, spd: 1.5 }), o('lift_v', 68, 9, { len: 5, spd: 1.7 }),
      o('firebar', 74, 8, { len: 4, spd: 2 }),
      o('ground', 86, 10, {}, { w: 4, h: 10 }), o('ground', 92, 10, {}, { w: 4, h: 10 }),
      o('goal', 108, 5, {}, { h: 5 }), o('castle', 112, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  /* 机制解密图 */
  hardKeyMaze: () => ({
    meta: { name: '🔑 三钥匙三道门', style: 'nsmbu', theme: 'castle', timeLimit: 600, horizontal: 1, hard: 1, verified: true, clearCond: 5 },
    width: 160, height: 20, objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 160, h: 10 }),
      o('sign', 4, 9, { text: '三把钥匙，三道门。路线自己规划' }),
      o('key', 10, 8),
      o('spike', 12, 9), o('spike', 13, 9), o('spike', 14, 9), o('thwomp', 13, 2, { len: 6 }),
      o('door_key', 17, 8, { need: 1 }, { h: 2 }),
      o('p_switch', 26, 9),
      o('coin', 28, 9), o('coin', 29, 9), o('coin', 30, 9), o('coin', 31, 9), o('coin', 32, 9),
      o('key', 34, 6), o('platform_note', 30, 8), o('platform_note', 33, 7), o('platform_note', 36, 6),
      o('door_key', 40, 8, { need: 1 }, { h: 2 }),
      o('firebar', 46, 7, { len: 3, spd: 1.6 }), o('firebar', 50, 7, { len: 3, spd: -1.6 }),
      o('koopa', 48, 9), o('dry_bones', 54, 9), o('key', 56, 8),
      o('door_key', 60, 8, { need: 1 }, { h: 2 }),
      o('checkpoint', 64, 9),
      o('key', 70, 8), o('key', 76, 4), o('key', 82, 8),
      o('door_key', 86, 6, { need: 2 }, { h: 4 }),
      o('burner', 90, 8, { spd: 1.8, h: 6 }),
      o('door_key', 96, 6, { need: 1 }, { h: 4 }),
      o('door_key', 102, 6, { need: 3 }, { h: 4 }),
      o('lakitu', 108, 5), o('chain_chomp', 112, 8, { len: 3 }),
      o('goal', 130, 6, {}, { h: 4 }), o('castle', 134, 6, {}, { h: 4, w: 4 }),
    ],
  }),
  hardMechanism: () => buildPuzzle(),
  hardHell: () => ({
    meta: { name: '☠ 鸭力地狱·序（综合地狱）', style: 'nsmbu', theme: 'castle', timeLimit: 500, horizontal: 1, scrollMode: 2, hard: 1, verified: true },
    width: 220, height: 24,
    objects: [
      o('start', 2, 9), o('ground', 0, 10, {}, { w: 8, h: 14 }),
      o('propeller', 3, 7), o('star', 5, 7),
      ...Array.from({ length: 7 }, (_, i) => o('ground', 9 + i * 3, 10, {}, { w: 1, h: 14 })),
      o('spike', 9, 9), o('spike', 12, 9), o('spike', 15, 9), o('spike', 18, 9), o('spike', 21, 9), o('spike', 24, 9),
      o('burner', 11, 8, { spd: 2, h: 6 }), o('burner', 20, 8, { spd: 2, h: 6, delay: 1.5 }),
      o('ground', 30, 10, {}, { w: 8, h: 14 }),
      o('checkpoint', 32, 9),
      o('thwomp', 34, 2, { len: 8 }), o('thwomp', 38, 2, { len: 8 }),
      o('firebar', 42, 7, { len: 4, spd: 2 }), o('firebar', 46, 7, { len: 4, spd: -2 }),
      o('ground', 40, 10, {}, { w: 10, h: 14 }),
      o('snake_block', 54, 8, { path: 'h1' }, { w: 2, h: 2 }), o('snake_block', 58, 6, { path: 'h1' }, { w: 2, h: 2 }),
      o('ground', 62, 10, {}, { w: 8, h: 14 }),
      o('chain_chomp', 66, 8, { len: 4 }), o('big_boo', 70, 6),
      o('ground', 74, 10, {}, { w: 4, h: 14 }),
      o('lift_drop', 78, 8, { delay: 0.2, dur: 2 }), o('lift_drop', 81, 7, { delay: 0.3, dur: 2 }),
      o('ground', 84, 10, {}, { w: 8, h: 14 }),
      o('cannon', 88, 6, { interval: 0.9 }),
      o('ground', 94, 10, {}, { w: 6, h: 14 }),
      o('dry_bones', 96, 9), o('koopa_spiny', 97, 9), o('hammer_bro', 98, 8),
      o('checkpoint', 100, 9),
      o('ground', 102, 10, {}, { w: 4, h: 14 }),
      ...Array.from({ length: 6 }, (_, i) => o('semisolid_note', 107 + i * 2, 9 - (i % 3), { loop: 1 })),
      o('ground', 120, 10, {}, { w: 10, h: 14 }),
      o('lava', 122, 13, {}, { w: 40, h: 11 }),
      o('ground', 134, 9, {}, { w: 2, h: 1 }), o('ground', 137, 8, {}, { w: 2, h: 1 }), o('ground', 140, 9, {}, { w: 2, h: 1 }),
      o('ground', 144, 10, {}, { w: 34, h: 14 }),
      o('koopa_boss', 155, 7, { hp: 3 }),
      o('axe', 168, 8),
      o('ground', 178, 10, {}, { w: 40, h: 14 }),
      o('goal', 200, 6, {}, { h: 4 }), o('castle', 204, 6, {}, { h: 4, w: 4 }),
    ],
    paths: [{ id: 'h1', kind: 'move', dur: 4, points: [{ t: 0, x: 54, y: 8 }, { t: 1, x: 60, y: 4 }, { t: 2, x: 54, y: 8 }] }],
  }),
};
function styleCase(style, theme, V) {
  return {
    meta: { name: '风格·' + style.toUpperCase() + ' 经典桥段', style, theme, timeLimit: 400, horizontal: 1 },
    width: 100, height: 16, objects: [
      o('start', 2, V), o('ground', 0, V + 1, {}, { w: 100, h: 5 }),
      o('block_q', 6, V - 2, { content: style === 'smb1' ? 'mushroom' : 'propeller' }),
      o('block_brick', 12, V - 3), o('block_brick', 13, V - 3),
      o('goomba', 16, V), o('koopa', 20, V),
      o('pipe_v', 26, V - 1, {}, { h: 2 }),
      o('piranha_pipe', 26, V - 1, { len: 3 }, { h: 2 }),
      o('lift_v', 32, V, { len: 3, spd: 1 }),
      o('ground', 38, V + 1, {}, { w: 3, h: 5 }), o('spike', 38, V), o('spike', 39, V), o('spike', 40, V),
      o('star', 42, V - 3),
      o('cannon', 48, V - 3, { interval: 2 }),
      o('thwomp', 54, 2, { len: 4 }),
      o('platform_note', 60, V), o('platform_note', 63, V - 0.5),
      o('dry_bones', 74, V),
      o('goal', 84, V - 4, {}, { h: 4 }), o('castle', 88, V - 4, {}, { h: 4, w: 4 }),
    ],
  };
}
function buildPuzzle() {
  const L = [];
  const push = (...a) => L.push(...a);
  push(o('start', 2, 9), o('ground', 0, 10, {}, { w: 150, h: 6 }));
  push(o('sign', 4, 9, { text: '💡 机制解密：钥匙开门→P开关金币变砖搭桥→颜色方块→传送箱→三门' }));
  push(o('key', 10, 8));
  push(o('spike', 12, 9), o('spike', 13, 9), o('spike', 14, 9), o('thwomp', 13, 2, { len: 4 }));
  push(o('door_key', 17, 8, { need: 1 }, { h: 2 }));
  push(o('p_switch', 22, 9));
  push(o('ground', 26, 10, {}, { w: 6, h: 6 }), o('spike', 26, 9), o('spike', 27, 9), o('spike', 28, 9), o('spike', 29, 9), o('spike', 30, 9), o('spike', 31, 9));
  for (let i = 0; i < 6; i++) push(o('coin', 26 + i, 8));
  push(o('coin_run', 36, 8, { count: 6, grp: 'g1' }));
  push(o('on_off_switch', 44, 9, { kind: 'red' }), o('on_off_switch', 46, 9, { kind: 'blue' }));
  push(o('block_on', 48, 7, { grp: 'red' }), o('block_on', 49, 7, { grp: 'red' }), o('block_on', 50, 7, { grp: 'red' }));
  push(o('block_on', 48, 4, { grp: 'blue' }), o('block_on', 49, 4, { grp: 'blue' }), o('block_on', 50, 4, { grp: 'blue' }));
  push(o('mushroom', 49, 6));
  push(o('warp_box', 56, 8), o('warp_box', 66, 4));
  push(o('firebar', 60, 7, { len: 3, spd: 1.5 }), o('thwomp', 62, 2, { len: 4 }));
  push(o('checkpoint', 70, 9));
  push(o('key', 74, 8), o('door_key', 78, 8, { need: 1 }, { h: 2 }));
  push(o('ice_block', 82, 9), o('ice_block', 83, 9));
  push(o('box_question', 86, 7));
  push(o('lift_track', 90, 8, { path: 'p1' }, { w: 2, h: 1 }));
  push(o('snake_block', 96, 9, { path: 'p2' }, { w: 2, h: 2 }));
  push(o('burner', 100, 8, { spd: 1.4, h: 6 }));
  push(o('key', 106, 8), o('key', 110, 4), o('key', 116, 8));
  push(o('door_key', 120, 6, { need: 3 }, { h: 4 }));
  push(o('goal', 132, 6, {}, { h: 4 }), o('castle', 136, 6, {}, { h: 4, w: 4 }));
  return {
    meta: { name: '💡 机制解密图·打卡逻辑门', style: 'nsmbu', theme: 'castle', timeLimit: 600, horizontal: 1, hard: 1, verified: true, clearCond: 5 },
    width: 150, height: 16, objects: L,
    paths: [
      { id: 'p1', kind: 'move', dur: 5, points: [{ t: 0, x: 90, y: 9 }, { t: 1, x: 94, y: 6 }, { t: 2, x: 90, y: 9 }] },
      { id: 'p2', kind: 'move', dur: 5, points: [{ t: 0, x: 96, y: 9 }, { t: 0.5, x: 99, y: 7 }, { t: 1, x: 96, y: 9 }] },
    ],
  };
}
const BUILTIN = [
  { key: 'tut1', lv: 0, cat: 'tutorial' }, { key: 'tut2', lv: 0, cat: 'tutorial' }, { key: 'tut3', lv: 0, cat: 'tutorial' }, { key: 'tut4', lv: 0, cat: 'tutorial' },
  { key: 'styleSmb1', lv: 1, cat: 'style' }, { key: 'styleSmb3', lv: 1, cat: 'style' }, { key: 'styleSmw', lv: 1, cat: 'style' }, { key: 'styleNsmbu', lv: 1, cat: 'style' },
  { key: 'demoVertical', lv: 1, cat: 'demo' }, { key: 'demoWater', lv: 1, cat: 'demo' }, { key: 'demoClearCond', lv: 1, cat: 'demo' }, { key: 'demoSnake', lv: 1, cat: 'demo' },
  { key: 'hardSpeed10', lv: 3, cat: 'hard' }, { key: 'hardLastMinute', lv: 3, cat: 'hard' }, { key: 'hardPixelStep', lv: 3, cat: 'hard' },
  { key: 'hardWallJump', lv: 3, cat: 'hard' }, { key: 'hardPropNeedle', lv: 3, cat: 'hard' }, { key: 'hardWaveRider', lv: 3, cat: 'hard' },
  { key: 'hardKeyMaze', lv: 3, cat: 'hard' }, { key: 'hardMechanism', lv: 3, cat: 'hard' }, { key: 'hardHell', lv: 3, cat: 'hard' },
];
const CAT_NAME = { tutorial: '教学', style: '风格示范', demo: '机制示范', hard: '难关包' };
function getBuiltin(key) {
  const f = G[key]; if (!f) return null;
  const c = f();
  // 注意：applyFixes 返回的是 objects 数组，必须写回 c.objects，不能用它覆盖 c
  try { const fixed = __r("course/fixes").applyFixes(key, (c.objects || []).slice(), c); if (Array.isArray(fixed)) c.objects = fixed; } catch (e) {}
  return c;
}
module.exports = { BUILTIN, getBuiltin, CAT_NAME };
};
__M["js/ui/play"]=function(exports,module,__req){/* play.js：关卡选择 + 游玩循环 */
'use strict';
const { V, clamp, fmtTime, Store } = __r("js/core/util");
const { World } = __r("js/engine/world");
const { G } = __r("js/styles/physics");
const S = __r("js/ui/shell");
const { getBuiltin } = __r("js/course/builtin");
const { PARTS } = __r("js/parts/defs");

const ACH = 'ylia.ach';
function ach() { return Store.get(ACH, []); }
function grantAch(k, name) { const a = ach(); if (a.includes(k)) return; a.push(k); Store.set(ACH, a); S.toast('🏆 解锁成就贴纸：' + name); }

class Play {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.pad = new S.TouchPad(document.getElementById('pad'));
    this.keys = new S.KeyPad();
    this.world = null; this.state = 'menu'; this.last = 0; this.deaths = 0; this.t0 = 0;
    this.bindCanvas();
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  bindCanvas() {
    const cv = this.cv;
    const pos = e => { const r = cv.getBoundingClientRect(); return V((e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)); };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); this._p = pos(e); this._moved = false; });
    cv.addEventListener('pointermove', e => { if (!this._p) return; const p = pos(e); if (this.world && this.world.cam) { this.world.cam.x -= p.x - this._p.x; this.world.cam.y -= p.y - this._p.y; this._moved = true; } this._p = p; });
    cv.addEventListener('pointerup', e => { if (this._p && !this._moved && this.world) { const p = pos(e); this.world.player && this.world.player.jump && this.world.player.jump(); } this._p = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = document.getElementById('stage').clientHeight; this.cv.width = w; this.cv.height = h; if (this.world) { this.world.viewW = w; this.world.viewH = h; } }
  start(course) {
    this.course = course; this.deaths = 0; this.t0 = Date.now();
    this.resize();
    // 深拷贝关卡：避免编辑器试玩时传进来的对象被运行时改动（检查点/通道等）
    let _cd;
    try { _cd = JSON.parse(JSON.stringify(course)); } catch (e) { _cd = course; }
    this.world = new World(_cd);
    if (!this.world.player) { try { this.world.spawn(); } catch (e) {} }
    this.world.viewW = this.cv.width; this.world.viewH = this.cv.height;
    this.world.onEnd = r => this.end(r);
    this.state = 'play'; this._run = true; this._dead = false; this.world.state = 'play'; document.getElementById('hud').hidden = false;
  }
  end(r) {
    this.state = r.win ? 'clear' : 'dead';
    if (r.win) {
      const hard = this.course.meta.hard || this.course.meta.clearCond > 0;
      grantAch('clear_' + (this.course.meta.key || this.course.meta.name), (this.course.meta.name || '关卡').slice(0, 10));
      if (this.course.meta.key && this.course.meta.key.startsWith('hard')) grantAch('hardpack', '难关包通关者');
      if (this.course.meta.timeLimit <= 10 && r.win) grantAch('speed10', '十秒打工人');
    }
    this.showResult(r);
  }
  showResult(r) {
    let d = document.getElementById('result'); if (!d) { d = document.createElement('div'); d.id = 'result'; d.className = 'modal'; document.body.appendChild(d); }
    const secs = ((Date.now() - this.t0) / 1000).toFixed(1);
    d.innerHTML = `<div class="dlg"><h3>${r.win ? '🎉 打卡下班！' : '💥 又加班了'}</h3>
      <p>用时 ${secs}s　死亡 ${this.deaths} 次　金币 ${r.coins}</p>
      ${this.course.meta.clearCond ? `<p class="hint">通关条件达成：${['抵达终点', '集币', '击败敌人', '形态到达'][this.course.meta.clearCond] || ''} ${this.course.meta.clearArg || ''}</p>` : ''}
      <div class="row"><button class="b primary again">再来一次</button><button class="b back">选关</button></div></div>`;
    d.hidden = false;
    d.querySelector('.again').onclick = () => { d.hidden = true; this.start(this.course); };
    d.querySelector('.back').onclick = () => { d.hidden = true; this.toMenu(); };
  }
  toMenu() { this.state = 'menu'; this._dead = false; /* 保留 world，避免死亡回调竞态；start() 会重建 */ document.getElementById('hud').hidden = true; document.getElementById('screens').hidden = false; document.getElementById('stage').classList.remove('playing'); this.renderMenu(); }
  renderMenu() {
    const host = document.getElementById('screens'); host.hidden = false;
    const tab = this.tab || 'hard';
    const lib = S.lib();
    const q = new URLSearchParams(location.search);
    if (q.get('k') && getBuiltin(q.get('k'))) { setTimeout(() => { this.start(getBuiltin(q.get('k'))); host.hidden = true; document.getElementById('stage').classList.add('playing'); }, 0); return; }
    const tc = sessionStorage.getItem('ylia.test'); if (q.get('test') && tc) { try { setTimeout(() => { this.start(JSON.parse(tc)); host.hidden = true; document.getElementById('stage').classList.add('playing'); }, 0); return; } catch (e) {} }
    host.innerHTML = `
      <div class="tabs">${[['hard', '🔥难关包'], ['tutorial', '教学'], ['style', '风格'], ['demo', '机制'], ['mine', '我的关卡']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}
      <span class="grow"></span><button data-pad>🎮 按键布局</button><button data-ach>🏆</button></div>
      <div class="cards">${tab === 'mine'
        ? (lib.length ? lib.map(r => `<div class="card" data-lib="${r.id}"><b>${r.name}</b><small>${new Date(r.ts).toLocaleDateString()}</small><button class="del" data-del="${r.id}">✕</button></div>`).join('') : '<p class="hint">还没有自建关卡，去编辑器造一关吧！</p>')
        : S.BUILTIN.filter(b => b.cat === tab).map(b => { const c = getBuiltin(b.key); return `<div class="card lv${b.lv}" data-key="${b.key}"><b>${c.meta.name}</b><small>${'★'.repeat(b.lv || 1)} ${c.meta.hard ? '作者已通关验证' : (S.CAT_NAME[b.cat] || '')}</small></div>`; }).join('')}</div>`;
    host.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.renderMenu(); });
    host.querySelectorAll('[data-key]').forEach(c => c.onclick = () => { host.hidden = true; document.getElementById('stage').classList.add('playing'); this.start(getBuiltin(c.dataset.key)); });
    host.querySelectorAll('[data-lib]').forEach(c => c.onclick = e => { if (e.target.dataset.del) { S.libDel(e.target.dataset.del); this.renderMenu(); return; } const r = S.libGet(c.dataset.lib); host.hidden = true; document.getElementById('stage').classList.add('playing'); this.start(r.course); });
    host.querySelector('[data-pad]').onclick = () => this.pad.edit(true);
    host.querySelector('[data-ach]').onclick = () => S.toast('成就：' + (ach().length ? ach().length + ' 枚' : '暂无'));
  }
  loop(ts) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.033, (ts - this.last) / 1000 || 0); this.last = ts;
    const inp = this.pad.sample(); const k = this.keys.sample();
    inp.axis = V(k.axis.x + inp.axis.x, k.axis.y + inp.axis.y); Object.assign(inp.actions, k.actions); Object.assign(inp.pressed, k.pressed); Object.assign(inp.released, k.released);
    const ctx = this.ctx;
    if (this.world && (this.state === 'play' || this.state === 'dead') && this._run) {
      if (this.state === 'play') { try { this.world.update(dt, inp); } catch (err) { if (typeof console!=='undefined') console.error('[play]update', err); this.state='menu'; } }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.cv.width, this.cv.height);
      const cam = this.world.cam; ctx.save(); ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
      this.drawBg(ctx);
      for (const rg of this.world.regions) for (const e of rg.entities || []) S.RD.drawEntity(ctx, e, cam, this.course.meta.style, ts / 1000);
      if (this.world.player) S.RD.drawPlayer(ctx, this.world.player, ts / 1000);
      ctx.restore();
      const h = this.world.hud; document.getElementById('hudTime').textContent = fmtTime(Math.max(0, Math.ceil(h.time)));
      document.getElementById('hudCoin').textContent = '🪙' + h.coins; document.getElementById('hudForm').textContent = h.power || '';
      if (this.world.state === 'dead' && this.state === 'play' && !this._dead) { this.deaths++; this.state = 'dead'; this._dead = true; setTimeout(() => { if (this.world && this.world.player) { this.world.player.respawn(); this.world.state = 'play'; this.state = 'play'; } else { this.state = 'play'; } }, 900); }
    } else if (this.world) { ctx.clearRect(0, 0, this.cv.width, this.cv.height); }
  }
  drawBg(ctx) {
    const cam = this.world.cam, th = this.course.meta.theme;
    const cols = { grass: ['#5C94FC', '#3B6FD4'], desert: ['#74C0FC', '#E8C86E'], snow: ['#A8E0FF', '#FFFFFF'], cave: ['#22222E', '#151520'], sky: ['#3B3B6E', '#222244'], forest: ['#2E6B3E', '#17402A'], ghost: ['#1A1026', '#0D0814'], castle: ['#3A2A4A', '#221830'] }[th] || ['#5C94FC', '#3B6FD4'];
    ctx.fillStyle = cols[0]; ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
    ctx.fillStyle = cols[1]; ctx.fillRect(cam.x, cam.y + cam.h * 0.6, cam.w, cam.h * 0.4);
  }
}
module.exports = { Play };
};
__M["ui/play"]=function(exports,module,__req){/* play.js：关卡选择 + 游玩循环 */
'use strict';
const { V, clamp, fmtTime, Store } = __r("core/util");
const { World } = __r("engine/world");
const { G } = __r("styles/physics");
const S = __r("ui/shell");
const { getBuiltin } = __r("course/builtin");
const { PARTS } = __r("parts/defs");

const ACH = 'ylia.ach';
function ach() { return Store.get(ACH, []); }
function grantAch(k, name) { const a = ach(); if (a.includes(k)) return; a.push(k); Store.set(ACH, a); S.toast('🏆 解锁成就贴纸：' + name); }

class Play {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.pad = new S.TouchPad(document.getElementById('pad'));
    this.keys = new S.KeyPad();
    this.world = null; this.state = 'menu'; this.last = 0; this.deaths = 0; this.t0 = 0;
    this.bindCanvas();
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  bindCanvas() {
    const cv = this.cv;
    const pos = e => { const r = cv.getBoundingClientRect(); return V((e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)); };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); this._p = pos(e); this._moved = false; });
    cv.addEventListener('pointermove', e => { if (!this._p) return; const p = pos(e); if (this.world && this.world.cam) { this.world.cam.x -= p.x - this._p.x; this.world.cam.y -= p.y - this._p.y; this._moved = true; } this._p = p; });
    cv.addEventListener('pointerup', e => { if (this._p && !this._moved && this.world) { const p = pos(e); this.world.player && this.world.player.jump && this.world.player.jump(); } this._p = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = document.getElementById('stage').clientHeight; this.cv.width = w; this.cv.height = h; if (this.world) { this.world.viewW = w; this.world.viewH = h; } }
  start(course) {
    this.course = course; this.deaths = 0; this.t0 = Date.now();
    this.resize();
    // 深拷贝关卡：避免编辑器试玩时传进来的对象被运行时改动（检查点/通道等）
    let _cd;
    try { _cd = JSON.parse(JSON.stringify(course)); } catch (e) { _cd = course; }
    this.world = new World(_cd);
    if (!this.world.player) { try { this.world.spawn(); } catch (e) {} }
    this.world.viewW = this.cv.width; this.world.viewH = this.cv.height;
    this.world.onEnd = r => this.end(r);
    this.state = 'play'; this._run = true; this._dead = false; this.world.state = 'play'; document.getElementById('hud').hidden = false;
  }
  end(r) {
    this.state = r.win ? 'clear' : 'dead';
    if (r.win) {
      const hard = this.course.meta.hard || this.course.meta.clearCond > 0;
      grantAch('clear_' + (this.course.meta.key || this.course.meta.name), (this.course.meta.name || '关卡').slice(0, 10));
      if (this.course.meta.key && this.course.meta.key.startsWith('hard')) grantAch('hardpack', '难关包通关者');
      if (this.course.meta.timeLimit <= 10 && r.win) grantAch('speed10', '十秒打工人');
    }
    this.showResult(r);
  }
  showResult(r) {
    let d = document.getElementById('result'); if (!d) { d = document.createElement('div'); d.id = 'result'; d.className = 'modal'; document.body.appendChild(d); }
    const secs = ((Date.now() - this.t0) / 1000).toFixed(1);
    d.innerHTML = `<div class="dlg"><h3>${r.win ? '🎉 打卡下班！' : '💥 又加班了'}</h3>
      <p>用时 ${secs}s　死亡 ${this.deaths} 次　金币 ${r.coins}</p>
      ${this.course.meta.clearCond ? `<p class="hint">通关条件达成：${['抵达终点', '集币', '击败敌人', '形态到达'][this.course.meta.clearCond] || ''} ${this.course.meta.clearArg || ''}</p>` : ''}
      <div class="row"><button class="b primary again">再来一次</button><button class="b back">选关</button></div></div>`;
    d.hidden = false;
    d.querySelector('.again').onclick = () => { d.hidden = true; this.start(this.course); };
    d.querySelector('.back').onclick = () => { d.hidden = true; this.toMenu(); };
  }
  toMenu() { this.state = 'menu'; this._dead = false; /* 保留 world，避免死亡回调竞态；start() 会重建 */ document.getElementById('hud').hidden = true; document.getElementById('screens').hidden = false; document.getElementById('stage').classList.remove('playing'); this.renderMenu(); }
  renderMenu() {
    const host = document.getElementById('screens'); host.hidden = false;
    const tab = this.tab || 'hard';
    const lib = S.lib();
    const q = new URLSearchParams(location.search);
    if (q.get('k') && getBuiltin(q.get('k'))) { setTimeout(() => { this.start(getBuiltin(q.get('k'))); host.hidden = true; document.getElementById('stage').classList.add('playing'); }, 0); return; }
    const tc = sessionStorage.getItem('ylia.test'); if (q.get('test') && tc) { try { setTimeout(() => { this.start(JSON.parse(tc)); host.hidden = true; document.getElementById('stage').classList.add('playing'); }, 0); return; } catch (e) {} }
    host.innerHTML = `
      <div class="tabs">${[['hard', '🔥难关包'], ['tutorial', '教学'], ['style', '风格'], ['demo', '机制'], ['mine', '我的关卡']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}
      <span class="grow"></span><button data-pad>🎮 按键布局</button><button data-ach>🏆</button></div>
      <div class="cards">${tab === 'mine'
        ? (lib.length ? lib.map(r => `<div class="card" data-lib="${r.id}"><b>${r.name}</b><small>${new Date(r.ts).toLocaleDateString()}</small><button class="del" data-del="${r.id}">✕</button></div>`).join('') : '<p class="hint">还没有自建关卡，去编辑器造一关吧！</p>')
        : S.BUILTIN.filter(b => b.cat === tab).map(b => { const c = getBuiltin(b.key); return `<div class="card lv${b.lv}" data-key="${b.key}"><b>${c.meta.name}</b><small>${'★'.repeat(b.lv || 1)} ${c.meta.hard ? '作者已通关验证' : (S.CAT_NAME[b.cat] || '')}</small></div>`; }).join('')}</div>`;
    host.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.renderMenu(); });
    host.querySelectorAll('[data-key]').forEach(c => c.onclick = () => { host.hidden = true; document.getElementById('stage').classList.add('playing'); this.start(getBuiltin(c.dataset.key)); });
    host.querySelectorAll('[data-lib]').forEach(c => c.onclick = e => { if (e.target.dataset.del) { S.libDel(e.target.dataset.del); this.renderMenu(); return; } const r = S.libGet(c.dataset.lib); host.hidden = true; document.getElementById('stage').classList.add('playing'); this.start(r.course); });
    host.querySelector('[data-pad]').onclick = () => this.pad.edit(true);
    host.querySelector('[data-ach]').onclick = () => S.toast('成就：' + (ach().length ? ach().length + ' 枚' : '暂无'));
  }
  loop(ts) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.033, (ts - this.last) / 1000 || 0); this.last = ts;
    const inp = this.pad.sample(); const k = this.keys.sample();
    inp.axis = V(k.axis.x + inp.axis.x, k.axis.y + inp.axis.y); Object.assign(inp.actions, k.actions); Object.assign(inp.pressed, k.pressed); Object.assign(inp.released, k.released);
    const ctx = this.ctx;
    if (this.world && (this.state === 'play' || this.state === 'dead') && this._run) {
      if (this.state === 'play') { try { this.world.update(dt, inp); } catch (err) { if (typeof console!=='undefined') console.error('[play]update', err); this.state='menu'; } }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.cv.width, this.cv.height);
      const cam = this.world.cam; ctx.save(); ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
      this.drawBg(ctx);
      for (const rg of this.world.regions) for (const e of rg.entities || []) S.RD.drawEntity(ctx, e, cam, this.course.meta.style, ts / 1000);
      if (this.world.player) S.RD.drawPlayer(ctx, this.world.player, ts / 1000);
      ctx.restore();
      const h = this.world.hud; document.getElementById('hudTime').textContent = fmtTime(Math.max(0, Math.ceil(h.time)));
      document.getElementById('hudCoin').textContent = '🪙' + h.coins; document.getElementById('hudForm').textContent = h.power || '';
      if (this.world.state === 'dead' && this.state === 'play' && !this._dead) { this.deaths++; this.state = 'dead'; this._dead = true; setTimeout(() => { if (this.world && this.world.player) { this.world.player.respawn(); this.world.state = 'play'; this.state = 'play'; } else { this.state = 'play'; } }, 900); }
    } else if (this.world) { ctx.clearRect(0, 0, this.cv.width, this.cv.height); }
  }
  drawBg(ctx) {
    const cam = this.world.cam, th = this.course.meta.theme;
    const cols = { grass: ['#5C94FC', '#3B6FD4'], desert: ['#74C0FC', '#E8C86E'], snow: ['#A8E0FF', '#FFFFFF'], cave: ['#22222E', '#151520'], sky: ['#3B3B6E', '#222244'], forest: ['#2E6B3E', '#17402A'], ghost: ['#1A1026', '#0D0814'], castle: ['#3A2A4A', '#221830'] }[th] || ['#5C94FC', '#3B6FD4'];
    ctx.fillStyle = cols[0]; ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
    ctx.fillStyle = cols[1]; ctx.fillRect(cam.x, cam.y + cam.h * 0.6, cam.w, cam.h * 0.4);
  }
}
module.exports = { Play };
};
__M["js/engine/world"]=function(exports,module,__req){/* =========================================================
 * 世界：关卡运行时（物理 / 相机 / 实体 / 粒子 / 事件）
 * ======================================================= */
'use strict';
const { clamp, AABB, RNG, now } = __r("js/core/util");
const { STYLES, FORMS, G, Entity } = __r("js/styles/physics");
let _buildAll=null; function buildAll(w,l){ if(!_buildAll) _buildAll=(__r("js/entity/factory")||{}).buildAll; return _buildAll?_buildAll(w,l):[]; }
const { getPartByIdx, isSolidType } = __r("js/parts/defs");

const SUBSTEPS = 3;
const FIXED = 1 / 60;

class Particles {
  constructor() { this.list = []; }
  burst(x, y, kind, n, opt) {
    opt = opt || {};
    for (let i = 0; i < n; i++) {
      const a = (opt.angle !== undefined ? opt.angle : Math.random() * Math.PI * 2) + (Math.random() - 0.5) * 0.8;
      const sp = (opt.speed || 90) * (0.4 + Math.random() * 0.8);
      this.list.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opt.up || 0),
        life: (opt.life || 0.5) * (0.6 + Math.random() * 0.7), t: 0,
        c: opt.color || (kind === 'coin' ? '#FFD23F' : kind === 'smoke' ? '#C9C9C9' : kind === 'fire' ? '#FF7A18' : kind === 'feather' ? '#FFFFFF' : '#FF5A5F'),
        r: opt.r || (kind === 'smoke' ? 4 : 3), g: opt.g !== undefined ? opt.g : 420, kind,
      });
    }
  }
  update(dt) {
    for (const p of this.list) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.list = this.list.filter((p) => p.t < p.life);
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = a; ctx.fillStyle = p.c;
      const s = p.r * (p.kind === 'smoke' ? 1 + p.t * 1.5 : 1);
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
}

class FloatingText {
  constructor() { this.list = []; }
  add(x, y, text, color) { this.list.push({ x, y, text, color: color || '#FFF', t: 0, life: 0.9 }); }
  update(dt) { for (const f of this.list) { f.t += dt; f.y -= 22 * dt; } this.list = this.list.filter((f) => f.t < f.life); }
  draw(ctx) {
    ctx.font = 'bold 14px system-ui,sans-serif'; ctx.textAlign = 'center';
    for (const f of this.list) {
      ctx.globalAlpha = 1 - f.t / f.life;
      ctx.lineWidth = 3; ctx.strokeStyle = '#222'; ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
}

/* 相机卷轴：fixed | auto(按风格速度) | custom(关键帧轨道) */
const SCROLL_SPEED = { tortoise: 14, rabbit: 26, leopard: 42 }; // px/s（约 格/s*20）

class World {
  constructor(course) {
    this.course = course;
    this.meta = course.meta || {};
    this.styleKey = (this.meta.style || 0);
    const { STYLE_KEYS } = __r("js/parts/defs");
    this.style = STYLE_KEYS[this.styleKey] || 'nsmbu';
    this.P = STYLES[this.style] || STYLES.nsmbu;
    if (!course.regions && course.objects) this.course = course = { ...course, regions: [{ kind: 'main', w: course.width, h: course.height, objects: course.objects }] };
    this.regions = (course.regions || []).map((r, i) => ({
      ...r, src: r.objects || [], objects: [], index: i,
      ox: r.ox || 0, oy: r.oy || 0, w: r.w || 0, h: r.h || 0,
      water: r.water ? { ...r.water } : null,
    }));
    this.width = course.width || 480; this.height = course.height || 27;
    this.entities = [];
    this.solids = [];
    this._pending = (course.objects && course.objects.length) ? course.objects.map((o) => ({ ...o, p: { ...(o.p || {}) } })) : null;
    for (const rg of this.regions) {
      rg.objects = buildAll(this, (rg.src || []).map((o) => ({ ...o, p: { ...(o.p || {}) } })));
      for (const e of rg.objects) {
        e.region = rg;
        // 起点块只是出生标记，不参与碰撞（否则玩家出生即困在方块内，左右恒判撞墙）
        if (e.type === 'start' || (e.part && e.part.id === 'start')) e.solid = 'none';
        this.entities.push(e); if (e.solid === 'solid') this.solids.push(e);
      }
    }
    this.start = this.entities.find((e) => e.type === 'start');
    this.goal = this.entities.find((e) => e.type === 'goal' || e.type === 'goal_castle' || e.type === 'goal_tape' || e.type === 'axe');
    this.particles = new Particles();
    this.texts = new FloatingText();
    this.cam = { x: 0, y: 0, w: 0, h: 0, shake: 0 };
    this.time = 0;
    this.frame = 0;
    this.respawns = [];
    this.connections = course.connections || [];
    this.kills = 0; this.keys = 0; this._damaged = false;
    this.events = [];       // 开关通道： {grp:bool}
    this.channels = Object.create(null);
    this.deaths = 0;
    this.coins = 0;
    this.state = 'play';    // play | dead | clear | pause
    this.stateT = 0;
    this.paths = course.paths || [];
    this.customScroll = this.paths.find((p) => p.kind === 'scroll') || null;
    this.rng = new RNG(12345);
    this.player = null;
    this.zoneMap = null;
    this.onEnd = null;      // (result) => void
    this.onHud = null;
    this.hud = { coins: 0, time: 0, power: 0, check: null, message: '' };
  }

  /* ---------- 查询 ---------- */
  all() { return this.entities; }
  byBehavior(b) { return this.entities.filter((e) => e.part && e.part.behavior === b); }
  channel(g) { if (g === undefined || g === '') return true; return !!this.channels[g]; }
  setChannel(g, v) { if (g !== undefined && g !== '') this.channels[g] = !!v; this.events.push({ grp: g, v: !!v }); }
  toggleChannel(g) { this.setChannel(g, !this.channel(g)); }
  regionAt(x, y) {
    for (const rg of this.regions) {
      if (rg.kind === 'sub') {
        if (x >= rg.ox && x <= rg.ox + rg.w * G && y >= rg.oy && y <= rg.oy + rg.h * G) return rg;
      } else if (x >= 0 && x <= this.width * G && y >= this.height * G - rg.h * G - 4 && y <= this.height * G + 4) return rg;
    }
    return this.regions[0] || null;
  }
  bounds() {
    const x0 = 0, y0 = 0, x1 = (this.width || 0) * G, y1 = (this.height || 0) * G;
    for (const rg of this.regions) {
      if (rg.kind === 'sub') { /* 副区域不限死，允许进入 */ }
    }
    return { x0, y0: y0 - 2000, x1, y1: y1 + 300 };
  }
  die(reason){ if(this.state==='dead'||this.state==='clear') return; this.deaths++; this.player&&(this.player.lives=(this.player.lives||3)-1); this.state='dead'; this.stateT=0; this.deathReason=reason||''; if(this.player&&this.player.die) this.player.die(this.deathReason); }
  waterAt(x, y) {
    let res = null;
    for (const rg of this.regions) {
      if (!rg.water) continue;
      const inX = rg.kind === 'sub' ? (x >= rg.ox && x <= rg.ox + rg.w * G) : true;
      if (!inX) continue;
      const w = rg.water;
      const top = w.top * G - (w.rise ? (Math.sin(this.time * (w.spd || 1) + (w.phase || 0)) * 0.5 + 0.5) * w.rise * G : 0);
      if (y >= top) res = { top, kind: w.kind || 'water', region: rg };
    }
    return res;
  }
  /* 实体间碰撞查询 */
  overlap(rect, filter) {
    const out = [];
    for (const e of this.entities) {
      if (e.dead) continue;
      if (filter && !filter(e)) continue;
      const r = e.aabb();
      if (e.solid === 'none' && (e.w > 3 || e.h > 3)) { if (AABB.hit(r, rect)) out.push(e); continue; }
      if (AABB.hit(r, rect)) out.push(e);
    }
    return out;
  }
  damagePlayer(p, src) { if (this.player) this.player.hurt(src); }

  /* ---------- 生命周期 ---------- */
  shake(n) { this.cam.shake = Math.max(this.cam.shake || 0, n); }
  pSwitchAll(kind, on) {
    for (const e of this.entities) {
      if (e.dead) continue;
      if (e.onPSwitch) e.onPSwitch(this, on);
      const s = e.solid;
      if (kind !== 'mound' && (e.part.id === 'coin' || e.part.id === 'coin_q')) { if (on) { const b = __r("js/engine/factory").make('brick', e.px, e.py, { p: { content: 'coin' } }); if (b) { b.x = e.x; b.y = e.y; this.spawn(b); } e.dead = true; } }
      else if (kind === 'mound' && e.part.id === 'brick') { if (on) { const c = __r("js/engine/factory").make('coin', e.px, e.py, {}); if (c) { c.x = e.x; c.y = e.y; this.spawn(c); } e.dead = true; } }
    }
    this.solids = this.entities.filter((e) => e.solid === 'solid');
  }
  checkClearCond() {
    const c = this.meta.clearCond || 0, a = this.meta.clearArg || 0;
    const p = this.player;
    if (c === 1) return this.coins >= a;
    if (c === 2) return this.kills >= a;
    if (c === 3) return ['small'].includes(p.form) && a === 1;
    if (c === 4) return p.form === 'mini';
    if (c === 5) return this.keys >= 1;
    if (c === 6) return this.meta._noDamage !== false && !this._damaged;
    if (c === 7) return true;
    return true;
  }
  spawnEntity(e) { this.entities.push(e); if (e.init) e.init(this); this.solids = this.entities.filter((x) => x.solid === 'solid' && x.type !== 'start' && !(x.part && x.part.id === 'start')); }
  ensureBuilt() {
    if (this._pending && this._pending.length) {
      const list = this._pending; this._pending = null;
      const rg = this.regions[0];
      rg.objects = buildAll(this, list);
      for (const e of rg.objects) {
        e.region = rg;
        if (e.type === 'start' || (e.part && e.part.id === 'start')) e.solid = 'none';
        this.entities.push(e); if (e.solid === 'solid') this.solids.push(e);
      }
      this.start = this.entities.find((e) => e.type === 'start');
      this.goal = this.entities.find((e) => e.type === 'goal' || e.type === 'goal_castle' || e.type === 'goal_tape' || e.type === 'axe');
    }
  }
  spawn() {
    this.ensureBuilt();
    const s = this.start;
    // 出生点：水平居中于起点块；垂直方向让脚底贴起点块顶面（数据里 start.y 即地面上方一格）
    // 实体 x/y 为像素，px/py 为格坐标；起点块顶面 = (s.py + s.h格) 格，脚底贴顶面
    // Player 内部一律用像素：px/py 是格，×G 转像素；脚底 = (py+实体高格) * G
    const sh = (s && s.h ? s.h / G : 1);
    const pxp = s ? ((s.px !== undefined ? s.px : s.x / G) + (s.w || G) / G / 2) * G : 3 * G;
    let pyp = s ? ((s.py !== undefined ? s.py : s.y / G) + sh) * G : 3 * G;   // 脚底线（像素）
    try {
      const _P = __r("js/entity/player");
      const _tp = _P.FORMS && _P.FORMS.big;
      pyp -= (_tp && _tp.h ? _tp.h : 0.95) * G;   // Player.y 是左上角，减整高后脚底=顶面
    } catch (e) {}
    const { Player } = __r("js/entity/player");
    this.player = new Player(pxp, pyp); this.player.init(this);
    this.player.spawnX = pxp; this.player.spawnY = pyp;
    if (typeof global !== 'undefined' && global.__DBG) console.log('[spawn]', pxp, pyp, (pyp / G).toFixed(2));
    this.time = this.meta.timeLimit || 400;
    this.coins = 0; this.keys = 0; this.kills = 0; this.state = 'play'; this.stateT = 0;
    this.channels = Object.create(null); this.player.lives = Math.max(this.player.lives || 0, 3);
  }
  setCheckpoint(cp) { this.setPos && 0; this.player.spawnX = (cp.x + (cp.w || G) / 2); this.player.spawnY = (cp.y + (cp.h || G)); /* cp.x/y 为像素 */ this.texts.add(this.player.x, this.player.y - 30, '检查点!', '#6CF'); }
  clear(reason) {
    if (this.state !== 'clear') { this.state = 'clear'; this.stateT = 0; this.clearReason = reason || 'goal'; this.player.vx = 0; }
  }
  addCoin(n) { this.coins += n; this.hud.coins = this.coins; }

  /* ---------- 主循环 ---------- */
  update(dtReal, input) {
    this.frame++;
    if (this.state === 'dead') {
      this.stateT += dtReal;
      this.particles.update(dtReal); this.texts.update(dtReal);
      if (this.stateT > 1.0) {
        if (this.player.lives <= 0) { this.finish(false); }
        else { this.player.respawn(); this.state = 'play'; this.time = Math.max(this.time, 0); }
      }
      return;
    }
    if (this.state === 'clear') {
      this.stateT += dtReal;
      this.player.updateClear(dtReal, this);
      this.particles.update(dtReal); this.texts.update(dtReal);
      if (this.stateT > 2.2) this.finish(true);
      return;
    }
    if (this.state === 'pause') return;

    this.time -= dtReal;
    if (this.time <= 0) { this.time = 0; this.die('timeout'); return; }
    /* 固定步长物理 */
    this.acc = (this.acc || 0) + dtReal;
    let steps = 0;
    while (this.acc >= FIXED / SUBSTEPS && steps < 12) {
      const dt = FIXED / SUBSTEPS;
      this.acc -= dt; steps++;
      this.tick(dt, input);
    }
    this.hud.time = this.time; this.hud.coins = this.coins;
  }
  tick(dt, input) {
    this.time += 0; this.worldT = (this.worldT || 0) + dt;
    this.particles.update(dt); this.texts.update(dt);
    this.player.update(dt, this, input);
    for (const e of this.entities) {
      if (e.dead || e === this.player) continue;
      if (e.update) e.update(dt, this);
    }
    this.entities = this.entities.filter((e) => !e.dead || e === this.player);
    this.solids = this.entities.filter((e) => e.solid === 'solid');
    this.updateCamera(dt);
  }
  updateCamera(dt) {
    const cam = this.cam;
    cam.w = this.viewW || 400; cam.h = this.viewH || 300;
    const p = this.player;
    const mode = this.meta.scrollMode || 0;
    /* 0 固定(随玩家) 1 自动 2 自定义轨道 */
    if (mode === 1) {
      const sp = (typeof this.meta.scrollSpeed === 'number') ? this.meta.scrollSpeed : (SCROLL_SPEED[this.meta.scrollSpeed || 'rabbit'] || 26);
      this.scrollX = (this.scrollX || 0) + sp * dt;
    } else if (mode === 2 && this.customScroll) {
      this.scrollX = this.samplePath(this.customScroll, (this.worldT || 0));
    }
    const tx = mode === 0 ? p.x + p.vx * 0.25 - cam.w * 0.42 : (this.scrollX || 0);
    // 纵向：玩家落在屏幕下 62% 处（SMM 手感），而非正中；这样脚下的坑和前方平台都看得见
    const ty = p.y - cam.h * 0.62;
    const b = this.bounds();
    cam.x += (clamp(tx, b.x0, Math.max(b.x0, b.x1 - cam.w)) - cam.x) * Math.min(1, dt * 8);
    cam.y += (clamp(ty, b.y0 - 100, b.y1 - cam.h) - cam.y) * Math.min(1, dt * 6);
    if (this.meta.vertical) cam.y = clamp(p.y - cam.h * 0.5, b.y0 - 100, b.y1 - cam.h);  // 纵版仍居中
    if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - dt * 30);
  }
  samplePath(path, t) {
    const pts = (path.points || []).slice().sort((a, b) => (a.t || 0) - (b.t || 0));
    if (!pts.length) return 0;
    const dur = path.dur || pts[pts.length - 1].t || 1;
    const tt = clamp(t, 0, dur);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b2 = pts[i + 1];
      if (tt >= a.t && tt <= b2.t) {
        const k = (tt - a.t) / Math.max(0.001, b2.t - a.t);
        return (a.x || 0) + ((b2.x || 0) - (a.x || 0)) * k;
      }
    }
    return pts[pts.length - 1].x || 0;
  }
  finish(win) {
    if (this._finished) return; this._finished = true;
    this.state = 'pause';
    if (this.onEnd) this.onEnd({ win, time: this.meta.timeLimit - this.time, deaths: this.deaths, coins: this.coins, clearReason: this.clearReason });
  }
}

module.exports = { World, G, SUBSTEPS };
};
__M["engine/world"]=function(exports,module,__req){/* =========================================================
 * 世界：关卡运行时（物理 / 相机 / 实体 / 粒子 / 事件）
 * ======================================================= */
'use strict';
const { clamp, AABB, RNG, now } = __r("core/util");
const { STYLES, FORMS, G, Entity } = __r("styles/physics");
let _buildAll=null; function buildAll(w,l){ if(!_buildAll) _buildAll=(__r("entity/factory")||{}).buildAll; return _buildAll?_buildAll(w,l):[]; }
const { getPartByIdx, isSolidType } = __r("parts/defs");

const SUBSTEPS = 3;
const FIXED = 1 / 60;

class Particles {
  constructor() { this.list = []; }
  burst(x, y, kind, n, opt) {
    opt = opt || {};
    for (let i = 0; i < n; i++) {
      const a = (opt.angle !== undefined ? opt.angle : Math.random() * Math.PI * 2) + (Math.random() - 0.5) * 0.8;
      const sp = (opt.speed || 90) * (0.4 + Math.random() * 0.8);
      this.list.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opt.up || 0),
        life: (opt.life || 0.5) * (0.6 + Math.random() * 0.7), t: 0,
        c: opt.color || (kind === 'coin' ? '#FFD23F' : kind === 'smoke' ? '#C9C9C9' : kind === 'fire' ? '#FF7A18' : kind === 'feather' ? '#FFFFFF' : '#FF5A5F'),
        r: opt.r || (kind === 'smoke' ? 4 : 3), g: opt.g !== undefined ? opt.g : 420, kind,
      });
    }
  }
  update(dt) {
    for (const p of this.list) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.list = this.list.filter((p) => p.t < p.life);
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = a; ctx.fillStyle = p.c;
      const s = p.r * (p.kind === 'smoke' ? 1 + p.t * 1.5 : 1);
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
}

class FloatingText {
  constructor() { this.list = []; }
  add(x, y, text, color) { this.list.push({ x, y, text, color: color || '#FFF', t: 0, life: 0.9 }); }
  update(dt) { for (const f of this.list) { f.t += dt; f.y -= 22 * dt; } this.list = this.list.filter((f) => f.t < f.life); }
  draw(ctx) {
    ctx.font = 'bold 14px system-ui,sans-serif'; ctx.textAlign = 'center';
    for (const f of this.list) {
      ctx.globalAlpha = 1 - f.t / f.life;
      ctx.lineWidth = 3; ctx.strokeStyle = '#222'; ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
}

/* 相机卷轴：fixed | auto(按风格速度) | custom(关键帧轨道) */
const SCROLL_SPEED = { tortoise: 14, rabbit: 26, leopard: 42 }; // px/s（约 格/s*20）

class World {
  constructor(course) {
    this.course = course;
    this.meta = course.meta || {};
    this.styleKey = (this.meta.style || 0);
    const { STYLE_KEYS } = __r("parts/defs");
    this.style = STYLE_KEYS[this.styleKey] || 'nsmbu';
    this.P = STYLES[this.style] || STYLES.nsmbu;
    if (!course.regions && course.objects) this.course = course = { ...course, regions: [{ kind: 'main', w: course.width, h: course.height, objects: course.objects }] };
    this.regions = (course.regions || []).map((r, i) => ({
      ...r, src: r.objects || [], objects: [], index: i,
      ox: r.ox || 0, oy: r.oy || 0, w: r.w || 0, h: r.h || 0,
      water: r.water ? { ...r.water } : null,
    }));
    this.width = course.width || 480; this.height = course.height || 27;
    this.entities = [];
    this.solids = [];
    this._pending = (course.objects && course.objects.length) ? course.objects.map((o) => ({ ...o, p: { ...(o.p || {}) } })) : null;
    for (const rg of this.regions) {
      rg.objects = buildAll(this, (rg.src || []).map((o) => ({ ...o, p: { ...(o.p || {}) } })));
      for (const e of rg.objects) {
        e.region = rg;
        // 起点块只是出生标记，不参与碰撞（否则玩家出生即困在方块内，左右恒判撞墙）
        if (e.type === 'start' || (e.part && e.part.id === 'start')) e.solid = 'none';
        this.entities.push(e); if (e.solid === 'solid') this.solids.push(e);
      }
    }
    this.start = this.entities.find((e) => e.type === 'start');
    this.goal = this.entities.find((e) => e.type === 'goal' || e.type === 'goal_castle' || e.type === 'goal_tape' || e.type === 'axe');
    this.particles = new Particles();
    this.texts = new FloatingText();
    this.cam = { x: 0, y: 0, w: 0, h: 0, shake: 0 };
    this.time = 0;
    this.frame = 0;
    this.respawns = [];
    this.connections = course.connections || [];
    this.kills = 0; this.keys = 0; this._damaged = false;
    this.events = [];       // 开关通道： {grp:bool}
    this.channels = Object.create(null);
    this.deaths = 0;
    this.coins = 0;
    this.state = 'play';    // play | dead | clear | pause
    this.stateT = 0;
    this.paths = course.paths || [];
    this.customScroll = this.paths.find((p) => p.kind === 'scroll') || null;
    this.rng = new RNG(12345);
    this.player = null;
    this.zoneMap = null;
    this.onEnd = null;      // (result) => void
    this.onHud = null;
    this.hud = { coins: 0, time: 0, power: 0, check: null, message: '' };
  }

  /* ---------- 查询 ---------- */
  all() { return this.entities; }
  byBehavior(b) { return this.entities.filter((e) => e.part && e.part.behavior === b); }
  channel(g) { if (g === undefined || g === '') return true; return !!this.channels[g]; }
  setChannel(g, v) { if (g !== undefined && g !== '') this.channels[g] = !!v; this.events.push({ grp: g, v: !!v }); }
  toggleChannel(g) { this.setChannel(g, !this.channel(g)); }
  regionAt(x, y) {
    for (const rg of this.regions) {
      if (rg.kind === 'sub') {
        if (x >= rg.ox && x <= rg.ox + rg.w * G && y >= rg.oy && y <= rg.oy + rg.h * G) return rg;
      } else if (x >= 0 && x <= this.width * G && y >= this.height * G - rg.h * G - 4 && y <= this.height * G + 4) return rg;
    }
    return this.regions[0] || null;
  }
  bounds() {
    const x0 = 0, y0 = 0, x1 = (this.width || 0) * G, y1 = (this.height || 0) * G;
    for (const rg of this.regions) {
      if (rg.kind === 'sub') { /* 副区域不限死，允许进入 */ }
    }
    return { x0, y0: y0 - 2000, x1, y1: y1 + 300 };
  }
  die(reason){ if(this.state==='dead'||this.state==='clear') return; this.deaths++; this.player&&(this.player.lives=(this.player.lives||3)-1); this.state='dead'; this.stateT=0; this.deathReason=reason||''; if(this.player&&this.player.die) this.player.die(this.deathReason); }
  waterAt(x, y) {
    let res = null;
    for (const rg of this.regions) {
      if (!rg.water) continue;
      const inX = rg.kind === 'sub' ? (x >= rg.ox && x <= rg.ox + rg.w * G) : true;
      if (!inX) continue;
      const w = rg.water;
      const top = w.top * G - (w.rise ? (Math.sin(this.time * (w.spd || 1) + (w.phase || 0)) * 0.5 + 0.5) * w.rise * G : 0);
      if (y >= top) res = { top, kind: w.kind || 'water', region: rg };
    }
    return res;
  }
  /* 实体间碰撞查询 */
  overlap(rect, filter) {
    const out = [];
    for (const e of this.entities) {
      if (e.dead) continue;
      if (filter && !filter(e)) continue;
      const r = e.aabb();
      if (e.solid === 'none' && (e.w > 3 || e.h > 3)) { if (AABB.hit(r, rect)) out.push(e); continue; }
      if (AABB.hit(r, rect)) out.push(e);
    }
    return out;
  }
  damagePlayer(p, src) { if (this.player) this.player.hurt(src); }

  /* ---------- 生命周期 ---------- */
  shake(n) { this.cam.shake = Math.max(this.cam.shake || 0, n); }
  pSwitchAll(kind, on) {
    for (const e of this.entities) {
      if (e.dead) continue;
      if (e.onPSwitch) e.onPSwitch(this, on);
      const s = e.solid;
      if (kind !== 'mound' && (e.part.id === 'coin' || e.part.id === 'coin_q')) { if (on) { const b = __r("engine/factory").make('brick', e.px, e.py, { p: { content: 'coin' } }); if (b) { b.x = e.x; b.y = e.y; this.spawn(b); } e.dead = true; } }
      else if (kind === 'mound' && e.part.id === 'brick') { if (on) { const c = __r("engine/factory").make('coin', e.px, e.py, {}); if (c) { c.x = e.x; c.y = e.y; this.spawn(c); } e.dead = true; } }
    }
    this.solids = this.entities.filter((e) => e.solid === 'solid');
  }
  checkClearCond() {
    const c = this.meta.clearCond || 0, a = this.meta.clearArg || 0;
    const p = this.player;
    if (c === 1) return this.coins >= a;
    if (c === 2) return this.kills >= a;
    if (c === 3) return ['small'].includes(p.form) && a === 1;
    if (c === 4) return p.form === 'mini';
    if (c === 5) return this.keys >= 1;
    if (c === 6) return this.meta._noDamage !== false && !this._damaged;
    if (c === 7) return true;
    return true;
  }
  spawnEntity(e) { this.entities.push(e); if (e.init) e.init(this); this.solids = this.entities.filter((x) => x.solid === 'solid' && x.type !== 'start' && !(x.part && x.part.id === 'start')); }
  ensureBuilt() {
    if (this._pending && this._pending.length) {
      const list = this._pending; this._pending = null;
      const rg = this.regions[0];
      rg.objects = buildAll(this, list);
      for (const e of rg.objects) {
        e.region = rg;
        if (e.type === 'start' || (e.part && e.part.id === 'start')) e.solid = 'none';
        this.entities.push(e); if (e.solid === 'solid') this.solids.push(e);
      }
      this.start = this.entities.find((e) => e.type === 'start');
      this.goal = this.entities.find((e) => e.type === 'goal' || e.type === 'goal_castle' || e.type === 'goal_tape' || e.type === 'axe');
    }
  }
  spawn() {
    this.ensureBuilt();
    const s = this.start;
    // 出生点：水平居中于起点块；垂直方向让脚底贴起点块顶面（数据里 start.y 即地面上方一格）
    // 实体 x/y 为像素，px/py 为格坐标；起点块顶面 = (s.py + s.h格) 格，脚底贴顶面
    // Player 内部一律用像素：px/py 是格，×G 转像素；脚底 = (py+实体高格) * G
    const sh = (s && s.h ? s.h / G : 1);
    const pxp = s ? ((s.px !== undefined ? s.px : s.x / G) + (s.w || G) / G / 2) * G : 3 * G;
    let pyp = s ? ((s.py !== undefined ? s.py : s.y / G) + sh) * G : 3 * G;   // 脚底线（像素）
    try {
      const _P = __r("entity/player");
      const _tp = _P.FORMS && _P.FORMS.big;
      pyp -= (_tp && _tp.h ? _tp.h : 0.95) * G;   // Player.y 是左上角，减整高后脚底=顶面
    } catch (e) {}
    const { Player } = __r("entity/player");
    this.player = new Player(pxp, pyp); this.player.init(this);
    this.player.spawnX = pxp; this.player.spawnY = pyp;
    if (typeof global !== 'undefined' && global.__DBG) console.log('[spawn]', pxp, pyp, (pyp / G).toFixed(2));
    this.time = this.meta.timeLimit || 400;
    this.coins = 0; this.keys = 0; this.kills = 0; this.state = 'play'; this.stateT = 0;
    this.channels = Object.create(null); this.player.lives = Math.max(this.player.lives || 0, 3);
  }
  setCheckpoint(cp) { this.setPos && 0; this.player.spawnX = (cp.x + (cp.w || G) / 2); this.player.spawnY = (cp.y + (cp.h || G)); /* cp.x/y 为像素 */ this.texts.add(this.player.x, this.player.y - 30, '检查点!', '#6CF'); }
  clear(reason) {
    if (this.state !== 'clear') { this.state = 'clear'; this.stateT = 0; this.clearReason = reason || 'goal'; this.player.vx = 0; }
  }
  addCoin(n) { this.coins += n; this.hud.coins = this.coins; }

  /* ---------- 主循环 ---------- */
  update(dtReal, input) {
    this.frame++;
    if (this.state === 'dead') {
      this.stateT += dtReal;
      this.particles.update(dtReal); this.texts.update(dtReal);
      if (this.stateT > 1.0) {
        if (this.player.lives <= 0) { this.finish(false); }
        else { this.player.respawn(); this.state = 'play'; this.time = Math.max(this.time, 0); }
      }
      return;
    }
    if (this.state === 'clear') {
      this.stateT += dtReal;
      this.player.updateClear(dtReal, this);
      this.particles.update(dtReal); this.texts.update(dtReal);
      if (this.stateT > 2.2) this.finish(true);
      return;
    }
    if (this.state === 'pause') return;

    this.time -= dtReal;
    if (this.time <= 0) { this.time = 0; this.die('timeout'); return; }
    /* 固定步长物理 */
    this.acc = (this.acc || 0) + dtReal;
    let steps = 0;
    while (this.acc >= FIXED / SUBSTEPS && steps < 12) {
      const dt = FIXED / SUBSTEPS;
      this.acc -= dt; steps++;
      this.tick(dt, input);
    }
    this.hud.time = this.time; this.hud.coins = this.coins;
  }
  tick(dt, input) {
    this.time += 0; this.worldT = (this.worldT || 0) + dt;
    this.particles.update(dt); this.texts.update(dt);
    this.player.update(dt, this, input);
    for (const e of this.entities) {
      if (e.dead || e === this.player) continue;
      if (e.update) e.update(dt, this);
    }
    this.entities = this.entities.filter((e) => !e.dead || e === this.player);
    this.solids = this.entities.filter((e) => e.solid === 'solid');
    this.updateCamera(dt);
  }
  updateCamera(dt) {
    const cam = this.cam;
    cam.w = this.viewW || 400; cam.h = this.viewH || 300;
    const p = this.player;
    const mode = this.meta.scrollMode || 0;
    /* 0 固定(随玩家) 1 自动 2 自定义轨道 */
    if (mode === 1) {
      const sp = (typeof this.meta.scrollSpeed === 'number') ? this.meta.scrollSpeed : (SCROLL_SPEED[this.meta.scrollSpeed || 'rabbit'] || 26);
      this.scrollX = (this.scrollX || 0) + sp * dt;
    } else if (mode === 2 && this.customScroll) {
      this.scrollX = this.samplePath(this.customScroll, (this.worldT || 0));
    }
    const tx = mode === 0 ? p.x + p.vx * 0.25 - cam.w * 0.42 : (this.scrollX || 0);
    // 纵向：玩家落在屏幕下 62% 处（SMM 手感），而非正中；这样脚下的坑和前方平台都看得见
    const ty = p.y - cam.h * 0.62;
    const b = this.bounds();
    cam.x += (clamp(tx, b.x0, Math.max(b.x0, b.x1 - cam.w)) - cam.x) * Math.min(1, dt * 8);
    cam.y += (clamp(ty, b.y0 - 100, b.y1 - cam.h) - cam.y) * Math.min(1, dt * 6);
    if (this.meta.vertical) cam.y = clamp(p.y - cam.h * 0.5, b.y0 - 100, b.y1 - cam.h);  // 纵版仍居中
    if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - dt * 30);
  }
  samplePath(path, t) {
    const pts = (path.points || []).slice().sort((a, b) => (a.t || 0) - (b.t || 0));
    if (!pts.length) return 0;
    const dur = path.dur || pts[pts.length - 1].t || 1;
    const tt = clamp(t, 0, dur);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b2 = pts[i + 1];
      if (tt >= a.t && tt <= b2.t) {
        const k = (tt - a.t) / Math.max(0.001, b2.t - a.t);
        return (a.x || 0) + ((b2.x || 0) - (a.x || 0)) * k;
      }
    }
    return pts[pts.length - 1].x || 0;
  }
  finish(win) {
    if (this._finished) return; this._finished = true;
    this.state = 'pause';
    if (this.onEnd) this.onEnd({ win, time: this.meta.timeLimit - this.time, deaths: this.deaths, coins: this.coins, clearReason: this.clearReason });
  }
}

module.exports = { World, G, SUBSTEPS };
};
__M["js/editor/editor"]=function(exports,module,__req){/* 编辑器：触屏优先（单指放置/刷地形、双指平移缩放、长按形态菜单、两指长按框选），键鼠无缝 */
'use strict';
const { clamp, V, Store, DIR_VEC } = __r("js/core/util");
const { PARTS, CATS, STYLE_KEYS, STYLE_NAMES, THEMES, partsForStyle, getPart, defaultArgs, isSolidType } = __r("js/parts/defs");
const { G } = __r("js/styles/physics");
const { buildAll } = __r("js/entity/factory");
const { encodeLong, encodeShort, buildFile, courseStats } = __r("js/core/codec");
const { getBuiltin, BUILTIN } = __r("js/course/builtin");

const UNDO_MAX = 100;
const PIN_KEY = 'ylia.pins';
const RIGHTS = ['edit', 'erase', 'move', 'select'];
function cloneObjs(list) { return list.map(o => JSON.parse(JSON.stringify(o))); }

class Editor {
  constructor(canvas, input, opts = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.in = input && input.on ? input : __r("js/core/input").pointerAdapter(canvas);
    this.opts = opts;
    this.course = opts.course || Editor.blank();
    this.region = 0;
    this.sel = 'ground'; this.cat = 'terrain'; this.args = {}; this.dir = 2; this.flipX = false;
    this.zoom = 1.4; this.cam = V(0, 0);
    this.right = 'edit'; this.showGrid = true; this.showCol = false; this.hideUI = false;
    this.pins = Store.get(PIN_KEY, []); this.clip = null;
    this.undoStack = []; this.redoStack = []; this.dirty = false;
    this.selObjs = []; this.dragSel = null;
    this.menu = null; this.ctxMenu = null; this.toastT = 0; this.toast = '';
    this.placeAccum = 0; this.lastPlaceKey = '';
    this.rmax = 1; this.scaleT = 0; this.scaleMid = null; this.twoStart = null; this.lpSel = null;
    this.renderers = opts.renderers || {};
    this.bind();
    this.pushHist(true);
    this.resize();
    this.centerStart();
  }
  static blank() {
    return {
      meta: { name: '未命名关卡', author: '我', style: 'nsmbu', theme: 'grass', timeLimit: 400, horizontal: 1, vertical: 0, scrollMode: 0, scrollSpeed: 'rabbit', clearCond: 0, clearArg: 0 },
      width: 200, height: 20, grid: 1,
      regions: [{ kind: 'main', ox: 0, oy: 0, w: 200, h: 20, scrollAxis: 0, water: null, objects: Editor.startTiles() }],
      paths: [], connections: [],
    };
  }
  static startTiles() { return [{ t: 'start', x: 3, y: 16, w: 1, h: 1, f: 0, d: 2, id: 'start1', p: {} }, { t: 'ground', x: 1, y: 17, w: 7, h: 3, f: 0, d: 2, id: 'g1', p: {} }]; }
  get R() { return this.course.regions[this.region] || this.course.regions[0]; }
  get M() { return this.course.meta; }
  objs() { return this.R.objects; }
  resize() { const r = this.cv.getBoundingClientRect(); this.cv.width = r.width * devicePixelRatio; this.cv.height = r.height * devicePixelRatio; this.vw = r.width; this.vh = r.height; }
  centerStart() { this.cam = V(4 * G - this.vw / 2, 14 * G - this.vh / 2); }
  screenToGrid(sx, sy) { return V((sx - this.vw / 2) / this.zoom / G + this.cam.x / G, (sy - this.vh / 2) / this.zoom / G + this.cam.y / G); }
  gridToScreen(gx, gy) { return V((gx - this.cam.x / G) * G * this.zoom + this.vw / 2, (gy - this.cam.y / G) * G * this.zoom + this.vh / 2); }
  showMsg(m) { this.toast = m; this.toastT = 2; }

  /* ---------- 历史 ---------- */
  snap() { return JSON.stringify({ c: this.course, r: this.region, s: this.sel, a: this.args, d: this.dir }); }
  pushHist(force) {
    const s = this.snap();
    if (!force && this.undoStack.length && this.undoStack[this.undoStack.length - 1].s === s) return;
    this.undoStack.push({ s }); if (this.undoStack.length > UNDO_MAX) this.undoStack.shift();
    this.redoStack = []; this.dirty = !force; this.emitChange();
  }
  undo() { if (this.undoStack.length < 2) return this.showMsg('没有可撤销的了'); this.redoStack.push(this.undoStack.pop()); this.restore(this.undoStack[this.undoStack.length - 1].s); }
  redo() { if (!this.redoStack.length) return this.showMsg('没有可重做的'); const s = this.redoStack.pop(); this.undoStack.push(s); this.restore(s.s); }
  restore(s) { const d = JSON.parse(s); this.course = d.c; this.region = Math.min(d.r, this.course.regions.length - 1); this.sel = d.s; this.args = d.a; this.dir = d.d; this.selObjs = []; this.emitChange(); }
  emitChange() { if (this.opts.onChange) this.opts.onChange(this); }

  /* ---------- 放置 ---------- */
  curPart() { return getPart(this.sel); }
  placeArgs() { return Object.assign(defaultArgs(this.curPart()), this.args); }
  inStartZone(g) { return g.x >= 2 && g.x <= 9 && g.y >= this.startY() - 3 && g.y <= this.startY() - 1; }
  startY() { const s = this.objs().find(o => o.t === 'start'); return s ? s.y + 1 : 17; }
  canPlaceAt(p, g) {
    if (p.id === 'start') return false;
    if (this.inStartZone(g)) return false;
    const cnt = this.countType(p.id);
    if (p.limit && cnt >= p.limit) { this.showMsg(`「${p.name}」最多 ${p.limit} 个`); return false; }
    if (p.behavior === 'Ground' && this.countGround() >= 4000) { return false; }
    return true;
  }
  countType(id) { return this.course.regions.reduce((n, r) => n + r.objects.filter(o => o.t === id).length, 0); }
  countGround() { return this.course.regions.reduce((n, r) => n + r.objects.filter(o => isSolidType(o.t) && o.t !== 'semisolid').length, 0); }
  makeObj(id, g) {
    const p = getPart(id); const a = id === this.sel ? this.placeArgs() : defaultArgs(p);
    const w = p.size[0], h = p.size[1];
    const o = { t: id, x: Math.round(g.x * 2) / 2, y: Math.round(g.y * 2) / 2, w, h, f: 0, d: this.dir, id: 'o' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), p: Object.assign({}, a) };
    if (p.behavior === 'SnakeBlock') o.p.path = o.p.path || ('snake' + Math.random().toString(36).slice(2, 6));
    return o;
  }
  objRect(o) { return { x: o.x, y: o.y, w: (o.w || 1), h: (o.h || 1) }; }
  hitTest(g) {
    const L = this.objs();
    for (let i = L.length - 1; i >= 0; i--) { const r = this.objRect(L[i]); if (g.x >= r.x - 0.1 && g.x <= r.x + r.w + 0.1 && g.y >= r.y - 0.1 && g.y <= r.y + r.h + 0.1) return L[i]; }
    return null;
  }
  placeAt(g, drag) {
    const p = this.curPart(); if (!p) return;
    if (this.right === 'erase') return this.eraseAt(g);
    if (this.right === 'move') return;
    if (drag && p.behavior === 'Ground') {
      const k = Math.round(g.x) + ',' + Math.round(g.y);
      if (k === this.lastPlaceKey) return;
      this.lastPlaceKey = k; g = V(Math.round(g.x), Math.round(g.y));
    }
    const ex = this.hitTest(g);
    if (ex) {
      if (p.behavior === 'QBlock' || p.behavior === 'Brick') {
        if (ex.p && ex.p.content === undefined) { ex.p.content = p.behavior === 'Brick' ? 'mushroom' : 'coin'; ex.t = p.behavior === 'QBlock' ? 'block_q' : (ex.t === 'block_hidden' ? 'block_hidden' : 'block_brick'); this.pushHist(); return; }
      }
      if (drag) return;
      if (ex.t === 'propeller' && p.id === 'propeller') { ex.p.flying = !ex.p.flying; this.pushHist(); return; }
    }
    if (!this.canPlaceAt(p, g)) return;
    const o = this.makeObj(this.sel, g);
    if (p.tags && p.tags.includes && p.tags.includes('resizable') && this.dragSize) { o.w = this.dragSize.w; o.h = this.dragSize.h; }
    this.objs().push(o);
    if (p.behavior === 'Start' || p.behavior === 'Goal') this.reorderSpecials();
    this.pushHist();
  }
  reorderSpecials() { const L = this.objs(); L.sort((a, b) => (this.specialRank(a) - this.specialRank(b))); }
  specialRank(o) { const b = getPart(o.t); if (!b) return 5; if (b.behavior === 'Start') return 0; if (b.behavior === 'Goal' || b.behavior === 'GoalCastle') return 9; return 5; }
  eraseAt(g) { const o = this.hitTest(g); if (o && o.t !== 'start') { const L = this.objs(); L.splice(L.indexOf(o), 1); this.pushHist(); } }
  deleteObjs(list) { const L = this.objs(); list.forEach(o => { const i = L.indexOf(o); if (i >= 0 && o.t !== 'start') L.splice(i, 1); }); this.selObjs = []; this.pushHist(); }
  duplicateSel() { const n = this.selObjs.map(o => Object.assign(JSON.parse(JSON.stringify(o)), { id: 'o' + Math.random().toString(36).slice(2, 9) })); n.forEach(o => o.x += 1); this.objs().push(...n); this.selObjs = n; this.pushHist(); }

  /* ---------- 工具：填充/线条 ---------- */
  fillArea(g) {
    const p = this.curPart(); if (p.behavior !== 'Ground') return this.showMsg('填充仅对地形有效');
    const x0 = Math.round(g.x), y0 = Math.round(g.y); let n = 0;
    for (let y = 0; y < this.course.height; y++)for (let x = 0; x < this.course.width; x++) {
      const gg = V(x, y); if (!this.canPlaceAt(p, gg)) continue; if (this.hitTest(gg)) continue;
      if (this.floodOK(x, y, x0, y0)) { this.objs().push(this.makeObj(this.sel, gg)); n++; if (n > 4000) break; }
    }
    this.showMsg('填充 ' + n + ' 格'); this.pushHist();
  }
  floodOK(x, y, x0, y0) { return true; }
  drawLine(g0, g1) {
    const p = this.curPart(); if (p.behavior !== 'Ground') return;
    const dx = Math.abs(g1.x - g0.x), dy = Math.abs(g1.y - g0.y); const n = Math.max(dx, dy);
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; this.placeAt(V(Math.round(g0.x + (g1.x - g0.x) * t), Math.round(g0.y + (g1.y - g0.y) * t)), true); }
    this.pushHist();
  }

  /* ---------- 输入绑定 ---------- */
  bind() {
    const cv = this.cv, inp = this.in;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    inp.on('pointerdown', e => this.onDown(e));
    inp.on('pointermove', e => this.onMove(e));
    inp.on('pointerup', e => this.onUp(e));
    inp.on('longpress', e => this.onLong(e));
    inp.on('pinchmove', e => this.onPinch(e));
    inp.on('tap', e => { if (this.menu || this.ctxMenu) { this.menu = this.ctxMenu = null; } });
    cv.addEventListener('wheel', e => { e.preventDefault(); const f = e.deltaY < 0 ? 1.1 : 1 / 1.1; this.zoomAt(f, e.offsetX, e.offsetY); }, { passive: false });
  }
  onDown(e) {
    if (this.menu || this.ctxMenu) { const handled = this.menuHit(e.sx, e.sy); if (!handled) { this.menu = this.ctxMenu = null; } return; }
    if (e.button === 2) { this.openCtx(this.screenToGrid(e.sx, e.sy), e.sx, e.sy); return; }
    const now = performance.now();
    if (inp && this.in.pointers.size === 2) {
      this.twoStart = { t: now, mid: this.pointerMid(), moved: false };
      this.scaleT = now; this.scaleMid = { x: e.sx, y: e.sy };
      this.dragSel = null; this.placeAccum = 0; this.lastPlaceKey = ''; return;
    }
    this.twoStart = null;
    const g = this.screenToGrid(e.sx, e.sy);
    this.lastPlaceKey = ''; this.placeAccum = 0;
    if (this.right === 'select') { this.startSel = g; this.selObjs = []; return; }
    if (this.right === 'move') { this.moveStart = { g, cam: V(this.cam.x, this.cam.y) }; return; }
    const o = this.hitTest(g);
    if (this.right === 'edit' && o && (e.mod && (e.mod.shift || e.mod.ctrlKey)) && (o.w > 1 || /^(Lift|Snake|Mover|Semi|Ground|Ice|Note|PipeH|PipeC|Conveyor|Bridge|Spike|Water|Lava|Poison|Quicksand|Snow|SolidDeath)/.test(getPart(o.t).behavior))) {
      this.resizeTarget = { o, mode: (o.w > 1 ? 1 : 0) + (o.h > 1 ? 2 : 0), start: g, ow: o.w, oh: o.h }; return;
    }
    if (this.right === 'edit' && o && e.mod && e.mod.alt) { this.sel = o.t; this.args = Object.assign({}, o.p); this.dir = o.d; if (this.opts.onSelChange) this.opts.onSelChange(this); this.showMsg('已吸取：' + getPart(o.t).name); return; }
    this.pending = { g, sx: e.sx, sy: e.sy, moved: false, o };
    this.placeAt(g, false);
  }
  onMove(e) {
    if (this.scaleT && this.in && this.in.pointers.size >= 2) {
      const ps = [...this.in.pointers.values()]; const d0 = Math.hypot(ps[0].sx - ps[1].sx, ps[0].sy - ps[1].sy);
      if (this.scaleLastD) this.zoomAt(d0 / this.scaleLastD, this.scaleMid.x, this.scaleMid.y);
      this.scaleLastD = d0;
      if (this.twoStart && Math.hypot(this.pointerMid().x - this.twoStart.mid.x, this.pointerMid().y - this.twoStart.mid.y) > 12) this.twoStart.moved = true;
      return;
    }
    if (this.menuDrag) { this.menuDrag = V(e.sx, e.sy); return; }
    const g = this.screenToGrid(e.sx, e.sy); this.hoverG = g;
    if (this.resizeTarget) {
      const t = this.resizeTarget, d = V(g.x - t.start.x, g.y - t.start.y);
      if (t.mode & 1) t.o.w = Math.max(1, Math.min(40, Math.round(t.ow + (t.o.d === 6 || t.o.d === 2 ? (t.o.d === 2 ? d.x : -d.x) : Math.max(d.x, d.y === 0 ? 0 : 0)))));
      if (t.mode & 2) t.o.h = Math.max(1, Math.min(40, Math.round(t.oh + (t.o.d === 8 ? -d.y : d.y))));
      return;
    }
    if (this.right === 'move' && this.moveStart) { this.cam = V(this.moveStart.cam.x - (g.x - this.moveStart.g.x) * G, this.moveStart.cam.y - (g.y - this.moveStart.g.y) * G); return; }
    if (this.right === 'select') {
      if (this.dragSel) { const d = V(g.x - this.dragSel.g.x, g.y - this.dragSel.g.y); this.dragSel.objs.forEach((o, i) => { const b = this.dragSel.bak[i]; o.x = b.x + d.x; o.y = b.y + d.y; }); }
      else if (this.startSel && Math.hypot(e.sx - this.pendSx0(e), e.sy) > 0) { }
      return;
    }
    if (this.pending) {
      const dist = Math.hypot(e.sx - this.pending.sx, e.sy - this.pending.sy);
      if (dist > 6) this.pending.moved = true;
      if (this.right === 'erase' && this.pending.moved) this.eraseAt(g);
      else if (this.pending.moved) this.placeAt(g, true);
    }
  }
  pendSx0(e) { return this.startSel ? this.screenToGrid(this.startSel.x, this.startSel.y).x : 0; }
  onUp(e) {
    const g = this.screenToGrid(e.sx, e.sy);
    if (this.twoStart && !this.twoStart.moved && performance.now() - this.twoStart.t < 800) { this.selObjs = this.pickIn(g, 0); }
    this.twoStart = null; this.scaleT = 0; this.scaleLastD = 0;
    if (this.resizeTarget) { const p = getPart(this.resizeTarget.o.t); if (p && p.limit && this.countType(p.id) > p.limit) this.resizeTarget.o = Object.assign(this.resizeTarget.o, { w: this.resizeTarget.ow, h: this.resizeTarget.oh }); this.resizeTarget = null; this.pushHist(); }
    if (this.right === 'move') this.moveStart = null;
    if (this.right === 'select') {
      if (this.dragSel) { this.dragSel = null; this.pushHist(); }
      else if (this.startSel) {
        const a = this.startSel, b = g; const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
        this.selObjs = this.objs().filter(o => { const r = this.objRect(o); return r.x >= x0 - 0.2 && r.y >= y0 - 0.2 && r.x + r.w <= x1 + 0.2 && r.y + r.h <= y1 + 0.2; });
        this.startSel = null;
        if (this.selObjs.length) this.dragSel = { g, objs: this.selObjs, bak: cloneObjs(this.selObjs) };
      }
      return;
    }
    if (this.pending) {
      if (this.right === 'edit' && !this.pending.moved && this.pending.o) { this.openInspector(this.pending.o, e.sx, e.sy); }
      else if (this.right === 'erase') this.pushHist(); else this.pushHist();
      this.pending = null;
    }
  }
  pickIn(g, r) { return this.objs().filter(o => { const rr = this.objRect(o); return g.x >= rr.x - 0.3 && g.x <= rr.x + rr.w + 0.3 && g.y >= rr.y - 0.3 && g.y <= rr.y + rr.h + 0.3; }).slice(-1); }
  onLong(e) {
    if (this.in.pointers.size >= 2) { const g = this.screenToGrid(e.sx, e.sy); this.selObjs = this.pickIn(g, 0); this.right = 'select'; this.showMsg('已进入多选模式'); this.pending = null; return; }
    if (this.right !== 'edit') return;
    const g = this.screenToGrid(e.sx, e.sy); const o = this.hitTest(g);
    if (o) { this.openCtx(g, e.sx, e.sy, o); this.pending = null; return; }
    const p = this.curPart();
    if (p && p.behavior === 'Ground') { this.fillArea(g); this.pending = null; return; }
    this.menu = { kind: 'forms', x: e.sx, y: e.sy, g };
    this.pending = null;
  }
  onPinch(e) { }
  zoomAt(f, sx, sy) {
    const before = this.screenToGrid(sx, sy);
    this.zoom = clamp(this.zoom * f, 0.4, 4);
    const after = this.screenToGrid(sx, sy);
    this.cam.x += (before.x - after.x) * G; this.cam.y += (before.y - after.y) * G;
  }
  pointerMid() { const ps = [...this.in.pointers.values()]; return ps.length >= 2 ? V((ps[0].sx + ps[1].sx) / 2, (ps[0].sy + ps[1].sy) / 2) : V(0, 0); }

  /* ---------- 菜单 ---------- */
  menuHit(sx, sy) {
    if (this.menuDrag) { const d = V(sx - this.menuDrag.x, sy - this.menuDrag.y); this.menu.x += d.x; this.menu.y += d.y; this.menuDrag = V(sx, sy); return true; }
    const m = this.menu || this.ctxMenu; if (!m) return false;
    const hitBtn = m.btns.find(b => sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h);
    if (hitBtn) { hitBtn.fn(); this.menu = this.ctxMenu = null; return true; }
    if (m.items) {
      const it = m.items.find(b => sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h);
      if (it) { it.fn(); this.menu = this.ctxMenu = null; return true; }
      this.menu = this.ctxMenu = null; return true;
    }
    this.menu = this.ctxMenu = null; return false;
  }
  openCtx(g, sx, sy, o) {
    o = o || this.hitTest(g);
    const items = [];
    if (o) {
      const p = getPart(o.t);
      for (const [k, v] of Object.entries(DIR_VEC)) items.push({ label: '朝向 ' + k, on: o.d === v, fn: () => { o.d = v; this.pushHist(); } });
      if (p && p.behavior === 'PipeV') items.push({ label: '入口朝' + (o.f ? '下' : '上'), fn: () => { o.f = o.f ? 0 : 1; this.pushHist(); } });
      items.push({ label: '复制', fn: () => this.copyObj(o) });
      items.push({ label: '删除', fn: () => this.deleteObjs([o]) });
      this.ctxMenu = { x: sx, y: sy, items, title: p ? p.name : '' };
    } else {
      const T = THEMES.find(t => t.id === this.M.theme) || THEMES[0];
      items.push({ label: '主题：' + T.name, fn: () => this.cycleTheme() });
      items.push({ label: '风格：' + STYLE_NAMES[this.M.style], fn: () => this.cycleStyle() });
      items.push({ label: pins.includes(this.sel) ? '取消图钉' : '📌 图钉固定', fn: () => this.togglePin(this.sel) });
      items.push({ label: '测试从这里开始（预览）', fn: () => this.showMsg('用顶部「试玩」按钮从头测试') });
      this.ctxMenu = { x: sx, y: sy, items, title: '画布' };
    }
    this.layoutMenu(this.ctxMenu, sx, sy); this.menu = null;
  }
  openInspector(o, sx, sy) {
    const p = getPart(o.t); if (!p) return;
    const btns = [];
    for (const [k, v] of Object.entries(DIR_VEC)) btns.push({ label: k, on: o.d === v, fn: () => { o.d = v; this.pushHist(); } });
    if (p.attrs) for (const a of p.attrs) {
      const key = a.k, cur = o.p[key];
      if (a.t === 'bool') btns.push({ label: a.n + ':' + (cur ? '开' : '关'), on: !!cur, fn: () => { o.p[key] = cur ? 0 : 1; this.pushHist(); } });
      else if (a.t === 'enum') for (const op of a.opts) btns.push({ label: a.n + '=' + op.n, on: cur === op.v, fn: () => { o.p[key] = op.v; this.pushHist(); } });
      else if (a.t === 'int') btns.push({ label: a.n + '−', fn: () => { o.p[key] = (Number(cur) || 0) - 1; this.pushHist(); } }, { label: a.n + '+' + (Number(cur) || 0), fn: () => { o.p[key] = (Number(cur) || 0) + 1; this.pushHist(); } });
    }
    btns.push({ label: '复制', fn: () => this.copyObj(o) }, { label: '删除', fn: () => this.deleteObjs([o]) });
    this.ctxMenu = { x: sx, y: sy, btns, title: p.name };
    this.layoutMenu(this.ctxMenu, sx, sy); this.menu = null;
  }
  layoutMenu(m, sx, sy) {
    const pad = 8, bh = 40, bw = 130;
    const cols = Math.max(1, Math.floor((this.vw - 16) / (bw + pad)));
    const list = m.items || m.btns || [];
    m.cols = cols; m.bw = bw; m.bh = bh;
    const rows = Math.ceil(list.length / cols);
    m.w = Math.min(this.vw - 16, cols * (bw + pad) + pad); m.h = rows * (bh + pad) + (m.title ? 34 : 0) + pad;
    m.x = clamp(sx, 8, this.vw - m.w - 8); m.y = sy + m.h + 20 > this.vh ? sy - m.h - 10 : sy + 10;
    list.forEach((b, i) => { b.x = m.x + pad + (i % cols) * (bw + pad); b.y = m.y + (m.title ? 30 : 0) + pad + Math.floor(i / cols) * (bh + pad); b.w = bw; b.h = bh; });
  }
  cycleTheme() { const i = THEMES.findIndex(t => t.id === this.M.theme); this.M.theme = THEMES[(i + 1) % THEMES.length].id; this.pushHist(); }
  cycleStyle() { const i = STYLE_KEYS.indexOf(this.M.style); this.M.style = STYLE_KEYS[(i + 1) % STYLE_KEYS.length]; this.pushHist(); }
  togglePin(id) { const i = this.pins.indexOf(id); if (i >= 0) this.pins.splice(i, 1); else this.pins.push(id); Store.set(PIN_KEY, this.pins); if (this.opts.onPins) this.opts.onPins(); this.menu = null; }
  copyObj(o) { this.clip = cloneObjs([o]); this.showMsg('已复制，点空白处粘贴'); }
  paste(g) { if (!this.clip) return; const n = this.clip.map(o => Object.assign(JSON.parse(JSON.stringify(o)), { x: o.x + Math.round(g.x) - o.x + (g.x - Math.floor(g.x)), y: o.y, id: 'o' + Math.random().toString(36).slice(2, 9) })); this.objs().push(...n); this.pushHist(); }

  /* ---------- 关卡操作 ---------- */
  addRegion(kind) {
    const c = this.course; const w = 60, h = 40;
    c.regions.push({ kind: kind || 'sub', ox: 0, oy: 0, w, h, scrollAxis: kind === 'vertical' ? 1 : 0, water: null, objects: Editor.startTiles() });
    c.vertical = c.vertical || kind === 'vertical' ? 1 : c.vertical;
    this.region = c.regions.length - 1; this.pushHist();
  }
  delRegion() { if (this.course.regions.length <= 1) return; this.course.regions.splice(this.region, 1); this.region = 0; this.pushHist(); }
  setWater(top, bottom, rise, spd) { const R = this.R; if (top == null) { R.water = null; } else R.water = { top, bottom: bottom == null ? top + 4 : bottom, rise: rise || 0, spd: spd || 0.5 }; this.pushHist(); }
  newCourse() { this.course = Editor.blank(); this.region = 0; this.selObjs = []; this.undoStack = []; this.dirty = false; this.pushHist(true); this.centerStart(); }
  loadCourse(c) { this.course = c; this.region = 0; this.selObjs = []; this.undoStack = []; this.redoStack = []; this.pushHist(true); this.centerStart(); }
  loadBuiltin(key) { const c = getBuiltin(key); if (c) { this.loadCourse(c); this.showMsg('已载入：' + c.meta.name); } }
  exportCode(long) { try { return long ? encodeLong(this.course) : encodeShort(this.course, this.M.name); } catch (e) { this.showMsg('导出失败：' + e.message); return ''; } }
  exportFile() { const blob = buildFile(this.course); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (this.M.name || 'level') + '.ymlv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }
  stats() { return courseStats(this.course); }

  /* ---------- 绘制 ---------- */
  draw(t) {
    const ctx = this.ctx, G_ = G * this.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.cv.width, this.cv.height);
    ctx.scale(devicePixelRatio, devicePixelRatio);
    const T = THEMES.find(x => x.id === this.M.theme) || THEMES[0];
    const grd = ctx.createLinearGradient(0, 0, 0, this.vh); grd.addColorStop(0, T.sky[0]); grd.addColorStop(1, T.sky[1]);
    ctx.fillStyle = grd; ctx.fillRect(0, 0, this.vw, this.vh);
    const c = this.cam, ox = this.vw / 2 - c.x * this.zoom, oy = this.vh / 2 - c.y * this.zoom;
    ctx.save(); ctx.translate(ox, oy);
    const x0 = Math.max(0, Math.floor(c.x / G) - 1), y0 = Math.max(0, Math.floor(c.y / G) - 1), x1 = Math.min(this.course.width, Math.ceil((c.x + this.vw / this.zoom) / G) + 1), y1 = Math.min(this.course.height, Math.ceil((c.y + this.vh / this.zoom) / G) + 1);
    if (this.showGrid) {
      ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = x0; x <= x1; x++) { ctx.moveTo(x * G_, y0 * G_); ctx.lineTo(x * G_, y1 * G_); }
      for (let y = y0; y <= y1; y++) { ctx.moveTo(x0 * G_, y * G_); ctx.lineTo(x1 * G_, y * G_); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,80,80,.35)'; ctx.strokeRect(2 * G_, (this.startY() - 3) * G_, 8 * G_, 3 * G_);
    }
    ctx.imageSmoothingEnabled = false;
    const L = this.objs();
    const rd = this.renderers;
    for (const o of L) {
      const p = getPart(o.t); if (!p) continue;
      const px = o.x * G_, py = o.y * G_, pw = (o.w || 1) * G_, ph = (o.h || 1) * G_;
      if (o.x + (o.w || 1) < x0 - 1 || o.x > x1 + 1 || o.y + (o.h || 1) < y0 - 1 || o.y > y1 + 1) continue;
      ctx.save(); ctx.translate(px, py);
      if (o.d === 6) { ctx.translate(pw, 0); ctx.scale(-1, 1); }
      if (o.d === 8) { ctx.translate(0, ph); ctx.scale(1, -1); }
      if (o.d === 4) { ctx.translate(pw, ph); ctx.scale(-1, -1); }
      const fn = rd[p.behavior] || rd.__byId && rd.__byId[o.t];
      if (fn) { try { fn(ctx, o, 0, 0, this.zoom, t); } catch (e) { ctx.fillStyle = '#f0f'; ctx.fillRect(0, 0, pw, ph); } }
      else { ctx.fillStyle = p.solid === 'solid' ? '#8a5a2b' : p.solid === 'semi' ? '#5b8c3e' : 'rgba(120,200,255,.7)'; ctx.fillRect(0, 0, pw, ph); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.strokeRect(0, 0, pw, ph); }
      ctx.restore();
      if (this.showCol && p.solid === 'solid') { ctx.strokeStyle = 'rgba(255,0,0,.5)'; ctx.strokeRect(px, py, pw, ph); }

    }
    /* 路径可视化 */
    ctx.strokeStyle = '#ff5'; ctx.lineWidth = 2;
    for (const pa of this.course.paths || []) {
      ctx.beginPath(); (pa.points || []).forEach((p, i) => { const X = p.x * G_, Y = p.y * G_; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke();
      (pa.points || []).forEach(p => { ctx.fillStyle = '#ff5'; ctx.fillRect(p.x * G_ - 3, p.y * G_ - 3, 6, 6); });
    }
    /* 多选框 */
    for (const o of this.selObjs) { const r = this.objRect(o); ctx.strokeStyle = '#0ff'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.strokeRect(r.x * G_, r.y * G_, r.w * G_, r.h * G_); ctx.setLineDash([]); }
    if (this.startSel && this.hoverG) {
      const a = this.startSel, b = this.hoverG;
      ctx.strokeStyle = '#0ff'; ctx.setLineDash([5, 3]); ctx.strokeRect(Math.min(a.x, b.x) * G_, Math.min(a.y, b.y) * G_, Math.abs(a.x - b.x) * G_, Math.abs(a.y - b.y) * G_); ctx.setLineDash([]);
    }
    /* 光标 */
    if (this.hoverG && this.right === 'edit' && !this.menu) {
      const p = this.curPart(); const rr = this.objRect({ x: this.hoverG.x, y: this.hoverG.y, w: p ? p.size[0] : 1, h: p ? p.size[1] : 1 });
      ctx.strokeStyle = this.canPlaceAt(p, this.hoverG) && !this.hitTest(this.hoverG) ? 'rgba(80,255,120,.9)' : 'rgba(255,80,80,.9)'; ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(rr.x * G_) + 1, Math.round(rr.y * G_) + 1, rr.w * G_ - 2, rr.h * G_ - 2);
    }
    ctx.restore();
    /* 区域边界 */
    ctx.strokeStyle = 'rgba(255,255,0,.5)'; ctx.setLineDash([8, 4]);
    this.course.regions.forEach(r => { const a = this.gridToScreen(r.ox, r.oy), b = this.gridToScreen(r.ox + r.w, r.oy + r.h); ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y); });
    ctx.setLineDash([]);
    /* 菜单 */
    if (this.menu || this.ctxMenu) this.drawMenu(ctx, this.menu || this.ctxMenu);
    if (this.toastT > 0) { ctx.font = '14px sans-serif'; const w = ctx.measureText(this.toast).width + 20; ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(this.vw / 2 - w / 2, this.vh - 70, w, 30); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(this.toast, this.vw / 2, this.vh - 50); ctx.textAlign = 'left'; }
  }
  drawMenu(ctx, m) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, this.vw, this.vh);
    ctx.fillStyle = 'rgba(30,34,42,.97)'; ctx.strokeStyle = '#5cf'; ctx.lineWidth = 1.5;
    this.roundRect(ctx, m.x, m.y, m.w, m.h, 10); ctx.fill(); ctx.stroke();
    if (m.title) { ctx.fillStyle = '#9df'; ctx.font = 'bold 14px sans-serif'; ctx.fillText(m.title, m.x + 12, m.y + 22); }
    const list = m.items || m.btns || [];
    for (const b of list) {
      ctx.fillStyle = b.on ? 'rgba(40,120,200,.5)' : 'rgba(255,255,255,.07)'; this.roundRect(ctx, b.x, b.y, b.w, b.h, 7); ctx.fill();
      ctx.fillStyle = '#eee'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let s = b.label; while (ctx.measureText(s).width > b.w - 8 && s.length > 2) s = s.slice(0, -2);
      ctx.fillText(s, b.x + b.w / 2, b.y + b.h / 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
  }
  roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  tick(dt) { if (this.toastT > 0) this.toastT -= dt; }
}
class EdTools{constructor(ed){this.ed=ed;this.build();}
build(){let t=document.querySelector('.ed-tools');if(t)t.remove();t=document.createElement('div');t.className='ed-tools';
const R=window.ED_RIGHTS||['edit','erase','move','select'];
t.innerHTML=[['edit','✏️'],['erase','🧽'],['move','✋'],['select','⬚']].map(([k,i])=>`<button data-r="${k}" title="${k}">${i}</button>`).join('')+'<button data-u>↶</button><button data-r2>↷</button><button data-h>👁</button><button data-z>🔍</button>';
document.getElementById('canvasWrap').appendChild(t);this.el=t;
t.querySelectorAll('[data-r]').forEach(b=>{b.onclick=()=>{this.ed.right=b.dataset.r;t.querySelectorAll('[data-r]').forEach(x=>x.classList.toggle('on',x===b));};if(this.ed.right===b.dataset.r)b.classList.add('on');});
t.querySelector('[data-u]').onclick=()=>this.ed.undo();t.querySelector('[data-r2]').onclick=()=>this.ed.redo();
t.querySelector('[data-h]').onclick=()=>this.ed.canvas.classList.toggle('hideUi');
t.querySelector('[data-z]').onclick=()=>this.ed.canvas.classList.toggle('zoomMode');}
layoutMenu(host){const ed=this.ed,M=ed.M;host.innerHTML='<h3>关卡设置</h3>'+
fld('名称',M.name,'text','name')+fld('作者',M.author,'text','author')+
sel('风格',M.style,'style',['smb1','smb3','smw','nsmbu'],['超弟1','超弟3','超世界','新超U'])+
sel('主题',M.theme,'theme',THEMES,THEMES)+
fld('限时(秒)',M.timeLimit,'number','timeLimit')+
sel('卷轴',String(M.scrollMode),'scrollMode',['0','1','2'],['跟随','自动','自定义轨道'])+
sel('卷轴速度',M.scrollSpeed,'scrollSpeed',['tortoise','rabbit','leopard'],['龟','兔','豹'])+
sel('通关条件',String(M.clearCond),'clearCond',['0','1','2','3'],['抵达终点','集币','击败敌人','形态到达'])+fld('条件参数',M.clearArg,'number','clearArg')+
'<div class="row"><button data-add>＋副区域</button><button data-water>💧水面</button></div><p class="hint">长按画布=属性/菜单；双指=平移缩放；两指长按=框选</p>';
function fld(l,v,t,k){return `<label>${l}<input data-k="${k}" type="${t}" value="${v??''}"></label>`;}
function sel(l,v,k,vals,names){return `<label>${l}<select data-k="${k}">${vals.map((v2,i)=>`<option value="${v2}"${String(v)===String(v2)?' selected':''}>${names[i]}</option>`).join('')}</select></label>`;}
host.querySelectorAll('[data-k]').forEach(inp=>{const k=inp.dataset.k;const h=()=>{M[k]=inp.type==='number'?+inp.value:inp.value;if(k==='name'){document.getElementById('courseName').textContent=M.name;}if(k==='style'||k==='theme')ed.draw();};inp.addEventListener('input',h);inp.addEventListener('change',h);});
host.querySelector('[data-add]').onclick=()=>{ed.addRegion();ed.draw();};
host.querySelector('[data-water]').onclick=()=>{ed.setWater(ed.R,{});ed.draw();};}
}
module.exports = { Editor, EdTools, RIGHTS };
};
__M["editor/editor"]=function(exports,module,__req){/* 编辑器：触屏优先（单指放置/刷地形、双指平移缩放、长按形态菜单、两指长按框选），键鼠无缝 */
'use strict';
const { clamp, V, Store, DIR_VEC } = __r("core/util");
const { PARTS, CATS, STYLE_KEYS, STYLE_NAMES, THEMES, partsForStyle, getPart, defaultArgs, isSolidType } = __r("parts/defs");
const { G } = __r("styles/physics");
const { buildAll } = __r("entity/factory");
const { encodeLong, encodeShort, buildFile, courseStats } = __r("core/codec");
const { getBuiltin, BUILTIN } = __r("course/builtin");

const UNDO_MAX = 100;
const PIN_KEY = 'ylia.pins';
const RIGHTS = ['edit', 'erase', 'move', 'select'];
function cloneObjs(list) { return list.map(o => JSON.parse(JSON.stringify(o))); }

class Editor {
  constructor(canvas, input, opts = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.in = input && input.on ? input : __r("core/input").pointerAdapter(canvas);
    this.opts = opts;
    this.course = opts.course || Editor.blank();
    this.region = 0;
    this.sel = 'ground'; this.cat = 'terrain'; this.args = {}; this.dir = 2; this.flipX = false;
    this.zoom = 1.4; this.cam = V(0, 0);
    this.right = 'edit'; this.showGrid = true; this.showCol = false; this.hideUI = false;
    this.pins = Store.get(PIN_KEY, []); this.clip = null;
    this.undoStack = []; this.redoStack = []; this.dirty = false;
    this.selObjs = []; this.dragSel = null;
    this.menu = null; this.ctxMenu = null; this.toastT = 0; this.toast = '';
    this.placeAccum = 0; this.lastPlaceKey = '';
    this.rmax = 1; this.scaleT = 0; this.scaleMid = null; this.twoStart = null; this.lpSel = null;
    this.renderers = opts.renderers || {};
    this.bind();
    this.pushHist(true);
    this.resize();
    this.centerStart();
  }
  static blank() {
    return {
      meta: { name: '未命名关卡', author: '我', style: 'nsmbu', theme: 'grass', timeLimit: 400, horizontal: 1, vertical: 0, scrollMode: 0, scrollSpeed: 'rabbit', clearCond: 0, clearArg: 0 },
      width: 200, height: 20, grid: 1,
      regions: [{ kind: 'main', ox: 0, oy: 0, w: 200, h: 20, scrollAxis: 0, water: null, objects: Editor.startTiles() }],
      paths: [], connections: [],
    };
  }
  static startTiles() { return [{ t: 'start', x: 3, y: 16, w: 1, h: 1, f: 0, d: 2, id: 'start1', p: {} }, { t: 'ground', x: 1, y: 17, w: 7, h: 3, f: 0, d: 2, id: 'g1', p: {} }]; }
  get R() { return this.course.regions[this.region] || this.course.regions[0]; }
  get M() { return this.course.meta; }
  objs() { return this.R.objects; }
  resize() { const r = this.cv.getBoundingClientRect(); this.cv.width = r.width * devicePixelRatio; this.cv.height = r.height * devicePixelRatio; this.vw = r.width; this.vh = r.height; }
  centerStart() { this.cam = V(4 * G - this.vw / 2, 14 * G - this.vh / 2); }
  screenToGrid(sx, sy) { return V((sx - this.vw / 2) / this.zoom / G + this.cam.x / G, (sy - this.vh / 2) / this.zoom / G + this.cam.y / G); }
  gridToScreen(gx, gy) { return V((gx - this.cam.x / G) * G * this.zoom + this.vw / 2, (gy - this.cam.y / G) * G * this.zoom + this.vh / 2); }
  showMsg(m) { this.toast = m; this.toastT = 2; }

  /* ---------- 历史 ---------- */
  snap() { return JSON.stringify({ c: this.course, r: this.region, s: this.sel, a: this.args, d: this.dir }); }
  pushHist(force) {
    const s = this.snap();
    if (!force && this.undoStack.length && this.undoStack[this.undoStack.length - 1].s === s) return;
    this.undoStack.push({ s }); if (this.undoStack.length > UNDO_MAX) this.undoStack.shift();
    this.redoStack = []; this.dirty = !force; this.emitChange();
  }
  undo() { if (this.undoStack.length < 2) return this.showMsg('没有可撤销的了'); this.redoStack.push(this.undoStack.pop()); this.restore(this.undoStack[this.undoStack.length - 1].s); }
  redo() { if (!this.redoStack.length) return this.showMsg('没有可重做的'); const s = this.redoStack.pop(); this.undoStack.push(s); this.restore(s.s); }
  restore(s) { const d = JSON.parse(s); this.course = d.c; this.region = Math.min(d.r, this.course.regions.length - 1); this.sel = d.s; this.args = d.a; this.dir = d.d; this.selObjs = []; this.emitChange(); }
  emitChange() { if (this.opts.onChange) this.opts.onChange(this); }

  /* ---------- 放置 ---------- */
  curPart() { return getPart(this.sel); }
  placeArgs() { return Object.assign(defaultArgs(this.curPart()), this.args); }
  inStartZone(g) { return g.x >= 2 && g.x <= 9 && g.y >= this.startY() - 3 && g.y <= this.startY() - 1; }
  startY() { const s = this.objs().find(o => o.t === 'start'); return s ? s.y + 1 : 17; }
  canPlaceAt(p, g) {
    if (p.id === 'start') return false;
    if (this.inStartZone(g)) return false;
    const cnt = this.countType(p.id);
    if (p.limit && cnt >= p.limit) { this.showMsg(`「${p.name}」最多 ${p.limit} 个`); return false; }
    if (p.behavior === 'Ground' && this.countGround() >= 4000) { return false; }
    return true;
  }
  countType(id) { return this.course.regions.reduce((n, r) => n + r.objects.filter(o => o.t === id).length, 0); }
  countGround() { return this.course.regions.reduce((n, r) => n + r.objects.filter(o => isSolidType(o.t) && o.t !== 'semisolid').length, 0); }
  makeObj(id, g) {
    const p = getPart(id); const a = id === this.sel ? this.placeArgs() : defaultArgs(p);
    const w = p.size[0], h = p.size[1];
    const o = { t: id, x: Math.round(g.x * 2) / 2, y: Math.round(g.y * 2) / 2, w, h, f: 0, d: this.dir, id: 'o' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), p: Object.assign({}, a) };
    if (p.behavior === 'SnakeBlock') o.p.path = o.p.path || ('snake' + Math.random().toString(36).slice(2, 6));
    return o;
  }
  objRect(o) { return { x: o.x, y: o.y, w: (o.w || 1), h: (o.h || 1) }; }
  hitTest(g) {
    const L = this.objs();
    for (let i = L.length - 1; i >= 0; i--) { const r = this.objRect(L[i]); if (g.x >= r.x - 0.1 && g.x <= r.x + r.w + 0.1 && g.y >= r.y - 0.1 && g.y <= r.y + r.h + 0.1) return L[i]; }
    return null;
  }
  placeAt(g, drag) {
    const p = this.curPart(); if (!p) return;
    if (this.right === 'erase') return this.eraseAt(g);
    if (this.right === 'move') return;
    if (drag && p.behavior === 'Ground') {
      const k = Math.round(g.x) + ',' + Math.round(g.y);
      if (k === this.lastPlaceKey) return;
      this.lastPlaceKey = k; g = V(Math.round(g.x), Math.round(g.y));
    }
    const ex = this.hitTest(g);
    if (ex) {
      if (p.behavior === 'QBlock' || p.behavior === 'Brick') {
        if (ex.p && ex.p.content === undefined) { ex.p.content = p.behavior === 'Brick' ? 'mushroom' : 'coin'; ex.t = p.behavior === 'QBlock' ? 'block_q' : (ex.t === 'block_hidden' ? 'block_hidden' : 'block_brick'); this.pushHist(); return; }
      }
      if (drag) return;
      if (ex.t === 'propeller' && p.id === 'propeller') { ex.p.flying = !ex.p.flying; this.pushHist(); return; }
    }
    if (!this.canPlaceAt(p, g)) return;
    const o = this.makeObj(this.sel, g);
    if (p.tags && p.tags.includes && p.tags.includes('resizable') && this.dragSize) { o.w = this.dragSize.w; o.h = this.dragSize.h; }
    this.objs().push(o);
    if (p.behavior === 'Start' || p.behavior === 'Goal') this.reorderSpecials();
    this.pushHist();
  }
  reorderSpecials() { const L = this.objs(); L.sort((a, b) => (this.specialRank(a) - this.specialRank(b))); }
  specialRank(o) { const b = getPart(o.t); if (!b) return 5; if (b.behavior === 'Start') return 0; if (b.behavior === 'Goal' || b.behavior === 'GoalCastle') return 9; return 5; }
  eraseAt(g) { const o = this.hitTest(g); if (o && o.t !== 'start') { const L = this.objs(); L.splice(L.indexOf(o), 1); this.pushHist(); } }
  deleteObjs(list) { const L = this.objs(); list.forEach(o => { const i = L.indexOf(o); if (i >= 0 && o.t !== 'start') L.splice(i, 1); }); this.selObjs = []; this.pushHist(); }
  duplicateSel() { const n = this.selObjs.map(o => Object.assign(JSON.parse(JSON.stringify(o)), { id: 'o' + Math.random().toString(36).slice(2, 9) })); n.forEach(o => o.x += 1); this.objs().push(...n); this.selObjs = n; this.pushHist(); }

  /* ---------- 工具：填充/线条 ---------- */
  fillArea(g) {
    const p = this.curPart(); if (p.behavior !== 'Ground') return this.showMsg('填充仅对地形有效');
    const x0 = Math.round(g.x), y0 = Math.round(g.y); let n = 0;
    for (let y = 0; y < this.course.height; y++)for (let x = 0; x < this.course.width; x++) {
      const gg = V(x, y); if (!this.canPlaceAt(p, gg)) continue; if (this.hitTest(gg)) continue;
      if (this.floodOK(x, y, x0, y0)) { this.objs().push(this.makeObj(this.sel, gg)); n++; if (n > 4000) break; }
    }
    this.showMsg('填充 ' + n + ' 格'); this.pushHist();
  }
  floodOK(x, y, x0, y0) { return true; }
  drawLine(g0, g1) {
    const p = this.curPart(); if (p.behavior !== 'Ground') return;
    const dx = Math.abs(g1.x - g0.x), dy = Math.abs(g1.y - g0.y); const n = Math.max(dx, dy);
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; this.placeAt(V(Math.round(g0.x + (g1.x - g0.x) * t), Math.round(g0.y + (g1.y - g0.y) * t)), true); }
    this.pushHist();
  }

  /* ---------- 输入绑定 ---------- */
  bind() {
    const cv = this.cv, inp = this.in;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    inp.on('pointerdown', e => this.onDown(e));
    inp.on('pointermove', e => this.onMove(e));
    inp.on('pointerup', e => this.onUp(e));
    inp.on('longpress', e => this.onLong(e));
    inp.on('pinchmove', e => this.onPinch(e));
    inp.on('tap', e => { if (this.menu || this.ctxMenu) { this.menu = this.ctxMenu = null; } });
    cv.addEventListener('wheel', e => { e.preventDefault(); const f = e.deltaY < 0 ? 1.1 : 1 / 1.1; this.zoomAt(f, e.offsetX, e.offsetY); }, { passive: false });
  }
  onDown(e) {
    if (this.menu || this.ctxMenu) { const handled = this.menuHit(e.sx, e.sy); if (!handled) { this.menu = this.ctxMenu = null; } return; }
    if (e.button === 2) { this.openCtx(this.screenToGrid(e.sx, e.sy), e.sx, e.sy); return; }
    const now = performance.now();
    if (inp && this.in.pointers.size === 2) {
      this.twoStart = { t: now, mid: this.pointerMid(), moved: false };
      this.scaleT = now; this.scaleMid = { x: e.sx, y: e.sy };
      this.dragSel = null; this.placeAccum = 0; this.lastPlaceKey = ''; return;
    }
    this.twoStart = null;
    const g = this.screenToGrid(e.sx, e.sy);
    this.lastPlaceKey = ''; this.placeAccum = 0;
    if (this.right === 'select') { this.startSel = g; this.selObjs = []; return; }
    if (this.right === 'move') { this.moveStart = { g, cam: V(this.cam.x, this.cam.y) }; return; }
    const o = this.hitTest(g);
    if (this.right === 'edit' && o && (e.mod && (e.mod.shift || e.mod.ctrlKey)) && (o.w > 1 || /^(Lift|Snake|Mover|Semi|Ground|Ice|Note|PipeH|PipeC|Conveyor|Bridge|Spike|Water|Lava|Poison|Quicksand|Snow|SolidDeath)/.test(getPart(o.t).behavior))) {
      this.resizeTarget = { o, mode: (o.w > 1 ? 1 : 0) + (o.h > 1 ? 2 : 0), start: g, ow: o.w, oh: o.h }; return;
    }
    if (this.right === 'edit' && o && e.mod && e.mod.alt) { this.sel = o.t; this.args = Object.assign({}, o.p); this.dir = o.d; if (this.opts.onSelChange) this.opts.onSelChange(this); this.showMsg('已吸取：' + getPart(o.t).name); return; }
    this.pending = { g, sx: e.sx, sy: e.sy, moved: false, o };
    this.placeAt(g, false);
  }
  onMove(e) {
    if (this.scaleT && this.in && this.in.pointers.size >= 2) {
      const ps = [...this.in.pointers.values()]; const d0 = Math.hypot(ps[0].sx - ps[1].sx, ps[0].sy - ps[1].sy);
      if (this.scaleLastD) this.zoomAt(d0 / this.scaleLastD, this.scaleMid.x, this.scaleMid.y);
      this.scaleLastD = d0;
      if (this.twoStart && Math.hypot(this.pointerMid().x - this.twoStart.mid.x, this.pointerMid().y - this.twoStart.mid.y) > 12) this.twoStart.moved = true;
      return;
    }
    if (this.menuDrag) { this.menuDrag = V(e.sx, e.sy); return; }
    const g = this.screenToGrid(e.sx, e.sy); this.hoverG = g;
    if (this.resizeTarget) {
      const t = this.resizeTarget, d = V(g.x - t.start.x, g.y - t.start.y);
      if (t.mode & 1) t.o.w = Math.max(1, Math.min(40, Math.round(t.ow + (t.o.d === 6 || t.o.d === 2 ? (t.o.d === 2 ? d.x : -d.x) : Math.max(d.x, d.y === 0 ? 0 : 0)))));
      if (t.mode & 2) t.o.h = Math.max(1, Math.min(40, Math.round(t.oh + (t.o.d === 8 ? -d.y : d.y))));
      return;
    }
    if (this.right === 'move' && this.moveStart) { this.cam = V(this.moveStart.cam.x - (g.x - this.moveStart.g.x) * G, this.moveStart.cam.y - (g.y - this.moveStart.g.y) * G); return; }
    if (this.right === 'select') {
      if (this.dragSel) { const d = V(g.x - this.dragSel.g.x, g.y - this.dragSel.g.y); this.dragSel.objs.forEach((o, i) => { const b = this.dragSel.bak[i]; o.x = b.x + d.x; o.y = b.y + d.y; }); }
      else if (this.startSel && Math.hypot(e.sx - this.pendSx0(e), e.sy) > 0) { }
      return;
    }
    if (this.pending) {
      const dist = Math.hypot(e.sx - this.pending.sx, e.sy - this.pending.sy);
      if (dist > 6) this.pending.moved = true;
      if (this.right === 'erase' && this.pending.moved) this.eraseAt(g);
      else if (this.pending.moved) this.placeAt(g, true);
    }
  }
  pendSx0(e) { return this.startSel ? this.screenToGrid(this.startSel.x, this.startSel.y).x : 0; }
  onUp(e) {
    const g = this.screenToGrid(e.sx, e.sy);
    if (this.twoStart && !this.twoStart.moved && performance.now() - this.twoStart.t < 800) { this.selObjs = this.pickIn(g, 0); }
    this.twoStart = null; this.scaleT = 0; this.scaleLastD = 0;
    if (this.resizeTarget) { const p = getPart(this.resizeTarget.o.t); if (p && p.limit && this.countType(p.id) > p.limit) this.resizeTarget.o = Object.assign(this.resizeTarget.o, { w: this.resizeTarget.ow, h: this.resizeTarget.oh }); this.resizeTarget = null; this.pushHist(); }
    if (this.right === 'move') this.moveStart = null;
    if (this.right === 'select') {
      if (this.dragSel) { this.dragSel = null; this.pushHist(); }
      else if (this.startSel) {
        const a = this.startSel, b = g; const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
        this.selObjs = this.objs().filter(o => { const r = this.objRect(o); return r.x >= x0 - 0.2 && r.y >= y0 - 0.2 && r.x + r.w <= x1 + 0.2 && r.y + r.h <= y1 + 0.2; });
        this.startSel = null;
        if (this.selObjs.length) this.dragSel = { g, objs: this.selObjs, bak: cloneObjs(this.selObjs) };
      }
      return;
    }
    if (this.pending) {
      if (this.right === 'edit' && !this.pending.moved && this.pending.o) { this.openInspector(this.pending.o, e.sx, e.sy); }
      else if (this.right === 'erase') this.pushHist(); else this.pushHist();
      this.pending = null;
    }
  }
  pickIn(g, r) { return this.objs().filter(o => { const rr = this.objRect(o); return g.x >= rr.x - 0.3 && g.x <= rr.x + rr.w + 0.3 && g.y >= rr.y - 0.3 && g.y <= rr.y + rr.h + 0.3; }).slice(-1); }
  onLong(e) {
    if (this.in.pointers.size >= 2) { const g = this.screenToGrid(e.sx, e.sy); this.selObjs = this.pickIn(g, 0); this.right = 'select'; this.showMsg('已进入多选模式'); this.pending = null; return; }
    if (this.right !== 'edit') return;
    const g = this.screenToGrid(e.sx, e.sy); const o = this.hitTest(g);
    if (o) { this.openCtx(g, e.sx, e.sy, o); this.pending = null; return; }
    const p = this.curPart();
    if (p && p.behavior === 'Ground') { this.fillArea(g); this.pending = null; return; }
    this.menu = { kind: 'forms', x: e.sx, y: e.sy, g };
    this.pending = null;
  }
  onPinch(e) { }
  zoomAt(f, sx, sy) {
    const before = this.screenToGrid(sx, sy);
    this.zoom = clamp(this.zoom * f, 0.4, 4);
    const after = this.screenToGrid(sx, sy);
    this.cam.x += (before.x - after.x) * G; this.cam.y += (before.y - after.y) * G;
  }
  pointerMid() { const ps = [...this.in.pointers.values()]; return ps.length >= 2 ? V((ps[0].sx + ps[1].sx) / 2, (ps[0].sy + ps[1].sy) / 2) : V(0, 0); }

  /* ---------- 菜单 ---------- */
  menuHit(sx, sy) {
    if (this.menuDrag) { const d = V(sx - this.menuDrag.x, sy - this.menuDrag.y); this.menu.x += d.x; this.menu.y += d.y; this.menuDrag = V(sx, sy); return true; }
    const m = this.menu || this.ctxMenu; if (!m) return false;
    const hitBtn = m.btns.find(b => sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h);
    if (hitBtn) { hitBtn.fn(); this.menu = this.ctxMenu = null; return true; }
    if (m.items) {
      const it = m.items.find(b => sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h);
      if (it) { it.fn(); this.menu = this.ctxMenu = null; return true; }
      this.menu = this.ctxMenu = null; return true;
    }
    this.menu = this.ctxMenu = null; return false;
  }
  openCtx(g, sx, sy, o) {
    o = o || this.hitTest(g);
    const items = [];
    if (o) {
      const p = getPart(o.t);
      for (const [k, v] of Object.entries(DIR_VEC)) items.push({ label: '朝向 ' + k, on: o.d === v, fn: () => { o.d = v; this.pushHist(); } });
      if (p && p.behavior === 'PipeV') items.push({ label: '入口朝' + (o.f ? '下' : '上'), fn: () => { o.f = o.f ? 0 : 1; this.pushHist(); } });
      items.push({ label: '复制', fn: () => this.copyObj(o) });
      items.push({ label: '删除', fn: () => this.deleteObjs([o]) });
      this.ctxMenu = { x: sx, y: sy, items, title: p ? p.name : '' };
    } else {
      const T = THEMES.find(t => t.id === this.M.theme) || THEMES[0];
      items.push({ label: '主题：' + T.name, fn: () => this.cycleTheme() });
      items.push({ label: '风格：' + STYLE_NAMES[this.M.style], fn: () => this.cycleStyle() });
      items.push({ label: pins.includes(this.sel) ? '取消图钉' : '📌 图钉固定', fn: () => this.togglePin(this.sel) });
      items.push({ label: '测试从这里开始（预览）', fn: () => this.showMsg('用顶部「试玩」按钮从头测试') });
      this.ctxMenu = { x: sx, y: sy, items, title: '画布' };
    }
    this.layoutMenu(this.ctxMenu, sx, sy); this.menu = null;
  }
  openInspector(o, sx, sy) {
    const p = getPart(o.t); if (!p) return;
    const btns = [];
    for (const [k, v] of Object.entries(DIR_VEC)) btns.push({ label: k, on: o.d === v, fn: () => { o.d = v; this.pushHist(); } });
    if (p.attrs) for (const a of p.attrs) {
      const key = a.k, cur = o.p[key];
      if (a.t === 'bool') btns.push({ label: a.n + ':' + (cur ? '开' : '关'), on: !!cur, fn: () => { o.p[key] = cur ? 0 : 1; this.pushHist(); } });
      else if (a.t === 'enum') for (const op of a.opts) btns.push({ label: a.n + '=' + op.n, on: cur === op.v, fn: () => { o.p[key] = op.v; this.pushHist(); } });
      else if (a.t === 'int') btns.push({ label: a.n + '−', fn: () => { o.p[key] = (Number(cur) || 0) - 1; this.pushHist(); } }, { label: a.n + '+' + (Number(cur) || 0), fn: () => { o.p[key] = (Number(cur) || 0) + 1; this.pushHist(); } });
    }
    btns.push({ label: '复制', fn: () => this.copyObj(o) }, { label: '删除', fn: () => this.deleteObjs([o]) });
    this.ctxMenu = { x: sx, y: sy, btns, title: p.name };
    this.layoutMenu(this.ctxMenu, sx, sy); this.menu = null;
  }
  layoutMenu(m, sx, sy) {
    const pad = 8, bh = 40, bw = 130;
    const cols = Math.max(1, Math.floor((this.vw - 16) / (bw + pad)));
    const list = m.items || m.btns || [];
    m.cols = cols; m.bw = bw; m.bh = bh;
    const rows = Math.ceil(list.length / cols);
    m.w = Math.min(this.vw - 16, cols * (bw + pad) + pad); m.h = rows * (bh + pad) + (m.title ? 34 : 0) + pad;
    m.x = clamp(sx, 8, this.vw - m.w - 8); m.y = sy + m.h + 20 > this.vh ? sy - m.h - 10 : sy + 10;
    list.forEach((b, i) => { b.x = m.x + pad + (i % cols) * (bw + pad); b.y = m.y + (m.title ? 30 : 0) + pad + Math.floor(i / cols) * (bh + pad); b.w = bw; b.h = bh; });
  }
  cycleTheme() { const i = THEMES.findIndex(t => t.id === this.M.theme); this.M.theme = THEMES[(i + 1) % THEMES.length].id; this.pushHist(); }
  cycleStyle() { const i = STYLE_KEYS.indexOf(this.M.style); this.M.style = STYLE_KEYS[(i + 1) % STYLE_KEYS.length]; this.pushHist(); }
  togglePin(id) { const i = this.pins.indexOf(id); if (i >= 0) this.pins.splice(i, 1); else this.pins.push(id); Store.set(PIN_KEY, this.pins); if (this.opts.onPins) this.opts.onPins(); this.menu = null; }
  copyObj(o) { this.clip = cloneObjs([o]); this.showMsg('已复制，点空白处粘贴'); }
  paste(g) { if (!this.clip) return; const n = this.clip.map(o => Object.assign(JSON.parse(JSON.stringify(o)), { x: o.x + Math.round(g.x) - o.x + (g.x - Math.floor(g.x)), y: o.y, id: 'o' + Math.random().toString(36).slice(2, 9) })); this.objs().push(...n); this.pushHist(); }

  /* ---------- 关卡操作 ---------- */
  addRegion(kind) {
    const c = this.course; const w = 60, h = 40;
    c.regions.push({ kind: kind || 'sub', ox: 0, oy: 0, w, h, scrollAxis: kind === 'vertical' ? 1 : 0, water: null, objects: Editor.startTiles() });
    c.vertical = c.vertical || kind === 'vertical' ? 1 : c.vertical;
    this.region = c.regions.length - 1; this.pushHist();
  }
  delRegion() { if (this.course.regions.length <= 1) return; this.course.regions.splice(this.region, 1); this.region = 0; this.pushHist(); }
  setWater(top, bottom, rise, spd) { const R = this.R; if (top == null) { R.water = null; } else R.water = { top, bottom: bottom == null ? top + 4 : bottom, rise: rise || 0, spd: spd || 0.5 }; this.pushHist(); }
  newCourse() { this.course = Editor.blank(); this.region = 0; this.selObjs = []; this.undoStack = []; this.dirty = false; this.pushHist(true); this.centerStart(); }
  loadCourse(c) { this.course = c; this.region = 0; this.selObjs = []; this.undoStack = []; this.redoStack = []; this.pushHist(true); this.centerStart(); }
  loadBuiltin(key) { const c = getBuiltin(key); if (c) { this.loadCourse(c); this.showMsg('已载入：' + c.meta.name); } }
  exportCode(long) { try { return long ? encodeLong(this.course) : encodeShort(this.course, this.M.name); } catch (e) { this.showMsg('导出失败：' + e.message); return ''; } }
  exportFile() { const blob = buildFile(this.course); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (this.M.name || 'level') + '.ymlv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }
  stats() { return courseStats(this.course); }

  /* ---------- 绘制 ---------- */
  draw(t) {
    const ctx = this.ctx, G_ = G * this.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.cv.width, this.cv.height);
    ctx.scale(devicePixelRatio, devicePixelRatio);
    const T = THEMES.find(x => x.id === this.M.theme) || THEMES[0];
    const grd = ctx.createLinearGradient(0, 0, 0, this.vh); grd.addColorStop(0, T.sky[0]); grd.addColorStop(1, T.sky[1]);
    ctx.fillStyle = grd; ctx.fillRect(0, 0, this.vw, this.vh);
    const c = this.cam, ox = this.vw / 2 - c.x * this.zoom, oy = this.vh / 2 - c.y * this.zoom;
    ctx.save(); ctx.translate(ox, oy);
    const x0 = Math.max(0, Math.floor(c.x / G) - 1), y0 = Math.max(0, Math.floor(c.y / G) - 1), x1 = Math.min(this.course.width, Math.ceil((c.x + this.vw / this.zoom) / G) + 1), y1 = Math.min(this.course.height, Math.ceil((c.y + this.vh / this.zoom) / G) + 1);
    if (this.showGrid) {
      ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = x0; x <= x1; x++) { ctx.moveTo(x * G_, y0 * G_); ctx.lineTo(x * G_, y1 * G_); }
      for (let y = y0; y <= y1; y++) { ctx.moveTo(x0 * G_, y * G_); ctx.lineTo(x1 * G_, y * G_); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,80,80,.35)'; ctx.strokeRect(2 * G_, (this.startY() - 3) * G_, 8 * G_, 3 * G_);
    }
    ctx.imageSmoothingEnabled = false;
    const L = this.objs();
    const rd = this.renderers;
    for (const o of L) {
      const p = getPart(o.t); if (!p) continue;
      const px = o.x * G_, py = o.y * G_, pw = (o.w || 1) * G_, ph = (o.h || 1) * G_;
      if (o.x + (o.w || 1) < x0 - 1 || o.x > x1 + 1 || o.y + (o.h || 1) < y0 - 1 || o.y > y1 + 1) continue;
      ctx.save(); ctx.translate(px, py);
      if (o.d === 6) { ctx.translate(pw, 0); ctx.scale(-1, 1); }
      if (o.d === 8) { ctx.translate(0, ph); ctx.scale(1, -1); }
      if (o.d === 4) { ctx.translate(pw, ph); ctx.scale(-1, -1); }
      const fn = rd[p.behavior] || rd.__byId && rd.__byId[o.t];
      if (fn) { try { fn(ctx, o, 0, 0, this.zoom, t); } catch (e) { ctx.fillStyle = '#f0f'; ctx.fillRect(0, 0, pw, ph); } }
      else { ctx.fillStyle = p.solid === 'solid' ? '#8a5a2b' : p.solid === 'semi' ? '#5b8c3e' : 'rgba(120,200,255,.7)'; ctx.fillRect(0, 0, pw, ph); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.strokeRect(0, 0, pw, ph); }
      ctx.restore();
      if (this.showCol && p.solid === 'solid') { ctx.strokeStyle = 'rgba(255,0,0,.5)'; ctx.strokeRect(px, py, pw, ph); }

    }
    /* 路径可视化 */
    ctx.strokeStyle = '#ff5'; ctx.lineWidth = 2;
    for (const pa of this.course.paths || []) {
      ctx.beginPath(); (pa.points || []).forEach((p, i) => { const X = p.x * G_, Y = p.y * G_; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke();
      (pa.points || []).forEach(p => { ctx.fillStyle = '#ff5'; ctx.fillRect(p.x * G_ - 3, p.y * G_ - 3, 6, 6); });
    }
    /* 多选框 */
    for (const o of this.selObjs) { const r = this.objRect(o); ctx.strokeStyle = '#0ff'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.strokeRect(r.x * G_, r.y * G_, r.w * G_, r.h * G_); ctx.setLineDash([]); }
    if (this.startSel && this.hoverG) {
      const a = this.startSel, b = this.hoverG;
      ctx.strokeStyle = '#0ff'; ctx.setLineDash([5, 3]); ctx.strokeRect(Math.min(a.x, b.x) * G_, Math.min(a.y, b.y) * G_, Math.abs(a.x - b.x) * G_, Math.abs(a.y - b.y) * G_); ctx.setLineDash([]);
    }
    /* 光标 */
    if (this.hoverG && this.right === 'edit' && !this.menu) {
      const p = this.curPart(); const rr = this.objRect({ x: this.hoverG.x, y: this.hoverG.y, w: p ? p.size[0] : 1, h: p ? p.size[1] : 1 });
      ctx.strokeStyle = this.canPlaceAt(p, this.hoverG) && !this.hitTest(this.hoverG) ? 'rgba(80,255,120,.9)' : 'rgba(255,80,80,.9)'; ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(rr.x * G_) + 1, Math.round(rr.y * G_) + 1, rr.w * G_ - 2, rr.h * G_ - 2);
    }
    ctx.restore();
    /* 区域边界 */
    ctx.strokeStyle = 'rgba(255,255,0,.5)'; ctx.setLineDash([8, 4]);
    this.course.regions.forEach(r => { const a = this.gridToScreen(r.ox, r.oy), b = this.gridToScreen(r.ox + r.w, r.oy + r.h); ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y); });
    ctx.setLineDash([]);
    /* 菜单 */
    if (this.menu || this.ctxMenu) this.drawMenu(ctx, this.menu || this.ctxMenu);
    if (this.toastT > 0) { ctx.font = '14px sans-serif'; const w = ctx.measureText(this.toast).width + 20; ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(this.vw / 2 - w / 2, this.vh - 70, w, 30); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(this.toast, this.vw / 2, this.vh - 50); ctx.textAlign = 'left'; }
  }
  drawMenu(ctx, m) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, this.vw, this.vh);
    ctx.fillStyle = 'rgba(30,34,42,.97)'; ctx.strokeStyle = '#5cf'; ctx.lineWidth = 1.5;
    this.roundRect(ctx, m.x, m.y, m.w, m.h, 10); ctx.fill(); ctx.stroke();
    if (m.title) { ctx.fillStyle = '#9df'; ctx.font = 'bold 14px sans-serif'; ctx.fillText(m.title, m.x + 12, m.y + 22); }
    const list = m.items || m.btns || [];
    for (const b of list) {
      ctx.fillStyle = b.on ? 'rgba(40,120,200,.5)' : 'rgba(255,255,255,.07)'; this.roundRect(ctx, b.x, b.y, b.w, b.h, 7); ctx.fill();
      ctx.fillStyle = '#eee'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let s = b.label; while (ctx.measureText(s).width > b.w - 8 && s.length > 2) s = s.slice(0, -2);
      ctx.fillText(s, b.x + b.w / 2, b.y + b.h / 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
  }
  roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  tick(dt) { if (this.toastT > 0) this.toastT -= dt; }
}
class EdTools{constructor(ed){this.ed=ed;this.build();}
build(){let t=document.querySelector('.ed-tools');if(t)t.remove();t=document.createElement('div');t.className='ed-tools';
const R=window.ED_RIGHTS||['edit','erase','move','select'];
t.innerHTML=[['edit','✏️'],['erase','🧽'],['move','✋'],['select','⬚']].map(([k,i])=>`<button data-r="${k}" title="${k}">${i}</button>`).join('')+'<button data-u>↶</button><button data-r2>↷</button><button data-h>👁</button><button data-z>🔍</button>';
document.getElementById('canvasWrap').appendChild(t);this.el=t;
t.querySelectorAll('[data-r]').forEach(b=>{b.onclick=()=>{this.ed.right=b.dataset.r;t.querySelectorAll('[data-r]').forEach(x=>x.classList.toggle('on',x===b));};if(this.ed.right===b.dataset.r)b.classList.add('on');});
t.querySelector('[data-u]').onclick=()=>this.ed.undo();t.querySelector('[data-r2]').onclick=()=>this.ed.redo();
t.querySelector('[data-h]').onclick=()=>this.ed.canvas.classList.toggle('hideUi');
t.querySelector('[data-z]').onclick=()=>this.ed.canvas.classList.toggle('zoomMode');}
layoutMenu(host){const ed=this.ed,M=ed.M;host.innerHTML='<h3>关卡设置</h3>'+
fld('名称',M.name,'text','name')+fld('作者',M.author,'text','author')+
sel('风格',M.style,'style',['smb1','smb3','smw','nsmbu'],['超弟1','超弟3','超世界','新超U'])+
sel('主题',M.theme,'theme',THEMES,THEMES)+
fld('限时(秒)',M.timeLimit,'number','timeLimit')+
sel('卷轴',String(M.scrollMode),'scrollMode',['0','1','2'],['跟随','自动','自定义轨道'])+
sel('卷轴速度',M.scrollSpeed,'scrollSpeed',['tortoise','rabbit','leopard'],['龟','兔','豹'])+
sel('通关条件',String(M.clearCond),'clearCond',['0','1','2','3'],['抵达终点','集币','击败敌人','形态到达'])+fld('条件参数',M.clearArg,'number','clearArg')+
'<div class="row"><button data-add>＋副区域</button><button data-water>💧水面</button></div><p class="hint">长按画布=属性/菜单；双指=平移缩放；两指长按=框选</p>';
function fld(l,v,t,k){return `<label>${l}<input data-k="${k}" type="${t}" value="${v??''}"></label>`;}
function sel(l,v,k,vals,names){return `<label>${l}<select data-k="${k}">${vals.map((v2,i)=>`<option value="${v2}"${String(v)===String(v2)?' selected':''}>${names[i]}</option>`).join('')}</select></label>`;}
host.querySelectorAll('[data-k]').forEach(inp=>{const k=inp.dataset.k;const h=()=>{M[k]=inp.type==='number'?+inp.value:inp.value;if(k==='name'){document.getElementById('courseName').textContent=M.name;}if(k==='style'||k==='theme')ed.draw();};inp.addEventListener('input',h);inp.addEventListener('change',h);});
host.querySelector('[data-add]').onclick=()=>{ed.addRegion();ed.draw();};
host.querySelector('[data-water]').onclick=()=>{ed.setWater(ed.R,{});ed.draw();};}
}
module.exports = { Editor, EdTools, RIGHTS };
};
__M["js/entity/factory"]=function(exports,module,__req){/* =========================================================
 * 行为工厂：behavior 名 → 实体类
 * 采用懒解析，未实现的 behavior 回退到占位类（不崩）
 * ======================================================= */
'use strict';
const { getPart } = __r("js/parts/defs");
const { Entity, G } = __r("js/styles/physics");
__r("js/entity/behaviors");   // 注册全部行为类（副作用）

const { REG, register } = __r("js/entity/reg");

/* 占位（未实现具体行为时按 solid 类型降级） */
class Placeholder extends Entity {
  draw(ctx) {
    ctx.save();
    ctx.fillStyle = this.part.solid === 'death' ? '#e5484d' : this.part.solid === 'semisolid' ? '#8ec5ff' : '#888';
    ctx.fillRect(this.x, this.y, this.w * G, this.h * G);
    ctx.fillStyle = '#000'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.part.name, this.cx, this.cy + 3);
    ctx.restore();
  }
}

function make(part, x, y, obj) {
  const C = REG[part.behavior];
  const e = C ? new C(x, y, part, obj) : new Placeholder(x, y, part, obj);
  e.typeIdx = part.idx;
  return e;
}

/* 从关卡数据构建世界对象列表 */
function buildAll(world, list) {
  const out = [];
  for (const o of list) {
    const p = getPartByIdxSafe(o.t);
    const e = make(p, o.x, o.y, o);   // 格坐标；引擎内部 rect 再乘 G
    const sz = (p.size && p.size[0]) ? p.size : [1, 1];
    e.w = (o.w != null ? o.w : sz[0]) * G; e.h = (o.h != null ? o.h : sz[1]) * G; e.pw = e.w / G; e.ph = e.h / G;
    e.px = o.x; e.py = o.y;
    if(!e.p||typeof e.p!=='object') e.p={}; Object.assign(e.p, (o.p && typeof o.p==='object') ? o.p : {});
    e.dir = o.d!==undefined?o.d:(p.args&&p.args.dir!==undefined?p.args.dir:2);
    if (o.d !== undefined) e.p.d = o.d;
    e.dir = e.p.dir || 2;
    e.layer = o.ly || 0;
    e.region = o.rg || 0;
    e.init(world);
    out.push(e);
  }
  return out;
}
function getPartByIdxSafe(i) { if (typeof i === 'string') return __r("js/parts/defs").getPart(i); const D = __r("js/parts/defs"); if (typeof i === 'string') return D.getPart(i); if (D.getPartByIdx) { const p = D.getPartByIdx(i); if (p) return p; } return D.getPart(String(i)) || D.getPart('ground'); }

module.exports = make;
module.exports.buildAll = buildAll;
module.exports.getPartByIdxSafe = getPartByIdxSafe;
module.exports.make = make;;
};
__M["entity/factory"]=function(exports,module,__req){/* =========================================================
 * 行为工厂：behavior 名 → 实体类
 * 采用懒解析，未实现的 behavior 回退到占位类（不崩）
 * ======================================================= */
'use strict';
const { getPart } = __r("parts/defs");
const { Entity, G } = __r("styles/physics");
__r("entity/behaviors");   // 注册全部行为类（副作用）

const { REG, register } = __r("entity/reg");

/* 占位（未实现具体行为时按 solid 类型降级） */
class Placeholder extends Entity {
  draw(ctx) {
    ctx.save();
    ctx.fillStyle = this.part.solid === 'death' ? '#e5484d' : this.part.solid === 'semisolid' ? '#8ec5ff' : '#888';
    ctx.fillRect(this.x, this.y, this.w * G, this.h * G);
    ctx.fillStyle = '#000'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.part.name, this.cx, this.cy + 3);
    ctx.restore();
  }
}

function make(part, x, y, obj) {
  const C = REG[part.behavior];
  const e = C ? new C(x, y, part, obj) : new Placeholder(x, y, part, obj);
  e.typeIdx = part.idx;
  return e;
}

/* 从关卡数据构建世界对象列表 */
function buildAll(world, list) {
  const out = [];
  for (const o of list) {
    const p = getPartByIdxSafe(o.t);
    const e = make(p, o.x, o.y, o);   // 格坐标；引擎内部 rect 再乘 G
    const sz = (p.size && p.size[0]) ? p.size : [1, 1];
    e.w = (o.w != null ? o.w : sz[0]) * G; e.h = (o.h != null ? o.h : sz[1]) * G; e.pw = e.w / G; e.ph = e.h / G;
    e.px = o.x; e.py = o.y;
    if(!e.p||typeof e.p!=='object') e.p={}; Object.assign(e.p, (o.p && typeof o.p==='object') ? o.p : {});
    e.dir = o.d!==undefined?o.d:(p.args&&p.args.dir!==undefined?p.args.dir:2);
    if (o.d !== undefined) e.p.d = o.d;
    e.dir = e.p.dir || 2;
    e.layer = o.ly || 0;
    e.region = o.rg || 0;
    e.init(world);
    out.push(e);
  }
  return out;
}
function getPartByIdxSafe(i) { if (typeof i === 'string') return __r("parts/defs").getPart(i); const D = __r("parts/defs"); if (typeof i === 'string') return D.getPart(i); if (D.getPartByIdx) { const p = D.getPartByIdx(i); if (p) return p; } return D.getPart(String(i)) || D.getPart('ground'); }

module.exports = make;
module.exports.buildAll = buildAll;
module.exports.getPartByIdxSafe = getPartByIdxSafe;
module.exports.make = make;;
};
__M["js/entity/behaviors"]=function(exports,module,__req){/* =========================================================
 * 实体行为注册：覆盖 defs.js 全部 behavior（未在此实现的自动降级为 Placeholder）
 * ======================================================= */
'use strict';
const { clamp, moveToward, AABB, RNG } = __r("js/core/util");
const { G, Entity } = __r("js/styles/physics");
const { register } = __r("js/entity/reg"); const _F=__r("js/entity/factory"); function make(a,b,c){var f=(typeof _F==='function')?_F:(_F&&_F.make); if(!f&&_F&&_F.__esModule&&_F.default) f=_F.default; if(!f){var L=__r("js/entity/factory"); f=L.make||L;} if(!f||typeof f!=='function') throw new Error('make 尚未就绪'); return f(a,b,c);}

const T = (e, dt, k, v) => { e.t_[k] = (e.t_[k] || 0) + dt * v; return e.t_[k]; };
const H = (e) => e.h * G;
const W = (e) => e.w * G;

/* ---------- 基类小工具混入 ---------- */
function common(proto) {
  proto.t_ = proto.t_ || {};
  proto.setup = function () { this.t_ = {}; this.x0 = this.x; this.y0 = this.y; this.px0 = this.px; this.py0 = this.py; this.on = true; this.v0 = 1; };
  proto.ch = function (w) { return w.channel(this.p.grp); };
  proto.every = function (dt, a, b) { const k = (this.p.on !== undefined ? this.p.on : 1); const o = (this.p.off !== undefined ? this.p.off : 0); return (Math.sin(this.world.time * Math.PI * 2 / Math.max(0.2, k + o) + (this.p.delay || 0)) > 0); };
  return proto;
}

/* ========== 地形 ========== */
class Ground extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; } }
class Slope extends Entity { init(w) { common(this).setup(); this.solid = 'slope'; } }
class SlopeTop extends Entity { init(w) { common(this).setup(); this.solid = 'slopetop'; } }
class SlopeHalf extends Entity { init(w) { common(this).setup(); this.solid = 'slopehalf'; } }
class SemiSolid extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class NoteBlock extends Entity { init(w) { common(this).setup(); this.solid = 'note'; } }
class Ice extends Entity { init(w) { common(this).setup(); this.solid = 'ice'; } }
class IceSlope extends Entity { init(w) { common(this).setup(); this.solid = 'ice'; this.ice = true; } }
class SolidDeath extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.death = true; } update(dt, w) { if (this.death) { const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), { x: p.x + 2, y: p.y + 2, w: p.w - 4, h: p.h - 4 })) { if (p.pound) { p.pound = false; p.squash = 0.25; w.particles.burst(p.cx, p.y + p.h, 'smoke', 6, {}); } else if (this.part.id === 'pokey' || this.part.id === 'spike_ball') p.hurt(); } } } }

/* 梯 / 藤 / 杆 */
class Ladder extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }
class Vine extends Entity { init(w) { common(this).setup(); this.solid = 'none'; this.growT = 0; }
  update(dt, w) {
    this.t += dt;
    if (this.p.grow && this.growT < 1) { this.growT = Math.min(1, this.growT + dt * 0.6); this.h = this.py0 + 20; this.y = this.y0 - (this.p.grow - 1) * 0; }
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb()) && (p.faceDir === 2 || p.faceDir === 6) && Math.abs(p.cx - this.cx) < 12) p.climb = this;
  }
}
class Pole extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }

/* 水管 */
class Pipe extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.enter = 0; this._inP = null; }
  update(dt, w) {
    const p = w.player; if (!p || p.dead) return;
    const r = this.aabb();
    const inside = p.cx > r.x + 3 && p.cx < r.x + r.w - 3 && p.y + p.h > r.y + 4 && p.y + p.h < r.y + r.h;
    const down = w.input ? (w.input.actions.down || w.input.axis.y > 0.4) : false;
    const up = w.input ? (w.input.actions.up || w.input.axis.y < -0.4) : false;
    const dir = this.dir;
    if (dir === 0 || dir === 8) {
      if (inside && down && !this._inP) {
        this._inP = p; w._inPipe = 0.5; p.x = this.cx - p.w / 2; p.vx = 0; p.vy = 60;
        setTimeout(() => { const d = (w.connections || []).find((c) => (c.a === this.ref.id || c.b === this.ref.id)); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.y - p.h; } } w._inPipe = 0; this._inP = null; }, 480);
      }
    } else if (dir === 4) {
      if (AABB.hit(r, p.aabb()) && up && p.ground && !this._inP) {
        this._inP = p; w._inPipe = 0.5; p.y = r.y - p.h; p.vy = -60; p.x = this.cx - p.w / 2; p.vx = 0;
        setTimeout(() => { const d = (w.connections || []).find((c) => (c.a === this.ref.id || c.b === this.ref.id)); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.y - p.h + 4; p.vy = -180; } } w._inPipe = 0; this._inP = null; }, 480);
      }
    }
  }
}
class PipeH extends Pipe { }
class PipeCannon extends Pipe {
  update(dt, w) { super.update(dt, w); this.t += dt; const iv = this.p.interval || 1.5; if (this.t > iv) { this.t = 0; const b = make('bullet_bill', this.cx / G - 0.5, this.py0, { d: this.dir }); if (b) { b.x = this.cx; b.y = this.y + 4; w.spawn(b); } } }
}

/* 音符块（跳台） */
class NoteLift extends Entity {
  init(w) { common(this).setup(); this.solid = 'semi'; this.phase = (this.p.loop ? 0 : (this.py0 % 2) * Math.PI); this.baseY = this.y; }
  update(dt, w) {
    if (this.p.loop) { this.phase = (this.phase + dt * 2.2) % 1; this.y = this.y0 - Math.sin(this.phase * Math.PI) * H(this) * 1.6; }
    else this.y = this.y0 - (Math.sin(w.time * 2 + this.px0) > 0 ? H(this) * 0.8 : 0);
  }
}

/* ========== 机关 ========== */
class QBlock extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.used = 0; this.bump = 0; this.coinN = this.p.count || 1; }
  update(dt, w) { if (this.bump > 0) { this.bump -= dt; this.y = this.y0 - Math.max(0, this.bump) * 120; } }
  onHit(p, w, fromBelow) {
    if (this.bump > 0) return;
    this.bump = 0.12; w.particles.burst(this.cx, this.y, 'coin', 3, {});
    const c = (this.p.content || 'coin');
    if (this.part.id === 'coin_q' || c === 'coin') { w.addCoin(1); w.texts.add(this.cx, this.y - 10, '+1', '#FFD23F'); }
    else if (c === 'mushroom' || c === 'fire' || c === 'leaf' || c === 'prop' || c === 'acorn' || c === 'oneup' || c === 'star') {
      const it = make('powerup', this.px, this.py - 1, { d: 2, p: { kind: c } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); }
    }
    else if (c === 'spring') { const it = make('spring', this.px, this.py - 1, {}); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); } }
  }
}
class Brick extends QBlock {
  onHit(p, w, fromBelow) {
    if (this.bump > 0) return;
    if (this.part.id === 'brick') {
      if (p.form === 'small') { this.bump = 0.1; w.particles.burst(this.cx, this.cy, 'brick', 4, {}); return; }
      if (this.p.content && this.p.content !== 'coin') { this.dead = true; w.particles.burst(this.cx, this.cy, 'brick', 8, {}); const it = make('powerup', this.px, this.py, { p: { kind: this.p.content } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y; w.spawn(it); } return; }
      if (p.form === 'big' && !p.invuln && p.star <= 0) { p.h = G * 0.95 * 0.62; p.crouch = true; }
      this.bump = 0.1; w.particles.burst(this.cx, this.cy, 'brick', 4, {}); w.addCoin(0); return;
    }
    super.onHit(p, w, fromBelow);
  }
}
class HiddenBlock extends QBlock { init(w) { super.init(w); this.hidden = !this.p.startRed; this.solid = this.hidden ? 'none' : 'solid'; this.active = !this.hidden; }
  update(dt, w) { if (this.hidden) { const p = w.player; if (p && AABB.hit(this.aabb(), { x: p.x, y: p.y - 4, w: p.w, h: p.h + 8 })) { this.hidden = false; this.solid = 'solid'; this.active = true; this.bump = 0.12; w.particles.burst(this.cx, this.cy, 'smoke', 5, {}); } } else super.update(dt, w); }
}
class MusicBlock extends QBlock { }
class SwingBlock extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt, w) { this.a += dt * (this.p.spd || 1.4); this.x = this.x0 + Math.sin(this.a) * (this.p.amp || 2) * G; this.y = this.y0 + Math.sin(this.a * 2) * 0.5 * G; } }
class DryBlock extends Brick { }
class LiftV extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = this.p.phase || 0; this.on0 = true; this.carry = null; }
  pathY(t) { const len = this.p.len || 3; return this.y0 + Math.sin(t) * len * G * 0.5; }
  update(dt, w) {
    const spd = (this.p.spd || 1) * (this.p.sync ? 1.4 : 1);
    if (this.p.trigger === 'step') { const p = w.player; if (p && p.ground && Math.abs(p.cx - this.cx) < W(this) && Math.abs(p.y + p.h - this.y) < 6) this.on0 = !this.on0 === false || true; }
    if (this.p.trigger === 'switch') { if (this.ch(w) === false) { return; } }
    if (this.p.wait) { }
    this.a += dt * spd;
    const ny = this.y0 - (Math.sin(this.a) * 0.5 + 0.5) * (this.p.len || 3) * G;
    const dy = ny - this.y; this.y = ny;
    const p = w.player;
    if (p && p.ground && Math.abs(p.cx - this.cx) < W(this) / 2 + 4 && Math.abs(p.y + p.h - (this.y)) < 8) { p.y += dy; }
  }
  onPlayerStand(p, w) { }
}
class LiftH extends LiftV {
  update(dt, w) {
    const spd = (this.p.spd || 1);
    if (this.p.trigger === 'switch' && this.ch(w) === false) return;
    this.a = (this.a + dt * spd) % 1;
    const t = this.a < 0.5 ? this.a * 2 : (1 - this.a) * 2;
    const nx = this.x0 + (this.p.dir === 6 ? -1 : 1) * (t - 0.5) * 2 * (this.p.len || 3) * G * 0.5;
    const dx = nx - this.x; this.x = nx;
    const p = w.player;
    if (p && p.ground && p.groundE === this) { p.x += dx; }
  }
}
class LiftCircle extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt, w) { this.a += dt * (this.p.spd || 1) * (this.dir === 6 ? -1 : 1); const r = (this.p.r || 2) * G; this.x = this.x0 + Math.cos(this.a) * r; this.y = this.y0 + Math.sin(this.a) * r * 0.6; } }
class LiftTrack extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0;
    this.pts = (w.paths || []).find((p) => p.kind === 'move' && (p.id === this.p.path || p.name === this.p.path));
  }
  update(dt, w) {
    if (!this.pts || !this.pts.points || !this.pts.points.length) return;
    const dur = this.pts.dur || 4;
    this.a = (this.a + dt / dur) % 1;
    const s = this.a * (this.pts.points.length - 1); const i = Math.floor(s); const f = s - i;
    const A = this.pts.points[i], B = this.pts.points[Math.min(i + 1, this.pts.points.length - 1)];
    const nx = (A.x + (B.x - A.x) * f) * G, ny = (A.y + (B.y - A.y) * f) * G;
    const dx = nx - this.x, dy = ny - this.y; this.x = nx; this.y = ny;
    const p = w.player; if (p && p.groundE === this) { p.x += dx; p.y += dy; }
  }
}
class LiftDrop extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.t0 = null; this.dy = 0; }
  update(dt, w) {
    const p = w.player;
    if (this.t0 === null) { if (p && p.groundE === this) this.t0 = 0; return; }
    this.t0 += dt; if (this.t0 < (this.p.delay || 0.4)) return;
    this.dy = Math.min(this.dy + 380 * dt, 420); this.y += this.dy * dt;
    if (p && p.groundE === this) p.y += this.dy * dt;
    if (this.y > this.y0 + (this.p.dur || 3) * G) { this.y = this.y0; this.dy = 0; this.t0 = null; }
  }
}
class LiftOneWay extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class ScaleLift extends LiftV { }
class Spring extends Entity { init(w) { common(this).setup(); this.squash = 0; }
  onPlayerStand(p, w) { if (this.squash <= 0) { this.squash = 0.2; p.vy = -(this.p.power || 15) * G * 0.42; p.jumpHold = 0; p.ground = false; w.particles.burst(p.cx, p.y + p.h, 'smoke', 4, {}); } }
  update(dt) { if (this.squash > 0) this.squash -= dt; } }
class DashBlock extends Entity { init(w) { common(this).setup(); }
  onPlayerStand(p, w) { p.vx = this.dir === 6 ? -420 : 420; p.vy = Math.min(p.vy, 0); w.particles.burst(p.cx, p.y + p.h, 'star', 3, {}); } }
class Trampoline extends Spring { }
class Conveyor extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; }
  onPlayerStand(p, w) { p.x += (this.dir === 6 ? -1 : 1) * (this.p.spd || 60) * (1 / 60); } }
class MoverGround extends Conveyor { }
class CloudMover extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; this.a = 0; }
  update(dt) { this.a += dt; this.x = this.x0 + Math.sin(this.a * 0.7) * 20; } }
class Bridge extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.out = 0; }
  update(dt, w) { const p = w.player; const d = p ? Math.abs(p.cx - this.cx) : 99; this.out = d < W(this) ? Math.min(1, this.out + dt * 2) : Math.max(0, this.out - dt); this.y = this.y0 + this.out * H(this) * 1.2; } }
class Seesaw extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.ang = 0; }
  update(dt, w) { const p = w.player; let t = 0; if (p && Math.abs(p.cx - this.cx) < W(this) / 2 && p.y + p.h > this.y - 20 && p.y + p.h < this.y + 30) t = (p.cx - this.cx) / (W(this) / 2); this.ang = moveToward(this.ang, t * 0.3, dt); this.y = this.y0 + Math.sin(this.ang) * 8; } }
class Gear extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt) { this.a += dt * (this.dir === 6 ? -1 : 1) * (this.p.spd || 1); } }
class Fan extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) {
    this.a += dt * 6; const p = w.player; if (!p || p.dead) return;
    const r = this.aabb(); const zone = { x: r.x, y: r.y - 6 * G, w: r.w, h: 6 * G };
    if (this.dir === 8 || this.dir === 0) { if (AABB.hit(zone, p.aabb())) { if (this.dir === 8) p.vy = moveToward(p.vy, -240, 500 * (1 / 60)); else p.vy = moveToward(p.vy, 200, 300 * (1 / 60)); } }
  } }
class WaterStream extends Fan { }
class MoverGround2 extends Conveyor { }

/* 门 / 钥匙 / P开关 */
class Door extends Entity { init(w) { common(this).setup(); this.open = 0; }
  update(dt) { if (this.open > 0) this.open -= dt; }
  onPlayerTouch(p, w) { if (this.open > 0) return; if ((this.p.text || '') && w.lastText !== this.p.text) { w.hud && (w.hud.note = this.p.text); w.lastText = this.p.text; } } }
class KeyDoor extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.open = 0; }
  update(dt, w) { if (this.open > 0) { this.open -= dt; if (this.open <= 0) this.dead = true; } }
  onPlayerTouch(p, w) {
    if (this.open > 0) return;
    const need = this.p.need || 1;
    if (w.keys >= need) { w.keys -= need; this.open = 0.4; w.particles.burst(this.cx, this.cy, 'coin', 6, {}); w.texts.add(this.cx, this.y - 10, '开门!', '#FFD23F'); }
    else w.texts.add(this.cx, this.y - 10, '需要钥匙 ' + w.keys + '/' + need, '#F66');
  } }
class Key extends Entity { init(w) { common(this).setup(); this.bob = 0; }
  update(dt, w) { this.bob += dt * 3; this.y = this.y0 + Math.sin(this.bob) * 3; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; w.keys = (w.keys || 0) + 1; w.texts.add(this.cx, this.y - 10, '钥匙 ' + w.keys, '#FFD23F'); w.particles.burst(this.cx, this.cy, 'coin', 6, {}); } } }
class PDoor extends KeyDoor { }
class PSwitch extends Entity {
  init(w) { common(this).setup(); this.t0 = -1; this.dur = this.p.dur || 8; }
  onHit(p, w, fb) { this.activate(w); }
  onPlayerStand(p, w) { this.activate(w); }
  onPowerHit(w) { this.activate(w); }
  activate(w) {
    if (this.t0 >= 0) return; this.t0 = 0; this.down = true; this.squash = 0.3;
    w.pSwitchAll(this.p.kind || 'default', true); w.particles.burst(this.cx, this.cy, 'star', 10, {});
  }
  update(dt, w) {
    if (this.squash > 0) this.squash -= dt;
    if (this.t0 >= 0) { this.t0 += dt; if (this.t0 > this.dur) { this.t0 = -1; this.down = false; w.pSwitchAll(this.p.kind || 'default', false); } }
  }
}

/* 危险物 */
const hurtPlayer = (p, w) => { if (p.star > 0) { } else p.hurt(); };
class Spike extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { if (p.pound) { p.hurt(); } else p.hurt(); } }
class Burner extends Entity { init(w) { common(this).setup(); this.a = this.p.phase || 0; this.on = true; }
  update(dt, w) {
    this.a += dt * (this.p.spd || 1) * 2.2;
    const cyc = Math.sin(this.a);
    this.on = cyc > 0; this.h = this.on ? (this.p.h || 2) : 0.2;
    const p = w.player; if (this.on && p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else p.hurt(); }
  } }
class BurnerRot extends Burner { update(dt, w) { super.update(dt, w); this.ang = ((this.ang || 0) + dt * 60) % 360; } }
class FireBar extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) {
    this.a = (this.a + dt * (this.p.spd || 1) * 90) % 360;
    const p = w.player; if (!p || p.dead) return;
    const n = this.p.len || 3; const cx = this.cx, cy = this.cy;
    const rad = (a) => a * Math.PI / 180;
    for (let i = 1; i <= n; i++) {
      const rr = i * 0.85 * G; const a = rad(this.a + (this.dir === 6 ? 180 : 0));
      const fx = cx + Math.cos(a) * rr, fy = cy + Math.sin(a) * rr;
      if (Math.abs(fx - p.cx) < 9 && Math.abs(fy - p.cy) < 11) { if (p.star > 0) this.dead = true; else p.hurt(); }
    }
  } }
class FlameColumn extends Burner { }
class Lava extends Entity { init(w) { common(this).setup(); this.solid = 'none'; this.b = 0; }
  update(dt, w) { this.b += dt * 2; const p = w.player; if (!p || p.dead) return; const r = this.aabb(); const pp = { x: p.x + 3, y: p.y + 4, w: p.w - 6, h: p.h - 6 }; if (AABB.hit(r, pp)) { if (p.star > 0) { } else if (p.pound && this.part.id !== 'lava') { p.pound = false; p.squash = 0.2; } else p.hurt(); } } }
class Poison extends Lava { }
class Water extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }
class Quicksand extends Lava { }
class Cannon extends Entity { init(w) { common(this).setup(); this.t = this.p.delay || 1; }
  update(dt, w) { this.t -= dt; if (this.t <= 0) { this.t = this.p.interval || 2; const b = make(this.p.kind === 'banzai' ? 'banzai_bill' : 'bullet_bill', this.px, this.py, { d: this.dir }); if (b) { b.x = this.cx; b.y = this.cy; w.spawn(b); } } } }
class BillLauncher extends Entity { init(w) { common(this).setup(); } }
class BillGen extends Entity { init(w) { common(this).setup(); this.t = 1; }
  update(dt, w) { this.t -= dt; if (this.t <= 0) { this.t = this.p.interval || 2.5; w.spawn(make('bullet_bill', this.px, this.py, { d: this.dir })); } } }
class ChainChomp extends Entity {
  init(w) { common(this).setup(); this.a = 0; this.x2 = this.cx; this.y2 = this.cy; }
  update(dt, w) {
    this.a += dt * 2; const L = (this.p.len || 3) * G;
    const p = w.player; const ang = Math.atan2(p.cy - this.cy, p.cx - this.cx);
    const pull = Math.sin(this.a) * 1.6;
    this.x2 = this.x0 + Math.cos(ang) * L * (0.4 + 0.6 * Math.abs(Math.sin(this.a * 0.7)));
    this.y2 = this.y0 + Math.sin(ang) * L * 0.4;
    this.x = this.cx + (this.x2 - this.cx) * 0.1; this.y = this.cy + (this.y2 - this.cy) * 0.1;
    if (AABB.hit(this.aabb(), w.player.aabb())) w.player.hurt();
  }
}
class SwingVine extends Entity { init(w) { common(this).setup(); this.a = Math.PI / 4; }
  update(dt, w) { this.a += dt * (this.p.spd || 1) * Math.cos(w.time) * 0.02; this.a = this.a % (Math.PI * 2); const L = (this.p.len || 3) * G; this.x = this.x0 + Math.sin(this.a) * L; this.y = this.y0 + Math.cos(this.a) * L; } }
class Rope extends SwingVine { }
class Track extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class Minecart extends Entity { init(w) { common(this).setup(); this.a = 0; this.solid = 'solid'; }
  update(dt, w) { this.a += dt * (this.p.spd || 1); this.x = this.x0 + Math.sin(this.a) * (this.p.len || 4) * G; const p = w.player; if (p && p.groundE === this) p.x += (this.x - this._lx || 0); this._lx = this.x; } }
class SnakeBlock extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0;
    this.pts = (w.paths || []).find((p) => p.kind === 'move' && (p.id === this.p.path || p.name === this.p.path)); }
  update(dt, w) {
    if (!this.pts || !this.pts.points) return;
    const dur = this.pts.dur || 5; this.a = (this.a + dt / dur) % 1;
    const s = this.a * (this.pts.points.length - 1); const i = Math.floor(s); const f = s - i;
    const A = this.pts.points[i], B = this.pts.points[Math.min(i + 1, this.pts.points.length - 1)];
    const nx = (A.x + (B.x - A.x) * f) * G, ny = (A.y + (B.y - A.y) * f) * G;
    const dx = nx - this.x, dy = ny - this.y; this.x = nx; this.y = ny;
    const p = w.player; if (p && p.groundE === this) { p.x += dx; p.y += dy; }
  }
}
class Crate extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.vy = 0; this.hp = this.p.dur || 1; }
  update(dt, w) { if (this.y > (w.height + 2) * G) this.dead = true; }
  onHit(p, w, fb) { if (--this.hp <= 0) { this.dead = true; w.particles.burst(this.cx, this.cy, 'brick', 5, {}); } } }
class QCrate extends Crate { init(w) { super.init(w); }
  onHit(p, w, fb) { w.addCoin(1); w.particles.burst(this.cx, this.cy, 'coin', 3, {}); super.onHit(p, w, fb); } }
class SkullBox extends Crate { }
class DashRing extends Entity { init(w) { common(this).setup(); this.t = 0; }
  update(dt, w) { this.t += dt; const p = w.player; if (p && !p.dead && Math.abs(p.cx - this.cx) < 12 && Math.abs(p.cy - this.cy) < 12) { p.vx = this.dir === 6 ? -520 : 520; p.vy = Math.min(p.vy, -30); this.dead = true; w.particles.burst(this.cx, this.cy, 'star', 6, {}); } } }
class WarpBox extends Entity { init(w) { common(this).setup(); this.cd = 0; }
  update(dt, w) { if (this.cd > 0) this.cd -= dt; const p = w.player; if (p && !p.dead && this.cd <= 0 && AABB.hit(this.aabb(), p.aabb())) {
    const d = (w.connections || []).find((c) => c.a === this.ref.id || c.b === this.ref.id);
    if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.cy - p.h / 2; o.cd = 0.8; this.cd = 0.8; w.particles.burst(p.cx, p.cy, 'sparkle', 6, {}); } } } } }
class ClearPipe extends Pipe { }
class IceCube extends Crate { init(w) { common(this).setup(); this.solid = 'solid'; this.fric = 0.2; } }
class OnOffSwitch extends PSwitch { }
class OnOffBlock extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; }
  update(dt, w) { this.active = w.channel(this.p.grp || 'onoff'); this.solid = this.active ? 'solid' : 'none'; } }
class Twister extends Fan { }
class Geyser extends Burner { }
class Bubble extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt) { this.a += dt; this.y = this.y0 + Math.sin(this.a) * 10; } }
class WaterCtrl extends Entity { init(w) { common(this).setup(); this.t = 0; this.dirN = 1; }
  update(dt, w) {
    this.t += dt * (this.p.spd || 1) * this.dirN;
    const rg = w.regionAt ? w.regionAt(this.px, this.py) : null;
    if (rg && rg.water) { const k = (Math.sin(this.t) * 0.5 + 0.5); rg.water.top = (rg.water.baseTop !== undefined ? rg.water.baseTop : (rg.water.baseTop = rg.water.top)) - k * (this.p.len || 2); }
  } }
class LakituCloud extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; this.a = 0; }
  update(dt) { this.a += dt; this.y = this.y0 + Math.sin(this.a) * 6; } }
class ThrowCloud extends LakituCloud { }
class Snowball extends Entity { init(w) { common(this).setup(); this.vx = (this.dir === 6 ? -1 : 1) * 90; this.vy = 0; }
  update(dt, w) { this.vy += 400 * dt; this.x += this.vx * dt; this.y += this.vy * dt; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else if (p.pound) { this.dead = true; p.vy = -200; } else p.hurt(); } } }
class SnowBlock extends Crate { }
class NoteDoor extends KeyDoor { }
class LinkLock extends KeyDoor { }

/* ========== 道具 ========== */
class Coin extends Entity {
  init(w) { common(this).setup(); this.a = 0; this.bob = Math.random() * 6; }
  update(dt, w) { this.a += dt * 4; this.y = this.y0 + Math.sin(this.a) * 2.5;
    const p = w.player; if (p && !this.dead && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; w.addCoin(this.p.red ? 5 : 1); w.particles.burst(this.cx, this.cy, 'coin', 3, {}); } }
}
class CoinBlue extends Coin { init(w) { super.init(w); this.p.blue = 1; } }
class CoinRed extends Coin { init(w) { super.init(w); this.p.red = 1; } }
class CoinRing extends Entity {
  init(w) { common(this).setup(); this.got = 0; this.a = 0;
    const n = this.p.count || 5, R = (this.p.r || 2) * G; this.coins = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.coins.push({ x: this.cx + Math.cos(a) * R, y: this.cy + Math.sin(a) * R, got: false }); } }
  update(dt, w) {
    this.a += dt * 2; const p = w.player; if (!p) return;
    for (const c of this.coins) { if (c.got) continue; if (Math.abs(p.cx - c.x) < 12 && Math.abs(p.cy - c.y) < 14) { c.got = true; this.got++; w.addCoin(1); w.particles.burst(c.x, c.y, 'coin', 3, {}); w.texts.add(c.x, c.y - 8, this.got + '/' + this.coins.length, '#FFD23F'); } }
    if (this.p.sync && this.got >= this.coins.length) w.setChannel(this.p.grp, true);
  }
}
class CoinRun extends Entity {
  init(w) { common(this).setup(); this.n = this.p.count || 5; this.got = 0; this.t0 = null; this.live = true; }
  update(dt, w) {
    if (this.t0 !== null) { this.t0 -= dt; if (this.t0 <= 0) { this.live = false; this.dead = true; if (this.p.grp) w.setChannel(this.p.grp, false); } }
    const p = w.player; if (!p || !this.live) return;
    const i = this.got; const cx = this.x + (i + 0.5) * W(this) / this.n, cy = this.cy;
    if (this.got < this.n && Math.abs(p.cx - cx) < 12 && Math.abs(p.cy - cy) < 16) {
      this.got++; w.addCoin(1); w.texts.add(cx, cy - 8, this.got + '/' + this.n, '#FFD23F');
      if (this.got >= this.n) { if (this.p.grp) w.setChannel(this.p.grp, true); if (!this.p.keep) { this.t0 = this.p.dur || 6; } }
    }
  }
}
class Powerup extends Entity {
  init(w) { common(this).setup(); this.vx = 0; this.vy = 0; this.a = 0; this.t0 = 0; this.kind = this.p.kind || 'mushroom'; }
  update(dt, w) {
    this.a += dt * 4; this.t0 += dt;
    if (this.kind === 'mushroom' || this.kind === 'oneup' || this.kind === 'fire') {
      this.vy += 700 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      const r = { x: this.x, y: this.y, w: W(this), h: H(this) };
      for (const e of w.solids) {
        const s = e.solid; if (s === 'none' || s === 'semi' || s === 'note') continue;
        const rx = e.aabb(); if (!AABB.hit(r, rx)) continue;
        if (this.vy > 0 && r.y + r.h - rx.y < 16) { this.y = rx.y - r.h; this.vy = 0; this.vx = (this.dir === 6 ? -1 : 1) * 55; }
        else if (this.vx !== 0) { this.vx = -this.vx; this.x += this.vx * dt * 2; }
      }
    } else if (this.kind === 'leaf' || this.kind === 'feather' || this.kind === 'prop' || this.kind === 'acorn') {
      this.x += (this.dir === 6 ? -1 : 1) * 40 * dt; this.vy = Math.sin(this.t0 * 3) * 20; this.y += this.vy * dt;
    }
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; p.power(this.kind); }
    if (this.y > (w.height + 2) * G) this.dead = true;
  }
}
class PowerupBox extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.bump = 0; }
  onHit(p, w, fb) { if (this.bump > 0) return; this.bump = 0.12;
    const it = make('powerup', this.px, this.py - 1, { p: { kind: this.p.content || 'mushroom' } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); } }
  update(dt) { if (this.bump > 0) { this.bump -= dt; this.y = this.y0 - Math.max(0, this.bump) * 120; } } }
class OneUp extends Powerup { init(w) { super.init(w); this.kind = 'oneup'; } }
class YoshiEgg extends Entity { init(w) { common(this).setup(); }
  onHit(p, w, fb) { if (p.star <= 0) p.power('star'); this.dead = true; } }
class Yoshi extends Entity { init(w) { common(this).setup(); } }
class PSnake extends SnakeBlock { }
class Shoe extends Powerup { init(w) { super.init(w); this.kind = 'shoe'; } }
class Heart extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) { this.a += dt * 3; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; p.lives++; w.texts.add(this.cx, this.y, '1UP', '#6F6'); } } }

/* ========== 敌人（通用行走/踩踏） ========== */
class Enemy extends Entity {
  init(w) { common(this).setup(); this.vx = (this.dir === 6 ? -1 : 1) * (this.p.spd || this.spd0 || 50); this.vy = 0; this.st = 0; this.deadT = 0; this.hp = this.hp0 || 1; this.turn = true; this.grav = 800; this.a = 0; }
  get spd0() { return 48; }
  update(dt, w) {
    this.a += dt * 6;
    if (this.st === 3) { this.deadT -= dt; this.y += 120 * dt; if (this.deadT <= 0) this.dead = true; return; }
    if (this.st === 2) { this.deadT -= dt; this.x += this.vx * dt * 0.2; if (this.deadT <= 0) this.st = 0; return; }
    this.vy += this.grav * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const r = this.aabb();
    let grounded = false;
    for (const e of w.solids) {
      const s = e.solid; if (s === 'none') continue;
      const rx = e.aabb();
      if (s === 'semi' || s === 'note') {
        if (this.vy >= 0 && r.y + r.h >= rx.y - 2 && r.y + r.h <= rx.y + 12 && r.x + r.w > rx.x + 2 && r.x < rx.x + rx.w - 2) { this.y = rx.y - r.h; this.vy = 0; grounded = true; r.y = this.y; }
        continue;
      }
      if (!AABB.hit(r, rx)) continue;
      const ox1 = rx.x + rx.w - r.x, ox2 = r.x + r.w - rx.x, oy1 = rx.y + rx.h - r.y, oy2 = r.y + r.h - rx.y;
      const m = Math.min(ox1, ox2, oy1, oy2);
      if (m === oy2) { this.y = rx.y - r.h; this.vy = 0; grounded = true; }
      else if (m === oy1) { this.y = rx.y + rx.h; this.vy = 0; }
      else if (this.turn) { this.vx = -this.vx; this.x += this.vx * dt * 2; }
      else this.x -= this.vx * dt;
      r.x = this.x; r.y = this.y;
    }
    if (grounded && this.turn && (!this._ledgeOk)) {
      let f = false; const yy = this.y + r.h + 4;
      for (const e of w.solids) { const s = e.solid; if (s === 'none' || s === 'semi' || s === 'note') continue; const rx = e.aabb(); const nx = this.vx > 0 ? r.x + r.w + 2 : r.x - 2; if (nx > rx.x && nx < rx.x + rx.w && yy > rx.y && yy < rx.y + rx.h) { f = true; break; } }
      if (!f) this.vx = -this.vx;
    }
    if (w.player && !w.player.dead) {
      const p = w.player;
      if (AABB.hit(r, p.aabb())) {
        if (p.star > 0) { this.st = 3; this.deadT = 0.4; w.addCoin(0); w.particles.burst(this.cx, this.cy, 'star', 5, {}); return; }
        const fromAbove = p.vy > 20 && p.y + p.h - this.y < 20;
        if (fromAbove && !this.noStamp) {
          if (this.hp0 && this.hp0 > 1 && this.shellTurn) { this.squashT = (this.squashT || 0) + 1; this.hp = (this.hp || this.hp0) - 1; p.vy = -260; if (this.hp <= 0) { this.st = 3; this.deadT = 0.4; } else this.st = 2 | 0, this.deadT = 1.2; w.texts.add(this.cx, this.y, '命中!', '#FFD23F'); }
          else { this.st = 3; this.deadT = 0.4; p.vy = -320; p.squash = 0.15; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); }
        } else if (p.pound) { this.st = 3; this.deadT = 0.4; p.vy = -200; }
        else if (p.spin > 0 || p.tailT > 0) { this.st = 3; this.deadT = 0.4; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); }
        else p.hurt();
      }
    }
    if (this.y > (w.height + 2) * G) this.dead = true;
    if (this.x < -4 * G || this.x > (w.width + 3) * G) this.active = Math.abs(this.x - this.x0) < 30 * G;
  }
  onPowerHit(w) { if (this.st === 0) { this.st = 3; this.deadT = 0.3; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); } }
}
class Goomba extends Enemy { get spd0() { return 42; } }
class GoombaBig extends Enemy { get spd0() { return 34; } init(w) { super.init(w); this.hp = 3; this.shellTurn = true; } }
class Koopa extends Enemy { get spd0() { return 46; } init(w) { super.init(w); this.hp = 1; } }
class KoopaRed extends Koopa { }
class KoopaSpiny extends Enemy { get spd0() { return 40; } }
class Shell extends Enemy {
  get spd0() { return 300; }
  init(w) { super.init(w); this.turn = true; this.vx = (this.dir === 6 ? -1 : 1) * (this.p.kick ? 320 : 0); this.wait = !this.p.kick; }
  update(dt, w) {
    if (this.wait) {
      this.vy += 800 * dt; this.y += this.vy * dt;
      const p = w.player;
      if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) {
        if (p.crouch || Math.abs(p.vx) > 10) { this.wait = false; this.vx = p.dirSign * 320; p.vx = -p.dirSign * 60; }
        else if (p.star > 0) { this.dead = true; }
      }
      this.groundSnap(w); return;
    }
    super.update(dt, w);
  }
  groundSnap(w) { const r = this.aabb(); for (const e of w.solids) { const s = e.solid; if (s === 'none' || s === 'semi') continue; const rx = e.aabb(); if (AABB.hit(r, rx) && this.vy >= 0 && r.y + r.h >= rx.y - 4 && r.y + r.h <= rx.y + 14) { this.y = rx.y - r.h; this.vy = 0; } } }
}
class Bobomb extends Enemy { get spd0() { return 36; } }
class BulletBill extends Enemy { get spd0() { return 150; } init(w) { super.init(w); this.turn = false; this.grav = 0; this.vy = 0; } }
class BanzaiBill extends BulletBill { get spd0() { return 210; } }
class Lakitu extends Enemy {
  get spd0() { return 40; }
  init(w) { super.init(w); this.grav = 0; this.t = 1; this.baseY = this.y; this.turn = false; this.vx = (this.dir === 6 ? -1 : 1) * 40; }
  update(dt, w) { this.y += Math.sin(w.time * 2 + this.px0) * 12 * dt; super.update(dt, w); this.t -= dt; if (this.t <= 0) { this.t = 2.2; const e = make('spiny_egg', this.px, this.py + 1, { d: this.dir }); e && w.spawn(e); } }
}
class SpinyEgg extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.turn = false; this.vy = -160; this.grav = 500; this.a = 0; }
  update(dt, w) { this.a += dt * 8; this.vy += this.grav * dt; this.y += this.vy * dt * 0.2; if (this.a > 0.4) { const s = make('koopa_spiny', this.px, this.py, { d: this.dir }); if (s) { s.x = this.x; s.y = this.y; w.spawn(s); } this.dead = true; } } }
class Blooper extends Enemy { get spd0() { return 36; } init(w) { super.init(w); this.grav = 0; this.baseY = this.y; this.a = Math.random() * 6; } update(dt, w) { this.a += dt * 1.5; this.y = this.baseY + Math.sin(this.a) * 12; super.update(dt, w); } }
class CheepCheep extends Enemy { get spd0() { return 46; } init(w) { super.init(w); this.grav = 0; this.vy = Math.sin(this.px0) * 20; } }
class CheepCheepBig extends CheepCheep { }
class PorcuPuffer extends CheepCheep { }
class FishBone extends Enemy { init(w) { super.init(w); this.turn = false; this.grav = 0; this.noStamp = true; } }
class FishBoneBig extends FishBone { }
class Piranha extends Enemy {
  get spd0() { return 0; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.t = Math.random() * 2; this.baseY = this.y; this.H = (this.p.len || 3) * G; this.noStamp = true; this.up = 0; }
  update(dt, w) {
    this.t += dt * (this.p.spd || 1);
    const cyc = Math.sin(this.t * 1.6);
    this.y = this.baseY - Math.max(0, cyc) * this.H;
    this.h = Math.max(0.4, this.py0 + 1 - this.py - (this.y / G - this.py));
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else if (p.pound && cyc < 0.3) { p.pound = false; p.squash = 0.2; } else p.hurt(); }
  }
}
class PiranhaPipe extends Piranha { }
class FirePiranha extends Piranha {
  init(w) { super.init(w); this.ft = 1; }
  update(dt, w) { super.update(dt, w); if (this.y < this.baseY - 4) { this.ft -= dt; if (this.ft <= 0) { this.ft = 2; const f = make('flame_column', this.px, this.py - 1, { d: this.dir }); if (f) { f.x = this.cx; f.y = this.y; w.spawn(f); } } } }
}
class PiranhaSun extends Piranha { }
class PiranhaCreeper extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseY = this.y; this.noStamp = true; }
  update(dt, w) { this.a += dt * 2; this.y = this.baseY + Math.sin(this.a) * 4; super.update(dt, w); } }
class HammerBro extends Enemy {
  get spd0() { return 30; }
  init(w) { super.init(w); this.t = 1; this.hp0 = 1; }
  update(dt, w) { super.update(dt, w); if (this.st !== 0) return; this.t -= dt; if (this.t <= 0) { this.t = 1.6; const h = make('snowball', this.px, this.py, { d: this.dir }); if (h) { h.x = this.cx; h.y = this.cy; h.vx = this.dir === 6 ? -140 : 140; h.vy = -160; w.spawn(h); } } }
}
class BoomerangBro extends HammerBro { }
class FireBro extends HammerBro { }
class SledgeBro extends HammerBro { }
class BuzzyBeetle extends Enemy { get spd0() { return 34; } }
class SpikeTop extends BuzzyBeetle { }
class SnowBuzzy extends BuzzyBeetle { }
class DryBones extends Enemy {
  get spd0() { return 36; }
  init(w) { super.init(w); this.hp0 = 2; this.rt = 0; }
  update(dt, w) {
    if (this.st === 3 && this.hp0 === 2) { this.st = 4; this.deadT = 4; this.rt = 0; return; }
    if (this.st === 4) { this.deadT -= dt; this.rt -= dt; this.y += 0; if (this.deadT <= 0) { this.st = 0; this.deadT = 0.4; this.hp = 2; } return; }
    super.update(dt, w);
  }
}
class DryBonesBig extends DryBones { init(w) { super.init(w); this.hp0 = 4; } }
class BonePiranha extends Piranha { }
class BoneFish extends Enemy { init(w) { super.init(w); this.grav = 0; this.turn = false; } }
class BoneGoomba extends Goomba { }
class Thwomp extends Enemy {
  get spd0() { return 0; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.baseY = this.y; this.st0 = 0; this.noStamp = true; }
  update(dt, w) {
    const p = w.player; const near = p && Math.abs(p.cx - this.cx) < 26 && p.y > this.y;
    if (this.st0 === 0) { if (near) this.st0 = 1; this.y = moveToward(this.y, this.baseY, 200 * dt); }
    else if (this.st0 === 1) { this.y += 420 * dt; if (this.y > this.baseY + (this.p.len || 4) * G) { this.st0 = 0; w.shake && w.shake(3); w.particles.burst(this.cx, this.y + H(this), 'smoke', 5, {}); } }
    if (p && !p.dead) {
      const r = this.aabb();
      if (AABB.hit(r, p.aabb())) {
        if (this.st0 === 1 && p.y + p.h < this.y + 10) { if (p.star > 0) this.dead = true; else if (p.pound) { p.pound = false; p.squash = 0.2; } else p.hurt(); }
        else if (p.pound && this.st0 === 1) { }
        else if (p.star > 0) this.dead = true;
        else p.hurt();
      }
    }
  }
  onPowerHit(w) { }
}
class Whomp extends Thwomp { }
class MontyMole extends Enemy { get spd0() { return 30; } }
class Anty extends MontyMole { }
class Goombrat extends Goomba { }
class Goombud extends Goomba { }
class Swoop extends Enemy { get spd0() { return 55; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseY = this.y; } update(dt, w) { this.a += dt * 3; this.x += this.vx * dt; this.y = this.baseY + Math.sin(this.a) * 20; super.update(dt, w); } }
class Boo extends Enemy {
  get spd0() { return 26; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = Math.random() * 6; this.faceP = false; }
  update(dt, w) {
    const p = w.player; this.a += dt * 2;
    if (p && !p.dead) { const dx = p.cx - this.cx, dy = p.cy - this.cy; const d = Math.hypot(dx, dy);
      if (p.faceDir === 6 && dx < -4) this.faceP = true; else if (p.faceDir === 2 && dx > 4) this.faceP = true; else this.faceP = false;
      if (d > 4) { this.x += dx / d * (this.faceP ? 12 : 46) * dt; this.y += dy / d * (this.faceP ? 8 : 40) * dt; }
    }
    this.y += Math.sin(this.a) * 6 * dt;
    if (p && AABB.hit(this.aabb(), p.aabb())) {
      if (p.star > 0) { this.dead = true; return; }
      if (p.spin > 0 || p.tailT > 0 || p.pound) { this.dead = true; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); return; }
      if (p.invuln > 0) return;
      if (this.faceP) { p.hurt(); this.faceP = false; }
      else p.hurt();
    }
  }
}
class BigBoo extends Boo { get spd0() { return 20; } }
class Peepa extends Boo { }
class Isotherm extends Boo { }
class Podoboo extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.baseY = this.y; this.a = Math.random() * 3; this.vy = 120; }
  update(dt, w) { this.a += dt * 2; this.y += this.vy * dt; if (this.y < this.baseY - 3 * G || this.y > this.baseY) this.vy = -this.vy; super.update(dt, w); } }
class LavaBubble extends Podoboo { }
class Wiggler extends Enemy { get spd0() { return 38; } init(w) { super.init(w); this.hp0 = 2; this.shellTurn = true; } }
class Crowber extends Swoop { }
class RockyWrench extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseX = this.x; }
  update(dt, w) { this.a += dt * 2; this.x = this.baseX + Math.sin(this.a) * 20 * G * 0.1; super.update(dt, w); } }
class Skewer extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; } }
class UproarPlant extends Piranha { }
class Flaptor extends Swoop { }
class HopKoopa extends Enemy { get spd0() { return 40; }
  update(dt, w) { if (this.ground && Math.random() < 0.02) this.vy = -220; super.update(dt, w); } }
class ParaKoopa extends HopKoopa { }
class Mechakoopa extends Enemy { get spd0() { return 34; } init(w) { super.init(w); this.t = 2; }
  update(dt, w) { super.update(dt, w); if (this.st === 0) { this.t -= dt; if (this.t <= 0) { this.t = 2.4; this.vy = -180; } } } }
class Bully extends Enemy { get spd0() { return 30; } init(w) { super.init(w); this.grav = 0; this.noStamp = true; } update(dt, w) { this.y += Math.sin(w.time * 3 + this.px0) * 10 * dt; super.update(dt, w); } }
class BigBully extends Bully { }
class Bumpty extends Enemy { get spd0() { return 26; } }
class CharginChuck extends Enemy { get spd0() { return 20; }
  update(dt, w) { const p = w.player; if (p && Math.abs(p.cy - this.cy) < 20 && ((p.faceDir === 2 && p.cx > this.cx) || (p.faceDir === 6 && p.cx < this.cx))) this.vx = Math.sign(p.cx - this.cx) * 220; super.update(dt, w); } }
class Cow extends Enemy { get spd0() { return 20; } }

/* 杂项 */
class Sign extends Entity { init(w) { common(this).setup(); this.t = 0; }
  onPlayerTouch(p, w) { if (this.p.text && w.lastText !== this.p.text) { w.hud && (w.hud.note = this.p.text); w.lastText = this.p.text; w.texts.add(this.cx, this.y - 12, this.p.text, '#FFF'); } } }
class Checkpoint extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { w.setCheckpoint(this); } }
class Goal extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { if (w.state === 'play') { if (w.checkClearCond()) w.finish(true); } } }
class GoalTape extends Goal { }
class Start extends Entity { init(w) { common(this).setup(); } }
class Axe extends Entity { init(w) { common(this).setup(); this.dy = 0; }
  onPlayerTouch(p, w) { this.dy = 20; w.finish(true); } }
class TrackEnd extends Entity { init(w) { common(this).setup(); } }
class WarpArea extends Entity { init(w) { common(this).setup(); }
  update(dt, w) { const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { const d = (w.connections || []).find((c) => c.a === this.ref.id || c.b === this.ref.id); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.cy - p.h / 2; } } } } }
class Decor extends Entity { init(w) { common(this).setup(); this.solid = this.p.solid ? 'solid' : 'none'; } }

/* Boss */
class Bowser extends Enemy {
  get spd0() { return 22; }
  init(w) { super.init(w); this.hp0 = this.p.hp || 3; this.hp = this.hp0; this.t = 1.5; this.noStamp = true; this.shellTurn = true; }
  update(dt, w) {
    super.update(dt, w);
    if (this.st !== 0) return;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 1.8;
      const f = make('flame_column', this.px, this.py, { d: this.dir });
      if (f) { f.x = this.cx + (this.dir === 6 ? -14 : 14); f.y = this.cy; w.spawn(f); }
    }
  }
}
class MechakoopaBoss extends Bowser { }
class BrickBowser extends Bowser { }
class Koopaling extends Bowser { }
class BowserJr extends Bowser { }
class BoomBoom extends Bowser { get spd0() { return 34; } }
class PomPom extends BoomBoom { }

/* ========== 注册表 ========== */
const MAP = {
  Ground, Slope, SlopeTop, SlopeHalf, SemiSolid, NoteBlock, Ice, IceSlope, SolidDeath,
  Ladder, Vine, Pole, Pipe, PipeH, PipeCannon, NoteLift,
  QBlock, Brick, HiddenBlock, MusicBlock, SwingBlock, DryBlock,
  LiftV, LiftH, LiftCircle, LiftTrack, LiftDrop, LiftOneWay, ScaleLift, Spring, DashBlock, Trampoline,
  Conveyor, MoverGround: Conveyor, CloudMover, Bridge, Seesaw, Gear, Fan, WaterStream, MoverGround2: Conveyor,
  Door, KeyDoor, PDoor, PSwitch, Burner, BurnerRot, FireBar, FlameColumn, Lava, Poison, Water, Quicksand,
  Cannon, BillLauncher, BillGen, ChainChomp, SwingVine, Rope, Track, Minecart, SnakeBlock, Crate, QCrate, SkullBox,
  DashRing, WarpBox, ClearPipe, IceCube, OnOffSwitch, OnOffBlock, Twister, Geyser, Bubble, WaterCtrl,
  LakituCloud, ThrowCloud, Snowball, SnowBlock, NoteDoor, LinkLock,
  Coin, CoinBlue, CoinRed, CoinRing, CoinRun, Powerup, PowerupBox, OneUp, YoshiEgg, Yoshi, PSnake, Shoe, Heart,
  Goomba, GoombaBig, Koopa, KoopaRed, KoopaSpiny, Shell, Bobomb, BulletBill, BanzaiBill, Lakitu, SpinyEgg,
  Blooper, CheepCheep, CheepCheepBig, PorcuPuffer, FishBone, FishBoneBig,
  Piranha, PiranhaPipe, FirePiranha, PiranhaSun, PiranhaCreeper,
  HammerBro, BoomerangBro, FireBro, SledgeBro, BuzzyBeetle, SpikeTop, SnowBuzzy,
  DryBones, DryBonesBig, BonePiranha, BoneFish, BoneGoomba,
  Thwomp, Whomp, MontyMole, Anty, Goombrat, Goombud, Swoop, Boo, BigBoo, Peepa, Isotherm, Podoboo, LavaBubble,
  Wiggler, Crowber, RockyWrench, Skewer, UproarPlant, Flaptor, HopKoopa, ParaKoopa, Mechakoopa,
  Bully, BigBully, Bumpty, CharginChuck, Cow,
  Sign, Checkpoint, Goal, GoalTape, Start, Axe, TrackEnd, WarpArea, Decor,
  Bowser, MechakoopaBoss, BrickBowser, Koopaling, BowserJr, BoomBoom, PomPom,
};
for (const k in MAP) register(k, MAP[k]);
module.exports = MAP;
};
__M["entity/behaviors"]=function(exports,module,__req){/* =========================================================
 * 实体行为注册：覆盖 defs.js 全部 behavior（未在此实现的自动降级为 Placeholder）
 * ======================================================= */
'use strict';
const { clamp, moveToward, AABB, RNG } = __r("core/util");
const { G, Entity } = __r("styles/physics");
const { register } = __r("entity/reg"); const _F=__r("entity/factory"); function make(a,b,c){var f=(typeof _F==='function')?_F:(_F&&_F.make); if(!f&&_F&&_F.__esModule&&_F.default) f=_F.default; if(!f){var L=__r("entity/factory"); f=L.make||L;} if(!f||typeof f!=='function') throw new Error('make 尚未就绪'); return f(a,b,c);}

const T = (e, dt, k, v) => { e.t_[k] = (e.t_[k] || 0) + dt * v; return e.t_[k]; };
const H = (e) => e.h * G;
const W = (e) => e.w * G;

/* ---------- 基类小工具混入 ---------- */
function common(proto) {
  proto.t_ = proto.t_ || {};
  proto.setup = function () { this.t_ = {}; this.x0 = this.x; this.y0 = this.y; this.px0 = this.px; this.py0 = this.py; this.on = true; this.v0 = 1; };
  proto.ch = function (w) { return w.channel(this.p.grp); };
  proto.every = function (dt, a, b) { const k = (this.p.on !== undefined ? this.p.on : 1); const o = (this.p.off !== undefined ? this.p.off : 0); return (Math.sin(this.world.time * Math.PI * 2 / Math.max(0.2, k + o) + (this.p.delay || 0)) > 0); };
  return proto;
}

/* ========== 地形 ========== */
class Ground extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; } }
class Slope extends Entity { init(w) { common(this).setup(); this.solid = 'slope'; } }
class SlopeTop extends Entity { init(w) { common(this).setup(); this.solid = 'slopetop'; } }
class SlopeHalf extends Entity { init(w) { common(this).setup(); this.solid = 'slopehalf'; } }
class SemiSolid extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class NoteBlock extends Entity { init(w) { common(this).setup(); this.solid = 'note'; } }
class Ice extends Entity { init(w) { common(this).setup(); this.solid = 'ice'; } }
class IceSlope extends Entity { init(w) { common(this).setup(); this.solid = 'ice'; this.ice = true; } }
class SolidDeath extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.death = true; } update(dt, w) { if (this.death) { const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), { x: p.x + 2, y: p.y + 2, w: p.w - 4, h: p.h - 4 })) { if (p.pound) { p.pound = false; p.squash = 0.25; w.particles.burst(p.cx, p.y + p.h, 'smoke', 6, {}); } else if (this.part.id === 'pokey' || this.part.id === 'spike_ball') p.hurt(); } } } }

/* 梯 / 藤 / 杆 */
class Ladder extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }
class Vine extends Entity { init(w) { common(this).setup(); this.solid = 'none'; this.growT = 0; }
  update(dt, w) {
    this.t += dt;
    if (this.p.grow && this.growT < 1) { this.growT = Math.min(1, this.growT + dt * 0.6); this.h = this.py0 + 20; this.y = this.y0 - (this.p.grow - 1) * 0; }
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb()) && (p.faceDir === 2 || p.faceDir === 6) && Math.abs(p.cx - this.cx) < 12) p.climb = this;
  }
}
class Pole extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }

/* 水管 */
class Pipe extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.enter = 0; this._inP = null; }
  update(dt, w) {
    const p = w.player; if (!p || p.dead) return;
    const r = this.aabb();
    const inside = p.cx > r.x + 3 && p.cx < r.x + r.w - 3 && p.y + p.h > r.y + 4 && p.y + p.h < r.y + r.h;
    const down = w.input ? (w.input.actions.down || w.input.axis.y > 0.4) : false;
    const up = w.input ? (w.input.actions.up || w.input.axis.y < -0.4) : false;
    const dir = this.dir;
    if (dir === 0 || dir === 8) {
      if (inside && down && !this._inP) {
        this._inP = p; w._inPipe = 0.5; p.x = this.cx - p.w / 2; p.vx = 0; p.vy = 60;
        setTimeout(() => { const d = (w.connections || []).find((c) => (c.a === this.ref.id || c.b === this.ref.id)); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.y - p.h; } } w._inPipe = 0; this._inP = null; }, 480);
      }
    } else if (dir === 4) {
      if (AABB.hit(r, p.aabb()) && up && p.ground && !this._inP) {
        this._inP = p; w._inPipe = 0.5; p.y = r.y - p.h; p.vy = -60; p.x = this.cx - p.w / 2; p.vx = 0;
        setTimeout(() => { const d = (w.connections || []).find((c) => (c.a === this.ref.id || c.b === this.ref.id)); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.y - p.h + 4; p.vy = -180; } } w._inPipe = 0; this._inP = null; }, 480);
      }
    }
  }
}
class PipeH extends Pipe { }
class PipeCannon extends Pipe {
  update(dt, w) { super.update(dt, w); this.t += dt; const iv = this.p.interval || 1.5; if (this.t > iv) { this.t = 0; const b = make('bullet_bill', this.cx / G - 0.5, this.py0, { d: this.dir }); if (b) { b.x = this.cx; b.y = this.y + 4; w.spawn(b); } } }
}

/* 音符块（跳台） */
class NoteLift extends Entity {
  init(w) { common(this).setup(); this.solid = 'semi'; this.phase = (this.p.loop ? 0 : (this.py0 % 2) * Math.PI); this.baseY = this.y; }
  update(dt, w) {
    if (this.p.loop) { this.phase = (this.phase + dt * 2.2) % 1; this.y = this.y0 - Math.sin(this.phase * Math.PI) * H(this) * 1.6; }
    else this.y = this.y0 - (Math.sin(w.time * 2 + this.px0) > 0 ? H(this) * 0.8 : 0);
  }
}

/* ========== 机关 ========== */
class QBlock extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.used = 0; this.bump = 0; this.coinN = this.p.count || 1; }
  update(dt, w) { if (this.bump > 0) { this.bump -= dt; this.y = this.y0 - Math.max(0, this.bump) * 120; } }
  onHit(p, w, fromBelow) {
    if (this.bump > 0) return;
    this.bump = 0.12; w.particles.burst(this.cx, this.y, 'coin', 3, {});
    const c = (this.p.content || 'coin');
    if (this.part.id === 'coin_q' || c === 'coin') { w.addCoin(1); w.texts.add(this.cx, this.y - 10, '+1', '#FFD23F'); }
    else if (c === 'mushroom' || c === 'fire' || c === 'leaf' || c === 'prop' || c === 'acorn' || c === 'oneup' || c === 'star') {
      const it = make('powerup', this.px, this.py - 1, { d: 2, p: { kind: c } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); }
    }
    else if (c === 'spring') { const it = make('spring', this.px, this.py - 1, {}); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); } }
  }
}
class Brick extends QBlock {
  onHit(p, w, fromBelow) {
    if (this.bump > 0) return;
    if (this.part.id === 'brick') {
      if (p.form === 'small') { this.bump = 0.1; w.particles.burst(this.cx, this.cy, 'brick', 4, {}); return; }
      if (this.p.content && this.p.content !== 'coin') { this.dead = true; w.particles.burst(this.cx, this.cy, 'brick', 8, {}); const it = make('powerup', this.px, this.py, { p: { kind: this.p.content } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y; w.spawn(it); } return; }
      if (p.form === 'big' && !p.invuln && p.star <= 0) { p.h = G * 0.95 * 0.62; p.crouch = true; }
      this.bump = 0.1; w.particles.burst(this.cx, this.cy, 'brick', 4, {}); w.addCoin(0); return;
    }
    super.onHit(p, w, fromBelow);
  }
}
class HiddenBlock extends QBlock { init(w) { super.init(w); this.hidden = !this.p.startRed; this.solid = this.hidden ? 'none' : 'solid'; this.active = !this.hidden; }
  update(dt, w) { if (this.hidden) { const p = w.player; if (p && AABB.hit(this.aabb(), { x: p.x, y: p.y - 4, w: p.w, h: p.h + 8 })) { this.hidden = false; this.solid = 'solid'; this.active = true; this.bump = 0.12; w.particles.burst(this.cx, this.cy, 'smoke', 5, {}); } } else super.update(dt, w); }
}
class MusicBlock extends QBlock { }
class SwingBlock extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt, w) { this.a += dt * (this.p.spd || 1.4); this.x = this.x0 + Math.sin(this.a) * (this.p.amp || 2) * G; this.y = this.y0 + Math.sin(this.a * 2) * 0.5 * G; } }
class DryBlock extends Brick { }
class LiftV extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = this.p.phase || 0; this.on0 = true; this.carry = null; }
  pathY(t) { const len = this.p.len || 3; return this.y0 + Math.sin(t) * len * G * 0.5; }
  update(dt, w) {
    const spd = (this.p.spd || 1) * (this.p.sync ? 1.4 : 1);
    if (this.p.trigger === 'step') { const p = w.player; if (p && p.ground && Math.abs(p.cx - this.cx) < W(this) && Math.abs(p.y + p.h - this.y) < 6) this.on0 = !this.on0 === false || true; }
    if (this.p.trigger === 'switch') { if (this.ch(w) === false) { return; } }
    if (this.p.wait) { }
    this.a += dt * spd;
    const ny = this.y0 - (Math.sin(this.a) * 0.5 + 0.5) * (this.p.len || 3) * G;
    const dy = ny - this.y; this.y = ny;
    const p = w.player;
    if (p && p.ground && Math.abs(p.cx - this.cx) < W(this) / 2 + 4 && Math.abs(p.y + p.h - (this.y)) < 8) { p.y += dy; }
  }
  onPlayerStand(p, w) { }
}
class LiftH extends LiftV {
  update(dt, w) {
    const spd = (this.p.spd || 1);
    if (this.p.trigger === 'switch' && this.ch(w) === false) return;
    this.a = (this.a + dt * spd) % 1;
    const t = this.a < 0.5 ? this.a * 2 : (1 - this.a) * 2;
    const nx = this.x0 + (this.p.dir === 6 ? -1 : 1) * (t - 0.5) * 2 * (this.p.len || 3) * G * 0.5;
    const dx = nx - this.x; this.x = nx;
    const p = w.player;
    if (p && p.ground && p.groundE === this) { p.x += dx; }
  }
}
class LiftCircle extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt, w) { this.a += dt * (this.p.spd || 1) * (this.dir === 6 ? -1 : 1); const r = (this.p.r || 2) * G; this.x = this.x0 + Math.cos(this.a) * r; this.y = this.y0 + Math.sin(this.a) * r * 0.6; } }
class LiftTrack extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0;
    this.pts = (w.paths || []).find((p) => p.kind === 'move' && (p.id === this.p.path || p.name === this.p.path));
  }
  update(dt, w) {
    if (!this.pts || !this.pts.points || !this.pts.points.length) return;
    const dur = this.pts.dur || 4;
    this.a = (this.a + dt / dur) % 1;
    const s = this.a * (this.pts.points.length - 1); const i = Math.floor(s); const f = s - i;
    const A = this.pts.points[i], B = this.pts.points[Math.min(i + 1, this.pts.points.length - 1)];
    const nx = (A.x + (B.x - A.x) * f) * G, ny = (A.y + (B.y - A.y) * f) * G;
    const dx = nx - this.x, dy = ny - this.y; this.x = nx; this.y = ny;
    const p = w.player; if (p && p.groundE === this) { p.x += dx; p.y += dy; }
  }
}
class LiftDrop extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.t0 = null; this.dy = 0; }
  update(dt, w) {
    const p = w.player;
    if (this.t0 === null) { if (p && p.groundE === this) this.t0 = 0; return; }
    this.t0 += dt; if (this.t0 < (this.p.delay || 0.4)) return;
    this.dy = Math.min(this.dy + 380 * dt, 420); this.y += this.dy * dt;
    if (p && p.groundE === this) p.y += this.dy * dt;
    if (this.y > this.y0 + (this.p.dur || 3) * G) { this.y = this.y0; this.dy = 0; this.t0 = null; }
  }
}
class LiftOneWay extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class ScaleLift extends LiftV { }
class Spring extends Entity { init(w) { common(this).setup(); this.squash = 0; }
  onPlayerStand(p, w) { if (this.squash <= 0) { this.squash = 0.2; p.vy = -(this.p.power || 15) * G * 0.42; p.jumpHold = 0; p.ground = false; w.particles.burst(p.cx, p.y + p.h, 'smoke', 4, {}); } }
  update(dt) { if (this.squash > 0) this.squash -= dt; } }
class DashBlock extends Entity { init(w) { common(this).setup(); }
  onPlayerStand(p, w) { p.vx = this.dir === 6 ? -420 : 420; p.vy = Math.min(p.vy, 0); w.particles.burst(p.cx, p.y + p.h, 'star', 3, {}); } }
class Trampoline extends Spring { }
class Conveyor extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; }
  onPlayerStand(p, w) { p.x += (this.dir === 6 ? -1 : 1) * (this.p.spd || 60) * (1 / 60); } }
class MoverGround extends Conveyor { }
class CloudMover extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; this.a = 0; }
  update(dt) { this.a += dt; this.x = this.x0 + Math.sin(this.a * 0.7) * 20; } }
class Bridge extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.out = 0; }
  update(dt, w) { const p = w.player; const d = p ? Math.abs(p.cx - this.cx) : 99; this.out = d < W(this) ? Math.min(1, this.out + dt * 2) : Math.max(0, this.out - dt); this.y = this.y0 + this.out * H(this) * 1.2; } }
class Seesaw extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.ang = 0; }
  update(dt, w) { const p = w.player; let t = 0; if (p && Math.abs(p.cx - this.cx) < W(this) / 2 && p.y + p.h > this.y - 20 && p.y + p.h < this.y + 30) t = (p.cx - this.cx) / (W(this) / 2); this.ang = moveToward(this.ang, t * 0.3, dt); this.y = this.y0 + Math.sin(this.ang) * 8; } }
class Gear extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt) { this.a += dt * (this.dir === 6 ? -1 : 1) * (this.p.spd || 1); } }
class Fan extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) {
    this.a += dt * 6; const p = w.player; if (!p || p.dead) return;
    const r = this.aabb(); const zone = { x: r.x, y: r.y - 6 * G, w: r.w, h: 6 * G };
    if (this.dir === 8 || this.dir === 0) { if (AABB.hit(zone, p.aabb())) { if (this.dir === 8) p.vy = moveToward(p.vy, -240, 500 * (1 / 60)); else p.vy = moveToward(p.vy, 200, 300 * (1 / 60)); } }
  } }
class WaterStream extends Fan { }
class MoverGround2 extends Conveyor { }

/* 门 / 钥匙 / P开关 */
class Door extends Entity { init(w) { common(this).setup(); this.open = 0; }
  update(dt) { if (this.open > 0) this.open -= dt; }
  onPlayerTouch(p, w) { if (this.open > 0) return; if ((this.p.text || '') && w.lastText !== this.p.text) { w.hud && (w.hud.note = this.p.text); w.lastText = this.p.text; } } }
class KeyDoor extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.open = 0; }
  update(dt, w) { if (this.open > 0) { this.open -= dt; if (this.open <= 0) this.dead = true; } }
  onPlayerTouch(p, w) {
    if (this.open > 0) return;
    const need = this.p.need || 1;
    if (w.keys >= need) { w.keys -= need; this.open = 0.4; w.particles.burst(this.cx, this.cy, 'coin', 6, {}); w.texts.add(this.cx, this.y - 10, '开门!', '#FFD23F'); }
    else w.texts.add(this.cx, this.y - 10, '需要钥匙 ' + w.keys + '/' + need, '#F66');
  } }
class Key extends Entity { init(w) { common(this).setup(); this.bob = 0; }
  update(dt, w) { this.bob += dt * 3; this.y = this.y0 + Math.sin(this.bob) * 3; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; w.keys = (w.keys || 0) + 1; w.texts.add(this.cx, this.y - 10, '钥匙 ' + w.keys, '#FFD23F'); w.particles.burst(this.cx, this.cy, 'coin', 6, {}); } } }
class PDoor extends KeyDoor { }
class PSwitch extends Entity {
  init(w) { common(this).setup(); this.t0 = -1; this.dur = this.p.dur || 8; }
  onHit(p, w, fb) { this.activate(w); }
  onPlayerStand(p, w) { this.activate(w); }
  onPowerHit(w) { this.activate(w); }
  activate(w) {
    if (this.t0 >= 0) return; this.t0 = 0; this.down = true; this.squash = 0.3;
    w.pSwitchAll(this.p.kind || 'default', true); w.particles.burst(this.cx, this.cy, 'star', 10, {});
  }
  update(dt, w) {
    if (this.squash > 0) this.squash -= dt;
    if (this.t0 >= 0) { this.t0 += dt; if (this.t0 > this.dur) { this.t0 = -1; this.down = false; w.pSwitchAll(this.p.kind || 'default', false); } }
  }
}

/* 危险物 */
const hurtPlayer = (p, w) => { if (p.star > 0) { } else p.hurt(); };
class Spike extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { if (p.pound) { p.hurt(); } else p.hurt(); } }
class Burner extends Entity { init(w) { common(this).setup(); this.a = this.p.phase || 0; this.on = true; }
  update(dt, w) {
    this.a += dt * (this.p.spd || 1) * 2.2;
    const cyc = Math.sin(this.a);
    this.on = cyc > 0; this.h = this.on ? (this.p.h || 2) : 0.2;
    const p = w.player; if (this.on && p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else p.hurt(); }
  } }
class BurnerRot extends Burner { update(dt, w) { super.update(dt, w); this.ang = ((this.ang || 0) + dt * 60) % 360; } }
class FireBar extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) {
    this.a = (this.a + dt * (this.p.spd || 1) * 90) % 360;
    const p = w.player; if (!p || p.dead) return;
    const n = this.p.len || 3; const cx = this.cx, cy = this.cy;
    const rad = (a) => a * Math.PI / 180;
    for (let i = 1; i <= n; i++) {
      const rr = i * 0.85 * G; const a = rad(this.a + (this.dir === 6 ? 180 : 0));
      const fx = cx + Math.cos(a) * rr, fy = cy + Math.sin(a) * rr;
      if (Math.abs(fx - p.cx) < 9 && Math.abs(fy - p.cy) < 11) { if (p.star > 0) this.dead = true; else p.hurt(); }
    }
  } }
class FlameColumn extends Burner { }
class Lava extends Entity { init(w) { common(this).setup(); this.solid = 'none'; this.b = 0; }
  update(dt, w) { this.b += dt * 2; const p = w.player; if (!p || p.dead) return; const r = this.aabb(); const pp = { x: p.x + 3, y: p.y + 4, w: p.w - 6, h: p.h - 6 }; if (AABB.hit(r, pp)) { if (p.star > 0) { } else if (p.pound && this.part.id !== 'lava') { p.pound = false; p.squash = 0.2; } else p.hurt(); } } }
class Poison extends Lava { }
class Water extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }
class Quicksand extends Lava { }
class Cannon extends Entity { init(w) { common(this).setup(); this.t = this.p.delay || 1; }
  update(dt, w) { this.t -= dt; if (this.t <= 0) { this.t = this.p.interval || 2; const b = make(this.p.kind === 'banzai' ? 'banzai_bill' : 'bullet_bill', this.px, this.py, { d: this.dir }); if (b) { b.x = this.cx; b.y = this.cy; w.spawn(b); } } } }
class BillLauncher extends Entity { init(w) { common(this).setup(); } }
class BillGen extends Entity { init(w) { common(this).setup(); this.t = 1; }
  update(dt, w) { this.t -= dt; if (this.t <= 0) { this.t = this.p.interval || 2.5; w.spawn(make('bullet_bill', this.px, this.py, { d: this.dir })); } } }
class ChainChomp extends Entity {
  init(w) { common(this).setup(); this.a = 0; this.x2 = this.cx; this.y2 = this.cy; }
  update(dt, w) {
    this.a += dt * 2; const L = (this.p.len || 3) * G;
    const p = w.player; const ang = Math.atan2(p.cy - this.cy, p.cx - this.cx);
    const pull = Math.sin(this.a) * 1.6;
    this.x2 = this.x0 + Math.cos(ang) * L * (0.4 + 0.6 * Math.abs(Math.sin(this.a * 0.7)));
    this.y2 = this.y0 + Math.sin(ang) * L * 0.4;
    this.x = this.cx + (this.x2 - this.cx) * 0.1; this.y = this.cy + (this.y2 - this.cy) * 0.1;
    if (AABB.hit(this.aabb(), w.player.aabb())) w.player.hurt();
  }
}
class SwingVine extends Entity { init(w) { common(this).setup(); this.a = Math.PI / 4; }
  update(dt, w) { this.a += dt * (this.p.spd || 1) * Math.cos(w.time) * 0.02; this.a = this.a % (Math.PI * 2); const L = (this.p.len || 3) * G; this.x = this.x0 + Math.sin(this.a) * L; this.y = this.y0 + Math.cos(this.a) * L; } }
class Rope extends SwingVine { }
class Track extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class Minecart extends Entity { init(w) { common(this).setup(); this.a = 0; this.solid = 'solid'; }
  update(dt, w) { this.a += dt * (this.p.spd || 1); this.x = this.x0 + Math.sin(this.a) * (this.p.len || 4) * G; const p = w.player; if (p && p.groundE === this) p.x += (this.x - this._lx || 0); this._lx = this.x; } }
class SnakeBlock extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0;
    this.pts = (w.paths || []).find((p) => p.kind === 'move' && (p.id === this.p.path || p.name === this.p.path)); }
  update(dt, w) {
    if (!this.pts || !this.pts.points) return;
    const dur = this.pts.dur || 5; this.a = (this.a + dt / dur) % 1;
    const s = this.a * (this.pts.points.length - 1); const i = Math.floor(s); const f = s - i;
    const A = this.pts.points[i], B = this.pts.points[Math.min(i + 1, this.pts.points.length - 1)];
    const nx = (A.x + (B.x - A.x) * f) * G, ny = (A.y + (B.y - A.y) * f) * G;
    const dx = nx - this.x, dy = ny - this.y; this.x = nx; this.y = ny;
    const p = w.player; if (p && p.groundE === this) { p.x += dx; p.y += dy; }
  }
}
class Crate extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.vy = 0; this.hp = this.p.dur || 1; }
  update(dt, w) { if (this.y > (w.height + 2) * G) this.dead = true; }
  onHit(p, w, fb) { if (--this.hp <= 0) { this.dead = true; w.particles.burst(this.cx, this.cy, 'brick', 5, {}); } } }
class QCrate extends Crate { init(w) { super.init(w); }
  onHit(p, w, fb) { w.addCoin(1); w.particles.burst(this.cx, this.cy, 'coin', 3, {}); super.onHit(p, w, fb); } }
class SkullBox extends Crate { }
class DashRing extends Entity { init(w) { common(this).setup(); this.t = 0; }
  update(dt, w) { this.t += dt; const p = w.player; if (p && !p.dead && Math.abs(p.cx - this.cx) < 12 && Math.abs(p.cy - this.cy) < 12) { p.vx = this.dir === 6 ? -520 : 520; p.vy = Math.min(p.vy, -30); this.dead = true; w.particles.burst(this.cx, this.cy, 'star', 6, {}); } } }
class WarpBox extends Entity { init(w) { common(this).setup(); this.cd = 0; }
  update(dt, w) { if (this.cd > 0) this.cd -= dt; const p = w.player; if (p && !p.dead && this.cd <= 0 && AABB.hit(this.aabb(), p.aabb())) {
    const d = (w.connections || []).find((c) => c.a === this.ref.id || c.b === this.ref.id);
    if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.cy - p.h / 2; o.cd = 0.8; this.cd = 0.8; w.particles.burst(p.cx, p.cy, 'sparkle', 6, {}); } } } } }
class ClearPipe extends Pipe { }
class IceCube extends Crate { init(w) { common(this).setup(); this.solid = 'solid'; this.fric = 0.2; } }
class OnOffSwitch extends PSwitch { }
class OnOffBlock extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; }
  update(dt, w) { this.active = w.channel(this.p.grp || 'onoff'); this.solid = this.active ? 'solid' : 'none'; } }
class Twister extends Fan { }
class Geyser extends Burner { }
class Bubble extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt) { this.a += dt; this.y = this.y0 + Math.sin(this.a) * 10; } }
class WaterCtrl extends Entity { init(w) { common(this).setup(); this.t = 0; this.dirN = 1; }
  update(dt, w) {
    this.t += dt * (this.p.spd || 1) * this.dirN;
    const rg = w.regionAt ? w.regionAt(this.px, this.py) : null;
    if (rg && rg.water) { const k = (Math.sin(this.t) * 0.5 + 0.5); rg.water.top = (rg.water.baseTop !== undefined ? rg.water.baseTop : (rg.water.baseTop = rg.water.top)) - k * (this.p.len || 2); }
  } }
class LakituCloud extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; this.a = 0; }
  update(dt) { this.a += dt; this.y = this.y0 + Math.sin(this.a) * 6; } }
class ThrowCloud extends LakituCloud { }
class Snowball extends Entity { init(w) { common(this).setup(); this.vx = (this.dir === 6 ? -1 : 1) * 90; this.vy = 0; }
  update(dt, w) { this.vy += 400 * dt; this.x += this.vx * dt; this.y += this.vy * dt; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else if (p.pound) { this.dead = true; p.vy = -200; } else p.hurt(); } } }
class SnowBlock extends Crate { }
class NoteDoor extends KeyDoor { }
class LinkLock extends KeyDoor { }

/* ========== 道具 ========== */
class Coin extends Entity {
  init(w) { common(this).setup(); this.a = 0; this.bob = Math.random() * 6; }
  update(dt, w) { this.a += dt * 4; this.y = this.y0 + Math.sin(this.a) * 2.5;
    const p = w.player; if (p && !this.dead && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; w.addCoin(this.p.red ? 5 : 1); w.particles.burst(this.cx, this.cy, 'coin', 3, {}); } }
}
class CoinBlue extends Coin { init(w) { super.init(w); this.p.blue = 1; } }
class CoinRed extends Coin { init(w) { super.init(w); this.p.red = 1; } }
class CoinRing extends Entity {
  init(w) { common(this).setup(); this.got = 0; this.a = 0;
    const n = this.p.count || 5, R = (this.p.r || 2) * G; this.coins = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.coins.push({ x: this.cx + Math.cos(a) * R, y: this.cy + Math.sin(a) * R, got: false }); } }
  update(dt, w) {
    this.a += dt * 2; const p = w.player; if (!p) return;
    for (const c of this.coins) { if (c.got) continue; if (Math.abs(p.cx - c.x) < 12 && Math.abs(p.cy - c.y) < 14) { c.got = true; this.got++; w.addCoin(1); w.particles.burst(c.x, c.y, 'coin', 3, {}); w.texts.add(c.x, c.y - 8, this.got + '/' + this.coins.length, '#FFD23F'); } }
    if (this.p.sync && this.got >= this.coins.length) w.setChannel(this.p.grp, true);
  }
}
class CoinRun extends Entity {
  init(w) { common(this).setup(); this.n = this.p.count || 5; this.got = 0; this.t0 = null; this.live = true; }
  update(dt, w) {
    if (this.t0 !== null) { this.t0 -= dt; if (this.t0 <= 0) { this.live = false; this.dead = true; if (this.p.grp) w.setChannel(this.p.grp, false); } }
    const p = w.player; if (!p || !this.live) return;
    const i = this.got; const cx = this.x + (i + 0.5) * W(this) / this.n, cy = this.cy;
    if (this.got < this.n && Math.abs(p.cx - cx) < 12 && Math.abs(p.cy - cy) < 16) {
      this.got++; w.addCoin(1); w.texts.add(cx, cy - 8, this.got + '/' + this.n, '#FFD23F');
      if (this.got >= this.n) { if (this.p.grp) w.setChannel(this.p.grp, true); if (!this.p.keep) { this.t0 = this.p.dur || 6; } }
    }
  }
}
class Powerup extends Entity {
  init(w) { common(this).setup(); this.vx = 0; this.vy = 0; this.a = 0; this.t0 = 0; this.kind = this.p.kind || 'mushroom'; }
  update(dt, w) {
    this.a += dt * 4; this.t0 += dt;
    if (this.kind === 'mushroom' || this.kind === 'oneup' || this.kind === 'fire') {
      this.vy += 700 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      const r = { x: this.x, y: this.y, w: W(this), h: H(this) };
      for (const e of w.solids) {
        const s = e.solid; if (s === 'none' || s === 'semi' || s === 'note') continue;
        const rx = e.aabb(); if (!AABB.hit(r, rx)) continue;
        if (this.vy > 0 && r.y + r.h - rx.y < 16) { this.y = rx.y - r.h; this.vy = 0; this.vx = (this.dir === 6 ? -1 : 1) * 55; }
        else if (this.vx !== 0) { this.vx = -this.vx; this.x += this.vx * dt * 2; }
      }
    } else if (this.kind === 'leaf' || this.kind === 'feather' || this.kind === 'prop' || this.kind === 'acorn') {
      this.x += (this.dir === 6 ? -1 : 1) * 40 * dt; this.vy = Math.sin(this.t0 * 3) * 20; this.y += this.vy * dt;
    }
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; p.power(this.kind); }
    if (this.y > (w.height + 2) * G) this.dead = true;
  }
}
class PowerupBox extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.bump = 0; }
  onHit(p, w, fb) { if (this.bump > 0) return; this.bump = 0.12;
    const it = make('powerup', this.px, this.py - 1, { p: { kind: this.p.content || 'mushroom' } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); } }
  update(dt) { if (this.bump > 0) { this.bump -= dt; this.y = this.y0 - Math.max(0, this.bump) * 120; } } }
class OneUp extends Powerup { init(w) { super.init(w); this.kind = 'oneup'; } }
class YoshiEgg extends Entity { init(w) { common(this).setup(); }
  onHit(p, w, fb) { if (p.star <= 0) p.power('star'); this.dead = true; } }
class Yoshi extends Entity { init(w) { common(this).setup(); } }
class PSnake extends SnakeBlock { }
class Shoe extends Powerup { init(w) { super.init(w); this.kind = 'shoe'; } }
class Heart extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) { this.a += dt * 3; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; p.lives++; w.texts.add(this.cx, this.y, '1UP', '#6F6'); } } }

/* ========== 敌人（通用行走/踩踏） ========== */
class Enemy extends Entity {
  init(w) { common(this).setup(); this.vx = (this.dir === 6 ? -1 : 1) * (this.p.spd || this.spd0 || 50); this.vy = 0; this.st = 0; this.deadT = 0; this.hp = this.hp0 || 1; this.turn = true; this.grav = 800; this.a = 0; }
  get spd0() { return 48; }
  update(dt, w) {
    this.a += dt * 6;
    if (this.st === 3) { this.deadT -= dt; this.y += 120 * dt; if (this.deadT <= 0) this.dead = true; return; }
    if (this.st === 2) { this.deadT -= dt; this.x += this.vx * dt * 0.2; if (this.deadT <= 0) this.st = 0; return; }
    this.vy += this.grav * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const r = this.aabb();
    let grounded = false;
    for (const e of w.solids) {
      const s = e.solid; if (s === 'none') continue;
      const rx = e.aabb();
      if (s === 'semi' || s === 'note') {
        if (this.vy >= 0 && r.y + r.h >= rx.y - 2 && r.y + r.h <= rx.y + 12 && r.x + r.w > rx.x + 2 && r.x < rx.x + rx.w - 2) { this.y = rx.y - r.h; this.vy = 0; grounded = true; r.y = this.y; }
        continue;
      }
      if (!AABB.hit(r, rx)) continue;
      const ox1 = rx.x + rx.w - r.x, ox2 = r.x + r.w - rx.x, oy1 = rx.y + rx.h - r.y, oy2 = r.y + r.h - rx.y;
      const m = Math.min(ox1, ox2, oy1, oy2);
      if (m === oy2) { this.y = rx.y - r.h; this.vy = 0; grounded = true; }
      else if (m === oy1) { this.y = rx.y + rx.h; this.vy = 0; }
      else if (this.turn) { this.vx = -this.vx; this.x += this.vx * dt * 2; }
      else this.x -= this.vx * dt;
      r.x = this.x; r.y = this.y;
    }
    if (grounded && this.turn && (!this._ledgeOk)) {
      let f = false; const yy = this.y + r.h + 4;
      for (const e of w.solids) { const s = e.solid; if (s === 'none' || s === 'semi' || s === 'note') continue; const rx = e.aabb(); const nx = this.vx > 0 ? r.x + r.w + 2 : r.x - 2; if (nx > rx.x && nx < rx.x + rx.w && yy > rx.y && yy < rx.y + rx.h) { f = true; break; } }
      if (!f) this.vx = -this.vx;
    }
    if (w.player && !w.player.dead) {
      const p = w.player;
      if (AABB.hit(r, p.aabb())) {
        if (p.star > 0) { this.st = 3; this.deadT = 0.4; w.addCoin(0); w.particles.burst(this.cx, this.cy, 'star', 5, {}); return; }
        const fromAbove = p.vy > 20 && p.y + p.h - this.y < 20;
        if (fromAbove && !this.noStamp) {
          if (this.hp0 && this.hp0 > 1 && this.shellTurn) { this.squashT = (this.squashT || 0) + 1; this.hp = (this.hp || this.hp0) - 1; p.vy = -260; if (this.hp <= 0) { this.st = 3; this.deadT = 0.4; } else this.st = 2 | 0, this.deadT = 1.2; w.texts.add(this.cx, this.y, '命中!', '#FFD23F'); }
          else { this.st = 3; this.deadT = 0.4; p.vy = -320; p.squash = 0.15; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); }
        } else if (p.pound) { this.st = 3; this.deadT = 0.4; p.vy = -200; }
        else if (p.spin > 0 || p.tailT > 0) { this.st = 3; this.deadT = 0.4; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); }
        else p.hurt();
      }
    }
    if (this.y > (w.height + 2) * G) this.dead = true;
    if (this.x < -4 * G || this.x > (w.width + 3) * G) this.active = Math.abs(this.x - this.x0) < 30 * G;
  }
  onPowerHit(w) { if (this.st === 0) { this.st = 3; this.deadT = 0.3; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); } }
}
class Goomba extends Enemy { get spd0() { return 42; } }
class GoombaBig extends Enemy { get spd0() { return 34; } init(w) { super.init(w); this.hp = 3; this.shellTurn = true; } }
class Koopa extends Enemy { get spd0() { return 46; } init(w) { super.init(w); this.hp = 1; } }
class KoopaRed extends Koopa { }
class KoopaSpiny extends Enemy { get spd0() { return 40; } }
class Shell extends Enemy {
  get spd0() { return 300; }
  init(w) { super.init(w); this.turn = true; this.vx = (this.dir === 6 ? -1 : 1) * (this.p.kick ? 320 : 0); this.wait = !this.p.kick; }
  update(dt, w) {
    if (this.wait) {
      this.vy += 800 * dt; this.y += this.vy * dt;
      const p = w.player;
      if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) {
        if (p.crouch || Math.abs(p.vx) > 10) { this.wait = false; this.vx = p.dirSign * 320; p.vx = -p.dirSign * 60; }
        else if (p.star > 0) { this.dead = true; }
      }
      this.groundSnap(w); return;
    }
    super.update(dt, w);
  }
  groundSnap(w) { const r = this.aabb(); for (const e of w.solids) { const s = e.solid; if (s === 'none' || s === 'semi') continue; const rx = e.aabb(); if (AABB.hit(r, rx) && this.vy >= 0 && r.y + r.h >= rx.y - 4 && r.y + r.h <= rx.y + 14) { this.y = rx.y - r.h; this.vy = 0; } } }
}
class Bobomb extends Enemy { get spd0() { return 36; } }
class BulletBill extends Enemy { get spd0() { return 150; } init(w) { super.init(w); this.turn = false; this.grav = 0; this.vy = 0; } }
class BanzaiBill extends BulletBill { get spd0() { return 210; } }
class Lakitu extends Enemy {
  get spd0() { return 40; }
  init(w) { super.init(w); this.grav = 0; this.t = 1; this.baseY = this.y; this.turn = false; this.vx = (this.dir === 6 ? -1 : 1) * 40; }
  update(dt, w) { this.y += Math.sin(w.time * 2 + this.px0) * 12 * dt; super.update(dt, w); this.t -= dt; if (this.t <= 0) { this.t = 2.2; const e = make('spiny_egg', this.px, this.py + 1, { d: this.dir }); e && w.spawn(e); } }
}
class SpinyEgg extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.turn = false; this.vy = -160; this.grav = 500; this.a = 0; }
  update(dt, w) { this.a += dt * 8; this.vy += this.grav * dt; this.y += this.vy * dt * 0.2; if (this.a > 0.4) { const s = make('koopa_spiny', this.px, this.py, { d: this.dir }); if (s) { s.x = this.x; s.y = this.y; w.spawn(s); } this.dead = true; } } }
class Blooper extends Enemy { get spd0() { return 36; } init(w) { super.init(w); this.grav = 0; this.baseY = this.y; this.a = Math.random() * 6; } update(dt, w) { this.a += dt * 1.5; this.y = this.baseY + Math.sin(this.a) * 12; super.update(dt, w); } }
class CheepCheep extends Enemy { get spd0() { return 46; } init(w) { super.init(w); this.grav = 0; this.vy = Math.sin(this.px0) * 20; } }
class CheepCheepBig extends CheepCheep { }
class PorcuPuffer extends CheepCheep { }
class FishBone extends Enemy { init(w) { super.init(w); this.turn = false; this.grav = 0; this.noStamp = true; } }
class FishBoneBig extends FishBone { }
class Piranha extends Enemy {
  get spd0() { return 0; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.t = Math.random() * 2; this.baseY = this.y; this.H = (this.p.len || 3) * G; this.noStamp = true; this.up = 0; }
  update(dt, w) {
    this.t += dt * (this.p.spd || 1);
    const cyc = Math.sin(this.t * 1.6);
    this.y = this.baseY - Math.max(0, cyc) * this.H;
    this.h = Math.max(0.4, this.py0 + 1 - this.py - (this.y / G - this.py));
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else if (p.pound && cyc < 0.3) { p.pound = false; p.squash = 0.2; } else p.hurt(); }
  }
}
class PiranhaPipe extends Piranha { }
class FirePiranha extends Piranha {
  init(w) { super.init(w); this.ft = 1; }
  update(dt, w) { super.update(dt, w); if (this.y < this.baseY - 4) { this.ft -= dt; if (this.ft <= 0) { this.ft = 2; const f = make('flame_column', this.px, this.py - 1, { d: this.dir }); if (f) { f.x = this.cx; f.y = this.y; w.spawn(f); } } } }
}
class PiranhaSun extends Piranha { }
class PiranhaCreeper extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseY = this.y; this.noStamp = true; }
  update(dt, w) { this.a += dt * 2; this.y = this.baseY + Math.sin(this.a) * 4; super.update(dt, w); } }
class HammerBro extends Enemy {
  get spd0() { return 30; }
  init(w) { super.init(w); this.t = 1; this.hp0 = 1; }
  update(dt, w) { super.update(dt, w); if (this.st !== 0) return; this.t -= dt; if (this.t <= 0) { this.t = 1.6; const h = make('snowball', this.px, this.py, { d: this.dir }); if (h) { h.x = this.cx; h.y = this.cy; h.vx = this.dir === 6 ? -140 : 140; h.vy = -160; w.spawn(h); } } }
}
class BoomerangBro extends HammerBro { }
class FireBro extends HammerBro { }
class SledgeBro extends HammerBro { }
class BuzzyBeetle extends Enemy { get spd0() { return 34; } }
class SpikeTop extends BuzzyBeetle { }
class SnowBuzzy extends BuzzyBeetle { }
class DryBones extends Enemy {
  get spd0() { return 36; }
  init(w) { super.init(w); this.hp0 = 2; this.rt = 0; }
  update(dt, w) {
    if (this.st === 3 && this.hp0 === 2) { this.st = 4; this.deadT = 4; this.rt = 0; return; }
    if (this.st === 4) { this.deadT -= dt; this.rt -= dt; this.y += 0; if (this.deadT <= 0) { this.st = 0; this.deadT = 0.4; this.hp = 2; } return; }
    super.update(dt, w);
  }
}
class DryBonesBig extends DryBones { init(w) { super.init(w); this.hp0 = 4; } }
class BonePiranha extends Piranha { }
class BoneFish extends Enemy { init(w) { super.init(w); this.grav = 0; this.turn = false; } }
class BoneGoomba extends Goomba { }
class Thwomp extends Enemy {
  get spd0() { return 0; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.baseY = this.y; this.st0 = 0; this.noStamp = true; }
  update(dt, w) {
    const p = w.player; const near = p && Math.abs(p.cx - this.cx) < 26 && p.y > this.y;
    if (this.st0 === 0) { if (near) this.st0 = 1; this.y = moveToward(this.y, this.baseY, 200 * dt); }
    else if (this.st0 === 1) { this.y += 420 * dt; if (this.y > this.baseY + (this.p.len || 4) * G) { this.st0 = 0; w.shake && w.shake(3); w.particles.burst(this.cx, this.y + H(this), 'smoke', 5, {}); } }
    if (p && !p.dead) {
      const r = this.aabb();
      if (AABB.hit(r, p.aabb())) {
        if (this.st0 === 1 && p.y + p.h < this.y + 10) { if (p.star > 0) this.dead = true; else if (p.pound) { p.pound = false; p.squash = 0.2; } else p.hurt(); }
        else if (p.pound && this.st0 === 1) { }
        else if (p.star > 0) this.dead = true;
        else p.hurt();
      }
    }
  }
  onPowerHit(w) { }
}
class Whomp extends Thwomp { }
class MontyMole extends Enemy { get spd0() { return 30; } }
class Anty extends MontyMole { }
class Goombrat extends Goomba { }
class Goombud extends Goomba { }
class Swoop extends Enemy { get spd0() { return 55; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseY = this.y; } update(dt, w) { this.a += dt * 3; this.x += this.vx * dt; this.y = this.baseY + Math.sin(this.a) * 20; super.update(dt, w); } }
class Boo extends Enemy {
  get spd0() { return 26; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = Math.random() * 6; this.faceP = false; }
  update(dt, w) {
    const p = w.player; this.a += dt * 2;
    if (p && !p.dead) { const dx = p.cx - this.cx, dy = p.cy - this.cy; const d = Math.hypot(dx, dy);
      if (p.faceDir === 6 && dx < -4) this.faceP = true; else if (p.faceDir === 2 && dx > 4) this.faceP = true; else this.faceP = false;
      if (d > 4) { this.x += dx / d * (this.faceP ? 12 : 46) * dt; this.y += dy / d * (this.faceP ? 8 : 40) * dt; }
    }
    this.y += Math.sin(this.a) * 6 * dt;
    if (p && AABB.hit(this.aabb(), p.aabb())) {
      if (p.star > 0) { this.dead = true; return; }
      if (p.spin > 0 || p.tailT > 0 || p.pound) { this.dead = true; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); return; }
      if (p.invuln > 0) return;
      if (this.faceP) { p.hurt(); this.faceP = false; }
      else p.hurt();
    }
  }
}
class BigBoo extends Boo { get spd0() { return 20; } }
class Peepa extends Boo { }
class Isotherm extends Boo { }
class Podoboo extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.baseY = this.y; this.a = Math.random() * 3; this.vy = 120; }
  update(dt, w) { this.a += dt * 2; this.y += this.vy * dt; if (this.y < this.baseY - 3 * G || this.y > this.baseY) this.vy = -this.vy; super.update(dt, w); } }
class LavaBubble extends Podoboo { }
class Wiggler extends Enemy { get spd0() { return 38; } init(w) { super.init(w); this.hp0 = 2; this.shellTurn = true; } }
class Crowber extends Swoop { }
class RockyWrench extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseX = this.x; }
  update(dt, w) { this.a += dt * 2; this.x = this.baseX + Math.sin(this.a) * 20 * G * 0.1; super.update(dt, w); } }
class Skewer extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; } }
class UproarPlant extends Piranha { }
class Flaptor extends Swoop { }
class HopKoopa extends Enemy { get spd0() { return 40; }
  update(dt, w) { if (this.ground && Math.random() < 0.02) this.vy = -220; super.update(dt, w); } }
class ParaKoopa extends HopKoopa { }
class Mechakoopa extends Enemy { get spd0() { return 34; } init(w) { super.init(w); this.t = 2; }
  update(dt, w) { super.update(dt, w); if (this.st === 0) { this.t -= dt; if (this.t <= 0) { this.t = 2.4; this.vy = -180; } } } }
class Bully extends Enemy { get spd0() { return 30; } init(w) { super.init(w); this.grav = 0; this.noStamp = true; } update(dt, w) { this.y += Math.sin(w.time * 3 + this.px0) * 10 * dt; super.update(dt, w); } }
class BigBully extends Bully { }
class Bumpty extends Enemy { get spd0() { return 26; } }
class CharginChuck extends Enemy { get spd0() { return 20; }
  update(dt, w) { const p = w.player; if (p && Math.abs(p.cy - this.cy) < 20 && ((p.faceDir === 2 && p.cx > this.cx) || (p.faceDir === 6 && p.cx < this.cx))) this.vx = Math.sign(p.cx - this.cx) * 220; super.update(dt, w); } }
class Cow extends Enemy { get spd0() { return 20; } }

/* 杂项 */
class Sign extends Entity { init(w) { common(this).setup(); this.t = 0; }
  onPlayerTouch(p, w) { if (this.p.text && w.lastText !== this.p.text) { w.hud && (w.hud.note = this.p.text); w.lastText = this.p.text; w.texts.add(this.cx, this.y - 12, this.p.text, '#FFF'); } } }
class Checkpoint extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { w.setCheckpoint(this); } }
class Goal extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { if (w.state === 'play') { if (w.checkClearCond()) w.finish(true); } } }
class GoalTape extends Goal { }
class Start extends Entity { init(w) { common(this).setup(); } }
class Axe extends Entity { init(w) { common(this).setup(); this.dy = 0; }
  onPlayerTouch(p, w) { this.dy = 20; w.finish(true); } }
class TrackEnd extends Entity { init(w) { common(this).setup(); } }
class WarpArea extends Entity { init(w) { common(this).setup(); }
  update(dt, w) { const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { const d = (w.connections || []).find((c) => c.a === this.ref.id || c.b === this.ref.id); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.cy - p.h / 2; } } } } }
class Decor extends Entity { init(w) { common(this).setup(); this.solid = this.p.solid ? 'solid' : 'none'; } }

/* Boss */
class Bowser extends Enemy {
  get spd0() { return 22; }
  init(w) { super.init(w); this.hp0 = this.p.hp || 3; this.hp = this.hp0; this.t = 1.5; this.noStamp = true; this.shellTurn = true; }
  update(dt, w) {
    super.update(dt, w);
    if (this.st !== 0) return;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 1.8;
      const f = make('flame_column', this.px, this.py, { d: this.dir });
      if (f) { f.x = this.cx + (this.dir === 6 ? -14 : 14); f.y = this.cy; w.spawn(f); }
    }
  }
}
class MechakoopaBoss extends Bowser { }
class BrickBowser extends Bowser { }
class Koopaling extends Bowser { }
class BowserJr extends Bowser { }
class BoomBoom extends Bowser { get spd0() { return 34; } }
class PomPom extends BoomBoom { }

/* ========== 注册表 ========== */
const MAP = {
  Ground, Slope, SlopeTop, SlopeHalf, SemiSolid, NoteBlock, Ice, IceSlope, SolidDeath,
  Ladder, Vine, Pole, Pipe, PipeH, PipeCannon, NoteLift,
  QBlock, Brick, HiddenBlock, MusicBlock, SwingBlock, DryBlock,
  LiftV, LiftH, LiftCircle, LiftTrack, LiftDrop, LiftOneWay, ScaleLift, Spring, DashBlock, Trampoline,
  Conveyor, MoverGround: Conveyor, CloudMover, Bridge, Seesaw, Gear, Fan, WaterStream, MoverGround2: Conveyor,
  Door, KeyDoor, PDoor, PSwitch, Burner, BurnerRot, FireBar, FlameColumn, Lava, Poison, Water, Quicksand,
  Cannon, BillLauncher, BillGen, ChainChomp, SwingVine, Rope, Track, Minecart, SnakeBlock, Crate, QCrate, SkullBox,
  DashRing, WarpBox, ClearPipe, IceCube, OnOffSwitch, OnOffBlock, Twister, Geyser, Bubble, WaterCtrl,
  LakituCloud, ThrowCloud, Snowball, SnowBlock, NoteDoor, LinkLock,
  Coin, CoinBlue, CoinRed, CoinRing, CoinRun, Powerup, PowerupBox, OneUp, YoshiEgg, Yoshi, PSnake, Shoe, Heart,
  Goomba, GoombaBig, Koopa, KoopaRed, KoopaSpiny, Shell, Bobomb, BulletBill, BanzaiBill, Lakitu, SpinyEgg,
  Blooper, CheepCheep, CheepCheepBig, PorcuPuffer, FishBone, FishBoneBig,
  Piranha, PiranhaPipe, FirePiranha, PiranhaSun, PiranhaCreeper,
  HammerBro, BoomerangBro, FireBro, SledgeBro, BuzzyBeetle, SpikeTop, SnowBuzzy,
  DryBones, DryBonesBig, BonePiranha, BoneFish, BoneGoomba,
  Thwomp, Whomp, MontyMole, Anty, Goombrat, Goombud, Swoop, Boo, BigBoo, Peepa, Isotherm, Podoboo, LavaBubble,
  Wiggler, Crowber, RockyWrench, Skewer, UproarPlant, Flaptor, HopKoopa, ParaKoopa, Mechakoopa,
  Bully, BigBully, Bumpty, CharginChuck, Cow,
  Sign, Checkpoint, Goal, GoalTape, Start, Axe, TrackEnd, WarpArea, Decor,
  Bowser, MechakoopaBoss, BrickBowser, Koopaling, BowserJr, BoomBoom, PomPom,
};
for (const k in MAP) register(k, MAP[k]);
module.exports = MAP;
};
__M["js/entity/reg"]=function(exports,module,__req){'use strict';
const REG = Object.create(null);
function register(behavior, cls) { REG[behavior] = cls; }
module.exports = { REG, register };
};
__M["entity/reg"]=function(exports,module,__req){'use strict';
const REG = Object.create(null);
function register(behavior, cls) { REG[behavior] = cls; }
module.exports = { REG, register };
};
__M["js/core/input"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 统一输入层
 * 目标：键鼠 / 触屏 / 虚拟手柄 三套设备，上层只认"动作"
 * 设计要点：
 *  - 零悬停依赖：没有任何逻辑只在 hover 下可用
 *  - 长按 = 右键/上下文菜单；双指 = 平移缩放；两指长按 = 框选
 *  - 指针事件（PointerEvent）统一 mouse/touch/pen，避免 300ms 延迟
 * ======================================================= */
'use strict';

const { clamp, V, AABB, Emitter, now, Store } = __r("js/core/util");

/* 动作映射：逻辑动作 → 物理来源 */
const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'run', 'action', 'item', 'crouch', 'pause', 'cancel'];
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyJ: 'jump', KeyZ: 'jump',
  ShiftLeft: 'run', ShiftRight: 'run', KeyK: 'run', KeyX: 'run',
  KeyC: 'action', Enter: 'action',
  KeyV: 'item',
  ControlLeft: 'crouch', ControlRight: 'crouch',
  Escape: 'pause', KeyP: 'pause',
  Backspace: 'cancel',
};

class Input extends Emitter {
  constructor(target = window) {
    super();
    this.target = target;
    this.actions = {};        // 动作 → 是否按下
    this.pressed = {};        // 动作 → 本帧刚按下
    this.released = {};       // 动作 → 本帧刚松开
    this.axis = { x: 0, y: 0 };
    this.pointers = new Map(); // pointerId → {x,y,px,py,down,t0,type,moved}
    this.mouse = { x: 0, y: 0, down: false, wx: 0, wy: 0 };
    this.drag = null;
    this.pinch = null;
    this.longPressTimer = null;
    this.device = Store.get('ylia.device', 'auto'); // auto | keyboard | touch
    this.enabled = true;
    this.stick = null;        // 虚拟摇杆状态
    this._install();
  }

  /* ============ 安装监听 ============ */
  _install() {
    const t = this.target;
    const doc = document;

    /* --- 指针（统一 mouse/touch/pen） --- */
    doc.addEventListener('pointerdown', (e) => this._onPtrDown(e), { passive: false });
    doc.addEventListener('pointermove', (e) => this._onPtrMove(e), { passive: false });
    doc.addEventListener('pointerup', (e) => this._onPtrUp(e), { passive: false });
    doc.addEventListener('pointercancel', (e) => this._onPtrUp(e), { passive: false });
    doc.addEventListener('contextmenu', (e) => { if (this._touchMode) { e.preventDefault(); return false; } });

    /* --- 键盘 --- */
    window.addEventListener('keydown', (e) => this._onKey(e, true));
    window.addEventListener('keyup', (e) => this._onKey(e, false));
    window.addEventListener('blur', () => this.reset());

    /* --- 滚轮（缩放/翻页） --- */
    doc.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      this.emit('wheel', { x: e.clientX, y: e.clientY, dx: e.deltaX, dy: e.deltaY, ctrl: e.ctrlKey, shift: e.shiftKey, e });
    }, { passive: false });

    /* --- 阻止移动端双击缩放 / 下拉刷新，但不拦正常滚动 --- */
    doc.addEventListener('gesturestart', (e) => e.preventDefault());
    let lastTouchEnd = 0;
    doc.addEventListener('touchend', (e) => {
      const t2 = now();
      if (t2 - lastTouchEnd < 320) e.preventDefault();
      lastTouchEnd = t2;
    }, { passive: false });
    /* 只允许在明确标记 ylia-scroll 的区域内原生滚动 */
    doc.addEventListener('touchmove', (e) => {
      if (e.touches.length > 1) { e.preventDefault(); return; }
      let n = e.target;
      while (n && n !== doc.body) {
        if (n.classList && (n.classList.contains('ylia-scroll') || n.classList.contains('ylia-native-scroll'))) return;
        n = n.parentNode;
      }
      if (this.enabled && this._catchMove) e.preventDefault();
    }, { passive: false });
  }

  /* ============ 指针 ============ */
  _onPtrDown(e) {
    if (!this.enabled) return;
    const isTouch = e.pointerType === 'touch';
    if (isTouch) { this._touchMode = true; this.device = 'touch'; }
    const p = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, down: true, t0: now(), type: e.pointerType, moved: 0, target: e.target };
    this.pointers.set(e.pointerId, p);
    this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    this.mouse.down = true;

    if (this.pointers.size === 1) {
      this._lpInfo = { x: e.clientX, y: e.clientY, t: now(), target: e.target, fired: false };
      this._clearLPTimer();
      this.longPressTimer = setTimeout(() => {
        if (this._lpInfo && !this._lpInfo.fired && this.pointers.size === 1) {
          this._lpInfo.fired = true;
          this.emit('longpress', { x: e.clientX, y: e.clientY, target: e.target, e });
          if (navigator.vibrate) navigator.vibrate(12);
        }
      }, 420);
      this.emit('pointerdown', this._ptrEvt(e, p));
    } else if (this.pointers.size === 2) {
      this._clearLPTimer();
      const [a, b] = Array.from(this.pointers.values());
      this.pinch = {
        cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2,
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        ang: Math.atan2(b.y - a.y, b.x - a.x),
        t0: now(), moved: 0,
      };
      this.emit('pinchstart', this.pinch);
    }
  }

  _onPtrMove(e) {
    if (!this.enabled) return;
    const p = this.pointers.get(e.pointerId);
    this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    if (!p) { this.emit('pointermove', this._ptrEvt(e, null)); return; }
    p.px = p.x; p.py = p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.moved += Math.hypot(p.x - p.px, p.y - p.py);
    if (p.moved > 8) this._clearLPTimer();
    this.emit('pointermove', this._ptrEvt(e, p));

    if (this.pinch && this.pointers.size >= 2) {
      const [a, b] = Array.from(this.pointers.values());
      const nd = Math.hypot(a.x - b.x, a.y - b.y);
      this.pinch.pdist = this.pinch.dist;
      this.pinch.dist = nd;
      this.pinch.cx = (a.x + b.x) / 2; this.pinch.cy = (a.y + b.y) / 2;
      this.pinch.moved += Math.abs(nd - this.pinch.pdist);
      this.emit('pinchmove', this.pinch);
    }
  }

  _onPtrUp(e) {
    const p = this.pointers.get(e.pointerId);
    this._clearLPTimer();
    if (p) {
      const wasTap = p.moved < 8 && (now() - p.t0) < 500;
      const wasLong = this._lpInfo && this._lpInfo.fired;
      this.emit('pointerup', this._ptrEvt(e, p));
      if (wasLong) this.emit('longpressend', { x: p.x, y: p.y, target: p.target });
      else if (wasTap) this.emit('tap', { x: p.x, y: p.y, target: p.target, e, pointerType: p.type });
      this.pointers.delete(e.pointerId);
    }
    if (this.pointers.size === 0) {
      this.mouse.down = false;
      if (this.pinch) { this.emit('pinchend', this.pinch); this.pinch = null; }
    } else if (this.pointers.size === 1) {
      this.pinch = null;
      const only = Array.from(this.pointers.values())[0];
      this._lpInfo = { x: only.x, y: only.y, t: now(), target: only.target, fired: false };
    }
  }

  _ptrEvt(e, p) {
    return {
      id: e.pointerId, x: e.clientX, y: e.clientY,
      dx: p ? p.x - p.px : 0, dy: p ? p.y - p.py : 0,
      type: e.pointerType, buttons: e.buttons, shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey,
      target: e.target, e,
      get count() { return this.pointers ? this.pointers.size : 1; },
    };
  }
  _clearLPTimer() { if (this.longPressTimer) { clearTimeout(this.longPressTimer); this.longPressTimer = null; } }

  /* ============ 键盘 ============ */
  _onKey(e, down) {
    if (!this.enabled) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.target && e.target.isContentEditable) return;
    this.device = 'keyboard';
    const act = KEYMAP[e.code];
    if (down) {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(e.code)) e.preventDefault();
      if (act) {
        if (!this.actions[act]) this.pressed[act] = true;
        this.actions[act] = true;
      }
      this.emit('keydown', { code: e.code, act, e });
    } else {
      if (act) { this.actions[act] = false; this.released[act] = true; }
      this.emit('keyup', { code: e.code, act, e });
    }
  }

  /* ============ 虚拟手柄（触屏） ============ */
  bindStick(el, knob) {
    if (!el) return;
    this.stick = { el, knob, active: false, id: null, cx: 0, cy: 0, r: 46, vx: 0, vy: 0 };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const r = el.getBoundingClientRect();
      const s = this.stick;
      s.active = true; s.id = e.pointerId; s.r = Math.min(56, r.width * 0.36);
      /* 跟手浮动：以按下点为圆心 */
      s.cx = e.clientX; s.cy = e.clientY;
      s.baseCx = r.left + r.width / 2; s.baseCy = r.top + r.height / 2;
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      this._stickMove(e);
    }, { passive: false });
    el.addEventListener('pointermove', (e) => {
      if (!this.stick || !this.stick.active || this.stick.id !== e.pointerId) return;
      e.preventDefault(); e.stopPropagation();
      this._stickMove(e);
    }, { passive: false });
    const end = (e) => {
      if (!this.stick || this.stick.id !== e.pointerId) return;
      this.stick.active = false; this.stick.id = null; this.stick.vx = 0; this.stick.vy = 0;
      if (knob) { knob.style.transform = 'translate(-50%,-50%)'; }
      this.emit('stickend');
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  _stickMove(e) {
    const s = this.stick; if (!s) return;
    let dx = e.clientX - s.cx, dy = e.clientY - s.cy;
    const d = Math.hypot(dx, dy);
    if (d > s.r) { dx = (dx / d) * s.r; dy = (dy / d) * s.r; }
    s.vx = dx / s.r; s.vy = dy / s.r;
    if (s.knob) s.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const dead = 0.22;
    this.actions.left = s.vx < -dead; this.actions.right = s.vx > dead;
    this.actions.up = s.vy < -dead; this.actions.down = s.vy > dead;
    this.emit('stick', { x: s.vx, y: s.vy });
  }
  /** 绑定屏幕按钮：data-act="jump|run|action|item| crouch" */
  bindButton(el, act) {
    if (!el || !act) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.actions[act] = true; this.pressed[act] = true;
      el.classList.add('is-down');
      if (navigator.vibrate) navigator.vibrate(8);
    }, { passive: false });
    const up = (e) => {
      e && e.stopPropagation();
      if (this.actions[act]) { this.actions[act] = false; this.released[act] = true; }
      el.classList.remove('is-down');
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', (e) => { if (e.buttons) up(e); });
  }
  bindAllButtons(root) {
    if (!root) return;
    root.querySelectorAll('[data-act]').forEach((b) => this.bindButton(b, b.getAttribute('data-act')));
  }

  /* ============ 帧同步 ============ */
  isDown(a) { return !!this.actions[a]; }
  justPressed(a) { return !!this.pressed[a]; }
  justReleased(a) { return !!this.released[a]; }
  /** 每帧末调用，清一次性状态 */
  postUpdate() {
    for (const k in this.pressed) this.pressed[k] = false;
    for (const k in this.released) this.released[k] = false;
    this.axis.x = (this.actions.right ? 1 : 0) - (this.actions.left ? 1 : 0);
    this.axis.y = (this.actions.down ? 1 : 0) - (this.actions.up ? 1 : 0);
  }
  reset() {
    for (const k in this.actions) this.actions[k] = false;
    for (const k in this.pressed) this.pressed[k] = false;
    for (const k in this.released) this.released[k] = false;
    this.pointers.clear(); this.pinch = null; this.mouse.down = false;
    this._clearLPTimer();
    if (this.stick) { this.stick.active = false; this.stick.vx = this.stick.vy = 0; }
  }
  /** 让页面滚动容器可原生滚动 */
  static markScrollable(el) { el && el.classList.add('ylia-native-scroll'); }
}

/* 适配器：编辑器期望 inp.on('pointerdown'...)，把 DOM 指针事件转给画布监听者 */
function pointerAdapter(canvas) {
  const map = {
    pointerdown: ['pointerdown'], pointermove: ['pointermove'], pointerup: ['pointerup', 'pointercancel'],
    tap: ['click'], longpress: [], pinchmove: [],
  };
  let timer = null, sx = 0, sy = 0;
  const api = {
    on(ev, fn) {
      const doms = map[ev] || [];
      doms.forEach(d => canvas.addEventListener(d, fn, { passive: false }));
      if (ev === 'longpress') {
        canvas.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; timer = setTimeout(() => fn(e), 550); }, { passive: true });
        ['pointerup', 'pointermove', 'pointercancel'].forEach(d => canvas.addEventListener(d, e => {
          if (timer) { clearTimeout(timer); timer = null; }
          if (d === 'pointermove' && Math.hypot(e.clientX - sx, e.clientY - sy) > 12 && timer) { clearTimeout(timer); timer = null; }
        }, { passive: true }));
      }
      if (ev === 'pinchmove') {
        const ts = new Map(); let last = null;
        canvas.addEventListener('pointerdown', e => ts.set(e.pointerId, e), { passive: true });
        canvas.addEventListener('pointermove', e => {
          if (!ts.has(e.pointerId)) return; ts.set(e.pointerId, e);
          const p = [...ts.values()];
          if (p.length >= 2) {
            const d = Math.hypot(p[0].clientX - p[1].clientX, p[0].clientY - p[1].clientY);
            const c = { x: (p[0].clientX + p[1].clientX) / 2, y: (p[0].clientY + p[1].clientY) / 2 };
            if (last) fn({ scale: d / last.d, cx: c.x, cy: c.y, dx: c.x - last.cx, dy: c.y - last.cy, raw: e });
            last = { d, ...c };
          }
        }, { passive: true });
        ['pointerup', 'pointercancel'].forEach(d => canvas.addEventListener(d, e => { ts.delete(e.pointerId); if (ts.size < 2) last = null; }, { passive: true }));
      }
      return api;
    },
  };
  return api;
}
module.exports = { Input, ACTIONS, pointerAdapter };
};
__M["core/input"]=function(exports,module,__req){/* =========================================================
 * 鸭力欧制造 · 统一输入层
 * 目标：键鼠 / 触屏 / 虚拟手柄 三套设备，上层只认"动作"
 * 设计要点：
 *  - 零悬停依赖：没有任何逻辑只在 hover 下可用
 *  - 长按 = 右键/上下文菜单；双指 = 平移缩放；两指长按 = 框选
 *  - 指针事件（PointerEvent）统一 mouse/touch/pen，避免 300ms 延迟
 * ======================================================= */
'use strict';

const { clamp, V, AABB, Emitter, now, Store } = __r("core/util");

/* 动作映射：逻辑动作 → 物理来源 */
const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'run', 'action', 'item', 'crouch', 'pause', 'cancel'];
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyJ: 'jump', KeyZ: 'jump',
  ShiftLeft: 'run', ShiftRight: 'run', KeyK: 'run', KeyX: 'run',
  KeyC: 'action', Enter: 'action',
  KeyV: 'item',
  ControlLeft: 'crouch', ControlRight: 'crouch',
  Escape: 'pause', KeyP: 'pause',
  Backspace: 'cancel',
};

class Input extends Emitter {
  constructor(target = window) {
    super();
    this.target = target;
    this.actions = {};        // 动作 → 是否按下
    this.pressed = {};        // 动作 → 本帧刚按下
    this.released = {};       // 动作 → 本帧刚松开
    this.axis = { x: 0, y: 0 };
    this.pointers = new Map(); // pointerId → {x,y,px,py,down,t0,type,moved}
    this.mouse = { x: 0, y: 0, down: false, wx: 0, wy: 0 };
    this.drag = null;
    this.pinch = null;
    this.longPressTimer = null;
    this.device = Store.get('ylia.device', 'auto'); // auto | keyboard | touch
    this.enabled = true;
    this.stick = null;        // 虚拟摇杆状态
    this._install();
  }

  /* ============ 安装监听 ============ */
  _install() {
    const t = this.target;
    const doc = document;

    /* --- 指针（统一 mouse/touch/pen） --- */
    doc.addEventListener('pointerdown', (e) => this._onPtrDown(e), { passive: false });
    doc.addEventListener('pointermove', (e) => this._onPtrMove(e), { passive: false });
    doc.addEventListener('pointerup', (e) => this._onPtrUp(e), { passive: false });
    doc.addEventListener('pointercancel', (e) => this._onPtrUp(e), { passive: false });
    doc.addEventListener('contextmenu', (e) => { if (this._touchMode) { e.preventDefault(); return false; } });

    /* --- 键盘 --- */
    window.addEventListener('keydown', (e) => this._onKey(e, true));
    window.addEventListener('keyup', (e) => this._onKey(e, false));
    window.addEventListener('blur', () => this.reset());

    /* --- 滚轮（缩放/翻页） --- */
    doc.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      this.emit('wheel', { x: e.clientX, y: e.clientY, dx: e.deltaX, dy: e.deltaY, ctrl: e.ctrlKey, shift: e.shiftKey, e });
    }, { passive: false });

    /* --- 阻止移动端双击缩放 / 下拉刷新，但不拦正常滚动 --- */
    doc.addEventListener('gesturestart', (e) => e.preventDefault());
    let lastTouchEnd = 0;
    doc.addEventListener('touchend', (e) => {
      const t2 = now();
      if (t2 - lastTouchEnd < 320) e.preventDefault();
      lastTouchEnd = t2;
    }, { passive: false });
    /* 只允许在明确标记 ylia-scroll 的区域内原生滚动 */
    doc.addEventListener('touchmove', (e) => {
      if (e.touches.length > 1) { e.preventDefault(); return; }
      let n = e.target;
      while (n && n !== doc.body) {
        if (n.classList && (n.classList.contains('ylia-scroll') || n.classList.contains('ylia-native-scroll'))) return;
        n = n.parentNode;
      }
      if (this.enabled && this._catchMove) e.preventDefault();
    }, { passive: false });
  }

  /* ============ 指针 ============ */
  _onPtrDown(e) {
    if (!this.enabled) return;
    const isTouch = e.pointerType === 'touch';
    if (isTouch) { this._touchMode = true; this.device = 'touch'; }
    const p = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, down: true, t0: now(), type: e.pointerType, moved: 0, target: e.target };
    this.pointers.set(e.pointerId, p);
    this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    this.mouse.down = true;

    if (this.pointers.size === 1) {
      this._lpInfo = { x: e.clientX, y: e.clientY, t: now(), target: e.target, fired: false };
      this._clearLPTimer();
      this.longPressTimer = setTimeout(() => {
        if (this._lpInfo && !this._lpInfo.fired && this.pointers.size === 1) {
          this._lpInfo.fired = true;
          this.emit('longpress', { x: e.clientX, y: e.clientY, target: e.target, e });
          if (navigator.vibrate) navigator.vibrate(12);
        }
      }, 420);
      this.emit('pointerdown', this._ptrEvt(e, p));
    } else if (this.pointers.size === 2) {
      this._clearLPTimer();
      const [a, b] = Array.from(this.pointers.values());
      this.pinch = {
        cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2,
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        ang: Math.atan2(b.y - a.y, b.x - a.x),
        t0: now(), moved: 0,
      };
      this.emit('pinchstart', this.pinch);
    }
  }

  _onPtrMove(e) {
    if (!this.enabled) return;
    const p = this.pointers.get(e.pointerId);
    this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    if (!p) { this.emit('pointermove', this._ptrEvt(e, null)); return; }
    p.px = p.x; p.py = p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.moved += Math.hypot(p.x - p.px, p.y - p.py);
    if (p.moved > 8) this._clearLPTimer();
    this.emit('pointermove', this._ptrEvt(e, p));

    if (this.pinch && this.pointers.size >= 2) {
      const [a, b] = Array.from(this.pointers.values());
      const nd = Math.hypot(a.x - b.x, a.y - b.y);
      this.pinch.pdist = this.pinch.dist;
      this.pinch.dist = nd;
      this.pinch.cx = (a.x + b.x) / 2; this.pinch.cy = (a.y + b.y) / 2;
      this.pinch.moved += Math.abs(nd - this.pinch.pdist);
      this.emit('pinchmove', this.pinch);
    }
  }

  _onPtrUp(e) {
    const p = this.pointers.get(e.pointerId);
    this._clearLPTimer();
    if (p) {
      const wasTap = p.moved < 8 && (now() - p.t0) < 500;
      const wasLong = this._lpInfo && this._lpInfo.fired;
      this.emit('pointerup', this._ptrEvt(e, p));
      if (wasLong) this.emit('longpressend', { x: p.x, y: p.y, target: p.target });
      else if (wasTap) this.emit('tap', { x: p.x, y: p.y, target: p.target, e, pointerType: p.type });
      this.pointers.delete(e.pointerId);
    }
    if (this.pointers.size === 0) {
      this.mouse.down = false;
      if (this.pinch) { this.emit('pinchend', this.pinch); this.pinch = null; }
    } else if (this.pointers.size === 1) {
      this.pinch = null;
      const only = Array.from(this.pointers.values())[0];
      this._lpInfo = { x: only.x, y: only.y, t: now(), target: only.target, fired: false };
    }
  }

  _ptrEvt(e, p) {
    return {
      id: e.pointerId, x: e.clientX, y: e.clientY,
      dx: p ? p.x - p.px : 0, dy: p ? p.y - p.py : 0,
      type: e.pointerType, buttons: e.buttons, shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey,
      target: e.target, e,
      get count() { return this.pointers ? this.pointers.size : 1; },
    };
  }
  _clearLPTimer() { if (this.longPressTimer) { clearTimeout(this.longPressTimer); this.longPressTimer = null; } }

  /* ============ 键盘 ============ */
  _onKey(e, down) {
    if (!this.enabled) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.target && e.target.isContentEditable) return;
    this.device = 'keyboard';
    const act = KEYMAP[e.code];
    if (down) {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(e.code)) e.preventDefault();
      if (act) {
        if (!this.actions[act]) this.pressed[act] = true;
        this.actions[act] = true;
      }
      this.emit('keydown', { code: e.code, act, e });
    } else {
      if (act) { this.actions[act] = false; this.released[act] = true; }
      this.emit('keyup', { code: e.code, act, e });
    }
  }

  /* ============ 虚拟手柄（触屏） ============ */
  bindStick(el, knob) {
    if (!el) return;
    this.stick = { el, knob, active: false, id: null, cx: 0, cy: 0, r: 46, vx: 0, vy: 0 };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const r = el.getBoundingClientRect();
      const s = this.stick;
      s.active = true; s.id = e.pointerId; s.r = Math.min(56, r.width * 0.36);
      /* 跟手浮动：以按下点为圆心 */
      s.cx = e.clientX; s.cy = e.clientY;
      s.baseCx = r.left + r.width / 2; s.baseCy = r.top + r.height / 2;
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      this._stickMove(e);
    }, { passive: false });
    el.addEventListener('pointermove', (e) => {
      if (!this.stick || !this.stick.active || this.stick.id !== e.pointerId) return;
      e.preventDefault(); e.stopPropagation();
      this._stickMove(e);
    }, { passive: false });
    const end = (e) => {
      if (!this.stick || this.stick.id !== e.pointerId) return;
      this.stick.active = false; this.stick.id = null; this.stick.vx = 0; this.stick.vy = 0;
      if (knob) { knob.style.transform = 'translate(-50%,-50%)'; }
      this.emit('stickend');
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  _stickMove(e) {
    const s = this.stick; if (!s) return;
    let dx = e.clientX - s.cx, dy = e.clientY - s.cy;
    const d = Math.hypot(dx, dy);
    if (d > s.r) { dx = (dx / d) * s.r; dy = (dy / d) * s.r; }
    s.vx = dx / s.r; s.vy = dy / s.r;
    if (s.knob) s.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const dead = 0.22;
    this.actions.left = s.vx < -dead; this.actions.right = s.vx > dead;
    this.actions.up = s.vy < -dead; this.actions.down = s.vy > dead;
    this.emit('stick', { x: s.vx, y: s.vy });
  }
  /** 绑定屏幕按钮：data-act="jump|run|action|item| crouch" */
  bindButton(el, act) {
    if (!el || !act) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.actions[act] = true; this.pressed[act] = true;
      el.classList.add('is-down');
      if (navigator.vibrate) navigator.vibrate(8);
    }, { passive: false });
    const up = (e) => {
      e && e.stopPropagation();
      if (this.actions[act]) { this.actions[act] = false; this.released[act] = true; }
      el.classList.remove('is-down');
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', (e) => { if (e.buttons) up(e); });
  }
  bindAllButtons(root) {
    if (!root) return;
    root.querySelectorAll('[data-act]').forEach((b) => this.bindButton(b, b.getAttribute('data-act')));
  }

  /* ============ 帧同步 ============ */
  isDown(a) { return !!this.actions[a]; }
  justPressed(a) { return !!this.pressed[a]; }
  justReleased(a) { return !!this.released[a]; }
  /** 每帧末调用，清一次性状态 */
  postUpdate() {
    for (const k in this.pressed) this.pressed[k] = false;
    for (const k in this.released) this.released[k] = false;
    this.axis.x = (this.actions.right ? 1 : 0) - (this.actions.left ? 1 : 0);
    this.axis.y = (this.actions.down ? 1 : 0) - (this.actions.up ? 1 : 0);
  }
  reset() {
    for (const k in this.actions) this.actions[k] = false;
    for (const k in this.pressed) this.pressed[k] = false;
    for (const k in this.released) this.released[k] = false;
    this.pointers.clear(); this.pinch = null; this.mouse.down = false;
    this._clearLPTimer();
    if (this.stick) { this.stick.active = false; this.stick.vx = this.stick.vy = 0; }
  }
  /** 让页面滚动容器可原生滚动 */
  static markScrollable(el) { el && el.classList.add('ylia-native-scroll'); }
}

/* 适配器：编辑器期望 inp.on('pointerdown'...)，把 DOM 指针事件转给画布监听者 */
function pointerAdapter(canvas) {
  const map = {
    pointerdown: ['pointerdown'], pointermove: ['pointermove'], pointerup: ['pointerup', 'pointercancel'],
    tap: ['click'], longpress: [], pinchmove: [],
  };
  let timer = null, sx = 0, sy = 0;
  const api = {
    on(ev, fn) {
      const doms = map[ev] || [];
      doms.forEach(d => canvas.addEventListener(d, fn, { passive: false }));
      if (ev === 'longpress') {
        canvas.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; timer = setTimeout(() => fn(e), 550); }, { passive: true });
        ['pointerup', 'pointermove', 'pointercancel'].forEach(d => canvas.addEventListener(d, e => {
          if (timer) { clearTimeout(timer); timer = null; }
          if (d === 'pointermove' && Math.hypot(e.clientX - sx, e.clientY - sy) > 12 && timer) { clearTimeout(timer); timer = null; }
        }, { passive: true }));
      }
      if (ev === 'pinchmove') {
        const ts = new Map(); let last = null;
        canvas.addEventListener('pointerdown', e => ts.set(e.pointerId, e), { passive: true });
        canvas.addEventListener('pointermove', e => {
          if (!ts.has(e.pointerId)) return; ts.set(e.pointerId, e);
          const p = [...ts.values()];
          if (p.length >= 2) {
            const d = Math.hypot(p[0].clientX - p[1].clientX, p[0].clientY - p[1].clientY);
            const c = { x: (p[0].clientX + p[1].clientX) / 2, y: (p[0].clientY + p[1].clientY) / 2 };
            if (last) fn({ scale: d / last.d, cx: c.x, cy: c.y, dx: c.x - last.cx, dy: c.y - last.cy, raw: e });
            last = { d, ...c };
          }
        }, { passive: true });
        ['pointerup', 'pointercancel'].forEach(d => canvas.addEventListener(d, e => { ts.delete(e.pointerId); if (ts.size < 2) last = null; }, { passive: true }));
      }
      return api;
    },
  };
  return api;
}
module.exports = { Input, ACTIONS, pointerAdapter };
};
__M["js/course/fixes"]=function(exports,module,__req){/* 鸭力欧制造 · 可通关性修补
 * 原则：教学/普通关不留“必须会高阶身法”的宽坑；难关保留难度，但机关前加检查点与落脚台。
 * 注意：坐标单位为“格”，与 builtin.js 一致。 */
'use strict';
let N = 100000;
const o = (t, x, y, p, ex) => Object.assign({ t, x, y, w: 1, h: 1, f: 0, d: 2, id: 'fx' + (N++), p: p || {} }, ex || {});
function ground(x, y, w, h) { return o('ground', x, y, {}, { w: w || 3, h: h || 1 }); }

const PATCH = {
  /* 教学①：30~70 格重排为连续地面 + 4 格小坑 + 往返平台（原版有 6 格宽坑） */
  tut1(list) {
    list = list.filter(e => {
      const ex = e.x || 0;
      if (ex >= 30 && ex <= 70) return ['start', 'goal', 'castle', 'checkpoint', 'pole'].includes(e.t);
      return true;
    });
    list.push(ground(30, 10, 26, 6), o('coin', 36, 6), o('coin', 38, 5), o('coin', 40, 6),
      o('block_q', 40, 7, { content: 'mushroom' }), o('goomba', 46, 9), o('goomba', 52, 9),
      o('sign', 33, 9, { text: '助跑起跳跳更远；空中再按跳可旋转跳，跳得更远' }),
      ground(58, 10, 3, 6), ground(64, 10, 3, 6), o('lift_h', 67, 9, { len: 3, spd: 1 }),
      ground(71, 10, 15, 6), o('block_brick', 76, 7), o('block_brick', 77, 7), o('block_q', 76.5, 4, { content: 'coin' }));
    return list;
  },
  tut2(list) { list.push(o('propeller', 44, 7), ground(48, 10, 8, 1), o('coin', 50, 7), o('coin', 52, 7)); return list; },
  tut3(list) { list.push(ground(30, 10, 4, 1), ground(44, 10, 3, 1), ground(66, 10, 3, 1)); return list; },
  tut4(list) { list.push(ground(88, 10, 8, 1), ground(96, 9, 3, 1), o('mushroom', 96, 7)); return list; },
  styleSmb1(list) { list.push(ground(20, 10, 4, 1)); return list; },
  styleSmb3(list) { list.push(ground(24, 10, 4, 1)); return list; },
  styleSmw(list) { list.push(ground(22, 10, 4, 1)); return list; },
  styleNsmbu(list) { list.push(ground(22, 10, 4, 1)); return list; },
  demoVertical(list) {
    for (let i = 0; i < 10; i++) list.push(ground(2 + (i % 3) * 3, 48 - i * 4, 3, 1));
    list.push(o('vine', 4, 40, { grow: 5 }), o('vine', 7, 32, { grow: 5 }), o('vine', 4, 24, { grow: 5 }), o('vine', 7, 16, { grow: 5 }));
    return list;
  },
  demoWater(list) { list.push(ground(18, 8, 10, 1), ground(38, 7, 8, 1), ground(56, 7, 8, 1)); return list; },
  demoClearCond(list) { list.push(o('coin', 20, 7), o('coin', 22, 7), o('coin', 24, 7), o('coin', 26, 7), o('coin', 60, 7), o('coin', 62, 7), o('coin', 64, 7)); return list; },
  demoSnake(list) { for (let i = 0; i < 12; i++) list.push(ground(6 + i * 3, 9, 2, 1)); return list; },
  /* 难关：不削难度，只加检查点/落脚台 */
  hardSpeed10(list) { list.push(o('checkpoint', 6, 9), ground(30, 10, 3, 1)); return list; },
  hardLastMinute(list) { list.push(ground(12, 9, 3, 1), ground(26, 9, 3, 1)); return list; },
  hardPixelStep(list) { list.push(o('checkpoint', 8, 9)); return list; },
  hardWallJump(list) { list.push(o('checkpoint', 10, 9), o('mushroom', 12, 7)); return list; },
  hardPropNeedle(list) { list.push(o('checkpoint', 6, 9), o('propeller', 8, 7)); return list; },
  hardWaveRider(list) { list.push(o('checkpoint', 6, 9)); return list; },
  hardHell(list) { list.push(o('checkpoint', 6, 9), o('mushroom', 8, 7)); return list; },
};
function applyFixes(key, list, course) {
  try { if (PATCH[key]) list = PATCH[key](list.slice()); } catch (e) { }
  return list;
}
module.exports = { applyFixes, PATCH };

};
__M["course/fixes"]=function(exports,module,__req){/* 鸭力欧制造 · 可通关性修补
 * 原则：教学/普通关不留“必须会高阶身法”的宽坑；难关保留难度，但机关前加检查点与落脚台。
 * 注意：坐标单位为“格”，与 builtin.js 一致。 */
'use strict';
let N = 100000;
const o = (t, x, y, p, ex) => Object.assign({ t, x, y, w: 1, h: 1, f: 0, d: 2, id: 'fx' + (N++), p: p || {} }, ex || {});
function ground(x, y, w, h) { return o('ground', x, y, {}, { w: w || 3, h: h || 1 }); }

const PATCH = {
  /* 教学①：30~70 格重排为连续地面 + 4 格小坑 + 往返平台（原版有 6 格宽坑） */
  tut1(list) {
    list = list.filter(e => {
      const ex = e.x || 0;
      if (ex >= 30 && ex <= 70) return ['start', 'goal', 'castle', 'checkpoint', 'pole'].includes(e.t);
      return true;
    });
    list.push(ground(30, 10, 26, 6), o('coin', 36, 6), o('coin', 38, 5), o('coin', 40, 6),
      o('block_q', 40, 7, { content: 'mushroom' }), o('goomba', 46, 9), o('goomba', 52, 9),
      o('sign', 33, 9, { text: '助跑起跳跳更远；空中再按跳可旋转跳，跳得更远' }),
      ground(58, 10, 3, 6), ground(64, 10, 3, 6), o('lift_h', 67, 9, { len: 3, spd: 1 }),
      ground(71, 10, 15, 6), o('block_brick', 76, 7), o('block_brick', 77, 7), o('block_q', 76.5, 4, { content: 'coin' }));
    return list;
  },
  tut2(list) { list.push(o('propeller', 44, 7), ground(48, 10, 8, 1), o('coin', 50, 7), o('coin', 52, 7)); return list; },
  tut3(list) { list.push(ground(30, 10, 4, 1), ground(44, 10, 3, 1), ground(66, 10, 3, 1)); return list; },
  tut4(list) { list.push(ground(88, 10, 8, 1), ground(96, 9, 3, 1), o('mushroom', 96, 7)); return list; },
  styleSmb1(list) { list.push(ground(20, 10, 4, 1)); return list; },
  styleSmb3(list) { list.push(ground(24, 10, 4, 1)); return list; },
  styleSmw(list) { list.push(ground(22, 10, 4, 1)); return list; },
  styleNsmbu(list) { list.push(ground(22, 10, 4, 1)); return list; },
  demoVertical(list) {
    for (let i = 0; i < 10; i++) list.push(ground(2 + (i % 3) * 3, 48 - i * 4, 3, 1));
    list.push(o('vine', 4, 40, { grow: 5 }), o('vine', 7, 32, { grow: 5 }), o('vine', 4, 24, { grow: 5 }), o('vine', 7, 16, { grow: 5 }));
    return list;
  },
  demoWater(list) { list.push(ground(18, 8, 10, 1), ground(38, 7, 8, 1), ground(56, 7, 8, 1)); return list; },
  demoClearCond(list) { list.push(o('coin', 20, 7), o('coin', 22, 7), o('coin', 24, 7), o('coin', 26, 7), o('coin', 60, 7), o('coin', 62, 7), o('coin', 64, 7)); return list; },
  demoSnake(list) { for (let i = 0; i < 12; i++) list.push(ground(6 + i * 3, 9, 2, 1)); return list; },
  /* 难关：不削难度，只加检查点/落脚台 */
  hardSpeed10(list) { list.push(o('checkpoint', 6, 9), ground(30, 10, 3, 1)); return list; },
  hardLastMinute(list) { list.push(ground(12, 9, 3, 1), ground(26, 9, 3, 1)); return list; },
  hardPixelStep(list) { list.push(o('checkpoint', 8, 9)); return list; },
  hardWallJump(list) { list.push(o('checkpoint', 10, 9), o('mushroom', 12, 7)); return list; },
  hardPropNeedle(list) { list.push(o('checkpoint', 6, 9), o('propeller', 8, 7)); return list; },
  hardWaveRider(list) { list.push(o('checkpoint', 6, 9)); return list; },
  hardHell(list) { list.push(o('checkpoint', 6, 9), o('mushroom', 8, 7)); return list; },
};
function applyFixes(key, list, course) {
  try { if (PATCH[key]) list = PATCH[key](list.slice()); } catch (e) { }
  return list;
}
module.exports = { applyFixes, PATCH };

};
__M["js/engine/factory"]=function(exports,module,__req){/* 兼容桩：早期代码里 __r("js/engine/factory")，实际工厂在 js/entity/factory.js。
 * 这里做转发，避免打包出现缺失模块。 */
'use strict';
const F = __r("js/entity/factory");
module.exports = { make: F.make, buildAll: F.buildAll, REG: (__r("js/entity/reg").REG || {}) };

};
__M["engine/factory"]=function(exports,module,__req){/* 兼容桩：早期代码里 __r("engine/factory")，实际工厂在 js/entity/factory.js。
 * 这里做转发，避免打包出现缺失模块。 */
'use strict';
const F = __r("entity/factory");
module.exports = { make: F.make, buildAll: F.buildAll, REG: (__r("entity/reg").REG || {}) };

};
__M["js/parts/registry"]=function(exports,module,__req){/* 兼容桩：早期代码 __r("js/parts/registry") 期望拿到 ENT 表。
 * 真实零件表在 js/parts/defs.js 的 PARTS，这里做字段映射。 */
'use strict';
let _defs = null;
function lazy() { if (!_defs) { try { _defs = __r("js/parts/defs"); } catch (e) { _defs = {}; } } return _defs; }
const ENT = new Proxy({}, { get: (t, k) => { const d = lazy(); return (d.PARTS && d.PARTS[k]) || (d.ENT && d.ENT[k]) || undefined; },
                          ownKeys: () => Object.keys((lazy().PARTS) || {}), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
module.exports = { ENT, PARTS: (lazy().PARTS || {}) };

};
__M["parts/registry"]=function(exports,module,__req){/* 兼容桩：早期代码 __r("parts/registry") 期望拿到 ENT 表。
 * 真实零件表在 js/parts/defs.js 的 PARTS，这里做字段映射。 */
'use strict';
let _defs = null;
function lazy() { if (!_defs) { try { _defs = __r("parts/defs"); } catch (e) { _defs = {}; } } return _defs; }
const ENT = new Proxy({}, { get: (t, k) => { const d = lazy(); return (d.PARTS && d.PARTS[k]) || (d.ENT && d.ENT[k]) || undefined; },
                          ownKeys: () => Object.keys((lazy().PARTS) || {}), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
module.exports = { ENT, PARTS: (lazy().PARTS || {}) };

};
__M["js/entity/player"]=function(exports,module,__req){/* =========================================================
 * 玩家：鸭子打工人
 * 物理：子步推进 + 分轴扫掠（slope / semi / ice 精确处理）
 * ======================================================= */
'use strict';
const { clamp, moveToward, AABB } = __r("js/core/util");
const { STYLES, FORMS, G } = __r("js/styles/physics");

const FW = { small: 0.72, big: 0.95, fire: 0.95, leaf: 0.95, prop: 0.95, acorn: 0.95, cat: 0.95, hammer: 0.95, mini: 0.5, shoe: 1.05 };
const FH = { small: 0.72, big: 0.95, fire: 0.95, leaf: 0.95, prop: 0.95, acorn: 0.95, cat: 0.95, hammer: 0.95, mini: 0.5, shoe: 0.95 };

class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.form = 'big'; this.faceDir = 2;
    this.ground = false; this.groundE = null; this.ceil = false; this.wallL = false; this.wallR = false;
    this.slopeOn = false; this.ice = false;
    this.jumpHold = 0; this.jumpBuf = 0; this.coyote = 0;
    this.invuln = 0; this.star = 0; this.crouch = false;
    this.spin = 0; this.pound = false; this.slide = 0; this.wallSlide = 0; this.wallJumpLock = false;
    this.tailT = 0; this.capeUp = false; this.flyGauge = 0; this.climb = null;
    this.dead = false; this.lives = 3; this.animT = 0; this.squash = 0;
    this.spawnX = x; this.spawnY = y;
    this.w = G * 0.95; this.h = G * 0.95;
    this.speedMul = 1; this.jumpMul = 1; this.deathReason = '';
    this.inWater = false; this._wasJump = false;
  }
  get P() { return STYLES[this.world ? this.world.style : 'nsmbu'] || STYLES.nsmbu; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get dirSign() { return this.faceDir === 6 ? -1 : 1; }
  aabb() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  init(w) { this.world = w; }
  die(r) { this.dead = true; this.lives--; this.deathReason = r || ''; }
  hurt() {
    if (this.invuln > 0 || this.star > 0 || this.dead) return;
    if (this.form !== 'small') {
      this.form = 'small'; this.invuln = 2; this.squash = 0.2; this.setSize();
      this.world && this.world.particles.burst(this.cx, this.cy, 'feather', 8, { speed: 110 });
    } else this.world.die('hurt');
  }
  power(kind) {
    const w = this.world;
    if (kind === 'oneup') { this.lives++; w.texts.add(this.cx, this.y - 20, '1UP', '#6F6'); return; }
    if (kind === 'mini') { this.form = 'mini'; this.invuln = 1.5; this.setSize(); return; }
    if (kind === 'star') { this.star = 9; this.invuln = 9; w.texts.add(this.cx, this.y - 20, '无敌!', '#FFD23F'); return; }
    if (kind === 'reset') { this.form = 'small'; this.setSize(); return; }
    if (kind === 'mushroom') {
      if (this.form === 'small') { this.form = 'big'; this.invuln = 1.2; this.setSize(); w.texts.add(this.cx, this.y - 20, '变大!', '#FFD23F'); }
      else { w.addCoin(8); w.texts.add(this.cx, this.y - 20, '+8币', '#FFD23F'); }
      return;
    }
    this.form = ({ fire: 'fire', leaf: 'leaf', feather: 'leaf', prop: 'prop', acorn: 'acorn', cat: 'cat', hammer: 'hammer', shoe: 'shoe' })[kind] || 'big';
    this.invuln = 1.2; this.squash = 0.25; this.setSize();
    w.texts.add(this.cx, this.y - 20, '强化!', '#FFD23F');
  }
  setSize() {
    const nh = G * (FH[this.form] || 0.95), nw = G * (FW[this.form] || 0.95);
    if (!this.crouch) { this.y -= (nh - this.h); this.h = nh; }
    this.w = nw;
  }
  respawn() {
    const f = this.form;
    this.dead = false; this.x = this.spawnX; this.y = this.spawnY; this.vx = this.vy = 0;
    this.form = f === 'small' ? 'big' : f; this.setSize();
    this.invuln = 2; this.pound = false; this.spin = 0; this.slide = 0; this.crouch = false;
    this.climb = null; this.wallJumpLock = false;
  }
  updateClear(dt) { this.x += this.dirSign * 32 * dt; this.animT += dt; }

  update(dt, w, input) {
    if (this.dead) return;
    this.animT += dt;
    for (const k of ['invuln', 'jumpBuf', 'coyote', 'squash', 'spin', 'slide', 'wallSlide', 'tailT', 'jumpHold']) {
      if (this[k] > 0) this[k] -= dt;
    }
    if (this.star > 0) { this.star -= dt; if (this.star <= 0) this.invuln = Math.max(this.invuln, 1); }
    const P = this.P, F = FORMS[this.form] || FORMS.big;
    const ax = input ? input.axis : { x: 0, y: 0 };
    const A = input ? input.actions : {};
    const jp = input ? input.pressed.jump : false;
    const jr = input ? input.released.jump : false;
    const jump = !!A.jump, down = !!A.down;
    let mv = 0; if (ax.x < -0.25) mv = -1; else if (ax.x > 0.25) mv = 1;
    const runKey = !!A.run || !!A.item;

    /* --- 屁股压地 --- */
    if (this.pound) {
      this.vy = Math.min(this.vy + P.grav * 3 * dt, P.maxFall * 1.6); this.vx = 0;
      this.moveY(this.vy * dt, w); this.moveX(0, w);
      if (this.ground || this.ceil) {
        this.pound = false; this.squash = 0.25;
        w.particles.burst(this.cx, this.ground ? this.y + this.h : this.y, 'smoke', 8, {});
        w.shake && w.shake(4);
      }
      return;
    }
    /* --- 攀爬藤/梯 --- */
    if (this.climb) {
      const c = this.climb;
      if (c.dead || !c.active) this.climb = null;
      else {
        this.vx = 0; this.vy = ax.y < -0.3 ? -75 : ax.y > 0.3 ? 80 : 0;
        this.x += (c.cx - this.cx) * Math.min(1, dt * 8);
        this.moveY(this.vy * dt, w);
        if (jp || Math.abs(ax.x) > 0.3) { this.climb = null; this.vy = -P.jumpVel * 0.6 * (F.jumpMul || 1); }
        return;
      }
    }
    /* --- 旋转跳 --- */
    if (this.spin > 0) {
      this.vx = this.dirSign * P.runSpeed * 1.15;
      this.vy = -P.spinJump.up * 0.72;
      this.moveX(this.vx * dt, w); this.moveY(this.vy * dt, w);
      if (this.ground && this.spin < P.spinJump.time - 0.08) this.spin = 0;
      return;
    }
    const maxS = P.maxSpeed * (F.runMul || 1) * this.speedMul * (this.crouch ? 0.3 : 1) * (this.ice ? 0.92 : 1);
    const accel = (this.ground ? (this.ice ? P.accel * 0.35 : P.accel) : P.airAccel);
    if (mv !== 0) {
      this.faceDir = mv < 0 ? 6 : 2;
      this.vx = moveToward(this.vx, mv * maxS, accel * (runKey ? 1.15 : 1) * dt);
    } else this.vx = moveToward(this.vx, 0, (this.ground ? (this.ice ? P.fric * 0.3 : P.fric) : P.airAccel * 0.5) * dt);

    this.crouch = down && this.ground && Math.abs(this.vx) < 30;
    if (this.crouch) { if (this.h > G * (FH[this.form] || 0.95) - 0.1) { } this.h = G * (FH[this.form] || 0.95) * 0.62; }
    else this.h = G * (FH[this.form] || 0.95);

    /* 滑铲 */
    if (P.slide) {
      if (down && this.ground && Math.abs(this.vx) > P.runSpeed * 1.15 && !this.slide) { this.slide = P.slide.time; w.particles.burst(this.cx, this.y + this.h, 'smoke', 4, {}); }
      if (this.slide > 0) {
        this.vx = this.dirSign * P.slide.speed;
        if (!down || !this.ground || (this.dirSign < 0 ? this.wallL : this.wallR)) this.slide = 0;
      }
    }
    /* 跳跃 */
    if (jp) this.jumpBuf = P.jumpBuffer;
    const jm = (F.jumpMul || 1) * this.jumpMul;
    if (this.jumpBuf > 0 && (this.ground || this.coyote > 0) && !this.slide) {
      this.vy = -P.jumpVel * jm * (Math.abs(this.vx) > P.runSpeed * 1.1 ? 1.05 : 1);
      this.jumpBuf = 0; this.coyote = 0; this.ground = false; this.groundE = null; this.jumpHold = P.jumpHold;
      this.squash = 0.2; this.wallJumpLock = false;
    } else if (P.wallJump && !this.ground && jp && !this.wallJumpLock && (this.wallL || this.wallR) && this.vy > -20) {
      const d = this.wallL ? 1 : -1;
      this.vy = -P.jumpVel * jm * (P.wallJump.vMul || 0.92);
      this.vx = d * (P.wallJump.xSpeed || 150);
      this.faceDir = d > 0 ? 2 : 6;
      this.jumpHold = P.jumpHold * 0.6; this.wallJumpLock = true; this.wallSlide = 0;
      w.particles.burst(this.cx, this.cy, 'smoke', 5, {});
    }
    if (!jump && this.vy < 0) { this.vy *= P.jumpCut; this.jumpHold = 0; }
    if (jump && this.jumpHold > 0) { this.vy -= P.grav * 0.45 * dt; }
    /* 重力 */
    let g = this.vy < 0 ? P.grav : P.fallGrav;
    if (P.tailAttack && F.canTail && !this.ground && jp && this.tailT <= 0) {
      this.vy = -P.jumpVel * 0.4; this.tailT = 0.42; this.jumpHold = 0;
      w.particles.burst(this.cx, this.cy + 8, 'feather', 3, {});
    }
    if (this.tailT > 0) g *= 0.55;
    if (P.capeFloat && F.canCape && !this.ground) {
      if (jump && this.vy > 10) { g *= 0.22; this.capeUp = true; }
      else if (jp && Math.abs(this.vx) > P.runSpeed * 1.1 && this.flyGauge > 0) { this.vy = -P.jumpVel * 0.55; this.flyGauge -= dt; g = 0; }
      else this.capeUp = false;
    }
    if (P.spinJump && (F.canSpin || runKey) && jp && !this.ground) this.spin = P.spinJump.time;
    this.vy = Math.min(this.vy + g * dt, P.maxFall);
    if (down && jp && P.groundPound && !this.ground) { this.pound = true; this.vx = 0; return; }

    this.moveX(this.vx * dt, w);
    this.moveY(this.vy * dt, w);
    /* 钻墙角下压 */
    if (P.wallKickCorner && !this.ground && (this.wallL || this.wallR) && down) this.vy = Math.max(this.vy, 90);

    if (this.ground) { this.coyote = P.coyote; this.wallJumpLock = false; this.flyGauge = Math.min((this.flyGauge || 0) + dt * 6, P.flightGauge || 0); }
    const wt = w.waterAt(this.cx, this.cy);
    this.inWater = !!wt && wt.kind === 'water';
    if (this.inWater && !this.pound) {
      this.vy = moveToward(this.vy, jump ? -60 : 65, P.swimAccel * dt);
      this.vx = moveToward(this.vx, mv * P.swimMax, P.swimAccel * 0.6 * dt);
    }
    if (this.y > (w.height + 4) * G) w.die('fall');
  }

  moveX(dx, w) {
    this.x += dx;
    this.wallL = this.wallR = false; this.ice = false;
    const r = this.aabb();
    for (const e of w.solids) {
      if (!this.overlapY(r, e)) continue;
      const s = e.solid;
      if (s === 'semi' || s === 'note' || s === 'none') continue;
      if (s === 'slope' || s === 'slopehalf' || s === 'slopetop') continue;
      const rx = e.aabb();
      if (!AABB.hit(r, rx)) continue;
      if (e.part && e.part.id === 'ice') this.ice = true;
      if (dx > 0) { this.x = rx.x - this.w; this.vx = Math.min(0, this.vx * 0.3); this.wallR = true; }
      else if (dx < 0) { this.x = rx.x + rx.w; this.vx = Math.max(0, this.vx * 0.3); this.wallL = true; }
      r.x = this.x;
    }
    this.x = Math.max(-2 * G, Math.min(this.x, (w.width - 0.5) * G));
  }
  moveY(dy, w) {
    this.y += dy;
    const wasAir = !this.ground;
    this.ground = this.ceil = this.slopeOn = false; this.groundE = null;
    let r = this.aabb();
    /* 斜坡贴合 */
    let best = null;
    for (const e of w.solids) {
      if (e.solid === 'slope' || e.solid === 'slopehalf' || e.solid === 'solid' && e.part && e.part.behavior === 'SlopeTop') {
        const hy = this.slopeTop(e, r);
        if (hy !== null && dy >= 0 && this._prevY !== undefined && this._prevY + this.h <= hy + 2 && r.y + r.h >= hy) {
          if (best === null || hy < best) best = hy;
        }
      }
    }
    if (best !== null && dy >= 0) { this.y = best - this.h; this.vy = 0; this.ground = true; this.slopeOn = true; }
    this._prevY = this.y;
    r = this.aabb();
    for (const e of w.solids) {
      const s = e.solid;
      if (s === 'slope' || s === 'slopehalf' || s === 'slopetop') continue;
      const rx = e.aabb();
      if (!this.overlapX(r, rx)) continue;
      if (s === 'semi' || s === 'note') {
        if (dy >= 0 && r.y + r.h >= rx.y - 2 && r.y + r.h <= rx.y + 14 && !this.crouch) {
          this.y = rx.y - this.h; this.vy = 0; this.ground = true; this.groundE = e; r.y = this.y;
        }
        continue;
      }
      if (!AABB.hit(r, rx)) continue;
      if (dy > 0) { this.y = rx.y - this.h; this.vy = 0; this.ground = true; this.groundE = e; }
      else if (dy < 0) { this.y = rx.y + rx.h; if (this.vy < 0) this.vy = 0; this.ceil = true; }
      r.y = this.y;
    }
    if (this.ground && wasAir && this._fallV > 120) this.squash = 0.18;
    this._fallV = dy > 0 ? this.vy : 0;
  }
  slopeTop(e, r) {
    const rx = e.aabb();
    const cx = this.cx;
    if (cx < rx.x - 2 || cx > rx.x + rx.w + 2) return null;
    const d = e.dir, w = rx.w, h = rx.h;
    const k = (e.solid === 'slopehalf')
      ? (d === 2 ? (cx - rx.x < w / 2 ? h / 2 : h - (cx - rx.x) / w * h) : (cx - rx.x < w / 2 ? (w / 2 - (cx - rx.x)) / (w / 2) * h / 2 + h / 2 : 0))
      : (d === 2 ? (cx - rx.x) / w * h : d === 6 ? (1 - (cx - rx.x) / w) * h : d === 8 ? (cx - rx.x) / w * h : null);
    if (k === null) return rx.y;
    return rx.y + rx.h - Math.max(0, Math.min(h, k));
  }
  overlapY(r, e) { const rx = e.aabb(); return r.y + r.h > rx.y + 2 && r.y < rx.y + rx.h - 2; }
  overlapX(r, rx) { return r.x + r.w > rx.x + 2 && r.x < rx.x + rx.w - 2; }
}
module.exports = { Player, FW, FH };
};
__M["entity/player"]=function(exports,module,__req){/* =========================================================
 * 玩家：鸭子打工人
 * 物理：子步推进 + 分轴扫掠（slope / semi / ice 精确处理）
 * ======================================================= */
'use strict';
const { clamp, moveToward, AABB } = __r("core/util");
const { STYLES, FORMS, G } = __r("styles/physics");

const FW = { small: 0.72, big: 0.95, fire: 0.95, leaf: 0.95, prop: 0.95, acorn: 0.95, cat: 0.95, hammer: 0.95, mini: 0.5, shoe: 1.05 };
const FH = { small: 0.72, big: 0.95, fire: 0.95, leaf: 0.95, prop: 0.95, acorn: 0.95, cat: 0.95, hammer: 0.95, mini: 0.5, shoe: 0.95 };

class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.form = 'big'; this.faceDir = 2;
    this.ground = false; this.groundE = null; this.ceil = false; this.wallL = false; this.wallR = false;
    this.slopeOn = false; this.ice = false;
    this.jumpHold = 0; this.jumpBuf = 0; this.coyote = 0;
    this.invuln = 0; this.star = 0; this.crouch = false;
    this.spin = 0; this.pound = false; this.slide = 0; this.wallSlide = 0; this.wallJumpLock = false;
    this.tailT = 0; this.capeUp = false; this.flyGauge = 0; this.climb = null;
    this.dead = false; this.lives = 3; this.animT = 0; this.squash = 0;
    this.spawnX = x; this.spawnY = y;
    this.w = G * 0.95; this.h = G * 0.95;
    this.speedMul = 1; this.jumpMul = 1; this.deathReason = '';
    this.inWater = false; this._wasJump = false;
  }
  get P() { return STYLES[this.world ? this.world.style : 'nsmbu'] || STYLES.nsmbu; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get dirSign() { return this.faceDir === 6 ? -1 : 1; }
  aabb() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  init(w) { this.world = w; }
  die(r) { this.dead = true; this.lives--; this.deathReason = r || ''; }
  hurt() {
    if (this.invuln > 0 || this.star > 0 || this.dead) return;
    if (this.form !== 'small') {
      this.form = 'small'; this.invuln = 2; this.squash = 0.2; this.setSize();
      this.world && this.world.particles.burst(this.cx, this.cy, 'feather', 8, { speed: 110 });
    } else this.world.die('hurt');
  }
  power(kind) {
    const w = this.world;
    if (kind === 'oneup') { this.lives++; w.texts.add(this.cx, this.y - 20, '1UP', '#6F6'); return; }
    if (kind === 'mini') { this.form = 'mini'; this.invuln = 1.5; this.setSize(); return; }
    if (kind === 'star') { this.star = 9; this.invuln = 9; w.texts.add(this.cx, this.y - 20, '无敌!', '#FFD23F'); return; }
    if (kind === 'reset') { this.form = 'small'; this.setSize(); return; }
    if (kind === 'mushroom') {
      if (this.form === 'small') { this.form = 'big'; this.invuln = 1.2; this.setSize(); w.texts.add(this.cx, this.y - 20, '变大!', '#FFD23F'); }
      else { w.addCoin(8); w.texts.add(this.cx, this.y - 20, '+8币', '#FFD23F'); }
      return;
    }
    this.form = ({ fire: 'fire', leaf: 'leaf', feather: 'leaf', prop: 'prop', acorn: 'acorn', cat: 'cat', hammer: 'hammer', shoe: 'shoe' })[kind] || 'big';
    this.invuln = 1.2; this.squash = 0.25; this.setSize();
    w.texts.add(this.cx, this.y - 20, '强化!', '#FFD23F');
  }
  setSize() {
    const nh = G * (FH[this.form] || 0.95), nw = G * (FW[this.form] || 0.95);
    if (!this.crouch) { this.y -= (nh - this.h); this.h = nh; }
    this.w = nw;
  }
  respawn() {
    const f = this.form;
    this.dead = false; this.x = this.spawnX; this.y = this.spawnY; this.vx = this.vy = 0;
    this.form = f === 'small' ? 'big' : f; this.setSize();
    this.invuln = 2; this.pound = false; this.spin = 0; this.slide = 0; this.crouch = false;
    this.climb = null; this.wallJumpLock = false;
  }
  updateClear(dt) { this.x += this.dirSign * 32 * dt; this.animT += dt; }

  update(dt, w, input) {
    if (this.dead) return;
    this.animT += dt;
    for (const k of ['invuln', 'jumpBuf', 'coyote', 'squash', 'spin', 'slide', 'wallSlide', 'tailT', 'jumpHold']) {
      if (this[k] > 0) this[k] -= dt;
    }
    if (this.star > 0) { this.star -= dt; if (this.star <= 0) this.invuln = Math.max(this.invuln, 1); }
    const P = this.P, F = FORMS[this.form] || FORMS.big;
    const ax = input ? input.axis : { x: 0, y: 0 };
    const A = input ? input.actions : {};
    const jp = input ? input.pressed.jump : false;
    const jr = input ? input.released.jump : false;
    const jump = !!A.jump, down = !!A.down;
    let mv = 0; if (ax.x < -0.25) mv = -1; else if (ax.x > 0.25) mv = 1;
    const runKey = !!A.run || !!A.item;

    /* --- 屁股压地 --- */
    if (this.pound) {
      this.vy = Math.min(this.vy + P.grav * 3 * dt, P.maxFall * 1.6); this.vx = 0;
      this.moveY(this.vy * dt, w); this.moveX(0, w);
      if (this.ground || this.ceil) {
        this.pound = false; this.squash = 0.25;
        w.particles.burst(this.cx, this.ground ? this.y + this.h : this.y, 'smoke', 8, {});
        w.shake && w.shake(4);
      }
      return;
    }
    /* --- 攀爬藤/梯 --- */
    if (this.climb) {
      const c = this.climb;
      if (c.dead || !c.active) this.climb = null;
      else {
        this.vx = 0; this.vy = ax.y < -0.3 ? -75 : ax.y > 0.3 ? 80 : 0;
        this.x += (c.cx - this.cx) * Math.min(1, dt * 8);
        this.moveY(this.vy * dt, w);
        if (jp || Math.abs(ax.x) > 0.3) { this.climb = null; this.vy = -P.jumpVel * 0.6 * (F.jumpMul || 1); }
        return;
      }
    }
    /* --- 旋转跳 --- */
    if (this.spin > 0) {
      this.vx = this.dirSign * P.runSpeed * 1.15;
      this.vy = -P.spinJump.up * 0.72;
      this.moveX(this.vx * dt, w); this.moveY(this.vy * dt, w);
      if (this.ground && this.spin < P.spinJump.time - 0.08) this.spin = 0;
      return;
    }
    const maxS = P.maxSpeed * (F.runMul || 1) * this.speedMul * (this.crouch ? 0.3 : 1) * (this.ice ? 0.92 : 1);
    const accel = (this.ground ? (this.ice ? P.accel * 0.35 : P.accel) : P.airAccel);
    if (mv !== 0) {
      this.faceDir = mv < 0 ? 6 : 2;
      this.vx = moveToward(this.vx, mv * maxS, accel * (runKey ? 1.15 : 1) * dt);
    } else this.vx = moveToward(this.vx, 0, (this.ground ? (this.ice ? P.fric * 0.3 : P.fric) : P.airAccel * 0.5) * dt);

    this.crouch = down && this.ground && Math.abs(this.vx) < 30;
    if (this.crouch) { if (this.h > G * (FH[this.form] || 0.95) - 0.1) { } this.h = G * (FH[this.form] || 0.95) * 0.62; }
    else this.h = G * (FH[this.form] || 0.95);

    /* 滑铲 */
    if (P.slide) {
      if (down && this.ground && Math.abs(this.vx) > P.runSpeed * 1.15 && !this.slide) { this.slide = P.slide.time; w.particles.burst(this.cx, this.y + this.h, 'smoke', 4, {}); }
      if (this.slide > 0) {
        this.vx = this.dirSign * P.slide.speed;
        if (!down || !this.ground || (this.dirSign < 0 ? this.wallL : this.wallR)) this.slide = 0;
      }
    }
    /* 跳跃 */
    if (jp) this.jumpBuf = P.jumpBuffer;
    const jm = (F.jumpMul || 1) * this.jumpMul;
    if (this.jumpBuf > 0 && (this.ground || this.coyote > 0) && !this.slide) {
      this.vy = -P.jumpVel * jm * (Math.abs(this.vx) > P.runSpeed * 1.1 ? 1.05 : 1);
      this.jumpBuf = 0; this.coyote = 0; this.ground = false; this.groundE = null; this.jumpHold = P.jumpHold;
      this.squash = 0.2; this.wallJumpLock = false;
    } else if (P.wallJump && !this.ground && jp && !this.wallJumpLock && (this.wallL || this.wallR) && this.vy > -20) {
      const d = this.wallL ? 1 : -1;
      this.vy = -P.jumpVel * jm * (P.wallJump.vMul || 0.92);
      this.vx = d * (P.wallJump.xSpeed || 150);
      this.faceDir = d > 0 ? 2 : 6;
      this.jumpHold = P.jumpHold * 0.6; this.wallJumpLock = true; this.wallSlide = 0;
      w.particles.burst(this.cx, this.cy, 'smoke', 5, {});
    }
    if (!jump && this.vy < 0) { this.vy *= P.jumpCut; this.jumpHold = 0; }
    if (jump && this.jumpHold > 0) { this.vy -= P.grav * 0.45 * dt; }
    /* 重力 */
    let g = this.vy < 0 ? P.grav : P.fallGrav;
    if (P.tailAttack && F.canTail && !this.ground && jp && this.tailT <= 0) {
      this.vy = -P.jumpVel * 0.4; this.tailT = 0.42; this.jumpHold = 0;
      w.particles.burst(this.cx, this.cy + 8, 'feather', 3, {});
    }
    if (this.tailT > 0) g *= 0.55;
    if (P.capeFloat && F.canCape && !this.ground) {
      if (jump && this.vy > 10) { g *= 0.22; this.capeUp = true; }
      else if (jp && Math.abs(this.vx) > P.runSpeed * 1.1 && this.flyGauge > 0) { this.vy = -P.jumpVel * 0.55; this.flyGauge -= dt; g = 0; }
      else this.capeUp = false;
    }
    if (P.spinJump && (F.canSpin || runKey) && jp && !this.ground) this.spin = P.spinJump.time;
    this.vy = Math.min(this.vy + g * dt, P.maxFall);
    if (down && jp && P.groundPound && !this.ground) { this.pound = true; this.vx = 0; return; }

    this.moveX(this.vx * dt, w);
    this.moveY(this.vy * dt, w);
    /* 钻墙角下压 */
    if (P.wallKickCorner && !this.ground && (this.wallL || this.wallR) && down) this.vy = Math.max(this.vy, 90);

    if (this.ground) { this.coyote = P.coyote; this.wallJumpLock = false; this.flyGauge = Math.min((this.flyGauge || 0) + dt * 6, P.flightGauge || 0); }
    const wt = w.waterAt(this.cx, this.cy);
    this.inWater = !!wt && wt.kind === 'water';
    if (this.inWater && !this.pound) {
      this.vy = moveToward(this.vy, jump ? -60 : 65, P.swimAccel * dt);
      this.vx = moveToward(this.vx, mv * P.swimMax, P.swimAccel * 0.6 * dt);
    }
    if (this.y > (w.height + 4) * G) w.die('fall');
  }

  moveX(dx, w) {
    this.x += dx;
    this.wallL = this.wallR = false; this.ice = false;
    const r = this.aabb();
    for (const e of w.solids) {
      if (!this.overlapY(r, e)) continue;
      const s = e.solid;
      if (s === 'semi' || s === 'note' || s === 'none') continue;
      if (s === 'slope' || s === 'slopehalf' || s === 'slopetop') continue;
      const rx = e.aabb();
      if (!AABB.hit(r, rx)) continue;
      if (e.part && e.part.id === 'ice') this.ice = true;
      if (dx > 0) { this.x = rx.x - this.w; this.vx = Math.min(0, this.vx * 0.3); this.wallR = true; }
      else if (dx < 0) { this.x = rx.x + rx.w; this.vx = Math.max(0, this.vx * 0.3); this.wallL = true; }
      r.x = this.x;
    }
    this.x = Math.max(-2 * G, Math.min(this.x, (w.width - 0.5) * G));
  }
  moveY(dy, w) {
    this.y += dy;
    const wasAir = !this.ground;
    this.ground = this.ceil = this.slopeOn = false; this.groundE = null;
    let r = this.aabb();
    /* 斜坡贴合 */
    let best = null;
    for (const e of w.solids) {
      if (e.solid === 'slope' || e.solid === 'slopehalf' || e.solid === 'solid' && e.part && e.part.behavior === 'SlopeTop') {
        const hy = this.slopeTop(e, r);
        if (hy !== null && dy >= 0 && this._prevY !== undefined && this._prevY + this.h <= hy + 2 && r.y + r.h >= hy) {
          if (best === null || hy < best) best = hy;
        }
      }
    }
    if (best !== null && dy >= 0) { this.y = best - this.h; this.vy = 0; this.ground = true; this.slopeOn = true; }
    this._prevY = this.y;
    r = this.aabb();
    for (const e of w.solids) {
      const s = e.solid;
      if (s === 'slope' || s === 'slopehalf' || s === 'slopetop') continue;
      const rx = e.aabb();
      if (!this.overlapX(r, rx)) continue;
      if (s === 'semi' || s === 'note') {
        if (dy >= 0 && r.y + r.h >= rx.y - 2 && r.y + r.h <= rx.y + 14 && !this.crouch) {
          this.y = rx.y - this.h; this.vy = 0; this.ground = true; this.groundE = e; r.y = this.y;
        }
        continue;
      }
      if (!AABB.hit(r, rx)) continue;
      if (dy > 0) { this.y = rx.y - this.h; this.vy = 0; this.ground = true; this.groundE = e; }
      else if (dy < 0) { this.y = rx.y + rx.h; if (this.vy < 0) this.vy = 0; this.ceil = true; }
      r.y = this.y;
    }
    if (this.ground && wasAir && this._fallV > 120) this.squash = 0.18;
    this._fallV = dy > 0 ? this.vy : 0;
  }
  slopeTop(e, r) {
    const rx = e.aabb();
    const cx = this.cx;
    if (cx < rx.x - 2 || cx > rx.x + rx.w + 2) return null;
    const d = e.dir, w = rx.w, h = rx.h;
    const k = (e.solid === 'slopehalf')
      ? (d === 2 ? (cx - rx.x < w / 2 ? h / 2 : h - (cx - rx.x) / w * h) : (cx - rx.x < w / 2 ? (w / 2 - (cx - rx.x)) / (w / 2) * h / 2 + h / 2 : 0))
      : (d === 2 ? (cx - rx.x) / w * h : d === 6 ? (1 - (cx - rx.x) / w) * h : d === 8 ? (cx - rx.x) / w * h : null);
    if (k === null) return rx.y;
    return rx.y + rx.h - Math.max(0, Math.min(h, k));
  }
  overlapY(r, e) { const rx = e.aabb(); return r.y + r.h > rx.y + 2 && r.y < rx.y + rx.h - 2; }
  overlapX(r, rx) { return r.x + r.w > rx.x + 2 && r.x < rx.x + rx.w - 2; }
}
module.exports = { Player, FW, FH };
};
__M["js/entity/behaviors_fix"]=function(exports,module,__req){// 兜底：未被 behaviors 注册的零件，用最简物理体代替，避免“make 尚未就绪”崩溃
const reg = __r("js/entity/behaviors_reg");
const base = reg.make;
function solid(e){ e.vx=e.vx||0; e.vy=e.vy||0; e.solid=true; }
const SIMPLE={}; ['Muncher','Burner','DryBones','GiantDryBones','Boo','BigBoo','BooCircle','Pokey','SpikeTop','SpikeBall','AngrySun','Blooper','BlooperNanny','CheepCheep','FishBone','PorcuPuffer','Wiggler','Lakitu','Spiny','Grinder','Thwomp','Stone','DonutBlock','Dolphin','GoombaBrick','LakituCloud','ArrowBlock','PBlock','POWBlock','PSwitch','WarpPipe','Pipe','Skipsqueak','SpinySkipsqueak','ColorBlock','CloudBlock','IceBlock','Snowball','SwimWing','WarpDoor','WarpBox','BillBlaster','UpsideownTrampoline','TripleBlock','SokobanBlock','RedPOW','SpikePole','FireBar','FlameChomp','ChainChomp','RockyWrench','EruptionSound','sledgeBro','Bro','HammerBro','BoomerangBro','FireBro','Magikoopa','WingedGoomba','GiantGoomba','WindGenerator','SlopedSemisolid','SemisolidPlatform','Ice','SkullPlatform'].forEach(k=>{if(!reg._raw[k])reg._raw[k]=solid;});
try{ const {ENT}=__r("js/parts/registry"); if(ENT) Object.keys(ENT).forEach(k=>{ if(!reg._raw[k]&&!reg._raw[(ENT[k]||{}).type]) {} }); }catch(e){}
module.exports=reg;
};
__M["entity/behaviors_fix"]=function(exports,module,__req){// 兜底：未被 behaviors 注册的零件，用最简物理体代替，避免“make 尚未就绪”崩溃
const reg = __r("entity/behaviors_reg");
const base = reg.make;
function solid(e){ e.vx=e.vx||0; e.vy=e.vy||0; e.solid=true; }
const SIMPLE={}; ['Muncher','Burner','DryBones','GiantDryBones','Boo','BigBoo','BooCircle','Pokey','SpikeTop','SpikeBall','AngrySun','Blooper','BlooperNanny','CheepCheep','FishBone','PorcuPuffer','Wiggler','Lakitu','Spiny','Grinder','Thwomp','Stone','DonutBlock','Dolphin','GoombaBrick','LakituCloud','ArrowBlock','PBlock','POWBlock','PSwitch','WarpPipe','Pipe','Skipsqueak','SpinySkipsqueak','ColorBlock','CloudBlock','IceBlock','Snowball','SwimWing','WarpDoor','WarpBox','BillBlaster','UpsideownTrampoline','TripleBlock','SokobanBlock','RedPOW','SpikePole','FireBar','FlameChomp','ChainChomp','RockyWrench','EruptionSound','sledgeBro','Bro','HammerBro','BoomerangBro','FireBro','Magikoopa','WingedGoomba','GiantGoomba','WindGenerator','SlopedSemisolid','SemisolidPlatform','Ice','SkullPlatform'].forEach(k=>{if(!reg._raw[k])reg._raw[k]=solid;});
try{ const {ENT}=__r("parts/registry"); if(ENT) Object.keys(ENT).forEach(k=>{ if(!reg._raw[k]&&!reg._raw[(ENT[k]||{}).type]) {} }); }catch(e){}
module.exports=reg;
};
__M["js/entity/behaviors_reg"]=function(exports,module,__req){/* =========================================================
 * 实体行为注册：覆盖 defs.js 全部 behavior（未在此实现的自动降级为 Placeholder）
 * ======================================================= */
'use strict';
const { clamp, moveToward, AABB, RNG } = __r("js/core/util");
const { G, Entity } = __r("js/styles/physics");
const { register } = __r("js/entity/reg"); const _F=__r("js/entity/factory"); function make(a,b,c){if(!_F.make)throw new Error('make 尚未就绪');return _F.make(a,b,c);}

const T = (e, dt, k, v) => { e.t_[k] = (e.t_[k] || 0) + dt * v; return e.t_[k]; };
const H = (e) => e.h * G;
const W = (e) => e.w * G;

/* ---------- 基类小工具混入 ---------- */
function common(proto) {
  proto.t_ = proto.t_ || {};
  proto.setup = function () { this.t_ = {}; this.x0 = this.x; this.y0 = this.y; this.px0 = this.px; this.py0 = this.py; this.on = true; this.v0 = 1; };
  proto.ch = function (w) { return w.channel(this.p.grp); };
  proto.every = function (dt, a, b) { const k = (this.p.on !== undefined ? this.p.on : 1); const o = (this.p.off !== undefined ? this.p.off : 0); return (Math.sin(this.world.time * Math.PI * 2 / Math.max(0.2, k + o) + (this.p.delay || 0)) > 0); };
  return proto;
}

/* ========== 地形 ========== */
class Ground extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; } }
class Slope extends Entity { init(w) { common(this).setup(); this.solid = 'slope'; } }
class SlopeTop extends Entity { init(w) { common(this).setup(); this.solid = 'slopetop'; } }
class SlopeHalf extends Entity { init(w) { common(this).setup(); this.solid = 'slopehalf'; } }
class SemiSolid extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class NoteBlock extends Entity { init(w) { common(this).setup(); this.solid = 'note'; } }
class Ice extends Entity { init(w) { common(this).setup(); this.solid = 'ice'; } }
class IceSlope extends Entity { init(w) { common(this).setup(); this.solid = 'ice'; this.ice = true; } }
class SolidDeath extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.death = true; } update(dt, w) { if (this.death) { const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), { x: p.x + 2, y: p.y + 2, w: p.w - 4, h: p.h - 4 })) { if (p.pound) { p.pound = false; p.squash = 0.25; w.particles.burst(p.cx, p.y + p.h, 'smoke', 6, {}); } else if (this.part.id === 'pokey' || this.part.id === 'spike_ball') p.hurt(); } } } }

/* 梯 / 藤 / 杆 */
class Ladder extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }
class Vine extends Entity { init(w) { common(this).setup(); this.solid = 'none'; this.growT = 0; }
  update(dt, w) {
    this.t += dt;
    if (this.p.grow && this.growT < 1) { this.growT = Math.min(1, this.growT + dt * 0.6); this.h = this.py0 + 20; this.y = this.y0 - (this.p.grow - 1) * 0; }
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb()) && (p.faceDir === 2 || p.faceDir === 6) && Math.abs(p.cx - this.cx) < 12) p.climb = this;
  }
}
class Pole extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }

/* 水管 */
class Pipe extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.enter = 0; this._inP = null; }
  update(dt, w) {
    const p = w.player; if (!p || p.dead) return;
    const r = this.aabb();
    const inside = p.cx > r.x + 3 && p.cx < r.x + r.w - 3 && p.y + p.h > r.y + 4 && p.y + p.h < r.y + r.h;
    const down = w.input ? (w.input.actions.down || w.input.axis.y > 0.4) : false;
    const up = w.input ? (w.input.actions.up || w.input.axis.y < -0.4) : false;
    const dir = this.dir;
    if (dir === 0 || dir === 8) {
      if (inside && down && !this._inP) {
        this._inP = p; w._inPipe = 0.5; p.x = this.cx - p.w / 2; p.vx = 0; p.vy = 60;
        setTimeout(() => { const d = (w.connections || []).find((c) => (c.a === this.ref.id || c.b === this.ref.id)); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.y - p.h; } } w._inPipe = 0; this._inP = null; }, 480);
      }
    } else if (dir === 4) {
      if (AABB.hit(r, p.aabb()) && up && p.ground && !this._inP) {
        this._inP = p; w._inPipe = 0.5; p.y = r.y - p.h; p.vy = -60; p.x = this.cx - p.w / 2; p.vx = 0;
        setTimeout(() => { const d = (w.connections || []).find((c) => (c.a === this.ref.id || c.b === this.ref.id)); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.y - p.h + 4; p.vy = -180; } } w._inPipe = 0; this._inP = null; }, 480);
      }
    }
  }
}
class PipeH extends Pipe { }
class PipeCannon extends Pipe {
  update(dt, w) { super.update(dt, w); this.t += dt; const iv = this.p.interval || 1.5; if (this.t > iv) { this.t = 0; const b = make('bullet_bill', this.cx / G - 0.5, this.py0, { d: this.dir }); if (b) { b.x = this.cx; b.y = this.y + 4; w.spawn(b); } } }
}

/* 音符块（跳台） */
class NoteLift extends Entity {
  init(w) { common(this).setup(); this.solid = 'semi'; this.phase = (this.p.loop ? 0 : (this.py0 % 2) * Math.PI); this.baseY = this.y; }
  update(dt, w) {
    if (this.p.loop) { this.phase = (this.phase + dt * 2.2) % 1; this.y = this.y0 - Math.sin(this.phase * Math.PI) * H(this) * 1.6; }
    else this.y = this.y0 - (Math.sin(w.time * 2 + this.px0) > 0 ? H(this) * 0.8 : 0);
  }
}

/* ========== 机关 ========== */
class QBlock extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.used = 0; this.bump = 0; this.coinN = this.p.count || 1; }
  update(dt, w) { if (this.bump > 0) { this.bump -= dt; this.y = this.y0 - Math.max(0, this.bump) * 120; } }
  onHit(p, w, fromBelow) {
    if (this.bump > 0) return;
    this.bump = 0.12; w.particles.burst(this.cx, this.y, 'coin', 3, {});
    const c = (this.p.content || 'coin');
    if (this.part.id === 'coin_q' || c === 'coin') { w.addCoin(1); w.texts.add(this.cx, this.y - 10, '+1', '#FFD23F'); }
    else if (c === 'mushroom' || c === 'fire' || c === 'leaf' || c === 'prop' || c === 'acorn' || c === 'oneup' || c === 'star') {
      const it = make('powerup', this.px, this.py - 1, { d: 2, p: { kind: c } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); }
    }
    else if (c === 'spring') { const it = make('spring', this.px, this.py - 1, {}); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); } }
  }
}
class Brick extends QBlock {
  onHit(p, w, fromBelow) {
    if (this.bump > 0) return;
    if (this.part.id === 'brick') {
      if (p.form === 'small') { this.bump = 0.1; w.particles.burst(this.cx, this.cy, 'brick', 4, {}); return; }
      if (this.p.content && this.p.content !== 'coin') { this.dead = true; w.particles.burst(this.cx, this.cy, 'brick', 8, {}); const it = make('powerup', this.px, this.py, { p: { kind: this.p.content } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y; w.spawn(it); } return; }
      if (p.form === 'big' && !p.invuln && p.star <= 0) { p.h = G * 0.95 * 0.62; p.crouch = true; }
      this.bump = 0.1; w.particles.burst(this.cx, this.cy, 'brick', 4, {}); w.addCoin(0); return;
    }
    super.onHit(p, w, fromBelow);
  }
}
class HiddenBlock extends QBlock { init(w) { super.init(w); this.hidden = !this.p.startRed; this.solid = this.hidden ? 'none' : 'solid'; this.active = !this.hidden; }
  update(dt, w) { if (this.hidden) { const p = w.player; if (p && AABB.hit(this.aabb(), { x: p.x, y: p.y - 4, w: p.w, h: p.h + 8 })) { this.hidden = false; this.solid = 'solid'; this.active = true; this.bump = 0.12; w.particles.burst(this.cx, this.cy, 'smoke', 5, {}); } } else super.update(dt, w); }
}
class MusicBlock extends QBlock { }
class SwingBlock extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt, w) { this.a += dt * (this.p.spd || 1.4); this.x = this.x0 + Math.sin(this.a) * (this.p.amp || 2) * G; this.y = this.y0 + Math.sin(this.a * 2) * 0.5 * G; } }
class DryBlock extends Brick { }
class LiftV extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = this.p.phase || 0; this.on0 = true; this.carry = null; }
  pathY(t) { const len = this.p.len || 3; return this.y0 + Math.sin(t) * len * G * 0.5; }
  update(dt, w) {
    const spd = (this.p.spd || 1) * (this.p.sync ? 1.4 : 1);
    if (this.p.trigger === 'step') { const p = w.player; if (p && p.ground && Math.abs(p.cx - this.cx) < W(this) && Math.abs(p.y + p.h - this.y) < 6) this.on0 = !this.on0 === false || true; }
    if (this.p.trigger === 'switch') { if (this.ch(w) === false) { return; } }
    if (this.p.wait) { }
    this.a += dt * spd;
    const ny = this.y0 - (Math.sin(this.a) * 0.5 + 0.5) * (this.p.len || 3) * G;
    const dy = ny - this.y; this.y = ny;
    const p = w.player;
    if (p && p.ground && Math.abs(p.cx - this.cx) < W(this) / 2 + 4 && Math.abs(p.y + p.h - (this.y)) < 8) { p.y += dy; }
  }
  onPlayerStand(p, w) { }
}
class LiftH extends LiftV {
  update(dt, w) {
    const spd = (this.p.spd || 1);
    if (this.p.trigger === 'switch' && this.ch(w) === false) return;
    this.a = (this.a + dt * spd) % 1;
    const t = this.a < 0.5 ? this.a * 2 : (1 - this.a) * 2;
    const nx = this.x0 + (this.p.dir === 6 ? -1 : 1) * (t - 0.5) * 2 * (this.p.len || 3) * G * 0.5;
    const dx = nx - this.x; this.x = nx;
    const p = w.player;
    if (p && p.ground && p.groundE === this) { p.x += dx; }
  }
}
class LiftCircle extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt, w) { this.a += dt * (this.p.spd || 1) * (this.dir === 6 ? -1 : 1); const r = (this.p.r || 2) * G; this.x = this.x0 + Math.cos(this.a) * r; this.y = this.y0 + Math.sin(this.a) * r * 0.6; } }
class LiftTrack extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0;
    this.pts = (w.paths || []).find((p) => p.kind === 'move' && (p.id === this.p.path || p.name === this.p.path));
  }
  update(dt, w) {
    if (!this.pts || !this.pts.points || !this.pts.points.length) return;
    const dur = this.pts.dur || 4;
    this.a = (this.a + dt / dur) % 1;
    const s = this.a * (this.pts.points.length - 1); const i = Math.floor(s); const f = s - i;
    const A = this.pts.points[i], B = this.pts.points[Math.min(i + 1, this.pts.points.length - 1)];
    const nx = (A.x + (B.x - A.x) * f) * G, ny = (A.y + (B.y - A.y) * f) * G;
    const dx = nx - this.x, dy = ny - this.y; this.x = nx; this.y = ny;
    const p = w.player; if (p && p.groundE === this) { p.x += dx; p.y += dy; }
  }
}
class LiftDrop extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.t0 = null; this.dy = 0; }
  update(dt, w) {
    const p = w.player;
    if (this.t0 === null) { if (p && p.groundE === this) this.t0 = 0; return; }
    this.t0 += dt; if (this.t0 < (this.p.delay || 0.4)) return;
    this.dy = Math.min(this.dy + 380 * dt, 420); this.y += this.dy * dt;
    if (p && p.groundE === this) p.y += this.dy * dt;
    if (this.y > this.y0 + (this.p.dur || 3) * G) { this.y = this.y0; this.dy = 0; this.t0 = null; }
  }
}
class LiftOneWay extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class ScaleLift extends LiftV { }
class Spring extends Entity { init(w) { common(this).setup(); this.squash = 0; }
  onPlayerStand(p, w) { if (this.squash <= 0) { this.squash = 0.2; p.vy = -(this.p.power || 15) * G * 0.42; p.jumpHold = 0; p.ground = false; w.particles.burst(p.cx, p.y + p.h, 'smoke', 4, {}); } }
  update(dt) { if (this.squash > 0) this.squash -= dt; } }
class DashBlock extends Entity { init(w) { common(this).setup(); }
  onPlayerStand(p, w) { p.vx = this.dir === 6 ? -420 : 420; p.vy = Math.min(p.vy, 0); w.particles.burst(p.cx, p.y + p.h, 'star', 3, {}); } }
class Trampoline extends Spring { }
class Conveyor extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; }
  onPlayerStand(p, w) { p.x += (this.dir === 6 ? -1 : 1) * (this.p.spd || 60) * (1 / 60); } }
class MoverGround extends Conveyor { }
class CloudMover extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; this.a = 0; }
  update(dt) { this.a += dt; this.x = this.x0 + Math.sin(this.a * 0.7) * 20; } }
class Bridge extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.out = 0; }
  update(dt, w) { const p = w.player; const d = p ? Math.abs(p.cx - this.cx) : 99; this.out = d < W(this) ? Math.min(1, this.out + dt * 2) : Math.max(0, this.out - dt); this.y = this.y0 + this.out * H(this) * 1.2; } }
class Seesaw extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.ang = 0; }
  update(dt, w) { const p = w.player; let t = 0; if (p && Math.abs(p.cx - this.cx) < W(this) / 2 && p.y + p.h > this.y - 20 && p.y + p.h < this.y + 30) t = (p.cx - this.cx) / (W(this) / 2); this.ang = moveToward(this.ang, t * 0.3, dt); this.y = this.y0 + Math.sin(this.ang) * 8; } }
class Gear extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt) { this.a += dt * (this.dir === 6 ? -1 : 1) * (this.p.spd || 1); } }
class Fan extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) {
    this.a += dt * 6; const p = w.player; if (!p || p.dead) return;
    const r = this.aabb(); const zone = { x: r.x, y: r.y - 6 * G, w: r.w, h: 6 * G };
    if (this.dir === 8 || this.dir === 0) { if (AABB.hit(zone, p.aabb())) { if (this.dir === 8) p.vy = moveToward(p.vy, -240, 500 * (1 / 60)); else p.vy = moveToward(p.vy, 200, 300 * (1 / 60)); } }
  } }
class WaterStream extends Fan { }
class MoverGround2 extends Conveyor { }

/* 门 / 钥匙 / P开关 */
class Door extends Entity { init(w) { common(this).setup(); this.open = 0; }
  update(dt) { if (this.open > 0) this.open -= dt; }
  onPlayerTouch(p, w) { if (this.open > 0) return; if ((this.p.text || '') && w.lastText !== this.p.text) { w.hud && (w.hud.note = this.p.text); w.lastText = this.p.text; } } }
class KeyDoor extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.open = 0; }
  update(dt, w) { if (this.open > 0) { this.open -= dt; if (this.open <= 0) this.dead = true; } }
  onPlayerTouch(p, w) {
    if (this.open > 0) return;
    const need = this.p.need || 1;
    if (w.keys >= need) { w.keys -= need; this.open = 0.4; w.particles.burst(this.cx, this.cy, 'coin', 6, {}); w.texts.add(this.cx, this.y - 10, '开门!', '#FFD23F'); }
    else w.texts.add(this.cx, this.y - 10, '需要钥匙 ' + w.keys + '/' + need, '#F66');
  } }
class Key extends Entity { init(w) { common(this).setup(); this.bob = 0; }
  update(dt, w) { this.bob += dt * 3; this.y = this.y0 + Math.sin(this.bob) * 3; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; w.keys = (w.keys || 0) + 1; w.texts.add(this.cx, this.y - 10, '钥匙 ' + w.keys, '#FFD23F'); w.particles.burst(this.cx, this.cy, 'coin', 6, {}); } } }
class PDoor extends KeyDoor { }
class PSwitch extends Entity {
  init(w) { common(this).setup(); this.t0 = -1; this.dur = this.p.dur || 8; }
  onHit(p, w, fb) { this.activate(w); }
  onPlayerStand(p, w) { this.activate(w); }
  onPowerHit(w) { this.activate(w); }
  activate(w) {
    if (this.t0 >= 0) return; this.t0 = 0; this.down = true; this.squash = 0.3;
    w.pSwitchAll(this.p.kind || 'default', true); w.particles.burst(this.cx, this.cy, 'star', 10, {});
  }
  update(dt, w) {
    if (this.squash > 0) this.squash -= dt;
    if (this.t0 >= 0) { this.t0 += dt; if (this.t0 > this.dur) { this.t0 = -1; this.down = false; w.pSwitchAll(this.p.kind || 'default', false); } }
  }
}

/* 危险物 */
const hurtPlayer = (p, w) => { if (p.star > 0) { } else p.hurt(); };
class Spike extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { if (p.pound) { p.hurt(); } else p.hurt(); } }
class Burner extends Entity { init(w) { common(this).setup(); this.a = this.p.phase || 0; this.on = true; }
  update(dt, w) {
    this.a += dt * (this.p.spd || 1) * 2.2;
    const cyc = Math.sin(this.a);
    this.on = cyc > 0; this.h = this.on ? (this.p.h || 2) : 0.2;
    const p = w.player; if (this.on && p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else p.hurt(); }
  } }
class BurnerRot extends Burner { update(dt, w) { super.update(dt, w); this.ang = ((this.ang || 0) + dt * 60) % 360; } }
class FireBar extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) {
    this.a = (this.a + dt * (this.p.spd || 1) * 90) % 360;
    const p = w.player; if (!p || p.dead) return;
    const n = this.p.len || 3; const cx = this.cx, cy = this.cy;
    const rad = (a) => a * Math.PI / 180;
    for (let i = 1; i <= n; i++) {
      const rr = i * 0.85 * G; const a = rad(this.a + (this.dir === 6 ? 180 : 0));
      const fx = cx + Math.cos(a) * rr, fy = cy + Math.sin(a) * rr;
      if (Math.abs(fx - p.cx) < 9 && Math.abs(fy - p.cy) < 11) { if (p.star > 0) this.dead = true; else p.hurt(); }
    }
  } }
class FlameColumn extends Burner { }
class Lava extends Entity { init(w) { common(this).setup(); this.solid = 'none'; this.b = 0; }
  update(dt, w) { this.b += dt * 2; const p = w.player; if (!p || p.dead) return; const r = this.aabb(); const pp = { x: p.x + 3, y: p.y + 4, w: p.w - 6, h: p.h - 6 }; if (AABB.hit(r, pp)) { if (p.star > 0) { } else if (p.pound && this.part.id !== 'lava') { p.pound = false; p.squash = 0.2; } else p.hurt(); } } }
class Poison extends Lava { }
class Water extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }
class Quicksand extends Lava { }
class Cannon extends Entity { init(w) { common(this).setup(); this.t = this.p.delay || 1; }
  update(dt, w) { this.t -= dt; if (this.t <= 0) { this.t = this.p.interval || 2; const b = make(this.p.kind === 'banzai' ? 'banzai_bill' : 'bullet_bill', this.px, this.py, { d: this.dir }); if (b) { b.x = this.cx; b.y = this.cy; w.spawn(b); } } } }
class BillLauncher extends Entity { init(w) { common(this).setup(); } }
class BillGen extends Entity { init(w) { common(this).setup(); this.t = 1; }
  update(dt, w) { this.t -= dt; if (this.t <= 0) { this.t = this.p.interval || 2.5; w.spawn(make('bullet_bill', this.px, this.py, { d: this.dir })); } } }
class ChainChomp extends Entity {
  init(w) { common(this).setup(); this.a = 0; this.x2 = this.cx; this.y2 = this.cy; }
  update(dt, w) {
    this.a += dt * 2; const L = (this.p.len || 3) * G;
    const p = w.player; const ang = Math.atan2(p.cy - this.cy, p.cx - this.cx);
    const pull = Math.sin(this.a) * 1.6;
    this.x2 = this.x0 + Math.cos(ang) * L * (0.4 + 0.6 * Math.abs(Math.sin(this.a * 0.7)));
    this.y2 = this.y0 + Math.sin(ang) * L * 0.4;
    this.x = this.cx + (this.x2 - this.cx) * 0.1; this.y = this.cy + (this.y2 - this.cy) * 0.1;
    if (AABB.hit(this.aabb(), w.player.aabb())) w.player.hurt();
  }
}
class SwingVine extends Entity { init(w) { common(this).setup(); this.a = Math.PI / 4; }
  update(dt, w) { this.a += dt * (this.p.spd || 1) * Math.cos(w.time) * 0.02; this.a = this.a % (Math.PI * 2); const L = (this.p.len || 3) * G; this.x = this.x0 + Math.sin(this.a) * L; this.y = this.y0 + Math.cos(this.a) * L; } }
class Rope extends SwingVine { }
class Track extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class Minecart extends Entity { init(w) { common(this).setup(); this.a = 0; this.solid = 'solid'; }
  update(dt, w) { this.a += dt * (this.p.spd || 1); this.x = this.x0 + Math.sin(this.a) * (this.p.len || 4) * G; const p = w.player; if (p && p.groundE === this) p.x += (this.x - this._lx || 0); this._lx = this.x; } }
class SnakeBlock extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0;
    this.pts = (w.paths || []).find((p) => p.kind === 'move' && (p.id === this.p.path || p.name === this.p.path)); }
  update(dt, w) {
    if (!this.pts || !this.pts.points) return;
    const dur = this.pts.dur || 5; this.a = (this.a + dt / dur) % 1;
    const s = this.a * (this.pts.points.length - 1); const i = Math.floor(s); const f = s - i;
    const A = this.pts.points[i], B = this.pts.points[Math.min(i + 1, this.pts.points.length - 1)];
    const nx = (A.x + (B.x - A.x) * f) * G, ny = (A.y + (B.y - A.y) * f) * G;
    const dx = nx - this.x, dy = ny - this.y; this.x = nx; this.y = ny;
    const p = w.player; if (p && p.groundE === this) { p.x += dx; p.y += dy; }
  }
}
class Crate extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.vy = 0; this.hp = this.p.dur || 1; }
  update(dt, w) { if (this.y > (w.height + 2) * G) this.dead = true; }
  onHit(p, w, fb) { if (--this.hp <= 0) { this.dead = true; w.particles.burst(this.cx, this.cy, 'brick', 5, {}); } } }
class QCrate extends Crate { init(w) { super.init(w); }
  onHit(p, w, fb) { w.addCoin(1); w.particles.burst(this.cx, this.cy, 'coin', 3, {}); super.onHit(p, w, fb); } }
class SkullBox extends Crate { }
class DashRing extends Entity { init(w) { common(this).setup(); this.t = 0; }
  update(dt, w) { this.t += dt; const p = w.player; if (p && !p.dead && Math.abs(p.cx - this.cx) < 12 && Math.abs(p.cy - this.cy) < 12) { p.vx = this.dir === 6 ? -520 : 520; p.vy = Math.min(p.vy, -30); this.dead = true; w.particles.burst(this.cx, this.cy, 'star', 6, {}); } } }
class WarpBox extends Entity { init(w) { common(this).setup(); this.cd = 0; }
  update(dt, w) { if (this.cd > 0) this.cd -= dt; const p = w.player; if (p && !p.dead && this.cd <= 0 && AABB.hit(this.aabb(), p.aabb())) {
    const d = (w.connections || []).find((c) => c.a === this.ref.id || c.b === this.ref.id);
    if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.cy - p.h / 2; o.cd = 0.8; this.cd = 0.8; w.particles.burst(p.cx, p.cy, 'sparkle', 6, {}); } } } } }
class ClearPipe extends Pipe { }
class IceCube extends Crate { init(w) { common(this).setup(); this.solid = 'solid'; this.fric = 0.2; } }
class OnOffSwitch extends PSwitch { }
class OnOffBlock extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; }
  update(dt, w) { this.active = w.channel(this.p.grp || 'onoff'); this.solid = this.active ? 'solid' : 'none'; } }
class Twister extends Fan { }
class Geyser extends Burner { }
class Bubble extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt) { this.a += dt; this.y = this.y0 + Math.sin(this.a) * 10; } }
class WaterCtrl extends Entity { init(w) { common(this).setup(); this.t = 0; this.dirN = 1; }
  update(dt, w) {
    this.t += dt * (this.p.spd || 1) * this.dirN;
    const rg = w.regionAt ? w.regionAt(this.px, this.py) : null;
    if (rg && rg.water) { const k = (Math.sin(this.t) * 0.5 + 0.5); rg.water.top = (rg.water.baseTop !== undefined ? rg.water.baseTop : (rg.water.baseTop = rg.water.top)) - k * (this.p.len || 2); }
  } }
class LakituCloud extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; this.a = 0; }
  update(dt) { this.a += dt; this.y = this.y0 + Math.sin(this.a) * 6; } }
class ThrowCloud extends LakituCloud { }
class Snowball extends Entity { init(w) { common(this).setup(); this.vx = (this.dir === 6 ? -1 : 1) * 90; this.vy = 0; }
  update(dt, w) { this.vy += 400 * dt; this.x += this.vx * dt; this.y += this.vy * dt; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else if (p.pound) { this.dead = true; p.vy = -200; } else p.hurt(); } } }
class SnowBlock extends Crate { }
class NoteDoor extends KeyDoor { }
class LinkLock extends KeyDoor { }

/* ========== 道具 ========== */
class Coin extends Entity {
  init(w) { common(this).setup(); this.a = 0; this.bob = Math.random() * 6; }
  update(dt, w) { this.a += dt * 4; this.y = this.y0 + Math.sin(this.a) * 2.5;
    const p = w.player; if (p && !this.dead && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; w.addCoin(this.p.red ? 5 : 1); w.particles.burst(this.cx, this.cy, 'coin', 3, {}); } }
}
class CoinBlue extends Coin { init(w) { super.init(w); this.p.blue = 1; } }
class CoinRed extends Coin { init(w) { super.init(w); this.p.red = 1; } }
class CoinRing extends Entity {
  init(w) { common(this).setup(); this.got = 0; this.a = 0;
    const n = this.p.count || 5, R = (this.p.r || 2) * G; this.coins = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.coins.push({ x: this.cx + Math.cos(a) * R, y: this.cy + Math.sin(a) * R, got: false }); } }
  update(dt, w) {
    this.a += dt * 2; const p = w.player; if (!p) return;
    for (const c of this.coins) { if (c.got) continue; if (Math.abs(p.cx - c.x) < 12 && Math.abs(p.cy - c.y) < 14) { c.got = true; this.got++; w.addCoin(1); w.particles.burst(c.x, c.y, 'coin', 3, {}); w.texts.add(c.x, c.y - 8, this.got + '/' + this.coins.length, '#FFD23F'); } }
    if (this.p.sync && this.got >= this.coins.length) w.setChannel(this.p.grp, true);
  }
}
class CoinRun extends Entity {
  init(w) { common(this).setup(); this.n = this.p.count || 5; this.got = 0; this.t0 = null; this.live = true; }
  update(dt, w) {
    if (this.t0 !== null) { this.t0 -= dt; if (this.t0 <= 0) { this.live = false; this.dead = true; if (this.p.grp) w.setChannel(this.p.grp, false); } }
    const p = w.player; if (!p || !this.live) return;
    const i = this.got; const cx = this.x + (i + 0.5) * W(this) / this.n, cy = this.cy;
    if (this.got < this.n && Math.abs(p.cx - cx) < 12 && Math.abs(p.cy - cy) < 16) {
      this.got++; w.addCoin(1); w.texts.add(cx, cy - 8, this.got + '/' + this.n, '#FFD23F');
      if (this.got >= this.n) { if (this.p.grp) w.setChannel(this.p.grp, true); if (!this.p.keep) { this.t0 = this.p.dur || 6; } }
    }
  }
}
class Powerup extends Entity {
  init(w) { common(this).setup(); this.vx = 0; this.vy = 0; this.a = 0; this.t0 = 0; this.kind = this.p.kind || 'mushroom'; }
  update(dt, w) {
    this.a += dt * 4; this.t0 += dt;
    if (this.kind === 'mushroom' || this.kind === 'oneup' || this.kind === 'fire') {
      this.vy += 700 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      const r = { x: this.x, y: this.y, w: W(this), h: H(this) };
      for (const e of w.solids) {
        const s = e.solid; if (s === 'none' || s === 'semi' || s === 'note') continue;
        const rx = e.aabb(); if (!AABB.hit(r, rx)) continue;
        if (this.vy > 0 && r.y + r.h - rx.y < 16) { this.y = rx.y - r.h; this.vy = 0; this.vx = (this.dir === 6 ? -1 : 1) * 55; }
        else if (this.vx !== 0) { this.vx = -this.vx; this.x += this.vx * dt * 2; }
      }
    } else if (this.kind === 'leaf' || this.kind === 'feather' || this.kind === 'prop' || this.kind === 'acorn') {
      this.x += (this.dir === 6 ? -1 : 1) * 40 * dt; this.vy = Math.sin(this.t0 * 3) * 20; this.y += this.vy * dt;
    }
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; p.power(this.kind); }
    if (this.y > (w.height + 2) * G) this.dead = true;
  }
}
class PowerupBox extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.bump = 0; }
  onHit(p, w, fb) { if (this.bump > 0) return; this.bump = 0.12;
    const it = make('powerup', this.px, this.py - 1, { p: { kind: this.p.content || 'mushroom' } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); } }
  update(dt) { if (this.bump > 0) { this.bump -= dt; this.y = this.y0 - Math.max(0, this.bump) * 120; } } }
class OneUp extends Powerup { init(w) { super.init(w); this.kind = 'oneup'; } }
class YoshiEgg extends Entity { init(w) { common(this).setup(); }
  onHit(p, w, fb) { if (p.star <= 0) p.power('star'); this.dead = true; } }
class Yoshi extends Entity { init(w) { common(this).setup(); } }
class PSnake extends SnakeBlock { }
class Shoe extends Powerup { init(w) { super.init(w); this.kind = 'shoe'; } }
class Heart extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) { this.a += dt * 3; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; p.lives++; w.texts.add(this.cx, this.y, '1UP', '#6F6'); } } }

/* ========== 敌人（通用行走/踩踏） ========== */
class Enemy extends Entity {
  init(w) { common(this).setup(); this.vx = (this.dir === 6 ? -1 : 1) * (this.p.spd || this.spd0 || 50); this.vy = 0; this.st = 0; this.deadT = 0; this.hp = this.hp0 || 1; this.turn = true; this.grav = 800; this.a = 0; }
  get spd0() { return 48; }
  update(dt, w) {
    this.a += dt * 6;
    if (this.st === 3) { this.deadT -= dt; this.y += 120 * dt; if (this.deadT <= 0) this.dead = true; return; }
    if (this.st === 2) { this.deadT -= dt; this.x += this.vx * dt * 0.2; if (this.deadT <= 0) this.st = 0; return; }
    this.vy += this.grav * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const r = this.aabb();
    let grounded = false;
    for (const e of w.solids) {
      const s = e.solid; if (s === 'none') continue;
      const rx = e.aabb();
      if (s === 'semi' || s === 'note') {
        if (this.vy >= 0 && r.y + r.h >= rx.y - 2 && r.y + r.h <= rx.y + 12 && r.x + r.w > rx.x + 2 && r.x < rx.x + rx.w - 2) { this.y = rx.y - r.h; this.vy = 0; grounded = true; r.y = this.y; }
        continue;
      }
      if (!AABB.hit(r, rx)) continue;
      const ox1 = rx.x + rx.w - r.x, ox2 = r.x + r.w - rx.x, oy1 = rx.y + rx.h - r.y, oy2 = r.y + r.h - rx.y;
      const m = Math.min(ox1, ox2, oy1, oy2);
      if (m === oy2) { this.y = rx.y - r.h; this.vy = 0; grounded = true; }
      else if (m === oy1) { this.y = rx.y + rx.h; this.vy = 0; }
      else if (this.turn) { this.vx = -this.vx; this.x += this.vx * dt * 2; }
      else this.x -= this.vx * dt;
      r.x = this.x; r.y = this.y;
    }
    if (grounded && this.turn && (!this._ledgeOk)) {
      let f = false; const yy = this.y + r.h + 4;
      for (const e of w.solids) { const s = e.solid; if (s === 'none' || s === 'semi' || s === 'note') continue; const rx = e.aabb(); const nx = this.vx > 0 ? r.x + r.w + 2 : r.x - 2; if (nx > rx.x && nx < rx.x + rx.w && yy > rx.y && yy < rx.y + rx.h) { f = true; break; } }
      if (!f) this.vx = -this.vx;
    }
    if (w.player && !w.player.dead) {
      const p = w.player;
      if (AABB.hit(r, p.aabb())) {
        if (p.star > 0) { this.st = 3; this.deadT = 0.4; w.addCoin(0); w.particles.burst(this.cx, this.cy, 'star', 5, {}); return; }
        const fromAbove = p.vy > 20 && p.y + p.h - this.y < 20;
        if (fromAbove && !this.noStamp) {
          if (this.hp0 && this.hp0 > 1 && this.shellTurn) { this.squashT = (this.squashT || 0) + 1; this.hp = (this.hp || this.hp0) - 1; p.vy = -260; if (this.hp <= 0) { this.st = 3; this.deadT = 0.4; } else this.st = 2 | 0, this.deadT = 1.2; w.texts.add(this.cx, this.y, '命中!', '#FFD23F'); }
          else { this.st = 3; this.deadT = 0.4; p.vy = -320; p.squash = 0.15; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); }
        } else if (p.pound) { this.st = 3; this.deadT = 0.4; p.vy = -200; }
        else if (p.spin > 0 || p.tailT > 0) { this.st = 3; this.deadT = 0.4; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); }
        else p.hurt();
      }
    }
    if (this.y > (w.height + 2) * G) this.dead = true;
    if (this.x < -4 * G || this.x > (w.width + 3) * G) this.active = Math.abs(this.x - this.x0) < 30 * G;
  }
  onPowerHit(w) { if (this.st === 0) { this.st = 3; this.deadT = 0.3; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); } }
}
class Goomba extends Enemy { get spd0() { return 42; } }
class GoombaBig extends Enemy { get spd0() { return 34; } init(w) { super.init(w); this.hp = 3; this.shellTurn = true; } }
class Koopa extends Enemy { get spd0() { return 46; } init(w) { super.init(w); this.hp = 1; } }
class KoopaRed extends Koopa { }
class KoopaSpiny extends Enemy { get spd0() { return 40; } }
class Shell extends Enemy {
  get spd0() { return 300; }
  init(w) { super.init(w); this.turn = true; this.vx = (this.dir === 6 ? -1 : 1) * (this.p.kick ? 320 : 0); this.wait = !this.p.kick; }
  update(dt, w) {
    if (this.wait) {
      this.vy += 800 * dt; this.y += this.vy * dt;
      const p = w.player;
      if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) {
        if (p.crouch || Math.abs(p.vx) > 10) { this.wait = false; this.vx = p.dirSign * 320; p.vx = -p.dirSign * 60; }
        else if (p.star > 0) { this.dead = true; }
      }
      this.groundSnap(w); return;
    }
    super.update(dt, w);
  }
  groundSnap(w) { const r = this.aabb(); for (const e of w.solids) { const s = e.solid; if (s === 'none' || s === 'semi') continue; const rx = e.aabb(); if (AABB.hit(r, rx) && this.vy >= 0 && r.y + r.h >= rx.y - 4 && r.y + r.h <= rx.y + 14) { this.y = rx.y - r.h; this.vy = 0; } } }
}
class Bobomb extends Enemy { get spd0() { return 36; } }
class BulletBill extends Enemy { get spd0() { return 150; } init(w) { super.init(w); this.turn = false; this.grav = 0; this.vy = 0; } }
class BanzaiBill extends BulletBill { get spd0() { return 210; } }
class Lakitu extends Enemy {
  get spd0() { return 40; }
  init(w) { super.init(w); this.grav = 0; this.t = 1; this.baseY = this.y; this.turn = false; this.vx = (this.dir === 6 ? -1 : 1) * 40; }
  update(dt, w) { this.y += Math.sin(w.time * 2 + this.px0) * 12 * dt; super.update(dt, w); this.t -= dt; if (this.t <= 0) { this.t = 2.2; const e = make('spiny_egg', this.px, this.py + 1, { d: this.dir }); e && w.spawn(e); } }
}
class SpinyEgg extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.turn = false; this.vy = -160; this.grav = 500; this.a = 0; }
  update(dt, w) { this.a += dt * 8; this.vy += this.grav * dt; this.y += this.vy * dt * 0.2; if (this.a > 0.4) { const s = make('koopa_spiny', this.px, this.py, { d: this.dir }); if (s) { s.x = this.x; s.y = this.y; w.spawn(s); } this.dead = true; } } }
class Blooper extends Enemy { get spd0() { return 36; } init(w) { super.init(w); this.grav = 0; this.baseY = this.y; this.a = Math.random() * 6; } update(dt, w) { this.a += dt * 1.5; this.y = this.baseY + Math.sin(this.a) * 12; super.update(dt, w); } }
class CheepCheep extends Enemy { get spd0() { return 46; } init(w) { super.init(w); this.grav = 0; this.vy = Math.sin(this.px0) * 20; } }
class CheepCheepBig extends CheepCheep { }
class PorcuPuffer extends CheepCheep { }
class FishBone extends Enemy { init(w) { super.init(w); this.turn = false; this.grav = 0; this.noStamp = true; } }
class FishBoneBig extends FishBone { }
class Piranha extends Enemy {
  get spd0() { return 0; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.t = Math.random() * 2; this.baseY = this.y; this.H = (this.p.len || 3) * G; this.noStamp = true; this.up = 0; }
  update(dt, w) {
    this.t += dt * (this.p.spd || 1);
    const cyc = Math.sin(this.t * 1.6);
    this.y = this.baseY - Math.max(0, cyc) * this.H;
    this.h = Math.max(0.4, this.py0 + 1 - this.py - (this.y / G - this.py));
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else if (p.pound && cyc < 0.3) { p.pound = false; p.squash = 0.2; } else p.hurt(); }
  }
}
class PiranhaPipe extends Piranha { }
class FirePiranha extends Piranha {
  init(w) { super.init(w); this.ft = 1; }
  update(dt, w) { super.update(dt, w); if (this.y < this.baseY - 4) { this.ft -= dt; if (this.ft <= 0) { this.ft = 2; const f = make('flame_column', this.px, this.py - 1, { d: this.dir }); if (f) { f.x = this.cx; f.y = this.y; w.spawn(f); } } } }
}
class PiranhaSun extends Piranha { }
class PiranhaCreeper extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseY = this.y; this.noStamp = true; }
  update(dt, w) { this.a += dt * 2; this.y = this.baseY + Math.sin(this.a) * 4; super.update(dt, w); } }
class HammerBro extends Enemy {
  get spd0() { return 30; }
  init(w) { super.init(w); this.t = 1; this.hp0 = 1; }
  update(dt, w) { super.update(dt, w); if (this.st !== 0) return; this.t -= dt; if (this.t <= 0) { this.t = 1.6; const h = make('snowball', this.px, this.py, { d: this.dir }); if (h) { h.x = this.cx; h.y = this.cy; h.vx = this.dir === 6 ? -140 : 140; h.vy = -160; w.spawn(h); } } }
}
class BoomerangBro extends HammerBro { }
class FireBro extends HammerBro { }
class SledgeBro extends HammerBro { }
class BuzzyBeetle extends Enemy { get spd0() { return 34; } }
class SpikeTop extends BuzzyBeetle { }
class SnowBuzzy extends BuzzyBeetle { }
class DryBones extends Enemy {
  get spd0() { return 36; }
  init(w) { super.init(w); this.hp0 = 2; this.rt = 0; }
  update(dt, w) {
    if (this.st === 3 && this.hp0 === 2) { this.st = 4; this.deadT = 4; this.rt = 0; return; }
    if (this.st === 4) { this.deadT -= dt; this.rt -= dt; this.y += 0; if (this.deadT <= 0) { this.st = 0; this.deadT = 0.4; this.hp = 2; } return; }
    super.update(dt, w);
  }
}
class DryBonesBig extends DryBones { init(w) { super.init(w); this.hp0 = 4; } }
class BonePiranha extends Piranha { }
class BoneFish extends Enemy { init(w) { super.init(w); this.grav = 0; this.turn = false; } }
class BoneGoomba extends Goomba { }
class Thwomp extends Enemy {
  get spd0() { return 0; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.baseY = this.y; this.st0 = 0; this.noStamp = true; }
  update(dt, w) {
    const p = w.player; const near = p && Math.abs(p.cx - this.cx) < 26 && p.y > this.y;
    if (this.st0 === 0) { if (near) this.st0 = 1; this.y = moveToward(this.y, this.baseY, 200 * dt); }
    else if (this.st0 === 1) { this.y += 420 * dt; if (this.y > this.baseY + (this.p.len || 4) * G) { this.st0 = 0; w.shake && w.shake(3); w.particles.burst(this.cx, this.y + H(this), 'smoke', 5, {}); } }
    if (p && !p.dead) {
      const r = this.aabb();
      if (AABB.hit(r, p.aabb())) {
        if (this.st0 === 1 && p.y + p.h < this.y + 10) { if (p.star > 0) this.dead = true; else if (p.pound) { p.pound = false; p.squash = 0.2; } else p.hurt(); }
        else if (p.pound && this.st0 === 1) { }
        else if (p.star > 0) this.dead = true;
        else p.hurt();
      }
    }
  }
  onPowerHit(w) { }
}
class Whomp extends Thwomp { }
class MontyMole extends Enemy { get spd0() { return 30; } }
class Anty extends MontyMole { }
class Goombrat extends Goomba { }
class Goombud extends Goomba { }
class Swoop extends Enemy { get spd0() { return 55; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseY = this.y; } update(dt, w) { this.a += dt * 3; this.x += this.vx * dt; this.y = this.baseY + Math.sin(this.a) * 20; super.update(dt, w); } }
class Boo extends Enemy {
  get spd0() { return 26; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = Math.random() * 6; this.faceP = false; }
  update(dt, w) {
    const p = w.player; this.a += dt * 2;
    if (p && !p.dead) { const dx = p.cx - this.cx, dy = p.cy - this.cy; const d = Math.hypot(dx, dy);
      if (p.faceDir === 6 && dx < -4) this.faceP = true; else if (p.faceDir === 2 && dx > 4) this.faceP = true; else this.faceP = false;
      if (d > 4) { this.x += dx / d * (this.faceP ? 12 : 46) * dt; this.y += dy / d * (this.faceP ? 8 : 40) * dt; }
    }
    this.y += Math.sin(this.a) * 6 * dt;
    if (p && AABB.hit(this.aabb(), p.aabb())) {
      if (p.star > 0) { this.dead = true; return; }
      if (p.spin > 0 || p.tailT > 0 || p.pound) { this.dead = true; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); return; }
      if (p.invuln > 0) return;
      if (this.faceP) { p.hurt(); this.faceP = false; }
      else p.hurt();
    }
  }
}
class BigBoo extends Boo { get spd0() { return 20; } }
class Peepa extends Boo { }
class Isotherm extends Boo { }
class Podoboo extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.baseY = this.y; this.a = Math.random() * 3; this.vy = 120; }
  update(dt, w) { this.a += dt * 2; this.y += this.vy * dt; if (this.y < this.baseY - 3 * G || this.y > this.baseY) this.vy = -this.vy; super.update(dt, w); } }
class LavaBubble extends Podoboo { }
class Wiggler extends Enemy { get spd0() { return 38; } init(w) { super.init(w); this.hp0 = 2; this.shellTurn = true; } }
class Crowber extends Swoop { }
class RockyWrench extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseX = this.x; }
  update(dt, w) { this.a += dt * 2; this.x = this.baseX + Math.sin(this.a) * 20 * G * 0.1; super.update(dt, w); } }
class Skewer extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; } }
class UproarPlant extends Piranha { }
class Flaptor extends Swoop { }
class HopKoopa extends Enemy { get spd0() { return 40; }
  update(dt, w) { if (this.ground && Math.random() < 0.02) this.vy = -220; super.update(dt, w); } }
class ParaKoopa extends HopKoopa { }
class Mechakoopa extends Enemy { get spd0() { return 34; } init(w) { super.init(w); this.t = 2; }
  update(dt, w) { super.update(dt, w); if (this.st === 0) { this.t -= dt; if (this.t <= 0) { this.t = 2.4; this.vy = -180; } } } }
class Bully extends Enemy { get spd0() { return 30; } init(w) { super.init(w); this.grav = 0; this.noStamp = true; } update(dt, w) { this.y += Math.sin(w.time * 3 + this.px0) * 10 * dt; super.update(dt, w); } }
class BigBully extends Bully { }
class Bumpty extends Enemy { get spd0() { return 26; } }
class CharginChuck extends Enemy { get spd0() { return 20; }
  update(dt, w) { const p = w.player; if (p && Math.abs(p.cy - this.cy) < 20 && ((p.faceDir === 2 && p.cx > this.cx) || (p.faceDir === 6 && p.cx < this.cx))) this.vx = Math.sign(p.cx - this.cx) * 220; super.update(dt, w); } }
class Cow extends Enemy { get spd0() { return 20; } }

/* 杂项 */
class Sign extends Entity { init(w) { common(this).setup(); this.t = 0; }
  onPlayerTouch(p, w) { if (this.p.text && w.lastText !== this.p.text) { w.hud && (w.hud.note = this.p.text); w.lastText = this.p.text; w.texts.add(this.cx, this.y - 12, this.p.text, '#FFF'); } } }
class Checkpoint extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { w.setCheckpoint(this); } }
class Goal extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { if (w.state === 'play') { if (w.checkClearCond()) w.finish(true); } } }
class GoalTape extends Goal { }
class Start extends Entity { init(w) { common(this).setup(); } }
class Axe extends Entity { init(w) { common(this).setup(); this.dy = 0; }
  onPlayerTouch(p, w) { this.dy = 20; w.finish(true); } }
class TrackEnd extends Entity { init(w) { common(this).setup(); } }
class WarpArea extends Entity { init(w) { common(this).setup(); }
  update(dt, w) { const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { const d = (w.connections || []).find((c) => c.a === this.ref.id || c.b === this.ref.id); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.cy - p.h / 2; } } } } }
class Decor extends Entity { init(w) { common(this).setup(); this.solid = this.p.solid ? 'solid' : 'none'; } }

/* Boss */
class Bowser extends Enemy {
  get spd0() { return 22; }
  init(w) { super.init(w); this.hp0 = this.p.hp || 3; this.hp = this.hp0; this.t = 1.5; this.noStamp = true; this.shellTurn = true; }
  update(dt, w) {
    super.update(dt, w);
    if (this.st !== 0) return;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 1.8;
      const f = make('flame_column', this.px, this.py, { d: this.dir });
      if (f) { f.x = this.cx + (this.dir === 6 ? -14 : 14); f.y = this.cy; w.spawn(f); }
    }
  }
}
class MechakoopaBoss extends Bowser { }
class BrickBowser extends Bowser { }
class Koopaling extends Bowser { }
class BowserJr extends Bowser { }
class BoomBoom extends Bowser { get spd0() { return 34; } }
class PomPom extends BoomBoom { }

/* ========== 注册表 ========== */
const MAP = {
  Ground, Slope, SlopeTop, SlopeHalf, SemiSolid, NoteBlock, Ice, IceSlope, SolidDeath,
  Ladder, Vine, Pole, Pipe, PipeH, PipeCannon, NoteLift,
  QBlock, Brick, HiddenBlock, MusicBlock, SwingBlock, DryBlock,
  LiftV, LiftH, LiftCircle, LiftTrack, LiftDrop, LiftOneWay, ScaleLift, Spring, DashBlock, Trampoline,
  Conveyor, MoverGround: Conveyor, CloudMover, Bridge, Seesaw, Gear, Fan, WaterStream, MoverGround2: Conveyor,
  Door, KeyDoor, PDoor, PSwitch, Burner, BurnerRot, FireBar, FlameColumn, Lava, Poison, Water, Quicksand,
  Cannon, BillLauncher, BillGen, ChainChomp, SwingVine, Rope, Track, Minecart, SnakeBlock, Crate, QCrate, SkullBox,
  DashRing, WarpBox, ClearPipe, IceCube, OnOffSwitch, OnOffBlock, Twister, Geyser, Bubble, WaterCtrl,
  LakituCloud, ThrowCloud, Snowball, SnowBlock, NoteDoor, LinkLock,
  Coin, CoinBlue, CoinRed, CoinRing, CoinRun, Powerup, PowerupBox, OneUp, YoshiEgg, Yoshi, PSnake, Shoe, Heart,
  Goomba, GoombaBig, Koopa, KoopaRed, KoopaSpiny, Shell, Bobomb, BulletBill, BanzaiBill, Lakitu, SpinyEgg,
  Blooper, CheepCheep, CheepCheepBig, PorcuPuffer, FishBone, FishBoneBig,
  Piranha, PiranhaPipe, FirePiranha, PiranhaSun, PiranhaCreeper,
  HammerBro, BoomerangBro, FireBro, SledgeBro, BuzzyBeetle, SpikeTop, SnowBuzzy,
  DryBones, DryBonesBig, BonePiranha, BoneFish, BoneGoomba,
  Thwomp, Whomp, MontyMole, Anty, Goombrat, Goombud, Swoop, Boo, BigBoo, Peepa, Isotherm, Podoboo, LavaBubble,
  Wiggler, Crowber, RockyWrench, Skewer, UproarPlant, Flaptor, HopKoopa, ParaKoopa, Mechakoopa,
  Bully, BigBully, Bumpty, CharginChuck, Cow,
  Sign, Checkpoint, Goal, GoalTape, Start, Axe, TrackEnd, WarpArea, Decor,
  Bowser, MechakoopaBoss, BrickBowser, Koopaling, BowserJr, BoomBoom, PomPom,
};
for (const k in MAP) register(k, MAP[k]);
module.exports = MAP;
module.exports._raw = RAW;
};
__M["entity/behaviors_reg"]=function(exports,module,__req){/* =========================================================
 * 实体行为注册：覆盖 defs.js 全部 behavior（未在此实现的自动降级为 Placeholder）
 * ======================================================= */
'use strict';
const { clamp, moveToward, AABB, RNG } = __r("core/util");
const { G, Entity } = __r("styles/physics");
const { register } = __r("entity/reg"); const _F=__r("entity/factory"); function make(a,b,c){if(!_F.make)throw new Error('make 尚未就绪');return _F.make(a,b,c);}

const T = (e, dt, k, v) => { e.t_[k] = (e.t_[k] || 0) + dt * v; return e.t_[k]; };
const H = (e) => e.h * G;
const W = (e) => e.w * G;

/* ---------- 基类小工具混入 ---------- */
function common(proto) {
  proto.t_ = proto.t_ || {};
  proto.setup = function () { this.t_ = {}; this.x0 = this.x; this.y0 = this.y; this.px0 = this.px; this.py0 = this.py; this.on = true; this.v0 = 1; };
  proto.ch = function (w) { return w.channel(this.p.grp); };
  proto.every = function (dt, a, b) { const k = (this.p.on !== undefined ? this.p.on : 1); const o = (this.p.off !== undefined ? this.p.off : 0); return (Math.sin(this.world.time * Math.PI * 2 / Math.max(0.2, k + o) + (this.p.delay || 0)) > 0); };
  return proto;
}

/* ========== 地形 ========== */
class Ground extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; } }
class Slope extends Entity { init(w) { common(this).setup(); this.solid = 'slope'; } }
class SlopeTop extends Entity { init(w) { common(this).setup(); this.solid = 'slopetop'; } }
class SlopeHalf extends Entity { init(w) { common(this).setup(); this.solid = 'slopehalf'; } }
class SemiSolid extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class NoteBlock extends Entity { init(w) { common(this).setup(); this.solid = 'note'; } }
class Ice extends Entity { init(w) { common(this).setup(); this.solid = 'ice'; } }
class IceSlope extends Entity { init(w) { common(this).setup(); this.solid = 'ice'; this.ice = true; } }
class SolidDeath extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.death = true; } update(dt, w) { if (this.death) { const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), { x: p.x + 2, y: p.y + 2, w: p.w - 4, h: p.h - 4 })) { if (p.pound) { p.pound = false; p.squash = 0.25; w.particles.burst(p.cx, p.y + p.h, 'smoke', 6, {}); } else if (this.part.id === 'pokey' || this.part.id === 'spike_ball') p.hurt(); } } } }

/* 梯 / 藤 / 杆 */
class Ladder extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }
class Vine extends Entity { init(w) { common(this).setup(); this.solid = 'none'; this.growT = 0; }
  update(dt, w) {
    this.t += dt;
    if (this.p.grow && this.growT < 1) { this.growT = Math.min(1, this.growT + dt * 0.6); this.h = this.py0 + 20; this.y = this.y0 - (this.p.grow - 1) * 0; }
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb()) && (p.faceDir === 2 || p.faceDir === 6) && Math.abs(p.cx - this.cx) < 12) p.climb = this;
  }
}
class Pole extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }

/* 水管 */
class Pipe extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.enter = 0; this._inP = null; }
  update(dt, w) {
    const p = w.player; if (!p || p.dead) return;
    const r = this.aabb();
    const inside = p.cx > r.x + 3 && p.cx < r.x + r.w - 3 && p.y + p.h > r.y + 4 && p.y + p.h < r.y + r.h;
    const down = w.input ? (w.input.actions.down || w.input.axis.y > 0.4) : false;
    const up = w.input ? (w.input.actions.up || w.input.axis.y < -0.4) : false;
    const dir = this.dir;
    if (dir === 0 || dir === 8) {
      if (inside && down && !this._inP) {
        this._inP = p; w._inPipe = 0.5; p.x = this.cx - p.w / 2; p.vx = 0; p.vy = 60;
        setTimeout(() => { const d = (w.connections || []).find((c) => (c.a === this.ref.id || c.b === this.ref.id)); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.y - p.h; } } w._inPipe = 0; this._inP = null; }, 480);
      }
    } else if (dir === 4) {
      if (AABB.hit(r, p.aabb()) && up && p.ground && !this._inP) {
        this._inP = p; w._inPipe = 0.5; p.y = r.y - p.h; p.vy = -60; p.x = this.cx - p.w / 2; p.vx = 0;
        setTimeout(() => { const d = (w.connections || []).find((c) => (c.a === this.ref.id || c.b === this.ref.id)); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.y - p.h + 4; p.vy = -180; } } w._inPipe = 0; this._inP = null; }, 480);
      }
    }
  }
}
class PipeH extends Pipe { }
class PipeCannon extends Pipe {
  update(dt, w) { super.update(dt, w); this.t += dt; const iv = this.p.interval || 1.5; if (this.t > iv) { this.t = 0; const b = make('bullet_bill', this.cx / G - 0.5, this.py0, { d: this.dir }); if (b) { b.x = this.cx; b.y = this.y + 4; w.spawn(b); } } }
}

/* 音符块（跳台） */
class NoteLift extends Entity {
  init(w) { common(this).setup(); this.solid = 'semi'; this.phase = (this.p.loop ? 0 : (this.py0 % 2) * Math.PI); this.baseY = this.y; }
  update(dt, w) {
    if (this.p.loop) { this.phase = (this.phase + dt * 2.2) % 1; this.y = this.y0 - Math.sin(this.phase * Math.PI) * H(this) * 1.6; }
    else this.y = this.y0 - (Math.sin(w.time * 2 + this.px0) > 0 ? H(this) * 0.8 : 0);
  }
}

/* ========== 机关 ========== */
class QBlock extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.used = 0; this.bump = 0; this.coinN = this.p.count || 1; }
  update(dt, w) { if (this.bump > 0) { this.bump -= dt; this.y = this.y0 - Math.max(0, this.bump) * 120; } }
  onHit(p, w, fromBelow) {
    if (this.bump > 0) return;
    this.bump = 0.12; w.particles.burst(this.cx, this.y, 'coin', 3, {});
    const c = (this.p.content || 'coin');
    if (this.part.id === 'coin_q' || c === 'coin') { w.addCoin(1); w.texts.add(this.cx, this.y - 10, '+1', '#FFD23F'); }
    else if (c === 'mushroom' || c === 'fire' || c === 'leaf' || c === 'prop' || c === 'acorn' || c === 'oneup' || c === 'star') {
      const it = make('powerup', this.px, this.py - 1, { d: 2, p: { kind: c } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); }
    }
    else if (c === 'spring') { const it = make('spring', this.px, this.py - 1, {}); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); } }
  }
}
class Brick extends QBlock {
  onHit(p, w, fromBelow) {
    if (this.bump > 0) return;
    if (this.part.id === 'brick') {
      if (p.form === 'small') { this.bump = 0.1; w.particles.burst(this.cx, this.cy, 'brick', 4, {}); return; }
      if (this.p.content && this.p.content !== 'coin') { this.dead = true; w.particles.burst(this.cx, this.cy, 'brick', 8, {}); const it = make('powerup', this.px, this.py, { p: { kind: this.p.content } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y; w.spawn(it); } return; }
      if (p.form === 'big' && !p.invuln && p.star <= 0) { p.h = G * 0.95 * 0.62; p.crouch = true; }
      this.bump = 0.1; w.particles.burst(this.cx, this.cy, 'brick', 4, {}); w.addCoin(0); return;
    }
    super.onHit(p, w, fromBelow);
  }
}
class HiddenBlock extends QBlock { init(w) { super.init(w); this.hidden = !this.p.startRed; this.solid = this.hidden ? 'none' : 'solid'; this.active = !this.hidden; }
  update(dt, w) { if (this.hidden) { const p = w.player; if (p && AABB.hit(this.aabb(), { x: p.x, y: p.y - 4, w: p.w, h: p.h + 8 })) { this.hidden = false; this.solid = 'solid'; this.active = true; this.bump = 0.12; w.particles.burst(this.cx, this.cy, 'smoke', 5, {}); } } else super.update(dt, w); }
}
class MusicBlock extends QBlock { }
class SwingBlock extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt, w) { this.a += dt * (this.p.spd || 1.4); this.x = this.x0 + Math.sin(this.a) * (this.p.amp || 2) * G; this.y = this.y0 + Math.sin(this.a * 2) * 0.5 * G; } }
class DryBlock extends Brick { }
class LiftV extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = this.p.phase || 0; this.on0 = true; this.carry = null; }
  pathY(t) { const len = this.p.len || 3; return this.y0 + Math.sin(t) * len * G * 0.5; }
  update(dt, w) {
    const spd = (this.p.spd || 1) * (this.p.sync ? 1.4 : 1);
    if (this.p.trigger === 'step') { const p = w.player; if (p && p.ground && Math.abs(p.cx - this.cx) < W(this) && Math.abs(p.y + p.h - this.y) < 6) this.on0 = !this.on0 === false || true; }
    if (this.p.trigger === 'switch') { if (this.ch(w) === false) { return; } }
    if (this.p.wait) { }
    this.a += dt * spd;
    const ny = this.y0 - (Math.sin(this.a) * 0.5 + 0.5) * (this.p.len || 3) * G;
    const dy = ny - this.y; this.y = ny;
    const p = w.player;
    if (p && p.ground && Math.abs(p.cx - this.cx) < W(this) / 2 + 4 && Math.abs(p.y + p.h - (this.y)) < 8) { p.y += dy; }
  }
  onPlayerStand(p, w) { }
}
class LiftH extends LiftV {
  update(dt, w) {
    const spd = (this.p.spd || 1);
    if (this.p.trigger === 'switch' && this.ch(w) === false) return;
    this.a = (this.a + dt * spd) % 1;
    const t = this.a < 0.5 ? this.a * 2 : (1 - this.a) * 2;
    const nx = this.x0 + (this.p.dir === 6 ? -1 : 1) * (t - 0.5) * 2 * (this.p.len || 3) * G * 0.5;
    const dx = nx - this.x; this.x = nx;
    const p = w.player;
    if (p && p.ground && p.groundE === this) { p.x += dx; }
  }
}
class LiftCircle extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt, w) { this.a += dt * (this.p.spd || 1) * (this.dir === 6 ? -1 : 1); const r = (this.p.r || 2) * G; this.x = this.x0 + Math.cos(this.a) * r; this.y = this.y0 + Math.sin(this.a) * r * 0.6; } }
class LiftTrack extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0;
    this.pts = (w.paths || []).find((p) => p.kind === 'move' && (p.id === this.p.path || p.name === this.p.path));
  }
  update(dt, w) {
    if (!this.pts || !this.pts.points || !this.pts.points.length) return;
    const dur = this.pts.dur || 4;
    this.a = (this.a + dt / dur) % 1;
    const s = this.a * (this.pts.points.length - 1); const i = Math.floor(s); const f = s - i;
    const A = this.pts.points[i], B = this.pts.points[Math.min(i + 1, this.pts.points.length - 1)];
    const nx = (A.x + (B.x - A.x) * f) * G, ny = (A.y + (B.y - A.y) * f) * G;
    const dx = nx - this.x, dy = ny - this.y; this.x = nx; this.y = ny;
    const p = w.player; if (p && p.groundE === this) { p.x += dx; p.y += dy; }
  }
}
class LiftDrop extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.t0 = null; this.dy = 0; }
  update(dt, w) {
    const p = w.player;
    if (this.t0 === null) { if (p && p.groundE === this) this.t0 = 0; return; }
    this.t0 += dt; if (this.t0 < (this.p.delay || 0.4)) return;
    this.dy = Math.min(this.dy + 380 * dt, 420); this.y += this.dy * dt;
    if (p && p.groundE === this) p.y += this.dy * dt;
    if (this.y > this.y0 + (this.p.dur || 3) * G) { this.y = this.y0; this.dy = 0; this.t0 = null; }
  }
}
class LiftOneWay extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class ScaleLift extends LiftV { }
class Spring extends Entity { init(w) { common(this).setup(); this.squash = 0; }
  onPlayerStand(p, w) { if (this.squash <= 0) { this.squash = 0.2; p.vy = -(this.p.power || 15) * G * 0.42; p.jumpHold = 0; p.ground = false; w.particles.burst(p.cx, p.y + p.h, 'smoke', 4, {}); } }
  update(dt) { if (this.squash > 0) this.squash -= dt; } }
class DashBlock extends Entity { init(w) { common(this).setup(); }
  onPlayerStand(p, w) { p.vx = this.dir === 6 ? -420 : 420; p.vy = Math.min(p.vy, 0); w.particles.burst(p.cx, p.y + p.h, 'star', 3, {}); } }
class Trampoline extends Spring { }
class Conveyor extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; }
  onPlayerStand(p, w) { p.x += (this.dir === 6 ? -1 : 1) * (this.p.spd || 60) * (1 / 60); } }
class MoverGround extends Conveyor { }
class CloudMover extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; this.a = 0; }
  update(dt) { this.a += dt; this.x = this.x0 + Math.sin(this.a * 0.7) * 20; } }
class Bridge extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.out = 0; }
  update(dt, w) { const p = w.player; const d = p ? Math.abs(p.cx - this.cx) : 99; this.out = d < W(this) ? Math.min(1, this.out + dt * 2) : Math.max(0, this.out - dt); this.y = this.y0 + this.out * H(this) * 1.2; } }
class Seesaw extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.ang = 0; }
  update(dt, w) { const p = w.player; let t = 0; if (p && Math.abs(p.cx - this.cx) < W(this) / 2 && p.y + p.h > this.y - 20 && p.y + p.h < this.y + 30) t = (p.cx - this.cx) / (W(this) / 2); this.ang = moveToward(this.ang, t * 0.3, dt); this.y = this.y0 + Math.sin(this.ang) * 8; } }
class Gear extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0; }
  update(dt) { this.a += dt * (this.dir === 6 ? -1 : 1) * (this.p.spd || 1); } }
class Fan extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) {
    this.a += dt * 6; const p = w.player; if (!p || p.dead) return;
    const r = this.aabb(); const zone = { x: r.x, y: r.y - 6 * G, w: r.w, h: 6 * G };
    if (this.dir === 8 || this.dir === 0) { if (AABB.hit(zone, p.aabb())) { if (this.dir === 8) p.vy = moveToward(p.vy, -240, 500 * (1 / 60)); else p.vy = moveToward(p.vy, 200, 300 * (1 / 60)); } }
  } }
class WaterStream extends Fan { }
class MoverGround2 extends Conveyor { }

/* 门 / 钥匙 / P开关 */
class Door extends Entity { init(w) { common(this).setup(); this.open = 0; }
  update(dt) { if (this.open > 0) this.open -= dt; }
  onPlayerTouch(p, w) { if (this.open > 0) return; if ((this.p.text || '') && w.lastText !== this.p.text) { w.hud && (w.hud.note = this.p.text); w.lastText = this.p.text; } } }
class KeyDoor extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.open = 0; }
  update(dt, w) { if (this.open > 0) { this.open -= dt; if (this.open <= 0) this.dead = true; } }
  onPlayerTouch(p, w) {
    if (this.open > 0) return;
    const need = this.p.need || 1;
    if (w.keys >= need) { w.keys -= need; this.open = 0.4; w.particles.burst(this.cx, this.cy, 'coin', 6, {}); w.texts.add(this.cx, this.y - 10, '开门!', '#FFD23F'); }
    else w.texts.add(this.cx, this.y - 10, '需要钥匙 ' + w.keys + '/' + need, '#F66');
  } }
class Key extends Entity { init(w) { common(this).setup(); this.bob = 0; }
  update(dt, w) { this.bob += dt * 3; this.y = this.y0 + Math.sin(this.bob) * 3; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; w.keys = (w.keys || 0) + 1; w.texts.add(this.cx, this.y - 10, '钥匙 ' + w.keys, '#FFD23F'); w.particles.burst(this.cx, this.cy, 'coin', 6, {}); } } }
class PDoor extends KeyDoor { }
class PSwitch extends Entity {
  init(w) { common(this).setup(); this.t0 = -1; this.dur = this.p.dur || 8; }
  onHit(p, w, fb) { this.activate(w); }
  onPlayerStand(p, w) { this.activate(w); }
  onPowerHit(w) { this.activate(w); }
  activate(w) {
    if (this.t0 >= 0) return; this.t0 = 0; this.down = true; this.squash = 0.3;
    w.pSwitchAll(this.p.kind || 'default', true); w.particles.burst(this.cx, this.cy, 'star', 10, {});
  }
  update(dt, w) {
    if (this.squash > 0) this.squash -= dt;
    if (this.t0 >= 0) { this.t0 += dt; if (this.t0 > this.dur) { this.t0 = -1; this.down = false; w.pSwitchAll(this.p.kind || 'default', false); } }
  }
}

/* 危险物 */
const hurtPlayer = (p, w) => { if (p.star > 0) { } else p.hurt(); };
class Spike extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { if (p.pound) { p.hurt(); } else p.hurt(); } }
class Burner extends Entity { init(w) { common(this).setup(); this.a = this.p.phase || 0; this.on = true; }
  update(dt, w) {
    this.a += dt * (this.p.spd || 1) * 2.2;
    const cyc = Math.sin(this.a);
    this.on = cyc > 0; this.h = this.on ? (this.p.h || 2) : 0.2;
    const p = w.player; if (this.on && p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else p.hurt(); }
  } }
class BurnerRot extends Burner { update(dt, w) { super.update(dt, w); this.ang = ((this.ang || 0) + dt * 60) % 360; } }
class FireBar extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) {
    this.a = (this.a + dt * (this.p.spd || 1) * 90) % 360;
    const p = w.player; if (!p || p.dead) return;
    const n = this.p.len || 3; const cx = this.cx, cy = this.cy;
    const rad = (a) => a * Math.PI / 180;
    for (let i = 1; i <= n; i++) {
      const rr = i * 0.85 * G; const a = rad(this.a + (this.dir === 6 ? 180 : 0));
      const fx = cx + Math.cos(a) * rr, fy = cy + Math.sin(a) * rr;
      if (Math.abs(fx - p.cx) < 9 && Math.abs(fy - p.cy) < 11) { if (p.star > 0) this.dead = true; else p.hurt(); }
    }
  } }
class FlameColumn extends Burner { }
class Lava extends Entity { init(w) { common(this).setup(); this.solid = 'none'; this.b = 0; }
  update(dt, w) { this.b += dt * 2; const p = w.player; if (!p || p.dead) return; const r = this.aabb(); const pp = { x: p.x + 3, y: p.y + 4, w: p.w - 6, h: p.h - 6 }; if (AABB.hit(r, pp)) { if (p.star > 0) { } else if (p.pound && this.part.id !== 'lava') { p.pound = false; p.squash = 0.2; } else p.hurt(); } } }
class Poison extends Lava { }
class Water extends Entity { init(w) { common(this).setup(); this.solid = 'none'; } }
class Quicksand extends Lava { }
class Cannon extends Entity { init(w) { common(this).setup(); this.t = this.p.delay || 1; }
  update(dt, w) { this.t -= dt; if (this.t <= 0) { this.t = this.p.interval || 2; const b = make(this.p.kind === 'banzai' ? 'banzai_bill' : 'bullet_bill', this.px, this.py, { d: this.dir }); if (b) { b.x = this.cx; b.y = this.cy; w.spawn(b); } } } }
class BillLauncher extends Entity { init(w) { common(this).setup(); } }
class BillGen extends Entity { init(w) { common(this).setup(); this.t = 1; }
  update(dt, w) { this.t -= dt; if (this.t <= 0) { this.t = this.p.interval || 2.5; w.spawn(make('bullet_bill', this.px, this.py, { d: this.dir })); } } }
class ChainChomp extends Entity {
  init(w) { common(this).setup(); this.a = 0; this.x2 = this.cx; this.y2 = this.cy; }
  update(dt, w) {
    this.a += dt * 2; const L = (this.p.len || 3) * G;
    const p = w.player; const ang = Math.atan2(p.cy - this.cy, p.cx - this.cx);
    const pull = Math.sin(this.a) * 1.6;
    this.x2 = this.x0 + Math.cos(ang) * L * (0.4 + 0.6 * Math.abs(Math.sin(this.a * 0.7)));
    this.y2 = this.y0 + Math.sin(ang) * L * 0.4;
    this.x = this.cx + (this.x2 - this.cx) * 0.1; this.y = this.cy + (this.y2 - this.cy) * 0.1;
    if (AABB.hit(this.aabb(), w.player.aabb())) w.player.hurt();
  }
}
class SwingVine extends Entity { init(w) { common(this).setup(); this.a = Math.PI / 4; }
  update(dt, w) { this.a += dt * (this.p.spd || 1) * Math.cos(w.time) * 0.02; this.a = this.a % (Math.PI * 2); const L = (this.p.len || 3) * G; this.x = this.x0 + Math.sin(this.a) * L; this.y = this.y0 + Math.cos(this.a) * L; } }
class Rope extends SwingVine { }
class Track extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; } }
class Minecart extends Entity { init(w) { common(this).setup(); this.a = 0; this.solid = 'solid'; }
  update(dt, w) { this.a += dt * (this.p.spd || 1); this.x = this.x0 + Math.sin(this.a) * (this.p.len || 4) * G; const p = w.player; if (p && p.groundE === this) p.x += (this.x - this._lx || 0); this._lx = this.x; } }
class SnakeBlock extends Entity {
  init(w) { common(this).setup(); this.solid = 'solid'; this.a = 0;
    this.pts = (w.paths || []).find((p) => p.kind === 'move' && (p.id === this.p.path || p.name === this.p.path)); }
  update(dt, w) {
    if (!this.pts || !this.pts.points) return;
    const dur = this.pts.dur || 5; this.a = (this.a + dt / dur) % 1;
    const s = this.a * (this.pts.points.length - 1); const i = Math.floor(s); const f = s - i;
    const A = this.pts.points[i], B = this.pts.points[Math.min(i + 1, this.pts.points.length - 1)];
    const nx = (A.x + (B.x - A.x) * f) * G, ny = (A.y + (B.y - A.y) * f) * G;
    const dx = nx - this.x, dy = ny - this.y; this.x = nx; this.y = ny;
    const p = w.player; if (p && p.groundE === this) { p.x += dx; p.y += dy; }
  }
}
class Crate extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.vy = 0; this.hp = this.p.dur || 1; }
  update(dt, w) { if (this.y > (w.height + 2) * G) this.dead = true; }
  onHit(p, w, fb) { if (--this.hp <= 0) { this.dead = true; w.particles.burst(this.cx, this.cy, 'brick', 5, {}); } } }
class QCrate extends Crate { init(w) { super.init(w); }
  onHit(p, w, fb) { w.addCoin(1); w.particles.burst(this.cx, this.cy, 'coin', 3, {}); super.onHit(p, w, fb); } }
class SkullBox extends Crate { }
class DashRing extends Entity { init(w) { common(this).setup(); this.t = 0; }
  update(dt, w) { this.t += dt; const p = w.player; if (p && !p.dead && Math.abs(p.cx - this.cx) < 12 && Math.abs(p.cy - this.cy) < 12) { p.vx = this.dir === 6 ? -520 : 520; p.vy = Math.min(p.vy, -30); this.dead = true; w.particles.burst(this.cx, this.cy, 'star', 6, {}); } } }
class WarpBox extends Entity { init(w) { common(this).setup(); this.cd = 0; }
  update(dt, w) { if (this.cd > 0) this.cd -= dt; const p = w.player; if (p && !p.dead && this.cd <= 0 && AABB.hit(this.aabb(), p.aabb())) {
    const d = (w.connections || []).find((c) => c.a === this.ref.id || c.b === this.ref.id);
    if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.cy - p.h / 2; o.cd = 0.8; this.cd = 0.8; w.particles.burst(p.cx, p.cy, 'sparkle', 6, {}); } } } } }
class ClearPipe extends Pipe { }
class IceCube extends Crate { init(w) { common(this).setup(); this.solid = 'solid'; this.fric = 0.2; } }
class OnOffSwitch extends PSwitch { }
class OnOffBlock extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; }
  update(dt, w) { this.active = w.channel(this.p.grp || 'onoff'); this.solid = this.active ? 'solid' : 'none'; } }
class Twister extends Fan { }
class Geyser extends Burner { }
class Bubble extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt) { this.a += dt; this.y = this.y0 + Math.sin(this.a) * 10; } }
class WaterCtrl extends Entity { init(w) { common(this).setup(); this.t = 0; this.dirN = 1; }
  update(dt, w) {
    this.t += dt * (this.p.spd || 1) * this.dirN;
    const rg = w.regionAt ? w.regionAt(this.px, this.py) : null;
    if (rg && rg.water) { const k = (Math.sin(this.t) * 0.5 + 0.5); rg.water.top = (rg.water.baseTop !== undefined ? rg.water.baseTop : (rg.water.baseTop = rg.water.top)) - k * (this.p.len || 2); }
  } }
class LakituCloud extends Entity { init(w) { common(this).setup(); this.solid = 'semi'; this.a = 0; }
  update(dt) { this.a += dt; this.y = this.y0 + Math.sin(this.a) * 6; } }
class ThrowCloud extends LakituCloud { }
class Snowball extends Entity { init(w) { common(this).setup(); this.vx = (this.dir === 6 ? -1 : 1) * 90; this.vy = 0; }
  update(dt, w) { this.vy += 400 * dt; this.x += this.vx * dt; this.y += this.vy * dt; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else if (p.pound) { this.dead = true; p.vy = -200; } else p.hurt(); } } }
class SnowBlock extends Crate { }
class NoteDoor extends KeyDoor { }
class LinkLock extends KeyDoor { }

/* ========== 道具 ========== */
class Coin extends Entity {
  init(w) { common(this).setup(); this.a = 0; this.bob = Math.random() * 6; }
  update(dt, w) { this.a += dt * 4; this.y = this.y0 + Math.sin(this.a) * 2.5;
    const p = w.player; if (p && !this.dead && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; w.addCoin(this.p.red ? 5 : 1); w.particles.burst(this.cx, this.cy, 'coin', 3, {}); } }
}
class CoinBlue extends Coin { init(w) { super.init(w); this.p.blue = 1; } }
class CoinRed extends Coin { init(w) { super.init(w); this.p.red = 1; } }
class CoinRing extends Entity {
  init(w) { common(this).setup(); this.got = 0; this.a = 0;
    const n = this.p.count || 5, R = (this.p.r || 2) * G; this.coins = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.coins.push({ x: this.cx + Math.cos(a) * R, y: this.cy + Math.sin(a) * R, got: false }); } }
  update(dt, w) {
    this.a += dt * 2; const p = w.player; if (!p) return;
    for (const c of this.coins) { if (c.got) continue; if (Math.abs(p.cx - c.x) < 12 && Math.abs(p.cy - c.y) < 14) { c.got = true; this.got++; w.addCoin(1); w.particles.burst(c.x, c.y, 'coin', 3, {}); w.texts.add(c.x, c.y - 8, this.got + '/' + this.coins.length, '#FFD23F'); } }
    if (this.p.sync && this.got >= this.coins.length) w.setChannel(this.p.grp, true);
  }
}
class CoinRun extends Entity {
  init(w) { common(this).setup(); this.n = this.p.count || 5; this.got = 0; this.t0 = null; this.live = true; }
  update(dt, w) {
    if (this.t0 !== null) { this.t0 -= dt; if (this.t0 <= 0) { this.live = false; this.dead = true; if (this.p.grp) w.setChannel(this.p.grp, false); } }
    const p = w.player; if (!p || !this.live) return;
    const i = this.got; const cx = this.x + (i + 0.5) * W(this) / this.n, cy = this.cy;
    if (this.got < this.n && Math.abs(p.cx - cx) < 12 && Math.abs(p.cy - cy) < 16) {
      this.got++; w.addCoin(1); w.texts.add(cx, cy - 8, this.got + '/' + this.n, '#FFD23F');
      if (this.got >= this.n) { if (this.p.grp) w.setChannel(this.p.grp, true); if (!this.p.keep) { this.t0 = this.p.dur || 6; } }
    }
  }
}
class Powerup extends Entity {
  init(w) { common(this).setup(); this.vx = 0; this.vy = 0; this.a = 0; this.t0 = 0; this.kind = this.p.kind || 'mushroom'; }
  update(dt, w) {
    this.a += dt * 4; this.t0 += dt;
    if (this.kind === 'mushroom' || this.kind === 'oneup' || this.kind === 'fire') {
      this.vy += 700 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      const r = { x: this.x, y: this.y, w: W(this), h: H(this) };
      for (const e of w.solids) {
        const s = e.solid; if (s === 'none' || s === 'semi' || s === 'note') continue;
        const rx = e.aabb(); if (!AABB.hit(r, rx)) continue;
        if (this.vy > 0 && r.y + r.h - rx.y < 16) { this.y = rx.y - r.h; this.vy = 0; this.vx = (this.dir === 6 ? -1 : 1) * 55; }
        else if (this.vx !== 0) { this.vx = -this.vx; this.x += this.vx * dt * 2; }
      }
    } else if (this.kind === 'leaf' || this.kind === 'feather' || this.kind === 'prop' || this.kind === 'acorn') {
      this.x += (this.dir === 6 ? -1 : 1) * 40 * dt; this.vy = Math.sin(this.t0 * 3) * 20; this.y += this.vy * dt;
    }
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; p.power(this.kind); }
    if (this.y > (w.height + 2) * G) this.dead = true;
  }
}
class PowerupBox extends Entity { init(w) { common(this).setup(); this.solid = 'solid'; this.bump = 0; }
  onHit(p, w, fb) { if (this.bump > 0) return; this.bump = 0.12;
    const it = make('powerup', this.px, this.py - 1, { p: { kind: this.p.content || 'mushroom' } }); if (it) { it.x = this.cx - it.w * G / 2; it.y = this.y - it.h * G; w.spawn(it); } }
  update(dt) { if (this.bump > 0) { this.bump -= dt; this.y = this.y0 - Math.max(0, this.bump) * 120; } } }
class OneUp extends Powerup { init(w) { super.init(w); this.kind = 'oneup'; } }
class YoshiEgg extends Entity { init(w) { common(this).setup(); }
  onHit(p, w, fb) { if (p.star <= 0) p.power('star'); this.dead = true; } }
class Yoshi extends Entity { init(w) { common(this).setup(); } }
class PSnake extends SnakeBlock { }
class Shoe extends Powerup { init(w) { super.init(w); this.kind = 'shoe'; } }
class Heart extends Entity { init(w) { common(this).setup(); this.a = 0; }
  update(dt, w) { this.a += dt * 3; const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { this.dead = true; p.lives++; w.texts.add(this.cx, this.y, '1UP', '#6F6'); } } }

/* ========== 敌人（通用行走/踩踏） ========== */
class Enemy extends Entity {
  init(w) { common(this).setup(); this.vx = (this.dir === 6 ? -1 : 1) * (this.p.spd || this.spd0 || 50); this.vy = 0; this.st = 0; this.deadT = 0; this.hp = this.hp0 || 1; this.turn = true; this.grav = 800; this.a = 0; }
  get spd0() { return 48; }
  update(dt, w) {
    this.a += dt * 6;
    if (this.st === 3) { this.deadT -= dt; this.y += 120 * dt; if (this.deadT <= 0) this.dead = true; return; }
    if (this.st === 2) { this.deadT -= dt; this.x += this.vx * dt * 0.2; if (this.deadT <= 0) this.st = 0; return; }
    this.vy += this.grav * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const r = this.aabb();
    let grounded = false;
    for (const e of w.solids) {
      const s = e.solid; if (s === 'none') continue;
      const rx = e.aabb();
      if (s === 'semi' || s === 'note') {
        if (this.vy >= 0 && r.y + r.h >= rx.y - 2 && r.y + r.h <= rx.y + 12 && r.x + r.w > rx.x + 2 && r.x < rx.x + rx.w - 2) { this.y = rx.y - r.h; this.vy = 0; grounded = true; r.y = this.y; }
        continue;
      }
      if (!AABB.hit(r, rx)) continue;
      const ox1 = rx.x + rx.w - r.x, ox2 = r.x + r.w - rx.x, oy1 = rx.y + rx.h - r.y, oy2 = r.y + r.h - rx.y;
      const m = Math.min(ox1, ox2, oy1, oy2);
      if (m === oy2) { this.y = rx.y - r.h; this.vy = 0; grounded = true; }
      else if (m === oy1) { this.y = rx.y + rx.h; this.vy = 0; }
      else if (this.turn) { this.vx = -this.vx; this.x += this.vx * dt * 2; }
      else this.x -= this.vx * dt;
      r.x = this.x; r.y = this.y;
    }
    if (grounded && this.turn && (!this._ledgeOk)) {
      let f = false; const yy = this.y + r.h + 4;
      for (const e of w.solids) { const s = e.solid; if (s === 'none' || s === 'semi' || s === 'note') continue; const rx = e.aabb(); const nx = this.vx > 0 ? r.x + r.w + 2 : r.x - 2; if (nx > rx.x && nx < rx.x + rx.w && yy > rx.y && yy < rx.y + rx.h) { f = true; break; } }
      if (!f) this.vx = -this.vx;
    }
    if (w.player && !w.player.dead) {
      const p = w.player;
      if (AABB.hit(r, p.aabb())) {
        if (p.star > 0) { this.st = 3; this.deadT = 0.4; w.addCoin(0); w.particles.burst(this.cx, this.cy, 'star', 5, {}); return; }
        const fromAbove = p.vy > 20 && p.y + p.h - this.y < 20;
        if (fromAbove && !this.noStamp) {
          if (this.hp0 && this.hp0 > 1 && this.shellTurn) { this.squashT = (this.squashT || 0) + 1; this.hp = (this.hp || this.hp0) - 1; p.vy = -260; if (this.hp <= 0) { this.st = 3; this.deadT = 0.4; } else this.st = 2 | 0, this.deadT = 1.2; w.texts.add(this.cx, this.y, '命中!', '#FFD23F'); }
          else { this.st = 3; this.deadT = 0.4; p.vy = -320; p.squash = 0.15; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); }
        } else if (p.pound) { this.st = 3; this.deadT = 0.4; p.vy = -200; }
        else if (p.spin > 0 || p.tailT > 0) { this.st = 3; this.deadT = 0.4; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); }
        else p.hurt();
      }
    }
    if (this.y > (w.height + 2) * G) this.dead = true;
    if (this.x < -4 * G || this.x > (w.width + 3) * G) this.active = Math.abs(this.x - this.x0) < 30 * G;
  }
  onPowerHit(w) { if (this.st === 0) { this.st = 3; this.deadT = 0.3; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); } }
}
class Goomba extends Enemy { get spd0() { return 42; } }
class GoombaBig extends Enemy { get spd0() { return 34; } init(w) { super.init(w); this.hp = 3; this.shellTurn = true; } }
class Koopa extends Enemy { get spd0() { return 46; } init(w) { super.init(w); this.hp = 1; } }
class KoopaRed extends Koopa { }
class KoopaSpiny extends Enemy { get spd0() { return 40; } }
class Shell extends Enemy {
  get spd0() { return 300; }
  init(w) { super.init(w); this.turn = true; this.vx = (this.dir === 6 ? -1 : 1) * (this.p.kick ? 320 : 0); this.wait = !this.p.kick; }
  update(dt, w) {
    if (this.wait) {
      this.vy += 800 * dt; this.y += this.vy * dt;
      const p = w.player;
      if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) {
        if (p.crouch || Math.abs(p.vx) > 10) { this.wait = false; this.vx = p.dirSign * 320; p.vx = -p.dirSign * 60; }
        else if (p.star > 0) { this.dead = true; }
      }
      this.groundSnap(w); return;
    }
    super.update(dt, w);
  }
  groundSnap(w) { const r = this.aabb(); for (const e of w.solids) { const s = e.solid; if (s === 'none' || s === 'semi') continue; const rx = e.aabb(); if (AABB.hit(r, rx) && this.vy >= 0 && r.y + r.h >= rx.y - 4 && r.y + r.h <= rx.y + 14) { this.y = rx.y - r.h; this.vy = 0; } } }
}
class Bobomb extends Enemy { get spd0() { return 36; } }
class BulletBill extends Enemy { get spd0() { return 150; } init(w) { super.init(w); this.turn = false; this.grav = 0; this.vy = 0; } }
class BanzaiBill extends BulletBill { get spd0() { return 210; } }
class Lakitu extends Enemy {
  get spd0() { return 40; }
  init(w) { super.init(w); this.grav = 0; this.t = 1; this.baseY = this.y; this.turn = false; this.vx = (this.dir === 6 ? -1 : 1) * 40; }
  update(dt, w) { this.y += Math.sin(w.time * 2 + this.px0) * 12 * dt; super.update(dt, w); this.t -= dt; if (this.t <= 0) { this.t = 2.2; const e = make('spiny_egg', this.px, this.py + 1, { d: this.dir }); e && w.spawn(e); } }
}
class SpinyEgg extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.turn = false; this.vy = -160; this.grav = 500; this.a = 0; }
  update(dt, w) { this.a += dt * 8; this.vy += this.grav * dt; this.y += this.vy * dt * 0.2; if (this.a > 0.4) { const s = make('koopa_spiny', this.px, this.py, { d: this.dir }); if (s) { s.x = this.x; s.y = this.y; w.spawn(s); } this.dead = true; } } }
class Blooper extends Enemy { get spd0() { return 36; } init(w) { super.init(w); this.grav = 0; this.baseY = this.y; this.a = Math.random() * 6; } update(dt, w) { this.a += dt * 1.5; this.y = this.baseY + Math.sin(this.a) * 12; super.update(dt, w); } }
class CheepCheep extends Enemy { get spd0() { return 46; } init(w) { super.init(w); this.grav = 0; this.vy = Math.sin(this.px0) * 20; } }
class CheepCheepBig extends CheepCheep { }
class PorcuPuffer extends CheepCheep { }
class FishBone extends Enemy { init(w) { super.init(w); this.turn = false; this.grav = 0; this.noStamp = true; } }
class FishBoneBig extends FishBone { }
class Piranha extends Enemy {
  get spd0() { return 0; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.t = Math.random() * 2; this.baseY = this.y; this.H = (this.p.len || 3) * G; this.noStamp = true; this.up = 0; }
  update(dt, w) {
    this.t += dt * (this.p.spd || 1);
    const cyc = Math.sin(this.t * 1.6);
    this.y = this.baseY - Math.max(0, cyc) * this.H;
    this.h = Math.max(0.4, this.py0 + 1 - this.py - (this.y / G - this.py));
    const p = w.player; if (p && !p.dead && AABB.hit(this.aabb(), p.aabb())) { if (p.star > 0) this.dead = true; else if (p.pound && cyc < 0.3) { p.pound = false; p.squash = 0.2; } else p.hurt(); }
  }
}
class PiranhaPipe extends Piranha { }
class FirePiranha extends Piranha {
  init(w) { super.init(w); this.ft = 1; }
  update(dt, w) { super.update(dt, w); if (this.y < this.baseY - 4) { this.ft -= dt; if (this.ft <= 0) { this.ft = 2; const f = make('flame_column', this.px, this.py - 1, { d: this.dir }); if (f) { f.x = this.cx; f.y = this.y; w.spawn(f); } } } }
}
class PiranhaSun extends Piranha { }
class PiranhaCreeper extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseY = this.y; this.noStamp = true; }
  update(dt, w) { this.a += dt * 2; this.y = this.baseY + Math.sin(this.a) * 4; super.update(dt, w); } }
class HammerBro extends Enemy {
  get spd0() { return 30; }
  init(w) { super.init(w); this.t = 1; this.hp0 = 1; }
  update(dt, w) { super.update(dt, w); if (this.st !== 0) return; this.t -= dt; if (this.t <= 0) { this.t = 1.6; const h = make('snowball', this.px, this.py, { d: this.dir }); if (h) { h.x = this.cx; h.y = this.cy; h.vx = this.dir === 6 ? -140 : 140; h.vy = -160; w.spawn(h); } } }
}
class BoomerangBro extends HammerBro { }
class FireBro extends HammerBro { }
class SledgeBro extends HammerBro { }
class BuzzyBeetle extends Enemy { get spd0() { return 34; } }
class SpikeTop extends BuzzyBeetle { }
class SnowBuzzy extends BuzzyBeetle { }
class DryBones extends Enemy {
  get spd0() { return 36; }
  init(w) { super.init(w); this.hp0 = 2; this.rt = 0; }
  update(dt, w) {
    if (this.st === 3 && this.hp0 === 2) { this.st = 4; this.deadT = 4; this.rt = 0; return; }
    if (this.st === 4) { this.deadT -= dt; this.rt -= dt; this.y += 0; if (this.deadT <= 0) { this.st = 0; this.deadT = 0.4; this.hp = 2; } return; }
    super.update(dt, w);
  }
}
class DryBonesBig extends DryBones { init(w) { super.init(w); this.hp0 = 4; } }
class BonePiranha extends Piranha { }
class BoneFish extends Enemy { init(w) { super.init(w); this.grav = 0; this.turn = false; } }
class BoneGoomba extends Goomba { }
class Thwomp extends Enemy {
  get spd0() { return 0; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.baseY = this.y; this.st0 = 0; this.noStamp = true; }
  update(dt, w) {
    const p = w.player; const near = p && Math.abs(p.cx - this.cx) < 26 && p.y > this.y;
    if (this.st0 === 0) { if (near) this.st0 = 1; this.y = moveToward(this.y, this.baseY, 200 * dt); }
    else if (this.st0 === 1) { this.y += 420 * dt; if (this.y > this.baseY + (this.p.len || 4) * G) { this.st0 = 0; w.shake && w.shake(3); w.particles.burst(this.cx, this.y + H(this), 'smoke', 5, {}); } }
    if (p && !p.dead) {
      const r = this.aabb();
      if (AABB.hit(r, p.aabb())) {
        if (this.st0 === 1 && p.y + p.h < this.y + 10) { if (p.star > 0) this.dead = true; else if (p.pound) { p.pound = false; p.squash = 0.2; } else p.hurt(); }
        else if (p.pound && this.st0 === 1) { }
        else if (p.star > 0) this.dead = true;
        else p.hurt();
      }
    }
  }
  onPowerHit(w) { }
}
class Whomp extends Thwomp { }
class MontyMole extends Enemy { get spd0() { return 30; } }
class Anty extends MontyMole { }
class Goombrat extends Goomba { }
class Goombud extends Goomba { }
class Swoop extends Enemy { get spd0() { return 55; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseY = this.y; } update(dt, w) { this.a += dt * 3; this.x += this.vx * dt; this.y = this.baseY + Math.sin(this.a) * 20; super.update(dt, w); } }
class Boo extends Enemy {
  get spd0() { return 26; }
  init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = Math.random() * 6; this.faceP = false; }
  update(dt, w) {
    const p = w.player; this.a += dt * 2;
    if (p && !p.dead) { const dx = p.cx - this.cx, dy = p.cy - this.cy; const d = Math.hypot(dx, dy);
      if (p.faceDir === 6 && dx < -4) this.faceP = true; else if (p.faceDir === 2 && dx > 4) this.faceP = true; else this.faceP = false;
      if (d > 4) { this.x += dx / d * (this.faceP ? 12 : 46) * dt; this.y += dy / d * (this.faceP ? 8 : 40) * dt; }
    }
    this.y += Math.sin(this.a) * 6 * dt;
    if (p && AABB.hit(this.aabb(), p.aabb())) {
      if (p.star > 0) { this.dead = true; return; }
      if (p.spin > 0 || p.tailT > 0 || p.pound) { this.dead = true; w.particles.burst(this.cx, this.cy, 'smoke', 4, {}); return; }
      if (p.invuln > 0) return;
      if (this.faceP) { p.hurt(); this.faceP = false; }
      else p.hurt();
    }
  }
}
class BigBoo extends Boo { get spd0() { return 20; } }
class Peepa extends Boo { }
class Isotherm extends Boo { }
class Podoboo extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.baseY = this.y; this.a = Math.random() * 3; this.vy = 120; }
  update(dt, w) { this.a += dt * 2; this.y += this.vy * dt; if (this.y < this.baseY - 3 * G || this.y > this.baseY) this.vy = -this.vy; super.update(dt, w); } }
class LavaBubble extends Podoboo { }
class Wiggler extends Enemy { get spd0() { return 38; } init(w) { super.init(w); this.hp0 = 2; this.shellTurn = true; } }
class Crowber extends Swoop { }
class RockyWrench extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; this.a = 0; this.baseX = this.x; }
  update(dt, w) { this.a += dt * 2; this.x = this.baseX + Math.sin(this.a) * 20 * G * 0.1; super.update(dt, w); } }
class Skewer extends Enemy { get spd0() { return 0; } init(w) { super.init(w); this.grav = 0; this.turn = false; } }
class UproarPlant extends Piranha { }
class Flaptor extends Swoop { }
class HopKoopa extends Enemy { get spd0() { return 40; }
  update(dt, w) { if (this.ground && Math.random() < 0.02) this.vy = -220; super.update(dt, w); } }
class ParaKoopa extends HopKoopa { }
class Mechakoopa extends Enemy { get spd0() { return 34; } init(w) { super.init(w); this.t = 2; }
  update(dt, w) { super.update(dt, w); if (this.st === 0) { this.t -= dt; if (this.t <= 0) { this.t = 2.4; this.vy = -180; } } } }
class Bully extends Enemy { get spd0() { return 30; } init(w) { super.init(w); this.grav = 0; this.noStamp = true; } update(dt, w) { this.y += Math.sin(w.time * 3 + this.px0) * 10 * dt; super.update(dt, w); } }
class BigBully extends Bully { }
class Bumpty extends Enemy { get spd0() { return 26; } }
class CharginChuck extends Enemy { get spd0() { return 20; }
  update(dt, w) { const p = w.player; if (p && Math.abs(p.cy - this.cy) < 20 && ((p.faceDir === 2 && p.cx > this.cx) || (p.faceDir === 6 && p.cx < this.cx))) this.vx = Math.sign(p.cx - this.cx) * 220; super.update(dt, w); } }
class Cow extends Enemy { get spd0() { return 20; } }

/* 杂项 */
class Sign extends Entity { init(w) { common(this).setup(); this.t = 0; }
  onPlayerTouch(p, w) { if (this.p.text && w.lastText !== this.p.text) { w.hud && (w.hud.note = this.p.text); w.lastText = this.p.text; w.texts.add(this.cx, this.y - 12, this.p.text, '#FFF'); } } }
class Checkpoint extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { w.setCheckpoint(this); } }
class Goal extends Entity { init(w) { common(this).setup(); }
  onPlayerTouch(p, w) { if (w.state === 'play') { if (w.checkClearCond()) w.finish(true); } } }
class GoalTape extends Goal { }
class Start extends Entity { init(w) { common(this).setup(); } }
class Axe extends Entity { init(w) { common(this).setup(); this.dy = 0; }
  onPlayerTouch(p, w) { this.dy = 20; w.finish(true); } }
class TrackEnd extends Entity { init(w) { common(this).setup(); } }
class WarpArea extends Entity { init(w) { common(this).setup(); }
  update(dt, w) { const p = w.player; if (p && AABB.hit(this.aabb(), p.aabb())) { const d = (w.connections || []).find((c) => c.a === this.ref.id || c.b === this.ref.id); if (d) { const o = w.all().find((e) => e.ref && e.ref.id === (d.a === this.ref.id ? d.b : d.a)); if (o) { p.x = o.cx - p.w / 2; p.y = o.cy - p.h / 2; } } } } }
class Decor extends Entity { init(w) { common(this).setup(); this.solid = this.p.solid ? 'solid' : 'none'; } }

/* Boss */
class Bowser extends Enemy {
  get spd0() { return 22; }
  init(w) { super.init(w); this.hp0 = this.p.hp || 3; this.hp = this.hp0; this.t = 1.5; this.noStamp = true; this.shellTurn = true; }
  update(dt, w) {
    super.update(dt, w);
    if (this.st !== 0) return;
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 1.8;
      const f = make('flame_column', this.px, this.py, { d: this.dir });
      if (f) { f.x = this.cx + (this.dir === 6 ? -14 : 14); f.y = this.cy; w.spawn(f); }
    }
  }
}
class MechakoopaBoss extends Bowser { }
class BrickBowser extends Bowser { }
class Koopaling extends Bowser { }
class BowserJr extends Bowser { }
class BoomBoom extends Bowser { get spd0() { return 34; } }
class PomPom extends BoomBoom { }

/* ========== 注册表 ========== */
const MAP = {
  Ground, Slope, SlopeTop, SlopeHalf, SemiSolid, NoteBlock, Ice, IceSlope, SolidDeath,
  Ladder, Vine, Pole, Pipe, PipeH, PipeCannon, NoteLift,
  QBlock, Brick, HiddenBlock, MusicBlock, SwingBlock, DryBlock,
  LiftV, LiftH, LiftCircle, LiftTrack, LiftDrop, LiftOneWay, ScaleLift, Spring, DashBlock, Trampoline,
  Conveyor, MoverGround: Conveyor, CloudMover, Bridge, Seesaw, Gear, Fan, WaterStream, MoverGround2: Conveyor,
  Door, KeyDoor, PDoor, PSwitch, Burner, BurnerRot, FireBar, FlameColumn, Lava, Poison, Water, Quicksand,
  Cannon, BillLauncher, BillGen, ChainChomp, SwingVine, Rope, Track, Minecart, SnakeBlock, Crate, QCrate, SkullBox,
  DashRing, WarpBox, ClearPipe, IceCube, OnOffSwitch, OnOffBlock, Twister, Geyser, Bubble, WaterCtrl,
  LakituCloud, ThrowCloud, Snowball, SnowBlock, NoteDoor, LinkLock,
  Coin, CoinBlue, CoinRed, CoinRing, CoinRun, Powerup, PowerupBox, OneUp, YoshiEgg, Yoshi, PSnake, Shoe, Heart,
  Goomba, GoombaBig, Koopa, KoopaRed, KoopaSpiny, Shell, Bobomb, BulletBill, BanzaiBill, Lakitu, SpinyEgg,
  Blooper, CheepCheep, CheepCheepBig, PorcuPuffer, FishBone, FishBoneBig,
  Piranha, PiranhaPipe, FirePiranha, PiranhaSun, PiranhaCreeper,
  HammerBro, BoomerangBro, FireBro, SledgeBro, BuzzyBeetle, SpikeTop, SnowBuzzy,
  DryBones, DryBonesBig, BonePiranha, BoneFish, BoneGoomba,
  Thwomp, Whomp, MontyMole, Anty, Goombrat, Goombud, Swoop, Boo, BigBoo, Peepa, Isotherm, Podoboo, LavaBubble,
  Wiggler, Crowber, RockyWrench, Skewer, UproarPlant, Flaptor, HopKoopa, ParaKoopa, Mechakoopa,
  Bully, BigBully, Bumpty, CharginChuck, Cow,
  Sign, Checkpoint, Goal, GoalTape, Start, Axe, TrackEnd, WarpArea, Decor,
  Bowser, MechakoopaBoss, BrickBowser, Koopaling, BowserJr, BoomBoom, PomPom,
};
for (const k in MAP) register(k, MAP[k]);
module.exports = MAP;
module.exports._raw = RAW;
};
const __alias={};Object.keys(__M).forEach(function(k){__alias[k]=1;var s=k.replace(/^js\//,"");if(s&&!__alias[s])__alias[s]=k;});
window.__modRequire=function(k){const a=__alias[k]||__alias['js/'+k]||k;return __r(a);};
__r("js/ui/boot");window.__modRequire=__r;})();