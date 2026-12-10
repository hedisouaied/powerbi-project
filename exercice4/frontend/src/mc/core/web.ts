"use strict";

/**
 * Web app only: what the Laravel API tells the dashboard about its tables (GET /api/schema) and the API client the
 * data management and user screens use. Set on App by the React shell (Dashboard.tsx); null inside Power BI.
 */

export interface SchemaColumn { name: string; type: string; enum: string[]; ref: { table: string; column: string } | null }
export interface SchemaTable {
    label: string; primaryKey: string; minimumRole: string | null;
    can: { create: boolean; update: boolean; delete: boolean };
    columns: SchemaColumn[];
}
export interface Schema { role: string; roles: Array<{ value: string; label: string }>; tables: Record<string, SchemaTable> }
export type ApiClient = <T>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;
