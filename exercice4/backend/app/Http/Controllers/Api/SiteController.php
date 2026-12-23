<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use App\Models\SiteClient;
use App\Models\SiteMessage;
use App\Models\SitePartner;
use App\Models\SitePost;
use App\Notifications\NewContactMessage;
use App\Support\Onboarding;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The public website's content (no sign-in): published blog articles, partners, client references, and the contact
 * form. Images are served by MediaController at /media/{id}.
 */
class SiteController extends Controller
{
    public const TOPICS = ['Démonstration', 'Tarifs', 'Question sur une fonction', 'Partenariat', 'Autre'];

    public const SECTORS = ['Industrie', 'Commerce', 'Services', 'Santé', 'BTP', 'Transport et logistique', 'Agroalimentaire', 'Hôtellerie', 'Autre'];

    public function posts(): JsonResponse
    {
        return response()->json(['posts' => SitePost::where('status', 'publié')->where('published_at', '<=', now())
            ->orderByDesc('published_at')->get()->map(fn (SitePost $p): array => self::postCard($p))]);
    }

    public function post(string $slug): JsonResponse
    {
        $post = SitePost::where('slug', $slug)->where('status', 'publié')->where('published_at', '<=', now())->firstOrFail();
        $others = SitePost::where('status', 'publié')->where('published_at', '<=', now())->whereKeyNot($post->id)
            ->orderByDesc('published_at')->limit(3)->get()->map(fn (SitePost $p): array => self::postCard($p));

        return response()->json(['post' => self::postCard($post) + ['body' => $post->body], 'others' => $others]);
    }

    public function partners(): JsonResponse
    {
        return response()->json(['partners' => SitePartner::where('visible', true)->orderBy('position')->orderBy('id')->get()
            ->map(fn (SitePartner $p): array => ['id' => $p->id, 'name' => $p->name, 'kind' => $p->kind, 'description' => $p->description, 'url' => $p->url, 'logo' => self::url($p->logo_id), 'sample' => $p->is_sample])]);
    }

    public function clients(): JsonResponse
    {
        return response()->json(['clients' => SiteClient::where('visible', true)->orderBy('position')->orderBy('id')->get()
            ->map(fn (SiteClient $c): array => ['id' => $c->id, 'name' => $c->name, 'sector' => $c->sector, 'city' => $c->city, 'story' => $c->story, 'modules' => $c->modules, 'url' => $c->url, 'logo' => self::url($c->logo_id), 'sample' => $c->is_sample])]);
    }

    /** The contact form: kept in the back office inbox, and e-mailed to the team when a mail service exists. */
    public function contact(Request $request): JsonResponse
    {
        $thanks = ['message' => 'Merci ! Votre message est bien arrivé. L\'équipe Mission Control vous répond sous un jour ouvré.'];
        if (filled($request->input('website'))) {
            return response()->json($thanks, 201);
        }
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'string', 'email', 'max:190'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9 +().-]+$/'],
            'company' => ['nullable', 'string', 'max:120'],
            'size' => ['nullable', Rule::in(SignupController::SIZES)],
            'topic' => ['required', Rule::in(self::TOPICS)],
            'message' => ['required', 'string', 'min:10', 'max:4000'],
        ], [], ['first_name' => 'prénom', 'last_name' => 'nom', 'email' => 'e-mail', 'phone' => 'téléphone', 'company' => 'entreprise', 'size' => 'taille', 'topic' => 'sujet', 'message' => 'message']);
        $message = SiteMessage::create($data + ['ip' => $request->ip()]);
        foreach (PlatformAdmin::pluck('email') as $adminEmail) {
            Onboarding::mail($adminEmail, new NewContactMessage("{$message->first_name} {$message->last_name}", $message->topic, $message->email));
        }

        return response()->json($thanks, 201);
    }

    /**
     * @return array{id: int, slug: string, title: string, category: string, excerpt: string, author: string, cover: string|null, published_at: string|null, minutes: int}
     */
    public static function postCard(SitePost $p): array
    {
        return [
            'id' => $p->id, 'slug' => $p->slug, 'title' => $p->title, 'category' => $p->category, 'excerpt' => $p->excerpt,
            'author' => $p->author, 'cover' => self::url($p->cover_id), 'published_at' => $p->published_at?->toDateString(),
            'minutes' => max(1, (int) round(str_word_count((string) $p->body) / 200)),
        ];
    }

    public static function url(?int $mediaId): ?string
    {
        return $mediaId ? url("/media/{$mediaId}") : null;
    }
}
