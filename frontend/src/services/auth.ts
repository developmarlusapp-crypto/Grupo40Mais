// PATH: src/services/auth.ts
import { apiFetch, normalizePhone } from "@/lib/api";

export type TokenResponse = { access_token: string; token_type: string };

export type RegisterPayload = {
    nome: string;
    telefone: string;
    email: string; // ✅ NOVO
    senha: string;
    idade: number;
    genero: "MASCULINO" | "FEMININO";
    cidade: string;
};

export type LoginPayload = { telefone: string; senha: string };

export type UserMeResponse = {
    id: number;
    nome: string;
    telefone: string;
    idade: number;
    genero: "MASCULINO" | "FEMININO";
    cidade: string;
    foto_url?: string | null;
    conta_ativa: number;
    role: "USER" | "ADMIN";
    created_at?: string | null;

    // ✅ NOVO (backend já pode devolver)
    email?: string | null;
};

export async function registerApi(payload: RegisterPayload) {
    const body = {
        ...payload,
        email: (payload.email || "").trim().toLowerCase(), // ✅ NOVO
        telefone: normalizePhone(payload.telefone),
    };

    return apiFetch<TokenResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
        auth: false,
    });
}

export async function loginApi(payload: LoginPayload) {
    const body = {
        ...payload,
        telefone: normalizePhone(payload.telefone),
    };
    return apiFetch<TokenResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
        auth: false,
    });
}

export async function meApi() {
    return apiFetch<UserMeResponse>("/auth/me", { method: "GET", auth: true });
}