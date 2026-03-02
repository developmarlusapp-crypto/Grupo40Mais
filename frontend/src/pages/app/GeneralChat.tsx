// PATH: src/pages/app/GeneralChat.tsx

import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, ArrowDown, CornerUpLeft } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import UserProfileModal from "@/components/UserProfileModal";
import SafetyBanner from "@/components/SafetyBanner";
import { useToast } from "@/hooks/use-toast";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { listPublicMessages, sendPublicMessage, reactPublicMessage, type PublicMessage } from "@/services/chat";
import { blockUser, unblockUser, listBlocks, createReport } from "@/services/moderation";
import { createInvite } from "@/services/chat";
import { ApiError } from "@/lib/api";
import { upsertUserCache, getUserFromCache } from "@/lib/userCache";
import { resolvePhotoUrl } from "@/lib/media";
import { usePresence } from "@/hooks/usePresenceUsers";
import { usePresencePing } from "@/hooks/usePresencePing";
import ChatSuggestions from "@/components/ChatSuggestions";
import MessageReactions from "@/components/MessageReactions";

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

  // ✅ NOVO
  replyToMessageId?: string | null;
  replyPreview?: ReplyPreviewUI | null;
  reactions?: { emoji: string; count: number; reacted_by_me: boolean }[];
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
      ? { id: String(m.reply_preview.id), senderName: m.reply_preview.sender_nome, snippet: m.reply_preview.content_snippet }
      : null,
    reactions: m.reactions || [],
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

// ✅ NOVO: altura do card de resposta (mais bonito e com respiro)
const REPLY_BAR_PX = 72;

// ✅ altura do banner do topo (aprox). A gente mede via ref pra ficar perfeito.
const TOP_FALLBACK_PX = 72;

const GeneralChat = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [messages, setMessages] = useState<ChatMessageUI[]>([]);
  const [text, setText] = useState("");
  const [hasSentFirstMessage, setHasSentFirstMessage] = useState(false);
  const [selectedUser, setSelectedUser] = useState<ChatMessageUI | null>(null);
  const [blockedIds, setBlockedIds] = useState<Set<number>>(new Set());

  // ✅ NOVO: reply state
  const [replyingTo, setReplyingTo] = useState<ChatMessageUI | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const topRef = useRef<HTMLDivElement>(null);
  const [topPx, setTopPx] = useState(TOP_FALLBACK_PX);

  const lastIdRef = useRef<number>(0);

  const stickToBottomRef = useRef(true);
  const [showScrollDown, setShowScrollDown] = useState(false);

  // ✅ garante scroll inicial após render (evita voltar pro topo ao reabrir)
  const didInitialScrollRef = useRef(false);

  // ✅ ID do usuário logado normalizado (evita string vs number)
  const myId = useMemo(() => (user?.id != null ? String(user.id) : ""), [user?.id]);

  // ✅ ping do logado (se o app está aberto, atualiza last_seen_at)
  usePresencePing(60_000);

  // ✅ IDs visíveis na tela (somente os que aparecem nas mensagens)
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

  const applyReactionToggle = (
    prev: any[],
    messageId: string,
    emoji: string
  ) => {
    return prev.map((m) => {
      if (m.id !== messageId) return m;

      const list = [...(m.reactions || [])];

      // ✅ 1) se eu já reagi com outro emoji, remover ele primeiro
      const mineIdx = list.findIndex((r) => r.reacted_by_me);
      if (mineIdx !== -1 && list[mineIdx].emoji !== emoji) {
        const cur = list[mineIdx];
        const nextCount = Math.max(0, (cur.count || 0) - 1);
        if (nextCount === 0) list.splice(mineIdx, 1);
        else list[mineIdx] = { ...cur, count: nextCount, reacted_by_me: false };
      }

      // ✅ 2) agora aplica toggle no emoji clicado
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

    // optimistic
    setMessages((prev) => applyReactionToggle(prev, messageId, emoji));

    try {
      await reactPublicMessage(Number(messageId), emoji);
    } catch (e) {
      // reverte (toggla de volta)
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
    (async () => {
      try {
        await loadBlocks();

        const res = await listPublicMessages(undefined, MAX_MESSAGES);
        const uiAll = enrichMine(res.items.map(toUi));
        const ui = uiAll.length > MAX_MESSAGES ? uiAll.slice(uiAll.length - MAX_MESSAGES) : uiAll;

        setMessages(ui);
        if (ui.length > 0) {
          setHasSentFirstMessage(true);
        }

        const maxId = res.items.reduce((acc, it) => Math.max(acc, it.id), 0);
        lastIdRef.current = maxId;

      } catch {
        toast({ title: "Erro ao carregar mensagens", variant: "destructive" });
      }
    })();
  }, [toast, user]);

  // ✅ scroll inicial só depois do DOM renderizar as mensagens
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
    const interval = setInterval(async () => {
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
    }, 10_000);

    return () => clearInterval(interval);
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

  const sendMessage = async () => {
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
      setReplyingTo(null); // ✅ limpa reply
      setHasSentFirstMessage(true);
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
          bottom: BOTTOM_NAV_PX + COMPOSER_PX + (replyingTo ? REPLY_BAR_PX : 0),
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

                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>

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
            style={{ bottom: BOTTOM_NAV_PX + COMPOSER_PX + 10 + (replyingTo ? REPLY_BAR_PX : 0) }}
            aria-label="Ir para a mensagem mais recente"
          >
            <div className="rounded-full shadow-lg border bg-background px-3 py-2 flex items-center gap-2">
              <ArrowDown className="h-4 w-4" />
              <span className="text-sm font-semibold">Descer</span>
            </div>
          </button>
        )}
      </div>

      {/* ✅ Reply bar acima do input (layout aprimorado) */}
      {replyingTo && (
        <div
          className="fixed left-0 right-0 z-50"
          style={{ bottom: BOTTOM_NAV_PX + COMPOSER_PX, height: REPLY_BAR_PX }}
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
                    X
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
          bottom: BOTTOM_NAV_PX + COMPOSER_PX + (replyingTo ? REPLY_BAR_PX : 0),
        }}
      >
        <ChatSuggestions
          type="public"
          hasSentFirstMessage={hasSentFirstMessage}
          onSelect={(value) => setText(value)}
        />
      </div>
      {/* ✅ INPUT FIXO */}
      <div
        className="fixed left-0 right-0 z-50 border-t border-border bg-card"
        style={{ bottom: BOTTOM_NAV_PX, height: COMPOSER_PX }}
      >
        <div className="h-full px-4 py-2 flex items-center">
          <div className="flex gap-3 max-w-2xl mx-auto w-full">
            <Input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
              placeholder="Digite sua mensagem..."
              className="min-h-[48px] text-base flex-1"
            />
            <Button onClick={sendMessage} className="min-h-[48px] min-w-[48px] px-4">
              <Send className="h-5 w-5" />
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