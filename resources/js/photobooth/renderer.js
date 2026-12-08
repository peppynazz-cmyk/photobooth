/**
 * Renderer kanvas bersama: dipakai oleh booth (hasil akhir), editor (live preview),
 * dan galeri template (thumbnail). Satu sumber kebenaran supaya tampilan di semua
 * tempat selalu sama persis dengan file PNG yang diunduh.
 *
 * Konvensi: setiap objek (slot / elemen) memakai x,y = TITIK TENGAH, w,h = ukuran,
 * r = rotasi dalam derajat.
 */

/**
 * Daftar filter. Tiap filter bisa punya:
 *   css  : string untuk ctx.filter (brightness, contrast, sepia, dst)
 *   tint : [[warna, blendMode], ...] lapisan warna ala filter Instagram
 *   fx   : efek khusus di bawah (distorsi / sketsa / grain / dll)
 * Key lama (bw, sepia, vivid, dreamy, ...) dipertahankan supaya template lama tetap jalan.
 */
export const FILTERS = {
    template: { label: 'Sesuai template', css: '' },
    none: { label: 'Normal', css: '' },

    // ---- filter ala Instagram ----
    clarendon: { label: 'Clarendon', css: 'contrast(1.2) saturate(1.35)', tint: [['rgba(127,187,227,.2)', 'overlay']] },
    gingham: { label: 'Gingham', css: 'brightness(1.05) hue-rotate(-10deg) contrast(.95)', tint: [['rgba(230,230,250,.55)', 'soft-light']] },
    moon: { label: 'Moon', css: 'grayscale(1) contrast(1.1) brightness(1.1)', tint: [['rgba(160,160,160,.6)', 'soft-light']] },
    lark: { label: 'Lark', css: 'contrast(.9) brightness(1.08) saturate(1.1)', tint: [['rgba(34,37,63,.35)', 'color-dodge']] },
    reyes: { label: 'Reyes', css: 'sepia(.22) brightness(1.1) contrast(.85) saturate(.75)', tint: [['rgba(239,205,173,.5)', 'soft-light']] },
    juno: { label: 'Juno', css: 'sepia(.35) contrast(1.15) brightness(1.1) saturate(1.8)', tint: [['rgba(127,187,227,.2)', 'overlay']] },
    slumber: { label: 'Slumber', css: 'saturate(.66) brightness(1.05)', tint: [['rgba(125,105,24,.45)', 'soft-light']] },
    crema: { label: 'Crema', css: 'sepia(.5) contrast(1.25) brightness(1.15) saturate(.9) hue-rotate(-2deg)', tint: [['rgba(125,105,24,.2)', 'multiply']] },

    // ---- warna ----
    vibrant: { label: 'Vibrant', css: 'saturate(1.8) contrast(1.1)' },
    soft: { label: 'Soft', css: 'brightness(1.1) contrast(.9) saturate(1.05) blur(.6px)' },
    warm: { label: 'Warm', css: 'sepia(.25) saturate(1.3) hue-rotate(-10deg)' },
    cool: { label: 'Cool', css: 'saturate(1.1) hue-rotate(15deg) brightness(1.05)' },
    monochrome: { label: 'Monochrome', css: 'grayscale(1)' },
    noir: { label: 'Noir', css: 'grayscale(1) contrast(1.5) brightness(.9)' },
    vintage: { label: 'Vintage', css: 'sepia(.6) contrast(1.1) saturate(1.2) brightness(1.03)', fx: 'vignette' },
    retro: { label: 'Retro', css: 'sepia(.35) saturate(1.5) contrast(.95) hue-rotate(-15deg) brightness(1.08)', tint: [['rgba(255,140,60,.18)', 'overlay']] },

    // ---- efek khusus ----
    inkart: { label: 'Ink Art', css: '', fx: 'inkart', heavy: true },
    sketch: { label: 'Sketch', css: '', fx: 'sketch', heavy: true },
    watercolor: { label: 'Watercolor', css: '', fx: 'watercolor', heavy: true },
    whirlpool: { label: 'Whirlpool', css: 'saturate(1.1)', fx: 'whirlpool', heavy: true },
    fisheye: { label: 'Fisheye', css: 'saturate(1.1)', fx: 'fisheye', heavy: true },
    spotlight: { label: 'Spotlight', css: 'contrast(1.1) brightness(1.05)', fx: 'spotlight' },
    filmgrain: { label: 'Film Grain', css: 'sepia(.15) contrast(1.1) saturate(.9)', fx: 'filmgrain' },

    // ---- key lama (kompatibilitas template lama) ----
    bw: { label: 'Hitam Putih', css: 'grayscale(1) contrast(1.1)' },
    sepia: { label: 'Sepia', css: 'sepia(.8) contrast(1.05)' },
    vivid: { label: 'Vivid', css: 'saturate(1.55) contrast(1.05)' },
    dreamy: { label: 'Dreamy', css: 'brightness(1.12) contrast(.9) saturate(1.25)' },
};

