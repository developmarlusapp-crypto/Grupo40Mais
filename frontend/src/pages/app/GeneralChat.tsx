// PATH: src/pages/app/GeneralChat.tsx

import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, ArrowDown, CornerUpLeft, Mic, Square, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import UserProfileModal from "@/components/UserProfileModal";
import SafetyBanner from "@/components/SafetyBanner";
import { useToast } from "@/hooks/use-toast";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import {
  listPublicMessages,
  sendPublicMessage,
  reactPublicMessage,
  uploadPublicAudio,
  type PublicMessage,
} from "@/services/chat";
import { blockUser, unblockUser, listBlocks, createReport } from "@/services/moderation";
import { createInvite } from "@/services/chat";
import { ApiError } from "@/lib/api";
import { upsertUserCache, getUserFromCache } from "@/lib/userCache";
import { resolvePhotoUrl } from "@/lib/media";
import { usePresence } from "@/hooks/usePresenceUsers";
import { usePresencePing } from "@/hooks/usePresencePing";
import ChatSuggestions from "@/components/ChatSuggestions";
import MessageReactions from "@/components/MessageReactions";
import EmojiPicker from "@/components/EmojiPicker";

type ReplyPreviewUI = {
  id: string;
  senderName: string;
  snippet: string;
};

type ChatMessageUI = {
  id: string;
  userId: string;
  userName: string;
  userAge: number;
  userCity: string;
  userPhoto: string;
  text: string;
  timestamp: string;

  // ✅ REPLY/REACTIONS
  replyToMessageId?: string | null;
  replyPreview?: ReplyPreviewUI | null;
  reactions?: { emoji: string; count: number; reacted_by_me: boolean }[];

  // ✅ NOVO: áudio (igual privado)
  audioUrl?: string | null;
  audioDurationMs?: number | null;
  messageType?: string | null;
};

function toUi(m: PublicMessage): ChatMessageUI {
  const cached = getUserFromCache(String(m.sender_user_id));

  const rawPhoto = m.sender_foto_url || cached?.photo || "";
  const photo = resolvePhotoUrl(rawPhoto) || FALLBACK_AVATAR;

  const age = (m.sender_idade ?? cached?.age ?? 0) || 0;
  const city = (m.sender_cidade ?? cached?.city ?? "—") || "—";

  upsertUserCache({
    id: String(m.sender_user_id),
    name: m.sender_nome,
    photo: m.sender_foto_url || cached?.photo,
    age: m.sender_idade ?? cached?.age,
    city: m.sender_cidade ?? cached?.city,
  });

  return {
    id: String(m.id),
    userId: String(m.sender_user_id),
    userName: m.sender_nome,
    userAge: age,
    userCity: city,
    userPhoto: photo,
    text: m.content,
    timestamp: m.created_at,

    replyToMessageId: m.reply_to_message_id ? String(m.reply_to_message_id) : null,
    replyPreview: m.reply_preview
      ? {
        id: String(m.reply_preview.id),
        senderName: m.reply_preview.sender_nome,
        snippet: m.reply_preview.content_snippet,
      }
      : null,
    reactions: m.reactions || [],

    // ✅ áudio
    audioUrl: (m as any).audio_url || null,
    audioDurationMs: (m as any).audio_duration_ms ?? null,
    messageType: (m as any).message_type || null,
  };
}

function formatTime(ts: string) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

const MAX_MESSAGES = 80;

// ✅ ajuste fino (altura do menu fixo de baixo + altura do composer)
const BOTTOM_NAV_PX = 72;
const COMPOSER_PX = 64;
const GAP_PX = 12;

// ✅ altura do card de resposta
const REPLY_BAR_PX = 72;

// ✅ altura do banner do topo
const TOP_FALLBACK_PX = 72;

