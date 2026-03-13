// PATH: src/pages/app/GeneralChat.tsx

import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Send,
  ArrowDown,
  CornerUpLeft,
  Mic,
  Square,
  X,
  Search,
  MoreVertical,
  MessageSquare,
  Ban,
  Flag,
  Users2,
  Info,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import UserProfileModal from "@/components/UserProfileModal";
import { useToast } from "@/hooks/use-toast";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import {
  listPublicMessages,
  sendPublicMessage,
  reactPublicMessage,
  uploadPublicAudio,
  createInvite,
  listInvites,
  type PublicMessage,
} from "@/services/chat";
import { blockUser, unblockUser, listBlocks, createReport } from "@/services/moderation";
import { browseMembers, type MemberCard } from "@/services/users";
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
  replyToMessageId?: string | null;
  replyPreview?: ReplyPreviewUI | null;
  reactions?: { emoji: string; count: number; reacted_by_me: boolean }[];
  audioUrl?: string | null;
  audioDurationMs?: number | null;
  messageType?: string | null;
};

type SelectedProfileUser = {
  id: string;
  name: string;
  age: number;
  city: string;
  photo: string;
};

const REPORT_REASONS = [
  "Assédio / Ofensas",
  "Conteúdo sexual impróprio",
  "Golpe / Pedido de dinheiro",
  "Spam",
  "Falsidade / Perfil fake",
  "Outro",
];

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

