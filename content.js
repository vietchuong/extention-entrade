// ===== Entrade Auto Fill - Always-Visible Compact Panel =====
(function () {
  'use strict';

  const state = {
    activationSelector: null,
    orderSelector: null,
    volumeSelector: null,
    offsetActivation: 0.1,
    offsetOrder: 0.3,
    volume: 2,
    minimized: false,
  };

  // --- Unique CSS selector ---
  function getSelector(el) {
    if (el.id) return `#${CSS.escape(el.id)}`;
    const path = [];
    let cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      let s = cur.tagName.toLowerCase();
      if (cur.id) { path.unshift(`#${CSS.escape(cur.id)}`); break; }
      const parent = cur.parentElement;
      if (parent) {
        const sibs = Array.from(parent.children).filter(c => c.tagName === cur.tagName);
        if (sibs.length > 1) s += `:nth-of-type(${sibs.indexOf(cur) + 1})`;
      }
      path.unshift(s);
      cur = cur.parentElement;
    }
    return path.join(' > ');
  }

  // --- Toast ---
  function toast(msg, type = 'success') {
    const old = document.querySelector('.eaf-toast');
    if (old) old.remove();
    const t = document.createElement('div');
    t.className = `eaf-toast ${type}`;
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 250); }, 2200);
  }

  // --- Set value (React-compatible) ---
  function fillValue(el, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(el, value); else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
    el.dispatchEvent(new Event('focus', { bubbles: true }));
    setTimeout(() => el.dispatchEvent(new Event('blur', { bubbles: true })), 50);
  }

  // --- Storage ---
  function load() {
    return new Promise(r => {
      chrome.storage.local.get(
        ['activationSelector', 'orderSelector', 'volumeSelector', 'offsetActivation', 'offsetOrder', 'volume', 'minimized', 'posX', 'posY'],
        d => {
          if (d.activationSelector) state.activationSelector = d.activationSelector;
          if (d.orderSelector) state.orderSelector = d.orderSelector;
          if (d.volumeSelector) state.volumeSelector = d.volumeSelector;
          if (d.offsetActivation !== undefined) state.offsetActivation = d.offsetActivation;
          if (d.offsetOrder !== undefined) state.offsetOrder = d.offsetOrder;
          if (d.volume !== undefined) state.volume = d.volume;
          if (d.minimized !== undefined) state.minimized = d.minimized;
          if (d.posX !== undefined) state.posX = d.posX;
          if (d.posY !== undefined) state.posY = d.posY;
          r();
        }
      );
    });
  }

  function save() {
    chrome.storage.local.set({
      activationSelector: state.activationSelector,
      orderSelector: state.orderSelector,
      volumeSelector: state.volumeSelector,
      offsetActivation: state.offsetActivation,
      offsetOrder: state.offsetOrder,
      volume: state.volume,
      minimized: state.minimized,
    });
  }

  function savePos(x, y) {
    chrome.storage.local.set({ posX: x, posY: y });
  }

  function roundTo(n, d) {
    const f = Math.pow(10, d);
    return Math.round(n * f) / f;
  }

  // --- Create UI ---
  function createUI() {
    const panel = document.createElement('div');
    panel.id = 'eaf-panel';

    // Restore position
    if (state.posX !== undefined && state.posY !== undefined) {
      panel.style.top = state.posY + 'px';
      panel.style.right = 'auto';
      panel.style.left = state.posX + 'px';
    }

    if (state.minimized) panel.classList.add('minimized');

    panel.innerHTML = `
      <div class="eaf-card">
        <div class="eaf-drag-bar" id="eaf-drag">
          <div class="eaf-drag-title">
            <svg viewBox="0 0 24 24"><path d="M13 3v6h8l-12 12v-6H1L13 3z"/></svg>
            Auto Fill
          </div>
          <div class="eaf-header-btns">
            <button class="eaf-hdr-btn" id="eaf-btn-min" title="Thu nhỏ/Mở rộng">−</button>
          </div>
        </div>
        <div class="eaf-body">
          <div class="eaf-tabs">
            <button class="eaf-tab active" data-tab="fill">⚡ Điền</button>
            <button class="eaf-tab" data-tab="config">⚙️ Cấu hình</button>
          </div>

          <!-- FILL -->
          <div class="eaf-section active" id="eaf-s-fill">
            <div class="eaf-grp">
              <label class="eaf-lbl">Giá</label>
              <input type="number" class="eaf-inp" id="eaf-price" placeholder="VD: 1960" step="0.1">
            </div>
            <div class="eaf-row">
              <div>
                <label class="eaf-lbl">+Kích hoạt</label>
                <input type="number" class="eaf-inp-sm" id="eaf-off-a" step="0.1">
              </div>
              <div>
                <label class="eaf-lbl">+Đặt lệnh</label>
                <input type="number" class="eaf-inp-sm" id="eaf-off-o" step="0.1">
              </div>
              <div>
                <label class="eaf-lbl">Khối lượng</label>
                <input type="number" class="eaf-inp-sm" id="eaf-vol" min="1" step="1">
              </div>
            </div>
          </div>

          <!-- CONFIG -->
          <div class="eaf-section" id="eaf-s-config">
            <div class="eaf-cfg-item">
              <label class="eaf-lbl">Ô Giá kích hoạt</label>
              <div class="eaf-cfg-status">
                <span class="eaf-dot" id="dot-a"></span>
                <span class="eaf-cfg-txt" id="txt-a">Chưa chọn</span>
              </div>
              <button class="eaf-btn-pick" id="pick-a">🎯 Chọn ô</button>
            </div>
            <div class="eaf-cfg-item">
              <label class="eaf-lbl">Ô Giá đặt lệnh</label>
              <div class="eaf-cfg-status">
                <span class="eaf-dot" id="dot-o"></span>
                <span class="eaf-cfg-txt" id="txt-o">Chưa chọn</span>
              </div>
              <button class="eaf-btn-pick" id="pick-o">🎯 Chọn ô</button>
            </div>
            <div class="eaf-cfg-item">
              <label class="eaf-lbl">Ô Khối lượng</label>
              <div class="eaf-cfg-status">
                <span class="eaf-dot" id="dot-v"></span>
                <span class="eaf-cfg-txt" id="txt-v">Chưa chọn</span>
              </div>
              <button class="eaf-btn-pick" id="pick-v">🎯 Chọn ô</button>
            </div>
            <button class="eaf-btn-reset" id="eaf-reset">🗑️ Xóa cấu hình</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(panel);
    setupEvents(panel);
    setupDrag(panel);
  }

  // --- Events ---
  function setupEvents(panel) {
    const tabs = panel.querySelectorAll('.eaf-tab');
    const price = panel.querySelector('#eaf-price');
    const offA = panel.querySelector('#eaf-off-a');
    const offO = panel.querySelector('#eaf-off-o');
    const vol = panel.querySelector('#eaf-vol');
    const minBtn = panel.querySelector('#eaf-btn-min');

    // Set initial values
    offA.value = state.offsetActivation;
    offO.value = state.offsetOrder;
    vol.value = state.volume;

    // Minimize toggle
    minBtn.addEventListener('click', () => {
      state.minimized = !state.minimized;
      panel.classList.toggle('minimized', state.minimized);
      minBtn.textContent = state.minimized ? '+' : '−';
      save();
    });
    if (state.minimized) minBtn.textContent = '+';

    // Tabs
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        panel.querySelectorAll('.eaf-section').forEach(s => s.classList.remove('active'));
        panel.querySelector(`#eaf-s-${tab.dataset.tab}`).classList.add('active');
      });
    });

    // Preview update
    const update = () => {
      const base = parseFloat(price.value);
      const oA = parseFloat(offA.value) || 0;
      const oO = parseFloat(offO.value) || 0;
      const v = parseInt(vol.value) || 2;

      state.offsetActivation = oA;
      state.offsetOrder = oO;
      state.volume = v;
    };

    price.addEventListener('input', update);
    offA.addEventListener('input', update);
    offO.addEventListener('input', update);
    vol.addEventListener('input', update);

    // Fill function
    const doFill = () => {
      const base = parseFloat(price.value);
      if (isNaN(base)) { toast('Nhập giá trước!', 'error'); return; }

      if (!state.activationSelector || !state.orderSelector || !state.volumeSelector) {
        toast('Cấu hình ô trước!', 'warning');
        tabs.forEach(t => t.classList.remove('active'));
        tabs[1].classList.add('active');
        panel.querySelectorAll('.eaf-section').forEach(s => s.classList.remove('active'));
        panel.querySelector('#eaf-s-config').classList.add('active');
        return;
      }

      const elA = document.querySelector(state.activationSelector);
      const elO = document.querySelector(state.orderSelector);
      const elV = document.querySelector(state.volumeSelector);

      if (!elA) { toast('Không thấy ô Kích hoạt!', 'error'); return; }
      if (!elO) { toast('Không thấy ô Đặt lệnh!', 'error'); return; }
      if (!elV) { toast('Không thấy ô Khối lượng!', 'error'); return; }

      const pA = roundTo(base + state.offsetActivation, 1);
      const pO = roundTo(base + state.offsetOrder, 1);

      fillValue(elA, pA.toFixed(1));
      fillValue(elO, pO.toFixed(1));
      fillValue(elV, String(state.volume));

      toast(`✅ ${pA.toFixed(1)} | ${pO.toFixed(1)} | KL ${state.volume}`);
      save();
    };

    // Enter key = fill immediately
    const onEnter = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        doFill();
      }
    };
    price.addEventListener('keydown', onEnter);
    offA.addEventListener('keydown', onEnter);
    offO.addEventListener('keydown', onEnter);
    vol.addEventListener('keydown', onEnter);

    // Config buttons
    panel.querySelector('#pick-a').addEventListener('click', () => startPick('activation'));
    panel.querySelector('#pick-o').addEventListener('click', () => startPick('order'));
    panel.querySelector('#pick-v').addEventListener('click', () => startPick('volume'));

    // Reset
    panel.querySelector('#eaf-reset').addEventListener('click', () => {
      state.activationSelector = null;
      state.orderSelector = null;
      state.volumeSelector = null;
      save();
      refreshConfig();
      toast('Đã xóa!', 'warning');
    });

    refreshConfig();
  }

  // --- Drag ---
  function setupDrag(panel) {
    const bar = panel.querySelector('#eaf-drag');
    let dragging = false, startX, startY, origX, origY;

    bar.addEventListener('mousedown', e => {
      if (e.target.closest('.eaf-hdr-btn')) return;
      dragging = true;
      panel.classList.add('dragging');
      const rect = panel.getBoundingClientRect();
      startX = e.clientX; startY = e.clientY;
      origX = rect.left; origY = rect.top;
      e.preventDefault();
    });

    document.addEventListener('mousemove', e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const newX = origX + dx;
      const newY = origY + dy;
      panel.style.left = newX + 'px';
      panel.style.top = newY + 'px';
      panel.style.right = 'auto';
    });

    document.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      panel.classList.remove('dragging');
      const rect = panel.getBoundingClientRect();
      savePos(rect.left, rect.top);
    });
  }

  // --- Config UI refresh ---
  function refreshConfig() {
    const items = [
      { sel: state.activationSelector, dot: '#dot-a', txt: '#txt-a' },
      { sel: state.orderSelector, dot: '#dot-o', txt: '#txt-o' },
      { sel: state.volumeSelector, dot: '#dot-v', txt: '#txt-v' },
    ];
    items.forEach(({ sel, dot, txt }) => {
      const d = document.querySelector(dot);
      const t = document.querySelector(txt);
      if (sel) {
        d.classList.add('ok');
        t.textContent = `✅ OK`;
      } else {
        d.classList.remove('ok');
        t.textContent = 'Chưa chọn';
      }
    });
  }

  // --- Element picker ---
  function startPick(type) {
    const labels = { activation: 'Giá kích hoạt', order: 'Giá đặt lệnh', volume: 'Khối lượng' };
    const btnIds = { activation: '#pick-a', order: '#pick-o', volume: '#pick-v' };
    const label = labels[type];
    const btn = document.querySelector(btnIds[type]);

    const overlay = document.createElement('div');
    overlay.className = 'eaf-overlay';

    const hint = document.createElement('div');
    hint.className = 'eaf-hint';
    hint.innerHTML = `<div class="eaf-hint-t">🎯 Chọn ô "${label}"</div><div class="eaf-hint-s">Click vào ô input · ESC để hủy</div>`;

    document.body.appendChild(overlay);
    document.body.appendChild(hint);
    btn.classList.add('picking');
    btn.textContent = '⏳ Đang chọn...';

    let hovered = null;

    const onMove = e => {
      if (hovered) hovered.classList.remove('eaf-hl');
      const target = document.elementFromPoint(e.clientX, e.clientY);
      if (target && !target.closest('#eaf-panel') && !target.classList.contains('eaf-overlay') && !target.classList.contains('eaf-hint')) {
        const inp = target.tagName === 'INPUT' ? target : target.querySelector('input');
        const el = inp || target;
        el.classList.add('eaf-hl');
        hovered = el;
      }
    };

    const onClick = e => {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      overlay.style.display = 'none';
      const target = document.elementFromPoint(e.clientX, e.clientY);
      overlay.style.display = '';
      if (target && !target.closest('#eaf-panel')) {
        const inp = target.tagName === 'INPUT' ? target : target.querySelector('input');
        const el = inp || target;
        const sel = getSelector(el);
        if (type === 'activation') state.activationSelector = sel;
        else if (type === 'order') state.orderSelector = sel;
        else state.volumeSelector = sel;
        save();
        toast(`✅ Đã chọn "${label}"`);
      }
      cleanup();
    };

    const onKey = e => { if (e.key === 'Escape') { cleanup(); toast('Hủy', 'warning'); } };

    function cleanup() {
      overlay.removeEventListener('mousemove', onMove);
      overlay.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      overlay.remove(); hint.remove();
      if (hovered) hovered.classList.remove('eaf-hl');
      btn.classList.remove('picking');
      btn.textContent = '🎯 Chọn ô';
      refreshConfig();
    }

    overlay.addEventListener('mousemove', onMove);
    overlay.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
  }

  // --- Init ---
  async function init() {
    await load();
    createUI();
    console.log('[Entrade Auto Fill] Ready!');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
