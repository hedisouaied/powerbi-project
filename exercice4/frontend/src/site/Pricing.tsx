import React from "react";
import { COMPARE, PRICING_FAQ, SPACES } from "./content";
import { ClosingBand, Faq, PageHero, PlanCards } from "./blocks";
import { A, FEATURED_PLAN, Icon, Reveal, usePageMeta, usePlans } from "./ui";

const cell = (v: string): React.ReactNode => v === "✓" ? <Icon name="Check" size={18} className="yes" /> : v === "—" ? <span className="no" aria-label="Non">—</span> : v;

/** /tarifs: the three paid plans, the comparison and the questions about paying. */
export function Pricing(): React.ReactElement {
    usePageMeta("Tarifs", "Trois formules mensuelles : Essentiel 79 TND, Standard 149 TND, Pro 390 TND. Toutes les fonctions dans chaque formule.");
    const plans = usePlans();
    return (
        <>
            <PageHero tone="gold" crumbs={[["/tarifs", "Tarifs"]]} title="Des prix simples, toutes les fonctions incluses"
                lead="Trois formules mensuelles en dinars tunisiens. Les 35 pages sont dans chacune ; seul le nombre de comptes et le niveau d'assistance changent." />
            <section className="sec sec-pull">
                <div className="wrap">
                    <PlanCards plans={plans} />
                    <p className="notice"><Icon name="Lock" size={16} />Le paiement en ligne fonctionne en mode test : utilisez la carte 4242 4242 4242 4242. Aucune somme n'est prélevée.</p>
                </div>
            </section>
            <section className="sec">
                <div className="wrap narrow-wide">
                    <Reveal className="sec-head center"><h2>Comparer les formules</h2></Reveal>
                    <div className="table-scroll">
                        <table className="compare">
                            <thead><tr><th scope="col"><span className="sr">Fonction</span></th>{plans.map(p => <th key={p.id} scope="col" className={p.id === FEATURED_PLAN ? "on" : ""}>{p.name}<small>{p.price.toLocaleString("fr-FR")}&nbsp;TND/mois</small></th>)}</tr></thead>
                            <tbody>{COMPARE.map(([label, ...vals]) => <tr key={label}><th scope="row">{label}</th>{vals.map((v, i) => <td key={i} className={plans[i]?.id === FEATURED_PLAN ? "on" : ""}>{cell(v)}</td>)}</tr>)}</tbody>
                            <tfoot><tr><td />{plans.map(p => <td key={p.id} className={p.id === FEATURED_PLAN ? "on" : ""}><a className={`btn btn-sm ${p.id === FEATURED_PLAN ? "btn-primary" : "btn-quiet"}`} href={`/inscription?plan=${encodeURIComponent(p.id)}`}>Choisir</a></td>)}</tr></tfoot>
                        </table>
                    </div>
                </div>
            </section>
            <section className="sec sec-tint">
                <div className="wrap">
                    <Reveal className="sec-head center"><h2>Dans chaque formule</h2><p>Les sept espaces, sans option à acheter en plus.</p></Reveal>
                    <div className="incl">
                        {SPACES.map((s, i) => (
                            <Reveal key={s.slug} delay={i * 40}>
                                <A to={`/fonctionnalites/${s.slug}`} className={`incl-item t-${s.tone}`}><span className="chip"><Icon name={s.icon} size={18} /></span><span><b>{s.name}</b><small>{s.modules.length} page{s.modules.length > 1 ? "s" : ""} · {s.line}</small></span></A>
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>
            <section className="sec">
                <div className="wrap narrow">
                    <Reveal className="sec-head center"><h2>Questions sur les tarifs</h2></Reveal>
                    <Faq items={PRICING_FAQ} />
                    <p className="center muted">Une autre question ? <A to="/contact" className="inline">Écrivez-nous</A>.</p>
                </div>
            </section>
            <ClosingBand title="Pas encore décidé ?" text="Parcourez l'espace de démonstration, rempli avec les données d'une entreprise fictive, ou demandez-nous une présentation." />
        </>
    );
}
