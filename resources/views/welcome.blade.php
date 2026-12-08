<x-app-layout>
    <section class="pb-hero">
        <div>
            <span class="pb-badge pink">✨ Bikin template sendiri!</span>
            <h1 style="margin-top:14px">Photobooth <mark>buatanmu</mark> sendiri.</h1>
            <p>Foto langsung dari kamera dengan hitungan mundur, filter seru, dan bingkai yang <b>kamu desain sendiri</b> — atur posisi foto, tambah teks, stiker, emoji, sampai gambar latar. Unduh, cetak, atau bagikan lewat link.</p>
            <div class="pb-cta">
                @auth
                    <a href="{{ route('templates.create') }}" class="pb-btn pb-btn-primary pb-btn-lg">✏️ Desain Template</a>
                @else
                    <a href="{{ route('register') }}" class="pb-btn pb-btn-primary pb-btn-lg">✏️ Mulai Desain Gratis</a>
                @endauth
                <a href="{{ route('templates.index') }}" class="pb-btn pb-btn-lg">Lihat Template</a>
            </div>
        </div>
        <div class="pb-stage" aria-hidden="true">
            <div class="pb-strip-mock s1"><i></i><i></i><i></i><b>kawaii ♡</b></div>
            <div class="pb-strip-mock s2"><i></i><i></i><i></i><b>NEON</b></div>
            <div class="pb-strip-mock s3"><i></i><i></i><i></i><b>summer</b></div>
        </div>
    </section>

    <section class="pb-features">
        <div class="pb-card pb-feature"><div class="ico" style="background:var(--pink)">🎨</div><h3>Editor template bebas</h3><p>Seret, ubah ukuran, dan putar apa saja. Ukuran kanvas, jumlah foto (1–8), bingkai, sudut membulat — semua bisa diatur.</p></div>
        <div class="pb-card pb-feature"><div class="ico" style="background:var(--yellow)">⏱️</div><h3>Booth otomatis</h3><p>Hitungan mundur, efek flash, dan suara. Foto semua slot berurutan, atau ulangi satu foto saja dengan sekali klik.</p></div>
        <div class="pb-card pb-feature"><div class="ico" style="background:var(--mint)">🪄</div><h3>8 filter instan</h3><p>Hitam putih, sepia, vivid, dreamy, noir, dan lainnya — pasang untuk semua foto atau per slot di template.</p></div>
        <div class="pb-card pb-feature"><div class="ico" style="background:#c8b6ff">🔗</div><h3>Unduh & bagikan</h3><p>Simpan PNG resolusi penuh, cetak langsung, atau dapatkan link publik untuk dibagikan ke teman.</p></div>
    </section>

    <div class="pb-section-head">
        <div>
            <h2>Template pilihan</h2>
            <div class="pb-muted">Pakai langsung, atau salin lalu ubah jadi punyamu.</div>
        </div>
        <a href="{{ route('templates.index') }}" class="pb-btn pb-btn-sm">Semua template →</a>
    </div>
    <div class="pb-grid">
        @foreach ($featured as $t)
            @include('templates._card', ['t' => $t])
        @endforeach
    </div>
</x-app-layout>
