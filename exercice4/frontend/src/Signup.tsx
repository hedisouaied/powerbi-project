import React, { FormEvent, useEffect, useState } from "react";
import "./landing.css";
import { api, fieldErrors, setToken } from "./api";
import { Mark } from "./AuthPage";
import { Plan, PLANS_FALLBACK, price } from "./Landing";

interface Checkout { reference: string; company_name: string; email: string; plan: string; amount: number; currency: string; provider: string; status: string; failure: string | null }

const SIZES = ["1-10", "11-50", "51-200", "201-500", "500+"];
const CURRENCIES: Array<[string, string]> = [["TND", "Dinar tunisien (TND)"], ["EUR", "Euro (EUR)"], ["USD", "Dollar US (USD)"], ["MAD", "Dirham marocain (MAD)"], ["DZD", "Dinar algérien (DZD)"]];
const TEST_CARDS: Array<[string, string]> = [["4242 4242 4242 4242", "Paiement accepté"], ["4000 0000 0000 0002", "Carte refusée"], ["4000 0000 0000 9995", "Fonds insuffisants"]];
const money = (n: number, cur: string): string => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0${cur}`;

/** Signs the new administrator in and opens their (empty) company. */
const enter = (token: string): void => { setToken(token); window.location.assign("/app/"); };

function Shell({ children, step }: { children: React.ReactNode; step: 1 | 2 }): React.ReactElement {
    return (
        <div className="lp su">
            <header className="lp-top">
                <a className="lp-brand" href="/"><Mark className="lp-logo" /><span>Mission Control</span></a>
                <ol className="su-progress" aria-label="Étapes">
                    <li className={step === 1 ? "on" : "done"}>Votre espace</li>
                    <li className={step === 2 ? "on" : ""}>Paiement</li>
                    <li>Mission Control</li>
                </ol>
                <a className="lp-btn lp-ghost" href="/app/">Se connecter</a>
            </header>
            <main className="su-main">{children}</main>
        </div>
    );
}

function Field({ name, label, errors, wide, hint, children }: { name: string; label: string; errors: Record<string, string>; wide?: boolean; hint?: string; children: React.ReactNode }): React.ReactElement {
    return (
        <label className={`lp-field${wide ? " lp-wide" : ""}${errors[name] ? " lp-invalid" : ""}`}>
            <span>{label}</span>{children}
            {hint && !errors[name] && <small>{hint}</small>}
            {errors[name] && <em role="alert">{errors[name]}</em>}
        </label>
    );
}

const EMPTY = { company_name: "", sector: "", size: "", currency: "TND", name: "", email: "", password: "", password_confirmation: "", terms: false, website: "" };

/** /inscription?plan=…: the company, the administrator's account, the plan. */
export function Signup(): React.ReactElement {
    const initial = new URLSearchParams(window.location.search).get("plan") ?? "Essai";
    const [plans, setPlans] = useState<Plan[]>(PLANS_FALLBACK);
    const [plan, setPlan] = useState(PLANS_FALLBACK.some(p => p.id === initial) ? initial : "Essai");
    const [form, setForm] = useState(EMPTY);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        document.title = "Inscription · Mission Control";
        api<{ plans: Plan[] }>("/plans").then(r => setPlans(r.plans)).catch(() => undefined);
    }, []);
    const chosen = plans.find(p => p.id === plan) ?? plans[0];
    const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>): void =>
        setForm(f => ({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));
    const input = (k: keyof typeof EMPTY, type = "text", auto?: string): React.ReactElement =>
        <input type={type} name={k} value={form[k] as string} onChange={set(k)} autoComplete={auto} aria-invalid={!!errors[k]} />;

    async function submit(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setErrors({});
        try {
            const r = await api<{ token?: string; checkout_url?: string }>("/signup", { method: "POST", body: { ...form, plan, size: form.size || null, sector: form.sector || null } });
            if (r.token) { enter(r.token); return; }
            if (r.checkout_url) { window.location.assign(r.checkout_url); return; }
        } catch (err) { setErrors(fieldErrors(err)); }
        setBusy(false);
    }

    return (
        <Shell step={1}>
            <form className="su-grid" onSubmit={submit} noValidate>
                <div className="su-form">
                    <h1>Créez l'espace de votre entreprise</h1>
                    <p className="lp-sub">Vous en serez l'administrateur. Vous inviterez ensuite vos collègues depuis l'application.</p>
                    <fieldset>
                        <legend>Entreprise</legend>
                        <div className="lp-form">
                            <Field name="company_name" label="Nom de l'entreprise *" errors={errors} wide>{input("company_name", "text", "organization")}</Field>
                            <Field name="sector" label="Secteur" errors={errors}>{input("sector")}</Field>
                            <Field name="size" label="Taille" errors={errors}><select name="size" value={form.size} onChange={set("size")}><option value="">Choisir…</option>{SIZES.map(s => <option key={s} value={s}>{s} personnes</option>)}</select></Field>
                            <Field name="currency" label="Devise de vos chiffres *" errors={errors} wide><select name="currency" value={form.currency} onChange={set("currency")}>{CURRENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
                        </div>
                    </fieldset>
                    <fieldset>
                        <legend>Votre compte</legend>
                        <div className="lp-form">
                            <Field name="name" label="Votre nom *" errors={errors}>{input("name", "text", "name")}</Field>
                            <Field name="email" label="E-mail professionnel *" errors={errors}>{input("email", "email", "email")}</Field>
                            <Field name="password" label="Mot de passe *" errors={errors} hint="8 caractères au moins, avec des lettres et des chiffres.">{input("password", "password", "new-password")}</Field>
                            <Field name="password_confirmation" label="Confirmer le mot de passe *" errors={errors}>{input("password_confirmation", "password", "new-password")}</Field>
                        </div>
                    </fieldset>
                    <label className="lp-hp" aria-hidden="true">Site web<input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} /></label>
                    <label className={`su-check${errors.terms ? " lp-invalid" : ""}`}>
                        <input type="checkbox" name="terms" checked={form.terms} onChange={set("terms")} />
                        <span>J'accepte les conditions d'utilisation et le traitement de mes données pour créer l'espace.</span>
                    </label>
                    {errors.terms && <p className="su-err" role="alert">{errors.terms}</p>}
                </div>

                <aside className="su-summary" aria-label="Votre formule">
                    <h2>Formule</h2>
                    <div className="su-plans" role="radiogroup" aria-label="Formule">
                        {plans.map(p => (
                            <label key={p.id} className={`su-plan${plan === p.id ? " on" : ""}`}>
                                <input type="radio" name="plan" value={p.id} checked={plan === p.id} onChange={() => setPlan(p.id)} />
                                <span className="su-plan-name">{p.name}<small>{p.max_users ? `${p.max_users} comptes` : "Comptes illimités"}</small></span>
                                <b>{price(p.price, p.currency)}{p.price > 0 && <small> / mois</small>}</b>
                            </label>
                        ))}
                    </div>
                    <dl className="su-total">
                        <dt>À payer aujourd'hui</dt><dd>{chosen.price === 0 ? "0\u00a0TND" : money(chosen.price, chosen.currency)}</dd>
                    </dl>
                    <p className="su-note">{chosen.price === 0
                        ? `Essai de ${chosen.days} jours, sans carte : votre espace s'ouvre tout de suite.`
                        : "Étape suivante : paiement par carte (mode test, aucune somme prélevée). Votre espace s'ouvre dès le paiement accepté."}</p>
                    {errors.form && <p className="lp-error" role="alert">{errors.form}</p>}
                    <button className="lp-btn lp-big su-go" type="submit" disabled={busy}>{busy ? "Veuillez patienter…" : chosen.price === 0 ? "Créer mon espace" : "Continuer vers le paiement"}</button>
                    <p className="su-note">Déjà un compte ? <a href="/app/">Se connecter</a></p>
                </aside>
            </form>
        </Shell>
    );
}

