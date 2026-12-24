import React, { FormEvent, useState } from "react";
import { api, fieldErrors } from "../api";
import { MODULE_COUNT, SPACES } from "./content";
import { ClosingBand, PageHero } from "./blocks";
import { A, DemoButton, Icon, Reveal, usePageMeta } from "./ui";

const TOPICS = ["Démonstration", "Tarifs", "Question sur une fonction", "Partenariat", "Autre"];
const SIZES = ["1-10", "11-50", "51-200", "201-500", "500+"];
const EMPTY = { first_name: "", last_name: "", email: "", phone: "", company: "", size: "", topic: "Démonstration", message: "", website: "" };

function Field({ name, label, errors, wide, optional, children }: { name: string; label: string; errors: Record<string, string>; wide?: boolean; optional?: boolean; children: React.ReactNode }): React.ReactElement {
    return (
        <label className={`fld${wide ? " fld-wide" : ""}${errors[name] ? " fld-bad" : ""}`}>
            <span>{label}{optional && <small> (facultatif)</small>}</span>
            {children}
            {errors[name] && <em role="alert">{errors[name]}</em>}
        </label>
    );
}

/** /contact: the contact form (kept in the back office inbox) and what happens next. */
export function Contact(): React.ReactElement {
    usePageMeta("Contact", "Écrivez à l'équipe Mission Control : démonstration, tarifs, question sur une fonction ou partenariat.");
    const asked = new URLSearchParams(window.location.search).get("sujet");
    const [form, setForm] = useState({ ...EMPTY, topic: asked && TOPICS.includes(asked) ? asked : EMPTY.topic });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState<string | null>(null);
    const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>): void => setForm(f => ({ ...f, [k]: e.target.value }));

    const submit = async (e: FormEvent): Promise<void> => {
        e.preventDefault(); setBusy(true); setErrors({});
        try {
            const r = await api<{ message: string }>("/site/contact", { method: "POST", body: form });
            setSent(r.message); setForm(EMPTY);
        } catch (err) { setErrors(fieldErrors(err)); }
        finally { setBusy(false); }
    };

    return (
        <>
            <PageHero tone="coral" icon="Mail" crumbs={[["/contact", "Contact"]]} title="Parlons de votre entreprise" lead="Une démonstration, une question sur les tarifs ou sur une fonction, un partenariat : écrivez-nous, l'équipe vous répond par e-mail." />
            <section className="sec sec-pull">
                <div className="wrap contact">
                    <Reveal className="contact-form">
                        {sent ? (
                            <div className="sent" role="status">
                                <span className="chip chip-lg"><Icon name="CircleCheck" size={26} /></span>
                                <h2>Message envoyé</h2>
                                <p>{sent}</p>
                                <div className="cta-row"><button type="button" className="btn btn-quiet" onClick={() => setSent(null)}>Écrire un autre message</button><DemoButton className="btn btn-primary"><Icon name="Play" size={16} />Voir la démo</DemoButton></div>
                            </div>
                        ) : (
                            <form onSubmit={submit} noValidate>
                                <div className="fields">
                                    <Field name="first_name" label="Prénom" errors={errors}><input value={form.first_name} onChange={set("first_name")} autoComplete="given-name" required /></Field>
                                    <Field name="last_name" label="Nom" errors={errors}><input value={form.last_name} onChange={set("last_name")} autoComplete="family-name" required /></Field>
                                    <Field name="email" label="E-mail professionnel" errors={errors}><input type="email" value={form.email} onChange={set("email")} autoComplete="email" required /></Field>
                                    <Field name="phone" label="Téléphone" errors={errors} optional><input type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" placeholder="+216 …" /></Field>
                                    <Field name="company" label="Entreprise" errors={errors} optional><input value={form.company} onChange={set("company")} autoComplete="organization" /></Field>
                                    <Field name="size" label="Taille" errors={errors} optional>
                                        <select value={form.size} onChange={set("size")}><option value="">Choisir…</option>{SIZES.map(s => <option key={s} value={s}>{s} personnes</option>)}</select>
                                    </Field>
                                    <fieldset className={`fld fld-wide topics${errors.topic ? " fld-bad" : ""}`}>
                                        <legend>Sujet</legend>
                                        <div>{TOPICS.map(t => <label key={t} className={form.topic === t ? "on" : ""}><input type="radio" name="topic" value={t} checked={form.topic === t} onChange={set("topic")} />{t}</label>)}</div>
                                        {errors.topic && <em role="alert">{errors.topic}</em>}
                                    </fieldset>
                                    <Field name="message" label="Message" errors={errors} wide><textarea rows={6} value={form.message} onChange={set("message")} required placeholder="Votre activité, ce que vous voulez suivre, vos questions…" /></Field>
                                    <label className="hp" aria-hidden="true">Site web<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} /></label>
                                </div>
                                {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
                                <div className="form-end">
                                    <small>Vos coordonnées servent uniquement à vous répondre.</small>
                                    <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? "Envoi…" : <>Envoyer le message<Icon name="ArrowRight" size={18} /></>}</button>
                                </div>
                            </form>
                        )}
                    </Reveal>
                    <Reveal as="aside" className="contact-side" delay={90}>
                        <h2>Ce qui se passe ensuite</h2>
                        <ol className="mini-steps">
                            <li><b>Nous lisons votre message</b><span>Il arrive directement dans la boîte de l'équipe.</span></li>
                            <li><b>Nous vous répondons par e-mail</b><span>Avec une réponse, ou une proposition de rendez-vous.</span></li>
                            <li><b>Démonstration sur vos questions</b><span>Nous parcourons ensemble les pages qui vous concernent.</span></li>
                        </ol>
                        <div className="side-box">
                            <p><b>Envie de voir tout de suite ?</b> Regardez la vidéo de démonstration : {MODULE_COUNT} pages en quelques minutes.</p>
                            <DemoButton className="btn btn-ink btn-sm"><Icon name="Play" size={15} />Voir la démo</DemoButton>
                        </div>
                        <div className="side-links">
                            <A to="/guide"><Icon name="BookOpen" size={16} />Lire le guide de prise en main</A>
                            <A to="/tarifs"><Icon name="Store" size={16} />Comparer les formules</A>
                        </div>
                    </Reveal>
                </div>
            </section>
        </>
    );
}

