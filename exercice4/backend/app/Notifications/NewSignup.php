<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To the Mission Control team: a company signed up from the pricing page. */
class NewSignup extends Notification
{
    public function __construct(public string $companyName, public string $plan, public string $amount) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Nouvelle inscription : {$this->companyName}")
            ->line("{$this->companyName} s'est inscrite (formule {$this->plan}, {$this->amount}).")
            ->action('Ouvrir l\'administration', url('/admin/'));
    }
}
