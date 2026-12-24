<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** The Monday summary: the person's own week (open, late, due this week, to approve) and, for administrators, the company's. */
class WeeklyDigest extends Notification
{
    /**
     * @param  array<string, string>  $mine  label => value
     * @param  array<string, string>  $company  label => value (empty for people who are not administrators)
     * @param  list<string>  $dueThisWeek
     */
    public function __construct(public string $companyName, public array $mine, public array $company, public array $dueThisWeek, public string $appUrl) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject("Mission Control · votre semaine chez {$this->companyName}")
            ->greeting("Bonjour {$notifiable->name},");
        if ($this->mine) {
            $mail->line('**Vos tâches et validations**');
            foreach ($this->mine as $label => $value) {
                $mail->line("• {$label} : {$value}");
            }
        }
        if ($this->dueThisWeek) {
            $mail->line('**À rendre cette semaine**');
            foreach ($this->dueThisWeek as $line) {
                $mail->line("• {$line}");
            }
        }
        if ($this->company) {
            $mail->line('**L\'entreprise cette semaine**');
            foreach ($this->company as $label => $value) {
                $mail->line("• {$label} : {$value}");
            }
        }

        return $mail->action('Ouvrir Mission Control', $this->appUrl)
            ->line('Ce résumé arrive chaque lundi matin. Vous pouvez le couper dans Paramètres.')
            ->salutation("L'équipe Mission Control");
    }

    /** @return array{mine: array<string, string>, company: array<string, string>, due: list<string>} */
    public function toArray(object $notifiable): array
    {
        return ['mine' => $this->mine, 'company' => $this->company, 'due' => $this->dueThisWeek];
    }
}
