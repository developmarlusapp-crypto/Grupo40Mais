// PATH: src/pages/app/Messages.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { MessageCircle, Check, X } from "lucide-react";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { ApiError } from "@/lib/api";
import {
  listInvites,
  respondInvite,
  listPrivateConversations,
  type PrivateInvite,
  type PrivateConversationItem,
} from "@/services/chat";
import { upsertUserCache, getUserFromCache } from "@/lib/userCache";
import { resolvePhotoUrl } from "@/lib/media";
import { usePresence } from "@/hooks/usePresenceUsers";
import { usePresencePing } from "@/hooks/usePresencePing";

type PrivateConversationUI = {
  id: string;
  participantId: string;
  participantName: string;
  participantPhoto: string;
  participantAge: number;
  participantCity: string;
  lastMessage: string;
  lastMessageTime: string;
};

type InviteUI = {
  id: number;
  fromUserId: string;
  name: string;
  photo: string;
  age: number;
  city: string;
};

const Messages = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [receivedInvites, setReceivedInvites] = useState<PrivateInvite[]>([]);
  const [convos, setConvos] = useState<PrivateConversationItem[]>([]);

  usePresencePing(60_000);

  // ✅ evita overlap de chamadas
  const inFlightRef = useRef(false);

  const reload = async () => {
    // ✅ não empilha requests se o intervalo disparar de novo
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    try {
      const inv = await listInvites();
      setReceivedInvites(inv.received_pending || []);

      const cs = await listPrivateConversations();
      setConvos(cs.items || []);
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao carregar mensagens";
      toast({ title: msg, variant: "destructive" });
    } finally {
      inFlightRef.current = false;
    }
  };

  useEffect(() => {
    let alive = true;

    async function tick() {
      if (!alive) return;

      // ✅ se aba não está visível, não faz polling
      if (document.visibilityState !== "visible") return;

      await reload();
    }

    // ✅ primeira carga
    tick();

    // ✅ polling mais leve e profissional
    const POLL_MS = 10_000;
    const i = setInterval(tick, POLL_MS);

    // ✅ ao voltar pra aba, faz refresh imediato
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      alive = false;
      clearInterval(i);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pendingInvites: InviteUI[] = useMemo(() => {
    return (receivedInvites || []).map((inv) => {
      const id = String(inv.from_user_id);
      const cached = getUserFromCache(id);

      const rawPhoto = inv.from_user_foto_url || cached?.photo || "";
      const photo = resolvePhotoUrl(rawPhoto) || FALLBACK_AVATAR;

      const name = inv.from_user_nome || cached?.name || `Usuário #${id}`;
      const age = (inv.from_user_idade ?? cached?.age ?? 0) || 0;
      const city = (inv.from_user_cidade ?? cached?.city ?? "—") || "—";

      upsertUserCache({
        id,
        name,
        photo: inv.from_user_foto_url || cached?.photo,
        age: inv.from_user_idade ?? cached?.age,
        city: inv.from_user_cidade ?? cached?.city,
      });

      return { id: inv.id, fromUserId: id, name, photo, age, city };
    });
  }, [receivedInvites]);

  const activeConvos: PrivateConversationUI[] = useMemo(() => {
    return (convos || []).map((c) => {
      const id = String(c.other_user_id);
      const cached = getUserFromCache(id);

      const rawPhoto = c.other_user_foto_url || cached?.photo || "";
      const photo = resolvePhotoUrl(rawPhoto) || FALLBACK_AVATAR;

      const age = (c.other_user_idade ?? cached?.age ?? 0) || 0;
      const city = (c.other_user_cidade ?? cached?.city ?? "—") || "—";

      upsertUserCache({
        id,
        name: c.other_user_nome,
        photo: c.other_user_foto_url || cached?.photo,
        age: c.other_user_idade ?? cached?.age,
        city: c.other_user_cidade ?? cached?.city,
      });

      return {
        id: String(c.conversation_id),
        participantId: id,
        participantName: c.other_user_nome,
        participantPhoto: photo,
        participantAge: age,
        participantCity: city,
        lastMessage: "",
        lastMessageTime: new Date().toISOString(),
      };
    });
  }, [convos]);

  const visibleIds = useMemo(() => {
    const s = new Set<number>();
    for (const inv of pendingInvites) s.add(Number(inv.fromUserId));
    for (const c of activeConvos) s.add(Number(c.participantId));
    return Array.from(s).filter((n) => Number.isFinite(n) && n > 0);
  }, [pendingInvites, activeConvos]);

  const { isOnline } = usePresence(visibleIds, 90_000);

  const acceptInvite = async (inviteId: number) => {
    try {
      await respondInvite(inviteId, "ACCEPT");
      toast({ title: "Convite aceito!" });
      await reload();
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao aceitar convite";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const ignoreInvite = async (inviteId: number) => {
    try {
      await respondInvite(inviteId, "IGNORE");
      toast({ title: "Convite ignorado" });
      await reload();
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao ignorar convite";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  };

  return (
    <div className="px-4 py-6 max-w-md mx-auto pb-28">
      <h2 className="text-xl font-extrabold mb-2">Mensagens</h2>

      {pendingInvites.length > 0 && (
        <div className="mb-6">
          <h3 className="text-base font-bold text-muted-foreground mb-3">Convites pendentes</h3>

          <div className="flex flex-col gap-3">
            {pendingInvites.map((inv) => (
              <div key={inv.id} className="card-warm">
                <div className="flex items-center gap-3 mb-3">
                  <div className="relative">
                    <img
                      src={inv.photo}
                      alt={inv.name}
                      className="w-12 h-12 rounded-full object-cover"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                      }}
                    />
                    <span
                      className={[
                        "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background",
                        isOnline(inv.fromUserId) ? "bg-emerald-500" : "bg-muted-foreground/40",
                      ].join(" ")}
                      title={isOnline(inv.fromUserId) ? "Online" : "Offline"}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold truncate">{inv.name}</p>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {isOnline(inv.fromUserId) ? "Online" : "Offline"}
                      </span>
                    </div>

                    <p className="text-sm text-muted-foreground truncate">
                      {inv.age ? `${inv.age} anos` : "—"} · {inv.city || "—"}
                    </p>
                    <p className="text-sm text-muted-foreground">quer conversar com você</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button onClick={() => acceptInvite(inv.id)} className="btn-large flex-1">
                    <Check className="h-5 w-5 mr-2" /> Aceitar
                  </Button>
                  <Button variant="outline" onClick={() => ignoreInvite(inv.id)} className="btn-large flex-1">
                    <X className="h-5 w-5 mr-2" /> Ignorar
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}


      {activeConvos.length > 0 ? (
        <div className="flex flex-col gap-3">
          {activeConvos.map((c) => (
            <button
              key={c.id}
              onClick={() =>
                navigate(`/app/messages/${c.id}`, {
                  state: {
                    otherUserId: c.participantId,
                    otherUserName: c.participantName,
                    otherUserPhoto: c.participantPhoto,
                    otherUserAge: c.participantAge,
                    otherUserCity: c.participantCity,
                  },
                })
              }
              className="card-warm flex items-center gap-3 text-left hover:shadow-md transition-shadow"
            >
              <div className="relative">
                <img
                  src={c.participantPhoto}
                  alt={c.participantName}
                  className="w-14 h-14 rounded-full object-cover"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                  }}
                />
                <span
                  className={[
                    "absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-background",
                    isOnline(c.participantId) ? "bg-emerald-500" : "bg-muted-foreground/40",
                  ].join(" ")}
                  title={isOnline(c.participantId) ? "Online" : "Offline"}
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{c.participantName}</p>
                    <p className="text-xs text-muted-foreground">{isOnline(c.participantId) ? "Online" : "Offline"}</p>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0 ml-2">{formatTime(c.lastMessageTime)}</span>
                </div>
                <p className="text-muted-foreground text-sm truncate mt-1">{c.lastMessage || "Abrir conversa"}</p>
              </div>
            </button>
          ))}
        </div>
      ) : pendingInvites.length === 0 ? (
        <div className="text-center py-12">
          <MessageCircle className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground text-lg">Você ainda não tem conversas privadas.</p>
        </div>
      ) : null}

    </div>
  );
};

export default Messages;