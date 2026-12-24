<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * A morning reminder to one person: their tasks due tomorrow or newly late, approvals waiting for them, and, for a
 * department head, what has been late or waiting for more than 3 days in their department. One e-mail per person.
 */
class TaskReminder extends Notification
{
    /**
     * @param  array<string, list<string>>  $sections  heading => lines
     */
    public function __construct(public string $companyName, public array $sections, public string $appUrl) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $count = array_sum(array_map('count', $this->sections));
        $mail = (new MailMessage)
            ->subject("Mission Control · {$count} point(s) à suivre aujourd'hui")
            ->greeting("Bonjour {$notifiable->name},");
        foreach ($this->sections as $heading => $lines) {
            $mail->line("**{$heading}**");
            foreach ($lines as $line) {
                $mail->line("• {$line}");
            }
        }

        return $mail->action('Ouvrir Mission Control', $this->appUrl)
            ->line("Vous recevez ce rappel parce que votre compte est lié à un employé de {$this->companyName}. Vous pouvez couper les rappels dans Paramètres.")
            ->salutation("L'équipe Mission Control");
    }

    /** @return array<string, list<string>> */
    public function toArray(object $notifiable): array
    {
        return $this->sections;
    }
}
