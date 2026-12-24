import React, { useEffect, useRef, useState } from "react";
import {
    ArrowRight, ArrowUpRight, Bell, BookOpen, Bot, Brain, Briefcase, ChartCandlestick, ChartGantt, Check, CheckCheck, ChevronDown, CircleCheck, Clock,
    Columns2, Cuboid, Database, FileText, Flame, FlaskConical, GitBranch, Globe, Handshake, IconNode, Landmark, LayoutDashboard, ListChecks, Lock,
    Mail, Map as MapIcon, Menu, MessagesSquare, Network, Newspaper, Pencil, Phone, Play, Radar, Rocket, Scale, ScanSearch, ScrollText, Settings,
    Shield, ShieldCheck, Siren, SlidersHorizontal, Sparkles, SquareKanban, Stethoscope, Store, Table, Target, Telescope, Users, X, Building2, Calendar, CalendarDays, MapPin, Quote,
    Wallet, Gauge, FileSpreadsheet
} from "lucide";
import { api } from "../api";

const ICONS: Record<string, IconNode> = {
    ArrowRight, ArrowUpRight, Bell, BookOpen, Bot, Brain, Briefcase, ChartCandlestick, ChartGantt, Check, CheckCheck, ChevronDown, CircleCheck, Clock,
    Columns2, Cuboid, Database, FileText, Flame, FlaskConical, GitBranch, Globe, Handshake, Landmark, LayoutDashboard, ListChecks, Lock, Mail,
    Map: MapIcon, Menu, Wallet, Gauge, FileSpreadsheet, MessagesSquare, Network, Newspaper, Pencil, Phone, Play, Radar, Rocket, Scale, ScanSearch, ScrollText, Settings, Shield,
    ShieldCheck, Siren, SlidersHorizontal, Sparkles, SquareKanban, Stethoscope, Store, Table, Target, Telescope, Users, X, Building2, Calendar, CalendarDays, MapPin, Quote
};

/** A lucide line icon (1.75 stroke), drawn by React from the icon's node list. */
export function Icon({ name, size = 20, className }: { name: string; size?: number; className?: string }): React.ReactElement {
    const node = ICONS[name] ?? Sparkles;
    return (
        <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {node.map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs }))}
        </svg>
    );
}

// ---------------------------------------------------------------- router (history API, no library)
const NAV_EVENT = "site:navigate";

export function navigate(to: string): void {
    if (to === window.location.pathname + window.location.search) { window.scrollTo({ top: 0 }); return; }
    window.history.pushState(null, "", to);
    window.dispatchEvent(new Event(NAV_EVENT));
    const hash = to.split("#")[1];
    if (hash) { requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView()); } else { window.scrollTo({ top: 0 }); }
}

/** The current path; re-renders on Back/Forward and on navigate(). */
export function usePath(): string {
    const [path, setPath] = useState(window.location.pathname);
    useEffect(() => {
        const sync = (): void => setPath(window.location.pathname);
        window.addEventListener("popstate", sync); window.addEventListener(NAV_EVENT, sync);
        return () => { window.removeEventListener("popstate", sync); window.removeEventListener(NAV_EVENT, sync); };
    }, []);
    return path;
}

/** Internal link: same URL as a normal link (works in a new tab), but changes page without reloading. Paths outside
 *  the public site (/app, /admin, /inscription) load normally. */
export function A({ to, children, className, onClick, ...rest }: { to: string; children: React.ReactNode; className?: string; onClick?: () => void } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick">): React.ReactElement {
    const external = /^(https?:|mailto:|tel:|\/app|\/admin|\/inscription)/.test(to);
    const click = (e: React.MouseEvent<HTMLAnchorElement>): void => {
        onClick?.();
        if (external || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
        e.preventDefault(); navigate(to);
    };
    return <a href={to} className={className} onClick={click} {...rest}>{children}</a>;
}

// ---------------------------------------------------------------- motion
/** Adds "in" once the element scrolls into view (CSS does the motion; reduced motion shows it at once). */
export function Reveal({ as = "div", className = "", children, delay = 0, ...rest }: { as?: keyof JSX.IntrinsicElements; className?: string; children: React.ReactNode; delay?: number } & React.HTMLAttributes<HTMLElement>): React.ReactElement {
    const ref = useRef<HTMLElement>(null);
    const [shown, setShown] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === "undefined") { setShown(true); return; }
        const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setShown(true); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
        io.observe(el);
        return () => io.disconnect();
    }, []);
    return React.createElement(as, { ref, className: `rv${shown ? " in" : ""} ${className}`.trim(), style: delay ? { transitionDelay: `${delay}ms` } : undefined, ...rest }, children);
}

