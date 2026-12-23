<?php

namespace App\Support;

use App\Models\Company;

/**
 * The plans sold on the pricing page. Prices are per month, in TND; "eur" is what the Stripe driver charges, because
 * Stripe does not take TND. The demonstration company has no account limit.
 */
final class Plans
{
    /**
     * @var array<string, array{name: string, price: int, eur: int, days: int, max_users: int|null, text: string, points: list<string>}>
     */
    public const ALL = [
        'Essai' => [
            'name' => 'Essai', 'price' => 0, 'eur' => 0, 'days' => 14, 'max_users' => 3,
            'text' => 'Pour découvrir Mission Control avec votre équipe, sans carte.',
            'points' => ['14 jours gratuits', '3 comptes', 'Tous les modules', 'Guide de démarrage'],
        ],
        'Standard' => [
            'name' => 'Standard', 'price' => 149, 'eur' => 45, 'days' => 30, 'max_users' => 15,
            'text' => 'Pour une entreprise qui pilote au quotidien.',
            'points' => ['15 comptes', 'Tous les modules', 'Rôles et droits', 'Journal d\'audit'],
        ],
        'Pro' => [
            'name' => 'Pro', 'price' => 390, 'eur' => 119, 'days' => 30, 'max_users' => null,
            'text' => 'Pour plusieurs sites et une direction exigeante.',
            'points' => ['Comptes illimités', 'Tous les modules', 'Accompagnement au démarrage', 'Assistance prioritaire'],
        ],
    ];

    /**
     * @return array{name: string, price: int, eur: int, days: int, max_users: int|null, text: string, points: list<string>}
     */
    public static function get(string $plan): array
    {
        return self::ALL[$plan] ?? self::ALL['Essai'];
    }

    /**
     * @return list<array{id: string, name: string, price: int, currency: string, days: int, max_users: int|null, text: string, points: list<string>}>
     */
    public static function forDisplay(): array
    {
        return array_values(array_map(fn (string $id, array $p): array => [
            'id' => $id, 'name' => $p['name'], 'price' => $p['price'], 'currency' => 'TND', 'days' => $p['days'],
            'max_users' => $p['max_users'], 'text' => $p['text'], 'points' => $p['points'],
        ], array_keys(self::ALL), self::ALL));
    }

    /** How many accounts the company may have (null: no limit). */
    public static function maxUsers(Company $company): ?int
    {
        return $company->isDemo() ? null : self::get((string) $company->plan)['max_users'];
    }
}
