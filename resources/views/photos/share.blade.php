<x-app-layout>
    <div class="pb-share-page">
        <h1 class="pb-title">Lihat fotoku! 📸</h1>
        <p class="pb-sub">Dibuat dengan template “{{ $photo->template?->name ?? 'Photobooth' }}”.</p>

        @if ($photo->has_video)
            <video src="{{ route('photos.video', $photo->token) }}" controls autoplay muted loop playsinline preload="auto"
                   poster="{{ $photo->url }}"></video>
            <div class="pb-cta" style="justify-content:center">
                <a href="{{ route('photos.video', [$photo->token, 'dl' => 1]) }}" class="pb-btn pb-btn-mint">🎬 Unduh video</a>
            </div>
        @endif

        <h2>Hasil akhir</h2>
        <img src="{{ $photo->url }}" alt="Hasil photobooth">
        <div class="pb-cta" style="justify-content:center">
            <a href="{{ $photo->url }}" download="photobooth.png" class="pb-btn pb-btn-mint">⬇ Unduh hasil akhir</a>
        </div>

        @if (count($photo->shots ?? []))
            <h2>Semua foto ({{ count($photo->shots) }})</h2>
            <div class="pb-shots">
                @foreach ($photo->shots as $i => $shot)
                    <figure>
                        <img src="{{ $photo->mediaUrl($shot) }}" alt="Foto {{ $i + 1 }}" loading="lazy">
                        <a href="{{ route('photos.shot', [$photo->token, $i]) }}" class="pb-btn pb-btn-sm">⬇ Foto {{ $i + 1 }}</a>
                    </figure>
                @endforeach
            </div>
        @endif

        <div class="pb-cta" style="justify-content:center;margin-top:22px">
            <a href="{{ route('photos.zip', $photo->token) }}" class="pb-btn pb-btn-violet">📦 Unduh semuanya (ZIP)</a>
            @if ($photo->template)
                <a href="{{ route('booth.show', $photo->template) }}" class="pb-btn pb-btn-primary">Coba template ini</a>
            @endif
        </div>
    </div>
</x-app-layout>
