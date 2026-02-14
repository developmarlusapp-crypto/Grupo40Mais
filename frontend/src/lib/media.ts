// PATH: src/lib/media.ts
import { API_URL } from "@/lib/api";

/**
 * Converte foto_url relativa (ex: /media/x.jpg) para URL absoluta no backend.
 * Se já for http/https, retorna como está.
 */
export function resolvePhotoUrl(photoUrl?: string | null) {
    if (!photoUrl) return "";
    const s = String(photoUrl).trim();
    if (!s) return "";
    if (s.startsWith("http://") || s.startsWith("https://")) return s;

    // garante base sem barra dupla
    const base = (API_URL || "").replace(/\/+$/, "");
    const path = s.startsWith("/") ? s : `/${s}`;
    return `${base}${path}`;
}
