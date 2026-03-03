// PATH: src/pages/app/Conversation.tsx

import { useState, useRef, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Send, ShieldOff, ShieldCheck, Flag, CornerUpLeft, Paperclip, X, Mic, Square } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import SafetyBanner from "@/components/SafetyBanner";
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
    ? { id: String(m.reply_preview.id), senderName: m.reply_preview.sender_nome, snippet: m.reply_preview.content_snippet }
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
const COMPOSER_PX = 64;
const GAP_PX = 12;
const REPLY_BAR_PX = 72;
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

  // ✅ NOVO: upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [pendingImageUrl, setPendingImageUrl] = useState<string>("");
  const [isSendingImage, setIsSendingImage] = useState(false);

  // ✅ NOVO: gravação de áudio
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const recordingMsRef = useRef(0);
  const [isSendingAudio, setIsSendingAudio] = useState(false);

  // ✅ NOVO: preview de áudio antes de enviar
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

  const presenceIds = useMemo(
    () => (otherUser?.id ? [otherUser.id] : []),
    [otherUser?.id]
  );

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
          city: (state.otherUserCity != null ? String(state.otherUserCity) : undefined) ?? cached?.city,
        });

        upsertUserCache({
          id: state.otherUserId,
          name: state.otherUserName,
          photo: state.otherUserPhoto || cached?.photo,
          age: state.otherUserAge ?? cached?.age,
          city: (state.otherUserCity != null ? String(state.otherUserCity) : undefined) ?? cached?.city,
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
            city: (match.other_user_cidade != null ? String(match.other_user_cidade) : undefined) ?? c2?.city,
          });

          upsertUserCache({
            id,
            name: match.other_user_nome,
            photo: match.other_user_foto_url || c2?.photo,
            age: match.other_user_idade ?? c2?.age,
            city: (match.other_user_cidade != null ? String(match.other_user_cidade) : undefined) ?? c2?.city,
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

        // ✅ só conta como "primeira mensagem enviada" se EU já mandei algo nessa conversa
        const iSentAlready =
          !!myId && ui.some((m) => m.senderId === myId && (!!m.text?.trim() || !!m.imageUrl || !!m.audioUrl));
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

      // ✅ só faz polling se a aba estiver visível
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

    // ✅ roda uma vez na entrada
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

    // ⚠️ cleanup NÃO deve chamar stop() aqui
    // stop() deve ser chamado só no stopRecording()
    // aqui a gente só limpa timers/streams/refs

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

  // ✅ NOVO: garante que o microfone e timers sejam encerrados ao sair da tela
  useEffect(() => {
    return () => {
      cleanupRecorder();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRecording = async () => {
    if (isSendingImage || isSendingAudio) return;

    // ✅ AQUI (logo no começo)
    if (typeof MediaRecorder === "undefined") {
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

    // não mistura com imagem pendente
    if (pendingImage) {
      toast({ title: "Remova a imagem antes de gravar um áudio.", variant: "destructive" });
      return;
    }

    // não mistura com áudio pendente
    if (pendingAudio) {
      toast({ title: "Envie ou cancele o áudio pendente antes de gravar outro.", variant: "destructive" });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // tenta webm (chrome/edge), se der ruim o catch pega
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

  const sendImageOnly = async (file: File) => {
    if (!convoIdNum) return;
    setIsSendingImage(true);
    try {
      const sent = await uploadPrivateImage(convoIdNum, file);
      setMessages((prev) => [...prev, toUi(sent)]);
      setHasSentFirstMessage(true);
      lastIdRef.current = Math.max(lastIdRef.current, sent.id);
      stickToBottomRef.current = true;
      scrollToBottom("smooth");
      setPendingImage(null);
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Falha ao enviar imagem";
      toast({ title: msg, variant: "destructive" });
    } finally {
      setIsSendingImage(false);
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

      // ✅ Se tem imagem selecionada, manda TUDO JUNTO (1 mensagem só)
      if (pendingImage) {
        setIsSendingImage(true);

        const sent = await sendPrivateMessageMultipart(
          convoIdNum,
          text.trim() || "",   // pode ser vazio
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

      // ✅ Sem imagem: mantém JSON normal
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

  // ✅ NOVO: altura dinâmica do preview (imagem x áudio)
  const previewPx = pendingAudio ? 140 : pendingImage ? 86 : 0;

  return (
    <div className="h-full w-full">
      {/* ✅ TOPO FIXO */}
      <div ref={topRef} className="fixed top-0 left-0 right-0 z-50 bg-background">
        <div className="bg-card border-b border-border px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate("/app/messages")}>
            <ArrowLeft className="h-6 w-6" />
          </button>

          <div className="relative">
            <img
              src={otherUser?.photo || FALLBACK_AVATAR}
              alt={otherUser?.name || "User"}
              className="w-10 h-10 rounded-full object-cover"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
              }}
            />
            {otherUser?.id && (
              <span
                className={[
                  "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background",
                  isOtherOnline(otherUser.id) ? "bg-emerald-500" : "bg-muted-foreground/40",
                ].join(" ")}
                title={isOtherOnline(otherUser.id) ? "Online" : "Offline"}
              />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-bold truncate">{otherUser?.name || "Conversa"}</p>

            <p className="text-xs text-muted-foreground truncate">
              {otherUser?.id
                ? isOtherOnline(otherUser.id)
                  ? "Online agora"
                  : `Visto ${formatSeen(otherLastSeenAt(otherUser.id))}`
                : "—"}
            </p>

            {(otherUser?.age || otherUser?.city) && (
              <p className="text-xs text-muted-foreground truncate">
                {[otherUser?.age ? `${otherUser.age} anos` : null, otherUser?.city ?? null].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          <button
            onClick={handleBlockToggle}
            className="px-2 py-1 flex items-center gap-2 text-muted-foreground hover:text-destructive"
            title={otherIsBlocked ? "Desbloquear" : "Bloquear"}
          >
            {otherIsBlocked ? <ShieldCheck className="h-5 w-5" /> : <ShieldOff className="h-5 w-5" />}
            <span className="text-sm font-semibold hidden sm:inline">
              {otherIsBlocked ? "Desbloquear" : "Bloquear"}
            </span>
          </button>

          <button
            onClick={() => setReportOpen(true)}
            className="px-2 py-1 flex items-center gap-2 text-muted-foreground hover:text-destructive"
            title="Denunciar"
          >
            <Flag className="h-5 w-5" />
            <span className="text-sm font-semibold hidden sm:inline">Denunciar</span>
          </button>
        </div>

        <div className="px-4 pt-3 pb-3">
          <SafetyBanner compact />
        </div>
      </div>

      {/* ✅ MIOLO */}
      <div
        ref={listRef}
        className="overflow-y-auto px-4 py-4 flex flex-col gap-3"
        style={{
          position: "fixed",
          top: topPx,
          left: 0,
          right: 0,
          bottom:
            BOTTOM_NAV_PX +
            COMPOSER_PX +
            (replyingTo ? REPLY_BAR_PX : 0) +
            previewPx,
          paddingBottom: GAP_PX,
        }}
      >
        {messages.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">Envie uma mensagem para iniciar a conversa.</p>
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
                <div className="min-w-0 max-w-[85%]">
                  <div className="mt-1">
                    <div
                      className={[
                        "rounded-2xl px-4 py-3 inline-block max-w-full",
                        "text-white",
                        isMe ? "bg-emerald-600 rounded-tr-md" : "bg-[rgb(99,99,147)] rounded-tl-md",
                      ].join(" ")}
                    >
                      {msg.replyPreview && (
                        <div className="mb-2 rounded-xl bg-black/15 px-3 py-2 border-l-4 border-white/40">
                          <p className="text-[12px] font-extrabold text-white/95">
                            Respondendo a {msg.replyPreview.senderName}
                          </p>
                          <p className="text-[12px] text-white/85 line-clamp-2">{msg.replyPreview.snippet}</p>
                        </div>
                      )}

                      {/* ✅ NOVO: render da imagem (se existir) */}
                      {msg.imageUrl && (
                        <div className="mb-2">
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
                              className="max-w-full rounded-xl border border-white/15 cursor-zoom-in"
                              loading="lazy"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                            />
                          </button>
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

                      {/* texto continua normal */}
                      {msg.text?.trim() ? (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      ) : null}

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
            );
          })
        )}

        <div ref={bottomRef} />
      </div>

      {/* ✅ Reply bar acima do input (igual ao seu) */}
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
                    <p className="text-sm font-extrabold truncate">Respondendo a {replyingTo.senderName}</p>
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

      {/* ✅ NOVO: preview de imagem acima do composer */}
      {pendingImage && (
        <div
          className="fixed left-0 right-0 z-50"
          style={{ bottom: BOTTOM_NAV_PX + COMPOSER_PX, height: 86 }}
        >
          <div className="h-full px-4 pb-2 flex items-end">
            <div className="max-w-2xl mx-auto w-full">
              <div className="rounded-2xl border bg-card/95 backdrop-blur shadow-lg px-3 py-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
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
                  <p className="text-[11px] text-muted-foreground">
                    {formatDuration(pendingAudioMs) || "—"}
                  </p>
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

      {/* ✅ Suggestions (mantém igual, só sobe se tiver preview) */}
      <div
        className="fixed left-0 right-0 z-40 bg-background"
        style={{
          bottom:
            BOTTOM_NAV_PX +
            COMPOSER_PX +
            (replyingTo ? REPLY_BAR_PX : 0) +
            previewPx,
        }}
      >
        {!pendingAudio && !pendingImage && (
          <ChatSuggestions
            type="private"
            hasSentFirstMessage={hasSentFirstMessage}
            onSelect={(value) => setText(value)}
          />
        )}
      </div>

      {/* ✅ INPUT FIXO (anexo + input + enviar + áudio) */}
      <div
        className="fixed left-0 right-0 z-50 border-t border-border bg-card"
        style={{ bottom: BOTTOM_NAV_PX, height: COMPOSER_PX }}
      >
        <div className="h-full px-4 py-2 flex items-center">
          <div className="flex gap-1 max-w-2xl mx-auto w-full items-center">
            {/* ✅ input file escondido */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                if (!f) return;

                const maxMb = 8;
                if (f.size > maxMb * 1024 * 1024) {
                  toast({ title: `Imagem muito grande (máx ${maxMb}MB)`, variant: "destructive" });
                  e.currentTarget.value = "";
                  return;
                }

                setPendingImage(f);
                setEmojiOpen(false);
                e.currentTarget.value = "";
              }}
            />

            {/* 📎 Anexo */}
            <Button
              type="button"
              variant="outline"
              className="min-h-[48px] min-w-[48px] px-0"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSendingImage || isSendingAudio || isRecording || !!pendingAudio}
              title="Enviar imagem (somente no privado)"
              aria-label="Enviar imagem"
            >
              <Paperclip className="h-5 w-5" />
            </Button>

            {/* 📝 Texto */}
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
                placeholder={isRecording ? "Gravando... (aperte ■ para parar e enviar)" : "Digite sua mensagem..."}
                className="min-h-[48px] text-base w-full pl-12"
                disabled={isSendingImage || isSendingAudio || isRecording || !!pendingAudio || !!pendingImage}
              />
            </div>

            {/* ➤ Enviar (fica à esquerda do áudio) */}
            <Button
              onClick={sendMessage}
              className="min-h-[48px] min-w-[48px] px-4"
              disabled={
                isSendingImage ||
                isSendingAudio ||
                isRecording ||
                !!pendingAudio ||
                (!text.trim() && !pendingImage)
              }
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
              disabled={isSendingImage || isSendingAudio || !!pendingAudio}
              title={isRecording ? "Parar e enviar áudio" : "Gravar áudio"}
              aria-label={isRecording ? "Parar gravação" : "Gravar áudio"}
            >
              {isRecording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </div>

      {/* MODAL DENÚNCIA */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center px-4 pb-4">
          <div className="w-full max-w-md bg-card rounded-2xl border border-border p-4">
            <p className="font-extrabold text-lg mb-2">Denunciar</p>
            <p className="text-sm text-muted-foreground mb-4">
              Selecione o motivo e, se quiser, descreva rapidamente.
            </p>

            <div className="flex flex-col gap-2">
              {reasons.map((r) => (
                <button
                  key={r}
                  onClick={() => setReason(r)}
                  className={[
                    "text-left px-4 py-3 rounded-xl border font-semibold",
                    reason === r ? "border-primary bg-primary/10" : "border-border hover:bg-muted",
                  ].join(" ")}
                >
                  {r}
                </button>
              ))}
            </div>

            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full mt-3 min-h-[110px] rounded-xl border border-border bg-background px-4 py-3 text-base"
              placeholder="Detalhes (opcional)"
            />

            <div className="flex gap-3 mt-4">
              <Button variant="outline" className="btn-large flex-1" onClick={() => setReportOpen(false)}>
                Cancelar
              </Button>
              <Button className="btn-large flex-1" onClick={handleReport}>
                Enviar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL IMAGEM (fora do reportOpen) */}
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