/** A product screenshot in a light browser frame. */
export function Shot({ id, alt, className = "", eager }: { id: string; alt: string; className?: string; eager?: boolean }): React.ReactElement {
    return (
        <figure className={`sh ${className}`.trim()}>
            <div className="sh-bar" aria-hidden="true"><i /><i /><i /><span>Mission Control · /app/{id === "command" ? "" : id}</span></div>
            <img src={`/spa/site/shots/${id}.webp`} alt={alt} width={1440} height={900} loading={eager ? "eager" : "lazy"} decoding="async" />
        </figure>
    );
}

// ---------------------------------------------------------------- data
export interface Plan { id: string; name: string; price: number; currency: string; days: number; max_users: number | null; text: string; points: string[] }

/** Same plans as the API (App\Support\Plans), shown before /api/plans answers. */
export const PLANS_FALLBACK: Plan[] = [
    { id: "Essentiel", name: "Essentiel", price: 79, currency: "TND", days: 30, max_users: 5, text: "Pour une petite équipe qui veut piloter au même endroit.", points: ["5 comptes", "Les 38 pages et les 7 espaces", "Guide de démarrage", "Assistance par e-mail"] },
    { id: "Standard", name: "Standard", price: 149, currency: "TND", days: 30, max_users: 15, text: "Pour une entreprise qui pilote au quotidien.", points: ["15 comptes", "Les 38 pages et les 7 espaces", "Rôles et droits par équipe", "Journal d'audit complet"] },
    { id: "Pro", name: "Pro", price: 390, currency: "TND", days: 30, max_users: null, text: "Pour plusieurs sites et une direction exigeante.", points: ["Comptes illimités", "Les 38 pages et les 7 espaces", "Accompagnement au démarrage", "Assistance prioritaire"] }
];
export const FEATURED_PLAN = "Standard";

export const price = (n: number, cur = "TND"): string => `${n.toLocaleString("fr-FR")}\u00a0${cur}`;

let plansCache: Plan[] | null = null;
export function usePlans(): Plan[] {
    const [plans, setPlans] = useState<Plan[]>(plansCache ?? PLANS_FALLBACK);
    useEffect(() => {
        if (plansCache) { return; }
        api<{ plans: Plan[] }>("/plans").then(r => { plansCache = r.plans; setPlans(r.plans); }).catch(() => undefined);
    }, []);
    return plans;
}

/** GET a public API path once per page; undefined while loading, null on error. */
export function useApi<T>(path: string): T | null | undefined {
    const [data, setData] = useState<T | null | undefined>(undefined);
    useEffect(() => {
        let live = true; setData(undefined);
        api<T>(path).then(r => { if (live) { setData(r); } }).catch(() => { if (live) { setData(null); } });
        return () => { live = false; };
    }, [path]);
    return data;
}

export const dateFr = (iso: string | null): string => iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";

/** Sets the tab title and the meta description for the page. */
export function usePageMeta(title: string, description?: string): void {
    useEffect(() => {
        document.title = title === "" ? "Mission Control · Le poste de pilotage de votre entreprise" : `${title} · Mission Control`;
        if (description) {
            let meta = document.querySelector<HTMLMetaElement>("meta[name=description]");
            if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
            meta.content = description;
        }
    }, [title, description]);
}

// ---------------------------------------------------------------- demo video
const DEMO_EVENT = "site:demo";
export const DEMO_VIDEO = "KxuqbdrALBg";
export const openDemo = (): void => { window.dispatchEvent(new Event(DEMO_EVENT)); };

/** Every "Voir la démo" button: opens the demo video in a modal (see DemoModal in Site.tsx). */
export function DemoButton({ className = "", children }: { className?: string; children: React.ReactNode }): React.ReactElement {
    return <button type="button" className={className} onClick={openDemo} aria-haspopup="dialog">{children}</button>;
}

/** Listens for openDemo(); returns [open, close]. */
export function useDemoModal(): [boolean, () => void] {
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const show = (): void => setOpen(true);
        window.addEventListener(DEMO_EVENT, show);
        return () => window.removeEventListener(DEMO_EVENT, show);
    }, []);
    return [open, () => setOpen(false)];
}
