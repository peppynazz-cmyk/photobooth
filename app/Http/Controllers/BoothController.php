<?php

namespace App\Http\Controllers;

use App\Models\Photo;
use App\Models\Template;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\View\View;

class BoothController extends Controller
{
    public function show(Request $request, Template $template): View
    {
        abort_unless(
            Template::visibleTo($request->user())->whereKey($template->id)->exists(),
            404
        );

        return view('booth.show', ['template' => $template]);
    }

    /**
     * Simpan satu sesi foto: hasil akhir (PNG), semua foto asli (JPEG per slot),
     * dan video frame yang fotonya bergerak. Dikirim sebagai multipart/form-data.
     */
    public function save(Request $request, Template $template): JsonResponse
    {
        abort_unless(
            Template::visibleTo($request->user())->whereKey($template->id)->exists(),
            404
        );

        $request->validate([
            'image' => ['required', 'file', 'mimetypes:image/png', 'max:8192'],
            'shots' => ['nullable', 'array', 'max:8'],
            'shots.*' => ['file', 'mimetypes:image/jpeg,image/png', 'max:8192'],
            'video' => ['nullable', 'file', 'mimetypes:video/mp4,video/webm,video/x-matroska', 'max:51200'],
        ]);

        $token = (string) Str::uuid();
        $dir = 'photos/'.now()->format('Y/m');
        $disk = Storage::disk('public');

        $path = $disk->putFileAs($dir, $request->file('image'), $token.'.png');

        $shots = [];
        foreach ($request->file('shots', []) as $i => $file) {
            $ext = $file->getMimeType() === 'image/png' ? 'png' : 'jpg';
            $shots[] = $disk->putFileAs($dir.'/'.$token, $file, 'foto-'.($i + 1).'.'.$ext);
        }

        $videoPath = null;
        if ($video = $request->file('video')) {
            $ext = str_contains((string) $video->getMimeType(), 'mp4') ? 'mp4' : 'webm';
            $videoPath = $disk->putFileAs($dir.'/'.$token, $video, 'video.'.$ext);
        }

        $photo = Photo::create([
            'user_id' => $request->user()?->id,
            'template_id' => $template->id,
            'token' => $token,
            'path' => $path,
            'video_path' => $videoPath,
            'shots' => $shots ?: null,
        ]);

        return response()->json([
            'url' => $photo->url,
            'share' => $photo->share_url,
        ], 201);
    }
}
