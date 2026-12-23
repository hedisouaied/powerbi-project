<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\SubscriptionPayment;
use App\Models\User;
use App\Support\Onboarding;
use App\Support\Payments\Payments;
use App\Support\Payments\SandboxGateway;
use App\Support\Plans;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Self-service sign-up from the pricing page, no sign-in needed:
 * 1. POST /signup: the visitor gives the company, their name, e-mail and password, and a plan. The free trial creates
 *    the company at once; a paid plan creates a pending payment and returns the checkout page.
 * 2. The visitor pays: built-in test checkout (POST /checkout/{ref}/pay, test cards only) or Stripe Checkout, then
 *    GET /checkout/{ref}/complete asks Stripe whether it is paid.
 * 3. Once paid, the company and its administrator are created and the visitor is signed in.
 * The reference is random (32 characters): only the person who started the sign-up knows it.
 */
class SignupController extends Controller
{
    public const SIZES = ['1-10', '11-50', '51-200', '201-500', '500+'];

    public const CURRENCIES = ['TND', 'EUR', 'USD', 'MAD', 'DZD'];

    public function plans(): JsonResponse
    {
        return response()->json(['plans' => Plans::forDisplay(), 'sizes' => self::SIZES, 'currencies' => self::CURRENCIES, 'payment' => Payments::gateway()->name()]);
    }

    public function store(Request $request): JsonResponse
    {
        if (filled($request->input('website'))) {
            abort(422, 'Inscription refusée.');
        }
        $data = $request->validate([
            'plan' => ['required', Rule::in(Company::PLANS)],
            'company_name' => ['required', 'string', 'min:2', 'max:120'],
            'sector' => ['nullable', 'string', 'max:80'],
            'size' => ['nullable', Rule::in(self::SIZES)],
            'currency' => ['required', Rule::in(self::CURRENCIES)],
            'name' => ['required', 'string', 'min:2', 'max:80'],
            'email' => ['required', 'string', 'email', 'max:190'],
            'password' => ['required', 'string', 'confirmed', Password::min(8)->letters()->numbers()],
            'terms' => ['accepted'],
        ], [
            'terms.accepted' => 'Acceptez les conditions pour continuer.',
        ], [
            'company_name' => 'nom de l\'entreprise', 'name' => 'votre nom', 'email' => 'e-mail', 'password' => 'mot de passe',
            'size' => 'taille', 'currency' => 'devise', 'sector' => 'secteur', 'plan' => 'formule',
        ]);
        $email = strtolower(trim($data['email']));
        if (User::where('email', $email)->exists()) {
            throw ValidationException::withMessages(['email' => 'Un compte existe déjà avec cet e-mail : connectez-vous.']);
        }
        $plan = Plans::get($data['plan']);
        $free = $plan['price'] === 0;
        $gateway = Payments::gateway();
        $payment = SubscriptionPayment::create([
            'reference' => Str::random(32),
            'company_name' => $data['company_name'],
            'email' => $email,
            'plan' => $data['plan'],
            'amount' => $plan['price'],
            'currency' => 'TND',
            'provider' => $free ? 'gratuit' : $gateway->name(),
            'status' => SubscriptionPayment::PENDING,
            'ip' => $request->ip(),
            'signup' => [
                'company_name' => $data['company_name'], 'sector' => $data['sector'] ?? null, 'size' => $data['size'] ?? null,
                'currency' => $data['currency'], 'name' => $data['name'], 'password_hash' => Hash::make($data['password']),
            ],
        ]);
        if ($free) {
            return $this->signedIn(Onboarding::provision($payment), 201);
        }
        try {
            $url = $gateway->start($payment);
        } catch (Throwable $e) {
            report($e);
            $payment->forceFill(['status' => SubscriptionPayment::FAILED, 'failure' => 'Le service de paiement ne répond pas.'])->save();
            abort(502, 'Le service de paiement ne répond pas. Réessayez dans un instant.');
        }

        return response()->json(['reference' => $payment->reference, 'checkout_url' => $url], 201);
    }