/** /a-propos: what Mission Control is and how it is built. */
export function About(): React.ReactElement {
    usePageMeta("À propos", "Mission Control, le poste de pilotage des PME : ce que nous construisons et nos principes.");
    const principles: Array<[string, string, string]> = [
        ["Sparkles", "Montrer le vrai produit", "Chaque écran de ce site est une capture de l'application. Pas de maquette, pas de promesse en l'air."],
        ["Lock", "Une entreprise, un espace", "L'isolation des données et les droits par rôle sont vérifiés par le serveur et par la base de données."],
        ["Users", "Clair pour des dirigeants pressés", "En français, en dinars, avec des pages qui disent ce qui compte en quelques secondes."],
        ["Rocket", "Commencer seul", "Choisir une formule, créer l'espace, payer, saisir : sans projet informatique ni consultant obligatoire."]
    ];
    return (
        <>
            <PageHero tone="gold" icon="Sparkles" crumbs={[["/a-propos", "À propos"]]} title="Un poste de pilotage pour les PME" lead={`Mission Control est né d'une idée simple : un dirigeant de PME devrait voir l'état de son entreprise, et agir dessus, au même endroit. ${MODULE_COUNT} pages, sept espaces, une seule base de données.`} />
            <section className="sec">
                <div className="wrap">
                    <Reveal className="sec-head center"><h2>Nos principes</h2></Reveal>
                    <dl className="principles">
                        {principles.map(([icon, title, text], i) => <Reveal key={title} delay={i * 60}><dt><span className="chip"><Icon name={icon} size={20} /></span>{title}</dt><dd>{text}</dd></Reveal>)}
                    </dl>
                </div>
            </section>
            <section className="sec sec-tint">
                <div className="wrap">
                    <Reveal className="sec-head center"><h2>Ce que contient Mission Control</h2></Reveal>
                    <div className="incl">
                        {SPACES.map(s => <A key={s.slug} to={`/fonctionnalites/${s.slug}`} className={`incl-item t-${s.tone}`}><span className="chip"><Icon name={s.icon} size={18} /></span><span><b>{s.name}</b><small>{s.line}</small></span></A>)}
                    </div>
                </div>
            </section>
            <ClosingBand />
        </>
    );
}
