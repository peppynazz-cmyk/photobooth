<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ isset($title) ? $title.' · ' : '' }}{{ config('app.name', 'Photobooth') }}</title>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Caveat:wght@500;700&family=Fredoka:wght@400;500;600;700&family=Pacifico&family=Playfair+Display:wght@500;700&family=Crimson+Text:wght@400;600&family=Oswald:wght@500;600;700&family=Press+Start+2P&family=Space+Grotesk:wght@400;500;700&display=swap" rel="stylesheet">

    @vite(['resources/css/app.css', 'resources/js/app.js'])
    <link rel="stylesheet" href="{{ asset('css/photobooth-biru.css') }}?v={{ filemtime(public_path('css/photobooth-biru.css')) }}">
</head>
<body class="pb">
    <nav class="pb-nav">
        <div class="pb-nav-inner">
            <a href="{{ route('home') }}" class="pb-logo"><span class="pb-logo-mark">📸</span> Photobooth</a>

            <div class="pb-links">
                <a href="{{ route('templates.index') }}" class="pb-link {{ request()->routeIs('templates.index') ? 'active' : '' }}">Template</a>
                @auth
                    <a href="{{ route('templates.create') }}" class="pb-link {{ request()->routeIs('templates.create') ? 'active' : '' }}">✏️ Buat Template</a>
                    <a href="{{ route('photos.gallery') }}" class="pb-link {{ request()->routeIs('photos.gallery') ? 'active' : '' }}">Galeri Fotoku</a>
                    <a href="{{ route('dashboard') }}" class="pb-link {{ request()->routeIs('dashboard') ? 'active' : '' }}">Dashboard</a>
                @endauth
            </div>

            @auth
                <details class="pb-menu">
                    <summary class="pb-btn pb-btn-sm">{{ auth()->user()->name }} ▾</summary>
                    <div class="pb-menu-pop">
                        <a href="{{ route('profile.edit') }}">Profil</a>
                        <form method="POST" action="{{ route('logout') }}">
                            @csrf
                            <button type="submit">Keluar</button>
                        </form>
                    </div>
                </details>
            @else
                <a href="{{ route('login') }}" class="pb-link">Masuk</a>
                @if (Route::has('register'))
                    <a href="{{ route('register') }}" class="pb-btn pb-btn-primary pb-btn-sm">Daftar gratis</a>
                @endif
            @endauth
        </div>
    </nav>

    @isset($header)
        <header class="pb-wrap" style="padding-top:22px">{{ $header }}</header>
    @endisset

    <main class="pb-wrap pb-page">
        @if (session('status'))
            <div class="pb-flash">{{ session('status') }}</div>
        @endif
        {{ $slot }}
    </main>

    <div id="toast" class="pb-toast" role="status"></div>
</body>
</html>
