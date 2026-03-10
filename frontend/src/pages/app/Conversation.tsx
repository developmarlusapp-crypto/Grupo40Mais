// PATH: src/pages/app/Conversation.tsx

import { useState, useRef, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowLeft,
  Send,
  ShieldOff,
  ShieldCheck,
  Flag,
  CornerUpLeft,
  Paperclip,
  X,
  Mic,
  Square,
  Info,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";
import {
  listPrivateMessages,
  sendPrivateMessage,
  sendPrivateMessageMultipart,
  uploadPrivateImage,
  uploadPrivateAudio,
  reactPrivateMessage,
  listPrivateConversations,
  type PrivateMessage as ApiPrivateMessage,
} from "@/services/chat";
import { createReport, blockUser, unblockUser, listBlocks } from "@/services/moderation";
import { FALLBACK_AVATAR } from "@/lib/avatar";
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

type PrivateMessageUI = {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  imageUrl?: string | null;
  audioUrl?: string | null;
  audioDurationMs?: number | null;
  messageType?: string | null;
  replyToMessageId?: string | null;
  replyPreview?: ReplyPreviewUI | null;
  reactions?: { emoji: string; count: number; reacted_by_me: boolean }[];
};

const toUi = (m: ApiPrivateMessage): PrivateMessageUI => ({
  id: String(m.id),
  conversationId: String(m.conversation_id),
  senderId: String(m.sender_user_id),
  senderName: m.sender_nome,
  text: m.content,
  imageUrl: (m as any).image_url || (m as any).media_url || null,
  audioUrl: (m as any).audio_url || null,
  audioDurationMs: (m as any).audio_duration_ms ?? null,
  messageType: (m as any).message_type || null,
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
});

type NavState = {
  otherUserId?: string;
  otherUserName?: string;
  otherUserPhoto?: string;
  otherUserAge?: number;
  otherUserCity?: string;
};

const reasons = [
  "Assédio / Ofensas",
  "Conteúdo sexual impróprio",
  "Golpe / Pedido de dinheiro",
  "Spam",
  "Falsidade / Perfil fake",
  "Outro",
];

const BOTTOM_NAV_PX = 72;
const COMPOSER_PX = 74;
const GAP_PX = 10;
const REPLY_BAR_PX = 78;
const TOP_FALLBACK_PX = 132;

const Conversation = () => {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as NavState;

  const { user } = useAuth();
  const { toast } = useToast();

  const [emojiOpen, setEmojiOpen] = useState(false);

  const convoIdNum = Number(conversationId || 0);

  const applyReactionToggle = (
    prev: PrivateMessageUI[],
    messageId: string,
    emoji: string
  ) => {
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
    if (!user || !convoIdNum) return;

    setMessages((prev) => applyReactionToggle(prev, messageId, emoji));

    try {
      await reactPrivateMessage(convoIdNum, Number(messageId), emoji);
    } catch (e) {
      setMessages((prev) => applyReactionToggle(prev, messageId, emoji));
      const msg = e instanceof ApiError ? e.detail : "Falha ao reagir";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const [messages, setMessages] = useState<PrivateMessageUI[]>([]);
  const [text, setText] = useState("");
  const [hasSentFirstMessage, setHasSentFirstMessage] = useState(false);

  const [replyingTo, setReplyingTo] = useState<PrivateMessageUI | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [pendingImageUrl, setPendingImageUrl] = useState<string>("");
  const [isSendingImage, setIsSendingImage] = useState(false);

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
    if (!pendingImage) {
      setPendingImageUrl("");
      return;
    }
    const url = URL.createObjectURL(pendingImage);
    setPendingImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pendingImage]);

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

  const [otherUser, setOtherUser] = useState<{
    id: string;
    name: string;
    photo: string;
    age?: number;
    city?: string;
  } | null>(null);

  const [blockedIds, setBlockedIds] = useState<Set<number>>(new Set());

  const [imgOpen, setImgOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState<string>("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState(reasons[0]);
  const [details, setDetails] = useState("");

  const topRef = useRef<HTMLDivElement>(null);
  const [topPx, setTopPx] = useState(TOP_FALLBACK_PX);

  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef<number>(0);

  const stickToBottomRef = useRef(true);
  const didInitialScrollRef = useRef(false);

  const myId = useMemo(() => (user?.id != null ? String(user.id) : ""), [user?.id]);

  usePresencePing(60_000);

  const presenceIds = useMemo(() => (otherUser?.id ? [otherUser.id] : []), [otherUser?.id]);

  const { isOnline: isOtherOnline, lastSeenAt: otherLastSeenAt } = usePresence(
    presenceIds,
    90_000
  );

  const otherIsBlocked = useMemo(() => {
    if (!otherUser) return false;
    return blockedIds.has(Number(otherUser.id));
  }, [otherUser, blockedIds]);

  const loadBlocks = async () => {
    try {
      const res = await listBlocks();
      setBlockedIds(new Set((res.items || []).map((x) => x.blocked_user_id)));
    } catch {
      // ignore
    }
  };

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior });
    });
  };

  const startReply = (m: PrivateMessageUI) => {
    setReplyingTo(m);
    requestAnimationFrame(() => inputRef.current?.focus());
    setEmojiOpen(false);
  };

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

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;

    const onScroll = () => {
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      stickToBottomRef.current = distanceFromBottom < 140;
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    (async () => {
      const cached = state.otherUserId ? getUserFromCache(state.otherUserId) : null;

      if (state.otherUserId && state.otherUserName) {
        const rawPhoto = state.otherUserPhoto || cached?.photo || "";
        const photo = resolvePhotoUrl(rawPhoto) || FALLBACK_AVATAR;

        setOtherUser({
          id: state.otherUserId,
          name: state.otherUserName,
          photo,
          age: state.otherUserAge ?? cached?.age,
          city:
            (state.otherUserCity != null ? String(state.otherUserCity) : undefined) ??
            cached?.city,
        });

        upsertUserCache({
          id: state.otherUserId,
          name: state.otherUserName,
          photo: state.otherUserPhoto || cached?.photo,
          age: state.otherUserAge ?? cached?.age,
          city:
            (state.otherUserCity != null ? String(state.otherUserCity) : undefined) ??
            cached?.city,
        });

        return;
      }

      try {
        const res = await listPrivateConversations();
        const match = (res.items || []).find((x) => x.conversation_id === convoIdNum);
        if (match) {
          const id = String(match.other_user_id);
          const c2 = getUserFromCache(id);

          const rawPhoto = match.other_user_foto_url || c2?.photo || "";
          const photo = resolvePhotoUrl(rawPhoto) || FALLBACK_AVATAR;

          setOtherUser({
            id,
            name: match.other_user_nome,
            photo,
            age: match.other_user_idade ?? c2?.age,
            city:
              (match.other_user_cidade != null
                ? String(match.other_user_cidade)
                : undefined) ?? c2?.city,
          });

          upsertUserCache({
            id,
            name: match.other_user_nome,
            photo: match.other_user_foto_url || c2?.photo,
            age: match.other_user_idade ?? c2?.age,
            city:
              (match.other_user_cidade != null
                ? String(match.other_user_cidade)
                : undefined) ?? c2?.city,
          });
        }
      } catch {
        // ignore
      }
    })();
  }, [
    convoIdNum,
    state.otherUserId,
    state.otherUserName,
    state.otherUserPhoto,
    state.otherUserAge,
    state.otherUserCity,
  ]);

  useEffect(() => {
    (async () => {
      if (!convoIdNum) return;
      try {
        await loadBlocks();

        const res = await listPrivateMessages(convoIdNum, undefined, 100);
        const ui = res.items.map(toUi);
        setMessages(ui);

        const iSentAlready =
          !!myId &&
          ui.some((m) => m.senderId === myId && (!!m.text?.trim() || !!m.imageUrl || !!m.audioUrl));
        setHasSentFirstMessage(iSentAlready);

        const maxId = res.items.reduce((acc, it) => Math.max(acc, it.id), 0);
        lastIdRef.current = maxId;

        res.items.forEach((m) => {
          if (m.sender_foto_url || m.sender_idade || m.sender_cidade) {
            const cached = getUserFromCache(String(m.sender_user_id));
            upsertUserCache({
              id: String(m.sender_user_id),
              name: m.sender_nome,
              photo: m.sender_foto_url || cached?.photo,
              age: (m.sender_idade ?? undefined) || cached?.age,
              city: (m.sender_cidade != null ? String(m.sender_cidade) : undefined) || cached?.city,
            });
          }
        });
      } catch {
        toast({ title: "Conversa não encontrada ou sem acesso.", variant: "destructive" });
      }
    })();
  }, [convoIdNum, toast, myId]);

  useEffect(() => {
    if (didInitialScrollRef.current) return;
    if (messages.length === 0) return;
    if (!topPx) return;

    didInitialScrollRef.current = true;
    stickToBottomRef.current = true;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scrollToBottom("auto");
      });
    });
  }, [messages.length, topPx]);

  useEffect(() => {
    if (!convoIdNum) return;

    let alive = true;

    async function tick() {
      if (!alive) return;
      if (document.visibilityState !== "visible") return;

      try {
        const since = lastIdRef.current || undefined;
        const res = await listPrivateMessages(convoIdNum, since, 200);
        if (!res.items.length) return;

        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          const add = res.items.map(toUi).filter((m) => !seen.has(m.id));
          return add.length ? [...prev, ...add] : prev;
        });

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
  }, [convoIdNum]);

  useEffect(() => {
    loadBlocks();

    const onVis = () => {
      if (document.visibilityState === "visible") loadBlocks();
    };

    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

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
    if (isSendingImage || isSendingAudio) return;

    if (typeof MediaRecorder === "undefined") {
      toast({
        title: "Seu navegador não suporta gravação de áudio aqui.",
        variant: "destructive",
      });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      toast({ title: "Seu navegador não suporta gravação de áudio.", variant: "destructive" });
      return;
    }

    if (pendingImage) {
      toast({ title: "Remova a imagem antes de gravar um áudio.", variant: "destructive" });
      return;
    }

    if (pendingAudio) {
      toast({
        title: "Envie ou cancele o áudio pendente antes de gravar outro.",
        variant: "destructive",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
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

        const ext = finalType.includes("webm") ? "webm" : "audio";
        const file = new File([blob], `audio_${Date.now()}.${ext}`, { type: finalType });

        setPendingAudio(file);
        setEmojiOpen(false);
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

  const sendPendingAudio = async () => {
    if (!convoIdNum || !pendingAudio) return;

    setIsSendingAudio(true);
    try {
      const sent = await uploadPrivateAudio(convoIdNum, pendingAudio, pendingAudioMs);

      setMessages((prev) => [...prev, toUi(sent)]);
      setHasSentFirstMessage(true);
      lastIdRef.current = Math.max(lastIdRef.current, sent.id);

      setPendingAudio(null);
      setEmojiOpen(false);
      stickToBottomRef.current = true;
      scrollToBottom("smooth");
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Falha ao enviar áudio";
      toast({ title: msg, variant: "destructive" });
    } finally {
      setIsSendingAudio(false);
    }
  };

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
    if ((!text.trim() && !pendingImage) || !user || !convoIdNum) return;

    try {
      const replyId = replyingTo ? Number(replyingTo.id) : null;

      if (pendingImage) {
        setIsSendingImage(true);

        const sent = await sendPrivateMessageMultipart(
          convoIdNum,
          text.trim() || "",
          pendingImage,
          replyId
        );

        setMessages((prev) => [...prev, toUi(sent)]);
        setText("");
        setPendingImage(null);
        setReplyingTo(null);
        setEmojiOpen(false);
        setHasSentFirstMessage(true);
        lastIdRef.current = Math.max(lastIdRef.current, sent.id);

        stickToBottomRef.current = true;
        scrollToBottom("smooth");
        return;
      }

      const sent = await sendPrivateMessage(convoIdNum, text.trim(), replyId);
      setMessages((prev) => [...prev, toUi(sent)]);
      setText("");
      setReplyingTo(null);
      setEmojiOpen(false);
      setHasSentFirstMessage(true);
      lastIdRef.current = Math.max(lastIdRef.current, sent.id);

      stickToBottomRef.current = true;
      scrollToBottom("smooth");
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Falha ao enviar";
      toast({ title: msg, variant: "destructive" });
    } finally {
      setIsSendingImage(false);
    }
  };

  const handleBlockToggle = async () => {
    if (!otherUser) {
      toast({ title: "Não foi possível identificar o usuário da conversa", variant: "destructive" });
      return;
    }
    try {
      if (otherIsBlocked) {
        await unblockUser(Number(otherUser.id));
        toast({ title: "Usuário desbloqueado" });
      } else {
        await blockUser(Number(otherUser.id));
        toast({ title: "Usuário bloqueado" });
      }
      await loadBlocks();
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao atualizar bloqueio";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const handleReport = async () => {
    if (!otherUser) {
      toast({ title: "Não foi possível identificar o usuário da conversa", variant: "destructive" });
      return;
    }
    try {
      await createReport({
        target_user_id: Number(otherUser.id),
        reason,
        details: details?.trim() ? details.trim() : null,
        context: "PRIVATE_CHAT",
        conversation_id: convoIdNum,
      });
      toast({ title: "Denúncia enviada" });
      setReportOpen(false);
      setReason(reasons[0]);
      setDetails("");
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao enviar denúncia";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const formatDuration = (ms?: number | null) => {
    if (!ms || ms <= 0) return null;
    const totalSec = Math.round(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  };

  const formatSeen = (ts: string | null) => {
    if (!ts) return "—";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "—";
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  };

  const pressTimer = useRef<number | null>(null);
  const onTouchStartReply = (m: PrivateMessageUI) => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => startReply(m), 450);
  };
  const onTouchEndReply = () => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  const previewPx = pendingAudio ? 148 : pendingImage ? 96 : 0;

  return (
    <div className="h-full w-full bg-[#f5f6f5]">
      {/* TOPO */}
      <div ref={topRef} className="fixed top-0 left-0 right-0 z-50 bg-transparent">
        <div className="max-w-lg mx-auto bg-[#356548] text-white px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/app/messages")}
            className="rounded-full p-1 hover:bg-white/10 transition-colors"
            aria-label="Voltar"
            title="Voltar"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="relative shrink-0">
            <img
              src={otherUser?.photo || FALLBACK_AVATAR}
              alt={otherUser?.name || "Usuário"}
              className="h-11 w-11 rounded-full object-cover bg-[#dfeadf]"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
              }}
            />
            {otherUser?.id && (
              <span
                className={[
                  "absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#356548]",
                  isOtherOnline(otherUser.id) ? "bg-emerald-400" : "bg-white/30",
                ].join(" ")}
                title={isOtherOnline(otherUser.id) ? "Online" : "Offline"}
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[18px] font-extrabold leading-none">
              {otherUser?.name || "Conversa"}
            </p>

            <p className="mt-1 truncate text-[13px] text-white/90">
              {[otherUser?.age ? `${otherUser.age} anos` : null, otherUser?.city ?? null]
                .filter(Boolean)
                .join(" · ") || "—"}
            </p>

            <p className="truncate text-[12px] text-white/75">
              {otherUser?.id
                ? isOtherOnline(otherUser.id)
                  ? "Online agora"
                  : `Visto ${formatSeen(otherLastSeenAt(otherUser.id))}`
                : "—"}
            </p>
          </div>

          <button
            onClick={handleBlockToggle}
            className="rounded-full p-1.5 hover:bg-white/10 transition-colors"
            title={otherIsBlocked ? "Desbloquear" : "Bloquear"}
            aria-label={otherIsBlocked ? "Desbloquear" : "Bloquear"}
          >
            {otherIsBlocked ? <ShieldCheck className="h-5 w-5" /> : <ShieldOff className="h-5 w-5" />}
          </button>

          <button
            onClick={() => setReportOpen(true)}
            className="rounded-full p-1.5 hover:bg-white/10 transition-colors"
            title="Denunciar"
            aria-label="Denunciar"
          >
            <Flag className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* MIOLO */}
      <div
        ref={listRef}
        className="overflow-y-auto"
        style={{
          position: "fixed",
          top: topPx,
          left: 0,
          right: 0,
          bottom: BOTTOM_NAV_PX + COMPOSER_PX + (replyingTo ? REPLY_BAR_PX : 0) + previewPx + GAP_PX,
        }}
      >
        <div className="max-w-lg mx-auto px-4 pt-4 pb-4">
          <div className="rounded-2xl border border-[#d5ddd6] bg-[#d9e5dd] px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-start gap-2">
              <div className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-md bg-[#7da1d8] text-white shrink-0">
                <Info className="h-3.5 w-3.5" />
              </div>
              <p className="text-[12px] leading-5 text-foreground">
                Nunca envie dinheiro, códigos ou dados pessoais para desconhecidos.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-4">
            {messages.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Envie uma mensagem para iniciar a conversa.
              </p>
            ) : (
              messages.map((msg) => {
                const isMe = msg.senderId === myId;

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
                    <div className="max-w-[78%] min-w-0">
                      <div
                        className={[
                          "rounded-[18px] px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.05)]",
                          isMe
                            ? "bg-[#d9e5dd] text-foreground rounded-br-[8px]"
                            : "bg-white border border-[#e8e8e8] text-foreground rounded-bl-[8px]",
                        ].join(" ")}
                      >
                        {msg.replyPreview && (
                          <div
                            className={[
                              "mb-3 rounded-xl px-3 py-2 border-l-4",
                              isMe
                                ? "bg-black/5 border-[#7fa38d]"
                                : "bg-[#f4f5f4] border-[#cfd7d1]",
                            ].join(" ")}
                          >
                            <p className="text-[12px] font-bold text-foreground">
                              Respondendo a {msg.replyPreview.senderName}
                            </p>
                            <p className="text-[12px] text-muted-foreground line-clamp-2">
                              {msg.replyPreview.snippet}
                            </p>
                          </div>
                        )}

                        {msg.imageUrl && (
                          <div className={msg.replyPreview ? "mb-3" : "mb-2"}>
                            <button
                              type="button"
                              className="block"
                              onClick={() => {
                                const src = resolvePhotoUrl(msg.imageUrl) || msg.imageUrl;
                                setImgSrc(src);
                                setImgOpen(true);
                              }}
                              aria-label="Ampliar imagem"
                              title="Clique para ampliar"
                            >
                              <img
                                src={resolvePhotoUrl(msg.imageUrl) || msg.imageUrl}
                                alt="Imagem enviada"
                                className="max-w-full rounded-xl border border-black/10 cursor-zoom-in"
                                loading="lazy"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = "none";
                                }}
                              />
                            </button>
                          </div>
                        )}

                        {msg.audioUrl && (
                          <div className={msg.replyPreview || msg.imageUrl ? "mb-3" : "mb-2"}>
                            <div className="rounded-xl border border-black/10 bg-black/5 px-3 py-2">
                              <div className="mb-1 flex items-center justify-between gap-3">
                                <p className="text-[12px] font-bold text-foreground">🎙 Áudio</p>

                                {formatDuration(msg.audioDurationMs) && (
                                  <p className="text-[12px] text-muted-foreground">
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

                        {msg.text?.trim() ? (
                          <p className="whitespace-pre-wrap break-words text-[15px] leading-6">
                            {msg.text}
                          </p>
                        ) : null}

                        <div className="mt-3">
                          <MessageReactions
                            reactions={msg.reactions || []}
                            onReact={(emoji) => onReactMessage(msg.id, emoji)}
                          />
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => startReply(msg)}
                            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground hover:text-primary"
                            aria-label="Responder esta mensagem"
                          >
                            <CornerUpLeft className="h-4 w-4" />
                            Responder
                          </button>

                          <p className="text-[11px] text-muted-foreground">{formatTime(msg.timestamp)}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            <div ref={bottomRef} />
          </div>
        </div>
      </div>

      {/* REPLY BAR */}
      {replyingTo && (
        <div
          className="fixed left-0 right-0 z-50"
          style={{ bottom: BOTTOM_NAV_PX + COMPOSER_PX + previewPx, height: REPLY_BAR_PX }}
        >
          <div className="h-full px-4 pb-2 flex items-end">
            <div className="max-w-lg mx-auto w-full">
              <div className="rounded-2xl border bg-card/95 backdrop-blur shadow-lg">
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="shrink-0 rounded-xl bg-muted p-2">
                    <CornerUpLeft className="h-5 w-5 text-muted-foreground" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold truncate">
                      Respondendo a {replyingTo.senderName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {replyingTo.text || "Mensagem com mídia"}
                    </p>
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

      {/* PREVIEW IMAGEM */}
      {pendingImage && (
        <div
          className="fixed left-0 right-0 z-50"
          style={{ bottom: BOTTOM_NAV_PX + COMPOSER_PX, height: 96 }}
        >
          <div className="h-full px-4 pb-2 flex items-end">
            <div className="max-w-lg mx-auto w-full">
              <div className="rounded-2xl border bg-card/95 backdrop-blur shadow-lg px-3 py-2 flex items-center gap-3">
                <div className="h-14 w-14 rounded-xl overflow-hidden border bg-muted shrink-0">
                  {pendingImageUrl ? (
                    <img src={pendingImageUrl} alt="Preview" className="h-full w-full object-cover" />
                  ) : null}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold truncate">{pendingImage.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {(pendingImage.size / 1024).toFixed(0)} KB
                  </p>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  className="h-10 w-10 p-0 rounded-full"
                  onClick={() => setPendingImage(null)}
                  aria-label="Remover imagem"
                  title="Remover"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW ÁUDIO */}
      {pendingAudio && (
        <div
          className="fixed left-0 right-0 z-50"
          style={{ bottom: BOTTOM_NAV_PX + COMPOSER_PX, height: 148 }}
        >
          <div className="h-full px-4 pb-2 flex items-end">
            <div className="max-w-lg mx-auto w-full">
              <div className="rounded-2xl border bg-card/95 backdrop-blur shadow-lg px-3 py-3 flex flex-col gap-3">
                <div className="w-full">
                  <p className="text-xs font-extrabold mb-1">🎙️ Áudio pronto</p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatDuration(pendingAudioMs) || "—"}
                  </p>
                </div>

                <div className="w-full">
                  {pendingAudioUrl ? (
                    <audio
                      controls
                      preload="metadata"
                      src={pendingAudioUrl}
                      className="w-full"
                    />
                  ) : null}
                </div>

                <div className="w-full flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 flex-1"
                    onClick={() => setPendingAudio(null)}
                    disabled={isSendingAudio}
                    title="Cancelar"
                  >
                    Cancelar
                  </Button>

                  <Button
                    type="button"
                    className="h-10 flex-1"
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

      {/* SUGESTÕES */}
      <div
        className="fixed left-0 right-0 z-40 bg-transparent"
        style={{
          bottom:
            BOTTOM_NAV_PX +
            COMPOSER_PX +
            (replyingTo ? REPLY_BAR_PX : 0) +
            previewPx,
        }}
      >
        {!pendingAudio && !pendingImage && (
          <div className="max-w-lg mx-auto">
            <ChatSuggestions
              type="private"
              hasSentFirstMessage={hasSentFirstMessage}
              onSelect={(value) => setText(value)}
            />
          </div>
        )}
      </div>

      {/* INPUT */}
      <div
        className="fixed left-0 right-0 z-50 bg-transparent"
        style={{ bottom: BOTTOM_NAV_PX, minHeight: COMPOSER_PX }}
      >
        <div className="w-full border-t border-border bg-white px-4 py-3">
          <div className="max-w-lg mx-auto">
            <div className="flex items-center gap-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  if (!f) return;

                  const isImage = f.type.startsWith("image/");
                  const maxMb = 8;

                  if (f.size > maxMb * 1024 * 1024) {
                    toast({ title: `Arquivo muito grande (máx ${maxMb}MB)`, variant: "destructive" });
                    e.currentTarget.value = "";
                    return;
                  }

                  if (isImage) {
                    setPendingImage(f);
                    setEmojiOpen(false);
                    e.currentTarget.value = "";
                    return;
                  }

                  toast({
                    title: "Envio de documento depende do endpoint atual do backend.",
                    variant: "destructive",
                  });
                  e.currentTarget.value = "";
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSendingImage || isSendingAudio || isRecording || !!pendingAudio}
                title="Anexar"
                aria-label="Anexar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <Paperclip className="h-5 w-5" />
              </button>

              <div className="relative flex-1">
                <EmojiPicker
                  disabled={isSendingImage || isSendingAudio || isRecording || !!pendingAudio || !!pendingImage}
                  open={emojiOpen}
                  onOpenChange={setEmojiOpen}
                  onPick={(emoji) => insertEmojiAtCursor(emoji)}
                />

                <Input
                  ref={inputRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !isRecording) sendMessage();
                  }}
                  placeholder={
                    isRecording
                      ? `Gravando... ${formatDuration(recordingMs) || ""}`.trim()
                      : "Digite sua mensagem..."
                  }
                  className="h-12 w-full rounded-full border-0 bg-[#f1f1f1] pl-12 pr-4 text-sm shadow-none"
                  disabled={isSendingImage || isSendingAudio || isRecording || !!pendingAudio}
                />
              </div>

              <button
                type="button"
                onClick={() => (isRecording ? stopRecording() : startRecording())}
                disabled={isSendingImage || isSendingAudio || !!pendingAudio}
                title={isRecording ? "Parar gravação" : "Gravar áudio"}
                aria-label={isRecording ? "Parar gravação" : "Gravar áudio"}
                className={[
                  "flex h-10 w-10 items-center justify-center rounded-full transition-colors",
                  isRecording
                    ? "bg-red-500 text-white"
                    : "bg-transparent text-muted-foreground hover:bg-muted",
                ].join(" ")}
              >
                {isRecording ? <Square className="h-4.5 w-4.5" /> : <Mic className="h-5 w-5" />}
              </button>

              <button
                type="button"
                onClick={sendMessage}
                disabled={
                  isSendingImage ||
                  isSendingAudio ||
                  isRecording ||
                  !!pendingAudio ||
                  (!text.trim() && !pendingImage)
                }
                title="Enviar"
                aria-label="Enviar"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#39a55a] text-white disabled:opacity-50"
              >
                <Send className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL DENÚNCIA */}
      {reportOpen && (
        <div className="fixed inset-0 z-[120] bg-black/45 flex items-end justify-center px-4 py-4">
          <div className="w-full max-w-md bg-card rounded-[28px] border border-border overflow-hidden shadow-2xl">
            <div className="px-5 py-5 flex items-center justify-between border-b border-border">
              <p className="text-[18px] font-extrabold text-foreground">Denunciar perfil</p>

              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="h-10 w-10 rounded-full flex items-center justify-center hover:bg-muted"
                aria-label="Fechar"
                title="Fechar"
              >
                <X className="h-6 w-6 text-foreground" />
              </button>
            </div>

            <div className="px-5 py-5 max-h-[78vh] overflow-y-auto">
              <div className="flex items-center gap-4 mb-6">
                <img
                  src={otherUser?.photo || FALLBACK_AVATAR}
                  alt={otherUser?.name || "Usuário"}
                  className="w-20 h-20 rounded-full object-cover bg-muted"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                  }}
                />

                <div className="min-w-0">
                  <p className="text-[18px] font-extrabold truncate">{otherUser?.name || "Usuário"}</p>
                  <p className="text-[14px] text-muted-foreground truncate">
                    {otherUser?.age ? `${otherUser.age} anos` : "—"} · {otherUser?.city || "—"}
                  </p>
                </div>
              </div>

              <p className="text-[16px] font-extrabold mb-3">Motivo da denúncia</p>

              <div className="space-y-3">
                {reasons.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className={[
                      "w-full text-left rounded-2xl border px-5 py-4 text-[15px] font-medium transition",
                      reason === r
                        ? "border-[#5c8b6f] bg-[#edf3ef] text-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted/40",
                    ].join(" ")}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div className="mt-5">
                <p className="text-[16px] font-extrabold mb-3">Detalhes (opcional)</p>

                <textarea
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  className="w-full min-h-[110px] rounded-2xl border border-border bg-background px-4 py-4 text-[15px] outline-none resize-none"
                  placeholder="Descreva rapidamente o que aconteceu (se quiser)."
                />
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="h-12 flex-1 rounded-full border border-border bg-background text-foreground font-medium"
                >
                  Voltar
                </button>

                <button
                  type="button"
                  onClick={handleReport}
                  className="h-12 flex-1 rounded-full bg-[#eda51c] text-white font-semibold"
                >
                  Enviar denúncia
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL IMAGEM */}
      {imgOpen && (
        <div
          className="fixed inset-0 z-[999] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setImgOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="absolute -top-10 right-0 text-white/90 hover:text-white font-extrabold"
              onClick={() => setImgOpen(false)}
              aria-label="Fechar"
              title="Fechar"
            >
              Fechar ✕
            </button>

            <img
              src={imgSrc}
              alt="Imagem ampliada"
              className="w-full max-h-[85vh] object-contain rounded-2xl border border-white/10"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Conversation;