<?php

namespace App\Support\Payments;

use App\Models\SubscriptionPayment;

/**
 * A payment provider for the sign-ups. start() gives the page where the visitor pays; isPaid() asks the provider
 * whether the payment went through (redirect providers), so a return URL alone never creates a company.
 */
interface Gateway
{
    public function name(): string;

    public function start(SubscriptionPayment $payment): string;

    public function isPaid(SubscriptionPayment $payment): bool;
}
