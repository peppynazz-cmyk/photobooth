import { FILTERS, FONTS, drawTemplate, prepareLayout, elementSize, isUnder } from './renderer';

const root = document.getElementById('editor');

const EMOJIS = ['❤️', '⭐', '✨', '🔥', '🌈', '🎀', '🎉', '🎂', '🌸', '🍒', '🐱', '🐶', '🦄', '👑', '💖', '😎', '🥰', '😜', '🕶️', '🎧', '🌴', '☀️', '🌙', '💎', '🍕', '🍓', '👻', '💀', '🎈', '📸'];
const SWATCHES = ['#ffffff', '#1b1530', '#ff4fa3', '#6c4cff', '#ffd23f', '#2fd5a6', '#ff7a59', '#8ecae6', '#ffe3ef', '#e7dcff'];

const SIZE_PRESETS = {
    strip: { label: 'Strip klasik (600 × 1800)', w: 600, h: 1800 },
    postcard: { label: 'Kartu pos portrait (1200 × 1800)', w: 1200, h: 1800 },
    landscape: { label: 'Kartu pos landscape (1800 × 1200)', w: 1800, h: 1200 },
    square: { label: 'Persegi (1200 × 1200)', w: 1200, h: 1200 },
    story: { label: 'Story 9:16 (1080 × 1920)', w: 1080, h: 1920 },
};

function slot(x, y, w, h, extra = {}) {
    return { x, y, w, h, r: 0, radius: 0, border: 0, borderColor: '#ffffff', filter: 'none', ...extra };
}

/** Susunan slot siap pakai; elemen lain (teks, stiker) dipertahankan. */
function quickSlots(kind, W, H) {
    const m = Math.round(W * 0.08);
    const stack = (n, top, bottom, gap) => {
        const sw = W - 2 * m;
        const sh = (H - top - bottom - (n - 1) * gap) / n;
        return Array.from({ length: n }, (_, i) => slot(W / 2, top + i * (sh + gap) + sh / 2, sw, sh, { border: 6, radius: 10 }));
    };
    switch (kind) {
        case 'strip3': return stack(3, m, Math.round(H * 0.16), m * 0.6);
        case 'strip4': return stack(4, m, Math.round(H * 0.12), m * 0.5);
        case 'single': return [slot(W / 2, H * 0.46, W - 2 * m, H * 0.76, { border: 8, radius: 14 })];
        case 'grid2': {
            const g = m * 0.6, sw = (W - 2 * m - g) / 2, sh = (H * 0.76 - g) / 2, t = m;
            return [0, 1, 2, 3].map((i) => slot(m + sw / 2 + (i % 2) * (sw + g), t + sh / 2 + Math.floor(i / 2) * (sh + g), sw, sh, { border: 6, radius: 10 }));
        }
        default: return [];
    }
}

function defaultLayout() {
    const W = 600, H = 1800;
    return {
        width: W,
        height: H,
        background: { type: 'gradient', color: '#ffd1e8', color2: '#c8b6ff', angle: 180 },
        slots: quickSlots('strip3', W, H),
        elements: [
            { type: 'text', x: W / 2, y: H - 120, text: 'PHOTOBOOTH', size: 84, font: 'Fredoka', color: '#1b1530', r: 0, opacity: 1, layer: 'over' },
            { type: 'text', x: W / 2, y: H - 55, text: 'dibuat olehku ✨', size: 40, font: 'Caveat', color: '#6c4cff', r: 0, opacity: 1, layer: 'over' },
        ],
    };
}

