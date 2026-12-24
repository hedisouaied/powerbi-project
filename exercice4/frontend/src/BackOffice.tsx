import React, { FormEvent, useCallback, useEffect, useState } from "react";
import "./backoffice.css";
import { fieldErrors, getPlatformToken, platformApi, setPlatformToken, setPlatformUnauthorizedHandler } from "./api";
import { Mark } from "./AuthPage";
import { Content, Messages } from "./BackOfficeContent";

interface Admin { id: number; name: string; email: string }
interface TeamMember extends Admin { me: boolean; last_seen: string | null; created_at: string }
interface Pay {
    id: number; reference: string; company_name: string; company_id: number | null; email: string; plan: string; amount: number; currency: string;
    provider: string; status: string; card_last4: string | null; failure: string | null; paid_at: string | null; created_at: string;
}
interface Co {
    id: number; name: string; sector: string | null; size: string | null; currency: string; plan: string; status: string; demo: boolean; users: number;
    max_users: number | null; linked: number; reminders_7d: number; admin_email: string | null; ends_at: string | null; rows: number; last_seen: string | null; created_at: string;
}
interface Entry { id: number; action: string; target: string; details: string | null; created_at: string; admin: string | null }
type Theme = "light" | "dark";
type Tab = "payments" | "companies" | "content" | "messages" | "admins" | "audit";

