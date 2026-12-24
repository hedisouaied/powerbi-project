<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Models\SubscriptionPayment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Sign-ups and their payments in the back office (read only): who signed up, for which plan, and whether it was paid.
 */
class PaymentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $status = $request->validate(['status' => ['nullable', Rule::in([SubscriptionPayment::PENDING, SubscriptionPayment::PAID, SubscriptionPayment::FAILED])]])['status'] ?? null;
        $payments = SubscriptionPayment::query()
            ->when($status, fn ($q) => $q->where('status', $status))
            ->latest('id')->limit(500)->get()
            ->map(fn (SubscriptionPayment $p): array => [
                'id' => $p->id,
                'reference' => $p->reference,
                'company_name' => $p->company_name,
                'company_id' => $p->company_id,
                'email' => $p->email,
                'plan' => $p->plan,
                'amount' => (float) $p->amount,
                'currency' => $p->currency,
                'provider' => $p->provider,
                'status' => $p->status,
                'card_last4' => $p->card_last4,
                'failure' => $p->failure,
                'paid_at' => $p->paid_at?->format('Y-m-d H:i'),
                'created_at' => $p->created_at?->format('Y-m-d H:i'),
            ]);

        return response()->json([
            'payments' => $payments,
            'counts' => SubscriptionPayment::selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status'),
            'revenue' => SubscriptionPayment::where('status', SubscriptionPayment::PAID)->selectRaw('currency, sum(amount) as total')->groupBy('currency')->pluck('total', 'currency'),
        ]);
    }
}
