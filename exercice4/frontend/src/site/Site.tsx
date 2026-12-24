import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import "./site.css";
import { Mark } from "../AuthPage";
import { SOLUTIONS, SPACES } from "./content";
import { A, DEMO_VIDEO, DemoButton, Icon, useDemoModal, usePath } from "./ui";
import { Home } from "./Home";

// The public website (every path that is not /app, /admin or /inscription). Pages other than the home page load on
// first visit.
const Features = lazy(() => import("./Features").then(m => ({ default: m.Features })));
const SpacePage = lazy(() => import("./Features").then(m => ({ default: m.SpacePage })));
const Solutions = lazy(() => import("./Features").then(m => ({ default: m.Solutions })));
const SolutionPage = lazy(() => import("./Features").then(m => ({ default: m.SolutionPage })));
const Pricing = lazy(() => import("./Pricing").then(m => ({ default: m.Pricing })));
const GuideIndex = lazy(() => import("./Resources").then(m => ({ default: m.GuideIndex })));
const GuidePage = lazy(() => import("./Resources").then(m => ({ default: m.GuidePage })));
const BlogIndex = lazy(() => import("./Resources").then(m => ({ default: m.BlogIndex })));
const BlogPage = lazy(() => import("./Resources").then(m => ({ default: m.BlogPage })));
const Clients = lazy(() => import("./Resources").then(m => ({ default: m.Clients })));
const Partners = lazy(() => import("./Resources").then(m => ({ default: m.Partners })));
const Contact = lazy(() => import("./Contact").then(m => ({ default: m.Contact })));
const About = lazy(() => import("./Contact").then(m => ({ default: m.About })));

type Menu = "produit" | "solutions" | "ressources" | null;

const RESOURCES: Array<[string, string, string, string]> = [
    ["/guide", "Guide", "BookOpen", "Prise en main pas à pas"],
    ["/blog", "Blog", "Newspaper", "Conseils de pilotage et nouveautés"],
    ["/clients", "Clients", "Building2", "Qui utilise Mission Control"],
    ["/partenaires", "Partenaires", "Handshake", "Intégrateurs, conseil et formation"],
    ["/a-propos", "À propos", "Sparkles", "Ce que nous construisons, et pourquoi"]
];

function MegaPanel({ menu, close }: { menu: Menu; close: () => void }): React.ReactElement | null {
    if (menu === "produit") {
        return (
            <div className="mg mg-product" role="region" aria-label="Produit">
                <div className="mg-grid">
                    {SPACES.map(s => (
                        <A key={s.slug} to={`/fonctionnalites/${s.slug}`} className={`mg-item t-${s.tone}`} onClick={close}>
                            <span className="chip"><Icon name={s.icon} size={18} /></span>
                            <span><b>{s.name}</b><small>{s.line}</small></span>
                        </A>
                    ))}
                </div>
                <A to="/fonctionnalites" className="mg-feature" onClick={close}>
                    <img src="/spa/site/shots/command.webp" alt="" loading="lazy" />
                    <b>Toutes les fonctionnalités <Icon name="ArrowRight" size={16} /></b>
                    <small>38 pages dans 7 espaces, avec leurs écrans.</small>
                </A>
            </div>
        );
    }
    if (menu === "solutions") {
        return (
            <div className="mg mg-narrow" role="region" aria-label="Solutions">
                <div className="mg-grid">
                    {SOLUTIONS.map(s => (
                        <A key={s.slug} to={`/solutions/${s.slug}`} className={`mg-item t-${s.tone}`} onClick={close}>
                            <span className="chip"><Icon name={s.icon} size={18} /></span>
                            <span><b>{s.name}</b><small>{s.line}</small></span>
                        </A>
                    ))}
                </div>
            </div>
        );
    }
    if (menu === "ressources") {
        return (
            <div className="mg mg-narrow" role="region" aria-label="Ressources">
                <div className="mg-grid">
                    {RESOURCES.map(([to, name, icon, line]) => (
                        <A key={to} to={to} className="mg-item t-ink" onClick={close}>
                            <span className="chip"><Icon name={icon} size={18} /></span>
                            <span><b>{name}</b><small>{line}</small></span>
                        </A>
                    ))}
                </div>
            </div>
        );
    }
    return null;
}

