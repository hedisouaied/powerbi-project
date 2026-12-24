<?php

namespace Tests\Feature;

use App\Models\PlatformAdmin;
use App\Models\SiteClient;
use App\Models\SiteMessage;
use App\Models\SitePartner;
use App\Models\SitePost;
use App\Notifications\NewContactMessage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * The public website's content: blog, partners, client references and the contact form, and their management in the
 * back office (/api/admin/content, /api/admin/media, /api/admin/messages).
 */
class SiteContentTest extends TestCase
{
    use RefreshDatabase;

    private PlatformAdmin $admin;

    /** @var array<string, string> */
    private array $contact = [
        'first_name' => 'Salma', 'last_name' => 'Gharbi', 'email' => 'salma@elamal.example', 'phone' => '+216 71 000 000',
        'company' => 'Clinique El Amal', 'size' => '51-200', 'topic' => 'Démonstration', 'message' => 'Nous aimerions voir le suivi des projets.',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->admin = PlatformAdmin::create(['name' => 'Équipe MC', 'email' => 'equipe@missioncontrol.local', 'password' => 'motdepasse-solide']);
    }

    public function test_the_site_starts_with_sample_content_marked_as_examples(): void
    {
        $this->assertSame(5, count($this->getJson('/api/site/posts')->assertOk()->json('posts')));
        $partners = $this->getJson('/api/site/partners')->assertOk()->json('partners');
        $clients = $this->getJson('/api/site/clients')->assertOk()->json('clients');
        $this->assertSame([5, 6], [count($partners), count($clients)]);
        $this->assertTrue(collect($partners)->every('sample') && collect($clients)->every('sample'));
        $this->get(parse_url($clients[0]['logo'], PHP_URL_PATH))->assertOk()->assertHeader('Content-Type', 'image/svg+xml')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_only_published_posts_and_visible_entries_are_public(): void
    {
        $draft = SitePost::create(['slug' => 'brouillon-secret', 'title' => 'Brouillon', 'category' => 'Méthode', 'excerpt' => 'x', 'body' => 'Texte du brouillon.', 'author' => 'MC', 'status' => 'brouillon']);
        $later = SitePost::create(['slug' => 'plus-tard', 'title' => 'Plus tard', 'category' => 'Méthode', 'excerpt' => 'x', 'body' => 'Texte.', 'author' => 'MC', 'status' => 'publié', 'published_at' => now()->addWeek()]);
        SitePartner::query()->first()->update(['visible' => false]);

        $slugs = array_column($this->getJson('/api/site/posts')->json('posts'), 'slug');
        $this->assertNotContains($draft->slug, $slugs);
        $this->assertNotContains($later->slug, $slugs);
        $this->getJson('/api/site/posts/brouillon-secret')->assertNotFound();
        $this->assertCount(4, $this->getJson('/api/site/partners')->json('partners'));

        $post = $this->getJson("/api/site/posts/{$slugs[0]}")->assertOk();
        $this->assertNotEmpty($post->json('post.body'));
        $this->assertCount(3, $post->json('others'));
    }

    public function test_the_contact_form_reaches_the_inbox(): void
    {
        $this->postJson('/api/site/contact', ['topic' => 'Spam'] + $this->contact)->assertUnprocessable()->assertJsonValidationErrors('topic');
        $this->postJson('/api/site/contact', ['message' => 'court'] + $this->contact)->assertJsonValidationErrors('message');
        $this->postJson('/api/site/contact', $this->contact)->assertCreated()->assertJsonPath('message', fn (string $m): bool => str_starts_with($m, 'Merci'));

        $this->assertSame('Clinique El Amal', SiteMessage::sole()->company);
        Notification::assertSentOnDemand(NewContactMessage::class, fn ($n, $c, AnonymousNotifiable $to): bool => $to->routes['mail'] === 'equipe@missioncontrol.local');

        $api = $this->actingAs($this->admin, 'platform');
        $inbox = $api->getJson('/api/admin/messages')->assertOk();
        $this->assertSame([1, 'Salma Gharbi', false], [$inbox->json('unread'), $inbox->json('messages.0.name'), $inbox->json('messages.0.read')]);
        $id = $inbox->json('messages.0.id');
        $api->patchJson("/api/admin/messages/{$id}", ['read' => true])->assertOk();
        $this->assertSame(0, $api->getJson('/api/admin/messages')->json('unread'));
        $api->deleteJson("/api/admin/messages/{$id}")->assertOk();
        $this->assertSame(0, SiteMessage::count());
    }

    public function test_a_filled_honeypot_is_thanked_but_not_kept(): void
    {
        $this->postJson('/api/site/contact', ['website' => 'http://spam.example'] + $this->contact)->assertCreated();

        $this->assertSame(0, SiteMessage::count());
        Notification::assertNothingSent();
    }

    public function test_content_management_needs_a_platform_admin(): void
    {
        $this->getJson('/api/admin/content/posts')->assertUnauthorized();
        $this->postJson('/api/admin/content/clients', ['name' => 'X'])->assertUnauthorized();
        $this->getJson('/api/admin/messages')->assertUnauthorized();
    }

    public function test_the_team_writes_publishes_and_deletes_an_article(): void
    {
        $api = $this->actingAs($this->admin, 'platform');
        $article = ['title' => 'Nouveau : le calendrier', 'category' => 'Nouveautés', 'excerpt' => 'Un clic crée un événement.', 'body' => "## Le calendrier\n\nUn clic sur un jour ouvre le formulaire.", 'author' => 'Équipe', 'status' => 'brouillon'];

        $item = $api->postJson('/api/admin/content/posts', $article)->assertCreated()->json('item');
        $this->assertSame('nouveau-le-calendrier', $item['slug']);
        $this->assertSame('nouveau-le-calendrier-2', $api->postJson('/api/admin/content/posts', $article)->json('item.slug'));
        $this->getJson('/api/site/posts/nouveau-le-calendrier')->assertNotFound();

        $api->putJson("/api/admin/content/posts/{$item['id']}", ['status' => 'publié'] + $article + ['slug' => $item['slug']])->assertOk();
        $this->getJson('/api/site/posts/nouveau-le-calendrier')->assertOk()->assertJsonPath('post.title', 'Nouveau : le calendrier');

        $api->putJson("/api/admin/content/posts/{$item['id']}", ['slug' => 'Mauvaise Adresse'] + $article)->assertJsonValidationErrors('slug');
        $api->deleteJson("/api/admin/content/posts/{$item['id']}")->assertOk();
        $this->getJson('/api/site/posts/nouveau-le-calendrier')->assertNotFound();
    }

    public function test_the_team_replaces_a_sample_client_with_a_real_one_and_its_logo(): void
    {
        $api = $this->actingAs($this->admin, 'platform');
        $api->postJson('/api/admin/media', ['file' => UploadedFile::fake()->createWithContent('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')])
            ->assertUnprocessable()->assertJsonValidationErrors('file');
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $logo = $api->postJson('/api/admin/media', ['file' => UploadedFile::fake()->createWithContent('logo.png', $png)])->assertCreated();

        $client = ['name' => 'Atlas Industries', 'sector' => 'Industrie', 'city' => 'Sousse', 'story' => 'Suit ses commandes et ses projets.', 'modules' => 'Projets, Calendrier', 'url' => 'https://atlas.example', 'logo_id' => $logo->json('id'), 'is_sample' => false, 'visible' => true];
        $api->postJson('/api/admin/content/clients', ['url' => 'javascript:alert(1)'] + $client)->assertJsonValidationErrors('url');
        $id = $api->postJson('/api/admin/content/clients', $client)->assertCreated()->json('item.id');
        SiteClient::where('is_sample', true)->delete();

        $public = $this->getJson('/api/site/clients')->json('clients');
        $this->assertSame([['Atlas Industries', false]], array_map(fn (array $c): array => [$c['name'], $c['sample']], $public));
        $this->get(parse_url($public[0]['logo'], PHP_URL_PATH))->assertOk()->assertHeader('Content-Type', 'image/png');
        $api->deleteJson("/api/admin/content/clients/{$id}")->assertOk();
        $this->assertSame([], $this->getJson('/api/site/clients')->json('clients'));
    }
}