function initEditor(root) {
    const $ = (id) => document.getElementById(id);
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content;
    const canvas = $('canvas');
    const ctx = canvas.getContext('2d');

    let layout;
    try { layout = root.dataset.layout ? JSON.parse(root.dataset.layout) : defaultLayout(); } catch { layout = defaultLayout(); }
    layout.elements ||= [];
    layout.background ||= { type: 'color', color: '#ffffff' };

    const st = {
        sel: null,            // { kind: 'slot'|'el', i }
        images: new Map(),
        drag: null,
        guides: { x: false, y: false },
        history: [],
        hIndex: -1,
        dirty: false,
    };

    /* ---------- util ---------- */
    const clone = (o) => structuredClone(o);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const norm180 = (d) => { d = ((d + 180) % 360 + 360) % 360 - 180; return Math.round(d); };
    const rad = (d) => d * Math.PI / 180;

    let toastTimer;
    function toast(msg, err = false) {
        const t = $('toast');
        t.textContent = msg;
        t.classList.toggle('err', err);
        t.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
    }

    const getItem = (sel = st.sel) => (!sel ? null : sel.kind === 'slot' ? layout.slots[sel.i] : layout.elements[sel.i]);
    const sizeOf = (sel = st.sel) => {
        const it = getItem(sel);
        if (!it) return { w: 0, h: 0 };
        return sel.kind === 'slot' ? { w: it.w, h: it.h } : elementSize(ctx, it);
    };

    /* ---------- history ---------- */
    function commit() {
        st.history = st.history.slice(0, st.hIndex + 1);
        st.history.push(clone(layout));
        if (st.history.length > 40) st.history.shift();
        st.hIndex = st.history.length - 1;
        st.dirty = true;
        updateHistoryButtons();
    }
    function restore(i) {
        st.hIndex = i;
        layout = clone(st.history[i]);
        st.sel = null;
        refreshAll();
        updateHistoryButtons();
    }
    function undo() { if (st.hIndex > 0) restore(st.hIndex - 1); }
    function redo() { if (st.hIndex < st.history.length - 1) restore(st.hIndex + 1); }
    function updateHistoryButtons() {
        $('btn-undo').disabled = st.hIndex <= 0;
        $('btn-redo').disabled = st.hIndex >= st.history.length - 1;
        $('add-slot').disabled = layout.slots.length >= 8;
    }
    $('btn-undo').addEventListener('click', undo);
    $('btn-redo').addEventListener('click', redo);

    /* ---------- render ---------- */
    async function reloadImages() {
        st.images = await prepareLayout(layout);
        draw();
    }

    function draw() {
        if (canvas.width !== layout.width || canvas.height !== layout.height) {
            canvas.width = layout.width;
            canvas.height = layout.height;
        }
        drawTemplate(ctx, layout, [], { placeholders: true, images: st.images });
        drawOverlay();
    }

    function k() { return canvas.width / (canvas.getBoundingClientRect().width || canvas.width); }

    function drawOverlay() {
        const unit = k();
        ctx.save();
        if (st.guides.x || st.guides.y) {
            ctx.strokeStyle = '#ff4fa3';
            ctx.lineWidth = 2 * unit;
            ctx.setLineDash([10 * unit, 8 * unit]);
            ctx.beginPath();
            if (st.guides.x) { ctx.moveTo(layout.width / 2, 0); ctx.lineTo(layout.width / 2, layout.height); }
            if (st.guides.y) { ctx.moveTo(0, layout.height / 2); ctx.lineTo(layout.width, layout.height / 2); }
            ctx.stroke();
        }
        const it = getItem();
        if (it) {
            const { w, h } = sizeOf();
            ctx.translate(it.x, it.y);
            ctx.rotate(rad(it.r || 0));
            ctx.setLineDash([]);
            ctx.lineWidth = 2.5 * unit;
            ctx.strokeStyle = '#6c4cff';
            ctx.strokeRect(-w / 2, -h / 2, w, h);
            const hs = 8 * unit;
            ctx.fillStyle = '#fff';
            for (const [cx, cy] of corners(w, h)) {
                ctx.beginPath();
                ctx.rect(cx - hs, cy - hs, hs * 2, hs * 2);
                ctx.fill();
                ctx.stroke();
            }
            const ry = -h / 2 - 38 * unit;
            ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(0, ry); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, ry, hs, 0, Math.PI * 2); ctx.fillStyle = '#ff4fa3'; ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }
    const corners = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

    /* ---------- pointer: pilih, geser, ubah ukuran, putar ---------- */
    function pointer(e) {
        const r = canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
    }
    const toLocal = (p, it) => {
        const a = -rad(it.r || 0), dx = p.x - it.x, dy = p.y - it.y;
        return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
    };

    /** urutan gambar (belakang → depan), identik dengan renderer */
    function drawOrder() {
        const under = [], over = [];
        layout.elements.forEach((e, i) => (isUnder(e, layout) ? under : over).push({ kind: 'el', i }));
        return [...under, ...layout.slots.map((_, i) => ({ kind: 'slot', i })), ...over];
    }

    function hitItem(p) {
        const order = drawOrder();
        for (let n = order.length - 1; n >= 0; n--) {
            const s = order[n], it = getItem(s), { w, h } = sizeOf(s);
            const l = toLocal(p, it);
            if (Math.abs(l.x) <= w / 2 && Math.abs(l.y) <= h / 2) return s;
        }
        return null;
    }

    function hitHandle(p) {
        const it = getItem();
        if (!it) return null;
        const { w, h } = sizeOf(), unit = k(), l = toLocal(p, it), tol = 14 * unit;
        if (Math.hypot(l.x, l.y + h / 2 + 38 * unit) <= tol) return 'rotate';
        for (const [cx, cy] of corners(w, h)) if (Math.hypot(l.x - cx, l.y - cy) <= tol) return { corner: [Math.sign(cx), Math.sign(cy)] };
        return null;
    }

    canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const p = pointer(e);
        const handle = hitHandle(p);
        if (handle) {
            const it = getItem();
            st.drag = handle === 'rotate'
                ? { mode: 'rotate' }
                : { mode: 'resize', corner: handle.corner, start: clone(it), startDist: Math.hypot(p.x - it.x, p.y - it.y), startSize: sizeOf() };
        } else {
            const hit = hitItem(p);
            st.sel = hit;
            if (hit) {
                const it = getItem(hit);
                st.drag = { mode: 'move', dx: p.x - it.x, dy: p.y - it.y };
            }
            renderProps();
        }
        if (st.drag) { st.drag.moved = false; canvas.setPointerCapture(e.pointerId); }
        draw();
    });

    canvas.addEventListener('pointermove', (e) => {
        const p = pointer(e);
        const d = st.drag;
        if (!d) {
            const h = hitHandle(p);
            canvas.style.cursor = h === 'rotate' ? 'grab' : h ? 'nwse-resize' : hitItem(p) ? 'move' : 'default';
            return;
        }
        const it = getItem();
        if (!it) return;
        d.moved = true;

        if (d.mode === 'move') {
            let x = p.x - d.dx, y = p.y - d.dy;
            const snap = 10 * k();
            st.guides.x = Math.abs(x - layout.width / 2) < snap;
            st.guides.y = Math.abs(y - layout.height / 2) < snap;
            if (st.guides.x) x = layout.width / 2;
            if (st.guides.y) y = layout.height / 2;
            it.x = Math.round(x); it.y = Math.round(y);
        } else if (d.mode === 'rotate') {
            let a = Math.atan2(p.y - it.y, p.x - it.x) * 180 / Math.PI + 90;
            if (e.shiftKey) a = Math.round(a / 15) * 15;
            it.r = norm180(a);
        } else if (d.mode === 'resize') {
            const l = toLocal(p, { ...d.start });
            if (st.sel.kind === 'slot' || (st.sel.kind === 'el' && it.type === 'shape')) {
                it.w = Math.round(clamp(2 * Math.abs(l.x), 20, 2400));
                it.h = Math.round(clamp(2 * Math.abs(l.y), 20, 3600));
                if (e.shiftKey) { const s = Math.max(it.w / d.start.w, it.h / d.start.h); it.w = Math.round(d.start.w * s); it.h = Math.round(d.start.h * s); }
            } else {
                const f = Math.hypot(p.x - it.x, p.y - it.y) / (d.startDist || 1);
                if (it.type === 'image') {
                    it.w = Math.round(clamp(d.start.w * f, 20, 2400));
                    it.h = Math.round(clamp(d.start.h * f, 20, 3600));
                } else {
                    it.size = Math.round(clamp(d.start.size * f, 8, 600));
                }
            }
        }
        draw();
    });

    const endDrag = () => {
        if (!st.drag) return;
        const moved = st.drag.moved;
        st.drag = null;
        st.guides = { x: false, y: false };
        if (moved) { commit(); renderProps(); }
        draw();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', draw);

    /* ---------- tambah elemen ---------- */
    const center = () => ({ x: layout.width / 2, y: layout.height / 2 });
    function addEl(el) {
        if (layout.elements.length >= 40) return toast('Maksimal 40 elemen dekorasi.', true);
        layout.elements.push({ r: 0, opacity: 1, layer: 'over', ...center(), ...el });
        st.sel = { kind: 'el', i: layout.elements.length - 1 };
        commit(); refreshAll();
    }

    $('add-slot').addEventListener('click', () => {
        if (layout.slots.length >= 8) return toast('Maksimal 8 foto per template.', true);
        const w = Math.round(layout.width * 0.5);
        layout.slots.push(slot(layout.width / 2, layout.height / 2, w, Math.round(w * 0.75), { border: 6, radius: 10 }));
        st.sel = { kind: 'slot', i: layout.slots.length - 1 };
        commit(); refreshAll();
    });
    $('add-text').addEventListener('click', () => addEl({ type: 'text', text: 'Teks barumu', size: Math.round(layout.width * 0.1), font: 'Fredoka', color: '#1b1530' }));
    document.querySelectorAll('[data-shape]').forEach((b) => b.addEventListener('click', () => {
        const s = Math.round(layout.width * 0.25);
        addEl({ type: 'shape', shape: b.dataset.shape, w: s, h: s, color: '#ffd23f' });
    }));

    const emojiBox = $('emoji-grid');
    EMOJIS.forEach((em) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = em;
        b.addEventListener('click', () => addEl({ type: 'emoji', text: em, size: Math.round(layout.width * 0.16) }));
        emojiBox.appendChild(b);
    });

    /* ---------- gambar (stiker / latar) ---------- */
    async function fileToDataUrl(file, maxDim, keepAlpha) {
        const bmp = await createImageBitmap(file);
        const mime = keepAlpha ? 'image/png' : 'image/jpeg';
        let scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
        for (let i = 0; i < 8; i++) {
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(bmp.width * scale));
            c.height = Math.max(1, Math.round(bmp.height * scale));
            c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
            const url = c.toDataURL(mime, 0.85);
            if (url.length < 1_800_000) return { url, w: c.width, h: c.height };
            scale *= 0.75;
        }
        throw new Error('too big');
    }

    $('file-sticker').addEventListener('change', async (e) => {
        const f = e.target.files[0]; e.target.value = '';
        if (!f) return;
        try {
            const { url, w, h } = await fileToDataUrl(f, 700, true);
            const base = layout.width * 0.4;
            addEl({ type: 'image', src: url, w: Math.round(base), h: Math.round(base * h / w) });
            reloadImages();
        } catch { toast('Gambar tidak bisa dipakai / terlalu besar.', true); }
    });

    $('bg-image').addEventListener('change', async (e) => {
        const f = e.target.files[0]; e.target.value = '';
        if (!f) return;
        try {
            const { url } = await fileToDataUrl(f, 1600, false);
            layout.background.type = 'image';
            layout.background.image = url;
            commit(); syncBgInputs(); reloadImages();
        } catch { toast('Gambar latar tidak bisa dipakai / terlalu besar.', true); }
    });

    /* ---------- latar & ukuran ---------- */
    const bgType = $('bg-type'), bgC1 = $('bg-color'), bgC2 = $('bg-color2'), bgAng = $('bg-angle');
    function syncBgInputs() {
        const b = layout.background;
        bgType.value = b.type;
        bgC1.value = b.color || '#ffffff';
        bgC2.value = b.color2 || '#ffffff';
        bgAng.value = b.angle ?? 180;
        $('bg-grad-row').hidden = b.type !== 'gradient';
        $('bg-image-row').hidden = b.type !== 'image';
        $('bg-color-row').hidden = b.type === 'image';
        $('cw').value = layout.width;
        $('ch').value = layout.height;
    }
    const applyBg = () => {
        const b = layout.background;
        b.type = bgType.value; b.color = bgC1.value; b.color2 = bgC2.value; b.angle = +bgAng.value;
        if (b.type !== 'image') delete b.image;
        $('bg-grad-row').hidden = b.type !== 'gradient';
        $('bg-image-row').hidden = b.type !== 'image';
        $('bg-color-row').hidden = b.type === 'image';
        draw();
    };
    [bgType, bgC1, bgC2, bgAng].forEach((el) => {
        el.addEventListener('input', applyBg);
        el.addEventListener('change', () => { applyBg(); commit(); });
    });
    const swBox = $('bg-swatches');
    SWATCHES.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'pb-swatch'; b.style.background = c; b.title = c;
        b.addEventListener('click', () => { if (bgType.value === 'image') bgType.value = 'color'; bgC1.value = c; applyBg(); commit(); });
        swBox.appendChild(b);
    });

    function resizeCanvas(W, H) {
        W = clamp(Math.round(W) || 600, 300, 2400);
        H = clamp(Math.round(H) || 1800, 300, 3600);
        const sx = W / layout.width, sy = H / layout.height, ss = Math.min(sx, sy);
        layout.slots.forEach((s) => { s.x *= sx; s.y *= sy; s.w *= sx; s.h *= sy; s.radius *= ss; s.border *= ss; });
        layout.elements.forEach((e) => {
            e.x *= sx; e.y *= sy;
            if (e.w) e.w *= sx; if (e.h) e.h *= sy;
            if (e.size) e.size = Math.round(e.size * ss);
        });
        const round = (o) => { for (const key of ['x', 'y', 'w', 'h', 'radius', 'border']) if (o[key] != null) o[key] = Math.round(o[key]); };
        layout.slots.forEach(round); layout.elements.forEach(round);
        layout.width = W; layout.height = H;
        commit(); refreshAll();
    }
    const presetSel = $('size-preset');
    Object.entries(SIZE_PRESETS).forEach(([key, p]) => presetSel.add(new Option(p.label, key)));
    presetSel.addEventListener('change', () => { const p = SIZE_PRESETS[presetSel.value]; if (p) resizeCanvas(p.w, p.h); });
    $('btn-size').addEventListener('click', () => resizeCanvas(+$('cw').value, +$('ch').value));

    document.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => {
        layout.slots = quickSlots(b.dataset.quick, layout.width, layout.height);
        st.sel = null;
        commit(); refreshAll();
    }));

    /* ---------- panel properti ---------- */
    const props = $('props');
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fNum = (label, key, min, max, val, type = 'number') => `<div class="pb-field"><label class="pb-label">${label}</label><input class="${type === 'range' ? 'pb-range' : 'pb-input'}" type="${type}" data-key="${key}" data-t="num" min="${min}" max="${max}" value="${Math.round(val ?? 0)}"></div>`;
    const fOpacity = (it) => `<div class="pb-field"><label class="pb-label">Transparansi</label><input class="pb-range" type="range" data-key="opacity" data-t="pct" min="0" max="100" value="${Math.round((it.opacity ?? 1) * 100)}"></div>`;
    const fColor = (label, key, val) => `<div class="pb-field"><label class="pb-label">${label}</label><input class="pb-color" type="color" data-key="${key}" data-t="str" value="${val || '#000000'}"></div>`;
    const fSelect = (label, key, opts, val) => `<div class="pb-field"><label class="pb-label">${label}</label><select class="pb-select" data-key="${key}" data-t="str">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    const layerSel = (it) => fSelect('Posisi lapisan', 'layer', [['over', 'Di atas foto'], ['under', 'Di bawah foto']], isUnder(it, layout) ? 'under' : 'over');

    function renderProps() {
        const it = getItem();
        if (!it) {
            props.innerHTML = '<p class="pb-hint">Klik objek di kanvas untuk mengeditnya, atau tambahkan foto, teks, stiker dari panel kiri.</p>';
            return;
        }
        let html = '';
        if (st.sel.kind === 'slot') {
            html += `<h3>📷 Foto ${st.sel.i + 1}</h3>`
                + fNum('Lebar', 'w', 20, 2400, it.w) + fNum('Tinggi', 'h', 20, 3600, it.h)
                + fNum('Rotasi (°)', 'r', -180, 180, it.r, 'range')
                + fNum('Sudut membulat', 'radius', 0, Math.round(Math.min(it.w, it.h) / 2), it.radius, 'range')
                + fNum('Tebal bingkai', 'border', 0, 80, it.border, 'range')
                + fColor('Warna bingkai', 'borderColor', it.borderColor)
                + fSelect('Filter bawaan', 'filter', Object.entries(FILTERS).filter(([key]) => key !== 'template').map(([key, f]) => [key, f.label]), it.filter || 'none');
        } else if (it.type === 'text') {
            html += '<h3>🔤 Teks</h3>'
                + `<div class="pb-field"><label class="pb-label">Isi teks</label><input class="pb-input" data-key="text" data-t="str" maxlength="800" value="${esc(it.text)}"></div>`
                + fSelect('Font', 'font', FONTS.map((f) => [f, f]), it.font || 'Fredoka')
                + fNum('Ukuran', 'size', 8, 600, it.size, 'range') + fColor('Warna', 'color', it.color)
                + fNum('Rotasi (°)', 'r', -180, 180, it.r, 'range') + fOpacity(it)
                + layerSel(it);
        } else if (it.type === 'emoji') {
            html += '<h3>😀 Emoji</h3>'
                + `<div class="pb-field"><label class="pb-label">Emoji</label><input class="pb-input" data-key="text" data-t="str" maxlength="8" value="${esc(it.text)}"></div>`
                + fNum('Ukuran', 'size', 8, 600, it.size, 'range')
                + fNum('Rotasi (°)', 'r', -180, 180, it.r, 'range') + fOpacity(it)
                + layerSel(it);
        } else if (it.type === 'shape') {
            html += '<h3>⬛ Bentuk</h3>'
                + fSelect('Bentuk', 'shape', [['rect', 'Persegi'], ['circle', 'Lingkaran'], ['heart', 'Hati'], ['star', 'Bintang']], it.shape || 'rect')
                + fColor('Warna', 'color', it.color) + fNum('Lebar', 'w', 1, 2400, it.w) + fNum('Tinggi', 'h', 1, 3600, it.h)
                + fNum('Rotasi (°)', 'r', -180, 180, it.r, 'range') + fOpacity(it)
                + layerSel(it);
        } else if (it.type === 'image') {
            html += '<h3>🖼️ Gambar</h3>'
                + fNum('Lebar', 'w', 1, 2400, it.w) + fNum('Tinggi', 'h', 1, 3600, it.h)
                + fNum('Rotasi (°)', 'r', -180, 180, it.r, 'range') + fOpacity(it)
                + layerSel(it);
        }
        html += '<hr><div class="pb-tools">'
            + '<button type="button" class="pb-tool" data-act="dup"><span>⧉</span>Gandakan</button>'
            + '<button type="button" class="pb-tool" data-act="del"><span>🗑️</span>Hapus</button>';
        html += st.sel.kind === 'slot'
            ? '<button type="button" class="pb-tool" data-act="prev"><span>◀</span>Urutan maju</button><button type="button" class="pb-tool" data-act="next"><span>▶</span>Urutan mundur</button>'
            : '<button type="button" class="pb-tool" data-act="front"><span>⬆</span>Ke depan</button><button type="button" class="pb-tool" data-act="back"><span>⬇</span>Ke belakang</button>';
        html += '</div>';
        if (st.sel.kind === 'slot') html += '<p class="pb-hint">Urutan foto menentukan siapa yang difoto lebih dulu saat di booth.</p>';
        props.innerHTML = html;
    }

    props.addEventListener('input', (e) => {
        const key = e.target.dataset.key;
        const it = getItem();
        if (!key || !it) return;
        let v = e.target.value;
        if (e.target.dataset.t === 'num') {
            v = +v;
            if (Number.isNaN(v)) return;
            if (key === 'r') v = norm180(v);
        } else if (e.target.dataset.t === 'pct') {
            v = clamp(+v / 100, 0, 1);
        } else if (key === 'text' && !v) {
            v = ' ';
        }
        it[key] = v;
        draw();
    });
    props.addEventListener('change', () => { commit(); });

    props.addEventListener('click', (e) => {
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act) action(act);
    });

    function action(act) {
        const it = getItem();
        if (!it) return;
        const { kind, i } = st.sel;
        const list = kind === 'slot' ? layout.slots : layout.elements;
        if (act === 'del') {
            if (kind === 'slot' && layout.slots.length <= 1) return toast('Minimal harus ada 1 foto.', true);
            list.splice(i, 1);
            st.sel = null;
        } else if (act === 'dup') {
            if (kind === 'slot' && layout.slots.length >= 8) return toast('Maksimal 8 foto per template.', true);
            if (kind === 'el' && layout.elements.length >= 40) return toast('Maksimal 40 elemen dekorasi.', true);
            const c = clone(it); c.x += 30; c.y += 30;
            list.push(c);
            st.sel = { kind, i: list.length - 1 };
        } else if (act === 'front' || act === 'next') {
            if (i < list.length - 1) { [list[i], list[i + 1]] = [list[i + 1], list[i]]; st.sel.i = i + 1; }
        } else if (act === 'back' || act === 'prev') {
            if (i > 0) { [list[i], list[i - 1]] = [list[i - 1], list[i]]; st.sel.i = i - 1; }
        }
        commit(); refreshAll();
    }

    /* ---------- keyboard ---------- */
    window.addEventListener('keydown', (e) => {
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
        const mod = e.ctrlKey || e.metaKey;
        if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
        if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
        const it = getItem();
        if (!it) return;
        if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); action('dup'); return; }
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); action('del'); return; }
        const step = e.shiftKey ? 20 : 2;
        const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        if (moves[e.key]) { e.preventDefault(); it.x += moves[e.key][0]; it.y += moves[e.key][1]; draw(); clearTimeout(window.__nudge); window.__nudge = setTimeout(commit, 400); }
    });

    /* ---------- simpan ---------- */
    $('btn-save-tpl').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const name = $('tpl-name').value.trim();
        if (!name) { $('tpl-name').focus(); return toast('Beri nama template dulu ya.', true); }
        btn.disabled = true;
        const old = btn.textContent;
        btn.textContent = 'Menyimpan…';
        try {
            const res = await fetch(root.dataset.saveUrl, {
                method: root.dataset.method,
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                body: JSON.stringify({ name, description: $('tpl-desc').value.trim() || null, is_public: $('tpl-public').checked, layout }),
            });
            if (res.status === 422) {
                const err = await res.json();
                const first = Object.values(err.errors || {})[0]?.[0] || 'Data template tidak valid.';
                throw new Error(first);
            }
            if (res.status === 413) throw new Error('Template terlalu besar. Kecilkan gambar yang dipakai.');
            if (!res.ok) throw new Error('Gagal menyimpan (kode ' + res.status + ').');
            const data = await res.json();
            st.dirty = false;
            toast('Tersimpan! Membuka booth…');
            setTimeout(() => { location.href = data.redirect; }, 600);
        } catch (err) {
            toast(err.message || 'Gagal menyimpan.', true);
            btn.disabled = false;
            btn.textContent = old;
        }
    });

    window.addEventListener('beforeunload', (e) => { if (st.dirty) { e.preventDefault(); e.returnValue = ''; } });

    /* ---------- mulai ---------- */
    function refreshAll() {
        syncBgInputs();
        renderProps();
        updateHistoryButtons();
        reloadImages();
    }

    st.history = [clone(layout)];
    st.hIndex = 0;
    st.dirty = false;
    refreshAll();
    // font Google dimuat belakangan → gambar ulang setelah siap
    document.fonts?.ready.then(draw);
}

if (root) initEditor(root);
