<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\FeedController;
use App\Http\Controllers\Api\ImportController;
use App\Http\Controllers\Api\Platform\AdminController;
use App\Http\Controllers\Api\Platform\AuthController as PlatformAuthController;
use App\Http\Controllers\Api\Platform\CompanyController;
use App\Http\Controllers\Api\Platform\ContentController;
use App\Http\Controllers\Api\Platform\PaymentController;
use App\Http\Controllers\Api\PreferenceController;
use App\Http\Controllers\Api\RecordController;
use App\Http\Controllers\Api\SchemaController;
use App\Http\Controllers\Api\SignupController;
use App\Http\Controllers\Api\SiteController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => ['ok' => true, 'app' => config('app.name')])->name('health');

Route::middleware('throttle:10,1')->group(function () {
    Route::post('/auth/login', [AuthController::class, 'login'])->name('auth.login');
    Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])->name('auth.reset');
    Route::post('/admin/login', [PlatformAuthController::class, 'login'])->name('platform.login');
});

// public website content (no sign-in)
Route::prefix('site')->name('site.')->group(function () {
    Route::get('/posts', [SiteController::class, 'posts'])->name('posts');
    Route::get('/posts/{slug}', [SiteController::class, 'post'])->name('post');
    Route::get('/partners', [SiteController::class, 'partners'])->name('partners');
    Route::get('/clients', [SiteController::class, 'clients'])->name('clients');
    Route::post('/contact', [SiteController::class, 'contact'])->middleware('throttle:5,10')->name('contact');
});

// self-service sign-up from the pricing page (no sign-in)
Route::get('/plans', [SignupController::class, 'plans'])->name('plans');
Route::post('/signup', [SignupController::class, 'store'])->middleware('throttle:10,60')->name('signup');
Route::middleware('throttle:20,1')->group(function () {
    Route::get('/checkout/{reference}', [SignupController::class, 'show'])->name('checkout.show');
    Route::post('/checkout/{reference}/pay', [SignupController::class, 'pay'])->name('checkout.pay');
    Route::get('/checkout/{reference}/complete', [SignupController::class, 'complete'])->name('checkout.complete');
});

// Mission Control back office: platform_admins only
Route::middleware('auth:platform')->prefix('admin')->name('platform.')->group(function () {
    Route::get('/me', [PlatformAuthController::class, 'me'])->name('me');
    Route::post('/logout', [PlatformAuthController::class, 'logout'])->name('logout');
    Route::put('/me/password', [AdminController::class, 'password'])->name('password');
    Route::get('/payments', [PaymentController::class, 'index'])->name('payments.index');
    Route::get('/companies', [CompanyController::class, 'index'])->name('companies.index');
    Route::post('/companies', [CompanyController::class, 'store'])->name('companies.store');
    Route::post('/companies/{company}/link', [CompanyController::class, 'link'])->name('companies.link');
    Route::patch('/companies/{company}', [CompanyController::class, 'update'])->name('companies.update');
    Route::delete('/companies/{company}', [CompanyController::class, 'destroy'])->name('companies.destroy');
    Route::get('/audit', [CompanyController::class, 'audit'])->name('audit');
    Route::get('/admins', [AdminController::class, 'index'])->name('admins.index');
    Route::post('/media', [ContentController::class, 'upload'])->name('media.store');
    Route::get('/messages', [ContentController::class, 'messages'])->name('messages.index');
    Route::patch('/messages/{message}', [ContentController::class, 'markMessage'])->name('messages.update');
    Route::delete('/messages/{message}', [ContentController::class, 'destroyMessage'])->name('messages.destroy');
    Route::get('/content/{type}', [ContentController::class, 'index'])->whereIn('type', ['posts', 'partners', 'clients'])->name('content.index');
    Route::post('/content/{type}', [ContentController::class, 'store'])->whereIn('type', ['posts', 'partners', 'clients'])->name('content.store');
    Route::put('/content/{type}/{id}', [ContentController::class, 'update'])->whereIn('type', ['posts', 'partners', 'clients'])->whereNumber('id')->name('content.update');
    Route::delete('/content/{type}/{id}', [ContentController::class, 'destroy'])->whereIn('type', ['posts', 'partners', 'clients'])->whereNumber('id')->name('content.destroy');
    Route::post('/admins', [AdminController::class, 'store'])->name('admins.store');
    Route::delete('/admins/{admin}', [AdminController::class, 'destroy'])->name('admins.destroy');
});

// a company's own data and accounts
Route::middleware(['auth:sanctum', 'company'])->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me'])->name('auth.me');
    Route::post('/auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::get('/feeds', [FeedController::class, 'index'])->name('feeds');
    Route::get('/me/preferences', [PreferenceController::class, 'show'])->name('preferences.show');
    Route::put('/me/preferences', [PreferenceController::class, 'update'])->name('preferences.update');
    Route::put('/me/reminders', [PreferenceController::class, 'reminders'])->name('preferences.reminders');
    Route::get('/schema', [SchemaController::class, 'index'])->name('schema');
    Route::apiResource('users', UserController::class)->except('show');
    Route::post('/tables/{table}', [RecordController::class, 'store'])->name('records.store');
    Route::patch('/tables/{table}/{id}', [RecordController::class, 'update'])->name('records.update');
    Route::delete('/tables/{table}/{id}', [RecordController::class, 'destroy'])->name('records.destroy');
    Route::post('/import/{table}', [ImportController::class, 'store'])->middleware('throttle:30,1')->name('import.store');
});
