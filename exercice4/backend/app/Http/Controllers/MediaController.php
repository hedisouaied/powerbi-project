<?php

namespace App\Http\Controllers;

use App\Models\SiteMedia;
use Illuminate\Http\Response;

/**
 * Images of the public site (/media/{id}), stored in the database. SVGs are served with a sandboxing policy so an
 * image can never run a script.
 */
class MediaController extends Controller
{
    public function show(SiteMedia $media): Response
    {
        return response($media->data, 200, [
            'Content-Type' => $media->mime,
            'Cache-Control' => 'public, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        ]);
    }
}
