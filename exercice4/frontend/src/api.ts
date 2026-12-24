/**
 * Minimal client for the Laravel API. Two separate bearer tokens (Sanctum), kept in localStorage:
 * the company app's ("mc.token") and the Mission Control back office's ("mc.platform.token").
 */
const TOKEN_KEY = "mc.token", PLATFORM_KEY = "mc.platform.token";

export interface Company { id: number; name: string; currency: string }
export interface User { id: number; name: string; email: string; role: string; company: Company; employee_id?: string | null; email_reminders?: boolean }
export class ApiError extends Error {
    constructor(public status: number, message: string, public fields: Record<string, string[]> = {}) { super(message); }
}
interface Init { method?: string; body?: unknown }

const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, t: string | null): void => { try { if (t) { localStorage.setItem(key, t); } else { localStorage.removeItem(key); } } catch { /* private mode */ } };
export function getToken(): string | null { return read(TOKEN_KEY); }
export function setToken(t: string | null): void { write(TOKEN_KEY, t); }
export function getPlatformToken(): string | null { return read(PLATFORM_KEY); }
export function setPlatformToken(t: string | null): void { write(PLATFORM_KEY, t); }

let onUnauthorized: () => void = () => undefined;
export function setUnauthorizedHandler(fn: () => void): void { onUnauthorized = fn; }
let onPlatformUnauthorized: () => void = () => undefined;
export function setPlatformUnauthorizedHandler(fn: () => void): void { onPlatformUnauthorized = fn; }

async function call<T>(path: string, init: Init, token: string | null): Promise<{ status: number; data: T }> {
    const res = await fetch(`/api${path}`, {
        method: init.method ?? "GET",
        headers: { Accept: "application/json", ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const fields = (data?.errors ?? {}) as Record<string, string[]>;
        const message = res.status === 429 ? "Trop de tentatives : attendez un peu puis réessayez." : data?.message ?? `La requête a échoué (${res.status})`;
        throw new ApiError(res.status, message, fields);
    }
    return { status: res.status, data: data as T };
}

/** The company app's API (also the public routes: sign-in, activation, subscription form). */
export async function api<T>(path: string, init: Init = {}): Promise<T> {
    const token = getToken();
    try { return (await call<T>(path, init, token)).data; }
    catch (e) { if ((e as ApiError).status === 401 && token) { setToken(null); onUnauthorized(); } throw e; }
}

/** The back office API (/api/admin/...), with the platform token. */
export async function platformApi<T>(path: string, init: Init = {}): Promise<T> {
    const token = getPlatformToken();
    try { return (await call<T>(`/admin${path}`, init, token)).data; }
    catch (e) { if ((e as ApiError).status === 401 && token) { setPlatformToken(null); onPlatformUnauthorized(); } throw e; }
}

/** First message of each invalid field, plus a "form" message when the error is not about one field. */
export function fieldErrors(err: unknown): Record<string, string> {
    const ae = err as ApiError; const f: Record<string, string> = {};
    Object.entries(ae.fields ?? {}).forEach(([k, v]) => { f[k] = v[0]; });
    if (!Object.keys(f).length) { f.form = ae.message ?? "Une erreur est survenue."; }
    return f;
}
