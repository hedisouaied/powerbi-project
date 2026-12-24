<?php

namespace App\Support\Payments;

use App\Models\SubscriptionPayment;

/**
 * The built-in test checkout (/inscription/paiement/<reference>). No money moves; only the published test cards
 * are accepted, like the test mode of a real provider:
 * - 4242 4242 4242 4242: payment accepted;
 * - 4000 0000 0000 0002: card declined;
 * - 4000 0000 0000 9995: insufficient funds.
 */
final class SandboxGateway implements Gateway
{
    public const CARDS = [
        '4242424242424242' => null,
        '4000000000000002' => 'Carte refusée par la banque (carte de test « refusée »).',
        '4000000000009995' => 'Fonds insuffisants (carte de test « fonds insuffisants »).',
    ];

    public static function make(): self
    {
        return new self;
    }

    public function name(): string
    {
        return 'sandbox';
    }

    public function start(SubscriptionPayment $payment): string
    {
        return url('/inscription/paiement/'.$payment->reference);
    }

    /** The sandbox is paid through charge(), never by a return URL. */
    public function isPaid(SubscriptionPayment $payment): bool
    {
        return $payment->isPaid();
    }

    /**
     * Checks a test card. Returns null when the payment is accepted, otherwise the reason it was refused.
     */
    public function charge(string $number, string $expiry, string $cvc): ?string
    {
        $number = preg_replace('/\D/', '', $number) ?? '';
        if (! self::luhn($number)) {
            return 'Numéro de carte invalide.';
        }
        if (! preg_match('/^(\d{2})\s*\/\s*(\d{2})$/', trim($expiry), $m) || (int) $m[1] < 1 || (int) $m[1] > 12) {
            return 'Date d\'expiration invalide (MM/AA).';
        }
        $lastDay = mktime(23, 59, 59, (int) $m[1] + 1, 0, 2000 + (int) $m[2]);
        if ($lastDay < time()) {
            return 'Cette carte a expiré.';
        }
        if (! preg_match('/^\d{3,4}$/', $cvc)) {
            return 'Cryptogramme invalide (3 chiffres au dos de la carte).';
        }
        if (! array_key_exists($number, self::CARDS)) {
            return 'Paiement de test : utilisez la carte 4242 4242 4242 4242.';
        }

        return self::CARDS[$number];
    }

    public static function luhn(string $digits): bool
    {
        if (! preg_match('/^\d{12,19}$/', $digits)) {
            return false;
        }
        $sum = 0;
        foreach (array_reverse(str_split($digits)) as $i => $d) {
            $n = (int) $d * ($i % 2 ? 2 : 1);
            $sum += $n > 9 ? $n - 9 : $n;
        }

        return $sum % 10 === 0;
    }
}
