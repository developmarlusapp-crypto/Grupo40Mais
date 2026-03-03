// PATH: src/services/chat.ts

import { apiFetch } from "@/lib/api";
import { apiFetchForm } from "@/lib/api"; // ✅ multipart

export type ReplyPreview = {
    id: number;
    sender_nome: string;
    content_snippet: string;
};

export type ReactionSummary = {
    emoji: string;
    count: number;
    reacted_by_me: boolean;
};

export type PublicMessage = {
    id: number;
    conversation_id: number;
    sender_user_id: number;
    sender_nome: string;

    sender_foto_url?: string | null;
    sender_idade?: number | null;
    sender_cidade?: string | null;

    content: string;
    created_at: string;

    reply_to_message_id?: number | null;
    reply_preview?: ReplyPreview | null;
    reactions?: ReactionSummary[];

    message_type?: "TEXT" | "AUDIO" | string;
    audio_url?: string | null;
    audio_duration_ms?: number | null;
};

export async function listPublicMessages(sinceId?: number, limit = 100) {
    const qs = new URLSearchParams();
    if (sinceId) qs.set("since_id", String(sinceId));
    qs.set("limit", String(limit));
    const q = qs.toString();

    return apiFetch<{ conversation_id: number; items: PublicMessage[] }>(
        `/chat/public/messages${q ? `?${q}` : ""}`,
        { method: "GET", auth: true }
    );
}

export async function sendPublicMessage(content: string, replyToMessageId?: number | null) {
    const body: any = { content };
    if (replyToMessageId) body.reply_to_message_id = replyToMessageId;

    return apiFetch<PublicMessage>("/chat/public/messages", {
        method: "POST",
        body: JSON.stringify(body),
        auth: true,
    });
}

// ✅ NOVO: upload de áudio no público (multipart)
export async function uploadPublicAudio(file: File, durationMs?: number | null) {
    const form = new FormData();
    form.append("file", file);

    if (durationMs != null) {
        form.append("duration_ms", String(durationMs));
    }

    return apiFetchForm<PublicMessage>(`/chat/public/audios`, form, {
        method: "POST",
        auth: true,
    });
}

// -------- Private --------

export type PrivateInvite = {
    id: number;
    from_user_id: number;
    to_user_id: number;
    status: "PENDING" | "ACCEPTED" | "IGNORED";
    conversation_id: number | null;
    created_at: string;
    responded_at: string | null;

    from_user_nome?: string | null;
    from_user_foto_url?: string | null;
    from_user_idade?: number | null;
    from_user_cidade?: string | null;
};

export async function createInvite(toUserId: number) {
    return apiFetch<PrivateInvite>("/chat/private/invite", {
        method: "POST",
        body: JSON.stringify({ to_user_id: toUserId }),
        auth: true,
    });
}

export async function listInvites() {
    return apiFetch<{
        received_pending: PrivateInvite[];
        sent_pending: PrivateInvite[];
    }>("/chat/private/invites", { method: "GET", auth: true });
}

export async function respondInvite(inviteId: number, action: "ACCEPT" | "IGNORE") {
    return apiFetch<PrivateInvite>(`/chat/private/invite/${inviteId}/respond`, {
        method: "POST",
        body: JSON.stringify({ action }),
        auth: true,
    });
}

export type PrivateConversationItem = {
    conversation_id: number;
    other_user_id: number;
    other_user_nome: string;

    other_user_foto_url?: string | null;
    other_user_idade?: number | null;
    other_user_cidade?: string | null;
};

export async function listPrivateConversations() {
    return apiFetch<{ items: PrivateConversationItem[] }>(
        "/chat/private/conversations",
        { method: "GET", auth: true }
    );
}

/**
 * ✅ flexível:
 * Alguns backends retornam "image_url", outros "media_url".
 * Vamos aceitar ambos sem quebrar.
 *
 * ✅ agora também suporta áudio:
 * message_type, audio_url, audio_duration_ms
 */
