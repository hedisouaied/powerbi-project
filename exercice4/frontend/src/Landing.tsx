import React, { useEffect, useState } from "react";
import "./landing.css";
import { api } from "./api";
import { Mark } from "./AuthPage";

export interface Plan { id: string; name: string; price: number; currency: string; days: number; max_users: number | null; text: string; points: string[] }

/** Same plans as the API (App\Support\Plans), shown before /api/plans answers. */
export const PLANS_FALLBACK: Plan[] = [
    { id: "Essai", name: "Essai", price: 0, currency: "TND", days: 14, max_users: 3, text: "Pour découvrir Mission Control avec votre équipe, sans carte.", points: ["14 jours gratuits", "3 comptes", "Tous les modules", "Guide de démarrage"] },
    { id: "Standard", name: "Standard", price: 149, currency: "TND", days: 30, max_users: 15, text: "Pour une entreprise qui pilote au quotidien.", points: ["15 comptes", "Tous les modules", "Rôles et droits", "Journal d'audit"] },
    { id: "Pro", name: "Pro", price: 390, currency: "TND", days: 30, max_users: null, text: "Pour plusieurs sites et une direction exigeante.", points: ["Comptes illimités", "Tous les modules", "Accompagnement au démarrage", "Assistance prioritaire"] }
];

export const price = (n: number, cur = "TND"): string => n === 0 ? "Gratuit" : `${n.toLocaleString("fr-FR")}\u00a0${cur}`;

const FACTS: Array<[string, string]> = [["35", "pages dans sept espaces"], ["3", "rôles : analyste, responsable, administrateur"], ["1", "espace séparé par entreprise"], ["2", "thèmes, clair et sombre"]];

const FEATURES: Array<[string, string]> = [
    ["Pilotage", "Chiffre d'affaires, marge, commandes et santé de l'entreprise, sur la période et le département choisis, avec la comparaison à la période précédente."],
    ["Opérations", "Missions, tâches en kanban, projets, calendrier, approbations et décisions, partagés par toute l'équipe et enregistrés au fil de l'eau."],
    ["Risques et incidents", "Registre des risques, alertes, incidents critiques et salle de crise de direction, avec leur historique."],
    ["Assistant et analyses", "Questions en langage courant, prévisions, cause racine, détective métier et graphe des relations entre clients, produits et projets."],
    ["Simulation", "Scénarios « et si », simulateur de crise, bac à sable et machine à remonter le temps, sans toucher aux vraies données."],
    ["Vos données", "Saisie dans la gestion des données, explorateur, contrôle de qualité et export, table par table."]
];

const SPACES: Array<[string, string[]]> = [
    ["Pilotage", ["Centre de commande", "Salle de crise de direction", "Terminal financier", "Récit des données", "Synthèse de direction"]],
    ["Opérations", ["File des missions", "Missions", "Gestionnaire de tâches", "Projets", "Approbations", "Calendrier", "Registre des décisions", "Notifications", "Collaboration", "Journal d'audit"]],
    ["Intelligence", ["Assistant IA", "Détective métier", "Graphe de réseau", "Radar des risques", "Cause racine", "Prévisions", "Profils cibles"]],
    ["Simulation", ["Scénarios", "Simulateur de crise", "Bac à sable", "Machine à remonter le temps", "Studio de comparaison"]],
    ["Monde", ["Jumeau numérique 2D/3D", "Intelligence géographique"]],
    ["Données", ["Explorateur", "Docteur des données", "Sources", "Gestion des données"]],
    ["Système", ["Paramètres et aide", "Utilisateurs et rôles"]]
];

const STEPS: Array<[string, string]> = [
    ["Choisissez une formule", "L'essai est gratuit pendant 14 jours. Les formules payantes se règlent par carte."],
    ["Créez votre espace", "Nom de l'entreprise, devise, votre e-mail et votre mot de passe : votre espace est prêt tout de suite."],
    ["Ajoutez votre équipe", "Un guide vous aide à saisir vos départements, employés, clients et produits, puis à inviter vos collègues."]
];

