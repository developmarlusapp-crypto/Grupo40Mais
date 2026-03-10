// PATH: src/pages/app/Home.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, MoreVertical, Search, Users2, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { resolvePhotoUrl } from "@/lib/media";
import { ApiError } from "@/lib/api";
import { getUserFromCache, upsertUserCache } from "@/lib/userCache";
import { usePresence } from "@/hooks/usePresenceUsers";
import { usePresencePing } from "@/hooks/usePresencePing";
import UserProfileModal from "@/components/UserProfileModal";
import {
  listInvites,
  respondInvite,
  listPrivateConversations,
  createInvite,
  type PrivateInvite,
  type PrivateConversationItem,
} from "@/services/chat";
import { browseMembers, type MemberCard } from "@/services/users";
import { blockUser, unblockUser, listBlocks, createReport } from "@/services/moderation";

type InviteUI = {
  id: number;
  fromUserId: string;
  name: string;
  photo: string;
  age: number;
  city: string;
};

type ConversationUI = {
  id: string;
  participantId: string;
  participantName: string;
  participantPhoto: string;
  participantAge: number;
  participantCity: string;
  lastMessage: string;
  lastMessageTime: string;
};

type CommunityUserUI = {
  id: string;
  name: string;
  age: number;
  city: string;
  photo: string;
};

