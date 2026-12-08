<x-app-layout>
    <h1 class="pb-title">Galeri Fotoku</h1>
    <p class="pb-sub">Semua hasil foto yang kamu simpan.</p>

    <div class="pb-grid">
        @forelse ($photos as $photo)
            <div class="pb-photo">
                <a href="{{ route('photos.share', $photo->token) }}"><img src="{{ $photo->url }}" alt="Foto {{ $photo->template?->name }}" loading="lazy"></a>
                <div class="pb-muted" style="font-size:.85rem">{{ $photo->template?->name ?? 'Template dihapus' }} · {{ $photo->created_at->diffForHumans() }}@if ($photo->has_video) · 🎬 video @endif</div>
                <div class="pb-tcard-actions">
                    <a href="{{ $photo->url }}" download class="pb-btn pb-btn-sm pb-btn-mint">⬇ Unduh</a>
                    <a href="{{ route('photos.share', $photo->token) }}" class="pb-btn pb-btn-sm">🔗 Link</a>
                    <form method="POST" action="{{ route('photos.destroy', $photo) }}" onsubmit="return confirm('Hapus foto ini?')">
                        @csrf @method('DELETE')
                        <button class="pb-btn pb-btn-sm pb-btn-danger">🗑️</button>
                    </form>
                </div>
            </div>
        @empty
            <div class="pb-card" style="grid-column:1/-1;text-align:center">
                <div style="font-size:3rem">📸</div>
                <h3 style="margin:6px 0">Belum ada foto</h3>
                <p class="pb-muted">Ambil foto di booth lalu tekan "Simpan & bagikan".</p>
                <a href="{{ route('templates.index') }}" class="pb-btn pb-btn-primary">Pilih template</a>
            </div>
        @endforelse
    </div>

    <div style="margin-top:24px">{{ $photos->links() }}</div>
</x-app-layout>
