<?php

namespace App\Console\Commands;

use App\Support\DemoClock;
use Illuminate\Console\Command;

/**
 * Moves the demonstration company's dates forward so that its data ends today. The API also does it once a day on the
 * first data request; this command does it at container start.
 */
class RollDemoDates extends Command
{
    protected $signature = 'mc:demo-roll';

    protected $description = 'Avance les dates de l\'entreprise de démonstration jusqu\'à aujourd\'hui';

    public function handle(): int
    {
        if (! config('app.demo_rolling')) {
            $this->info('DEMO_ROLLING est désactivé : rien à faire.');

            return self::SUCCESS;
        }
        $days = DemoClock::roll();
        $this->info($days ? "Données de démonstration avancées de {$days} jour(s)." : 'Les données de démonstration sont déjà à jour.');

        return self::SUCCESS;
    }
}