const THEME_KEY = "mc.bo.theme";
const readTheme = (): Theme => { try { return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"; } catch { return "light"; } };
const STATUS_ONE: Record<string, string> = { en_attente: "En attente", "payé": "Payé", "échoué": "Échoué", active: "Active", suspendue: "Suspendue" };
const PAY_FILTERS: Array<[string, string]> = [["", "Toutes"], ["payé", "Payées"], ["en_attente", "En attente"], ["échoué", "Échouées"]];
const TABS: Array<[Tab, string]> = [["payments", "Inscriptions"], ["companies", "Entreprises"], ["content", "Contenu du site"], ["messages", "Messages"], ["admins", "Administrateurs"], ["audit", "Journal"]];
const date = (s: string | null): string => s ? new Date(s.replace(" ", "T")).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const day = (s: string | null): string => s ? new Date(`${s}T00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—";
const num = (n: number): string => n.toLocaleString("fr-FR");
const money = (n: number, cur: string): string => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0${cur}`;
const statusClass = (s: string): string => s.normalize("NFD").replace(/[^a-z_]/g, "");
const Status = ({ s }: { s: string }): React.ReactElement => <span className={`bo-status bo-s-${statusClass(s)}`}><i />{STATUS_ONE[s] ?? s}</span>;

/** /admin: the Mission Control back office (sign-ups, companies, team, log). Its own accounts, token and theme. */
export function BackOffice(): React.ReactElement {
    const [admin, setAdmin] = useState<Admin | null>(null);
    const [checking, setChecking] = useState(!!getPlatformToken());
    const [theme, setTheme] = useState<Theme>(readTheme);

    useEffect(() => {
        setPlatformUnauthorizedHandler(() => setAdmin(null));
        document.title = "Administration · Mission Control";
        if (!getPlatformToken()) { return; }
        platformApi<{ admin: Admin }>("/me").then(r => setAdmin(r.admin)).catch(() => setPlatformToken(null)).finally(() => setChecking(false));
    }, []);
    useEffect(() => {
        try { localStorage.setItem(THEME_KEY, theme); } catch { /* private mode */ }
        document.documentElement.style.colorScheme = theme;
        document.body.style.background = theme === "light" ? "#F5F7F6" : "#101516";
    }, [theme]);
    const signOut = useCallback(async () => {
        try { await platformApi("/logout", { method: "POST" }); } catch { /* already gone */ }
        setPlatformToken(null); setAdmin(null);
    }, []);
    const toggle = <ThemeToggle theme={theme} onChange={setTheme} />;

    return (
        <div className={`bo bo-${theme}`}>
            {checking ? <div className="bo-loading"><div className="auth-spinner" aria-label="Chargement" /></div>
                : !admin ? <SignIn toggle={toggle} onSignedIn={(a, t) => { setPlatformToken(t); setAdmin(a); }} />
                    : <Console admin={admin} toggle={toggle} onSignOut={signOut} />}
        </div>
    );
}

function ThemeToggle({ theme, onChange }: { theme: Theme; onChange: (t: Theme) => void }): React.ReactElement {
    return (
        <div className="bo-theme" role="group" aria-label="Thème">
            <button type="button" aria-pressed={theme === "light"} title="Thème clair" onClick={() => onChange("light")}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
                <span className="bo-sr">Clair</span>
            </button>
            <button type="button" aria-pressed={theme === "dark"} title="Thème sombre" onClick={() => onChange("dark")}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>
                <span className="bo-sr">Sombre</span>
            </button>
        </div>
    );
}

/** A labelled input with its error under it. */
function Input({ name, label, value, onChange, errors, type = "text", auto, hint, children }: {
    name: string; label: string; value: string; onChange: (v: string) => void; errors: Record<string, string>;
    type?: string; auto?: string; hint?: string; children?: React.ReactNode;
}): React.ReactElement {
    return (
        <label className={`bo-field${errors[name] ? " bo-invalid" : ""}`}>
            <span>{label}</span>
            {children ?? <input name={name} type={type} value={value} autoComplete={auto} aria-invalid={!!errors[name]} onChange={e => onChange(e.target.value)} />}
            {hint && !errors[name] && <small>{hint}</small>}
            {errors[name] && <em role="alert">{errors[name]}</em>}
        </label>
    );
}

function SignIn({ toggle, onSignedIn }: { toggle: React.ReactElement; onSignedIn: (a: Admin, token: string) => void }): React.ReactElement {
    const [form, setForm] = useState({ email: "", password: "" });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    async function submit(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setErrors({});
        try { const r = await platformApi<{ admin: Admin; token: string }>("/login", { method: "POST", body: form }); onSignedIn(r.admin, r.token); }
        catch (err) { setErrors(fieldErrors(err)); } finally { setBusy(false); }
    }
    return (
        <div className="bo-login">
            <div className="bo-login-top"><a className="bo-brand" href="/"><Mark className="bo-logo" /><span>Mission Control</span></a>{toggle}</div>
            <main className="bo-login-card">
                <h1>Administration</h1>
                <p className="bo-muted">Réservé à l'équipe Mission Control. Les comptes des entreprises se connectent sur <a href="/app/">l'application</a>.</p>
                <form onSubmit={submit} noValidate>
                    <Input name="email" label="E-mail" type="email" auto="username" value={form.email} onChange={v => setForm({ ...form, email: v })} errors={errors} />
                    <Input name="password" label="Mot de passe" type="password" auto="current-password" value={form.password} onChange={v => setForm({ ...form, password: v })} errors={errors} />
                    {errors.form && <p className="bo-error" role="alert">{errors.form}</p>}
                    <button className="bo-btn bo-wide" type="submit" disabled={busy}>{busy ? "Veuillez patienter…" : "Se connecter"}</button>
                </form>
            </main>
            <p className="bo-login-foot"><a href="/">Retour au site</a></p>
        </div>
    );
}

function Console({ admin, toggle, onSignOut }: { admin: Admin; toggle: React.ReactElement; onSignOut: () => void }): React.ReactElement {
    const [tab, setTab] = useState<Tab>("payments");
    const [unread, setUnread] = useState(0);
    useEffect(() => { platformApi<{ unread: number }>("/messages").then(r => setUnread(r.unread)).catch(() => undefined); }, []);
    return (
        <div className="bo-app">
            <header className="bo-top">
                <a className="bo-brand" href="/admin/"><Mark className="bo-logo" /><span>Mission Control</span><small>Administration</small></a>
                <nav className="bo-tabs" role="tablist" aria-label="Sections">
                    {TABS.map(([id, label]) => (
                        <button key={id} role="tab" type="button" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}{id === "messages" && unread > 0 && <span className="bo-badge" aria-label={`${unread} non lu(s)`}>{unread}</span>}</button>
                    ))}
                </nav>
                <div className="bo-me">{toggle}<span title={admin.email}>{admin.name}</span><button type="button" className="bo-btn bo-ghost" onClick={onSignOut}>Se déconnecter</button></div>
            </header>
            <main className="bo-main">
                {tab === "payments" && <Payments />}
                {tab === "companies" && <Companies />}
                {tab === "content" && <Content />}
                {tab === "messages" && <Messages onUnread={setUnread} />}
                {tab === "admins" && <Team />}
                {tab === "audit" && <Audit />}
            </main>
        </div>
    );
}

function Payments(): React.ReactElement {
    const [status, setStatus] = useState("");
    const [data, setData] = useState<{ payments: Pay[]; counts: Record<string, number>; revenue: Record<string, number> } | null>(null);
    const [error, setError] = useState("");
    useEffect(() => {
        setData(null);
        platformApi<{ payments: Pay[]; counts: Record<string, number>; revenue: Record<string, number> }>(`/payments${status ? `?status=${encodeURIComponent(status)}` : ""}`)
            .then(r => { setData(r); setError(""); }).catch(e => setError((e as Error).message));
    }, [status]);
    const counts = data?.counts ?? {};
    const total = Object.values(counts).reduce((s, n) => s + Number(n), 0);
    const revenue = Object.entries(data?.revenue ?? {});
    const means = (p: Pay): string => p.provider === "gratuit" ? "Essai gratuit" : p.provider === "stripe" ? "Stripe (test)" : `Carte de test${p.card_last4 ? ` •••• ${p.card_last4}` : ""}`;

    return (
        <section className="bo-list" aria-label="Inscriptions">
            <div className="bo-head">
                <h1>Inscriptions</h1>
                <div className="bo-seg" role="tablist">
                    {PAY_FILTERS.map(([v, l]) => <button key={v || "all"} type="button" role="tab" aria-selected={status === v} className={status === v ? "on" : ""} onClick={() => setStatus(v)}>{l} <span>{v ? counts[v] ?? 0 : total}</span></button>)}
                </div>
            </div>
            <div className="bo-strip">
                <div><span>Encaissé</span><b>{revenue.length ? revenue.map(([c, n]) => money(Number(n), c)).join(" · ") : money(0, "TND")}</b></div>
                <div><span>Inscriptions payées</span><b>{num(Number(counts["payé"] ?? 0))}</b></div>
                <div><span>En attente de paiement</span><b>{num(Number(counts.en_attente ?? 0))}</b></div>
                <div><span>Paiements refusés</span><b>{num(Number(counts["échoué"] ?? 0))}</b></div>
            </div>
            {error && <p className="bo-error" role="alert">{error}</p>}
            {data === null ? <p className="bo-muted">Chargement…</p> : !data.payments.length ? <p className="bo-empty">Aucune inscription pour l'instant. Les entreprises s'inscrivent depuis la page des formules.</p> : (
                <div className="bo-scroll"><table className="bo-table">
                    <thead><tr><th>Date</th><th>Entreprise</th><th>Formule</th><th className="bo-num">Montant</th><th>Moyen</th><th>Statut</th></tr></thead>
                    <tbody>{data.payments.map(p => (
                        <tr key={p.id}>
                            <td>{date(p.paid_at ?? p.created_at)}</td>
                            <td><b>{p.company_name}</b><small>{p.email}</small></td>
                            <td>{p.plan}</td>
                            <td className="bo-num">{money(p.amount, p.currency)}</td>
                            <td>{means(p)}</td>
                            <td><Status s={p.status} />{p.failure && p.status !== "payé" && <small>{p.failure}</small>}</td>
                        </tr>))}
                    </tbody>
                </table></div>
            )}
            <p className="bo-note">Paiements en mode test : aucune somme réelle n'est prélevée.</p>
        </section>
    );
}

const EMPTY_CO = { name: "", sector: "", size: "", currency: "TND", plan: "Essentiel", admin_name: "", admin_email: "" };

function Companies(): React.ReactElement {
    const [list, setList] = useState<Co[] | null>(null);
    const [meta, setMeta] = useState<{ plans: string[]; sizes: string[]; currencies: string[] }>({ plans: [], sizes: [], currencies: [] });
    const [mail, setMail] = useState<{ driver: string; sends: boolean; from: string | null } | null>(null);
    const [error, setError] = useState("");
    const [busyId, setBusyId] = useState<number | null>(null);
    const [panel, setPanel] = useState<null | "new" | { link: string; title: string; email?: string }>(null);
    const load = useCallback(() => {
        platformApi<{ companies: Co[]; mail: { driver: string; sends: boolean; from: string | null }; plans: string[]; sizes: string[]; currencies: string[] }>("/companies")
            .then(r => { setList(r.companies); setMail(r.mail); setMeta({ plans: r.plans, sizes: r.sizes, currencies: r.currencies }); setError(""); })
            .catch(e => setError((e as Error).message));
    }, []);
    useEffect(load, [load]);
    const run = async (c: Co, fn: () => Promise<void>): Promise<void> => {
        setBusyId(c.id); setError("");
        try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusyId(null); }
    };
    const patch = (c: Co, body: Record<string, unknown>): Promise<void> => run(c, async () => { await platformApi(`/companies/${c.id}`, { method: "PATCH", body }); load(); });
    const remove = (c: Co): Promise<void> => run(c, async () => {
        if (window.prompt(`Supprimer définitivement ${c.name} et ses ${num(c.rows)} lignes ? Tapez le nom de l'entreprise pour confirmer.`)?.trim() !== c.name) { return; }
        await platformApi(`/companies/${c.id}`, { method: "DELETE" }); load();
    });
    const newLink = (c: Co): Promise<void> => run(c, async () => {
        const r = await platformApi<{ activation_url: string; email: string }>(`/companies/${c.id}/link`, { method: "POST" });
        setPanel({ link: r.activation_url, title: `Nouveau lien pour ${c.name}`, email: r.email });
    });
    const active = list?.filter(c => c.status === "active").length ?? 0;
    const expired = (c: Co): boolean => !!c.ends_at && c.ends_at < new Date().toISOString().slice(0, 10);

    return (
        <div className={`bo-split${panel ? " bo-has-detail" : ""}`}>
            <section className="bo-list" aria-label="Entreprises">
                <div className="bo-head">
                    <h1>Entreprises</h1>
                    {list && <p className="bo-muted">{list.length} entreprise(s), {active} active(s), {num(list.reduce((s, c) => s + c.users, 0))} compte(s)</p>}
                    <button type="button" className="bo-btn" onClick={() => setPanel("new")}>Nouvelle entreprise</button>
                </div>
                {mail && <p className={`bo-mail ${mail.sends ? "bo-mail-on" : "bo-mail-off"}`} role="status">{mail.sends
                    ? <>E-mails envoyés par <b>{mail.driver === "brevo" ? "Brevo" : mail.driver.toUpperCase()}</b>{mail.from ? ` depuis ${mail.from}` : ""} : bienvenue, activation, rappels du matin et résumé du lundi.</>
                    : <>Aucun e-mail ne part : le service d'e-mail n'est pas configuré (<code>MAIL_MAILER={mail.driver}</code>). Les liens d'activation s'affichent ici ; les rappels sont seulement écrits dans le journal. Pour les envoyer : <code>MAIL_MAILER=brevo</code> et <code>BREVO_API_KEY</code>.</>}</p>}
                {error && <p className="bo-error" role="alert">{error}</p>}
                {list === null ? <p className="bo-muted">Chargement…</p> : (
                    <div className="bo-scroll"><table className="bo-table">
                        <thead><tr><th>Entreprise</th><th>Formule</th><th>Échéance</th><th className="bo-num">Comptes</th><th className="bo-num">Rappels (7 j)</th><th className="bo-num">Lignes</th><th>Dernière activité</th><th>Statut</th><th><span className="bo-sr">Actions</span></th></tr></thead>
                        <tbody>{list.map(c => (
                            <tr key={c.id}>
                                <td><b>{c.name}</b><small>{[c.demo ? "Démonstration" : null, c.admin_email, c.sector, c.currency].filter(Boolean).join(" · ")}</small></td>
                                <td><select className="bo-select" value={c.plan} disabled={busyId === c.id} aria-label={`Formule de ${c.name}`} onChange={e => patch(c, { plan: e.target.value })}>{meta.plans.map(p => <option key={p}>{p}</option>)}</select></td>
                                <td>{c.demo ? "—" : <span className={expired(c) ? "bo-late" : ""}>{day(c.ends_at)}{expired(c) && <small>dépassée</small>}</span>}</td>
                                <td className="bo-num">{num(c.users)}<small>{c.max_users !== null ? `sur ${c.max_users} · ` : ""}{num(c.linked)} lié(s) à un employé</small></td>
                                <td className="bo-num">{num(c.reminders_7d)}</td>
                                <td className="bo-num">{num(c.rows)}</td><td>{date(c.last_seen)}</td><td><Status s={c.status} /></td>
                                <td className="bo-end">{c.demo ? <span className="bo-muted">protégée</span> : (
                                    <span className="bo-row-actions">
                                        {c.status === "active" && <button type="button" className="bo-btn bo-ghost bo-small" disabled={busyId === c.id} onClick={() => newLink(c)}>Lien d'activation</button>}
                                        {c.status === "active"
                                            ? <button type="button" className="bo-btn bo-ghost bo-danger bo-small" disabled={busyId === c.id} onClick={() => { if (window.confirm(`Suspendre ${c.name} ? Ses comptes seront déconnectés.`)) { void patch(c, { status: "suspendue" }); } }}>Suspendre</button>
                                            : <><button type="button" className="bo-btn bo-ghost bo-small" disabled={busyId === c.id} onClick={() => patch(c, { status: "active" })}>Réactiver</button>
                                                <button type="button" className="bo-btn bo-ghost bo-danger bo-small" disabled={busyId === c.id} onClick={() => remove(c)}>Supprimer</button></>}
                                    </span>)}</td>
                            </tr>))}
                        </tbody>
                    </table></div>
                )}
                <p className="bo-note">Les données des entreprises restent privées : l'administration voit seulement leur nombre de comptes et de lignes.</p>
            </section>
            {panel === "new" && <NewCompany meta={meta} onClose={() => setPanel(null)} onCreated={(name, link, email) => { load(); setPanel({ link, title: `${name} est créée`, email }); }} />}
            {panel && panel !== "new" && (
                <aside className="bo-detail" aria-label={panel.title}>
                    <div className="bo-detail-head"><h2>{panel.title}</h2><button type="button" className="bo-x" aria-label="Fermer" onClick={() => setPanel(null)}>×</button></div>
                    <LinkBox url={panel.link} email={panel.email} />
                </aside>
            )}
        </div>
    );
}

function LinkBox({ url, email }: { url: string; email?: string }): React.ReactElement {
    const [copied, setCopied] = useState(false);
    const copy = async (): Promise<void> => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); } };
    return (
        <div className="bo-link" role="status">
            <p>Lien d'activation du compte administrateur{email ? ` (${email})` : ""}, valable 48 heures. Il est envoyé par e-mail si un service d'e-mail est configuré ; sinon, transmettez-le vous-même.</p>
            <input readOnly value={url} aria-label="Lien d'activation" onFocus={e => e.target.select()} />
            <button type="button" className="bo-btn bo-ghost" onClick={copy}>{copied ? "Copié" : "Copier le lien"}</button>
        </div>
    );
}

