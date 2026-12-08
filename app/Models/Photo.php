<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Photo extends Model
{
    protected $fillable = ['user_id', 'template_id', 'token', 'path', 'video_path', 'shots'];

    protected $casts = ['shots' => 'array'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(Template::class);
    }

    /**
     * URL relatif (/storage/...) sengaja dipakai, bukan Storage::url() yang memakai APP_URL:
     * kalau APP_URL=http://localhost, gambar tidak akan muncul ketika halaman dibuka dari HP.
     */
    public function mediaUrl(string $path): string
    {
        return '/storage/'.ltrim($path, '/');
    }

    public function getUrlAttribute(): string
    {
        return $this->mediaUrl($this->path);
    }

    public function getHasVideoAttribute(): bool
    {
        return filled($this->video_path);
    }

    /** URL halaman yang dibuka saat QR di-scan (pakai PHOTOBOOTH_PUBLIC_URL kalau diisi). */
    public function getShareUrlAttribute(): string
    {
        $base = config('photobooth.public_url');

        return $base
            ? rtrim($base, '/').route('photos.share', $this->token, false)
            : route('photos.share', $this->token);
    }

    /** Semua file milik foto ini (untuk dihapus bersamaan). */
    public function allPaths(): array
    {
        return array_values(array_filter([$this->path, $this->video_path, ...($this->shots ?? [])]));
    }
}
