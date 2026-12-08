<x-app-layout>
    <div class="pb-section-head" style="margin-top:0">
        <div>
            <h1 class="pb-title">Halo, {{ auth()->user()->name }}! 👋</h1>
            <p class="pb-sub" style="margin:0">Kelola template buatanmu di sini.</p>
        </div>
        <a href="{{ route('templates.create') }}" class="pb-btn pb-btn-primary pb-btn-lg">✏️ Template baru</a>
    </div>

    <div class="pb-features" style="margin-top:0">
        <div class="pb-card"><div class="pb-label">Template buatanmu</div><div class="display" style="font-size:2.6rem;font-weight:700">{{ $templates->count() }}</div></div>
        <div class="pb-card"><div class="pb-label">Foto tersimpan</div><div class="display" style="font-size:2.6rem;font-weight:700">{{ $photoCount }}</div><a href="{{ route('photos.gallery') }}" class="pb-muted">Buka galeri →</a></div>
    </div>

    <h2 style="font-size:1.6rem;margin:26px 0 14px">Template milikmu</h2>
    <div class="pb-grid">
        @forelse ($templates as $t)
            @include('templates._card', ['t' => $t, 'manage' => true])
        @empty
            <div class="pb-card" style="grid-column:1/-1;text-align:center">
                <div style="font-size:3rem">🎨</div>
                <h3 style="margin:6px 0">Belum ada template</h3>
                <p class="pb-muted">Mulai dari kanvas kosong, atau salin template bawaan lalu ubah sesukamu.</p>
                <a href="{{ route('templates.create') }}" class="pb-btn pb-btn-primary">Buat template pertamamu</a>
                <a href="{{ route('templates.index') }}" class="pb-btn">Lihat template bawaan</a>
            </div>
        @endforelse
    </div>
</x-app-layout>
