<?php

namespace App\Http\Controllers;

use App\Models\Photo;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Response;
use ZipArchive;

class PhotoController extends Controller
{
    public function gallery(Request $request): View
    {
        return view('photos.gallery', [
            'photos' => $request->user()->photos()->with('template')->latest()->paginate(12),
        ]);
    }

    /** Halaman publik (tujuan QR): video, hasil akhir, dan semua foto. */
    public function share(string $token): View
    {
        $photo = Photo::with('template')->where('token', $token)->firstOrFail();

        return view('photos.share', ['photo' => $photo]);
    }

    /**
     * Stream video lewat Laravel (bukan /storage langsung) supaya mendukung HTTP Range —
     * Safari/iPhone menolak memutar video kalau server tidak mendukung Range.
     */
    public function video(Request $request, string $token): BinaryFileResponse
    {
        $photo = Photo::where('token', $token)->firstOrFail();
        abort_unless($photo->video_path, 404);

        $file = Storage::disk('public')->path($photo->video_path);
        $mime = str_ends_with($photo->video_path, '.mp4') ? 'video/mp4' : 'video/webm';

        $response = response()->file($file, ['Content-Type' => $mime]);

        if ($request->boolean('dl')) {
            $response->setContentDisposition('attachment', 'photobooth-video.'.pathinfo($file, PATHINFO_EXTENSION));
        }

        return $response;
    }

    /** Unduh satu foto asli (index mulai 0), selalu sebagai attachment. */
    public function shot(string $token, int $index): BinaryFileResponse
    {
        $photo = Photo::where('token', $token)->firstOrFail();
        $path = ($photo->shots ?? [])[$index] ?? null;
        abort_unless($path, 404);

        return response()->download(Storage::disk('public')->path($path), 'foto-'.($index + 1).'.'.pathinfo($path, PATHINFO_EXTENSION));
    }

    /** Unduh semuanya (hasil akhir + semua foto + video) dalam satu ZIP. */
    public function zip(string $token): Response
    {
        $photo = Photo::where('token', $token)->firstOrFail();
        abort_unless(class_exists(ZipArchive::class), 501, 'Ekstensi PHP zip belum aktif di server.');

        $disk = Storage::disk('public');
        $tmp = tempnam(sys_get_temp_dir(), 'pbzip');
        $zip = new ZipArchive();
        $zip->open($tmp, ZipArchive::OVERWRITE);

        $zip->addFile($disk->path($photo->path), 'hasil-akhir.png');
        foreach (($photo->shots ?? []) as $i => $p) {
            $zip->addFile($disk->path($p), 'foto-'.($i + 1).'.'.pathinfo($p, PATHINFO_EXTENSION));
        }
        if ($photo->video_path) {
            $zip->addFile($disk->path($photo->video_path), 'video.'.pathinfo($photo->video_path, PATHINFO_EXTENSION));
        }
        $zip->close();

        return response()->download($tmp, 'photobooth.zip')->deleteFileAfterSend(true);
    }

    public function destroy(Request $request, Photo $photo): RedirectResponse
    {
        abort_unless($photo->user_id === $request->user()->id, 403);

        Storage::disk('public')->delete($photo->allPaths());
        $photo->delete();

        return back()->with('status', 'Foto dihapus.');
    }
}
