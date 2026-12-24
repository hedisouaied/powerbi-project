<?php

namespace Database\Factories;

use App\Models\Company;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Company>
 */
class CompanyFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->unique()->company();

        return [
            'name' => $name,
            'slug' => Company::uniqueSlug($name),
            'sector' => 'Services',
            'currency' => 'TND',
            'plan' => 'Essentiel',
            'status' => 'active',
        ];
    }

    public function suspended(): static
    {
        return $this->state(fn (): array => ['status' => 'suspendue']);
    }
}