/* ------------------------------------------------------------------ */
/*  Efek khusus (dijalankan di kanvas offscreen berukuran slot)        */
/* ------------------------------------------------------------------ */
const lutCache = new Map();
const noiseCache = {};

/** Peta distorsi (indeks piksel sumber untuk tiap piksel tujuan), di-cache per jenis+ukuran. */
function warpMap(kind, w, h) {
    const key = `${kind}:${w}x${h}`;
    if (lutCache.has(key)) return lutCache.get(key);
    const map = new Int32Array(w * h);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let sx = x, sy = y;
            const dx = x - cx, dy = y - cy;
            const d = Math.hypot(dx, dy);
            if (kind === 'fisheye') {
                // barrel distortion: pusat membesar, tepi menekuk
                const rx = dx / (w / 2), ry = dy / (h / 2);
                const r = Math.hypot(rx, ry);
                if (r < 1) {
                    const f = Math.pow(r, 1.7) / (r || 1); // r' = r^1.7 -> ambil piksel lebih dekat pusat
                    sx = cx + rx * f * (w / 2);
                    sy = cy + ry * f * (h / 2);
                }
            } else if (kind === 'whirlpool' && d < R * 1.05) {
                const t = 1 - d / (R * 1.05);
                const ang = 2.4 * t * t; // makin ke pusat makin berputar
                const a = Math.atan2(dy, dx) + ang;
                sx = cx + Math.cos(a) * d;
                sy = cy + Math.sin(a) * d;
            }
            sx = Math.min(w - 1, Math.max(0, Math.round(sx)));
            sy = Math.min(h - 1, Math.max(0, Math.round(sy)));
            map[y * w + x] = sy * w + sx;
        }
    }
    lutCache.set(key, map);
    return map;
}

function applyWarp(g, w, h, kind) {
    const map = warpMap(kind, w, h);
    const src = g.getImageData(0, 0, w, h);
    const out = g.createImageData(w, h);
    const s32 = new Uint32Array(src.data.buffer);
    const o32 = new Uint32Array(out.data.buffer);
    for (let i = 0; i < o32.length; i++) o32[i] = s32[map[i]];
    g.putImageData(out, 0, 0);
}

function vignette(g, w, h, strength = 0.55, inner = 0.35) {
    const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * inner, w / 2, h / 2, Math.hypot(w, h) / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, `rgba(0,0,0,${strength})`);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
}

function grain(g, w, h, amount = 0.28) {
    if (!noiseCache.canvas) {
        const n = document.createElement('canvas');
        n.width = n.height = 256;
        const ng = n.getContext('2d');
        const img = ng.createImageData(256, 256);
        for (let i = 0; i < img.data.length; i += 4) {
            const v = Math.random() * 255;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
            img.data[i + 3] = 255;
        }
        ng.putImageData(img, 0, 0);
        noiseCache.canvas = n;
    }
    g.save();
    g.globalAlpha = amount;
    g.globalCompositeOperation = 'overlay';
    g.fillStyle = g.createPattern(noiseCache.canvas, 'repeat');
    g.fillRect(0, 0, w, h);
    g.restore();
}

function scratch(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
}

