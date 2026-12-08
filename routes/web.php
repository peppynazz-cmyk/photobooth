<?php

use App\Http\Controllers\BoothController;
use App\Http\Controllers\PhotoController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\TemplateController;
use App\Models\Template;
use Illuminate\Support\Facades\Route;

// Beranda: tampilkan beberapa template unggulan
Route::get('/', function () {
    return view('welcome', [
        'featured' => Template::visibleTo(auth()->user())->orderByRaw('user_id is null desc')->latest('id')->take(6)->get(),
    ]);
})->name('home');

// Publik: galeri template, booth, dan halaman bagikan foto
Route::get('/templates', [TemplateController::class, 'index'])->name('templates.index');
Route::get('/booth/{template}', [BoothController::class, 'show'])->name('booth.show');
Route::post('/booth/{template}/save', [BoothController::class, 'save'])
    ->middleware('throttle:20,1')
    ->name('booth.save');
Route::get('/p/{token}', [PhotoController::class, 'share'])->name('photos.share');
Route::get('/p/{token}/video', [PhotoController::class, 'video'])->name('photos.video');
Route::get('/p/{token}/foto/{index}', [PhotoController::class, 'shot'])->whereNumber('index')->name('photos.shot');
Route::get('/p/{token}/zip', [PhotoController::class, 'zip'])->name('photos.zip');

Route::middleware('auth')->group(function () {
    // Dashboard: template milikku
    Route::get('/dashboard', function () {
        return view('dashboard', [
            'templates' => auth()->user()->templates()->latest()->get(),
            'photoCount' => auth()->user()->photos()->count(),
        ]);
    })->middleware('verified')->name('dashboard');

    // Editor template kustom
    Route::get('/templates/create', [TemplateController::class, 'create'])->name('templates.create');
    Route::post('/templates', [TemplateController::class, 'store'])->name('templates.store');
    Route::get('/templates/{template}/edit', [TemplateController::class, 'edit'])->name('templates.edit');
    Route::put('/templates/{template}', [TemplateController::class, 'update'])->name('templates.update');
    Route::post('/templates/{template}/duplicate', [TemplateController::class, 'duplicate'])->name('templates.duplicate');
    Route::delete('/templates/{template}', [TemplateController::class, 'destroy'])->name('templates.destroy');

    // Galeri foto pribadi
    Route::get('/gallery', [PhotoController::class, 'gallery'])->name('photos.gallery');
    Route::delete('/photos/{photo}', [PhotoController::class, 'destroy'])->name('photos.destroy');

    // Bawaan Laravel Breeze
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