const groups = (digits: string): string => digits.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");

/** /inscription/paiement/<reference>: the built-in test checkout (test cards only, no money moves). */
export function CheckoutPage({ reference }: { reference: string }): React.ReactElement {
    const [pay, setPay] = useState<Checkout | null>(null);
    const [loadError, setLoadError] = useState("");
    const [card, setCard] = useState({ holder: "", number: "", expiry: "", cvc: "" });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState("");
    useEffect(() => {
        document.title = "Paiement · Mission Control";
        api<{ payment: Checkout }>(`/checkout/${encodeURIComponent(reference)}`).then(r => setPay(r.payment)).catch(e => setLoadError((e as Error).message));
    }, [reference]);

    async function submit(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setErrors({});
        try {
            const r = await api<{ token?: string; message?: string }>(`/checkout/${encodeURIComponent(reference)}/pay`, { method: "POST", body: card });
            if (r.token) { enter(r.token); return; }
            setNotice(r.message ?? "Paiement confirmé.");
        } catch (err) { setErrors(fieldErrors(err)); }
        setBusy(false);
    }
    const expiry = (v: string): string => { const d = v.replace(/\D/g, "").slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

    if (loadError) { return <Shell step={2}><div className="su-alone"><h1>Paiement introuvable</h1><p className="lp-sub">Ce lien de paiement n'existe pas ou a expiré.</p><a className="lp-btn" href="/#formules">Revenir aux tarifs</a></div></Shell>; }
    if (!pay) { return <Shell step={2}><p className="su-alone lp-sub">Chargement…</p></Shell>; }
    if (pay.status === "payé" || notice) {
        return <Shell step={2}><div className="su-alone"><h1>Paiement confirmé</h1><p className="lp-sub">{notice || "L'espace de " + pay.company_name + " est prêt. Connectez-vous avec votre e-mail et votre mot de passe."}</p><a className="lp-btn" href="/app/">Se connecter</a></div></Shell>;
    }
    return (
        <Shell step={2}>
            <div className="su-grid">
                <form className="su-form su-card" onSubmit={submit} noValidate>
                    <div className="su-test" role="note"><b>Mode test</b> Aucune somme n'est prélevée. Cliquez sur une carte de test pour la remplir.</div>
                    <h1>Paiement par carte</h1>
                    <div className="lp-form">
                        <Field name="holder" label="Titulaire de la carte" errors={errors} wide><input name="holder" autoComplete="cc-name" value={card.holder} onChange={e => setCard({ ...card, holder: e.target.value })} /></Field>
                        <Field name="number" label="Numéro de carte" errors={errors} wide><input name="number" inputMode="numeric" autoComplete="cc-number" placeholder="1234 1234 1234 1234" value={card.number} onChange={e => setCard({ ...card, number: groups(e.target.value) })} /></Field>
                        <Field name="expiry" label="Expiration (MM/AA)" errors={errors}><input name="expiry" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={card.expiry} onChange={e => setCard({ ...card, expiry: expiry(e.target.value) })} /></Field>
                        <Field name="cvc" label="Cryptogramme" errors={errors}><input name="cvc" inputMode="numeric" autoComplete="cc-csc" placeholder="123" maxLength={4} value={card.cvc} onChange={e => setCard({ ...card, cvc: e.target.value.replace(/\D/g, "") })} /></Field>
                    </div>
                    {errors.form && <p className="lp-error" role="alert">{errors.form}</p>}
                    <button className="lp-btn lp-big su-go" type="submit" disabled={busy}>{busy ? "Paiement en cours…" : `Payer ${money(pay.amount, pay.currency)}`}</button>
                    <div className="su-cards">
                        <span>Cartes de test (n'importe quelle date future et n'importe quel cryptogramme) :</span>
                        <ul>{TEST_CARDS.map(([n, l]) => (
                            <li key={n}><button type="button" onClick={() => setCard({ holder: card.holder || "Test", number: n, expiry: "12/30", cvc: "123" })}><code>{n}</code><span>{l}</span></button></li>
                        ))}</ul>
                    </div>
                </form>
                <aside className="su-summary" aria-label="Récapitulatif">
                    <h2>Récapitulatif</h2>
                    <dl className="su-kv">
                        <dt>Entreprise</dt><dd>{pay.company_name}</dd>
                        <dt>Compte</dt><dd>{pay.email}</dd>
                        <dt>Formule</dt><dd>{pay.plan}, 1 mois</dd>
                    </dl>
                    <dl className="su-total"><dt>Total</dt><dd>{money(pay.amount, pay.currency)}</dd></dl>
                    <p className="su-note">Votre espace s'ouvre dès que le paiement est accepté. <a href={`/inscription?plan=${encodeURIComponent(pay.plan)}`}>Modifier l'inscription</a></p>
                </aside>
            </div>
        </Shell>
    );
}

/** /inscription/retour?ref=…: back from Stripe Checkout. The API asks Stripe whether it is paid. */
export function CheckoutReturn(): React.ReactElement {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref") ?? "";
    const cancelled = params.has("annule");
    const [message, setMessage] = useState(cancelled ? "Paiement annulé : votre espace n'a pas été créé." : "Vérification du paiement…");
    useEffect(() => {
        if (cancelled || !ref) { return; }
        api<{ token?: string; message?: string }>(`/checkout/${encodeURIComponent(ref)}/complete`)
            .then(r => { if (r.token) { enter(r.token); } else { setMessage(r.message ?? "Paiement confirmé : connectez-vous."); } })
            .catch(e => setMessage((e as Error).message));
    }, [ref, cancelled]);
    return <Shell step={2}><div className="su-alone"><h1>Paiement</h1><p className="lp-sub" role="status">{message}</p><a className="lp-btn lp-ghost" href="/#formules">Revenir aux tarifs</a> <a className="lp-btn" href="/app/">Se connecter</a></div></Shell>;
}
