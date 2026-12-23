<?php

namespace App\Support\Payments;

use App\Models\SubscriptionPayment;
use App\Support\Plans;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Stripe Checkout, in test mode with an sk_test_ key (PAYMENT_DRIVER=stripe, STRIPE_SECRET). The visitor pays on
 * Stripe's page and comes back to /inscription/retour; the company is created only after Stripe confirms the payment.
 * Stripe does not take TND, so it charges the plan's "eur" price.
 */
final class StripeGateway implements Gateway
{
    private const API = 'https://api.stripe.com/v1';

    public function __construct(private string $secret, private string $currency) {}

    public static function make(): self
    {
        return new self((string) config('services.payments.stripe_secret'), (string) config('services.payments.stripe_currency', 'eur'));
    }

    public function name(): string
    {
        return 'stripe';
    }

    public function start(SubscriptionPayment $payment): string
    {
        $plan = Plans::get($payment->plan);
        $return = url('/inscription/retour').'?ref='.$payment->reference;
        $response = Http::asForm()->withToken($this->secret)->post(self::API.'/checkout/sessions', [
            'mode' => 'payment',
            'customer_email' => $payment->email,
            'client_reference_id' => $payment->reference,
            'success_url' => $return,
            'cancel_url' => $return.'&annule=1',
            'line_items[0][quantity]' => 1,
            'line_items[0][price_data][currency]' => $this->currency,
            'line_items[0][price_data][unit_amount]' => $plan['eur'] * 100,
            'line_items[0][price_data][product_data][name]' => "Mission Control {$plan['name']} (1 mois)",
        ]);
        if (! $response->successful() || ! $response->json('url')) {
            throw new RuntimeException('Stripe: '.($response->json('error.message') ?? 'session non créée'));
        }
        $payment->forceFill(['provider_ref' => $response->json('id'), 'amount' => $plan['eur'], 'currency' => strtoupper($this->currency)])->save();

        return (string) $response->json('url');
    }

    public function isPaid(SubscriptionPayment $payment): bool
    {
        if (! $payment->provider_ref) {
            return false;
        }
        $session = Http::withToken($this->secret)->get(self::API.'/checkout/sessions/'.$payment->provider_ref);

        return $session->successful()
            && $session->json('payment_status') === 'paid'
            && $session->json('client_reference_id') === $payment->reference;
    }
}
