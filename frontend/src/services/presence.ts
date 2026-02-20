// PATH: src/services/presence.ts
import { apiFetch } from "@/lib/api";

export type PresenceItem = {
    id: number;
    online: boolean;
    last_seen_at?: string | null;
};

export type PresenceUsersResponse = { items: PresenceItem[] };

/**
 * Atualiza last_seen_at do usuário logado.
 * Backend: POST /presence/ping
 */
export async function presencePing() {
    return apiFetch("/presence/ping", { method: "POST", auth: true });
}

/**
 * Busca presença para uma lista de ids.
 * Backend: GET /presence/users?ids=1,2,3
 */
export async function presenceUsers(ids: number[]) {
    const clean = (ids || [])
        .map((x) => Number(x))
        .filter((n) => Number.isFinite(n) && n > 0);

    if (!clean.length) return { items: [] as PresenceItem[] };

    const qs = clean.join(",");
    const res = await apiFetch<PresenceUsersResponse>(
        `/presence/users?ids=${encodeURIComponent(qs)}`,
        { method: "GET", auth: true }
    );

    // garantia
    if (!res?.items || !Array.isArray(res.items)) return { items: [] as PresenceItem[] };
    return res;
}