/** Sketsa pensil: grayscale + invert + blur, digabung dengan color-dodge. */
function sketch(g, w, h, contrast = 1) {
    const blur = Math.max(2, Math.min(w, h) * 0.012);
    const base = scratch(w, h);
    const bg = base.getContext('2d');
    bg.filter = 'grayscale(1)';
    bg.drawImage(g.canvas, 0, 0);
    const inv = scratch(w, h);
    const ig = inv.getContext('2d');
    ig.filter = `grayscale(1) invert(1) blur(${blur}px)`;
    ig.drawImage(g.canvas, 0, 0);
    bg.filter = 'none';
    bg.globalCompositeOperation = 'color-dodge';
    bg.drawImage(inv, 0, 0);
    g.clearRect(0, 0, w, h);
    g.filter = contrast === 1 ? 'none' : `contrast(${contrast})`;
    g.drawImage(base, 0, 0);
    g.filter = 'none';
}

function posterize(g, w, h, levels = 6) {
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    const step = 255 / (levels - 1);
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) lut[i] = Math.round(i / step) * step;
    for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
    g.putImageData(img, 0, 0);
}

const FX = {
    vignette: (g, w, h) => vignette(g, w, h, 0.45, 0.4),
    spotlight: (g, w, h) => {
        // gelap di pinggir, terang di tengah
        const gr = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.12, w / 2, h * 0.45, Math.max(w, h) * 0.62);
        gr.addColorStop(0, 'rgba(255,255,255,.18)');
        gr.addColorStop(0.45, 'rgba(0,0,0,0)');
        gr.addColorStop(1, 'rgba(0,0,0,.88)');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
    },
    filmgrain: (g, w, h) => { grain(g, w, h, 0.5); vignette(g, w, h, 0.3, 0.45); },
    fisheye: (g, w, h) => { applyWarp(g, w, h, 'fisheye'); vignette(g, w, h, 0.35, 0.55); },
    whirlpool: (g, w, h) => applyWarp(g, w, h, 'whirlpool'),
    sketch: (g, w, h) => sketch(g, w, h, 1.05),
    inkart: (g, w, h) => {
        sketch(g, w, h, 1);
        // tinta: kontras sangat tinggi -> hitam pekat & putih bersih
        const t = scratch(w, h);
        const tg = t.getContext('2d');
        tg.filter = 'grayscale(1) contrast(3.2) brightness(1.05)';
        tg.drawImage(g.canvas, 0, 0);
        g.clearRect(0, 0, w, h);
        g.drawImage(t, 0, 0);
    },
    watercolor: (g, w, h) => {
        const t = scratch(w, h);
        const tg = t.getContext('2d');
        tg.filter = `blur(${Math.max(1.5, Math.min(w, h) * 0.006)}px) saturate(1.5) brightness(1.08) contrast(.95)`;
        tg.drawImage(g.canvas, 0, 0);
        posterize(tg, w, h, 6);
        g.clearRect(0, 0, w, h);
        g.drawImage(t, 0, 0);
        // goresan tipis dari sketsa + warna kertas
        const e = scratch(w, h);
        e.getContext('2d').drawImage(g.canvas, 0, 0);
        sketch(e.getContext('2d'), w, h, 1);
        g.save();
        g.globalCompositeOperation = 'multiply';
        g.globalAlpha = 0.28;
        g.drawImage(e, 0, 0);
        g.restore();
        g.save();
        g.globalCompositeOperation = 'soft-light';
        g.fillStyle = 'rgba(255,244,225,.35)';
        g.fillRect(0, 0, w, h);
        g.restore();
    },
};

export const FONTS = [
    'Fredoka', 'Pacifico', 'Bebas Neue', 'Playfair Display',
    'Caveat', 'Space Grotesk', 'Press Start 2P', 'Arial',
    'Oswald', 'Crimson Text',
];

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

const imageCache = new Map();

export function loadImage(src) {
    if (imageCache.has(src)) return imageCache.get(src);
    const p = new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
    imageCache.set(src, p);
    return p;
}

