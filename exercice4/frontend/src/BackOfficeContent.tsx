import React, { FormEvent, useCallback, useEffect, useState } from "react";
import { ApiError, fieldErrors, getPlatformToken, platformApi } from "./api";

// Back office: the public website's content (blog articles, partners, client references) and the contact inbox.
// API: /api/admin/content/{posts|partners|clients}, /api/admin/media (image upload), /api/admin/messages.

type Kind = "posts" | "partners" | "clients";
type Item = Record<string, unknown> & { id: number };
interface Message { id: number; name: string; email: string; phone: string | null; company: string | null; size: string | null; topic: string; message: string; read: boolean; created_at: string }

const KINDS: Array<[Kind, string, string]> = [["posts", "Articles", "article"], ["partners", "Partenaires", "partenaire"], ["clients", "Clients", "client"]];
const SECTORS = ["Industrie", "Commerce", "Services", "Santé", "BTP", "Transport et logistique", "Agroalimentaire", "Hôtellerie", "Autre"];
const EMPTY: Record<Kind, Record<string, string | boolean | number | null>> = {
    posts: { title: "", slug: "", category: "Méthode", excerpt: "", body: "", author: "Équipe Mission Control", cover_id: null, status: "brouillon", published_at: "" },
    partners: { name: "", kind: "", description: "", url: "", logo_id: null, is_sample: false, visible: true, position: 0 },
    clients: { name: "", sector: "", city: "", story: "", modules: "", url: "", logo_id: null, is_sample: false, visible: true, position: 0 }
};
const when = (s: unknown): string => typeof s === "string" && s ? new Date(s.replace(" ", "T")).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

