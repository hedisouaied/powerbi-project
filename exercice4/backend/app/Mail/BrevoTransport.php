<?php

namespace App\Mail;

use Illuminate\Support\Facades\Http;
use Symfony\Component\Mailer\Exception\TransportException;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\AbstractTransport;
use Symfony\Component\Mime\Address;
use Symfony\Component\Mime\MessageConverter;

/**
 * Sends e-mail through Brevo's HTTPS API (api.brevo.com/v3/smtp/email) instead of SMTP, which Railway's plans block.
 * Turn it on with MAIL_MAILER=brevo and BREVO_API_KEY; the sender (MAIL_FROM_ADDRESS) must be verified in Brevo.
 */
class BrevoTransport extends AbstractTransport
{
    public function __construct(private readonly string $apiKey)
    {
        parent::__construct();
    }

    protected function doSend(SentMessage $message): void
    {
        $email = MessageConverter::toEmail($message->getOriginalMessage());
        $person = fn (Address $a): array => array_filter(['email' => $a->getAddress(), 'name' => $a->getName() ?: null]);
        $from = $email->getFrom()[0] ?? null;
        $payload = array_filter([
            'sender' => $from ? $person($from) : null,
            'to' => array_map($person, $email->getTo()),
            'cc' => array_map($person, $email->getCc()) ?: null,
            'bcc' => array_map($person, $email->getBcc()) ?: null,
            'replyTo' => isset($email->getReplyTo()[0]) ? $person($email->getReplyTo()[0]) : null,
            'subject' => $email->getSubject(),
            'htmlContent' => $email->getHtmlBody() ?: null,
            'textContent' => $email->getTextBody() ?: null,
        ]);
        $response = Http::withHeaders(['api-key' => $this->apiKey, 'accept' => 'application/json'])->timeout(15)
            ->post('https://api.brevo.com/v3/smtp/email', $payload);
        if (! $response->successful()) {
            throw new TransportException('Brevo a refusé l\'e-mail ('.$response->status().') : '.$response->body());
        }
    }

    public function __toString(): string
    {
        return 'brevo+api://api.brevo.com';
    }
}