function Header({ path }: { path: string }): React.ReactElement {
    const [menu, setMenu] = useState<Menu>(null);
    const [drawer, setDrawer] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const timer = useRef<number>();
    const navRef = useRef<HTMLElement>(null);

    useEffect(() => { setMenu(null); setDrawer(false); }, [path]);
    useEffect(() => {
        const onScroll = (): void => setScrolled(window.scrollY > 8);
        const onKey = (e: KeyboardEvent): void => { if (e.key === "Escape") { setMenu(null); setDrawer(false); } };
        const onDown = (e: MouseEvent): void => { if (navRef.current && !navRef.current.contains(e.target as Node)) { setMenu(null); } };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true }); window.addEventListener("keydown", onKey); document.addEventListener("mousedown", onDown);
        return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
    }, []);
    useEffect(() => { document.body.style.overflow = drawer ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [drawer]);

    const hover = (m: Menu) => (): void => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setMenu(m), m ? 60 : 160); };
    const trigger = (m: Exclude<Menu, null>, label: string, active: boolean): React.ReactElement => (
        <li onMouseEnter={hover(m)} onMouseLeave={hover(null)}>
            <button type="button" className={`hd-link${active ? " on" : ""}`} aria-expanded={menu === m} onClick={() => setMenu(menu === m ? null : m)}>
                {label}<Icon name="ChevronDown" size={15} className="hd-caret" />
            </button>
            {menu === m && <MegaPanel menu={m} close={() => setMenu(null)} />}
        </li>
    );
    const under = (p: string): boolean => path === p || path.startsWith(`${p}/`);

    return (
        <header className={`hd${scrolled || menu ? " hd-solid" : ""}`}>
            <div className="hd-in">
                <A to="/" className="hd-brand" aria-label="Mission Control, accueil"><Mark className="hd-logo" /><span>Mission Control</span></A>
                <nav ref={navRef} className="hd-nav" aria-label="Navigation principale">
                    <ul>
                        {trigger("produit", "Produit", under("/fonctionnalites"))}
                        {trigger("solutions", "Solutions", under("/solutions"))}
                        <li><A to="/tarifs" className={`hd-link${under("/tarifs") ? " on" : ""}`}>Tarifs</A></li>
                        {trigger("ressources", "Ressources", ["/guide", "/blog", "/clients", "/partenaires", "/a-propos"].some(under))}
                        <li><A to="/contact" className={`hd-link${under("/contact") ? " on" : ""}`}>Contact</A></li>
                    </ul>
                </nav>
                <div className="hd-actions">
                    <a className="hd-signin" href="/app/">Se connecter</a>
                    <A to="/tarifs" className="btn btn-primary btn-sm">Choisir ma formule</A>
                    <button type="button" className="hd-burger" aria-label={drawer ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={drawer} onClick={() => setDrawer(!drawer)}>
                        <Icon name={drawer ? "X" : "Menu"} size={22} />
                    </button>
                </div>
            </div>
            {drawer && (
                <div className="dr" role="dialog" aria-label="Menu">
                    <p className="dr-h">Produit</p>
                    {SPACES.map(s => <A key={s.slug} to={`/fonctionnalites/${s.slug}`} className={`dr-item t-${s.tone}`}><span className="chip"><Icon name={s.icon} size={16} /></span>{s.name}</A>)}
                    <p className="dr-h">Solutions</p>
                    {SOLUTIONS.map(s => <A key={s.slug} to={`/solutions/${s.slug}`} className={`dr-item t-${s.tone}`}><span className="chip"><Icon name={s.icon} size={16} /></span>{s.name}</A>)}
                    <p className="dr-h">Ressources</p>
                    {RESOURCES.map(([to, name, icon]) => <A key={to} to={to} className="dr-item t-ink"><span className="chip"><Icon name={icon} size={16} /></span>{name}</A>)}
                    <div className="dr-end">
                        <A to="/tarifs" className="btn btn-primary">Tarifs et inscription</A>
                        <A to="/contact" className="btn btn-quiet">Contact</A>
                        <a href="/app/" className="btn btn-quiet">Se connecter</a>
                    </div>
                </div>
            )}
        </header>
    );
}

