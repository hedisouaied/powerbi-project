import React, { FormEvent, useState } from "react";
import { api, fieldErrors, User } from "./api";

/** The sign-in form starts filled with the public demo account. */
const DEMO_FORM = { email: "demo@missioncontrol.local", password: "Demo12345" };

/** The mark: an orbit, open where the mission leaves it. Same drawing as App.logo(). */
export const Mark = ({ className }: { className?: string }): React.ReactElement => (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true"><path d="M20.6 6.1A11 11 0 1 0 26.9 14.2" className="orbit" /><path d="M16 17L25 8" className="orbit-path" /><circle cx="25.4" cy="7.6" r={className ? 3.1 : 1.1} className="orbit-dot" /></svg>
);

type Errors = Record<string, string>;

export function Field({ name, label, type = "text", value, onChange, auto, errors, required = true }: {
    name: string; label: string; type?: string; value: string; onChange: (v: string) => void; auto?: string; errors: Errors; required?: boolean;
}): React.ReactElement {
    return (
        <label className={`auth-field${errors[name] ? " auth-invalid" : ""}`}>
            <span>{label}</span>
            <input type={type} name={name} value={value} onChange={e => onChange(e.target.value)} autoComplete={auto} required={required} aria-invalid={!!errors[name]} />
            {errors[name] && <em role="alert">{errors[name]}</em>}
        </label>
    );
}

/** The left column shared by the sign-in and activation pages. */
function Shell({ children, foot }: { children: React.ReactNode; foot: React.ReactNode }): React.ReactElement {
    return (
        <div className="auth-page">
            <main className="auth-card">
                <a className="auth-brand" href="/"><Mark className="auth-logo" /><div className="auth-name">Mission Control</div></a>
                <div className="auth-main">{children}</div>
                <p className="auth-foot">{foot}</p>
            </main>
            <div className="auth-field-art" aria-hidden="true"><Mark /><p>Ventes, projets, risques et équipes : toute l'entreprise sur un seul poste de pilotage.</p></div>
        </div>
    );
}

/** Sign in. Accounts are created by each company's administrator; a new company asks for access on the landing page. */
export function AuthPage({ onSignedIn }: { onSignedIn: (user: User, token: string) => void }): React.ReactElement {
    const [form, setForm] = useState(DEMO_FORM);
    const [errors, setErrors] = useState<Errors>({});
    const [busy, setBusy] = useState(false);

    async function submit(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setErrors({});
        try {
            const r = await api<{ user: User; token: string }>("/auth/login", { method: "POST", body: form });
            onSignedIn(r.user, r.token);
        } catch (err) { setErrors(fieldErrors(err)); } finally { setBusy(false); }
    }

    return (
        <Shell foot={<>Pas encore client ? <a href="/inscription?plan=Essai">Créer l'espace de votre entreprise</a></>}>
            <h1>Connexion</h1>
            <p className="auth-lead">Le formulaire est prérempli avec le compte de démonstration.</p>
            <form onSubmit={submit} noValidate>
                <Field name="email" label="E-mail" type="email" value={form.email} onChange={v => setForm({ ...form, email: v })} auto="email" errors={errors} />
                <Field name="password" label="Mot de passe" type="password" value={form.password} onChange={v => setForm({ ...form, password: v })} auto="current-password" errors={errors} />
                {errors.form && <p className="auth-error" role="alert">{errors.form}</p>}
                <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Veuillez patienter…" : "Se connecter"}</button>
            </form>
            <p className="auth-hint auth-after">Votre compte est créé par l'administrateur de votre entreprise.</p>
        </Shell>
    );
}

/** /app/activer?token=…&email=…: the link sent when a company is accepted. The user chooses a password and is signed in. */
export function ActivatePage({ onSignedIn }: { onSignedIn: (user: User, token: string) => void }): React.ReactElement {
    const q = new URLSearchParams(window.location.search);
    const token = q.get("token") ?? "", email = q.get("email") ?? "";
    const [form, setForm] = useState({ password: "", password_confirmation: "" });
    const [errors, setErrors] = useState<Errors>({});
    const [busy, setBusy] = useState(false);

    async function submit(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setErrors({});
        try {
            const r = await api<{ user: User; token: string }>("/auth/reset-password", { method: "POST", body: { token, email, ...form } });
            onSignedIn(r.user, r.token);
        } catch (err) { const f = fieldErrors(err); if (f.token || f.email) { f.form = f.token ?? f.email; } setErrors(f); } finally { setBusy(false); }
    }

    return (
        <Shell foot={<a href="/app/">Retour à la connexion</a>}>
            <h1>Activer votre compte</h1>
            {!token || !email ? <p className="auth-error" role="alert">Ce lien est incomplet. Ouvrez le lien reçu par e-mail, ou demandez-en un nouveau à l'équipe Mission Control.</p> : <>
                <p className="auth-lead">Choisissez le mot de passe de <b>{email}</b>.</p>
                <form onSubmit={submit} noValidate>
                    <Field name="password" label="Mot de passe" type="password" value={form.password} onChange={v => setForm({ ...form, password: v })} auto="new-password" errors={errors} />
                    <Field name="password_confirmation" label="Confirmer le mot de passe" type="password" value={form.password_confirmation} onChange={v => setForm({ ...form, password_confirmation: v })} auto="new-password" errors={errors} />
                    <p className="auth-hint">Au moins 8 caractères, avec des lettres et des chiffres.</p>
                    {errors.form && <p className="auth-error" role="alert">{errors.form}</p>}
                    <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Veuillez patienter…" : "Activer et se connecter"}</button>
                </form>
            </>}
        </Shell>
    );
}
