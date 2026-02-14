// PATH: src/pages/app/Conversation.tsx
import { useState, useRef, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Send, ShieldOff, ShieldCheck, Flag } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import SafetyBanner from "@/components/SafetyBanner";
import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";
import {
  listPrivateMessages,
  sendPrivateMessage,
  listPrivateConversations,
  type PrivateMessage as ApiPrivateMessage,
} from "@/services/chat";
import { createReport, blockUser, unblockUser, listBlocks } from "@/services/moderation";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { upsertUserCache, getUserFromCache } from "@/lib/userCache";
import { resolvePhotoUrl } from "@/lib/media";

type PrivateMessageUI = {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
};

const toUi = (m: ApiPrivateMessage): PrivateMessageUI => ({
  id: String(m.id),
  conversationId: String(m.conversation_id),
  senderId: String(m.sender_user_id),
  senderName: m.sender_nome,
  text: m.content,
  timestamp: m.created_at,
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

const Conversation = () => {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as NavState;

  const { user } = useAuth();
  const { toast } = useToast();

  const convoIdNum = Number(conversationId || 0);

  const [messages, setMessages] = useState<PrivateMessageUI[]>([]);
  const [text, setText] = useState("");

  const [otherUser, setOtherUser] = useState<{
    id: string;
    name: string;
    photo: string;
    age?: number;
    city?: string;
  } | null>(null);

  const [blockedIds, setBlockedIds] = useState<Set<number>>(new Set());

  // denunciar
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState(reasons[0]);
  const [details, setDetails] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef<number>(0);

  const otherIsBlocked = useMemo(() => {
    if (!otherUser) return false;
    return blockedIds.has(Number(otherUser.id));
  }, [otherUser, blockedIds]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadBlocks = async () => {
    try {
      const res = await listBlocks();
      setBlockedIds(new Set((res.items || []).map((x) => x.blocked_user_id)));
    } catch {
      // ignore
    }
  };

  // carrega outro usuário (via state -> fallback: listPrivateConversations)
  useEffect(() => {
    (async () => {
      const cached = state.otherUserId ? getUserFromCache(state.otherUserId) : null;

      // veio do navigate state
      if (state.otherUserId && state.otherUserName) {
        const rawPhoto = state.otherUserPhoto || cached?.photo || "";
        const photo = resolvePhotoUrl(rawPhoto) || FALLBACK_AVATAR;

        setOtherUser({
          id: state.otherUserId,
          name: state.otherUserName,
          photo,
          age: state.otherUserAge ?? cached?.age,
          city: state.otherUserCity ?? cached?.city,
        });

        upsertUserCache({
          id: state.otherUserId,
          name: state.otherUserName,
          photo: state.otherUserPhoto || cached?.photo, // RAW
          age: state.otherUserAge ?? cached?.age,
          city: state.otherUserCity ?? cached?.city,
        });

        return;
      }

      // fallback: puxa conversas e acha o other_user_id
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
            city: match.other_user_cidade ?? c2?.city,
          });

          upsertUserCache({
            id,
            name: match.other_user_nome,
            photo: match.other_user_foto_url || c2?.photo, // RAW
            age: match.other_user_idade ?? c2?.age,
            city: match.other_user_cidade ?? c2?.city,
          });
        }
      } catch {
        // ignore
      }
    })();
  }, [convoIdNum, state.otherUserId, state.otherUserName, state.otherUserPhoto, state.otherUserAge, state.otherUserCity]);

  // initial load mensagens + bloqueios
  useEffect(() => {
    (async () => {
      if (!convoIdNum) return;
      try {
        await loadBlocks();

        const res = await listPrivateMessages(convoIdNum, undefined, 100);
        setMessages(res.items.map(toUi));

        const maxId = res.items.reduce((acc, it) => Math.max(acc, it.id), 0);
        lastIdRef.current = maxId;

        // cacheia remetentes se o backend mandar dados opcionais
        res.items.forEach((m) => {
          if (m.sender_foto_url || m.sender_idade || m.sender_cidade) {
            const cached = getUserFromCache(String(m.sender_user_id));
            upsertUserCache({
              id: String(m.sender_user_id),
              name: m.sender_nome,
              photo: m.sender_foto_url || cached?.photo, // RAW
              age: (m.sender_idade ?? undefined) || cached?.age,
              city: (m.sender_cidade ?? undefined) || cached?.city,
            });
          }
        });
      } catch {
        toast({ title: "Conversa não encontrada ou sem acesso.", variant: "destructive" });
      }
    })();
  }, [convoIdNum, toast]);

  // ✅ POLLING mensagens (isso é o que estava faltando)
  useEffect(() => {
    if (!convoIdNum) return;

    const interval = setInterval(async () => {
      try {
        const since = lastIdRef.current || undefined;
        const res = await listPrivateMessages(convoIdNum, since, 200);
        if (!res.items.length) return;

        setMessages((prev) => [...prev, ...res.items.map(toUi)]);

        const maxId = res.items.reduce((acc, it) => Math.max(acc, it.id), lastIdRef.current);
        lastIdRef.current = maxId;

        // cache opcional
        res.items.forEach((m) => {
          if (m.sender_foto_url || m.sender_idade || m.sender_cidade) {
            const cached = getUserFromCache(String(m.sender_user_id));
            upsertUserCache({
              id: String(m.sender_user_id),
              name: m.sender_nome,
              photo: m.sender_foto_url || cached?.photo,
              age: (m.sender_idade ?? undefined) || cached?.age,
              city: (m.sender_cidade ?? undefined) || cached?.city,
            });
          }
        });
      } catch {
        // ignore
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [convoIdNum]);

  // polling bloqueios
  useEffect(() => {
    loadBlocks();
    const i = setInterval(loadBlocks, 4000);
    return () => clearInterval(i);
  }, []);

  const sendMessage = async () => {
    if (!text.trim() || !user || !convoIdNum) return;

    try {
      const sent = await sendPrivateMessage(convoIdNum, text.trim());
      setMessages((prev) => [...prev, toUi(sent)]);
      setText("");
      lastIdRef.current = Math.max(lastIdRef.current, sent.id);
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Falha ao enviar";
      toast({ title: msg, variant: "destructive" });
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

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col h-[calc(100vh-60px)]">
      <div className="bg-card border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate("/app/messages")}>
          <ArrowLeft className="h-6 w-6" />
        </button>

        <img
          src={otherUser?.photo || FALLBACK_AVATAR}
          alt={otherUser?.name || "User"}
          className="w-10 h-10 rounded-full object-cover"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
          }}
        />

        <div className="flex-1 min-w-0">
          <p className="font-bold truncate">{otherUser?.name || "Conversa"}</p>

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
          <span className="text-sm font-semibold">{otherIsBlocked ? "Desbloquear" : "Bloquear"}</span>
        </button>

        <button
          onClick={() => setReportOpen(true)}
          className="px-2 py-1 flex items-center gap-2 text-muted-foreground hover:text-destructive"
          title="Denunciar"
        >
          <Flag className="h-5 w-5" />
          <span className="text-sm font-semibold">Denunciar</span>
        </button>
      </div>

      <div className="px-4 pt-3">
        <SafetyBanner compact />
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
        {messages.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">Envie uma mensagem para iniciar a conversa.</p>
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderId === user?.id;
            return (
              <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                <div className={isMe ? "chat-bubble-sent" : "chat-bubble-received"}>
                  <p>{msg.text}</p>
                  <p className={`text-xs mt-1 ${isMe ? "text-primary-foreground/60" : "text-muted-foreground"} text-right`}>
                    {formatTime(msg.timestamp)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border bg-card px-4 py-3">
        <div className="flex gap-3">
          <Input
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

      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center px-4 pb-4">
          <div className="w-full max-w-md bg-card rounded-2xl border border-border p-4">
            <p className="font-extrabold text-lg mb-2">Denunciar</p>
            <p className="text-sm text-muted-foreground mb-4">Selecione o motivo e, se quiser, descreva rapidamente.</p>

            <div className="flex flex-col gap-2">
              {reasons.map((r) => (
                <button
                  key={r}
                  onClick={() => setReason(r)}
                  className={`text-left px-4 py-3 rounded-xl border font-semibold ${reason === r ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                    }`}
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
    </div>
  );
};

export default Conversation;