/** Muat semua gambar (background/stiker) dan font yang dipakai layout sebelum menggambar. */
export async function prepareLayout(layout) {
    const images = new Map();
    const srcs = [];
    if (layout.background?.type === 'image' && layout.background.image) srcs.push(layout.background.image);
    (layout.elements || []).forEach((e) => { if (e.type === 'image' && e.src) srcs.push(e.src); });

    await Promise.all(srcs.map(async (s) => {
        try { images.set(s, await loadImage(s)); } catch { /* gambar rusak dilewati */ }
    }));

    if (document.fonts?.load) {
        const specs = new Set((layout.elements || []).filter((e) => e.type === 'text').map((e) => `${e.weight || 400} 40px "${e.font || 'Fredoka'}"`));
        await Promise.all([...specs].map((f) => document.fonts.load(f).catch(() => {})));
    }

    return images;
}

function roundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
}

function drawBackground(ctx, layout, images) {
    const { width: W, height: H, background: bg } = layout;
    if (bg.type === 'image' && images.get(bg.image)) {
        coverDraw(ctx, images.get(bg.image), 0, 0, W, H);
        return;
    }
    if (bg.type === 'gradient') {
        const a = ((bg.angle ?? 180) - 90) * Math.PI / 180;
        const cx = W / 2, cy = H / 2;
        const len = Math.abs(W * Math.cos(a)) + Math.abs(H * Math.sin(a));
        const dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2;
        const g = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
        g.addColorStop(0, bg.color || '#ffffff');
        g.addColorStop(1, bg.color2 || bg.color || '#ffffff');
        ctx.fillStyle = g;
    } else {
        ctx.fillStyle = bg.color || '#ffffff';
    }
    ctx.fillRect(0, 0, W, H);
}

/** Gambar `src` memenuhi kotak (dx,dy,dw,dh) tanpa distorsi (object-fit: cover). */
export function coverDraw(ctx, src, dx, dy, dw, dh) {
    const sw = src.videoWidth || src.naturalWidth || src.width;
    const sh = src.videoHeight || src.naturalHeight || src.height;
    if (!sw || !sh) return;
    const scale = Math.max(dw / sw, dh / sh);
    const cw = dw / scale, ch = dh / scale;
    ctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, dx, dy, dw, dh);
}

/** Gambar foto ke slot (tengah di 0,0) lengkap dengan filter css, tint, dan efek khusus. */
const offCache = new Map();
function drawFilteredPhoto(ctx, photo, f, w, h, fast) {
    const simple = !f.tint && !f.fx;
    if (simple) {
        ctx.filter = f.css || 'none';
        coverDraw(ctx, photo, -w / 2, -h / 2, w, h);
        ctx.filter = 'none';
        return;
    }
    // efek berat dirender lebih kecil saat pratinjau supaya tetap mulus
    const k = fast && f.heavy ? Math.min(1, 520 / Math.max(w, h)) : 1;
    const ow = Math.max(2, Math.round(w * k)), oh = Math.max(2, Math.round(h * k));
    const ck = `${ow}x${oh}`;
    let off = offCache.get(ck);
    if (!off) { off = document.createElement('canvas'); off.width = ow; off.height = oh; offCache.set(ck, off); }
    const g = off.getContext('2d', { willReadFrequently: true });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, ow, oh);
    g.filter = f.css || 'none';
    coverDraw(g, photo, 0, 0, ow, oh);
    g.filter = 'none';
    (f.tint || []).forEach(([color, mode]) => {
        g.save();
        g.globalCompositeOperation = mode;
        g.fillStyle = color;
        g.fillRect(0, 0, ow, oh);
        g.restore();
    });
    if (f.fx && FX[f.fx]) FX[f.fx](g, ow, oh);
    ctx.drawImage(off, -w / 2, -h / 2, w, h);
}

/** Gambar thumbnail filter (dipakai grid pilihan filter di booth). */
export function drawFilterThumb(canvas, src, key) {
    const g = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!src) return;
    g.save();
    g.translate(w / 2, h / 2);
    drawFilteredPhoto(g, src, FILTERS[key] || FILTERS.none, w, h, false);
    g.restore();
}

