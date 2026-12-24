<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// reminder e-mails (Tunis time): every morning, and the summary on Mondays
Schedule::command('mc:reminders')->dailyAt('07:00')->timezone('Africa/Tunis')->withoutOverlapping();
Schedule::command('mc:reminders --digest')->weeklyOn(1, '07:30')->timezone('Africa/Tunis')->withoutOverlapping();
