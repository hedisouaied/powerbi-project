import React from "react";
import { Tone } from "./content";
import { A, DemoButton, FEATURED_PLAN, Icon, Plan, Reveal } from "./ui";

/** The three paid plans as cards; the featured one (Standard) is raised. */
export function PlanCards({ plans }: { plans: Plan[] }): React.ReactElement {
    return (
        <div className="plans">
            {plans.map((p, i) => {
                const featured = p.id === FEATURED_PLAN;
                return (
                    <Reveal key={p.id} className={`plan${featured ? " plan-featured" : ""}`} delay={i * 70}>
                        {featured && <span className="plan-flag">Recommandé</span>}
                        <h3>{p.name}</h3>
                        <p className="plan-text">{p.text}</p>
                        <p className="plan-price"><b>{p.price.toLocaleString("fr-FR")}</b><span>{p.currency} / mois</span></p>
                        <p className="plan-seats"><Icon name="Users" size={16} />{p.max_users ? `${p.max_users} comptes` : "Comptes illimités"}</p>
                        <a className={`btn ${featured ? "btn-primary" : "btn-quiet"} btn-block`} href={`/inscription?plan=${encodeURIComponent(p.id)}`} data-plan={p.id}>Choisir {p.name}</a>
                        <ul className="checks">{p.points.map(x => <li key={x}><Icon name="Check" size={16} />{x}</li>)}</ul>
                    </Reveal>
                );
            })}
        </div>
    );
}

export function Faq({ items, id }: { items: Array<[string, string]>; id?: string }): React.ReactElement {
    return (
        <div className="faq" id={id}>
            {items.map(([q, a]) => (
                <details key={q}>
                    <summary>{q}<Icon name="ChevronDown" size={18} /></summary>
                    <p>{a}</p>
                </details>
            ))}
        </div>
    );
}

/** The closing band on the animated gradient: prices or the demo. */
export function ClosingBand({ title = "Prêt à piloter votre entreprise au même endroit ?", text = "Choisissez une formule, créez votre espace en deux minutes, ou regardez d'abord la vidéo de démonstration." }: { title?: string; text?: string }): React.ReactElement {
    return (
        <section className="band">
            <div className="mesh" aria-hidden="true"><i /><i /><i /><i /></div>
            <Reveal className="wrap band-in">
                <h2>{title}</h2>
                <p>{text}</p>
                <div className="cta-row">
                    <A to="/tarifs" className="btn btn-ink btn-lg">Voir les tarifs<Icon name="ArrowRight" size={18} /></A>
                    <DemoButton className="btn btn-glass btn-lg"><Icon name="Play" size={16} />Voir la démo</DemoButton>
                </div>
            </Reveal>
        </section>
    );
}

/** Top of an inner page: breadcrumb, title, lead and optional actions, on a soft tint of the page's colour. */
export function PageHero({ tone = "ink", crumbs, title, lead, icon, children }: { tone?: Tone | "ink"; crumbs?: Array<[string, string]>; title: string; lead?: string; icon?: string; children?: React.ReactNode }): React.ReactElement {
    return (
        <section className={`pg-hero t-${tone}`}>
            <div className="pg-glow" aria-hidden="true" />
            <div className="wrap">
                {crumbs && <nav className="crumbs" aria-label="Fil d'Ariane"><A to="/">Accueil</A>{crumbs.map(([to, label]) => <React.Fragment key={to}><span aria-hidden="true">/</span><A to={to}>{label}</A></React.Fragment>)}</nav>}
                {icon && <span className="chip chip-lg"><Icon name={icon} size={26} /></span>}
                <h1>{title}</h1>
                {lead && <p className="lead">{lead}</p>}
                {children}
            </div>
        </section>
    );
}
