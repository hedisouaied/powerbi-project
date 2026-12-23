<?php

namespace Tests\Feature;

use Tests\TestCase;

class ExampleTest extends TestCase
{
    public function test_the_landing_page_the_app_and_the_back_office_share_the_frontend(): void
    {
        foreach (['/', '/app/', '/app/tasks', '/admin/'] as $path) {
            $this->get($path)->assertOk()->assertHeader('Cache-Control');
        }
    }

    public function test_the_api_health_check_answers(): void
    {
        $this->getJson('/api/health')->assertOk()->assertJsonPath('ok', true);
    }
}
