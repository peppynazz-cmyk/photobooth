<?php

namespace App\Http\Controllers;

use App\Models\Template;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\View\View;

class TemplateController extends Controller
{
    private const FONTS = [
        'Fredoka', 'Pacifico', 'Bebas Neue', 'Playfair Display',
        'Caveat', 'Space Grotesk', 'Press Start 2P', 'Arial',
        'Oswald', 'Crimson Text',
    ];

    /** Galeri semua template yang boleh dilihat (preset + publik + milik sendiri). */
    public function index(Request $request): View
    {
        $templates = Template::visibleTo($request->user())
            ->orderByRaw('user_id is null desc')
            ->latest('id')
            ->get();

        return view('templates.index', [
            'templates' => $templates,
            'categories' => $templates->pluck('category')->unique()->values(),
        ]);
    }

    public function create(): View
    {
        return view('templates.editor', ['template' => null]);
    }

    public function edit(Request $request, Template $template): View
    {
        abort_unless($template->isOwnedBy($request->user()), 403);

        return view('templates.editor', ['template' => $template]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $template = $request->user()->templates()->create($data);

        return response()->json([
            'id' => $template->id,
            'redirect' => route('booth.show', $template),
        ], 201);
    }

    public function update(Request $request, Template $template): JsonResponse
    {
        abort_unless($template->isOwnedBy($request->user()), 403);

        $template->update($this->validated($request));

        return response()->json([
            'id' => $template->id,
            'redirect' => route('booth.show', $template),
        ]);
    }

    /** Salin template mana pun (termasuk preset) jadi milik sendiri supaya bisa diedit bebas. */
    public function duplicate(Request $request, Template $template): RedirectResponse
    {
        abort_unless(
            Template::visibleTo($request->user())->whereKey($template->id)->exists(),
            403
        );

        $copy = $template->replicate(['user_id', 'is_public']);
        $copy->user_id = $request->user()->id;
        $copy->is_public = false;
        $copy->name = $template->name.' (salinan)';
        $copy->category = 'custom';
        $copy->save();

        return redirect()->route('templates.edit', $copy);
    }

    public function destroy(Request $request, Template $template): RedirectResponse
    {
        abort_unless($template->isOwnedBy($request->user()), 403);

        $template->delete();

        return redirect()->route('dashboard')->with('status', 'Template dihapus.');
    }

    /**
     * Validasi ketat: layout datang dari browser, jadi semua angka dibatasi
     * dan hanya tipe elemen/font yang dikenal yang boleh masuk database.
     */
    private function validated(Request $request): array
    {
        $dataUrl = ['nullable', 'string', 'max:2000000', 'regex:/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/'];
        $hex = ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'];

        $validator = Validator::make($request->all(), [
            'name' => ['required', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:200'],
            'is_public' => ['boolean'],

            'layout' => ['required', 'array'],
            'layout.width' => ['required', 'integer', 'between:300,2400'],
            'layout.height' => ['required', 'integer', 'between:300,3600'],

            'layout.background' => ['required', 'array'],
            'layout.background.type' => ['required', 'in:color,gradient,image'],
            'layout.background.color' => $hex,
            'layout.background.color2' => $hex,
            'layout.background.angle' => ['nullable', 'numeric', 'between:0,360'],
            'layout.background.image' => $dataUrl,

            'layout.slots' => ['required', 'array', 'min:1', 'max:8'],
            'layout.slots.*.x' => ['required', 'numeric', 'between:-2400,4800'],
            'layout.slots.*.y' => ['required', 'numeric', 'between:-3600,7200'],
            'layout.slots.*.w' => ['required', 'numeric', 'between:20,2400'],
            'layout.slots.*.h' => ['required', 'numeric', 'between:20,3600'],
            'layout.slots.*.r' => ['nullable', 'numeric', 'between:-180,180'],
            'layout.slots.*.radius' => ['nullable', 'numeric', 'between:0,1200'],
            'layout.slots.*.border' => ['nullable', 'numeric', 'between:0,80'],
            'layout.slots.*.borderColor' => $hex,
            'layout.slots.*.filter' => ['nullable', 'in:none,clarendon,gingham,moon,lark,reyes,juno,slumber,crema,vibrant,soft,warm,cool,monochrome,noir,vintage,retro,inkart,sketch,watercolor,whirlpool,fisheye,spotlight,filmgrain,bw,sepia,vivid,dreamy'],

            'layout.elements' => ['nullable', 'array', 'max:40'],
            'layout.elements.*.type' => ['required', 'in:text,emoji,shape,image'],
            'layout.elements.*.x' => ['required', 'numeric', 'between:-2400,4800'],
            'layout.elements.*.y' => ['required', 'numeric', 'between:-3600,7200'],
            'layout.elements.*.w' => ['nullable', 'numeric', 'between:1,2400'],
            'layout.elements.*.h' => ['nullable', 'numeric', 'between:1,3600'],
            'layout.elements.*.r' => ['nullable', 'numeric', 'between:-180,180'],
            'layout.elements.*.text' => ['nullable', 'string', 'max:800'],
            'layout.elements.*.wrap' => ['nullable', 'boolean'],
            'layout.elements.*.align' => ['nullable', 'in:left,center,right,justify'],
            'layout.elements.*.lineHeight' => ['nullable', 'numeric', 'between:8,800'],
            'layout.elements.*.weight' => ['nullable', 'in:400,500,600,700,800,900'],
            'layout.elements.*.spacing' => ['nullable', 'numeric', 'between:-20,60'],
            'layout.elements.*.size' => ['nullable', 'numeric', 'between:8,600'],
            'layout.elements.*.font' => ['nullable', 'in:'.implode(',', self::FONTS)],
            'layout.elements.*.color' => $hex,
            'layout.elements.*.shape' => ['nullable', 'in:rect,circle,heart,star'],
            'layout.elements.*.opacity' => ['nullable', 'numeric', 'between:0,1'],
            'layout.elements.*.layer' => ['nullable', 'in:under,over'],
            'layout.elements.*.src' => $dataUrl,
        ]);

        $validated = $validator->validate();

        return [
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'is_public' => (bool) ($validated['is_public'] ?? false),
            'category' => 'custom',
            'slots_count' => count($validated['layout']['slots']),
            'layout' => $validated['layout'],
        ];
    }
}
