import React from "react";
import { GUIDE, shot } from "./content";
import { ClosingBand, PageHero } from "./blocks";
import { A, dateFr, Icon, Reveal, Shot, useApi, usePageMeta } from "./ui";

interface PostCard { id: number; slug: string; title: string; category: string; excerpt: string; author: string; cover: string | null; published_at: string | null; minutes: number }
interface Partner { id: number; name: string; kind: string; description: string; url: string | null; logo: string | null; sample: boolean }
interface Client { id: number; name: string; sector: string; city: string | null; story: string; modules: string | null; url: string | null; logo: string | null; sample: boolean }

// ---------------------------------------------------------------- guide
export function GuideIndex(): React.ReactElement {
    usePageMeta("Guide", "Prise en main de Mission Control pas à pas : créer l'espace, saisir les données, inviter l'équipe, lire les indicateurs, simuler.");
    return (
        <>
            <PageHero tone="teal" icon="BookOpen" crumbs={[["/guide", "Guide"]]} title="Guide de prise en main" lead="De la création de votre espace à votre première simulation, en quelques minutes de lecture par étape." />
            <section className="sec">
                <div className="wrap guide-grid">
                    {GUIDE.map((g, i) => (
                        <Reveal key={g.slug} delay={(i % 3) * 60}>
                            <A to={`/guide/${g.slug}`} className={`gcard t-${g.tone}`}>
                                <span className="chip"><Icon name={g.icon} size={20} /></span>
                                <h2>{g.title}</h2>
                                <p>{g.summary}</p>
                                <small><Icon name="Clock" size={14} />{g.minutes} min · {g.steps.length} étapes</small>
                            </A>
                        </Reveal>
                    ))}
                </div>
            </section>
            <ClosingBand title="Une question que le guide ne couvre pas ?" text="Écrivez-nous depuis la page Contact, ou essayez directement dans l'espace de démonstration." />
        </>
    );
}

export function GuidePage({ slug }: { slug: string }): React.ReactElement {
    const index = GUIDE.findIndex(g => g.slug === slug);
    const g = GUIDE[index];
    usePageMeta(g ? g.title : "Guide", g?.summary);
    if (!g) { return <GuideIndex />; }
    const next = GUIDE[index + 1];
    return (
        <>
            <PageHero tone={g.tone} icon={g.icon} crumbs={[["/guide", "Guide"], [`/guide/${g.slug}`, g.title]]} title={g.title} lead={g.summary} />
            <section className="sec">
                <div className="wrap doc">
                    <aside className="doc-toc" aria-label="Articles du guide">
                        <p className="doc-toc-h">Guide</p>
                        {GUIDE.map(x => <A key={x.slug} to={`/guide/${x.slug}`} className={x.slug === g.slug ? "on" : ""} aria-current={x.slug === g.slug ? "page" : undefined}>{x.title}</A>)}
                    </aside>
                    <article className="doc-body">
                        <ol className="doc-steps">
                            {g.steps.map((s, i) => (
                                <li key={s.title}>
                                    <span className="step-n">{i + 1}</span>
                                    <div>
                                        <h2>{s.title}</h2>
                                        <p>{s.text}</p>
                                        {s.shot && <Shot id={s.shot} alt={`Écran : ${s.title}`} className="doc-shot" />}
                                    </div>
                                </li>
                            ))}
                        </ol>
                        {next
                            ? <A to={`/guide/${next.slug}`} className="next-card"><small>Article suivant</small><b>{next.title}</b><Icon name="ArrowRight" size={20} /></A>
                            : <A to="/tarifs" className="next-card"><small>Vous avez tout lu</small><b>Choisir votre formule</b><Icon name="ArrowRight" size={20} /></A>}
                    </article>
                </div>
            </section>
        </>
    );
}

// ---------------------------------------------------------------- blog
/** The blog body format: paragraphs, "## " headings, "- " lists and **bold**. Rendered as React nodes, never as HTML. */
function inline(text: string): React.ReactNode[] {
    return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part);
}
export function Markdown({ text }: { text: string }): React.ReactElement {
    const out: React.ReactNode[] = [];
    let list: string[] = [], para: string[] = [];
    const flushPara = (): void => { if (para.length) { out.push(<p key={out.length}>{inline(para.join(" "))}</p>); para = []; } };
    const flushList = (): void => { if (list.length) { out.push(<ul key={out.length}>{list.map((x, i) => <li key={i}>{inline(x)}</li>)}</ul>); list = []; } };
    const flush = (): void => { flushPara(); flushList(); };
    for (const raw of text.replace(/\r/g, "").split("\n")) {
        const line = raw.trim();
        if (!line) { flush(); continue; }
        if (line.startsWith("## ")) { flush(); out.push(<h2 key={out.length}>{inline(line.slice(3))}</h2>); continue; }
        if (line.startsWith("### ")) { flush(); out.push(<h3 key={out.length}>{inline(line.slice(4))}</h3>); continue; }
        if (/^[-*] /.test(line)) { flushPara(); list.push(line.slice(2)); continue; }
        flushList();
        para.push(line);
    }
    flush();
    return <div className="prose">{out}</div>;
}