export type PrivateMessage = {
    id: number;
    conversation_id: number;
    sender_user_id: number;
    sender_nome: string;

    sender_foto_url?: string | null;
    sender_idade?: number | null;
    sender_cidade?: number | null;

    content: string;
    created_at: string;

    reply_to_message_id?: number | null;
    reply_preview?: ReplyPreview | null;
    reactions?: ReactionSummary[];

    // ✅ imagens (um desses pode existir)
    image_url?: string | null;
    media_url?: string | null;

    // ✅ NOVO: mídia / tipo
    message_type?: "TEXT" | "IMAGE" | "AUDIO" | string;

    // ✅ NOVO: áudio
    audio_url?: string | null;
    audio_duration_ms?: number | null;
};

export async function listPrivateMessages(conversationId: number, sinceId?: number, limit = 100) {
    const qs = new URLSearchParams();
    if (sinceId) qs.set("since_id", String(sinceId));
    qs.set("limit", String(limit));
    const q = qs.toString();

    return apiFetch<{ conversation_id: number; items: PrivateMessage[] }>(
        `/chat/private/${conversationId}/messages${q ? `?${q}` : ""}`,
        { method: "GET", auth: true }
    );
}

export async function sendPrivateMessage(
    conversationId: number,
    content: string,
    replyToMessageId?: number | null
) {
    const body: any = { content };
    if (replyToMessageId) body.reply_to_message_id = replyToMessageId;

    return apiFetch<PrivateMessage>(`/chat/private/${conversationId}/messages`, {
        method: "POST",
        body: JSON.stringify(body),
        auth: true,
    });
}

/**
 * ✅ upload de imagem no privado (multipart)
 */
export async function uploadPrivateImage(conversationId: number, file: File) {
    const form = new FormData();
    form.append("file", file);

    return apiFetchForm<PrivateMessage>(`/chat/private/${conversationId}/images`, form, {
        method: "POST",
        auth: true,
    });
}

/**
 * ✅ upload de áudio no privado (multipart)
 */
export async function uploadPrivateAudio(
    conversationId: number,
    file: File,
    durationMs?: number | null
) {
    const form = new FormData();
    form.append("file", file);

    if (durationMs != null) {
        form.append("duration_ms", String(durationMs));
    }

    return apiFetchForm<PrivateMessage>(`/chat/private/${conversationId}/audios`, form, {
        method: "POST",
        auth: true,
    });
}

// -------- Suggestions --------

export type ChatSuggestion = {
    id: number;
    text: string;
};

export async function listPublicSuggestions() {
    return apiFetch<ChatSuggestion[]>("/chat/public/suggestions", {
        method: "GET",
        auth: true,
    });
}

export async function listPrivateSuggestions() {
    return apiFetch<ChatSuggestion[]>("/chat/private/suggestions", {
        method: "GET",
        auth: true,
    });
}

// -------- Reactions --------

export async function reactPublicMessage(messageId: number, emoji: string) {
    return apiFetch(`/chat/public/messages/${messageId}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
        auth: true,
    });
}

export async function reactPrivateMessage(conversationId: number, messageId: number, emoji: string) {
    return apiFetch(`/chat/private/${conversationId}/messages/${messageId}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
        auth: true,
    });
}

/**
 * ✅ enviar mensagem com imagem (texto + imagem em 1 mensagem)
 * POST /chat/private/{conversationId}/messages-multipart
 */
export async function sendPrivateMessageMultipart(
    conversationId: number,
    content: string,
    file?: File | null,
    replyToMessageId?: number | null
) {
    const form = new FormData();
    form.append("content", content ?? "");

    if (replyToMessageId != null) {
        form.append("reply_to_message_id", String(replyToMessageId));
    }

    if (file) {
        form.append("file", file);
    }

    return apiFetchForm<PrivateMessage>(`/chat/private/${conversationId}/messages-multipart`, form, {
        method: "POST",
        auth: true,
    });
}