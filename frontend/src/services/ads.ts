// PATH: src/services/ads.ts
import { apiFetch } from "@/lib/api";

export type PlacementKey =
    | "APP_HOME_TOP"
    | "APP_HOME_BOTTOM"
    | "APP_MEMBERS_TOP"
    | "APP_MESSAGES_TOP"
    | "APP_SAFETY_TOP"
    | "APP_PROFILE_TOP"      // ✅ NOVO
    | "APP_PROFILE_MID"      // ✅ NOVO
    | "APP_PROFILE_BOTTOM"
    | "APP_CHAT_GERAL_TOP"
    | "APP_CONVERSATION_TOP";

export type AdminAd = {
    id: number;
    name: string;
    provider?: string | null;
    script_html: string;
    active: number;
    notes?: string | null;
    placements?: PlacementKey[];
};

export async function adminListAds() {
    return apiFetch<AdminAd[]>("/admin/ads");
}

export async function adminCreateAd(payload: any) {
    return apiFetch<AdminAd>("/admin/ads", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function adminUpdateAd(id: number, payload: any) {
    return apiFetch<AdminAd>(`/admin/ads/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
    });
}

export async function adminDeleteAd(id: number) {
    return apiFetch(`/admin/ads/${id}`, { method: "DELETE" });
}

export async function publicGetAds(placement: PlacementKey) {
    return apiFetch(`/ads/public?placement=${placement}`);
}