const TRUST: Array<[string, string]> = [
    ["Données séparées", "Chaque entreprise a son espace. Aucune ligne ne peut pointer vers une autre entreprise : la base de données le refuse."],
    ["Droits par rôle", "L'analyste suit les opérations, le responsable gère clients et projets, l'administrateur gère l'équipe. Le serveur vérifie chaque action."],
    ["Tout est journalisé", "Chaque création, modification ou suppression est inscrite au journal d'audit, avec son auteur et sa date."],
    ["Mots de passe protégés", "Mots de passe stockés hachés, connexions limitées contre les essais répétés, sessions révoquées quand un compte est suspendu."]
];

const FAQ: Array<[string, string]> = [
    ["Faut-il une carte pour l'essai ?", "Non. L'essai de 14 jours est gratuit et ouvre l'espace tout de suite. Vous choisissez une formule payante quand vous le souhaitez."],
    ["Mes données sont-elles visibles par d'autres entreprises ?", "Non. Chaque entreprise a son propre espace ; même l'équipe Mission Control ne voit que le nombre de comptes et de lignes, jamais le contenu."],
    ["Puis-je commencer avec un espace vide ?", "Oui, c'est le cas de toute nouvelle entreprise. Le guide « Démarrer » indique quoi saisir en premier, et chaque page s'affiche même sans données."],
    ["Comment ajouter mes collègues ?", "L'administrateur crée leurs comptes dans « Utilisateurs et rôles » et choisit leur rôle. Le nombre de comptes dépend de la formule."],
    ["Le paiement est-il réel ?", "Pas encore : le paiement fonctionne en mode test. Utilisez la carte de test 4242 4242 4242 4242 ; aucune somme n'est prélevée."],
    ["Puis-je voir l'application avant de m'inscrire ?", "Oui : « Voir la démo » ouvre l'espace de démonstration, rempli avec les données d'une entreprise fictive."]
];

