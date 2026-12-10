<?php

namespace App\Support;

use App\Enums\Role;
use App\Models\User;

/**
 * Who may write which table.
 *  - Operations (analyst and up): the day-to-day work the dashboard already edits.
 *  - Business and reference data (manager and up).
 *  - Organisation (admin): employees and departments.
 *  - activity_log is append-only: rows can be added, never changed or deleted.
 * Every other table (dim_date, snapshots, analytics links, sources, scenarios, order lines, KPI targets) is read-only.
 */
final class TableAccess
{
    /** @var array<string, Role> */
    public const MINIMUM_ROLE = [
        'tasks' => Role::Analyst,
        'calendar_events' => Role::Analyst,
        'approval_requests' => Role::Analyst,
        'decisions' => Role::Analyst,
        'collaboration_comments' => Role::Analyst,
        'notifications' => Role::Analyst,
        'investigation_cases' => Role::Analyst,
        'alerts' => Role::Analyst,
        'incidents' => Role::Analyst,
        'activity_log' => Role::Analyst,
        'customers' => Role::Manager,
        'customer_interactions' => Role::Manager,
        'suppliers' => Role::Manager,
        'products' => Role::Manager,
        'projects' => Role::Manager,
        'missions' => Role::Manager,
        'strategic_goals' => Role::Manager,
        'sales_orders' => Role::Manager,
        'payments' => Role::Manager,
        'expenses' => Role::Manager,
        'risk_register' => Role::Manager,
        'data_quality_issues' => Role::Manager,
        'investigation_evidence' => Role::Manager,
        'employees' => Role::Admin,
        'departments' => Role::Admin,
    ];

    /** @var list<string> */
    public const APPEND_ONLY = ['activity_log'];

    /** @var array<string, string> */
    public const LABELS = [
        'activity_log' => "Journal d'activité",
        'alerts' => 'Alertes',
        'approval_requests' => "Demandes d'approbation",
        'calendar_events' => 'Événements du calendrier',
        'collaboration_comments' => 'Commentaires',
        'customer_interactions' => 'Interactions clients',
        'customers' => 'Clients',
        'data_quality_issues' => 'Problèmes de qualité des données',
        'data_sources' => 'Sources de données',
        'decisions' => 'Décisions',
        'departments' => 'Départements',
        'employees' => 'Employés',
        'entity_relationships' => 'Relations entre entités',
        'expenses' => 'Dépenses',
        'incidents' => 'Incidents',
        'inventory_snapshots' => 'Instantanés de stock',
        'investigation_cases' => "Dossiers d'enquête",
        'investigation_evidence' => "Preuves d'enquête",
        'kpi_targets' => 'Objectifs des KPI',
        'missions' => 'Missions',
        'notifications' => 'Notifications',
        'payments' => 'Paiements',
        'products' => 'Produits',
        'projects' => 'Projets',
        'risk_register' => 'Registre des risques',
        'sales_order_items' => 'Lignes de commande',
        'sales_orders' => 'Commandes',
        'scenarios' => 'Scénarios',
        'strategic_goals' => 'Objectifs stratégiques',
        'suppliers' => 'Fournisseurs',
        'tasks' => 'Tâches',
        'dim_date' => 'Calendrier (dates)',
    ];

    public static function minimumRole(string $table): ?Role
    {
        return self::MINIMUM_ROLE[$table] ?? null;
    }

    public static function role(User $user): Role
    {
        return $user->role instanceof Role ? $user->role : (Role::tryFrom((string) $user->role) ?? Role::Analyst);
    }

    /**
     * @param  'create'|'update'|'delete'  $action
     */
    public static function can(User $user, string $table, string $action): bool
    {
        $minimum = self::minimumRole($table);
        if ($minimum === null || ! self::role($user)->atLeast($minimum)) {
            return false;
        }

        return $action === 'create' || ! in_array($table, self::APPEND_ONLY, true);
    }

    /**
     * @return array{create: bool, update: bool, delete: bool}
     */
    public static function abilities(User $user, string $table): array
    {
        return [
            'create' => self::can($user, $table, 'create'),
            'update' => self::can($user, $table, 'update'),
            'delete' => self::can($user, $table, 'delete'),
        ];
    }

    public static function denialMessage(string $table, string $action): string
    {
        if (in_array($table, self::APPEND_ONLY, true) && $action !== 'create') {
            return "Le journal d'activité est en ajout seul : ses lignes ne peuvent être ni modifiées ni supprimées.";
        }
        $minimum = self::minimumRole($table);

        return $minimum === null
            ? 'Cette table est en lecture seule.'
            : 'Votre rôle ne permet pas de modifier « '.(self::LABELS[$table] ?? $table).' » (rôle requis : '.$minimum->label().').';
    }
}
