<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** Public website content managed from the back office (table site_messages). */
#[Fillable(['first_name', 'last_name', 'email', 'phone', 'company', 'size', 'topic', 'message', 'ip', 'read_at'])]
class SiteMessage extends Model
{
    protected $table = 'site_messages';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['read_at' => 'datetime'];
    }
}
