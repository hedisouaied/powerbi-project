<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** Public website content managed from the back office (table site_clients). */
#[Fillable(['name', 'sector', 'city', 'story', 'modules', 'url', 'logo_id', 'is_sample', 'visible', 'position'])]
class SiteClient extends Model
{
    protected $table = 'site_clients';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['is_sample' => 'boolean', 'visible' => 'boolean'];
    }
}