function NewCompany({ meta, onClose, onCreated }: { meta: { plans: string[]; sizes: string[]; currencies: string[] }; onClose: () => void; onCreated: (name: string, link: string, email: string) => void }): React.ReactElement {
    const [form, setForm] = useState(EMPTY_CO);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const set = (k: keyof typeof EMPTY_CO) => (v: string): void => setForm(f => ({ ...f, [k]: v }));
    async function submit(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setErrors({});
        try {
            const r = await platformApi<{ company: { name: string }; activation_url: string }>("/companies", { method: "POST", body: { ...form, size: form.size || null, sector: form.sector || null } });
            onCreated(r.company.name, r.activation_url, form.admin_email.trim().toLowerCase());
        } catch (err) { setErrors(fieldErrors(err)); } finally { setBusy(false); }
    }
    return (
        <aside className="bo-detail" aria-label="Nouvelle entreprise">
            <div className="bo-detail-head"><h2>Nouvelle entreprise</h2><button type="button" className="bo-x" aria-label="Fermer" onClick={onClose}>×</button></div>
            <form onSubmit={submit} noValidate>
                <Input name="name" label="Nom de l'entreprise" value={form.name} onChange={set("name")} errors={errors} auto="off" />
                <Input name="sector" label="Secteur" value={form.sector} onChange={set("sector")} errors={errors} auto="off" />
                <div className="bo-two">
                    <Input name="size" label="Taille" value={form.size} onChange={set("size")} errors={errors}>
                        <select name="size" value={form.size} onChange={e => set("size")(e.target.value)}><option value="">—</option>{meta.sizes.map(s => <option key={s} value={s}>{s} pers.</option>)}</select>
                    </Input>
                    <Input name="currency" label="Devise" value={form.currency} onChange={set("currency")} errors={errors}>
                        <select name="currency" value={form.currency} onChange={e => set("currency")(e.target.value)}>{meta.currencies.map(c => <option key={c}>{c}</option>)}</select>
                    </Input>
                </div>
                <Input name="plan" label="Formule" value={form.plan} onChange={set("plan")} errors={errors}>
                    <select name="plan" value={form.plan} onChange={e => set("plan")(e.target.value)}>{meta.plans.map(p => <option key={p}>{p}</option>)}</select>
                </Input>
                <h3 className="bo-sub">Premier administrateur</h3>
                <Input name="admin_name" label="Nom" value={form.admin_name} onChange={set("admin_name")} errors={errors} auto="off" />
                <Input name="admin_email" label="E-mail" type="email" value={form.admin_email} onChange={set("admin_email")} errors={errors} auto="off" hint="Il recevra un lien pour choisir son mot de passe." />
                {errors.form && <p className="bo-error" role="alert">{errors.form}</p>}
                <div className="bo-actions">
                    <button type="submit" className="bo-btn" disabled={busy}>{busy ? "Création…" : "Créer l'entreprise"}</button>
                    <button type="button" className="bo-btn bo-ghost" onClick={onClose}>Annuler</button>
                </div>
            </form>
        </aside>
    );
}

