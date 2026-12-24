import React, { useState } from "react";
import { GUIDE, HOME_FAQ, MODULE_COUNT, SPACES } from "./content";
import { ClosingBand, Faq, PlanCards } from "./blocks";
import { A, DemoButton, FEATURED_PLAN, Icon, Reveal, Shot, useApi, usePageMeta, usePlans } from "./ui";

interface ClientCard { id: number; name: string; sector: string; city: string | null; logo: string | null; sample: boolean }

const STORIES: Array<{ tone: string; icon: string; space: string; title: string; text: string; points: string[]; shot: string; alt: string }> = [
    {
        tone: "gold", icon: "LayoutDashboard", space: "pilotage", title: "Un seul chiffre pour toute la direction",
        text: "Le centre de commande calcule le chiffre d'affaires, la marge, les commandes et la santé de l'entreprise à partir des mêmes données pour tout le monde. Fini les trois versions du même tableau.",
        points: ["Période et département au choix, sur toutes les pages", "Toujours comparé à la période précédente", "Note de santé de l'entreprise sur 100"], shot: "command", alt: "Centre de commande : CA, marge, commandes, santé de l'entreprise et campus 3D"
    },
    {
        tone: "blue", icon: "SquareKanban", space: "operations", title: "Le travail de l'équipe, au même endroit que les chiffres",
        text: "Tâches en kanban, projets en Gantt, calendrier, approbations et décisions. Chaque changement est enregistré, avec son auteur, dans le journal d'audit.",
        points: ["Glisser une tâche suffit à l'enregistrer", "Un clic sur un jour crée l'événement", "Approuver ou refuser en un clic"], shot: "tasks", alt: "Gestionnaire de tâches en kanban"
    },
    {
        tone: "violet", icon: "GitBranch", space: "intelligence", title: "Comprendre une baisse avant la réunion",
        text: "La cause racine décompose un indicateur par région, produit, client ou équipe. L'assistant répond en français, chiffres et source à l'appui.",
        points: ["Arbre des causes pas à pas", "Questions en langage courant", "Anomalies repérées par le détective"], shot: "rootcause", alt: "Arbre de cause racine"
    },
    {
        tone: "coral", icon: "SlidersHorizontal", space: "simulation", title: "Tester une décision sans rien casser",
        text: "Changez un prix, un volume ou un délai et lisez l'effet sur le résultat. Jouez une crise avant qu'elle arrive. Vos vraies données ne bougent pas.",
        points: ["Curseurs sur les leviers principaux", "Crises prêtes à jouer", "Scénarios comparés côte à côte"], shot: "whatif", alt: "Laboratoire de scénarios avec curseurs"
    }
];

const BEFORE: Array<[string, string]> = [
    ["FileText", "Des fichiers Excel qui circulent par e-mail, chacun avec sa version"],
    ["MessagesSquare", "Des décisions prises dans WhatsApp, introuvables un mois plus tard"],
    ["Clock", "Des chiffres du mois connus quand le mois suivant est déjà entamé"],
    ["Siren", "Des risques découverts quand ils sont devenus des incidents"]
];
const AFTER: Array<[string, string]> = [
    ["LayoutDashboard", "Un seul tableau de bord, les mêmes chiffres pour toute la direction"],
    ["Scale", "Un registre des décisions, avec leur contexte et leur auteur"],
    ["Sparkles", "Des indicateurs recalculés à chaque saisie"],
    ["Radar", "Un radar des risques et des alertes, avant qu'il soit trop tard"]
];

const TRUST: Array<[string, string, string]> = [
    ["Lock", "Un espace par entreprise", "Aucune ligne ne peut pointer vers une autre entreprise : la base de données le refuse."],
    ["Shield", "Trois rôles, des droits vérifiés", "Analyste, responsable, administrateur. Le serveur vérifie chaque action, pas seulement l'écran."],
    ["ScrollText", "Tout est journalisé", "Chaque création, modification ou suppression est inscrite au journal, avec son auteur et sa date."],
    ["ShieldCheck", "Accès protégés", "Mots de passe hachés, connexions limitées contre les essais répétés, sessions coupées quand un compte est suspendu."]
];