function drawSlot(ctx, slot, index, photo, opts) {
    const w = slot.w, h = slot.h;
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.rotate((slot.r || 0) * Math.PI / 180);

    roundedRectPath(ctx, -w / 2, -h / 2, w, h, slot.radius || 0);
    ctx.save();
    ctx.clip();

    if (photo) {
        const key = opts.filter === 'template' ? (slot.filter || 'none') : opts.filter;
        drawFilteredPhoto(ctx, photo, FILTERS[key] || FILTERS.none, w, h, opts.fast);
    } else if (opts.placeholders) {
        const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        g.addColorStop(0, 'rgba(255,255,255,.55)');
        g.addColorStop(1, 'rgba(180,180,200,.45)');
        ctx.fillStyle = g;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        const s = Math.min(w, h);
        ctx.fillStyle = 'rgba(40,40,60,.55)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `${s * 0.3}px ${EMOJI_FONT}`;
        ctx.fillText('📷', 0, -s * 0.06);
        ctx.font = `700 ${s * 0.12}px "Space Grotesk", Arial, sans-serif`;
        ctx.fillText(`FOTO ${index + 1}`, 0, s * 0.22);
    }
    ctx.restore();

    if (slot.border > 0) {
        roundedRectPath(ctx, -w / 2, -h / 2, w, h, slot.radius || 0);
        ctx.lineWidth = slot.border * 2; // setengah di luar dipotong oleh sisi dalam
        ctx.strokeStyle = slot.borderColor || '#ffffff';
        ctx.save();
        ctx.clip();
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}

function shapePath(ctx, shape, w, h) {
    ctx.beginPath();
    if (shape === 'circle') {
        ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    } else if (shape === 'heart') {
        const t = -h / 2;
        ctx.moveTo(0, t + h * 0.3);
        ctx.bezierCurveTo(0, t, -w / 2, t, -w / 2, t + h * 0.3);
        ctx.bezierCurveTo(-w / 2, t + h * 0.6, -w * 0.15, t + h * 0.8, 0, t + h);
        ctx.bezierCurveTo(w * 0.15, t + h * 0.8, w / 2, t + h * 0.6, w / 2, t + h * 0.3);
        ctx.bezierCurveTo(w / 2, t, 0, t, 0, t + h * 0.3);
    } else if (shape === 'star') {
        const R = Math.min(w, h) / 2, r = R * 0.45;
        for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? R : r;
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * rad, Math.sin(a) * rad);
        }
    } else {
        ctx.rect(-w / 2, -h / 2, w, h);
    }
    ctx.closePath();
}

/** Ukuran kotak pembatas sebuah elemen (teks diukur sesungguhnya). Dipakai editor untuk seleksi. */
function textFont(el) {
    return `${el.weight ? `${el.weight} ` : ''}${el.size || 60}px "${el.font || 'Fredoka'}", Arial, sans-serif`;
}

/** Pecah teks jadi baris-baris selebar `maxW`. `last` = baris terakhir paragraf (tidak di-justify). */
function wrapLines(ctx, text, maxW) {
    const out = [];
    String(text || '').split('\n').forEach((par) => {
        if (par === '') { out.push({ text: '', last: true }); return; }
        let line = '';
        par.split(/\s+/).filter(Boolean).forEach((word) => {
            const t = line ? `${line} ${word}` : word;
            if (line && ctx.measureText(t).width > maxW) {
                out.push({ text: line, last: false });
                line = word;
            } else {
                line = t;
            }
        });
        out.push({ text: line, last: true });
    });
    return out;
}

function textLines(ctx, el) {
    return el.wrap ? wrapLines(ctx, el.text, el.w) : [{ text: el.text || '', last: true }];
}

/** Ukuran kotak pembatas sebuah elemen (teks diukur sesungguhnya). Dipakai editor untuk seleksi. */
export function elementSize(ctx, el) {
    if (el.type === 'text' && el.w) {
        ctx.save();
        ctx.font = textFont(el);
        const lh = el.lineHeight || (el.size || 60) * 1.15;
        const n = textLines(ctx, el).length;
        ctx.restore();
        return { w: el.w, h: Math.max(lh, n * lh) };
    }
    if (el.type === 'text' || el.type === 'emoji') {
        ctx.save();
        ctx.font = el.type === 'text' ? textFont(el) : `${el.size || 80}px ${EMOJI_FONT}`;
        const w = ctx.measureText(el.text || ' ').width;
        ctx.restore();
        return { w: Math.max(w, 20), h: (el.size || 60) * 1.15 };
    }
    return { w: el.w || 100, h: el.h || 100 };
}

