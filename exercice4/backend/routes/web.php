<?php

use Illuminate\Support\Facades\Route;

/*
 * The React build (`npm run build` in exercice4/frontend, into public/spa) serves three pages from one index.html:
 * the landing page (/), the company app (/app/...) and the Mission Control back office (/admin/...).
 * Static assets under public/spa/assets are served directly at /spa/assets.
 */
$spa = function () {
    $index = public_path('spa/index.html');
    abort_unless(is_file($index), 503, 'The frontend is not built yet: run npm run build in exercice4/frontend.');

    return response()->file($index, ['Cache-Control' => 'no-cache']);
};

Route::get('/', $spa)->name('home');
Route::get('/app/{path?}', $spa)->where('path', '.*')->name('dashboard');
Route::get('/admin/{path?}', $spa)->where('path', '.*')->name('backoffice');
Route::get('/inscription/{path?}', $spa)->where('path', '.*')->name('signup.page');