function PostTile({ p, big }: { p: PostCard; big?: boolean }): React.ReactElement {
    return (
        <A to={`/blog/${p.slug}`} className={`post${big ? " post-big" : ""}`}>
            <span className="post-cover">{p.cover ? <img src={p.cover} alt="" loading="lazy" /> : <span className="post-cover-empty"><Icon name="Newspaper" size={28} /></span>}</span>
            <span className="post-body">
                <span className="tag">{p.category}</span>
                <b>{p.title}</b>
                <span className="post-ex">{p.excerpt}</span>
                <small>{dateFr(p.published_at)} · {p.minutes} min de lecture</small>
            </span>
        </A>
    );
}

export function BlogIndex(): React.ReactElement {
    usePageMeta("Blog", "Conseils de pilotage pour les PME, indicateurs à suivre, méthodes et nouveautés de Mission Control.");
    const data = useApi<{ posts: PostCard[] }>("/site/posts");
    const posts = data?.posts ?? [];
    return (
        <>
            <PageHero tone="violet" icon="Newspaper" crumbs={[["/blog", "Blog"]]} title="Le blog du pilotage" lead="Méthodes, indicateurs et nouveautés pour diriger une PME avec des chiffres clairs." />
            <section className="sec">
                <div className="wrap">
                    {data === undefined && <div className="posts">{[0, 1, 2].map(i => <div key={i} className="post post-skel" />)}</div>}
                    {data === null && <p className="empty">Les articles n'ont pas pu être chargés. Rechargez la page dans un instant.</p>}
                    {data && !posts.length && <p className="empty">Aucun article publié pour le moment.</p>}
                    {posts.length > 0 && (
                        <>
                            <Reveal><PostTile p={posts[0]} big /></Reveal>
                            <div className="posts">{posts.slice(1).map((p, i) => <Reveal key={p.id} delay={(i % 3) * 60}><PostTile p={p} /></Reveal>)}</div>
                        </>
                    )}
                </div>
            </section>
            <ClosingBand />
        </>
    );
}

export function BlogPage({ slug }: { slug: string }): React.ReactElement {
    const data = useApi<{ post: PostCard & { body: string }; others: PostCard[] }>(`/site/posts/${encodeURIComponent(slug)}`);
    usePageMeta(data?.post.title ?? "Blog", data?.post.excerpt);
    if (data === undefined) { return <div className="pg-loading" aria-label="Chargement" />; }
    if (data === null) {
        return <PageHero crumbs={[["/blog", "Blog"]]} title="Article introuvable" lead="Il a peut-être été retiré. Retrouvez les autres articles sur le blog."><div className="cta-row"><A to="/blog" className="btn btn-primary">Tous les articles</A></div></PageHero>;
    }
    const p = data.post;
    return (
        <>
            <section className="pg-hero t-violet article-hero">
                <div className="pg-glow" aria-hidden="true" />
                <div className="wrap narrow">
                    <nav className="crumbs" aria-label="Fil d'Ariane"><A to="/">Accueil</A><span aria-hidden="true">/</span><A to="/blog">Blog</A></nav>
                    <span className="tag">{p.category}</span>
                    <h1>{p.title}</h1>
                    <p className="lead">{p.excerpt}</p>
                    <p className="byline">{p.author} · {dateFr(p.published_at)} · {p.minutes} min de lecture</p>
                </div>
            </section>
            <section className="sec article">
                <div className="wrap narrow">
                    {p.cover && <img className="article-cover" src={p.cover} alt="" />}
                    <Markdown text={p.body} />
                    <div className="article-cta">
                        <b>Essayez sur vos propres chiffres</b>
                        <span>Mission Control réunit indicateurs, projets et décisions dans un même espace.</span>
                        <A to="/tarifs" className="btn btn-primary btn-sm">Voir les tarifs</A>
                    </div>
                </div>
            </section>
            {data.others.length > 0 && (
                <section className="sec sec-tint">
                    <div className="wrap">
                        <h2 className="sec-title">À lire aussi</h2>
                        <div className="posts">{data.others.map(o => <PostTile key={o.id} p={o} />)}</div>
                    </div>
                </section>
            )}
        </>
    );
}

// ---------------------------------------------------------------- clients and partners
const Sample = (): React.ReactElement => <span className="sample" title="Fiche d'exemple : cette entreprise est fictive">Exemple</span>;
const Logo = ({ src, name }: { src: string | null; name: string }): React.ReactElement => src
    ? <img className="logo" src={src} alt="" width={56} height={56} loading="lazy" />
    : <span className="logo logo-empty" aria-hidden="true">{name.slice(0, 2).toUpperCase()}</span>;

export function Clients(): React.ReactElement {
    usePageMeta("Clients", "Les entreprises qui pilotent avec Mission Control, et les pages qu'elles utilisent.");
    const data = useApi<{ clients: Client[] }>("/site/clients");
    const clients = data?.clients ?? [];
    const samples = clients.some(c => c.sample);
    return (
        <>
            <PageHero tone="blue" icon="Building2" crumbs={[["/clients", "Clients"]]} title="Ils pilotent avec Mission Control" lead="Industrie, santé, commerce, logistique, hôtellerie : comment chaque entreprise utilise ses espaces." />
            <section className="sec">
                <div className="wrap">
                    {samples && <p className="notice"><Icon name="Sparkles" size={16} />Les fiches marquées « Exemple » décrivent des entreprises fictives, pour montrer à quoi ressemblera cette page. Elles seront remplacées par nos clients.</p>}
                    {data === undefined && <div className="cards">{[0, 1, 2].map(i => <div key={i} className="card post-skel" />)}</div>}
                    {data === null && <p className="empty">La liste n'a pas pu être chargée. Rechargez la page dans un instant.</p>}
                    {data && !clients.length && <p className="empty">Les premières références arrivent bientôt.</p>}
                    <div className="cards">
                        {clients.map((c, i) => (
                            <Reveal key={c.id} className="card" delay={(i % 3) * 60}>
                                <div className="card-top"><Logo src={c.logo} name={c.name} /><div><h2>{c.name}</h2><small><Icon name="MapPin" size={13} />{c.sector}{c.city ? ` · ${c.city}` : ""}</small></div>{c.sample && <Sample />}</div>
                                <p>{c.story}</p>
                                {c.modules && <ul className="pills">{c.modules.split(/\s*,\s*/).filter(Boolean).map(m => <li key={m}><span>{m}</span></li>)}</ul>}
                                {c.url && <a className="link-arrow" href={c.url} target="_blank" rel="noopener noreferrer nofollow">Site web<Icon name="ArrowUpRight" size={15} /></a>}
                            </Reveal>
                        ))}
                    </div>
                </div>
            </section>
            <ClosingBand title="Votre entreprise sur cette page ?" text="Créez votre espace, ou écrivez-nous pour une présentation de Mission Control à votre équipe." />
        </>
    );
}

export function Partners(): React.ReactElement {
    usePageMeta("Partenaires", "Intégrateurs, cabinets de conseil et centres de formation qui accompagnent les entreprises sur Mission Control.");
    const data = useApi<{ partners: Partner[] }>("/site/partners");
    const partners = data?.partners ?? [];
    const samples = partners.some(p => p.sample);
    return (
        <>
            <PageHero tone="green" icon="Handshake" crumbs={[["/partenaires", "Partenaires"]]} title="Nos partenaires" lead="Intégration, conseil, formation et paiement : ils aident les entreprises à démarrer et à aller plus loin." />
            <section className="sec">
                <div className="wrap">
                    {samples && <p className="notice"><Icon name="Sparkles" size={16} />Les fiches marquées « Exemple » décrivent des partenaires fictifs, en attendant nos premiers partenariats.</p>}
                    {data === undefined && <div className="cards">{[0, 1, 2].map(i => <div key={i} className="card post-skel" />)}</div>}
                    {data === null && <p className="empty">La liste n'a pas pu être chargée. Rechargez la page dans un instant.</p>}
                    {data && !partners.length && <p className="empty">Les premiers partenaires arrivent bientôt.</p>}
                    <div className="cards">
                        {partners.map((p, i) => (
                            <Reveal key={p.id} className="card" delay={(i % 3) * 60}>
                                <div className="card-top"><Logo src={p.logo} name={p.name} /><div><h2>{p.name}</h2><small>{p.kind}</small></div>{p.sample && <Sample />}</div>
                                <p>{p.description}</p>
                                {p.url && <a className="link-arrow" href={p.url} target="_blank" rel="noopener noreferrer nofollow">Site web<Icon name="ArrowUpRight" size={15} /></a>}
                            </Reveal>
                        ))}
                    </div>
                    <Reveal className="partner-cta">
                        <img src={shot("collab")} alt="" loading="lazy" />
                        <div>
                            <h2>Devenir partenaire</h2>
                            <p>Vous accompagnez des PME (intégration, conseil, formation, comptabilité) ? Parlons de la façon de travailler ensemble.</p>
                            <A to="/contact?sujet=Partenariat" className="btn btn-primary">Proposer un partenariat</A>
                        </div>
                    </Reveal>
                </div>
            </section>
        </>
    );
}
