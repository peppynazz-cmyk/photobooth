# SnapBooth

Aplikasi photobooth berbasis web dengan editor template kustom dan fitur berbagi foto melalui tautan/QR.

## Fitur
- Registrasi, login, dan profil pengguna
- Template bawaan dan editor template kustom
- Pengambilan foto lewat kamera, unduh foto dan video
- Berbagi hasil lewat tautan/QR
- Galeri foto pribadi

## Teknologi
Laravel 12, PHP 8.2+, SQLite, Vite, Tailwind CSS, Alpine.js

## Cara Menjalankan
```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate        # jawab "yes" jika diminta membuat database SQLite
php artisan db:seed --class=TemplateSeeder
php artisan storage:link
npm install
npm run build
php artisan serve
```

## Tim
- Fina Nailatul Izzah (25781060)
- Peppy Nazzifah (25781070)
- Zam Zam Putra Rahmadani (25781105)

Mata kuliah Pemrograman Web III, Politeknik Negeri Lampung. Dosen: Dwi Handoko, S.Kom., M.T.I.
