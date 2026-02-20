// PATH: src/services/users.ts
import { apiFetch } from "@/lib/api";

export type MemberCard = {
    id: number;
    nome: string;
    idade: number;
    genero: "MASCULINO" | "FEMININO";
    cidade: string;
    foto_url?: string | null;
};

export type MembersBrowseResponse = {
    items: MemberCard[];
    total: number;
    has_more: boolean;
};

export async function browseMembers(params: {
    genero?: "MASCULINO" | "FEMININO";
    limit?: number;
    offset?: number;
}) {
    const qs = new URLSearchParams();
    if (params.genero) qs.set("genero", params.genero);
    qs.set("limit", String(params.limit ?? 24));
    qs.set("offset", String(params.offset ?? 0));
    const q = qs.toString();

    return apiFetch<MembersBrowseResponse>(`/users/browse?${q}`, {
        method: "GET",
        auth: true,
    });
}

export type LatestUser = {
    id: number;
    nome: string;
    idade?: number | null;
    cidade?: string | null;
    foto_url?: string | null;
    created_at?: string | null;
};

export async function getLatestUser() {
    return apiFetch<LatestUser | null>(`/users/latest`, {
        method: "GET",
        auth: true,
    });
}