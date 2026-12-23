<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** Public website content managed from the back office (table site_posts). */
#[Fillable(['slug', 'title', 'category', 'excerpt', 'body', 'author', 'cover_id', 'status', 'published_at'])]
class SitePost extends Model
{
    protected $table = 'site_posts';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['published_at' => 'datetime'];
    }
}
