<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Api\SiteController;
use App\Http\Controllers\Controller;
use App\Models\SiteClient;
use App\Models\SiteMedia;
use App\Models\SiteMessage;
use App\Models\SitePartner;
use App\Models\SitePost;
use App\Support\Onboarding;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * The public website's content in the back office: blog articles, partners and client references (list, create,
 * edit, delete), images (upload, kept in the database), and the contact messages inbox.
 */
class ContentController extends Controller
{
    /** @var array<string, class-string<Model>> */
    private const TYPES = ['posts' => SitePost::class, 'partners' => SitePartner::class, 'clients' => SiteClient::class];

    private const LABELS = ['posts' => 'Article', 'partners' => 'Partenaire', 'clients' => 'Client'];

    public function index(string $type): JsonResponse
    {
        $class = $this->model($type);
        $query = $class::query();
        $query = $type === 'posts' ? $query->orderByDesc('published_at')->orderByDesc('id') : $query->orderBy('position')->orderBy('id');

        return response()->json(['items' => $query->get()->map(fn (Model $m): array => $this->present($type, $m))]);
    }

    public function store(Request $request, string $type): JsonResponse
    {
        $class = $this->model($type);
        $item = $class::create($this->validated($request, $type, null));
        Onboarding::audit($request->user('platform'), self::LABELS[$type].' ajouté', $this->title($item));

        return response()->json(['item' => $this->present($type, $item)], 201);
    }

    public function update(Request $request, string $type, int $id): JsonResponse
    {
        $item = $this->model($type)::findOrFail($id);
        $item->update($this->validated($request, $type, $item));
        Onboarding::audit($request->user('platform'), self::LABELS[$type].' modifié', $this->title($item));

        return response()->json(['item' => $this->present($type, $item->refresh())]);
    }

    public function destroy(Request $request, string $type, int $id): JsonResponse
    {
        $item = $this->model($type)::findOrFail($id);
        $item->delete();
        Onboarding::audit($request->user('platform'), self::LABELS[$type].' supprimé', $this->title($item));

        return response()->json(['ok' => true]);
    }

    /** Upload an image (PNG, JPEG, WebP or GIF, 2 MB at most). SVG is refused from uploads: it can carry scripts. */
    public function upload(Request $request): JsonResponse
    {
        $request->validate(['file' => ['required', 'file', 'max:2048', 'mimetypes:image/png,image/jpeg,image/webp,image/gif']], [], ['file' => 'image']);
        $file = $request->file('file');
        $media = SiteMedia::create([
            'name' => Str::limit($file->getClientOriginalName(), 150, ''),
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
            'data' => $file->get(),
        ]);

        return response()->json(['id' => $media->id, 'url' => SiteController::url($media->id)], 201);
    }

    public function messages(): JsonResponse
    {
        return response()->json([
            'messages' => SiteMessage::latest('id')->limit(500)->get()->map(fn (SiteMessage $m): array => [
                'id' => $m->id, 'name' => "{$m->first_name} {$m->last_name}", 'email' => $m->email, 'phone' => $m->phone,
                'company' => $m->company, 'size' => $m->size, 'topic' => $m->topic, 'message' => $m->message,
                'read' => $m->read_at !== null, 'created_at' => $m->created_at?->format('Y-m-d H:i'),
            ]),
            'unread' => SiteMessage::whereNull('read_at')->count(),
        ]);
    }

    public function markMessage(Request $request, SiteMessage $message): JsonResponse
    {
        $read = $request->validate(['read' => ['required', 'boolean']])['read'];
        $message->forceFill(['read_at' => $read ? now() : null])->save();

        return response()->json(['ok' => true]);
    }

    public function destroyMessage(Request $request, SiteMessage $message): JsonResponse
    {
        $message->delete();
        Onboarding::audit($request->user('platform'), 'Message supprimé', "{$message->first_name} {$message->last_name}", $message->email);

        return response()->json(['ok' => true]);
    }

    /** @return class-string<Model> */
    private function model(string $type): string
    {
        abort_unless(isset(self::TYPES[$type]), 404);

        return self::TYPES[$type];
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, string $type, ?Model $item): array
    {
        $media = ['nullable', 'integer', Rule::exists('site_media', 'id')];
        if ($type === 'posts') {
            $data = $request->validate([
                'title' => ['required', 'string', 'min:4', 'max:200'],
                'slug' => ['nullable', 'string', 'max:160', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('site_posts', 'slug')->ignore($item?->id)],
                'category' => ['required', 'string', 'max:60'],
                'excerpt' => ['required', 'string', 'max:400'],
                'body' => ['required', 'string', 'min:20', 'max:60000'],
                'author' => ['required', 'string', 'max:80'],
                'cover_id' => $media,
                'status' => ['required', Rule::in(['brouillon', 'publié'])],
                'published_at' => ['nullable', 'date'],
            ], ['slug.regex' => 'L\'adresse ne prend que des minuscules, des chiffres et des tirets.'], ['title' => 'titre', 'slug' => 'adresse', 'category' => 'catégorie', 'excerpt' => 'résumé', 'body' => 'texte', 'author' => 'auteur', 'status' => 'statut']);
            $data['slug'] = ($data['slug'] ?? null) ?: $this->uniqueSlug($data['title'], $item?->id);
            if ($data['status'] === 'publié' && empty($data['published_at'])) {
                $data['published_at'] = $item?->published_at ?? now();
            }

            return $data;
        }
        $common = [
            'name' => ['required', 'string', 'max:120'],
            'url' => ['nullable', 'url:http,https', 'max:255'],
            'logo_id' => $media,
            'is_sample' => ['boolean'],
            'visible' => ['boolean'],
            'position' => ['nullable', 'integer', 'min:0', 'max:999'],
        ];
        $names = ['name' => 'nom', 'kind' => 'type', 'description' => 'description', 'sector' => 'secteur', 'city' => 'ville', 'story' => 'usage', 'modules' => 'modules utilisés', 'url' => 'site web'];
        $data = $request->validate($type === 'partners'
            ? $common + ['kind' => ['required', 'string', 'max:60'], 'description' => ['required', 'string', 'max:500']]
            : $common + ['sector' => ['required', 'string', 'max:80'], 'city' => ['nullable', 'string', 'max:80'], 'story' => ['required', 'string', 'max:600'], 'modules' => ['nullable', 'string', 'max:255']], [], $names);
        $data['position'] ??= 0;

        return $data;
    }

    private function uniqueSlug(string $title, ?int $ignore): string
    {
        $base = Str::limit(Str::slug($title), 150, '') ?: 'article';
        $slug = $base;
        for ($i = 2; SitePost::where('slug', $slug)->when($ignore, fn ($q) => $q->whereKeyNot($ignore))->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    private function title(Model $item): string
    {
        return (string) ($item->getAttribute('title') ?? $item->getAttribute('name'));
    }

    /**
     * @return array<string, mixed>
     */
    private function present(string $type, Model $m): array
    {
        $row = $m->toArray();
        foreach (['cover_id', 'logo_id'] as $key) {
            if (array_key_exists($key, $row)) {
                $row[str_replace('_id', '', $key)] = SiteController::url($row[$key]);
            }
        }
        if ($m instanceof SitePost) {
            $row['published_at'] = $m->published_at?->format('Y-m-d H:i');
        }

        return $row;
    }
}