/** Uploads an image (PNG, JPEG, WebP or GIF, 2 Mo max) and returns its id and URL. */
async function upload(file: File): Promise<{ id: number; url: string }> {
    const body = new FormData(); body.append("file", file);
    const res = await fetch("/api/admin/media", { method: "POST", body, headers: { Accept: "application/json", Authorization: `Bearer ${getPlatformToken() ?? ""}` } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { throw new ApiError(res.status, data?.errors?.file?.[0] ?? data?.message ?? "L'image n'a pas pu être envoyée.", data?.errors ?? {}); }
    return data;
}

function Field({ name, label, errors, hint, children }: { name: string; label: string; errors: Record<string, string>; hint?: string; children: React.ReactNode }): React.ReactElement {
    return (
        <label className={`bo-field${errors[name] ? " bo-invalid" : ""}`}>
            <span>{label}</span>{children}
            {hint && !errors[name] && <small>{hint}</small>}
            {errors[name] && <em role="alert">{errors[name]}</em>}
        </label>
    );
}

function ImageField({ label, url, onChange, error }: { label: string; url: string | null; onChange: (id: number | null, url: string | null) => void; error?: string }): React.ReactElement {
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState("");
    const pick = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (!file) { return; }
        setBusy(true); setProblem("");
        try { const r = await upload(file); onChange(r.id, r.url); } catch (err) { setProblem((err as Error).message); } finally { setBusy(false); }
    };
    return (
        <div className={`bo-field bo-image${problem || error ? " bo-invalid" : ""}`}>
            <span>{label}</span>
            <div className="bo-image-row">
                {url ? <img src={url} alt="" /> : <div className="bo-image-empty">Aucune image</div>}
                <div className="bo-image-actions">
                    <label className="bo-btn bo-ghost bo-small">{busy ? "Envoi…" : url ? "Remplacer" : "Choisir une image"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={pick} disabled={busy} /></label>
                    {url && <button type="button" className="bo-btn bo-ghost bo-small" onClick={() => onChange(null, null)}>Retirer</button>}
                </div>
            </div>
            {(problem || error) ? <em role="alert">{problem || error}</em> : <small>PNG, JPEG, WebP ou GIF, 2 Mo au plus.</small>}
        </div>
    );
}

function Editor({ kind, item, onClose, onSaved }: { kind: Kind; item: Item | null; onClose: () => void; onSaved: () => void }): React.ReactElement {
    const imageKey = kind === "posts" ? "cover" : "logo";
    const [form, setForm] = useState<Record<string, unknown>>(() => {
        const base = { ...EMPTY[kind] };
        if (!item) { return base; }
        const f: Record<string, unknown> = {};
        Object.keys(base).forEach(k => { f[k] = item[k] ?? base[k]; });
        if (kind === "posts" && typeof item.published_at === "string") { f.published_at = item.published_at.replace(" ", "T"); }
        return f;
    });
    const [image, setImage] = useState<string | null>((item?.[imageKey] as string | null) ?? null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const str = (k: string): string => String(form[k] ?? "");
    const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>): void => {
        const t = e.target as HTMLInputElement;
        setForm(f => ({ ...f, [k]: t.type === "checkbox" ? t.checked : t.type === "number" ? Number(t.value) : t.value }));
    };
    const label = KINDS.find(k => k[0] === kind)?.[2] ?? "";

    async function submit(e: FormEvent): Promise<void> {
        e.preventDefault(); setBusy(true); setErrors({});
        const body: Record<string, unknown> = { ...form };
        ["slug", "url", "city", "modules", "published_at"].forEach(k => { if (body[k] === "") { body[k] = null; } });
        try {
            await platformApi(item ? `/content/${kind}/${item.id}` : `/content/${kind}`, { method: item ? "PUT" : "POST", body });
            onSaved();
        } catch (err) { setErrors(fieldErrors(err)); } finally { setBusy(false); }
    }

    return (
        <aside className="bo-detail" aria-label={item ? `Modifier ${label}` : `Nouvel ${label}`}>
            <div className="bo-detail-head"><h2>{item ? "Modifier" : kind === "posts" ? "Nouvel article" : kind === "partners" ? "Nouveau partenaire" : "Nouveau client"}</h2><button type="button" className="bo-x" aria-label="Fermer" onClick={onClose}>×</button></div>
            <form onSubmit={submit} noValidate>
                {kind === "posts" ? (
                    <>
                        <Field name="title" label="Titre" errors={errors}><input value={str("title")} onChange={set("title")} /></Field>
                        <div className="bo-two">
                            <Field name="category" label="Catégorie" errors={errors}><input value={str("category")} onChange={set("category")} list="bo-cats" /></Field>
                            <Field name="author" label="Auteur" errors={errors}><input value={str("author")} onChange={set("author")} /></Field>
                        </div>
                        <datalist id="bo-cats">{["Méthode", "Indicateurs", "Organisation", "Simulation", "Produit", "Nouveautés"].map(c => <option key={c} value={c} />)}</datalist>
                        <Field name="excerpt" label="Résumé" errors={errors} hint="Une ou deux phrases, affichées dans la liste des articles."><textarea rows={3} value={str("excerpt")} onChange={set("excerpt")} /></Field>
                        <Field name="body" label="Texte" errors={errors} hint="Un paragraphe par bloc. « ## » au début d'une ligne pour un intertitre, « - » pour une liste, **gras** entre doubles astérisques."><textarea rows={14} className="bo-mono" value={str("body")} onChange={set("body")} /></Field>
                        <ImageField label="Image de couverture" url={image} error={errors.cover_id} onChange={(id, url) => { setForm(f => ({ ...f, cover_id: id })); setImage(url); }} />
                        <div className="bo-two">
                            <Field name="status" label="Statut" errors={errors}><select value={str("status")} onChange={set("status")}><option value="brouillon">Brouillon</option><option value="publié">Publié</option></select></Field>
                            <Field name="published_at" label="Date de publication" errors={errors} hint="Vide : maintenant, à la publication."><input type="datetime-local" value={str("published_at")} onChange={set("published_at")} /></Field>
                        </div>
                        <Field name="slug" label="Adresse (facultatif)" errors={errors} hint="Laissée vide, elle est tirée du titre : /blog/…"><input value={str("slug")} onChange={set("slug")} placeholder="mon-article" /></Field>
                    </>
                ) : (
                    <>
                        <Field name="name" label="Nom" errors={errors}><input value={str("name")} onChange={set("name")} /></Field>
                        {kind === "partners" ? (
                            <>
                                <Field name="kind" label="Type" errors={errors} hint="Intégrateur, conseil, formation, paiement…"><input value={str("kind")} onChange={set("kind")} /></Field>
                                <Field name="description" label="Description" errors={errors}><textarea rows={4} value={str("description")} onChange={set("description")} /></Field>
                            </>
                        ) : (
                            <>
                                <div className="bo-two">
                                    <Field name="sector" label="Secteur" errors={errors}><input value={str("sector")} onChange={set("sector")} list="bo-sectors" /></Field>
                                    <Field name="city" label="Ville" errors={errors}><input value={str("city")} onChange={set("city")} /></Field>
                                </div>
                                <datalist id="bo-sectors">{SECTORS.map(s => <option key={s} value={s} />)}</datalist>
                                <Field name="story" label="Usage" errors={errors} hint="Ce que l'entreprise suit dans Mission Control."><textarea rows={4} value={str("story")} onChange={set("story")} /></Field>
                                <Field name="modules" label="Pages utilisées" errors={errors} hint="Séparées par des virgules."><input value={str("modules")} onChange={set("modules")} /></Field>
                            </>
                        )}
                        <Field name="url" label="Site web" errors={errors}><input type="url" value={str("url")} onChange={set("url")} placeholder="https://" /></Field>
                        <ImageField label="Logo" url={image} error={errors.logo_id} onChange={(id, url) => { setForm(f => ({ ...f, logo_id: id })); setImage(url); }} />
                        <div className="bo-checks">
                            <label><input type="checkbox" checked={!!form.visible} onChange={set("visible")} />Visible sur le site</label>
                            <label><input type="checkbox" checked={!!form.is_sample} onChange={set("is_sample")} />Exemple (fiche fictive, badge « Exemple »)</label>
                        </div>
                        <Field name="position" label="Ordre d'affichage" errors={errors} hint="Les plus petits d'abord."><input type="number" min={0} max={999} value={str("position")} onChange={set("position")} /></Field>
                    </>
                )}
                {errors.form && <p className="bo-error" role="alert">{errors.form}</p>}
                <div className="bo-actions">
                    <button type="submit" className="bo-btn" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
                    <button type="button" className="bo-btn bo-ghost" onClick={onClose}>Annuler</button>
                </div>
            </form>
        </aside>
    );
}

/** Contenu du site: articles, partners and clients, each with its list and editor. */
export function Content(): React.ReactElement {
    const [kind, setKind] = useState<Kind>("posts");
    const [list, setList] = useState<Item[] | null>(null);
    const [error, setError] = useState("");
    const [editing, setEditing] = useState<Item | "new" | null>(null);
    const [busyId, setBusyId] = useState<number | null>(null);

    const load = useCallback(() => {
        setError("");
        platformApi<{ items: Item[] }>(`/content/${kind}`).then(r => setList(r.items)).catch(e => setError((e as Error).message));
    }, [kind]);
    useEffect(() => { setList(null); setEditing(null); load(); }, [load]);

    const remove = async (it: Item): Promise<void> => {
        const name = String(it.title ?? it.name);
        if (!window.confirm(`Supprimer « ${name} » ? Cette action est définitive.`)) { return; }
        setBusyId(it.id);
        try { await platformApi(`/content/${kind}/${it.id}`, { method: "DELETE" }); if (editing !== "new" && editing?.id === it.id) { setEditing(null); } load(); }
        catch (e) { setError((e as Error).message); } finally { setBusyId(null); }
    };
    const toggle = async (it: Item, key: "visible" | "is_sample"): Promise<void> => {
        setBusyId(it.id);
        const body: Record<string, unknown> = {};
        Object.keys(EMPTY[kind]).forEach(k => { body[k] = it[k] ?? null; });
        body[key] = !it[key];
        try { await platformApi(`/content/${kind}/${it.id}`, { method: "PUT", body }); load(); }
        catch (e) { setError(fieldErrors(e).form ?? Object.values(fieldErrors(e))[0]); } finally { setBusyId(null); }
    };
    const samples = kind !== "posts" && !!list?.some(i => i.is_sample);

    return (
        <div className={`bo-split${editing ? " bo-has-detail" : ""}`}>
            <section className="bo-list" aria-label="Contenu du site">
                <div className="bo-head">
                    <h1>Contenu du site</h1>
                    <div className="bo-seg" role="tablist" aria-label="Type de contenu">
                        {KINDS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>{l}</button>)}
                    </div>
                    <button type="button" className="bo-btn" onClick={() => setEditing("new")}>{kind === "posts" ? "Nouvel article" : kind === "partners" ? "Nouveau partenaire" : "Nouveau client"}</button>
                </div>
                {samples && <p className="bo-hint">Les fiches « Exemple » sont fictives et affichées avec un badge. Remplacez-les par vos vrais {kind === "clients" ? "clients" : "partenaires"}, puis supprimez-les ou masquez-les.</p>}
                {error && <p className="bo-error" role="alert">{error}</p>}
                {list === null ? <p className="bo-muted">Chargement…</p> : !list.length ? <p className="bo-empty">Rien pour l'instant.</p> : (
                    <div className="bo-scroll"><table className="bo-table">
                        <thead>{kind === "posts"
                            ? <tr><th>Article</th><th>Catégorie</th><th>Statut</th><th>Publication</th><th><span className="bo-sr">Actions</span></th></tr>
                            : <tr><th>{kind === "partners" ? "Partenaire" : "Client"}</th><th>{kind === "partners" ? "Type" : "Secteur"}</th><th>Visible</th><th>Exemple</th><th className="bo-num">Ordre</th><th><span className="bo-sr">Actions</span></th></tr>}</thead>
                        <tbody>{list.map(it => (
                            <tr key={it.id} className={editing !== "new" && editing?.id === it.id ? "bo-sel" : ""}>
                                <td><div className="bo-item">{(it.cover || it.logo) ? <img src={String(it.cover ?? it.logo)} alt="" /> : <span className="bo-item-empty" />}<b>{String(it.title ?? it.name)}</b></div></td>
                                {kind === "posts" ? (
                                    <><td>{String(it.category)}</td><td><span className={`bo-status ${it.status === "publié" ? "bo-s-active" : "bo-s-en_attente"}`}><i />{it.status === "publié" ? "Publié" : "Brouillon"}</span></td><td>{when(it.published_at)}</td></>
                                ) : (
                                    <><td>{String(kind === "partners" ? it.kind : it.sector)}</td>
                                        <td><button type="button" className={`bo-switch${it.visible ? " on" : ""}`} role="switch" aria-checked={!!it.visible} aria-label={`Visible : ${String(it.name)}`} disabled={busyId === it.id} onClick={() => toggle(it, "visible")}><i /></button></td>
                                        <td><button type="button" className={`bo-switch${it.is_sample ? " on" : ""}`} role="switch" aria-checked={!!it.is_sample} aria-label={`Exemple : ${String(it.name)}`} disabled={busyId === it.id} onClick={() => toggle(it, "is_sample")}><i /></button></td>
                                        <td className="bo-num">{String(it.position ?? 0)}</td></>
                                )}
                                <td className="bo-end"><span className="bo-row-actions">
                                    {kind === "posts" && it.status === "publié" && <a className="bo-btn bo-ghost bo-small" href={`/blog/${String(it.slug)}`} target="_blank" rel="noreferrer">Voir</a>}
                                    <button type="button" className="bo-btn bo-ghost bo-small" onClick={() => setEditing(it)}>Modifier</button>
                                    <button type="button" className="bo-btn bo-ghost bo-danger bo-small" disabled={busyId === it.id} onClick={() => remove(it)}>Supprimer</button>
                                </span></td>
                            </tr>
                        ))}</tbody>
                    </table></div>
                )}
                <p className="bo-note">Ces contenus apparaissent sur le site public : <a href={kind === "posts" ? "/blog" : `/${kind === "partners" ? "partenaires" : "clients"}`} target="_blank" rel="noreferrer">{kind === "posts" ? "/blog" : kind === "partners" ? "/partenaires" : "/clients"}</a>.</p>
            </section>
            {editing && <Editor key={editing === "new" ? `new-${kind}` : `${kind}-${editing.id}`} kind={kind} item={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
        </div>
    );
}

/** Messages: the contact form's inbox. */
export function Messages({ onUnread }: { onUnread: (n: number) => void }): React.ReactElement {
    const [list, setList] = useState<Message[] | null>(null);
    const [open, setOpen] = useState<Message | null>(null);
    const [error, setError] = useState("");
    const [filter, setFilter] = useState<"all" | "unread">("all");

    const load = useCallback(() => {
        platformApi<{ messages: Message[]; unread: number }>("/messages").then(r => { setList(r.messages); onUnread(r.unread); }).catch(e => setError((e as Error).message));
    }, [onUnread]);
    useEffect(load, [load]);

    const mark = async (m: Message, read: boolean): Promise<void> => {
        try { await platformApi(`/messages/${m.id}`, { method: "PATCH", body: { read } }); load(); } catch (e) { setError((e as Error).message); }
    };
    const show = (m: Message): void => { setOpen(m); if (!m.read) { void mark(m, true); } };
    const remove = async (m: Message): Promise<void> => {
        if (!window.confirm(`Supprimer le message de ${m.name} ?`)) { return; }
        try { await platformApi(`/messages/${m.id}`, { method: "DELETE" }); setOpen(null); load(); } catch (e) { setError((e as Error).message); }
    };
    const shown = (list ?? []).filter(m => filter === "all" || !m.read);
    const unread = (list ?? []).filter(m => !m.read).length;

    return (
        <div className={`bo-split${open ? " bo-has-detail" : ""}`}>
            <section className="bo-list" aria-label="Messages">
                <div className="bo-head">
                    <h1>Messages</h1>
                    <p className="bo-muted">Envoyés depuis la page Contact du site.</p>
                    <div className="bo-seg" role="tablist" aria-label="Filtre">
                        <button type="button" role="tab" aria-selected={filter === "all"} className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>Tous <span>{list?.length ?? 0}</span></button>
                        <button type="button" role="tab" aria-selected={filter === "unread"} className={filter === "unread" ? "on" : ""} onClick={() => setFilter("unread")}>Non lus <span>{unread}</span></button>
                    </div>
                </div>
                {error && <p className="bo-error" role="alert">{error}</p>}
                {list === null ? <p className="bo-muted">Chargement…</p> : !shown.length ? <p className="bo-empty">{filter === "unread" ? "Tout est lu." : "Aucun message pour l'instant. Ils arrivent ici depuis la page Contact du site."}</p> : (
                    <div className="bo-scroll"><table className="bo-table">
                        <thead><tr><th>Reçu</th><th>De</th><th>Sujet</th><th>Message</th><th><span className="bo-sr">État</span></th></tr></thead>
                        <tbody>{shown.map(m => (
                            <tr key={m.id} className={`bo-click${m.read ? "" : " bo-unread"}${open?.id === m.id ? " bo-sel" : ""}`} onClick={() => show(m)}>
                                <td>{when(m.created_at)}</td>
                                <td><button type="button" className="bo-linkbtn" onClick={e => { e.stopPropagation(); show(m); }}>{m.name}</button><small>{m.company ?? m.email}</small></td>
                                <td>{m.topic}</td>
                                <td className="bo-clip">{m.message}</td>
                                <td>{!m.read && <span className="bo-dot" aria-label="Non lu" />}</td>
                            </tr>
                        ))}</tbody>
                    </table></div>
                )}
            </section>
            {open && (
                <aside className="bo-detail" aria-label={`Message de ${open.name}`}>
                    <div className="bo-detail-head"><h2>{open.name}</h2><button type="button" className="bo-x" aria-label="Fermer" onClick={() => setOpen(null)}>×</button></div>
                    <dl className="bo-kv">
                        <dt>Reçu</dt><dd>{when(open.created_at)}</dd>
                        <dt>Sujet</dt><dd>{open.topic}</dd>
                        <dt>E-mail</dt><dd><a href={`mailto:${open.email}?subject=${encodeURIComponent(`Mission Control : ${open.topic}`)}`}>{open.email}</a></dd>
                        {open.phone && <><dt>Téléphone</dt><dd><a href={`tel:${open.phone.replace(/\s/g, "")}`}>{open.phone}</a></dd></>}
                        {open.company && <><dt>Entreprise</dt><dd>{open.company}{open.size ? ` · ${open.size} pers.` : ""}</dd></>}
                    </dl>
                    <p className="bo-message">{open.message}</p>
                    <div className="bo-actions">
                        <a className="bo-btn" href={`mailto:${open.email}?subject=${encodeURIComponent(`Mission Control : ${open.topic}`)}`}>Répondre par e-mail</a>
                        <button type="button" className="bo-btn bo-ghost" onClick={() => { void mark(open, false); setOpen(null); }}>Marquer non lu</button>
                        <button type="button" className="bo-btn bo-ghost bo-danger" onClick={() => remove(open)}>Supprimer</button>
                    </div>
                </aside>
            )}
        </div>
    );
}
