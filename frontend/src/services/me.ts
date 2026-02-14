// PATH: src/services/me.ts
import { apiFetch } from "@/lib/api";

export type MeUpdatePayload = {
    nome?: string;
    telefone?: string; // pode vir formatado; backend normaliza
    idade?: number;
    genero?: "MASCULINO" | "FEMININO";

    cidade?: string;
    conta_ativa?: number; // 0/1
    foto_base64?: string; // dataURL
};

export type MeUpdateResponse = {
    ok: boolean;

    nome?: string | null;
    telefone?: string | null;
    idade?: number | null;
    genero?: string | null;

    foto_url?: string | null;
    cidade?: string | null;
    conta_ativa?: number | null;
};

export async function updateMeProfileApi(payload: MeUpdatePayload) {
    return apiFetch<MeUpdateResponse>("/me/profile", {
        method: "PATCH",
        body: JSON.stringify(payload),
        auth: true,
    });
}