/** The public page (/): what Mission Control does, the plans with their prices, and the way to sign up. */
export function Landing(): React.ReactElement {
    const [plans, setPlans] = useState<Plan[]>(PLANS_FALLBACK);
    useEffect(() => {
        document.title = "Mission Control · Le poste de pilotage de votre entreprise";
        api<{ plans: Plan[] }>("/plans").then(r => setPlans(r.plans)).catch(() => undefined);
    }, []);

    return (
        <div className="lp">
            <header className="lp-top">
                <a className="lp-brand" href="/"><Mark className="lp-logo" /><span>Mission Control</span></a>
                <nav className="lp-nav" aria-label="Sections">
                    <a href="#fonctions">Fonctionnalités</a><a href="#modules">Modules</a><a href="#formules">Tarifs</a><a href="#questions">Questions</a>
                    <a className="lp-btn lp-ghost" href="/app/">Se connecter</a>
                    <a className="lp-btn" href="/inscription?plan=Essai">Essai gratuit</a>
                </nav>
            </header>

            <main>
                <section className="lp-hero">
                    <div className="lp-hero-text">
                        <h1>Toute l'entreprise sur un seul poste de pilotage.</h1>
                        <p>Ventes, projets, risques, équipes et calendrier dans un tableau de bord partagé. Chaque entreprise a son propre espace, ses comptes et ses données.</p>
                        <div className="lp-actions">
                            <a className="lp-btn lp-big" href="/inscription?plan=Essai">Commencer l'essai gratuit</a>
                            <a className="lp-btn lp-ghost lp-big" href="/app/">Voir la démo</a>
                        </div>
                        <p className="lp-small">14 jours gratuits, sans carte. Ensuite à partir de {price(plans[1]?.price ?? 149)} par mois.</p>
                    </div>
                    <figure className="lp-shot">
                        <img src="/spa/landing/apercu.webp" width="1600" height="941" alt="Le centre de commande de Mission Control : chiffre d'affaires, marge, commandes, santé de l'entreprise et assistant." />
                    </figure>
                </section>

                <section className="lp-facts" aria-label="En chiffres">
                    {FACTS.map(([n, t]) => <div key={t}><b>{n}</b><span>{t}</span></div>)}
                </section>

                <section className="lp-section" id="fonctions" aria-labelledby="t-fonctions">
                    <h2 id="t-fonctions">Ce que fait Mission Control</h2>
                    <p className="lp-sub">Une seule application pour suivre les chiffres, organiser le travail et anticiper les problèmes, au lieu de tableurs et de messages dispersés.</p>
                    <ul className="lp-features">
                        {FEATURES.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
                    </ul>
                </section>

                <section className="lp-section" id="modules" aria-labelledby="t-modules">
                    <h2 id="t-modules">35 pages, rangées en sept espaces</h2>
                    <p className="lp-sub">Toutes les formules ouvrent tous les modules. Chaque page a son adresse, fonctionne sur téléphone et s'adapte au thème clair ou sombre.</p>
                    <div className="lp-spaces">
                        {SPACES.map(([g, items]) => (
                            <div key={g} className="lp-space"><h3>{g}<span>{items.length}</span></h3><ul>{items.map(i => <li key={i}>{i}</li>)}</ul></div>
                        ))}
                    </div>
                </section>

                <section className="lp-section lp-how" aria-labelledby="t-how">
                    <h2 id="t-how">Prêt en trois étapes</h2>
                    <ol className="lp-steps-row">
                        {STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
                    </ol>
                </section>

                <section className="lp-section" aria-labelledby="t-trust">
                    <h2 id="t-trust">Vos données restent les vôtres</h2>
                    <ul className="lp-features lp-two">
                        {TRUST.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
                    </ul>
                </section>

                <section className="lp-section" id="formules" aria-labelledby="t-formules">
                    <h2 id="t-formules">Tarifs</h2>
                    <p className="lp-sub">Prix par mois, hors taxes. Tous les modules dans toutes les formules : seuls le nombre de comptes et l'accompagnement changent.</p>
                    <div className="lp-plans">
                        {plans.map(p => (
                            <div key={p.id} className={`lp-plan${p.id === "Standard" ? " lp-on" : ""}`}>
                                <div className="lp-plan-head"><h3>{p.name}</h3>{p.id === "Standard" && <span className="lp-tag">Le plus choisi</span>}</div>
                                <p className="lp-price"><b>{price(p.price, p.currency)}</b>{p.price > 0 ? <span> / mois</span> : <span> pendant {p.days} jours</span>}</p>
                                <p>{p.text}</p>
                                <ul>{p.points.map(x => <li key={x}>{x}</li>)}</ul>
                                <a className={`lp-btn${p.id === "Standard" ? "" : " lp-ghost"}`} href={`/inscription?plan=${encodeURIComponent(p.id)}`}>{p.price === 0 ? "Commencer gratuitement" : `Choisir ${p.name}`}</a>
                            </div>
                        ))}
                    </div>
                    <p className="lp-small lp-center">Paiement en mode test : utilisez la carte 4242 4242 4242 4242, aucune somme n'est prélevée.</p>
                </section>

                <section className="lp-section" id="questions" aria-labelledby="t-faq">
                    <h2 id="t-faq">Questions fréquentes</h2>
                    <div className="lp-faq">
                        {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
                    </div>
                </section>

                <section className="lp-section lp-cta" aria-labelledby="t-cta">
                    <h2 id="t-cta">Essayez Mission Control avec votre équipe.</h2>
                    <div className="lp-actions">
                        <a className="lp-btn lp-big" href="/inscription?plan=Essai">Commencer l'essai gratuit</a>
                        <a className="lp-btn lp-ghost lp-big" href="#formules">Voir les tarifs</a>
                    </div>
                </section>
            </main>

            <footer className="lp-foot">
                <span><Mark className="lp-logo lp-small" /> Mission Control</span>
                <span>Déjà client ? <a href="/app/">Se connecter</a></span>
            </footer>
        </div>
    );
}
