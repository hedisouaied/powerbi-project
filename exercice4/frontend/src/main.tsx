import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo/wdth.css";
import "./auth.css";
import { api, getToken, setToken, setUnauthorizedHandler, User } from "./api";
import { ActivatePage, AuthPage } from "./AuthPage";

// Four parts share this build: the public website (/, /fonctionnalites, /tarifs, /blog…), the sign-up and payment (/inscription/...), the company app
// (/app/...) and the back office (/admin/...).
// Each one loads only its own code.
const Site = lazy(() => import("./site/Site").then(m => ({ default: m.Site })));
const Signup = lazy(() => import("./Signup").then(m => ({ default: m.Signup })));
const CheckoutPage = lazy(() => import("./Signup").then(m => ({ default: m.CheckoutPage })));
const CheckoutReturn = lazy(() => import("./Signup").then(m => ({ default: m.CheckoutReturn })));
const BackOffice = lazy(() => import("./BackOffice").then(m => ({ default: m.BackOffice })));
const Dashboard = lazy(() => import("./Dashboard").then(m => ({ default: m.Dashboard })));

// Charts draw their text on a canvas: load the font before the first one is drawn.
void document.fonts?.load("12px 'Archivo Variable'");

const Loading = (): React.ReactElement => <div className="auth-loading"><div className="auth-spinner" aria-label="Chargement" /></div>;

function CompanyApp(): React.ReactElement {
    const [user, setUser] = useState<User | null>(null);
    const [checking, setChecking] = useState<boolean>(!!getToken());

    const signOut = useCallback(async () => {
        try { await api("/auth/logout", { method: "POST" }); } catch { /* token already gone */ }
        setToken(null); setUser(null);
    }, []);

    useEffect(() => {
        setUnauthorizedHandler(() => setUser(null));
        if (!getToken()) { return; }
        api<{ user: User }>("/auth/me").then(r => setUser(r.user)).catch(() => setToken(null)).finally(() => setChecking(false));
    }, []);

    const signedIn = (u: User, token: string): void => { setToken(token); setUser(u); };
    if (window.location.pathname.startsWith("/app/activer")) {
        return <ActivatePage onSignedIn={(u, token) => { window.history.replaceState(null, "", "/app/"); signedIn(u, token); }} />;
    }
    if (checking) { return <Loading />; }
    if (!user) { return <AuthPage onSignedIn={signedIn} />; }
    return <Suspense fallback={<Loading />}><Dashboard user={user} onSignOut={signOut} /></Suspense>;
}

function Root(): React.ReactElement {
    const path = window.location.pathname;
    if (path.startsWith("/admin")) { return <Suspense fallback={<Loading />}><BackOffice /></Suspense>; }
    if (path.startsWith("/app")) { return <CompanyApp />; }
    const pay = path.match(/^\/inscription\/paiement\/([A-Za-z0-9]+)/);
    if (pay) { return <Suspense fallback={<Loading />}><CheckoutPage reference={pay[1]} /></Suspense>; }
    if (path.startsWith("/inscription/retour")) { return <Suspense fallback={<Loading />}><CheckoutReturn /></Suspense>; }
    if (path.startsWith("/inscription")) { return <Suspense fallback={<Loading />}><Signup /></Suspense>; }
    return <Suspense fallback={<Loading />}><Site /></Suspense>;
}

createRoot(document.getElementById("root") as HTMLElement).render(<Root />);
