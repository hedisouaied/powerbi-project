<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To a person whose account an administrator has just created: where to sign in. The password is not sent. */
class AccountCreated extends Notification
{
    public function __construct(public string $companyName, public string $createdBy, public string $appUrl) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject("Bienvenue dans l'espace Mission Control de {$this->companyName}")
            ->greeting("Bonjour {$notifiable->name},")
            ->line("{$this->createdBy} vous a créé un compte dans l'espace Mission Control de {$this->companyName}.")
            ->line("Connectez-vous avec cette adresse e-mail ({$notifiable->email}). Votre administrateur vous communique le mot de passe ; vous pourrez le changer ensuite.")
            ->action('Ouvrir Mission Control', $this->appUrl)
            ->line('Vous recevrez un rappel le matin quand une tâche arrive à échéance, et un résumé chaque lundi. Vous pouvez les couper dans Paramètres.')
            ->salutation("L'équipe Mission Control");
    }
}
