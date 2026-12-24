<?php

use App\Http\Controllers\MediaController;
use Illuminate\Http\Request;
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
Route::get('/media/{media}', [MediaController::class, 'show'])->whereNumber('media')->name('media.show');
// the public website's pages (rendered by the SPA)
Route::get('/{section}/{path?}', $spa)
    ->whereIn('section', ['fonctionnalites', 'solutions', 'tarifs', 'guide', 'blog', 'clients', 'partenaires', 'contact', 'a-propos'])
    ->where('path', '.*')->name('site.page');

// any other address: the public site's "page not found", with a real 404 status
Route::fallback(function (Request $request) {
    abort_if($request->is('api/*', 'media/*') || $request->expectsJson(), 404);

    $index = public_path('spa/index.html');
    abort_unless(is_file($index), 404);

    return response(file_get_contents($index), 404, ['Content-Type' => 'text/html; charset=utf-8', 'Cache-Control' => 'no-cache']);
})->where('fallbackPlaceholder', '^(?!api/|media/).*'); // API and media paths stay plain 404s, whatever the method
