// PATH: src/services/moderation.ts
import { apiFetch } from "@/lib/api";

export async function blockUser(targetUserId: number) {
    return apiFetch(`/blocks/${targetUserId}`, { method: "POST", auth: true });
}

export async function unblockUser(targetUserId: number) {
    return apiFetch(`/blocks/${targetUserId}`, { method: "DELETE", auth: true });
}

export async function listBlocks() {
    return apiFetch<{ items: Array<{ id: number; blocker_user_id: number; blocked_user_id: number; created_at: string }> }>(
        "/blocks",
        { method: "GET", auth: true }
    );
}

export async function createReport(payload: {
    target_user_id: number;
    reason: string;
    details?: string | null;
    context: "PUBLIC_CHAT" | "PRIVATE_CHAT" | "PROFILE";
    conversation_id?: number | null;
}) {
    return apiFetch("/reports", {
        method: "POST",
        body: JSON.stringify(payload),
        auth: true,
    });
}

export async function myReports() {
    return apiFetch<{ items: any[] }>("/reports/mine", { method: "GET", auth: true });
}