function Hero(): React.ReactElement {
    const plans = usePlans();
    return (
        <section className="hero">
            <div className="mesh" aria-hidden="true"><i /><i /><i /><i /></div>
            <div className="wrap hero-in">
                <div className="hero-copy">
                    <p className="hero-pill"><span className="dot" />Pour les PME de Tunisie et du Maghreb</p>
                    <h1>Toute votre entreprise sur un seul poste de pilotage</h1>
                    <p className="lead">Ventes, marge, projets, tâches, risques et équipes : Mission Control réunit vos chiffres et votre travail dans un même espace, en français, en dinars.</p>
                    <div className="cta-row">
                        <A to="/tarifs" className="btn btn-primary btn-lg">Choisir ma formule<Icon name="ArrowRight" size={18} /></A>
                        <DemoButton className="btn btn-quiet btn-lg"><Icon name="Play" size={16} />Voir la démo</DemoButton>
                    </div>
                    <ul className="hero-plans" aria-label="Formules">
                        {plans.map(p => (
                            <li key={p.id} className={p.id === FEATURED_PLAN ? "on" : ""}>
                                <a href={`/inscription?plan=${encodeURIComponent(p.id)}`}><b>{p.name}</b><span>{p.price.toLocaleString("fr-FR")}&nbsp;TND/mois</span></a>
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="hero-art">
                    <Shot id="command" alt="Le centre de commande de Mission Control : chiffre d'affaires, marge, santé de l'entreprise, campus 3D et assistant" className="hero-shot" eager />
                    <Shot id="calendar" alt="" className="hero-shot2" />
                </div>
            </div>
        </section>
    );
}

function References(): React.ReactElement | null {
    const data = useApi<{ clients: ClientCard[] }>("/site/clients");
    const clients = data?.clients ?? [];
    if (!clients.length) { return null; }
    const samples = clients.every(c => c.sample);
    return (
        <section className="refs">
            <div className="wrap">
                <p className="refs-h">{samples ? "Exemples de références : ces entreprises sont fictives, en attendant nos premiers clients" : "Ils pilotent leur entreprise avec Mission Control"}</p>
                <div className="marquee" aria-label="Références">
                    <div className="marquee-track">
                        {[...clients, ...clients].map((c, i) => (
                            <A key={`${c.id}-${i}`} to="/clients" className="ref" aria-hidden={i >= clients.length ? true : undefined} tabIndex={i >= clients.length ? -1 : undefined}>
                                {c.logo && <img src={c.logo} alt="" width={36} height={36} loading="lazy" />}
                                <span><b>{c.name}</b><small>{c.sector}{c.city ? ` · ${c.city}` : ""}</small></span>
                            </A>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}

function SpaceExplorer(): React.ReactElement {
    const [index, setIndex] = useState(0);
    const space = SPACES[index];
    const [moduleId, setModuleId] = useState(space.modules[0].id);
    const current = space.modules.find(m => m.id === moduleId) ?? space.modules[0];
    const pick = (i: number): void => { setIndex(i); setModuleId(SPACES[i].modules[0].id); };
    const onKey = (e: React.KeyboardEvent): void => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") { return; }
        e.preventDefault();
        const next = (index + (e.key === "ArrowRight" ? 1 : SPACES.length - 1)) % SPACES.length;
        pick(next); document.getElementById(`tab-${SPACES[next].slug}`)?.focus();
    };
    return (
        <section className="sec" id="espaces">
            <div className="wrap">
                <Reveal className="sec-head center">
                    <h2>{MODULE_COUNT} pages, sept espaces, un seul outil</h2>
                    <p>Chaque espace répond à une question de la direction. Choisissez-en un pour voir ses pages et leurs écrans.</p>
                </Reveal>
                <div className="tabs" role="tablist" aria-label="Espaces" onKeyDown={onKey}>
                    {SPACES.map((s, i) => (
                        <button key={s.slug} id={`tab-${s.slug}`} type="button" role="tab" aria-selected={i === index} aria-controls="space-panel" tabIndex={i === index ? 0 : -1}
                            className={`tab t-${s.tone}${i === index ? " on" : ""}`} onClick={() => pick(i)}>
                            <Icon name={s.icon} size={17} />{s.name}
                        </button>
                    ))}
                </div>
                <div className={`explorer t-${space.tone}`} id="space-panel" role="tabpanel" aria-labelledby={`tab-${space.slug}`}>
                    <div className="explorer-side">
                        <h3>{space.title}</h3>
                        <p>{space.intro}</p>
                        <ul className="explorer-list">
                            {space.modules.map(m => (
                                <li key={m.id}>
                                    <button type="button" className={m.id === current.id ? "on" : ""} onClick={() => setModuleId(m.id)} onMouseEnter={() => setModuleId(m.id)} aria-pressed={m.id === current.id}>
                                        <Icon name={m.icon} size={17} /><span>{m.label}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <A to={`/fonctionnalites/${space.slug}`} className="link-arrow">Tout l'espace {space.name}<Icon name="ArrowRight" size={16} /></A>
                    </div>
                    <div className="explorer-shot">
                        <Shot key={current.id} id={current.id} alt={`${current.label} : ${current.text}`} className="fade-in" />
                        <p className="explorer-caption"><b>{current.label}.</b> {current.text}</p>
                    </div>
                </div>
            </div>
        </section>
    );
}

function Stories(): React.ReactElement {
    return (
        <section className="sec sec-tint">
            <div className="wrap">
                <Reveal className="sec-head center">
                    <h2>Voir, agir, comprendre, anticiper</h2>
                    <p>Quatre gestes de la semaine d'un dirigeant, et les écrans qui les rendent simples.</p>
                </Reveal>
                {STORIES.map((s, i) => (
                    <div key={s.shot} className={`story t-${s.tone}${i % 2 ? " flip" : ""}`}>
                        <Reveal className="story-copy">
                            <span className="chip"><Icon name={s.icon} size={20} /></span>
                            <h3>{s.title}</h3>
                            <p>{s.text}</p>
                            <ul className="checks">{s.points.map(p => <li key={p}><Icon name="Check" size={16} />{p}</li>)}</ul>
                            <A to={`/fonctionnalites/${s.space}`} className="link-arrow">Découvrir l'espace<Icon name="ArrowRight" size={16} /></A>
                        </Reveal>
                        <Reveal className="story-shot" delay={80}><Shot id={s.shot} alt={s.alt} /></Reveal>
                    </div>
                ))}
            </div>
        </section>
    );
}

function BeforeAfter(): React.ReactElement {
    return (
        <section className="sec">
            <div className="wrap">
                <Reveal className="sec-head center">
                    <h2>Ce qui change dans la semaine</h2>
                    <p>La plupart des PME pilotent avec des fichiers, des e-mails et des messages. Mission Control remplace ce bricolage par un seul espace partagé.</p>
                </Reveal>
                <div className="ba">
                    <Reveal className="ba-col ba-before">
                        <h3>Aujourd'hui</h3>
                        <ul>{BEFORE.map(([icon, text]) => <li key={text}><span className="ba-icon"><Icon name={icon} size={18} /></span>{text}</li>)}</ul>
                    </Reveal>
                    <div className="ba-arrow" aria-hidden="true"><Icon name="ArrowRight" size={22} /></div>
                    <Reveal className="ba-col ba-after" delay={90}>
                        <h3>Avec Mission Control</h3>
                        <ul>{AFTER.map(([icon, text]) => <li key={text}><span className="ba-icon"><Icon name={icon} size={18} /></span>{text}</li>)}</ul>
                    </Reveal>
                </div>
            </div>
        </section>
    );
}

/** Authored illustration: three company spaces, each closed on itself, under one platform. */
function IsolationArt(): React.ReactElement {
    const boxes: Array<[number, string, string]> = [[24, "#8C6100", "#FBF1DC"], [172, "#1F5FD1", "#E6EEFD"], [320, "#0F7C7A", "#DDF3F1"]];
    return (
        <svg className="trust-art" viewBox="0 0 460 300" role="img" aria-label="Trois entreprises, chacune dans son propre espace fermé, sur la même plateforme">
            <defs><linearGradient id="plat" x1="0" x2="1"><stop offset="0" stopColor="#F2C46B" /><stop offset=".5" stopColor="#F08A6C" /><stop offset="1" stopColor="#7C6CF0" /></linearGradient></defs>
            <rect x="12" y="236" width="436" height="40" rx="12" fill="url(#plat)" opacity=".9" />
            <text x="230" y="261" textAnchor="middle" fontSize="14" fontWeight="640" fill="#fff">Mission Control</text>
            {boxes.map(([x, c, bg], i) => (
                <g key={x} className="iso-box" style={{ animationDelay: `${i * 0.6}s` }}>
                    <rect x={x} y="40" width="116" height="176" rx="14" fill={bg} stroke={c} strokeWidth="1.5" />
                    <rect x={x + 16} y="60" width="84" height="10" rx="5" fill={c} opacity=".85" />
                    <rect x={x + 16} y="82" width="60" height="8" rx="4" fill={c} opacity=".35" />
                    {[0, 1, 2, 3].map(r => <rect key={r} x={x + 16} y={106 + r * 22} width={84 - r * 12} height="12" rx="4" fill={c} opacity={0.18 + r * 0.06} />)}
                    <circle cx={x + 58} cy="198" r="9" fill="#fff" stroke={c} strokeWidth="1.5" />
                    <path d={`M${x + 54.5} 198.5 l2.5 2.5 l5 -5`} stroke={c} strokeWidth="1.75" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </g>
            ))}
            <text x="82" y="30" textAnchor="middle" fontSize="12" fill="#3A4A48">Entreprise A</text>
            <text x="230" y="30" textAnchor="middle" fontSize="12" fill="#3A4A48">Entreprise B</text>
            <text x="378" y="30" textAnchor="middle" fontSize="12" fill="#3A4A48">Entreprise C</text>
        </svg>
    );
}

function Trust(): React.ReactElement {
    return (
        <section className="sec sec-tint">
            <div className="wrap trust">
                <Reveal className="trust-copy">
                    <h2>Vos données restent les vôtres</h2>
                    <p className="sub">Chaque entreprise travaille dans son propre espace. Même l'équipe Mission Control ne voit que des nombres de comptes, jamais votre contenu.</p>
                    <dl className="trust-list">
                        {TRUST.map(([icon, title, text]) => (
                            <div key={title}><dt><Icon name={icon} size={18} />{title}</dt><dd>{text}</dd></div>
                        ))}
                    </dl>
                </Reveal>
                <Reveal className="trust-visual" delay={100}><IsolationArt /></Reveal>
            </div>
        </section>
    );
}

function Start(): React.ReactElement {
    const steps: Array<[string, string, string]> = [
        ["Choisissez une formule", "Essentiel, Standard ou Pro : toutes donnent accès aux 38 pages. Seul le nombre de comptes change.", "/tarifs"],
        ["Créez votre espace", "Entreprise, devise, votre e-mail et un mot de passe, puis le paiement par carte. L'espace s'ouvre aussitôt.", "/guide/creer-votre-espace"],
        ["Saisissez et invitez", "Le guide « Démarrer » vous dit quoi saisir en premier ; ajoutez ensuite vos collègues et leur rôle.", "/guide/saisir-vos-donnees"]
    ];
    return (
        <section className="sec">
            <div className="wrap">
                <Reveal className="sec-head center">
                    <h2>Prêt en une matinée</h2>
                    <p>Pas d'installation ni de serveur : tout se passe dans le navigateur.</p>
                </Reveal>
                <ol className="steps">
                    {steps.map(([title, text, to], i) => (
                        <Reveal as="li" key={title} delay={i * 80}>
                            <span className="step-n">{i + 1}</span>
                            <h3>{title}</h3>
                            <p>{text}</p>
                            <A to={to} className="link-arrow">{i === 0 ? "Comparer les formules" : "Lire le guide"}<Icon name="ArrowRight" size={16} /></A>
                        </Reveal>
                    ))}
                </ol>
                <p className="center muted small">Le guide complet : {GUIDE.length} articles, de la création de l'espace à la simulation. <A to="/guide" className="inline">Ouvrir le guide</A></p>
            </div>
        </section>
    );
}

export function Home(): React.ReactElement {
    usePageMeta("", "Mission Control réunit les chiffres, les équipes, les projets et les risques des PME dans un seul poste de pilotage, en français. Trois formules dès 79 TND par mois.");
    const plans = usePlans();
    return (
        <>
            <Hero />
            <References />
            <SpaceExplorer />
            <Stories />
            <BeforeAfter />
            <Trust />
            <Start />
            <section className="sec sec-tint" id="formules">
                <div className="wrap">
                    <Reveal className="sec-head center">
                        <h2>Trois formules, toutes les fonctions</h2>
                        <p>Prix mensuels en dinars tunisiens. Les 38 pages sont dans chaque formule ; seul le nombre de comptes change.</p>
                    </Reveal>
                    <PlanCards plans={plans} />
                    <p className="center"><A to="/tarifs" className="link-arrow">Comparer les formules en détail<Icon name="ArrowRight" size={16} /></A></p>
                </div>
            </section>
            <section className="sec" id="questions">
                <div className="wrap narrow">
                    <Reveal className="sec-head center"><h2>Questions fréquentes</h2></Reveal>
                    <Faq items={HOME_FAQ} />
                </div>
            </section>
            <ClosingBand />
        </>
    );
}
