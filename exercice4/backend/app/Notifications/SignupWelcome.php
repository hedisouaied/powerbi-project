<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To the person who signed up from the pricing page: their space is ready, with the receipt of the payment. */
class SignupWelcome extends Notification
{
    public function __construct(public string $companyName, public string $plan, public string $amount, public string $reference) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Bienvenue sur Mission Control')
            ->greeting('Bonjour,')
            ->line("L'espace de {$this->companyName} est prêt et vous en êtes l'administrateur.")
            ->line("Formule : {$this->plan}. Montant : {$this->amount}. Référence : {$this->reference}.")
            ->action('Ouvrir Mission Control', url('/app/'))
            ->salutation("L'équipe Mission Control");
    }
}