/**
 * Teks dalam kotak (el.w diisi): x,y = titik tengah kotak; mendukung wrap, align
 * (left/center/right/justify), lineHeight, weight dan spacing (jarak antarhuruf).
 */
function drawTextBox(ctx, el) {
    const w = el.w;
    const lh = el.lineHeight || (el.size || 60) * 1.15;
    const align = el.align || 'center';
    const lines = textLines(ctx, el);
    const top = -(lines.length * lh) / 2;

    lines.forEach((ln, i) => {
        const y = top + lh * (i + 0.5);
        const words = ln.text.split(' ');
        if (align === 'justify' && !ln.last && words.length > 1) {
            const widths = words.map((t) => ctx.measureText(t).width);
            const gap = (w - widths.reduce((a, b) => a + b, 0)) / (words.length - 1);
            let x = -w / 2;
            ctx.textAlign = 'left';
            words.forEach((t, k) => { ctx.fillText(t, x, y); x += widths[k] + gap; });
            return;
        }
        ctx.textAlign = align === 'justify' ? 'left' : align;
        const x = align === 'left' || align === 'justify' ? -w / 2 : align === 'right' ? w / 2 : 0;
        ctx.fillText(ln.text, x, y);
    });
}

function drawElement(ctx, el, images) {
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate((el.r || 0) * Math.PI / 180);
    ctx.globalAlpha = el.opacity ?? 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (el.type === 'text') {
        ctx.font = textFont(el);
        ctx.fillStyle = el.color || '#111111';
        if (el.spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${el.spacing}px`;
        if (el.w) drawTextBox(ctx, el);
        else ctx.fillText(el.text || '', 0, 0);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    } else if (el.type === 'emoji') {
        ctx.font = `${el.size || 80}px ${EMOJI_FONT}`;
        ctx.fillText(el.text || '', 0, 0);
    } else if (el.type === 'shape') {
        shapePath(ctx, el.shape || 'rect', el.w || 100, el.h || 100);
        ctx.fillStyle = el.color || '#ffffff';
        ctx.fill();
    } else if (el.type === 'image') {
        const img = images.get(el.src);
        if (img) ctx.drawImage(img, -(el.w || 100) / 2, -(el.h || 100) / 2, el.w || 100, el.h || 100);
    }
    ctx.restore();
}

/**
 * Apakah elemen digambar di BAWAH foto? Pakai properti `layer` bila ada; kalau tidak
 * (template bawaan) tebak: bentuk besar seperti kertas polaroid dianggap alas.
 */
export function isUnder(el, layout) {
    if (el.layer) return el.layer === 'under';
    return el.type === 'shape' && el.w > layout.width * 0.6 && el.h > 200;
}

/**
 * Gambar seluruh template.
 * @param photos  array CanvasImageSource | null, satu per slot
 * @param opts    { filter: 'template'|'none'|..., placeholders: bool, images: Map dari prepareLayout }
 */
export function drawTemplate(ctx, layout, photos = [], opts = {}) {
    const o = { filter: 'template', placeholders: false, images: new Map(), ...opts };
    ctx.save();
    ctx.clearRect(0, 0, layout.width, layout.height);
    drawBackground(ctx, layout, o.images);

    // urutan: elemen "dasar" (mis. kertas polaroid) lebih dulu, lalu foto, lalu hiasan
    const under = [], over = [];
    (layout.elements || []).forEach((e) => (isUnder(e, layout) ? under : over).push(e));
    under.forEach((e) => drawElement(ctx, e, o.images));
    layout.slots.forEach((s, i) => drawSlot(ctx, s, i, photos[i] || null, o));
    over.forEach((e) => drawElement(ctx, e, o.images));
    ctx.restore();
}

/** Render template ke canvas baru berukuran `maxWidth` (untuk thumbnail). */
export async function renderThumbnail(canvas, layout, maxWidth = 360) {
    const images = await prepareLayout(layout);
    const scale = maxWidth / layout.width;
    canvas.width = Math.round(layout.width * scale);
    canvas.height = Math.round(layout.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    drawTemplate(ctx, layout, [], { placeholders: true, images });
}
