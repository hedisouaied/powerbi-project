<?php

namespace Tests\Feature;

use Tests\TestCase;

class ExampleTest extends TestCase
{
    public function test_the_public_site_the_app_and_the_back_office_share_the_frontend(): void
    {
        foreach (['/', '/fonctionnalites/operations', '/tarifs', '/blog/un-article', '/contact', '/app/', '/app/tasks', '/admin/'] as $path) {
            $this->get($path)->assertOk()->assertHeader('Cache-Control');
        }
    }

    public function test_an_unknown_address_gets_the_site_with_a_404_status(): void
    {
        $this->get('/page-qui-nexiste-pas')->assertNotFound()->assertHeader('Cache-Control');
        $this->getJson('/api/nothing-here')->assertNotFound()->assertJsonMissingPath('ok');
    }

    public function test_the_api_health_check_answers(): void
    {
        $this->getJson('/api/health')->assertOk()->assertJsonPath('ok', true);
    }
}