const Home = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [receivedInvites, setReceivedInvites] = useState<PrivateInvite[]>([]);
  const [sentPendingIds, setSentPendingIds] = useState<Set<number>>(new Set());
  const [convos, setConvos] = useState<PrivateConversationItem[]>([]);
  const [communityMembers, setCommunityMembers] = useState<MemberCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCommunityUser, setSelectedCommunityUser] = useState<CommunityUserUI | null>(null);
  const [blockedIds, setBlockedIds] = useState<Set<number>>(new Set());

  const inFlightRef = useRef(false);

  usePresencePing(60_000);

  const preferredGender = useMemo<"MASCULINO" | "FEMININO">(() => {
    if (user?.gender === "Masculino") return "FEMININO";
    return "MASCULINO";
  }, [user?.gender]);

  const selectedIsBlocked = useMemo(() => {
    if (!selectedCommunityUser) return false;
    return blockedIds.has(Number(selectedCommunityUser.id));
  }, [selectedCommunityUser, blockedIds]);

  const loadBlocks = async () => {
    try {
      const res = await listBlocks();
      setBlockedIds(new Set((res.items || []).map((x) => x.blocked_user_id)));
    } catch {
      // silencioso
    }
  };

  const reload = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    try {
      const [inv, cs, membersRes] = await Promise.all([
        listInvites(),
        listPrivateConversations(),
        browseMembers({
          genero: preferredGender,
          limit: 8,
          offset: 0,
        }),
      ]);

      setReceivedInvites(inv.received_pending || []);
      setSentPendingIds(new Set((inv.sent_pending || []).map((x) => x.to_user_id)));
      setConvos(cs.items || []);
      setCommunityMembers(membersRes.items || []);
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao carregar mensagens";
      toast({ title: msg, variant: "destructive" });
    } finally {
      setLoading(false);
      inFlightRef.current = false;
    }
  };

  useEffect(() => {
    let alive = true;

    async function tick() {
      if (!alive) return;
      if (document.visibilityState !== "visible") return;
      await reload();
    }

    tick();
    loadBlocks();

    const interval = setInterval(tick, 10_000);

    const onVis = () => {
      if (document.visibilityState === "visible") {
        tick();
        loadBlocks();
      }
    };

    document.addEventListener("visibilitychange", onVis);

    return () => {
      alive = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferredGender]);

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

      return {
        id: inv.id,
        fromUserId: id,
        name,
        photo,
        age,
        city,
      };
    });
  }, [receivedInvites]);

  const activeConvos: ConversationUI[] = useMemo(() => {
    const mapped = (convos || []).map((c: any) => {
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
        lastMessage:
          String(c.last_message_content || c.last_message || "").trim() || "Abrir conversa",
        lastMessageTime:
          c.last_message_created_at || c.updated_at || c.created_at || "",
      };
    });

    // ✅ deduplica por participante e mantém a conversa mais recente
    const byParticipant = new Map<string, ConversationUI>();

    for (const conv of mapped) {
      const existing = byParticipant.get(conv.participantId);

      if (!existing) {
        byParticipant.set(conv.participantId, conv);
        continue;
      }

      const currentTs = conv.lastMessageTime ? new Date(conv.lastMessageTime).getTime() : 0;
      const existingTs = existing.lastMessageTime ? new Date(existing.lastMessageTime).getTime() : 0;

      if (currentTs >= existingTs) {
        byParticipant.set(conv.participantId, conv);
      }
    }

    return Array.from(byParticipant.values()).sort((a, b) => {
      const ta = a.lastMessageTime ? new Date(a.lastMessageTime).getTime() : 0;
      const tb = b.lastMessageTime ? new Date(b.lastMessageTime).getTime() : 0;
      return tb - ta;
    });
  }, [convos]);

  const visibleIds = useMemo(() => {
    const ids = new Set<number>();

    for (const inv of pendingInvites) ids.add(Number(inv.fromUserId));
    for (const c of activeConvos) ids.add(Number(c.participantId));
    for (const m of communityMembers) ids.add(Number(m.id));

    return Array.from(ids).filter((n) => Number.isFinite(n) && n > 0);
  }, [pendingInvites, activeConvos, communityMembers]);

  const { isOnline } = usePresence(visibleIds, 90_000);

  const previewMembers = useMemo(() => {
    const hiddenIds = new Set<number>();

    pendingInvites.forEach((x) => hiddenIds.add(Number(x.fromUserId)));
    activeConvos.forEach((x) => hiddenIds.add(Number(x.participantId)));
    sentPendingIds.forEach((id) => hiddenIds.add(Number(id)));

    return communityMembers.filter((m) => !hiddenIds.has(m.id)).slice(0, 5);
  }, [communityMembers, pendingInvites, activeConvos, sentPendingIds]);

  const formatTime = (ts?: string) => {
    if (!ts) return "";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const openConversation = async (participant: {
    id: string;
    name: string;
    photo: string;
    age: number;
    city: string;
  }) => {
    const fresh = await listPrivateConversations();
    const match = (fresh.items || []).find(
      (x) => Number(x.other_user_id) === Number(participant.id)
    );

    if (!match) {
      await reload();
      return false;
    }

    navigate(`/app/messages/${match.conversation_id}`, {
      state: {
        otherUserId: String(match.other_user_id),
        otherUserName: match.other_user_nome || participant.name,
        otherUserPhoto: match.other_user_foto_url || participant.photo,
        otherUserAge: match.other_user_idade ?? participant.age,
        otherUserCity: match.other_user_cidade ?? participant.city,
      },
    });

    return true;
  };

  const acceptInvite = async (invite: InviteUI) => {
    try {
      await respondInvite(invite.id, "ACCEPT");
      toast({ title: "Convite aceito!" });

      const opened = await openConversation({
        id: invite.fromUserId,
        name: invite.name,
        photo: invite.photo,
        age: invite.age,
        city: invite.city,
      });

      if (!opened) {
        await reload();
      }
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

  const onInviteChat = async (userId: string) => {
    try {
      const userIdNum = Number(userId);

      setSentPendingIds((prev) => {
        const next = new Set(prev);
        next.add(userIdNum);
        return next;
      });

      await createInvite(userIdNum);

      toast({ title: "Convite enviado ✅" });
      setSelectedCommunityUser(null);
      await reload();
    } catch (e) {
      setSentPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(Number(userId));
        return next;
      });

      const msg = e instanceof ApiError ? e.detail : "Erro ao enviar convite";
      toast({ title: msg, variant: "destructive" });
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
        context: "PROFILE",
        conversation_id: null,
      });
      toast({ title: "Denúncia enviada" });
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao denunciar";
      toast({ title: msg, variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-background pb-24 max-w-lg mx-auto">
      <div className="bg-[#356548] text-white px-4 h-[72px] flex items-center justify-between">
        <p className="text-[18px] font-extrabold">Mensagens</p>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/app/members")}
            className="p-1"
            aria-label="Pesquisar membros"
            title="Pesquisar membros"
          >
            <Search className="h-5 w-5" />
          </button>
        </div>
      </div>

      <section className="px-4 pt-5">
        <h2 className="font-extrabold text-[16px] mb-3">Convites pendentes</h2>

        {pendingInvites.length === 0 ? (
          <div className="rounded-2xl bg-muted/35 px-4 py-4 text-sm text-muted-foreground">
            <p className="font-medium">Nenhum convite pendente no momento.</p>
            <p className="mt-1 text-xs text-muted-foreground/80">
              Quando alguém te convidar para conversar, vai aparecer aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center gap-3 bg-card rounded-2xl px-4 py-3 shadow-sm border border-border"
              >
                <div className="relative shrink-0">
                  <img
                    src={inv.photo}
                    alt={inv.name}
                    className="w-12 h-12 rounded-full object-cover bg-muted"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                    }}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{inv.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {inv.age ? `${inv.age} anos` : "—"} · {inv.city || "—"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => acceptInvite(inv)}
                  className="w-10 h-10 rounded-full bg-[#39a55a] flex items-center justify-center shrink-0"
                  title="Aceitar"
                  aria-label="Aceitar"
                >
                  <Check className="w-5 h-5 text-white" />
                </button>

                <button
                  type="button"
                  onClick={() => ignoreInvite(inv.id)}
                  className="w-10 h-10 rounded-full border border-border bg-background flex items-center justify-center shrink-0"
                  title="Ignorar"
                  aria-label="Ignorar"
                >
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="px-4 pt-6">
        <div className="rounded-[28px] border border-[#e7d7ca] bg-gradient-to-br from-[#fff8f2] to-[#f8efe7] px-5 py-6 shadow-[0_10px_30px_rgba(181,121,63,0.10)]">
          <div className="flex items-start justify-between gap-3">
            <div className="w-full">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f3e8ff] shadow-sm border border-[#eadbff]">
                  <Users2 className="h-5 w-5 text-[#6f3bb8]" />
                </div>

                <div>
                  <h2 className="font-extrabold text-[22px] leading-none text-[#1f2937]">
                    Pessoas da comunidade
                  </h2>
                  <div className="mt-1.5 h-1 w-24 rounded-full bg-gradient-to-r from-[#ffb36b] to-[#ff8a3d]" />
                </div>
              </div>

              <p className="mt-4 w-full text-[16px] leading-relaxed text-[#6b7280]">
                Conheça pessoas que também estão participando agora e encontre novas conversas.
              </p>
            </div>
          </div>

          {previewMembers.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-[#f1dfd1] bg-white/80 px-4 py-4 text-[15px] text-[#7b7280]">
              {loading ? "Carregando membros..." : "Nenhum membro disponível agora."}
            </div>
          ) : (
            <>
              <div className="mt-6 flex items-start gap-6 overflow-x-auto pb-2">
                {previewMembers.map((member) => {
                  const photo = resolvePhotoUrl(member.foto_url || "") || FALLBACK_AVATAR;
                  const online = isOnline(member.id);

                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() =>
                        setSelectedCommunityUser({
                          id: String(member.id),
                          name: member.nome,
                          age: member.idade || 0,
                          city: member.cidade || "—",
                          photo,
                        })
                      }
                      className="min-w-[96px] flex flex-col items-center text-center transition-transform duration-200 active:scale-[0.98]"
                      title={member.nome}
                    >
                      <div className="relative">
                        <div className="rounded-full p-[3px] bg-gradient-to-br from-[#ffd9b3] to-[#fff2e2] shadow-[0_6px_18px_rgba(255,138,61,0.18)]">
                          <div className="rounded-full bg-white p-[3px]">
                            <img
                              src={photo}
                              alt={member.nome}
                              className="w-[78px] h-[78px] rounded-full object-cover bg-[#f2ede8]"
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                              }}
                            />
                          </div>
                        </div>

                        {online && (
                          <span className="absolute bottom-[6px] right-[6px] h-4 w-4 rounded-full border-2 border-white bg-[#39a55a] shadow-sm" />
                        )}
                      </div>

                      <p className="mt-3 text-[15px] font-semibold leading-tight line-clamp-1 max-w-[96px] text-[#1f2937]">
                        {member.nome}
                      </p>

                      <p className="mt-1 text-[14px] text-[#7b7280]">
                        {member.idade} anos
                      </p>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => navigate("/app/members")}
                className="mt-6 w-full rounded-2xl bg-gradient-to-r from-[#ff9f43] to-[#ff7a1a] px-4 py-4 text-[17px] font-bold text-white shadow-[0_10px_20px_rgba(255,122,26,0.28)] transition-all duration-200 active:scale-[0.99]"
              >
                Explorar todos os membros
              </button>
            </>
          )}
        </div>
      </section>

      <section className="px-4 pt-8">
        <h2 className="font-extrabold text-[16px] mb-3">Conversas</h2>

        {activeConvos.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card px-4 py-5 text-sm text-muted-foreground shadow-sm">
            Você ainda não tem conversas privadas.
          </div>
        ) : (
          <div className="space-y-3">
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
                className="flex items-center gap-3 bg-card rounded-2xl px-4 py-3 shadow-sm border border-border cursor-pointer active:bg-muted transition-colors w-full text-left"
              >
                <div className="relative shrink-0">
                  <img
                    src={c.participantPhoto}
                    alt={c.participantName}
                    className="w-12 h-12 rounded-full object-cover bg-muted"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                    }}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{c.participantName}</p>
                  <p className="text-xs text-muted-foreground truncate">{c.lastMessage}</p>
                </div>

                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {formatTime(c.lastMessageTime)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <UserProfileModal
        open={!!selectedCommunityUser}
        onClose={() => setSelectedCommunityUser(null)}
        user={
          selectedCommunityUser
            ? {
              id: selectedCommunityUser.id,
              name: selectedCommunityUser.name,
              age: selectedCommunityUser.age || 0,
              city: selectedCommunityUser.city || "—",
              photo: selectedCommunityUser.photo || FALLBACK_AVATAR,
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

export default Home;