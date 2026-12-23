<?php

namespace App\Support;

use App\Models\Company;

/**
 * The plans sold on the pricing page: three paid monthly plans, no free trial. Prices in TND; "eur" is what the Stripe
 * driver charges, because Stripe does not take TND. The demonstration company has no account limit.
 */
final class Plans
{
    /**
     * @var array<string, array{name: string, price: int, eur: int, days: int, max_users: int|null, text: string, points: list<string>}>
     */
    public const ALL = [
        'Essentiel' => [
            'name' => 'Essentiel', 'price' => 79, 'eur' => 25, 'days' => 30, 'max_users' => 5,
            'text' => 'Pour une petite équipe qui veut piloter au même endroit.',
            'points' => ['5 comptes', 'Les 35 pages et les 7 espaces', 'Guide de démarrage', 'Assistance par e-mail'],
        ],
        'Standard' => [
            'name' => 'Standard', 'price' => 149, 'eur' => 45, 'days' => 30, 'max_users' => 15,
            'text' => 'Pour une entreprise qui pilote au quotidien.',
            'points' => ['15 comptes', 'Les 35 pages et les 7 espaces', 'Rôles et droits par équipe', 'Journal d\'audit complet'],
        ],
        'Pro' => [
            'name' => 'Pro', 'price' => 390, 'eur' => 119, 'days' => 30, 'max_users' => null,
            'text' => 'Pour plusieurs sites et une direction exigeante.',
            'points' => ['Comptes illimités', 'Les 35 pages et les 7 espaces', 'Accompagnement au démarrage', 'Assistance prioritaire'],
        ],
    ];

    /**
     * @return array{name: string, price: int, eur: int, days: int, max_users: int|null, text: string, points: list<string>}
     */
    public static function get(string $plan): array
    {
        return self::ALL[$plan] ?? self::ALL['Essentiel'];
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
