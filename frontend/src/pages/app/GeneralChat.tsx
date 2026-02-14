// PATH: src/pages/app/GeneralChat.tsx
import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import UserProfileModal from "@/components/UserProfileModal";
import SafetyBanner from "@/components/SafetyBanner";
import { useToast } from "@/hooks/use-toast";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { listPublicMessages, sendPublicMessage, type PublicMessage } from "@/services/chat";
import { blockUser, unblockUser, listBlocks, createReport } from "@/services/moderation";
import { createInvite } from "@/services/chat";
import { ApiError } from "@/lib/api";
import { upsertUserCache, getUserFromCache } from "@/lib/userCache";
import { resolvePhotoUrl } from "@/lib/media";

type ChatMessageUI = {
  id: string;
  userId: string;
  userName: string;

  // Mantemos aqui porque o modal usa (mas NÃO mostramos na UI do chat)
  userAge: number;
  userCity: string;

  userPhoto: string;
  text: string;
  timestamp: string;
};

function toUi(m: PublicMessage): ChatMessageUI {
  const cached = getUserFromCache(String(m.sender_user_id));

  const rawPhoto = m.sender_foto_url || cached?.photo || "";
  const photo = resolvePhotoUrl(rawPhoto) || FALLBACK_AVATAR;

  const age = (m.sender_idade ?? cached?.age ?? 0) || 0;
  const city = (m.sender_cidade ?? cached?.city ?? "—") || "—";

  // cacheia o que chegar (salva RAW, render resolve)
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
  };
}

const GeneralChat = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [messages, setMessages] = useState<ChatMessageUI[]>([]);
  const [text, setText] = useState("");
  const [selectedUser, setSelectedUser] = useState<ChatMessageUI | null>(null);

  const [blockedIds, setBlockedIds] = useState<Set<number>>(new Set());

  const bottomRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef<number>(0);

  const selectedIsBlocked = useMemo(() => {
    if (!selectedUser) return false;
    return blockedIds.has(Number(selectedUser.userId));
  }, [selectedUser, blockedIds]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadBlocks = async () => {
    try {
      const res = await listBlocks();
      const set = new Set<number>((res.items || []).map((x) => x.blocked_user_id));
      setBlockedIds(set);
    } catch {
      // silencioso
    }
  };

  // initial load
  useEffect(() => {
    (async () => {
      try {
        await loadBlocks();

        const res = await listPublicMessages(undefined, 100);
        const ui = res.items.map(toUi);

        // enriquece o próprio usuário
        const enriched = ui.map((x) => {
          if (x.userId === user?.id) {
            upsertUserCache({ id: user.id, name: user.name, photo: user.photo, age: user.age, city: user.city });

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

        setMessages(enriched);

        const maxId = res.items.reduce((acc, it) => Math.max(acc, it.id), 0);
        lastIdRef.current = maxId;
      } catch {
        toast({ title: "Erro ao carregar mensagens", variant: "destructive" });
      }
    })();
  }, [toast, user]);

  // polling mensagens
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const since = lastIdRef.current || undefined;
        const res = await listPublicMessages(since, 200);
        if (!res.items.length) return;

        const ui = res.items.map(toUi).map((x) => {
          if (x.userId === user?.id) {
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

        setMessages((prev) => [...prev, ...ui]);
        const maxId = res.items.reduce((acc, it) => Math.max(acc, it.id), lastIdRef.current);
        lastIdRef.current = maxId;
      } catch {
        // ignore
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [user]);

  // polling bloqueios
  useEffect(() => {
    loadBlocks();
    const i = setInterval(loadBlocks, 4000);
    return () => clearInterval(i);
  }, []);

  const sendMessage = async () => {
    if (!text.trim() || !user) return;

    try {
      const sent = await sendPublicMessage(text.trim());
      const ui = toUi(sent);

      ui.userAge = user.age;
      ui.userCity = user.city;
      ui.userPhoto = resolvePhotoUrl(user.photo) || FALLBACK_AVATAR;
      ui.userName = user.name;

      setMessages((prev) => [...prev, ui]);
      setText("");
      lastIdRef.current = Math.max(lastIdRef.current, sent.id);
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

  return (
    <div className="flex flex-col h-[calc(100vh-140px)]">
      {/* ✅ mantém o superior */}
      <div className="px-4 pt-3">
        <SafetyBanner />
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-4">
        {messages.map((msg) => {
          const isMe = msg.userId === user?.id;

          return (
            <div key={msg.id} className="flex items-start gap-3">
              <button onClick={() => !isMe && setSelectedUser(msg)} className="shrink-0" disabled={isMe}>
                <img
                  src={msg.userPhoto || FALLBACK_AVATAR}
                  alt={msg.userName}
                  className="w-10 h-10 rounded-full object-cover"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                  }}
                />
              </button>

              <div className="flex-1 min-w-0 flex flex-col">
                <button onClick={() => !isMe && setSelectedUser(msg)} className="text-left" disabled={isMe}>
                  <p className="font-bold text-sm">{msg.userName}</p>
                </button>

                {/* ✅ espaço entre nome e balão */}
                <div className="mt-2">
                  <p className="bg-muted rounded-2xl rounded-tl-md px-4 py-3 inline-block">
                    {msg.text}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border bg-card px-4 py-3">
        <div className="flex gap-3 max-w-2xl mx-auto">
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

      {/* ✅ idade/cidade continuam no modal */}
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
