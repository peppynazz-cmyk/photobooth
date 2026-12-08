<x-app-layout>
    <div class="pb-section-head" style="margin-top:0">
        <div>
            <h1 class="pb-title">{{ $template->name }}</h1>
            <p class="pb-sub" style="margin:0">{{ $template->slots_count }} foto · {{ $template->description ?: 'Siap difoto!' }}</p>
        </div>
        <div class="pb-cta" style="margin:0">
            @auth
                @if ($template->isOwnedBy(auth()->user()))
                    <a href="{{ route('templates.edit', $template) }}" class="pb-btn pb-btn-sm">✏️ Edit template</a>
                @endif
            @endauth
            <a href="{{ route('templates.index') }}" class="pb-btn pb-btn-sm">← Ganti template</a>
        </div>
    </div>

    <div id="booth" class="pb-booth"
         data-layout="{{ json_encode($template->layout) }}"
         data-save-url="{{ route('booth.save', $template) }}">

        {{-- KIRI: kamera --}}
        <section>
            <div class="pb-camwrap">
                <video id="cam" class="mirror" playsinline muted></video>
                <div id="countdown" class="pb-count"></div>
                <div id="flash" class="pb-flashfx"></div>
                <div id="cam-error" class="pb-camerr" hidden>
                    <div style="font-size:3rem">📷</div>
                    <p id="cam-error-text" style="margin:0"></p>
                    <div class="pb-cta" style="justify-content:center;margin:0">
                        <button id="btn-retry-cam" type="button" class="pb-btn pb-btn-sm">Coba lagi</button>
                        <label for="file-input" class="pb-btn pb-btn-sm pb-btn-yellow">📁 Unggah foto</label>
                    </div>
                </div>
            </div>

            <div class="pb-controls">
                <div id="status" class="pb-status"></div>
                <div class="pb-progress"><div id="progress-bar"></div></div>
                <div style="display:flex;justify-content:space-between;font-weight:700"><span id="progress">0 / {{ $template->slots_count }} foto</span><span class="pb-muted" style="font-weight:500">Klik slot di hasil untuk foto ulang</span></div>

                <div class="pb-cta" style="margin:0">
                    <button id="btn-start" type="button" class="pb-btn pb-btn-primary pb-btn-lg" style="flex:1">● Mulai Foto</button>
                    <button id="btn-reset" type="button" class="pb-btn pb-btn-lg">↺ Ulang</button>
                </div>

                <div class="pb-card" style="box-shadow:var(--shadow-sm)">
                    <div class="pb-row" style="margin-bottom:12px">
                        <div class="pb-field" style="margin:0">
                            <label class="pb-label" for="countdown-sec">Hitung mundur</label>
                            <select id="countdown-sec" class="pb-select">
                                <option value="2">2 detik</option>
                                <option value="3" selected>3 detik</option>
                                <option value="5">5 detik</option>
                                <option value="8">8 detik</option>
                            </select>
                        </div>
                        <label class="pb-check" style="padding-top:18px"><input id="mirror" type="checkbox" checked> Mode cermin</label>
                    </div>
                    <div class="pb-label" style="margin-bottom:6px">Filter</div>
                    <div id="filters" class="pb-ftiles"></div>
                    <label class="pb-check" style="margin-top:12px"><input id="auto-save" type="checkbox" checked> Otomatis buat video &amp; QR setelah foto selesai</label>
                    <label class="pb-btn pb-btn-sm" style="margin-top:12px">📁 Atau unggah foto
                        <input id="file-input" type="file" accept="image/*" multiple hidden>
                    </label>
                </div>
            </div>
        </section>

        {{-- KANAN: hasil --}}
        <aside class="pb-result pb-card">
            <h2 style="margin:0 0 10px;font-size:1.3rem">Hasil fotomu</h2>
            <canvas id="preview" title="Klik slot untuk foto ulang"></canvas>
            <div class="actions">
                <button id="btn-download" type="button" class="pb-btn pb-btn-mint" disabled>⬇ Unduh PNG</button>
                <button id="btn-download-video" type="button" class="pb-btn pb-btn-mint" disabled>🎬 Unduh Video</button>
                <button id="btn-print" type="button" class="pb-btn" disabled>🖨 Cetak</button>
                <button id="btn-save" type="button" class="pb-btn pb-btn-violet" disabled>🔗 Simpan &amp; buat QR</button>
            </div>
            <div id="share-box" class="pb-share" hidden>
                <div class="pb-qr">
                    <canvas id="qr-canvas" width="480" height="480"></canvas>
                    <div class="pb-qr-cap">Scan dengan HP kamu</div>
                    <div class="pb-qr-sub">Lihat video &amp; unduh semua fotomu</div>
                </div>
                <p id="qr-warn" class="pb-qr-warn" hidden>
                    ⚠️ QR ini berisi alamat <b>localhost</b>, jadi tidak bisa dibuka dari HP. Isi <code>PHOTOBOOTH_PUBLIC_URL</code> di file <code>.env</code> dengan IP/domain yang bisa diakses HP.
                </p>
                <div class="pb-label" style="margin:12px 0 6px">Atau bagikan link</div>
                <div class="pb-row">
                    <input id="share-link" class="pb-input" readonly>
                    <button id="btn-copy" type="button" class="pb-btn pb-btn-sm" style="flex:0">Salin</button>
                </div>
                <a id="share-open" href="#" target="_blank" class="pb-muted" style="display:inline-block;margin-top:6px">Buka halaman →</a>
            </div>
        </aside>
    </div>
</x-app-layout>
