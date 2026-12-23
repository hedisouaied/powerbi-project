import React from "react";
import { findModule, MODULE_COUNT, SOLUTIONS, SPACES } from "./content";
import { ClosingBand, PageHero } from "./blocks";
import { A, Icon, Reveal, Shot, usePageMeta } from "./ui";

/** /fonctionnalites: the seven spaces and every page in them. */
export function Features(): React.ReactElement {
    usePageMeta("Fonctionnalités", `Les ${MODULE_COUNT} pages de Mission Control, rangées en sept espaces : pilotage, opérations, intelligence, simulation, monde, données et système.`);
    return (
        <>
            <PageHero crumbs={[["/fonctionnalites", "Fonctionnalités"]]} title={`${MODULE_COUNT} pages pour piloter toute l'entreprise`}
                lead="Rangées en sept espaces, toutes dans chaque formule. Chaque page lit les mêmes données : un chiffre saisi une fois sert partout.">
                <div className="cta-row"><A to="/tarifs" className="btn btn-primary">Voir les tarifs</A><a href="/app/" className="btn btn-quiet"><Icon name="Play" size={16} />Ouvrir la démo</a></div>
            </PageHero>
            <section className="sec">
                <div className="wrap overview">
                    {SPACES.map((s, i) => (
                        <Reveal key={s.slug} className={`ov t-${s.tone}`} delay={(i % 2) * 60}>
                            <A to={`/fonctionnalites/${s.slug}`} className="ov-shot" tabIndex={-1} aria-hidden="true"><img src={`/spa/site/shots/${s.modules[0].id}.webp`} alt="" loading="lazy" /></A>
                            <div className="ov-body">
                                <h2><span className="chip"><Icon name={s.icon} size={20} /></span><A to={`/fonctionnalites/${s.slug}`}>{s.name}</A></h2>
                                <p>{s.intro}</p>
                                <ul className="pills">{s.modules.map(m => <li key={m.id}><A to={`/fonctionnalites/${s.slug}#${m.id}`}><Icon name={m.icon} size={14} />{m.label}</A></li>)}</ul>
                            </div>
                        </Reveal>
                    ))}
                </div>
            </section>
            <ClosingBand />
        </>
    );
}

/** /fonctionnalites/<space>: each page of the space with its screenshot. */
export function SpacePage({ slug }: { slug: string }): React.ReactElement {
    const index = SPACES.findIndex(s => s.slug === slug);
    const space = SPACES[index];
    usePageMeta(space ? space.name : "Fonctionnalités", space?.intro);
    if (!space) { return <Features />; }
    const prev = SPACES[(index + SPACES.length - 1) % SPACES.length], next = SPACES[(index + 1) % SPACES.length];
    return (
        <>
            <PageHero tone={space.tone} icon={space.icon} crumbs={[["/fonctionnalites", "Fonctionnalités"], [`/fonctionnalites/${space.slug}`, space.name]]} title={space.title} lead={space.intro}>
                <ul className="pills pills-hero">{space.modules.map(m => <li key={m.id}><a href={`#${m.id}`}><Icon name={m.icon} size={14} />{m.label}</a></li>)}</ul>
            </PageHero>
            <section className={`sec t-${space.tone}`}>
                <div className="wrap">
                    {space.modules.map((m, i) => (
                        <article key={m.id} id={m.id} className={`story${i % 2 ? " flip" : ""}`}>
                            <Reveal className="story-copy">
                                <span className="chip"><Icon name={m.icon} size={20} /></span>
                                <h2>{m.label}</h2>
                                <p>{m.text}</p>
                                <ul className="checks">{m.points.map(p => <li key={p}><Icon name="Check" size={16} />{p}</li>)}</ul>
                                <a className="link-arrow" href={`/app/${m.id}`}>Ouvrir dans la démo<Icon name="ArrowUpRight" size={16} /></a>
                            </Reveal>
                            <Reveal className="story-shot" delay={80}><Shot id={m.id} alt={`${m.label} dans Mission Control`} /></Reveal>
                        </article>
                    ))}
                </div>
            </section>
            <nav className="wrap pager" aria-label="Autres espaces">
                <A to={`/fonctionnalites/${prev.slug}`} className={`pager-link t-${prev.tone}`}><small>Espace précédent</small><span><span className="chip"><Icon name={prev.icon} size={16} /></span>{prev.name}</span></A>
                <A to={`/fonctionnalites/${next.slug}`} className={`pager-link next t-${next.tone}`}><small>Espace suivant</small><span>{next.name}<span className="chip"><Icon name={next.icon} size={16} /></span></span></A>
            </nav>
            <ClosingBand />
        </>
    );
}

