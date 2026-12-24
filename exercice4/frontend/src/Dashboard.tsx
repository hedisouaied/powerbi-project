import React, { useEffect, useRef, useState } from "react";
import "./mc/visual.less";
import { api, ApiError, User } from "./api";
import { App, ROUTES } from "./mc/app";
import { decode, emptyDataset, TABLES } from "./mc/core/data";
import type { CommentAuthors, Schema } from "./mc/core/web";

interface FeedsResponse { version: number; scope?: { department_id: string; department_name: string } | null; company?: { users?: number }; comment_authors: CommentAuthors; feeds: Record<string, { c: string[]; r: unknown[][] }> }
interface PrefsResponse { preferences: Record<string, unknown>; workspace: Record<string, unknown> }

const MIN_W = 1280, MIN_H = 720;
const BASE = "/app/"; // page URLs; the built files live under /spa/ (vite base), so /app/<page> always reaches Laravel
const TITLE = document.title;

/** The module named in the URL (/app/<route>), if it is a real page. */
function routeFromUrl(): string | null {
    const path = window.location.pathname.startsWith(BASE) ? window.location.pathname.slice(BASE.length).replace(/\/+$/, "") : "";
    return path && ROUTES.some(r => r.id === path) ? path : null;
}

/**
 * Hosts the Mission Control dashboard (the same engine, modules and design as the Power BI visual of exercice3).
 * Data comes from GET /api/feeds; preferences from the user's account; every table edit goes to MySQL.
 */
export function Dashboard({ user, onSignOut }: { user: User; onSignOut: () => void }): React.ReactElement {
    const host = useRef<HTMLDivElement>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const el = host.current; if (!el) { return; }
        const stage = document.createElement("div"); stage.className = "mc-stage-root"; el.appendChild(stage);
        const timers: Record<string, number> = {};
        const app = new App(stage, (object, json) => {
            window.clearTimeout(timers[object]);
            timers[object] = window.setTimeout(() => {
                const body = object === "prefs" ? { preferences: JSON.parse(json || "{}") } : { workspace: JSON.parse(json || "{}") };
                api("/me/preferences", { method: "PUT", body }).catch(() => app.toast("Impossible d'enregistrer vos préférences", "bad"));
            }, 500);
        });
        app.company = { name: user.company?.name ?? "", demo: user.company?.id === 1 };
        app.user = { name: user.name, email: user.email, role: ({ analyst: "analyste", admin: "administrateur", manager: "responsable" } as Record<string, string>)[user.role] ?? user.role, employeeId: user.employee_id ?? null, reminders: user.email_reminders ?? true };
        app.onLogout = () => { window.history.replaceState(null, "", BASE); document.title = TITLE; onSignOut(); };
        // One URL per page (/app/tasks, /app/datamgmt…): refresh keeps the page, links can be shared, Back/Forward work.
        app.initialRoute = routeFromUrl();
        app.onRoute = (route: string): void => {
            const url = BASE + (route === "command" ? "" : route);
            if (window.location.pathname !== url) { window.history.pushState({ route }, "", url); }
            const label = ROUTES.find(r => r.id === route)?.label;
            document.title = label ? `${label} · ${TITLE}` : TITLE;
        };
        const onPop = (): void => { const r = routeFromUrl() ?? "command"; if (r !== app.s.route) { app.go(r); } };
        window.addEventListener("popstate", onPop);
        app.api = api;
        app.reloadData = async (): Promise<void> => {
            const f = await api<FeedsResponse>("/feeds");
            const d = emptyDataset(); const sizes: Record<string, number> = {};
            TABLES.forEach(t => { d[t] = decode(f.feeds[t]); sizes[t] = f.feeds[t]?.r?.length ?? 0; });
            app.feedSizes = sizes; app.commentAuthors = { ...f.comment_authors }; app.scope = f.scope ?? null;
            app.store.ws = {}; // the saved edits are in the new feeds
            app.setData(d); app.render();
        };
        app.exporter = async (fileName: string, text: string): Promise<boolean> => {
            const url = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
            const a = document.createElement("a"); a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 2000);
            return true;
        };
        app.store.sync = (op, table, id, row) => {
            if (op === "add" && table === "collaboration_comments") { app.commentAuthors[id] = { name: user.name, mine: true }; }
            const req = op === "add" ? api(`/tables/${table}`, { method: "POST", body: row })
                : op === "change" ? api(`/tables/${table}/${encodeURIComponent(id)}`, { method: "PATCH", body: row })
                    : api(`/tables/${table}/${encodeURIComponent(id)}`, { method: "DELETE" });
            req.catch((e: ApiError) => {
                app.store.revert(op, table, id);
                const first = Object.values(e.fields ?? {})[0]?.[0];
                app.toast(`Non enregistré : ${first ?? e.message}`, "bad");
                app.render();
            });
        };

        // Responsive: the dashboard fills the window at every size (CSS breakpoints in visual.less), no scaling.
        // A width change re-renders (debounced) so charts and layouts adapt.
        let lastW = 0, resizeTimer = 0;
        const fit = (): void => {
            stage.style.width = "100%"; stage.style.height = "100%"; stage.style.transform = "";
            const w = el.clientWidth;
            if (lastW && Math.abs(w - lastW) > 40) { window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(() => app.render(), 200); }
            lastW = w;
        };
        fit();
        const ro = new ResizeObserver(() => { fit(); });
        ro.observe(el);
        const onKey = (e: KeyboardEvent): void => { if (!stage.contains(e.target as Node)) { app.onKey(e); } };
        window.addEventListener("keydown", onKey);

        let alive = true;
        app.render(); // loading state
        Promise.all([api<FeedsResponse>("/feeds"), api<PrefsResponse>("/me/preferences"), api<Schema>("/schema")]).then(([f, p, schema]) => {
            if (!alive) { return; }
            const d = emptyDataset(); const sizes: Record<string, number> = {}; const issues: string[] = [];
            TABLES.forEach(t => { d[t] = decode(f.feeds[t]); sizes[t] = f.feeds[t]?.r?.length ?? 0; if (!f.feeds[t]) { issues.push(`${t} (aucune donnée)`); } });
            app.feedSizes = sizes; app.feedIssues = issues; app.schema = schema; app.scope = f.scope ?? null; app.commentAuthors = { ...f.comment_authors }; app.companyUsers = f.company?.users ?? 0;
            app.setData(d);
            const prefs = p.preferences && Object.keys(p.preferences).length ? JSON.stringify(p.preferences) : "";
            app.loadState(prefs, JSON.stringify({ ws: {}, extras: { acks: [], reviewed: [], log: [], ...(p.workspace?.extras as object ?? {}) } }));
            app.render();
        }).catch((e: Error) => { if (alive) { setError(e.message); } });

        return () => { alive = false; ro.disconnect(); window.removeEventListener("keydown", onKey); window.removeEventListener("popstate", onPop); app.destroy(); el.replaceChildren(); };
    }, [user, onSignOut]);

    return (
        <div className="mc-host mc-web" ref={host}>
            {error && <div className="auth-error mc-load-error" role="alert">Impossible de charger les données : {error}. L'API est-elle démarrée (php artisan serve) ?</div>}
        </div>
    );
}