const EMPTY_ADMIN = { name: "", email: "", password: "" };
const EMPTY_PWD = { current_password: "", password: "", password_confirmation: "" };

function Team(): React.ReactElement {
    const [list, setList] = useState<TeamMember[] | null>(null);
    const [error, setError] = useState("");
    const [form, setForm] = useState(EMPTY_ADMIN);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [created, setCreated] = useState<{ email: string; password: string | null } | null>(null);
    const [pwd, setPwd] = useState(EMPTY_PWD);
    const [pwdErrors, setPwdErrors] = useState<Record<string, string>>({});
    const [pwdDone, setPwdDone] = useState(false);
    const [busy, setBusy] = useState(false);
    const load = useCallback(() => { platformApi<{ admins: TeamMember[] }>("/admins").then(r => { setList(r.admins); setError(""); }).catch(e => setError((e as Error).message)); }, []);
    useEffect(load, [load]);

    async function add(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setErrors({}); setCreated(null);
        try {
            const r = await platformApi<{ admin: Admin; password: string | null }>("/admins", { method: "POST", body: { ...form, password: form.password || null } });
            setCreated({ email: r.admin.email, password: r.password }); setForm(EMPTY_ADMIN); load();
        } catch (err) { setErrors(fieldErrors(err)); } finally { setBusy(false); }
    }
    async function remove(a: TeamMember): Promise<void> {
        if (!window.confirm(`Retirer l'accès de ${a.name} (${a.email}) à l'administration ?`)) { return; }
        setError("");
        try { await platformApi(`/admins/${a.id}`, { method: "DELETE" }); load(); } catch (e) { setError((e as Error).message); }
    }
    async function changePassword(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setPwdErrors({}); setPwdDone(false);
        try { await platformApi("/me/password", { method: "PUT", body: pwd }); setPwd(EMPTY_PWD); setPwdDone(true); }
        catch (err) { setPwdErrors(fieldErrors(err)); } finally { setBusy(false); }
    }

    return (
        <div className="bo-split bo-has-detail">
            <section className="bo-list" aria-label="Administrateurs">
                <div className="bo-head"><h1>Administrateurs</h1><p className="bo-muted">L'équipe Mission Control : ces comptes ouvrent seulement l'administration, jamais les données d'une entreprise.</p></div>
                {error && <p className="bo-error" role="alert">{error}</p>}
                {list === null ? <p className="bo-muted">Chargement…</p> : (
                    <div className="bo-scroll"><table className="bo-table">
                        <thead><tr><th>Nom</th><th>E-mail</th><th>Dernière activité</th><th>Ajouté le</th><th><span className="bo-sr">Actions</span></th></tr></thead>
                        <tbody>{list.map(a => (
                            <tr key={a.id}>
                                <td><b>{a.name}</b>{a.me && <small>vous</small>}</td><td>{a.email}</td><td>{date(a.last_seen)}</td><td>{day(a.created_at)}</td>
                                <td className="bo-end">{!a.me && list.length > 1 && <button type="button" className="bo-btn bo-ghost bo-danger bo-small" onClick={() => remove(a)}>Retirer</button>}</td>
                            </tr>))}
                        </tbody>
                    </table></div>
                )}
            </section>
            <aside className="bo-detail" aria-label="Ajouter un administrateur">
                <h2 className="bo-panel-title">Ajouter un administrateur</h2>
                {created && (
                    <div className="bo-link" role="status">
                        <b>{created.email} peut se connecter.</b>
                        {created.password ? <><p>Mot de passe provisoire, affiché une seule fois : transmettez-le, puis la personne le change dans « Mon mot de passe ».</p><input readOnly value={created.password} aria-label="Mot de passe provisoire" onFocus={e => e.target.select()} /></> : <p>Avec le mot de passe que vous avez choisi.</p>}
                    </div>
                )}
                <form onSubmit={add} noValidate>
                    <Input name="name" label="Nom" value={form.name} onChange={v => setForm({ ...form, name: v })} errors={errors} auto="off" />
                    <Input name="email" label="E-mail" type="email" value={form.email} onChange={v => setForm({ ...form, email: v })} errors={errors} auto="off" />
                    <Input name="password" label="Mot de passe (facultatif)" type="password" value={form.password} onChange={v => setForm({ ...form, password: v })} errors={errors} auto="new-password" hint="Vide : un mot de passe est créé pour vous. Sinon 12 caractères, lettres et chiffres." />
                    {errors.form && <p className="bo-error" role="alert">{errors.form}</p>}
                    <button type="submit" className="bo-btn" disabled={busy}>Ajouter</button>
                </form>
                <h2 className="bo-panel-title bo-gap">Mon mot de passe</h2>
                <form onSubmit={changePassword} noValidate>
                    <Input name="current_password" label="Mot de passe actuel" type="password" value={pwd.current_password} onChange={v => setPwd({ ...pwd, current_password: v })} errors={pwdErrors} auto="current-password" />
                    <Input name="password" label="Nouveau mot de passe" type="password" value={pwd.password} onChange={v => setPwd({ ...pwd, password: v })} errors={pwdErrors} auto="new-password" hint="12 caractères au moins, lettres et chiffres." />
                    <Input name="password_confirmation" label="Confirmer" type="password" value={pwd.password_confirmation} onChange={v => setPwd({ ...pwd, password_confirmation: v })} errors={pwdErrors} auto="new-password" />
                    {pwdErrors.form && <p className="bo-error" role="alert">{pwdErrors.form}</p>}
                    {pwdDone && <p className="bo-ok" role="status">Mot de passe modifié. Vos autres sessions sont déconnectées.</p>}
                    <button type="submit" className="bo-btn bo-ghost" disabled={busy}>Changer mon mot de passe</button>
                </form>
            </aside>
        </div>
    );
}

function Audit(): React.ReactElement {
    const [entries, setEntries] = useState<Entry[] | null>(null);
    const [error, setError] = useState("");
    useEffect(() => { platformApi<{ entries: Entry[] }>("/audit").then(r => setEntries(r.entries)).catch(e => setError((e as Error).message)); }, []);
    return (
        <section className="bo-list" aria-label="Journal">
            <div className="bo-head"><h1>Journal</h1><p className="bo-muted">Inscriptions et décisions de l'équipe, du plus récent au plus ancien.</p></div>
            {error && <p className="bo-error" role="alert">{error}</p>}
            {entries === null ? <p className="bo-muted">Chargement…</p> : !entries.length ? <p className="bo-empty">Rien pour l'instant.</p> : (
                <div className="bo-scroll"><table className="bo-table">
                    <thead><tr><th>Date</th><th>Action</th><th>Cible</th><th>Détails</th><th>Par</th></tr></thead>
                    <tbody>{entries.map(e => <tr key={e.id}><td>{date(e.created_at)}</td><td>{e.action}</td><td>{e.target}</td><td>{e.details ?? "—"}</td><td>{e.admin ?? "Inscription en ligne"}</td></tr>)}</tbody>
                </table></div>
            )}
        </section>
    );
}