/** /solutions: the four roles. */
export function Solutions(): React.ReactElement {
    usePageMeta("Solutions", "Mission Control pour la direction générale, la finance, les opérations et les ventes.");
    return (
        <>
            <PageHero crumbs={[["/solutions", "Solutions"]]} title="Un même outil, vu par chaque responsable" lead="Le dirigeant, le financier, le chef de projet et le commercial ne cherchent pas la même chose. Voici par où chacun commence." />
            <section className="sec">
                <div className="wrap sol-grid">
                    {SOLUTIONS.map((s, i) => (
                        <Reveal key={s.slug} className={`sol t-${s.tone}`} delay={i * 60}>
                            <A to={`/solutions/${s.slug}`} className="sol-link">
                                <span className="chip"><Icon name={s.icon} size={20} /></span>
                                <h2>{s.name}</h2>
                                <p>{s.title}.</p>
                                <ul className="pills">{s.modules.slice(0, 4).map(id => { const f = findModule(id); return f ? <li key={id}><span><Icon name={f.m.icon} size={14} />{f.m.label}</span></li> : null; })}</ul>
                                <span className="link-arrow">Voir la solution<Icon name="ArrowRight" size={16} /></span>
                            </A>
                        </Reveal>
                    ))}
                </div>
            </section>
            <ClosingBand />
        </>
    );
}

/** /solutions/<role>: the needs of that role and the pages that answer them. */
export function SolutionPage({ slug }: { slug: string }): React.ReactElement {
    const s = SOLUTIONS.find(x => x.slug === slug);
    usePageMeta(s ? s.name : "Solutions", s?.intro);
    if (!s) { return <Solutions />; }
    const mods = s.modules.map(findModule).filter((x): x is NonNullable<ReturnType<typeof findModule>> => !!x);
    return (
        <>
            <PageHero tone={s.tone} icon={s.icon} crumbs={[["/solutions", "Solutions"], [`/solutions/${s.slug}`, s.name]]} title={s.title} lead={s.intro}>
                <div className="cta-row"><A to="/tarifs" className="btn btn-primary">Choisir ma formule</A><a href={`/app/${mods[0]?.m.id ?? ""}`} className="btn btn-quiet"><Icon name="Play" size={16} />Voir dans la démo</a></div>
            </PageHero>
            <section className="sec">
                <div className="wrap">
                    <div className="needs">
                        {s.needs.map(([title, text], i) => (
                            <Reveal key={title} className={`need t-${s.tone}`} delay={i * 70}>
                                <span className="need-n">{i + 1}</span><h2>{title}</h2><p>{text}</p>
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>
            <section className="sec sec-tint">
                <div className="wrap">
                    <Reveal className="sec-head center"><h2>Les pages qui comptent pour vous</h2><p>Toutes incluses dans chaque formule.</p></Reveal>
                    {mods.map(({ m, s: space }, i) => (
                        <article key={m.id} className={`story t-${space.tone}${i % 2 ? " flip" : ""}`}>
                            <Reveal className="story-copy">
                                <span className="chip"><Icon name={m.icon} size={20} /></span>
                                <h3>{m.label}</h3>
                                <p>{m.text}</p>
                                <ul className="checks">{m.points.map(p => <li key={p}><Icon name="Check" size={16} />{p}</li>)}</ul>
                                <A to={`/fonctionnalites/${space.slug}#${m.id}`} className="link-arrow">Espace {space.name}<Icon name="ArrowRight" size={16} /></A>
                            </Reveal>
                            <Reveal className="story-shot" delay={80}><Shot id={m.id} alt={`${m.label} dans Mission Control`} /></Reveal>
                        </article>
                    ))}
                </div>
            </section>
            <ClosingBand />
        </>
    );
}
