<?php

namespace App\Models;

use Database\Factories\CompanyFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * A client company. Its data sits in the business tables under its id (see App\Support\Tenant).
 * Company #1 is the demonstration company: it cannot be suspended.
 */
#[Fillable(['name', 'slug', 'sector', 'size', 'currency', 'plan', 'status', 'subscription_ends_at'])]
class Company extends Model
{
    /** @use HasFactory<CompanyFactory> */
    use HasFactory;

    public const DEMO_ID = 1;

    public const PLANS = ['Essentiel', 'Standard', 'Pro'];

    public const STATUSES = ['active', 'suspendue'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['subscription_ends_at' => 'date'];
    }

    /** @return HasMany<User, $this> */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function isSuspended(): bool
    {
        return $this->status === 'suspendue';
    }

    public function isDemo(): bool
    {
        return $this->id === self::DEMO_ID;
    }

    /** A unique slug for a new company name. */
    public static function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'entreprise';
        $slug = $base;
        for ($i = 2; self::where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }
}
