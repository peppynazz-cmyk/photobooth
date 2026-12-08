<?php

namespace App\Models\Concerns;

use App\Models\Photo;
use App\Models\Template;
use Illuminate\Database\Eloquent\Relations\HasMany;

trait HasPhotobooth
{
    public function templates(): HasMany
    {
        return $this->hasMany(Template::class);
    }

    public function photos(): HasMany
    {
        return $this->hasMany(Photo::class);
    }
}
