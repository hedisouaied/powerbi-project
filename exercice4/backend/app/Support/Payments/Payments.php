<?php

namespace App\Support\Payments;

/** The payment provider chosen by config services.payments.driver (sandbox by default). */
final class Payments
{
    public static function gateway(): Gateway
    {
        return config('services.payments.driver') === 'stripe' ? StripeGateway::make() : SandboxGateway::make();
    }
}
