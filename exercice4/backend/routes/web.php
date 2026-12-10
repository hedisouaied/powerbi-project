<?php

use Illuminate\Support\Facades\Route;

Route::redirect('/', '/app/')->name('home');

/*
 * The React dashboard (built by `npm run build` in exercice4/frontend into public/spa). Every client-side path
 * returns the same index.html; static assets under public/spa/assets are served directly at /spa/assets.
 */
Route::get('/app/{path?}', function () {
    $index = public_path('spa/index.html');
    abort_unless(is_file($index), 503, 'The frontend is not built yet: run npm run build in exercice4/frontend.');

    return response()->file($index, ['Cache-Control' => 'no-cache']);
})->where('path', '.*')->name('dashboard');
