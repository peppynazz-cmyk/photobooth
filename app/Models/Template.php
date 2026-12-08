<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Template extends Model
{
    protected $fillable = [
        'user_id', 'name', 'category', 'description',
        'slots_count', 'is_public', 'layout',
    ];

    protected $casts = [
        'layout' => 'array',
        'is_public' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function photos(): HasMany
    {
        return $this->hasMany(Photo::class);
    }

    public function isPreset(): bool
    {
        return $this->user_id === null;
    }

    public function isOwnedBy(?User $user): bool
    {
        return $user !== null && $this->user_id === $user->id;
    }

    /** Template yang boleh dilihat semua orang: preset + yang dipublikasikan. */
    public function scopeVisibleTo($query, ?User $user)
    {
        return $query->where(function ($q) use ($user) {
            $q->whereNull('user_id')->orWhere('is_public', true);
            if ($user) {
                $q->orWhere('user_id', $user->id);
            }
        });
    }
}