const GeneralChat = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [emojiOpen, setEmojiOpen] = useState(false);

  const [messages, setMessages] = useState<ChatMessageUI[]>([]);
  const [text, setText] = useState("");
  const [hasSentFirstMessage, setHasSentFirstMessage] = useState(false);
  const [selectedUser, setSelectedUser] = useState<ChatMessageUI | null>(null);
  const [blockedIds, setBlockedIds] = useState<Set<number>>(new Set());

  // ✅ reply state
  const [replyingTo, setReplyingTo] = useState<ChatMessageUI | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const topRef = useRef<HTMLDivElement>(null);
  const [topPx, setTopPx] = useState(TOP_FALLBACK_PX);

  const lastIdRef = useRef<number>(0);

  const stickToBottomRef = useRef(true);
  const [showScrollDown, setShowScrollDown] = useState(false);

  // ✅ garante scroll inicial após render
  const didInitialScrollRef = useRef(false);

  // ✅ ID do usuário logado normalizado
  const myId = useMemo(() => (user?.id != null ? String(user.id) : ""), [user?.id]);

  useEffect(() => {
    if (!myId) return;
    const saved = localStorage.getItem(`g40_sent_public_${myId}`) === "1";
    if (saved) setHasSentFirstMessage(true);
  }, [myId]);

  // ✅ ping do logado
  usePresencePing(60_000);

  // ✅ IDs visíveis
  const visibleUserIds = useMemo(() => {
    const s = new Set<number>();
    for (const m of messages) {
      const id = Number(m.userId);
      if (Number.isFinite(id) && id > 0) s.add(id);
    }
    if (myId) s.add(Number(myId));
    return Array.from(s);
  }, [messages, myId]);

  // ✅ presence só desses ids
  const { isOnline } = usePresence(visibleUserIds, 90_000);

  const selectedIsBlocked = useMemo(() => {
    if (!selectedUser) return false;
    return blockedIds.has(Number(selectedUser.userId));
  }, [selectedUser, blockedIds]);

  const loadBlocks = async () => {
    try {
      const res = await listBlocks();
      const set = new Set<number>((res.items || []).map((x) => x.blocked_user_id));
      setBlockedIds(set);
    } catch {
      // silencioso
    }
  };

  const enrichMine = (ui: ChatMessageUI[]) => {
    return ui.map((x) => {
      if (x.userId === myId && user) {
        upsertUserCache({ id: myId, name: user.name, photo: user.photo, age: user.age, city: user.city });
        const myPhoto = resolvePhotoUrl(user.photo) || FALLBACK_AVATAR;
        return { ...x, userAge: user.age, userCity: user.city, userPhoto: myPhoto, userName: user.name };
      }
      return x;
    });
  };

  const applyReactionToggle = (prev: any[], messageId: string, emoji: string) => {
    return prev.map((m) => {
      if (m.id !== messageId) return m;

      const list = [...(m.reactions || [])];

      const mineIdx = list.findIndex((r) => r.reacted_by_me);
      if (mineIdx !== -1 && list[mineIdx].emoji !== emoji) {
        const cur = list[mineIdx];
        const nextCount = Math.max(0, (cur.count || 0) - 1);
        if (nextCount === 0) list.splice(mineIdx, 1);
        else list[mineIdx] = { ...cur, count: nextCount, reacted_by_me: false };
      }

      const idx = list.findIndex((r) => r.emoji === emoji);

      if (idx === -1) {
        list.push({ emoji, count: 1, reacted_by_me: true });
      } else {
        const cur = list[idx];
        if (cur.reacted_by_me) {
          const nextCount = Math.max(0, (cur.count || 0) - 1);
          if (nextCount === 0) list.splice(idx, 1);
          else list[idx] = { ...cur, count: nextCount, reacted_by_me: false };
        } else {
          list[idx] = { ...cur, count: (cur.count || 0) + 1, reacted_by_me: true };
        }
      }

      return { ...m, reactions: list };
    });
  };

  const onReactMessage = async (messageId: string, emoji: string) => {
    if (!user) return;

    setMessages((prev) => applyReactionToggle(prev, messageId, emoji));

    try {
      await reactPublicMessage(Number(messageId), emoji);
    } catch (e) {
      setMessages((prev) => applyReactionToggle(prev, messageId, emoji));
      const msg = e instanceof ApiError ? e.detail : "Falha ao reagir";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const mergeAppendUniqueTrim = (prev: ChatMessageUI[], incoming: ChatMessageUI[]) => {
    if (!incoming.length) return prev;

    const seen = new Set(prev.map((m) => m.id));
    const add = incoming.filter((m) => !seen.has(m.id));
    if (!add.length) return prev;

    const merged = [...prev, ...add];
    return merged.length > MAX_MESSAGES ? merged.slice(merged.length - MAX_MESSAGES) : merged;
  };

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior });
    });
  };

  const startReply = (msg: ChatMessageUI) => {
    setReplyingTo(msg);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  // ✅ mede a altura real do banner do topo
  useEffect(() => {
    const el = topRef.current;
    if (!el) return;

    const apply = () => {
      const h = el.getBoundingClientRect().height;
      setTopPx(Math.max(0, Math.ceil(h || 0)));
    };

    apply();

    const ro = new ResizeObserver(() => apply());
    ro.observe(el);

    const raf1 = requestAnimationFrame(apply);
    const raf2 = requestAnimationFrame(apply);

    window.addEventListener("resize", apply);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.removeEventListener("resize", apply);
    };
  }, []);

  // ✅ controla stick-to-bottom + mostra setinha quando subir
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;

    const onScroll = () => {
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      const nearBottom = distanceFromBottom < 140;
      stickToBottomRef.current = nearBottom;
      setShowScrollDown(!nearBottom);
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // ✅ initial load
  useEffect(() => {
    if (!user || !myId) return;

    (async () => {
      try {
        await loadBlocks();

        const res = await listPublicMessages(undefined, MAX_MESSAGES);
        const uiAll = enrichMine(res.items.map(toUi));
        const ui = uiAll.length > MAX_MESSAGES ? uiAll.slice(uiAll.length - MAX_MESSAGES) : uiAll;

        setMessages(ui);

        // ✅ só marca como "já enviei" se existir mensagem do usuário logado
        const iSentAlready = ui.some((m) => m.userId === myId && (!!m.text?.trim() || !!m.audioUrl));
        setHasSentFirstMessage(iSentAlready);

        if (iSentAlready) localStorage.setItem(`g40_sent_public_${myId}`, "1");

        const maxId = res.items.reduce((acc, it) => Math.max(acc, it.id), 0);
        lastIdRef.current = maxId;
      } catch {
        toast({ title: "Erro ao carregar mensagens", variant: "destructive" });
      }
    })();
  }, [toast, user, myId]);

  // ✅ scroll inicial
  useEffect(() => {
    if (didInitialScrollRef.current) return;
    if (messages.length === 0) return;

    didInitialScrollRef.current = true;

    stickToBottomRef.current = true;
    setShowScrollDown(false);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scrollToBottom("auto");
      });
    });
  }, [messages.length]);

  // ✅ polling mensagens novas
  useEffect(() => {
    let alive = true;

    async function tick() {
      if (!alive) return;

      // ✅ só faz polling se a aba estiver visível
      if (document.visibilityState !== "visible") return;

      try {
        const since = lastIdRef.current || undefined;
        const res = await listPublicMessages(since, 200);
        if (!res.items.length) return;

        const ui = enrichMine(res.items.map(toUi));
        setMessages((prev) => mergeAppendUniqueTrim(prev, ui));

        const maxId = res.items.reduce((acc, it) => Math.max(acc, it.id), lastIdRef.current);
        lastIdRef.current = maxId;

        if (stickToBottomRef.current) scrollToBottom("smooth");
      } catch {
        // ignore
      }
    }

    tick();

    const interval = setInterval(tick, 10_000);

    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      alive = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [user]);

  // polling bloqueios
  useEffect(() => {
    loadBlocks();

    const onVis = () => {
      if (document.visibilityState === "visible") loadBlocks();
    };

    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // ============================
  // ✅ ÁUDIO (igual ao privado)
  // ============================
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const recordingMsRef = useRef(0);
  const [isSendingAudio, setIsSendingAudio] = useState(false);

  const [pendingAudio, setPendingAudio] = useState<File | null>(null);
  const [pendingAudioUrl, setPendingAudioUrl] = useState<string>("");
  const [pendingAudioMs, setPendingAudioMs] = useState<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!pendingAudio) {
      setPendingAudioUrl("");
      setPendingAudioMs(0);
      return;
    }
    const url = URL.createObjectURL(pendingAudio);
    setPendingAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pendingAudio]);

  const cleanupRecorder = () => {
    try {
      if (recTimerRef.current) {
        window.clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      setRecordingMs(0);
      recordingMsRef.current = 0;
    } catch {
      // ignore
    }

    try {
      mediaStreamRef.current?.getTracks()?.forEach((t) => t.stop());
    } catch {
      // ignore
    }

    mediaRecorderRef.current = null;
    mediaStreamRef.current = null;
    chunksRef.current = [];
    setIsRecording(false);
  };

  useEffect(() => {
    return () => {
      cleanupRecorder();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRecording = async () => {
    if (isSendingAudio) return;

    if (!(window as any).MediaRecorder) {
      toast({
        title: "Seu navegador não suporta gravação de áudio aqui (Safari/iPhone).",
        variant: "destructive",
      });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      toast({ title: "Seu navegador não suporta gravação de áudio.", variant: "destructive" });
      return;
    }

    if (pendingAudio) {
      toast({ title: "Envie ou cancele o áudio pendente antes de gravar outro.", variant: "destructive" });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const canCheck = typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function";
      const mime = canCheck && MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : canCheck && MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";

      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const finalType = mime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalType });
        chunksRef.current = [];

        if (!blob || blob.size < 800) {
          cleanupRecorder();
          return;
        }

        const ext = finalType.includes("webm") ? "webm" : "bin";
        const file = new File([blob], `audio_${Date.now()}.${ext}`, { type: finalType });

        setPendingAudio(file);
        setPendingAudioMs(recordingMsRef.current);

        cleanupRecorder();
      };

      recorder.start();
      setIsRecording(true);
      setRecordingMs(0);
      recordingMsRef.current = 0;

      recTimerRef.current = window.setInterval(() => {
        setRecordingMs((ms) => {
          const next = ms + 250;
          recordingMsRef.current = next;
          return next;
        });
      }, 250);
    } catch {
      toast({ title: "Permissão do microfone negada.", variant: "destructive" });
      cleanupRecorder();
    }
  };

  const stopRecording = () => {
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      } else {
        cleanupRecorder();
      }
    } catch {
      cleanupRecorder();
    }
  };

  const formatDuration = (ms?: number | null) => {
    if (!ms || ms <= 0) return null;
    const totalSec = Math.round(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const sendPendingAudio = async () => {
    if (!pendingAudio || !user) return;

    setIsSendingAudio(true);
    try {
      const sent = await uploadPublicAudio(pendingAudio, pendingAudioMs);
      const ui = toUi(sent);

      ui.userAge = user.age;
      ui.userCity = user.city;
      ui.userPhoto = resolvePhotoUrl(user.photo) || FALLBACK_AVATAR;
      ui.userName = user.name;

      setMessages((prev) => mergeAppendUniqueTrim(prev, [ui]));
      setHasSentFirstMessage(true);
      localStorage.setItem(`g40_sent_public_${myId}`, "1");
      lastIdRef.current = Math.max(lastIdRef.current, sent.id);

      setPendingAudio(null);

      stickToBottomRef.current = true;
      setShowScrollDown(false);
      scrollToBottom("smooth");
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Falha ao enviar áudio";
      toast({ title: msg, variant: "destructive" });
    } finally {
      setIsSendingAudio(false);
    }
  };

  // ✅ altura dinâmica do preview (igual privado)
  const previewPx = pendingAudio ? 140 : 0;

  const insertEmojiAtCursor = (emoji: string) => {
    const el = inputRef.current;
    if (!el) {
      setText((t) => t + emoji);
      return;
    }

    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;

    const next = text.slice(0, start) + emoji + text.slice(end);
    setText(next);

    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const sendMessage = async () => {
    if (isRecording || isSendingAudio) return;
    if (!text.trim() || !user) return;

    try {
      const replyId = replyingTo ? Number(replyingTo.id) : null;

      const sent = await sendPublicMessage(text.trim(), replyId);
      const ui = toUi(sent);

      ui.userAge = user.age;
      ui.userCity = user.city;
      ui.userPhoto = resolvePhotoUrl(user.photo) || FALLBACK_AVATAR;
      ui.userName = user.name;

      setMessages((prev) => mergeAppendUniqueTrim(prev, [ui]));
      setText("");
      setReplyingTo(null);
      setEmojiOpen(false);
      setHasSentFirstMessage(true);
      localStorage.setItem(`g40_sent_public_${myId}`, "1");
      lastIdRef.current = Math.max(lastIdRef.current, sent.id);

      stickToBottomRef.current = true;
      setShowScrollDown(false);
      scrollToBottom("smooth");
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Falha ao enviar";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const onInviteChat = async (userId: string) => {
    await createInvite(Number(userId));
  };

  const onBlock = async (userId: string) => {
    await blockUser(Number(userId));
    await loadBlocks();
  };

  const onUnblock = async (userId: string) => {
    await unblockUser(Number(userId));
    await loadBlocks();
  };

  const onReport = async (userId: string, reason: string, details?: string | null) => {
    await createReport({
      target_user_id: Number(userId),
      reason,
      details: details ?? null,
      context: "PUBLIC_CHAT",
      conversation_id: null,
    });
  };

  // ✅ long press simples (mobile)
  const pressTimer = useRef<number | null>(null);
  const onTouchStartReply = (m: ChatMessageUI) => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => startReply(m), 450);
  };
  const onTouchEndReply = () => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  return (
    <div className="h-full w-full">
      {/* ✅ TOPO FIXO */}
      <div ref={topRef} className="fixed top-0 left-0 right-0 z-50 bg-background px-4 pt-3 pb-2">
        <SafetyBanner />
      </div>

      {/* ✅ MIOLO */}
      <div
        ref={listRef}
        className="overflow-y-auto px-4 py-4 flex flex-col gap-4"
        style={{
          position: "fixed",
          top: topPx,
          left: 0,
          right: 0,
          bottom: BOTTOM_NAV_PX + COMPOSER_PX + (replyingTo ? REPLY_BAR_PX : 0) + previewPx,
          paddingBottom: GAP_PX,
        }}
      >
        {messages.map((msg) => {
          const isMe = msg.userId === myId;

          return (
            <div
              key={msg.id}
              className={`flex w-full ${isMe ? "justify-end" : "justify-start"}`}
              onContextMenu={(e) => {
                e.preventDefault();
                startReply(msg);
              }}
              onTouchStart={() => onTouchStartReply(msg)}
              onTouchEnd={onTouchEndReply}
              onTouchCancel={onTouchEndReply}
            >
              <div className={`flex items-end gap-2 max-w-[85%] ${isMe ? "flex-row-reverse" : ""}`}>
                {!isMe && (
                  <button onClick={() => setSelectedUser(msg)} className="shrink-0 flex flex-col items-center">
                    <img
                      src={msg.userPhoto || FALLBACK_AVATAR}
                      alt={msg.userName}
                      className="w-10 h-10 rounded-full object-cover"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                      }}
                    />

                    <span
                      className={[
                        "mt-1 text-[11px] font-bold tracking-wide",
                        isOnline(msg.userId) ? "text-emerald-600" : "text-muted-foreground",
                      ].join(" ")}
                      aria-label={isOnline(msg.userId) ? "Online" : "Offline"}
                    >
                      {isOnline(msg.userId) ? "Online" : "Offline"}
                    </span>
                  </button>
                )}

                <div className="min-w-0">
                  {!isMe && (
                    <button onClick={() => setSelectedUser(msg)} className="text-left">
                      <p className="font-bold text-sm">{msg.userName}</p>
                    </button>
                  )}

                  <div className="mt-1">
                    <div
                      className={[
                        "rounded-2xl px-4 py-3 inline-block max-w-full",
                        "text-white",
                        isMe ? "bg-emerald-600 rounded-tr-md" : "bg-[rgb(99,99,147)] rounded-tl-md",
                      ].join(" ")}
                    >
                      {/* ✅ Reply preview dentro da bolha */}
                      {msg.replyPreview && (
                        <div className="mb-2 rounded-xl bg-black/15 px-3 py-2 border-l-4 border-white/40">
                          <p className="text-[12px] font-extrabold text-white/95">
                            Respondendo a {msg.replyPreview.senderName}
                          </p>
                          <p className="text-[12px] text-white/85 line-clamp-2">{msg.replyPreview.snippet}</p>
                        </div>
                      )}

                      {/* ✅ NOVO: render do áudio (se existir) */}
                      {msg.audioUrl && (
                        <div className="mb-2">
                          <div className="rounded-xl bg-black/10 border border-white/15 px-3 py-2">
                            <div className="flex items-center justify-between gap-3 mb-1">
                              <p className="text-[12px] font-extrabold text-white/90">🎙 Áudio</p>

                              {formatDuration(msg.audioDurationMs) && (
                                <p className="text-[12px] font-bold text-white/75">
                                  {formatDuration(msg.audioDurationMs)}
                                </p>
                              )}
                            </div>

                            <audio
                              controls
                              preload="metadata"
                              src={resolvePhotoUrl(msg.audioUrl) || msg.audioUrl}
                              className="w-full min-w-[220px] max-w-[520px]"
                            />
                          </div>
                        </div>
                      )}

                      {/* texto */}
                      {msg.text?.trim() ? <p className="whitespace-pre-wrap break-words">{msg.text}</p> : null}

                      <MessageReactions
                        reactions={msg.reactions || []}
                        onReact={(emoji) => onReactMessage(msg.id, emoji)}
                      />

                      <div className="mt-2 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => startReply(msg)}
                          className="text-[12px] font-bold text-white/90 hover:text-white flex items-center gap-2"
                          aria-label="Responder esta mensagem"
                        >
                          <CornerUpLeft className="h-4 w-4" />
                          Responder
                        </button>

                        <p className="text-[11px] text-white/70 text-right">{formatTime(msg.timestamp)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <div ref={bottomRef} />

        {showScrollDown && (
          <button
            type="button"
            onClick={() => {
              stickToBottomRef.current = true;
              setShowScrollDown(false);
              scrollToBottom("smooth");
            }}
            className="fixed z-50 left-1/2 -translate-x-1/2"
            style={{
              bottom: BOTTOM_NAV_PX + COMPOSER_PX + 10 + (replyingTo ? REPLY_BAR_PX : 0) + previewPx,
            }}
            aria-label="Ir para a mensagem mais recente"
          >
            <div className="rounded-full shadow-lg border bg-background px-3 py-2 flex items-center gap-2">
              <ArrowDown className="h-4 w-4" />
              <span className="text-sm font-semibold">Descer</span>
            </div>
          </button>
        )}
      </div>

      {/* ✅ Reply bar acima do input */}
      {replyingTo && (
        <div
          className="fixed left-0 right-0 z-50"
          style={{ bottom: BOTTOM_NAV_PX + COMPOSER_PX + previewPx, height: REPLY_BAR_PX }}
        >
          <div className="h-full px-4 pb-2 flex items-end">
            <div className="max-w-2xl mx-auto w-full">
              <div className="rounded-2xl border bg-card/95 backdrop-blur shadow-lg">
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="shrink-0 rounded-xl bg-muted p-2">
                    <CornerUpLeft className="h-5 w-5 text-muted-foreground" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold truncate">Respondendo a {replyingTo.userName}</p>
                    <p className="text-xs text-muted-foreground truncate">{replyingTo.text}</p>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    className="h-10 w-10 p-0 rounded-full"
                    onClick={() => setReplyingTo(null)}
                    aria-label="Cancelar resposta"
                    title="Cancelar"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ NOVO: preview de áudio antes de enviar */}
      {pendingAudio && (
        <div
          className="fixed left-0 right-0 z-50"
          style={{ bottom: BOTTOM_NAV_PX + COMPOSER_PX, height: 140 }}
        >
          <div className="h-full px-4 pb-2 flex items-end">
            <div className="max-w-2xl mx-auto w-full">
              <div className="rounded-2xl border bg-card/95 backdrop-blur shadow-lg px-3 py-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <div className="w-full sm:w-auto sm:min-w-[140px]">
                  <p className="text-xs font-extrabold mb-1">🎙️ Áudio pronto</p>
                  <p className="text-[11px] text-muted-foreground">{formatDuration(pendingAudioMs) || "—"}</p>
                </div>

                <div className="w-full sm:flex-1 sm:min-w-0">
                  {pendingAudioUrl ? (
                    <audio
                      controls
                      preload="metadata"
                      src={pendingAudioUrl}
                      className="w-full sm:min-w-[220px] sm:max-w-[520px]"
                    />
                  ) : null}
                </div>

                <div className="w-full flex gap-2 sm:w-auto sm:ml-auto">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 flex-1 sm:flex-none"
                    onClick={() => setPendingAudio(null)}
                    disabled={isSendingAudio}
                    title="Cancelar"
                  >
                    Cancelar
                  </Button>

                  <Button
                    type="button"
                    className="h-10 flex-1 sm:flex-none"
                    onClick={sendPendingAudio}
                    disabled={isSendingAudio}
                    title="Enviar áudio"
                  >
                    Enviar
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ Suggestions */}
      <div
        className="fixed left-0 right-0 z-40 bg-background"
        style={{
          bottom: BOTTOM_NAV_PX + COMPOSER_PX + (replyingTo ? REPLY_BAR_PX : 0) + previewPx,
        }}
      >
        <ChatSuggestions type="public" hasSentFirstMessage={hasSentFirstMessage} onSelect={(value) => setText(value)} />
      </div>

      {/* ✅ INPUT FIXO */}
      <div className="fixed left-0 right-0 z-50 border-t border-border bg-card" style={{ bottom: BOTTOM_NAV_PX, height: COMPOSER_PX }}>
        <div className="h-full px-4 py-2 flex items-center">
          <div className="flex gap-3 max-w-2xl mx-auto w-full items-center">
            <div className="relative flex-1">
              <EmojiPicker
                disabled={isSendingAudio || isRecording || !!pendingAudio}
                open={emojiOpen}
                onOpenChange={setEmojiOpen}
                onPick={(emoji) => insertEmojiAtCursor(emoji)}
              />

              <Input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !isRecording && sendMessage()}
                placeholder={isRecording ? "Gravando... (aperte ■ para parar)" : "Digite sua mensagem..."}
                className="min-h-[48px] text-base w-full pl-12"
                disabled={isSendingAudio || isRecording || !!pendingAudio}
              />
            </div>

            <Button
              onClick={sendMessage}
              className="min-h-[48px] min-w-[48px] px-4"
              disabled={isSendingAudio || isRecording || !!pendingAudio || !text.trim()}
              title="Enviar"
              aria-label="Enviar"
            >
              <Send className="h-5 w-5" />
            </Button>

            {/* 🎙️ Áudio (lado direito) */}
            <Button
              type="button"
              variant={isRecording ? "destructive" : "outline"}
              className="min-h-[48px] min-w-[48px] px-0"
              onClick={() => (isRecording ? stopRecording() : startRecording())}
              disabled={isSendingAudio || !!pendingAudio}
              title={isRecording ? "Parar e preparar áudio" : "Gravar áudio"}
              aria-label={isRecording ? "Parar gravação" : "Gravar áudio"}
            >
              {isRecording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </div>

      <UserProfileModal
        open={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        user={
          selectedUser
            ? {
              id: selectedUser.userId,
              name: selectedUser.userName,
              age: selectedUser.userAge || 0,
              city: selectedUser.userCity || "—",
              photo: selectedUser.userPhoto || FALLBACK_AVATAR,
            }
            : null
        }
        isBlocked={selectedIsBlocked}
        onInviteChat={onInviteChat}
        onBlock={onBlock}
        onUnblock={onUnblock}
        onReport={onReport}
      />
    </div>
  );
};

export default GeneralChat;