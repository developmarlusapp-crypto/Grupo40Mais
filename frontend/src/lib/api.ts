// PATH: src/lib/api.ts
export const API_URL = import.meta.env.VITE_API_URL as string;

type ApiErrorPayload = { detail?: string } | string | null;

export class ApiError extends Error {
    status: number;
    detail: string;

    constructor(status: number, detail: string) {
        super(detail);
        this.status = status;
        this.detail = detail;
    }
}

function getToken() {
    return localStorage.getItem("g40_token");
}

export function normalizePhone(phone: string) {
    return (phone || "").replace(/\D/g, "");
}

export async function apiFetch<T>(
    path: string,
    init: RequestInit & { auth?: boolean } = { auth: true }
): Promise<T> {
    if (!API_URL) throw new Error("VITE_API_URL não configurado");

    const url = `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;

    const headers = new Headers(init.headers || {});
    headers.set("Content-Type", "application/json");

    const auth = init.auth !== false;
    if (auth) {
        const token = getToken();
        if (token) headers.set("Authorization", `Bearer ${token}`);
    }

    const res = await fetch(url, { ...init, headers });

    if (!res.ok) {
        let detail = `Erro ${res.status}`;
        try {
            const data: ApiErrorPayload = await res.json();
            if (typeof data === "string") detail = data;
            else if (data && typeof data === "object" && "detail" in data && data.detail) detail = String(data.detail);
        } catch {
            // ignore parse
        }

        // Comportamento padrão do app:
        // 401 -> desloga
        // 402 -> assinatura expirada (pra você tratar depois com uma tela / modal)
        if (res.status === 401) {
            localStorage.removeItem("g40_user");
            localStorage.removeItem("g40_token");
            localStorage.removeItem("g40_admin");
        }

        throw new ApiError(res.status, detail);
    }

    // Alguns endpoints podem retornar vazio (204)
    if (res.status === 204) return undefined as T;

    return (await res.json()) as T;
}
