<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ config('app.name', 'Photobooth') }}</title>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;700&display=swap" rel="stylesheet">

    @vite(['resources/css/app.css', 'resources/js/app.js'])
    <link rel="stylesheet" href="{{ asset('css/photobooth-biru.css') }}?v={{ filemtime(public_path('css/photobooth-biru.css')) }}">
</head>
<body class="pb">
    <div class="pb-auth">
        <div class="pb-auth-card">
            <a href="{{ route('home') }}" class="pb-logo" style="justify-content:center;margin-bottom:18px;font-size:2rem">
                <span class="pb-logo-mark">📸</span> Photobooth
            </a>
            <div class="pb-card">
                {{ $slot }}
            </div>
        </div>
    </div>
</body>
</html>
