<x-app-layout>
    <div
        id="editor"
        data-layout="{{ $template ? json_encode($template->layout) : '' }}"
        data-save-url="{{ $template ? route('templates.update', $template) : route('templates.store') }}"
        data-method="{{ $template ? 'PUT' : 'POST' }}"
    >
        <div class="pb-topbar">
            <input id="tpl-name" class="pb-input" maxlength="60" placeholder="Nama template…" value="{{ $template?->name }}">
            <input id="tpl-desc" class="pb-input" maxlength="200" placeholder="Deskripsi singkat (opsional)" value="{{ $template?->description }}">
            <label class="pb-check"><input id="tpl-public" type="checkbox" {{ $template?->is_public ? 'checked' : '' }}> Publik</label>
            <span class="grow"></span>
            <button id="btn-undo" type="button" class="pb-btn pb-btn-sm" title="Urungkan (Ctrl+Z)">↶</button>
            <button id="btn-redo" type="button" class="pb-btn pb-btn-sm" title="Ulangi (Ctrl+Y)">↷</button>
            <button id="btn-save-tpl" type="button" class="pb-btn pb-btn-primary">💾 Simpan & coba</button>
        </div>

        <div class="pb-editor">
            {{-- KIRI: alat --}}
            <aside class="pb-panel">
                <h3>📐 Ukuran kanvas</h3>
                <div class="pb-field"><select id="size-preset" class="pb-select"><option value="">Pilih ukuran…</option></select></div>
                <div class="pb-row">
                    <input id="cw" class="pb-input" type="number" min="300" max="2400" aria-label="Lebar">
                    <span style="flex:0">×</span>
                    <input id="ch" class="pb-input" type="number" min="300" max="3600" aria-label="Tinggi">
                    <button id="btn-size" type="button" class="pb-btn pb-btn-sm" style="flex:0">OK</button>
                </div>

                <hr>
                <h3>🧩 Susunan foto cepat</h3>
                <div class="pb-chips">
                    <button type="button" class="pb-chip" data-quick="single">1 foto</button>
                    <button type="button" class="pb-chip" data-quick="strip3">Strip 3</button>
                    <button type="button" class="pb-chip" data-quick="strip4">Strip 4</button>
                    <button type="button" class="pb-chip" data-quick="grid2">Grid 2×2</button>
                </div>
                <p class="pb-hint">Mengganti semua slot foto. Teks & stiker tetap.</p>

                <hr>
                <h3>➕ Tambah</h3>
                <div class="pb-tools">
                    <button id="add-slot" type="button" class="pb-tool"><span>📷</span>Slot foto</button>
                    <button id="add-text" type="button" class="pb-tool"><span>🔤</span>Teks</button>
                    <button type="button" class="pb-tool" data-shape="rect"><span>⬛</span>Persegi</button>
                    <button type="button" class="pb-tool" data-shape="circle"><span>⚫</span>Lingkaran</button>
                    <button type="button" class="pb-tool" data-shape="heart"><span>❤️</span>Hati</button>
                    <button type="button" class="pb-tool" data-shape="star"><span>⭐</span>Bintang</button>
                </div>
                <label class="pb-btn pb-btn-sm pb-btn-block" style="margin-top:10px">🖼️ Unggah gambar / logo
                    <input id="file-sticker" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
                </label>

                <hr>
                <h3>😀 Emoji</h3>
                <div id="emoji-grid" class="pb-emoji-grid"></div>

                <hr>
                <h3>🎨 Latar belakang</h3>
                <div class="pb-field">
                    <select id="bg-type" class="pb-select">
                        <option value="color">Warna polos</option>
                        <option value="gradient">Gradasi</option>
                        <option value="image">Gambar sendiri</option>
                    </select>
                </div>
                <div id="bg-color-row" class="pb-row">
                    <input id="bg-color" class="pb-color" type="color" value="#ffffff" aria-label="Warna 1">
                    <input id="bg-color2" class="pb-color" type="color" value="#ffffff" aria-label="Warna 2">
                </div>
                <div id="bg-grad-row" class="pb-field" style="margin-top:8px" hidden>
                    <label class="pb-label">Arah gradasi</label>
                    <input id="bg-angle" class="pb-range" type="range" min="0" max="360" value="180">
                </div>
                <label id="bg-image-row" class="pb-btn pb-btn-sm pb-btn-block" hidden>Pilih gambar latar
                    <input id="bg-image" type="file" accept="image/png,image/jpeg,image/webp" hidden>
                </label>
                <div id="bg-swatches" class="pb-swatches" style="margin-top:10px"></div>
            </aside>

            {{-- TENGAH: kanvas --}}
            <section>
                <div class="pb-canvas-area">
                    <canvas id="canvas" width="600" height="1800"></canvas>
                </div>
                <p class="pb-hint" style="text-align:center">
                    Klik objek untuk memilih · seret untuk memindah · kotak di sudut untuk ubah ukuran · titik pink untuk memutar (tahan Shift = per 15°) ·
                    Panah = geser, Delete = hapus, Ctrl+Z = urungkan
                </p>
            </section>

            {{-- KANAN: properti --}}
            <aside class="pb-panel">
                <div id="props"></div>
            </aside>
        </div>
    </div>
</x-app-layout>
