"use strict";

/**
 * Web app only: what the Laravel API tells the dashboard about its tables (GET /api/schema) and the API client the
 * data management and user screens use. Set on App by the React shell (Dashboard.tsx); null inside Power BI.
 */

export interface SchemaColumn { name: string; type: string; enum: string[]; ref: { table: string; column: string } | null }
export interface SchemaTable {
    label: string; primaryKey: string; minimumRole: string | null;
    /** Role needed to delete (can be higher than minimumRole), and whether the user may only touch the rows they wrote. */
    deleteRole: string | null; ownRowsOnly: boolean;
    can: { create: boolean; update: boolean; delete: boolean };
    columns: SchemaColumn[];
}
export interface Schema { role: string; roles: Array<{ value: string; label: string }>; tables: Record<string, SchemaTable> }
/** Accounts behind the comments written in the web app (GET /api/feeds), by comment id. */
export type CommentAuthors = Record<string, { name: string; mine: boolean }>;
export type ApiClient = <T>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;
