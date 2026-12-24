<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One sign-up from the pricing page and its payment. `signup` holds the form (with the password already hashed) until
 * the payment succeeds; then the company is created, `company_id` is set and `signup` is cleared.
 */
#[Fillable(['reference', 'company_id', 'company_name', 'email', 'plan', 'amount', 'currency', 'provider', 'provider_ref', 'status', 'card_last4', 'failure', 'signup', 'ip', 'paid_at'])]
#[Hidden(['signup'])]
class SubscriptionPayment extends Model
{
    public const PENDING = 'en_attente';

    public const PAID = 'payé';

    public const FAILED = 'échoué';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['signup' => 'encrypted:array', 'paid_at' => 'datetime', 'amount' => 'decimal:2'];
    }

    /** @return BelongsTo<Company, $this> */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function isPaid(): bool
    {
        return $this->status === self::PAID;
    }

    /** "149,00 TND" */
    public function amountLabel(): string
    {
        return number_format((float) $this->amount, 2, ',', ' ').' '.$this->currency;
    }
}