    /** What the checkout page shows: never the form data nor the e-mail in full. */
    public function show(string $reference): JsonResponse
    {
        $payment = $this->find($reference);

        return response()->json(['payment' => [
            'reference' => $payment->reference,
            'company_name' => $payment->company_name,
            'email' => Str::mask($payment->email, '•', 2, max(0, strpos($payment->email, '@') - 2)),
            'plan' => $payment->plan,
            'amount' => (float) $payment->amount,
            'currency' => $payment->currency,
            'provider' => $payment->provider,
            'status' => $payment->status,
            'failure' => $payment->failure,
        ]]);
    }

    /** The built-in test checkout: test cards only. */
    public function pay(Request $request, string $reference): JsonResponse
    {
        $payment = $this->find($reference);
        abort_unless($payment->provider === 'sandbox', 404);
        abort_if($payment->isPaid(), 409, 'Ce paiement est déjà effectué : connectez-vous.');
        $card = $request->validate([
            'holder' => ['required', 'string', 'max:80'],
            'number' => ['required', 'string', 'max:30'],
            'expiry' => ['required', 'string', 'max:7'],
            'cvc' => ['required', 'string', 'max:4'],
        ], [], ['holder' => 'titulaire', 'number' => 'numéro de carte', 'expiry' => 'expiration', 'cvc' => 'cryptogramme']);
        $refused = SandboxGateway::make()->charge($card['number'], $card['expiry'], $card['cvc']);
        $digits = preg_replace('/\D/', '', $card['number']) ?? '';
        $payment->forceFill(['card_last4' => substr($digits, -4) ?: null])->save();
        if ($refused !== null) {
            $payment->forceFill(['status' => SubscriptionPayment::FAILED, 'failure' => $refused])->save();
            throw ValidationException::withMessages(['number' => $refused]);
        }
        $payment->forceFill(['provider_ref' => 'sbx_'.Str::random(20)])->save();

        return $this->signedIn($this->provisionOrFail($payment));
    }

    /** Back from a redirect provider (Stripe): creates the company only if the provider says it is paid. */
    public function complete(string $reference): JsonResponse
    {
        $payment = $this->find($reference);
        if ($payment->isPaid()) {
            return response()->json(['status' => SubscriptionPayment::PAID, 'message' => 'Paiement confirmé : connectez-vous avec votre e-mail et votre mot de passe.']);
        }
        abort_if($payment->provider === 'sandbox' || $payment->provider === 'gratuit', 404);
        if (! Payments::gateway()->isPaid($payment)) {
            return response()->json(['status' => $payment->status, 'message' => 'Le paiement n\'est pas confirmé.'], 402);
        }

        return $this->signedIn($this->provisionOrFail($payment));
    }

    private function find(string $reference): SubscriptionPayment
    {
        abort_unless(preg_match('/^[A-Za-z0-9]{32}$/', $reference) === 1, 404);

        return SubscriptionPayment::where('reference', $reference)->firstOrFail();
    }

    private function provisionOrFail(SubscriptionPayment $payment): ?User
    {
        if (User::where('email', $payment->email)->exists()) {
            $payment->forceFill(['status' => SubscriptionPayment::FAILED, 'failure' => 'Un compte existe déjà avec cet e-mail.'])->save();
            abort(422, 'Un compte existe déjà avec cet e-mail : connectez-vous.');
        }

        return Onboarding::provision($payment);
    }

    /** Signs the new administrator in. When the company was already created, asks them to sign in instead. */
    private function signedIn(?User $user, int $status = 200): JsonResponse
    {
        if (! $user) {
            return response()->json(['status' => SubscriptionPayment::PAID, 'message' => 'Paiement confirmé : connectez-vous avec votre e-mail et votre mot de passe.']);
        }

        return response()->json(['status' => SubscriptionPayment::PAID, 'token' => $user->createToken('dashboard')->plainTextToken], $status);
    }
}