function Footer(): React.ReactElement {
    return (
        <footer className="ft">
            <div className="ft-in">
                <div className="ft-brand">
                    <A to="/" className="hd-brand"><Mark className="hd-logo" /><span>Mission Control</span></A>
                    <p>Le poste de pilotage des PME : chiffres, équipes, projets et risques au même endroit, en français.</p>
                    <A to="/contact" className="ft-mail"><Icon name="Mail" size={16} />Écrire à l'équipe</A>
                </div>
                <div><p className="ft-h">Produit</p>{SPACES.map(s => <A key={s.slug} to={`/fonctionnalites/${s.slug}`}>{s.name}</A>)}</div>
                <div><p className="ft-h">Solutions</p>{SOLUTIONS.map(s => <A key={s.slug} to={`/solutions/${s.slug}`}>{s.name}</A>)}</div>
                <div><p className="ft-h">Ressources</p>{RESOURCES.map(([to, name]) => <A key={to} to={to}>{name}</A>)}</div>
                <div><p className="ft-h">Commencer</p><A to="/tarifs">Tarifs</A><a href="/inscription?plan=Standard">Créer mon espace</a><DemoButton className="ft-btn">Voir la démo</DemoButton><a href="/app/">Se connecter</a><A to="/contact">Contact</A></div>
            </div>
            <div className="ft-base"><span>© 2026 Mission Control</span><span>Paiement en ligne en mode test : aucune somme n'est prélevée.</span></div>
        </footer>
    );
}

/** The demo video in a modal dialog. The player is only mounted while open, so closing it stops the video. */
function DemoModal(): React.ReactElement {
    const [open, close] = useDemoModal();
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const d = ref.current;
        if (!d) { return; }
        if (open && !d.open) { d.showModal(); }
        if (!open && d.open) { d.close(); }
    }, [open]);
    return (
        <dialog ref={ref} className="vid" aria-label="Vidéo de démonstration" onClose={close} onClick={e => { if (e.target === ref.current) { close(); } }}>
            <div className="vid-box">
                <div className="vid-head">
                    <b>Mission Control en vidéo</b>
                    <button type="button" className="vid-x" aria-label="Fermer la vidéo" onClick={close}><Icon name="X" size={20} /></button>
                </div>
                <div className="vid-frame">
                    {open && <iframe src={`https://www.youtube-nocookie.com/embed/${DEMO_VIDEO}?autoplay=1&rel=0&modestbranding=1`} title="Vidéo de démonstration de Mission Control" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />}
                </div>
                <div className="vid-foot">
                    <span>Envie d'essayer vous-même ?</span>
                    <a href="/app/" className="btn btn-quiet btn-sm">Ouvrir l'espace de démonstration</a>
                    <A to="/tarifs" className="btn btn-primary btn-sm" onClick={close}>Choisir ma formule</A>
                </div>
            </div>
        </dialog>
    );
}

function NotFound(): React.ReactElement {
    return (
        <section className="pg-hero t-ink"><div className="wrap narrow">
            <h1>Cette page n'existe pas</h1>
            <p className="lead">Le lien est peut-être ancien. Reprenez depuis l'accueil ou les fonctionnalités.</p>
            <div className="cta-row"><A to="/" className="btn btn-primary">Accueil</A><A to="/fonctionnalites" className="btn btn-quiet">Fonctionnalités</A></div>
        </div></section>
    );
}

function Page({ path }: { path: string }): React.ReactElement {
    const p = path.replace(/\/+$/, "") || "/";
    const seg = p.split("/").filter(Boolean);
    if (p === "/") { return <Home />; }
    switch (seg[0]) {
        case "fonctionnalites": return seg[1] ? <SpacePage slug={seg[1]} /> : <Features />;
        case "solutions": return seg[1] ? <SolutionPage slug={seg[1]} /> : <Solutions />;
        case "tarifs": return <Pricing />;
        case "guide": return seg[1] ? <GuidePage slug={seg[1]} /> : <GuideIndex />;
        case "blog": return seg[1] ? <BlogPage slug={seg[1]} /> : <BlogIndex />;
        case "clients": return <Clients />;
        case "partenaires": return <Partners />;
        case "contact": return <Contact />;
        case "a-propos": return <About />;
        default: return <NotFound />;
    }
}

/** Loads the other pages' code once the first page is idle, so the menu opens them at once. */
function usePreload(): void {
    useEffect(() => {
        const load = (): void => { void import("./Features"); void import("./Pricing"); void import("./Resources"); void import("./Contact"); };
        const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
        const t = w.requestIdleCallback ? w.requestIdleCallback(load) : window.setTimeout(load, 1500);
        return () => { if (!w.requestIdleCallback) { window.clearTimeout(t); } };
    }, []);
}

export function Site(): React.ReactElement {
    const path = usePath();
    usePreload();
    return (
        <div className="site">
            <a className="skip" href="#contenu">Aller au contenu</a>
            <Header path={path} />
            <main id="contenu">
                <Suspense fallback={<div className="pg-loading" aria-label="Chargement" />}><Page key={path} path={path} /></Suspense>
            </main>
            <Footer />
            <DemoModal />
        </div>
    );
}
