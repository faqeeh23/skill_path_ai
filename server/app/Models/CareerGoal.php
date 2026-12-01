<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CareerGoal extends Model
{
    public const SUMMARY_COLUMNS = 'id,name,slug,icon_url,library_icons';

    public $timestamps = false;

    protected $fillable = [
        'name',
        'slug',
        'description',
        'icon_url',
        'icon_public_id',
        'library_icons',
    ];

    protected $hidden = [
        'icon_public_id',
    ];

    protected function casts(): array
    {
        return ['library_icons' => 'array'];
    }

    public function paths(): HasMany
    {
        return $this->hasMany(Path::class);
    }
}
