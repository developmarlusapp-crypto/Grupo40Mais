// PATH: src/services/admin.ts

import { apiFetch } from "@/lib/api";

// USERS
export type AdminUser = {
    id: number;
    nome: string;
    telefone: string;
    idade: number;
    genero: string;
    cidade: string;
    conta_ativa: number;
    role: "USER" | "ADMIN";
    created_at?: string | null;
};

export type AdminUsersListResponse = {
    items: AdminUser[];
    total?: number;
    has_more?: boolean;
};

export type AdminUsersStatsResponse = {
    total: number;
    ativos: number;

    // ✅ novo (preferido)
    inativos?: number;

    // ✅ compat antigo
    pausados?: number;

    deletados: number;
};

export async function adminListUsers(q?: string, limit = 50, offset = 0) {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    qs.set("limit", String(limit));
    qs.set("offset", String(offset));
    const s = qs.toString();
    return apiFetch<AdminUsersListResponse>(`/admin/users${s ? `?${s}` : ""}`, { method: "GET", auth: true });
}

export async function adminUsersStats() {
    return apiFetch<AdminUsersStatsResponse>(`/admin/users/stats`, { method: "GET", auth: true });
}

export async function adminUpdateUser(userId: number, payload: { conta_ativa?: number; role?: "USER" | "ADMIN" }) {
    return apiFetch<AdminUser>(`/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
        auth: true,
    });
}

export async function adminSoftDeleteUser(userId: number) {
    return apiFetch(`/admin/users/${userId}`, { method: "DELETE", auth: true });
}

// REPORTS
export type AdminReportUserMini = {
    id: number;
    nome: string;
    telefone: string;
};

export type AdminReport = {
    id: number;

    reporter_user_id: number;
    target_user_id: number;

    reporter?: AdminReportUserMini | null;
    target?: AdminReportUserMini | null;

    reason: string;
    details: string | null;
    context: string;
    conversation_id: number | null;
    status: "OPEN" | "RESOLVED" | "IGNORED";

    created_at: string;
};

export type AdminReportsListResponse = {
    items: AdminReport[];
    total?: number;
    has_more?: boolean;
};

export async function adminListReports(status?: "OPEN" | "RESOLVED" | "IGNORED", limit = 100, offset = 0) {
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    qs.set("limit", String(limit));
    qs.set("offset", String(offset));
    const s = qs.toString();
    return apiFetch<AdminReportsListResponse>(`/admin/reports${s ? `?${s}` : ""}`, { method: "GET", auth: true });
}

export async function adminUpdateReport(reportId: number, status: "RESOLVED" | "IGNORED") {
    return apiFetch<AdminReport>(`/admin/reports/${reportId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
        auth: true,
    });
}

// SUBSCRIPTIONS
export async function adminRenewSubscription(payload: { user_id: number; days: number; price_cents?: number; plan_name?: string }) {
    return apiFetch(`/admin/subscriptions/renew`, {
        method: "POST",
        body: JSON.stringify(payload),
        auth: true,
    });
}

// SETTINGS (TRIAL)
export async function adminGetTrialSettings() {
    return apiFetch<{ trial_enabled: number; trial_days: number }>(`/admin/settings/trial`, { method: "GET", auth: true });
}

export async function adminUpdateTrialSettings(payload: { trial_enabled: number; trial_days: number }) {
    return apiFetch<{ trial_enabled: number; trial_days: number }>(`/admin/settings/trial`, {
        method: "PUT",
        body: JSON.stringify(payload),
        auth: true,
    });
}