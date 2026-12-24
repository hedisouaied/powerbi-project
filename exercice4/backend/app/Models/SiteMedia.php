<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;

/** Public website content managed from the back office (table site_media). */
#[Fillable(['name', 'mime', 'size', 'data'])]
#[Hidden(['data'])]
class SiteMedia extends Model
{
    protected $table = 'site_media';
}
