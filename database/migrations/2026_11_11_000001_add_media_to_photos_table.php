<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('photos', function (Blueprint $table) {
            // video hasil render frame (mis. koran) yang foto-fotonya bergerak
            $table->string('video_path')->nullable()->after('path');
            // daftar path foto asli (satu per slot, tanpa frame) untuk diunduh lewat QR
            $table->json('shots')->nullable()->after('video_path');
        });
    }

    public function down(): void
    {
        Schema::table('photos', function (Blueprint $table) {
            $table->dropColumn(['video_path', 'shots']);
        });
    }
};
