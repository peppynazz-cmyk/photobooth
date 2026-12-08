<?php

return [
    /*
    | Alamat dasar yang dimasukkan ke dalam QR code. HP pengunjung harus bisa membuka alamat ini.
    | Kalau booth dibuka lewat http://localhost, QR akan berisi "localhost" dan TIDAK bisa dibuka
    | dari HP — isi PHOTOBOOTH_PUBLIC_URL di .env dengan IP lokal (mis. http://192.168.1.10:8000),
    | domain, atau URL tunnel (ngrok / cloudflared). Kosongkan untuk memakai host saat ini.
    */
    'public_url' => env('PHOTOBOOTH_PUBLIC_URL'),
];
