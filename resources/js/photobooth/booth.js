import QRCode from 'qrcode';
import { FILTERS, drawTemplate, drawFilterThumb, prepareLayout } from './renderer';

const root = document.getElementById('booth');
if (root) initBooth(root);

/* format rekaman: klip per pose (ringan) dan video akhir (mp4 diutamakan agar mudah dibuka di HP / WhatsApp) */
const CLIP_MIMES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
const OUT_MIMES = ['video/webm;codecs=vp8', 'video/webm', 'video/webm;codecs=vp9', 'video/mp4;codecs=avc1.42E01E', 'video/mp4'];
const VIDEO_MAX_WIDTH = 480; // lebar video hasil (px); tinggi mengikuti rasio template
const CLIP_LEAD_SECONDS = 3; // klip diambil dari N detik sebelum jepretan
const CLIP_AFTER_MS = 2000; // klip tetap direkam N milidetik setelah jepretan (3 dtk + 2 dtk = klip 5 detik)

const pickMime = (list) => (window.MediaRecorder?.isTypeSupported ? list.find((t) => MediaRecorder.isTypeSupported(t)) || '' : '');
const extOf = (type) => (String(type).includes('mp4') ? 'mp4' : 'webm');

function initBooth(root) {
    const layout = JSON.parse(root.dataset.layout);
    const saveUrl = root.dataset.saveUrl;
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content;

    const $ = (id) => document.getElementById(id);
    const video = $('cam');
    const preview = $('preview');
    const countdownEl = $('countdown');
    const flashEl = $('flash');
    const statusEl = $('status');
    const camError = $('cam-error');
    const startBtn = $('btn-start');
    const shareBox = $('share-box');

    const state = {
        photos: new Array(layout.slots.length).fill(null),
        filter: 'template',
        mirror: true,
        seconds: 3,
        running: false,
        runId: 0,
        images: new Map(),
        stream: null,
        clips: new Array(layout.slots.length).fill(null), // klip video per slot: {video, url, mirror, ms}
        saving: false,
        lastVideo: null,
    };

    const slotCanvases = [];

    preview.width = layout.width;
    preview.height = layout.height;
    const ctx = preview.getContext('2d');

    /* ---------- render ---------- */
    /** Sumber gambar tiap slot: klip video yang sedang berputar bila ada, kalau tidak foto diamnya. */
    function slotSource(i) {
        const clip = state.clips[i];
        const v = clip?.video;
        if (v && v.readyState >= 2 && v.videoWidth) {
            const c = (slotCanvases[i] ||= document.createElement('canvas'));
            if (c.width !== v.videoWidth || c.height !== v.videoHeight) { c.width = v.videoWidth; c.height = v.videoHeight; }
            const g = c.getContext('2d');
            g.save();
            if (clip.mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
            g.drawImage(v, 0, 0, c.width, c.height);
            g.restore();
            return c;
        }
        return state.photos[i];
    }
    const sources = () => state.photos.map((_, i) => slotSource(i));

    function draw() {
        drawTemplate(ctx, layout, sources(), {
            filter: state.filter,
            placeholders: true,
            fast: true,
            images: state.images,
        });
    }

    // pratinjau ikut bergerak: foto di dalam frame diputar sebagai video (looping)
    (function loop() {
        if (!document.hidden && !state.saving && state.clips.some(Boolean)) draw();
        requestAnimationFrame(loop);
    })();

    function render() {
        draw();
        setTimeout(() => refreshThumbs(), 0);
        const done = state.photos.filter(Boolean).length;
        const all = done === state.photos.length;
        $('btn-download').disabled = !all;
        $('btn-save').disabled = !all;
        $('btn-print').disabled = !all;
        $('btn-download-video').disabled = !state.lastVideo;
        $('progress').textContent = `${done} / ${state.photos.length} foto`;
        $('progress-bar').style.width = `${(done / state.photos.length) * 100}%`;
    }

    prepareLayout(layout).then((imgs) => { state.images = imgs; render(); });
    render();

    /* ---------- kamera ---------- */
    async function startCamera() {
        if (!navigator.mediaDevices?.getUserMedia) {
            showCamError('Browser ini tidak mendukung kamera. Gunakan tombol "Unggah foto" sebagai gantinya.');
            return;
        }
        try {
            state.stream?.getTracks().forEach((t) => t.stop());
            state.stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
                audio: false,
            });
            video.srcObject = state.stream;
            await video.play();
            camError.hidden = true;
            video.classList.toggle('mirror', state.mirror);
            startBtn.disabled = false;
        } catch (e) {
            const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
            showCamError(denied
                ? 'Akses kamera ditolak. Izinkan kamera di pengaturan browser, lalu klik "Coba lagi". (Kamera hanya bisa jalan di https atau localhost.)'
                : 'Kamera tidak ditemukan atau sedang dipakai aplikasi lain.');
        }
    }

    function showCamError(msg) {
        camError.hidden = false;
        $('cam-error-text').textContent = msg;
        startBtn.disabled = true;
    }

    $('btn-retry-cam').addEventListener('click', startCamera);

    /* ---------- suara & efek ---------- */
    let audio;
    function beep(freq = 660, ms = 90) {
        try {
            audio ||= new (window.AudioContext || window.webkitAudioContext)();
            const o = audio.createOscillator();
            const g = audio.createGain();
            o.frequency.value = freq;
            g.gain.value = 0.06;
            o.connect(g).connect(audio.destination);
            o.start();
            o.stop(audio.currentTime + ms / 1000);
        } catch { /* audio opsional */ }
    }

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    function flash() {
        flashEl.classList.remove('go');
        void flashEl.offsetWidth; // restart animasi
        flashEl.classList.add('go');
    }

    /* ---------- pengambilan foto ---------- */
    function snap() {
        const c = document.createElement('canvas');
        c.width = video.videoWidth || 1280;
        c.height = video.videoHeight || 960;
        const g = c.getContext('2d');
        if (state.mirror) {
            g.translate(c.width, 0);
            g.scale(-1, 1);
        }
        g.drawImage(video, 0, 0, c.width, c.height);
        return c;
    }

    /* ---------- klip video per pose ---------- */
    function startClip() {
        if (!state.stream || !window.MediaRecorder) return null;
        try {
            const mime = pickMime(CLIP_MIMES);
            const rec = new MediaRecorder(state.stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 1500000 });
            const chunks = [];
            rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
            const done = new Promise((res) => { rec.onstop = () => res(new Blob(chunks, { type: rec.mimeType || mime || 'video/webm' })); });
            const t0 = performance.now();
            const mirror = state.mirror;
            rec.start(200);
            return {
                stop: async () => {
                    if (rec.state !== 'inactive') rec.stop();
                    return { blob: await done, ms: performance.now() - t0, mirror };
                },
            };
        } catch {
            return null; // perekaman tidak didukung: foto tetap jalan, hanya tanpa video
        }
    }

    function clearClip(i) {
        const c = state.clips[i];
        if (!c) return;
        c.video.pause();
        c.video.remove();
        URL.revokeObjectURL(c.url);
        state.clips[i] = null;
        state.lastVideo = null;
    }

    function setClip(i, { blob, ms, mirror }) {
        clearClip(i);
        if (!blob || blob.size < 1000) return;
        const url = URL.createObjectURL(blob);
        const video = document.createElement('video');
        video.className = 'pb-clip';
        video.muted = true; video.loop = true; video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.src = url;
        document.body.appendChild(video);
        video.play().catch(() => {});
        state.clips[i] = { video, url, ms, mirror };
        state.lastVideo = null;
    }

    async function runSequence(indexes) {
        const run = ++state.runId;
        state.running = true;
        startBtn.textContent = '■ Berhenti';
        shareBox.hidden = true;
        setStatus('');

        for (const i of indexes) {
            let clip = null;
            const abort = () => { clip?.stop(); return finishRun(); };
            for (let n = state.seconds; n > 0; n--) {
                if (run !== state.runId) return abort();
                if (n === Math.min(CLIP_LEAD_SECONDS, state.seconds)) clip = startClip();
                countdownEl.textContent = n;
                countdownEl.classList.remove('pop');
                void countdownEl.offsetWidth;
                countdownEl.classList.add('pop');
                setStatus(`Foto ${i + 1} dari ${layout.slots.length} — bersiap!`);
                beep(520, 80);
                await wait(1000);
            }
            if (run !== state.runId) return abort();
            countdownEl.textContent = '';
            beep(980, 160);
            flash();
            state.photos[i] = snap();
            render();
            await wait(clip ? CLIP_AFTER_MS : 650);
            if (clip) setClip(i, await clip.stop());
            else clearClip(i);
        }
        finishRun(true);
        if (state.photos.every(Boolean) && $('auto-save').checked) saveSession();
    }

    function finishRun(completed = false) {
        state.running = false;
        countdownEl.textContent = '';
        startBtn.textContent = state.photos.some(Boolean) ? '● Lanjut / ulangi' : '● Mulai Foto';
        setStatus(completed && state.photos.every(Boolean)
            ? ($('auto-save').checked ? 'Selesai! Menyiapkan video & QR…' : 'Selesai! Tekan "Simpan & buat QR" untuk dapat video & QR 🎉')
            : '');
    }

    startBtn.addEventListener('click', () => {
        if (state.saving) return;
        if (state.running) { state.runId++; return; }
        let todo = state.photos.map((p, i) => (p ? null : i)).filter((i) => i !== null);
        if (todo.length === 0) { // semua terisi → ulang dari awal
            state.photos.fill(null);
            state.clips.forEach((_, i) => clearClip(i));
            todo = state.photos.map((_, i) => i);
            render();
        }
        runSequence(todo);
    });

    $('btn-reset').addEventListener('click', () => {
        if (state.saving) return;
        state.runId++;
        state.photos.fill(null);
        state.clips.forEach((_, i) => clearClip(i));
        shareBox.hidden = true;
        render();
        finishRun();
    });

    /* klik slot di preview untuk foto ulang slot itu saja */
    preview.addEventListener('click', (e) => {
        if (state.running || state.saving || !state.stream) return;
        const rect = preview.getBoundingClientRect();
        const px = (e.clientX - rect.left) * (layout.width / rect.width);
        const py = (e.clientY - rect.top) * (layout.height / rect.height);
        const hit = layout.slots.findIndex((s) => {
            const a = -(s.r || 0) * Math.PI / 180;
            const dx = px - s.x, dy = py - s.y;
            const lx = dx * Math.cos(a) - dy * Math.sin(a);
            const ly = dx * Math.sin(a) + dy * Math.cos(a);
            return Math.abs(lx) <= s.w / 2 && Math.abs(ly) <= s.h / 2;
        });
        if (hit >= 0) runSequence([hit]);
    });

    /* ---------- opsi ---------- */
    $('mirror').addEventListener('change', (e) => {
        state.mirror = e.target.checked;
        video.classList.toggle('mirror', state.mirror);
    });

    $('countdown-sec').addEventListener('change', (e) => { state.seconds = +e.target.value; });

    /* ---------- grid filter bergaya Jepreto: thumbnail = foto/kamera dengan filter ---------- */
    const filterBox = $('filters');
    const tiles = [];
    const liveCanvas = document.createElement('canvas');

    Object.entries(FILTERS).forEach(([key, f]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pb-ftile' + (key === state.filter ? ' active' : '');
        b.title = f.label;
        const cv = document.createElement('canvas');
        cv.width = 150; cv.height = 170;
        const label = document.createElement('span');
        label.textContent = key === 'template' ? 'Template' : f.label;
        b.append(cv, label);
        b.addEventListener('click', () => {
            state.filter = key;
            tiles.forEach((t) => t.btn.classList.toggle('active', t.btn === b));
            render();
        });
        filterBox.appendChild(b);
        tiles.push({ key, btn: b, cv });
    });

    /** Sumber contoh: foto pertama yang sudah diambil, kalau belum ada pakai frame kamera langsung. */
    function sampleSource() {
        const shot = state.photos.find(Boolean);
        if (shot) return { src: shot, live: false };
        if (video.readyState >= 2 && video.videoWidth) {
            const k = Math.min(1, 480 / video.videoWidth);
            liveCanvas.width = Math.round(video.videoWidth * k);
            liveCanvas.height = Math.round(video.videoHeight * k);
            const g = liveCanvas.getContext('2d');
            g.save();
            if (state.mirror) { g.translate(liveCanvas.width, 0); g.scale(-1, 1); }
            g.drawImage(video, 0, 0, liveCanvas.width, liveCanvas.height);
            g.restore();
            return { src: liveCanvas, live: true };
        }
        return null;
    }

    let thumbShot = null;
    function refreshThumbs(force = false) {
        if (document.hidden || state.saving || state.running) return;
        const s = sampleSource();
        if (!s) return;
        if (!s.live && s.src === thumbShot && !force) return; // foto belum berubah
        thumbShot = s.live ? null : s.src;
        tiles.forEach((t) => drawFilterThumb(t.cv, s.src, t.key === 'template' ? 'none' : t.key));
    }
    setInterval(refreshThumbs, 500);

    /* ---------- unggah foto (cadangan kalau tidak ada kamera) ---------- */
    $('file-input').addEventListener('change', async (e) => {
        const files = [...e.target.files];
        e.target.value = '';
        for (const file of files) {
            const idx = state.photos.findIndex((p) => !p);
            if (idx === -1) break;
            try {
                const bmp = await createImageBitmap(file);
                const c = document.createElement('canvas');
                c.width = bmp.width; c.height = bmp.height;
                c.getContext('2d').drawImage(bmp, 0, 0);
                state.photos[idx] = c;
                clearClip(idx); // foto unggahan tidak punya video: tampil sebagai foto diam
            } catch {
                setStatus('Satu file tidak bisa dibaca sebagai gambar.');
            }
        }
        render();
        finishRun();
    });

    /* ---------- hasil: unduh / cetak / simpan ---------- */
    function finalCanvas() {
        // render ulang tanpa placeholder & tanpa seleksi, di kanvas terpisah
        const c = document.createElement('canvas');
        c.width = layout.width; c.height = layout.height;
        drawTemplate(c.getContext('2d'), layout, state.photos, { filter: state.filter, images: state.images });
        return c;
    }

    $('btn-download').addEventListener('click', () => {
        finalCanvas().toBlob((blob) => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `photobooth-${Date.now()}.png`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        }, 'image/png');
    });

    $('btn-print').addEventListener('click', () => {
        const url = finalCanvas().toDataURL('image/png');
        const w = window.open('', '_blank');
        if (!w) { setStatus('Pop-up diblokir browser, izinkan dulu untuk mencetak.'); return; }
        w.document.write(`<title>Cetak</title><style>@page{margin:0}body{margin:0;display:grid;place-items:center;min-height:100vh}img{max-width:100%;max-height:100vh}</style><img src="${url}" onload="setTimeout(()=>{print();close()},300)">`);
        w.document.close();
    });

    /* ---------- video akhir: frame + semua klip bergerak, direkam dari kanvas ---------- */
    async function buildVideo(onProgress) {
        if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
        const clips = state.clips.filter(Boolean);
        if (!clips.length) return null;

        const scale = Math.min(1, VIDEO_MAX_WIDTH / layout.width);
        const W = Math.round((layout.width * scale) / 2) * 2; // lebar/tinggi genap (syarat H.264)
        const H = Math.round((layout.height * scale) / 2) * 2;
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const g = c.getContext('2d');

        // mulai semua klip dari awal supaya serempak; durasi = dua putaran klip terpanjang
        await Promise.all(clips.map(async (cl) => { try { cl.video.currentTime = 0; await cl.video.play(); } catch { /* lanjut */ } }));
        const seconds = Math.min(12, Math.max(4, (2 * Math.max(...clips.map((cl) => cl.ms))) / 1000));

        const mime = pickMime(OUT_MIMES);
        const rec = new MediaRecorder(c.captureStream(24), { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 1500000 });
        const chunks = [];
        rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        const stopped = new Promise((res) => { rec.onstop = res; });

        const t0 = performance.now();
        rec.start(250);
        await new Promise((resolve) => {
            const tick = () => {
                g.setTransform(W / layout.width, 0, 0, H / layout.height, 0, 0);
                drawTemplate(g, layout, sources(), { filter: state.filter, images: state.images, fast: true });
                const p = (performance.now() - t0) / (seconds * 1000);
                onProgress?.(Math.min(1, p));
                if (p >= 1) resolve(); else requestAnimationFrame(tick);
            };
            tick();
        });
        rec.stop();
        await stopped;

        return new Blob(chunks, { type: rec.mimeType || mime || 'video/webm' });
    }

    const toBlob = (canvas, type, q) => new Promise((res) => canvas.toBlob(res, type, q));

    /** Foto asli satu slot (tanpa frame) sebagai JPEG, sisi terpanjang maks 2400px. */
    function shotBlob(src) {
        const k = Math.min(1, 2400 / Math.max(src.width, src.height));
        const c = document.createElement('canvas');
        c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
        c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
        return toBlob(c, 'image/jpeg', 0.92);
    }

    function showQr(url) {
        $('share-link').value = url;
        $('share-open').href = url;
        shareBox.hidden = false;
        QRCode.toCanvas($('qr-canvas'), url, { width: 480, margin: 2, errorCorrectionLevel: 'M' }).catch(() => {});
        if (/^https?:\/\/(localhost|127\.|\[::1\])/.test(url)) {
            $('qr-warn').hidden = false; // QR berisi localhost → tidak bisa dibuka dari HP
        } else {
            $('qr-warn').hidden = true;
        }
    }

    /** Buat video → unggah (hasil akhir + semua foto + video) → tampilkan QR. */
    async function saveSession() {
        if (state.saving || !state.photos.every(Boolean)) return;
        state.saving = true;
        const btn = $('btn-save');
        btn.disabled = true;
        shareBox.hidden = true;
        $('btn-download-video').disabled = true;
        try {
            let video = null;
            if (state.clips.some(Boolean)) {
                setStatus('Membuat video… 0%');
                video = await buildVideo((p) => setStatus(`Membuat video… ${Math.round(p * 100)}%`));
                state.lastVideo = video;
            }

            setStatus('Mengunggah foto & video…');
            const fd = new FormData();
            fd.append('image', await toBlob(finalCanvas(), 'image/png'), 'hasil.png');
            for (let i = 0; i < state.photos.length; i++) {
                fd.append('shots[]', await shotBlob(state.photos[i]), `foto-${i + 1}.jpg`);
            }
            if (video) fd.append('video', video, `video.${extOf(video.type)}`);

            const res = await fetch(saveUrl, {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                body: fd,
            });
            if (!res.ok) {
                throw new Error(res.status === 413 || res.status === 422
                    ? `${res.status} — file terlalu besar? naikkan upload_max_filesize & post_max_size di php.ini`
                    : res.status);
            }
            const data = await res.json();
            showQr(data.share);
            setStatus(video
                ? 'Selesai! Scan QR di bawah pakai HP untuk lihat video & semua foto 🎉'
                : 'Tersimpan! Scan QR di bawah pakai HP untuk lihat & unduh foto 🎉');
        } catch (err) {
            setStatus(`Gagal menyimpan (${err.message || 'error'}). Tekan "Simpan & buat QR" untuk coba lagi.`);
        } finally {
            state.saving = false;
            render();
        }
    }

    $('btn-save').addEventListener('click', saveSession);

    $('btn-download-video').addEventListener('click', () => {
        if (!state.lastVideo) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(state.lastVideo);
        a.download = `photobooth-${Date.now()}.${extOf(state.lastVideo.type)}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });

    $('btn-copy').addEventListener('click', async () => {
        const input = $('share-link');
        input.select();
        try { await navigator.clipboard.writeText(input.value); } catch { document.execCommand('copy'); }
        $('btn-copy').textContent = 'Tersalin ✓';
        setTimeout(() => { $('btn-copy').textContent = 'Salin'; }, 1500);
    });

    function setStatus(msg) { statusEl.textContent = msg; }

    window.addEventListener('beforeunload', () => state.stream?.getTracks().forEach((t) => t.stop()));

    startBtn.disabled = true;
    startCamera();
}