function formatDuration(ms?: number | null) {
  if (!ms || ms <= 0) return null;
  const totalSec = Math.round(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function getMemberAvatar(member: MemberCard) {
  return resolvePhotoUrl(member.foto_url || "") || FALLBACK_AVATAR;
}

function getNameInitial(name: string) {
  return (name || "?").trim().charAt(0).toUpperCase();
}

const MAX_MESSAGES = 20;

const HEADER_PX = 56;
const BOTTOM_NAV_PX = 72;
const COMPOSER_PX = 72;
const REPLY_BAR_PX = 76;
const AUDIO_PREVIEW_PX = 148;
const FLOAT_GAP_PX = 10;

const GeneralChat = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [emojiOpen, setEmojiOpen] = useState(false);

  const [messages, setMessages] = useState<ChatMessageUI[]>([]);
  const [text, setText] = useState("");
  const [hasSentFirstMessage, setHasSentFirstMessage] = useState(false);

  const [selectedUser, setSelectedUser] = useState<SelectedProfileUser | null>(null);
  const [blockedIds, setBlockedIds] = useState<Set<number>>(new Set());
  const [sentPendingIds, setSentPendingIds] = useState<Set<number>>(new Set());

  const [communityMembers, setCommunityMembers] = useState<MemberCard[]>([]);
  const [communityLoading, setCommunityLoading] = useState(true);

  const [replyingTo, setReplyingTo] = useState<ChatMessageUI | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const lastIdRef = useRef<number>(0);

  const stickToBottomRef = useRef(true);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const didInitialScrollRef = useRef(false);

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

  const pressTimer = useRef<number | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportUser, setReportUser] = useState<SelectedProfileUser | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");

  const myId = useMemo(() => (user?.id != null ? String(user.id) : ""), [user?.id]);

  usePresencePing(60_000);

  const preferredGender = useMemo<"MASCULINO" | "FEMININO">(() => {
    if (user?.gender === "Masculino") return "FEMININO";
    return "MASCULINO";
  }, [user?.gender]);

  useEffect(() => {
    if (!myId) return;
    const saved = localStorage.getItem(`g40_sent_public_${myId}`) === "1";
    if (saved) setHasSentFirstMessage(true);
  }, [myId]);

  const visibleUserIds = useMemo(() => {
    const s = new Set<number>();

    for (const m of messages) {
      const id = Number(m.userId);
      if (Number.isFinite(id) && id > 0) s.add(id);
    }

    for (const member of communityMembers) {
      if (Number.isFinite(member.id) && member.id > 0) s.add(member.id);
    }

    if (myId) s.add(Number(myId));

    return Array.from(s);
  }, [messages, communityMembers, myId]);

  const { isOnline } = usePresence(visibleUserIds, 90_000);

  const selectedIsBlocked = useMemo(() => {
    if (!selectedUser) return false;
    return blockedIds.has(Number(selectedUser.id));
  }, [selectedUser, blockedIds]);

  const previewMembers = useMemo(() => {
    const hidden = new Set<number>();
    if (myId) hidden.add(Number(myId));
    for (const id of sentPendingIds) hidden.add(id);
    return communityMembers.filter((m) => !hidden.has(m.id)).slice(0, 8);
  }, [communityMembers, myId, sentPendingIds]);

  const extraBottomSpace =
    BOTTOM_NAV_PX +
    COMPOSER_PX +
    FLOAT_GAP_PX +
    (replyingTo ? REPLY_BAR_PX + FLOAT_GAP_PX : 0) +
    (pendingAudio ? AUDIO_PREVIEW_PX + FLOAT_GAP_PX : 0);

  const loadBlocks = async () => {
    try {
      const res = await listBlocks();
      const set = new Set<number>((res.items || []).map((x) => x.blocked_user_id));
      setBlockedIds(set);
    } catch {
      // silencioso
    }
  };

  const loadSentPending = async () => {
    try {
      const inv = await listInvites();
      setSentPendingIds(new Set((inv.sent_pending || []).map((x) => x.to_user_id)));
    } catch {
      // silencioso
    }
  };

  const loadCommunityMembers = async () => {
    try {
      setCommunityLoading(true);
      const res = await browseMembers({
        genero: preferredGender,
        limit: 24,
        offset: 0,
      });
      setCommunityMembers(res.items || []);
    } catch {
      setCommunityMembers([]);
    } finally {
      setCommunityLoading(false);
    }
  };

  const reloadSideData = async () => {
    await Promise.all([loadBlocks(), loadSentPending(), loadCommunityMembers()]);
  };

  const enrichMine = (ui: ChatMessageUI[]) => {
    return ui.map((x) => {
      if (x.userId === myId && user) {
        upsertUserCache({
          id: myId,
          name: user.name,
          photo: user.photo,
          age: user.age,
          city: user.city,
        });

        const myPhoto = resolvePhotoUrl(user.photo) || FALLBACK_AVATAR;

        return {
          ...x,
          userAge: user.age,
          userCity: user.city,
          userPhoto: myPhoto,
          userName: user.name,
        };
      }
      return x;
    });
  };

  const applyReactionToggle = (prev: ChatMessageUI[], messageId: string, emoji: string) => {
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
    setEmojiOpen(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const openProfileFromMessage = (msg: ChatMessageUI) => {
    setSelectedUser({
      id: msg.userId,
      name: msg.userName,
      age: msg.userAge || 0,
      city: msg.userCity || "—",
      photo: msg.userPhoto || FALLBACK_AVATAR,
    });
  };

  const openReportForMessage = (msg: ChatMessageUI) => {
    setReportUser({
      id: msg.userId,
      name: msg.userName,
      age: msg.userAge || 0,
      city: msg.userCity || "—",
      photo: msg.userPhoto || FALLBACK_AVATAR,
    });
    setReportReason(REPORT_REASONS[0]);
    setReportDetails("");
    setReportOpen(true);
  };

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

  useEffect(() => {
    if (!user || !myId) return;

    (async () => {
      try {
        await reloadSideData();

        const res = await listPublicMessages(undefined, MAX_MESSAGES);
        const uiAll = enrichMine(res.items.map(toUi));
        const ui = uiAll.length > MAX_MESSAGES ? uiAll.slice(uiAll.length - MAX_MESSAGES) : uiAll;

        setMessages(ui);

        const iSentAlready = ui.some((m) => m.userId === myId && (!!m.text?.trim() || !!m.audioUrl));
        setHasSentFirstMessage(iSentAlready);

        if (iSentAlready) localStorage.setItem(`g40_sent_public_${myId}`, "1");

        const maxId = res.items.reduce((acc, it) => Math.max(acc, it.id), 0);
        lastIdRef.current = maxId;
      } catch {
        toast({ title: "Erro ao carregar mensagens", variant: "destructive" });
      }
    })();
  }, [toast, user, myId, preferredGender]);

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

  useEffect(() => {
    let alive = true;

    async function tick() {
      if (!alive) return;
      if (document.visibilityState !== "visible") return;

      try {
        const since = lastIdRef.current || undefined;
        const res = await listPublicMessages(since, 20);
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

    async function tickSideData() {
      if (!alive) return;
      if (document.visibilityState !== "visible") return;

      await reloadSideData();
    }

    tick();
    tickSideData();

    const interval = setInterval(tick, 10_000);
    const sideInterval = setInterval(tickSideData, 20_000);

    const onVis = () => {
      if (document.visibilityState === "visible") {
        tick();
        tickSideData();
      }
    };

    document.addEventListener("visibilitychange", onVis);

    return () => {
      alive = false;
      clearInterval(interval);
      clearInterval(sideInterval);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [user, preferredGender]);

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
        title: "Seu navegador não suporta gravação de áudio aqui.",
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
        setEmojiOpen(false);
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

  const onInviteChat = async (userId: string, inviteMessage: string) => {
    const userIdNum = Number(userId);

    setSentPendingIds((prev) => {
      const next = new Set(prev);
      next.add(userIdNum);
      return next;
    });

    try {
      await createInvite(userIdNum, inviteMessage);
      toast({ title: "Convite enviado ✅" });
      setSelectedUser(null);
      await reloadSideData();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        toast({
          title: "Convite já estava pendente",
          description: "Esse usuário já tinha um convite pendente e foi removido da lista.",
        });
        setSelectedUser(null);
        await reloadSideData();
        return;
      }

      setSentPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(userIdNum);
        return next;
      });

      const msg = e instanceof ApiError ? e.detail : "Erro ao enviar convite";
      toast({ title: msg, variant: "destructive" });
      throw e;
    }
  };

  const onBlock = async (userId: string) => {
    try {
      await blockUser(Number(userId));
      await loadBlocks();
      toast({ title: "Usuário bloqueado" });
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao bloquear";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const onUnblock = async (userId: string) => {
    try {
      await unblockUser(Number(userId));
      await loadBlocks();
      toast({ title: "Usuário desbloqueado" });
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao desbloquear";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const onReport = async (userId: string, reason: string, details?: string | null) => {
    try {
      await createReport({
        target_user_id: Number(userId),
        reason,
        details: details ?? null,
        context: "PUBLIC_CHAT",
        conversation_id: null,
      });
      toast({ title: "Denúncia enviada" });
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao denunciar";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const submitReport = async () => {
    if (!reportUser) return;

    try {
      await onReport(reportUser.id, reportReason, reportDetails?.trim() ? reportDetails.trim() : null);
      setReportOpen(false);
      setReportUser(null);
      setReportReason(REPORT_REASONS[0]);
      setReportDetails("");
    } catch {
      // toast já sai do onReport
    }
  };

  const onTouchStartReply = (m: ChatMessageUI) => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => startReply(m), 450);
  };

  const onTouchEndReply = () => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  return (
    <div className="h-full w-full bg-background">
      <div
        className="fixed top-0 left-0 right-0 z-50 bg-transparent"
        style={{ boxShadow: "0 1px 0 rgba(0,0,0,0.04)" }}
      >
        <div className="h-14 max-w-lg mx-auto bg-[#356548] text-white px-4 flex items-center justify-between">
          <p className="text-[20px] font-extrabold tracking-tight">Sala Geral</p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/app/members")}
              className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
              aria-label="Pesquisar membros"
              title="Pesquisar membros"
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/app/safety")}
              className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
              aria-label="Segurança"
              title="Segurança"
            >
              <MoreVertical className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={listRef}
        className="overflow-y-auto"
        style={{
          position: "fixed",
          top: HEADER_PX,
          left: 0,
          right: 0,
          bottom: extraBottomSpace,
        }}
      >
        <div className="max-w-lg mx-auto px-4 pt-3 pb-4">
          <div className="rounded-2xl border border-[#d5ddd6] bg-[#d9e5dd] px-3 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-start gap-2">
              <div className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-md bg-[#7da1d8] text-white shrink-0">
                <Info className="h-3.5 w-3.5" />
              </div>
              <p className="text-[12px] leading-5 text-foreground">
                Converse com todos, mas nunca envie dinheiro ou dados pessoais.
              </p>
            </div>
          </div>

          <section className="pt-5">
            <div className="mb-3 flex items-center gap-2">
              <Users2 className="h-4 w-4 text-[#5b2b86]" />
              <h2 className="text-[17px] font-extrabold text-foreground">Pessoas da comunidade</h2>
            </div>

            {communityLoading ? (
              <div className="text-sm text-muted-foreground">Carregando membros...</div>
            ) : previewMembers.length === 0 ? (
              <div className="text-sm text-muted-foreground">Nenhum membro disponível agora.</div>
            ) : (
              <>
                <div className="flex items-start gap-5 overflow-x-auto pb-2 scrollbar-none">
                  {previewMembers.map((member) => {
                    const photo = getMemberAvatar(member);
                    const userUI: SelectedProfileUser = {
                      id: String(member.id),
                      name: member.nome,
                      age: member.idade || 0,
                      city: member.cidade || "—",
                      photo,
                    };

                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => setSelectedUser(userUI)}
                        className="min-w-[64px] flex flex-col items-center text-center"
                        title={member.nome}
                      >
                        <div className="relative">
                          {photo && photo !== FALLBACK_AVATAR ? (
                            <img
                              src={photo}
                              alt={member.nome}
                              className="h-14 w-14 rounded-full object-cover bg-[#dfeadf]"
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                              }}
                            />
                          ) : (
                            <div className="h-14 w-14 rounded-full bg-[#dfeadf] flex items-center justify-center text-[#3b7a57] text-[22px] font-medium">
                              {getNameInitial(member.nome)}
                            </div>
                          )}

                          <span
                            className={[
                              "absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-background",
                              isOnline(member.id) ? "bg-emerald-500" : "bg-muted-foreground/35",
                            ].join(" ")}
                            title={isOnline(member.id) ? "Online" : "Offline"}
                          />
                        </div>

                        <p className="mt-2 text-[13px] leading-tight font-medium line-clamp-1 max-w-[78px]">
                          {member.nome}
                        </p>
                        <p className="text-[12px] text-muted-foreground">{member.idade || 0} anos</p>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => navigate("/app/members")}
                  className="mt-1 text-[15px] font-semibold text-[#28a745]"
                >
                  Ver todos os membros →
                </button>
              </>
            )}
          </section>

          <section className="pt-4 flex flex-col gap-4">
            {messages.map((msg) => {
              const isMe = msg.userId === myId;
              const userBlocked = blockedIds.has(Number(msg.userId));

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
                  <div className="max-w-[82%] min-w-0">
                    <div
                      className={[
                        "rounded-[18px] px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.05)]",
                        isMe
                          ? "bg-[#d9e5dd] text-foreground rounded-br-[8px]"
                          : "bg-white border border-[#e8e8e8] text-foreground rounded-bl-[8px]",
                      ].join(" ")}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <button
                          type="button"
                          onClick={() => openProfileFromMessage(msg)}
                          className="shrink-0"
                          title={msg.userName}
                        >
                          <img
                            src={msg.userPhoto || FALLBACK_AVATAR}
                            alt={msg.userName}
                            className="h-10 w-10 rounded-full object-cover bg-[#dfeadf]"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                            }}
                          />
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => openProfileFromMessage(msg)}
                                className="block w-full text-left"
                              >
                                <p className="block max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[14px] font-bold leading-none text-foreground">
                                  {msg.userName}
                                </p>
                              </button>

                              <p className="mt-1 block max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-[11px] leading-none text-muted-foreground">
                                {msg.userCity || "—"}
                                {isMe ? " · Você" : ""}
                                {!isMe && isOnline(Number(msg.userId)) ? " · Online" : ""}
                                {userBlocked ? " · Bloqueado" : ""}
                              </p>
                            </div>

                            <span className="shrink-0 text-[11px] text-muted-foreground">
                              {formatTime(msg.timestamp)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-1">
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

                        {msg.audioUrl && (
                          <div className={msg.replyPreview ? "mb-3" : "mb-2"}>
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

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-muted-foreground">
                          {!isMe && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 hover:text-primary"
                              onClick={() => openProfileFromMessage(msg)}
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              Conversar
                            </button>
                          )}

                          {!isMe && !userBlocked && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 hover:text-destructive"
                              onClick={() => onBlock(msg.userId)}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Bloquear
                            </button>
                          )}

                          {!isMe && userBlocked && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 hover:text-primary"
                              onClick={() => onUnblock(msg.userId)}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Desbloquear
                            </button>
                          )}

                          {!isMe && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 hover:text-destructive"
                              onClick={() => openReportForMessage(msg)}
                            >
                              <Flag className="h-3.5 w-3.5" />
                              Denunciar
                            </button>
                          )}

                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 hover:text-primary"
                            onClick={() => startReply(msg)}
                          >
                            <CornerUpLeft className="h-3.5 w-3.5" />
                            Responder
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            <div ref={bottomRef} />
          </section>
        </div>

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
              bottom: extraBottomSpace + 10,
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

      {replyingTo && (
        <div
          className="fixed left-0 right-0 z-50"
          style={{
            bottom: BOTTOM_NAV_PX + COMPOSER_PX + FLOAT_GAP_PX + (pendingAudio ? AUDIO_PREVIEW_PX + FLOAT_GAP_PX : 0),
            height: REPLY_BAR_PX,
          }}
        >
          <div className="h-full px-4 pb-3 flex items-end">
            <div className="max-w-lg mx-auto w-full">
              <div className="rounded-2xl border bg-card/95 backdrop-blur shadow-lg">
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="shrink-0 rounded-xl bg-muted p-2">
                    <CornerUpLeft className="h-5 w-5 text-muted-foreground" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold truncate">Respondendo a {replyingTo.userName}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {replyingTo.text || "Mensagem com áudio"}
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

      {pendingAudio && (
        <div
          className="fixed left-0 right-0 z-50"
          style={{
            bottom: BOTTOM_NAV_PX + COMPOSER_PX + FLOAT_GAP_PX,
            height: AUDIO_PREVIEW_PX,
          }}
        >
          <div className="h-full px-4 pb-3 flex items-end">
            <div className="max-w-lg mx-auto w-full">
              <div className="rounded-2xl border bg-card/95 backdrop-blur shadow-lg px-3 py-3 flex flex-col gap-3">
                <div className="w-full">
                  <p className="text-xs font-extrabold mb-1">🎙️ Áudio pronto</p>
                  <p className="text-[11px] text-muted-foreground">{formatDuration(pendingAudioMs) || "—"}</p>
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

      <div
        className="fixed left-0 right-0 z-40 bg-background"
        style={{
          bottom:
            BOTTOM_NAV_PX +
            COMPOSER_PX +
            FLOAT_GAP_PX +
            (replyingTo ? REPLY_BAR_PX + FLOAT_GAP_PX : 0) +
            (pendingAudio ? AUDIO_PREVIEW_PX + FLOAT_GAP_PX : 0),
        }}
      >
        {!pendingAudio && (
          <div className="max-w-lg mx-auto">
            <ChatSuggestions
              type="public"
              hasSentFirstMessage={hasSentFirstMessage}
              onSelect={(value) => setText(value)}
            />
          </div>
        )}
      </div>

      <div
        className="fixed left-0 right-0 z-50 border-t border-border bg-card"
        style={{ bottom: BOTTOM_NAV_PX, minHeight: COMPOSER_PX }}
      >
        <div className="max-w-lg mx-auto px-4 py-3">
          <div className="flex items-center gap-3">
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
                placeholder={
                  isRecording
                    ? `Gravando... ${formatDuration(recordingMs) || ""}`.trim()
                    : "Digite sua mensagem..."
                }
                className="h-12 w-full rounded-full border-0 bg-muted pl-12 pr-4 text-sm shadow-none"
                disabled={isSendingAudio || isRecording || !!pendingAudio}
              />
            </div>

            <button
              type="button"
              onClick={() => (isRecording ? stopRecording() : startRecording())}
              disabled={isSendingAudio || !!pendingAudio}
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
              disabled={isSendingAudio || isRecording || !!pendingAudio || !text.trim()}
              title="Enviar"
              aria-label="Enviar"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#39a55a] text-white disabled:opacity-50"
            >
              <Send className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </div>

      <UserProfileModal
        open={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        user={
          selectedUser
            ? {
              id: selectedUser.id,
              name: selectedUser.name,
              age: selectedUser.age || 0,
              city: selectedUser.city || "—",
              photo: selectedUser.photo || FALLBACK_AVATAR,
            }
            : null
        }
        isBlocked={selectedIsBlocked}
        onInviteChat={onInviteChat}
        onBlock={onBlock}
        onUnblock={onUnblock}
        onReport={onReport}
      />

      {reportOpen && reportUser && (
        <div className="fixed inset-0 z-[120] bg-black/45 flex items-end justify-center px-4 py-4">
          <div className="w-full max-w-md bg-card rounded-[28px] border border-border overflow-hidden shadow-2xl">
            <div className="px-5 py-5 flex items-center justify-between border-b border-border">
              <p className="text-[18px] font-extrabold text-foreground">Perfil</p>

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
                  src={reportUser.photo || FALLBACK_AVATAR}
                  alt={reportUser.name}
                  className="w-20 h-20 rounded-full object-cover bg-muted"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                  }}
                />

                <div className="min-w-0">
                  <p className="text-[18px] font-extrabold truncate">{reportUser.name}</p>
                  <p className="text-[14px] text-muted-foreground truncate">
                    {reportUser.age ? `${reportUser.age} anos` : "—"} · {reportUser.city || "—"}
                  </p>
                </div>
              </div>

              <p className="text-[16px] font-extrabold mb-3">Motivo da denúncia</p>

              <div className="space-y-3">
                {REPORT_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setReportReason(reason)}
                    className={[
                      "w-full text-left rounded-2xl border px-5 py-4 text-[15px] font-medium transition",
                      reportReason === reason
                        ? "border-[#5c8b6f] bg-[#edf3ef] text-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted/40",
                    ].join(" ")}
                  >
                    {reason}
                  </button>
                ))}
              </div>

              <div className="mt-5">
                <p className="text-[16px] font-extrabold mb-3">Detalhes (opcional)</p>

                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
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
                  onClick={submitReport}
                  className="h-12 flex-1 rounded-full bg-[#eda51c] text-white font-semibold"
                >
                  Enviar denúncia
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GeneralChat;