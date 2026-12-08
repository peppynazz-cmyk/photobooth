{{-- Kartu template. Variabel: $t (Template). Tombol kelola tampil bila milik user yang login. --}}
<article class="pb-tcard" data-category="{{ $t->category }}">
    <div class="pb-tcard-img">
        <canvas data-layout="{{ json_encode($t->layout) }}" aria-label="Pratinjau {{ $t->name }}"></canvas>
    </div>
    <div class="pb-tcard-body">
        <h3>
            <span>{{ $t->name }}</span>
            <span class="pb-badge {{ $t->isPreset() ? 'violet' : 'pink' }}">{{ $t->isPreset() ? 'Bawaan' : 'Buatan user' }}</span>
        </h3>
        <div class="pb-muted" style="font-size:.85rem">
            {{ $t->slots_count }} foto{{ $t->description ? ' · '.\Illuminate\Support\Str::limit($t->description, 50) : '' }}
        </div>
        <div class="pb-tcard-actions">
            <a href="{{ route('booth.show', $t) }}" class="pb-btn pb-btn-primary pb-btn-sm">📸 Pakai</a>
            @auth
                @if ($t->isOwnedBy(auth()->user()))
                    <a href="{{ route('templates.edit', $t) }}" class="pb-btn pb-btn-sm">✏️ Edit</a>
                @endif
                <form method="POST" action="{{ route('templates.duplicate', $t) }}">
                    @csrf
                    <button class="pb-btn pb-btn-sm pb-btn-yellow" title="Salin lalu ubah sesukamu">🎨 Kustom</button>
                </form>
                @if ($t->isOwnedBy(auth()->user()) && ($manage ?? false))
                    <form method="POST" action="{{ route('templates.destroy', $t) }}" onsubmit="return confirm('Hapus template ini?')">
                        @csrf @method('DELETE')
                        <button class="pb-btn pb-btn-sm pb-btn-danger">🗑️</button>
                    </form>
                @endif
            @else
                <a href="{{ route('login') }}" class="pb-btn pb-btn-sm pb-btn-yellow" title="Masuk untuk membuat versimu sendiri">🎨 Kustom</a>
            @endauth
        </div>
    </div>
</article>
