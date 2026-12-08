<x-app-layout>
    <div class="pb-section-head" style="margin-top:0">
        <div>
            <h1 class="pb-title">Galeri Template</h1>
            <p class="pb-sub" style="margin:0">Pilih bingkai favoritmu, atau buat sendiri dari nol.</p>
        </div>
        @auth
            <a href="{{ route('templates.create') }}" class="pb-btn pb-btn-primary">✏️ Buat template baru</a>
        @else
            <a href="{{ route('register') }}" class="pb-btn pb-btn-primary">Daftar untuk membuat template</a>
        @endauth
    </div>

    <div class="pb-chips" style="margin-bottom:22px">
        <button type="button" class="pb-chip active" data-filter="all">Semua ({{ $templates->count() }})</button>
        @foreach ($categories as $c)
            <button type="button" class="pb-chip" data-filter="{{ $c }}">{{ ucfirst($c) }}</button>
        @endforeach
    </div>

    <div class="pb-grid">
        @forelse ($templates as $t)
            @include('templates._card', ['t' => $t])
        @empty
            <p class="pb-muted">Belum ada template. Jalankan <code>php artisan db:seed --class=TemplateSeeder</code>.</p>
        @endforelse
    </div>
</x-app-layout>
