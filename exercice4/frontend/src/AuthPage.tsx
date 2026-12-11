import React, { FormEvent, useState } from "react";
import { api, ApiError, User } from "./api";

/** The sign-in form starts filled with the public demo account; "Create account" starts empty. */
const DEMO_FORM = { name: "", email: "demo@missioncontrol.local", password: "Demo12345", password_confirmation: "" };
const EMPTY_FORM = { name: "", email: "", password: "", password_confirmation: "" };

/** The mark: an orbit, open where the mission leaves it. Same drawing as App.logo(). */
const Mark = ({ className }: { className?: string }): React.ReactElement => (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true"><path d="M20.6 6.1A11 11 0 1 0 26.9 14.2" className="orbit" /><path d="M16 17L25 8" className="orbit-path" /><circle cx="25.4" cy="7.6" r={className ? 3.1 : 1.1} className="orbit-dot" /></svg>
);

/** Sign in / create account. */
export function AuthPage({ onSignedIn }: { onSignedIn: (user: User, token: string) => void }): React.ReactElement {
    const [mode, setMode] = useState<"login" | "register">("login");
    const [form, setForm] = useState(DEMO_FORM);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>): void => setForm({ ...form, [k]: e.target.value });

    async function submit(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setErrors({});
        try {
            const body = mode === "login" ? { email: form.email, password: form.password } : form;
            const r = await api<{ user: User; token: string }>(`/auth/${mode}`, { method: "POST", body });
            onSignedIn(r.user, r.token);
        } catch (err) {
            const ae = err as ApiError;
            const f: Record<string, string> = {}; Object.entries(ae.fields ?? {}).forEach(([k, v]) => { f[k] = v[0]; });
            if (!Object.keys(f).length) { f.form = ae.status === 429 ? "Trop de tentatives — attendez une minute puis réessayez." : ae.message; }
            setErrors(f);
        } finally { setBusy(false); }
    }

    const field = (k: keyof typeof form, label: string, type: string, auto: string): React.ReactElement => (
        <label className={`auth-field${errors[k] ? " auth-invalid" : ""}`}>
            <span>{label}</span>
            <input type={type} value={form[k]} onChange={set(k)} autoComplete={auto} required aria-invalid={!!errors[k]} />
            {errors[k] && <em role="alert">{errors[k]}</em>}
        </label>
    );

    return (
        <div className="auth-page">
            <main className="auth-card">
                <div className="auth-brand">
                    <Mark className="auth-logo" /><div className="auth-name">Mission Control</div>
                </div>
                <div className="auth-main">
                <h1>{mode === "login" ? "Connexion" : "Nouveau compte"}</h1>
                <div className="auth-tabs" role="tablist">
                    <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => { setMode("login"); setForm(DEMO_FORM); setErrors({}); }}>Connexion</button>
                    <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "on" : ""} onClick={() => { setMode("register"); setForm(EMPTY_FORM); setErrors({}); }}>Créer un compte</button>
                </div>
                <form onSubmit={submit} noValidate>
                    {mode === "register" && field("name", "Nom complet", "text", "name")}
                    {field("email", "E-mail", "email", "email")}
                    {field("password", "Mot de passe", "password", mode === "login" ? "current-password" : "new-password")}
                    {mode === "register" && field("password_confirmation", "Confirmer le mot de passe", "password", "new-password")}
                    {mode === "register" && <p className="auth-hint">Au moins 8 caractères, avec des lettres et des chiffres.</p>}
                    {errors.form && <p className="auth-error" role="alert">{errors.form}</p>}
                    <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Veuillez patienter…" : mode === "login" ? "Se connecter" : "Créer un compte"}</button>
                </form>
                </div>
                <p className="auth-foot">Données de démonstration synthétiques · montants en TND</p>
            </main>
            <div className="auth-field-art" aria-hidden="true"><Mark /><p>Ventes, projets, risques et équipes : toute l'entreprise sur un seul poste de pilotage.</p></div>
        </div>
    );
}
