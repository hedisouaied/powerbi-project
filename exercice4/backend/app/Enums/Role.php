<?php

namespace App\Enums;

/**
 * Account roles, from least to most rights.
 *  - analyst: works the day-to-day operations (tasks, calendar, approvals, decisions, alerts, incidents, cases…);
 *  - manager: also manages the business and reference data (customers, products, orders, payments, projects…);
 *  - admin: also manages the organisation (employees, departments) and the user accounts.
 */
enum Role: string
{
    case Analyst = 'analyst';
    case Manager = 'manager';
    case Admin = 'admin';

    public function label(): string
    {
        return match ($this) {
            self::Analyst => 'Analyste',
            self::Manager => 'Responsable',
            self::Admin => 'Administrateur',
        };
    }

    public function rank(): int
    {
        return match ($this) {
            self::Analyst => 1,
            self::Manager => 2,
            self::Admin => 3,
        };
    }

    public function atLeast(self $role): bool
    {
        return $this->rank() >= $role->rank();
    }
}
