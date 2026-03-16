// PATH: src/pages/app/Members.tsx

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, ChevronLeft, ChevronRight, Users2, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { browseMembers, type MemberCard } from "@/services/users";
import { createInvite, listInvites } from "@/services/chat";
import { blockUser, unblockUser, listBlocks, createReport } from "@/services/moderation";
import { ApiError } from "@/lib/api";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { resolvePhotoUrl } from "@/lib/media";
import { usePresence } from "@/hooks/usePresenceUsers";
import { usePresencePing } from "@/hooks/usePresencePing";
import UserProfileModal from "@/components/UserProfileModal";

type GenderFilter = "MASCULINO" | "FEMININO";

type SelectedMemberUI = {
    id: string;
    name: string;
    age: number;
    city: string;
    photo: string;
};

export default function Members() {
    const navigate = useNavigate();
    const { toast } = useToast();
    const qc = useQueryClient();

    const [gender, setGender] = useState<GenderFilter>("FEMININO");
    const [offset, setOffset] = useState(0);
    const limit = 24;
    const fetchBatch = 48;

    usePresencePing(60_000);

    const [hiddenIds, setHiddenIds] = useState<Set<number>>(new Set());
    const [blockedIds, setBlockedIds] = useState<Set<number>>(new Set());
    const [selectedMember, setSelectedMember] = useState<SelectedMemberUI | null>(null);

    const [poolByPage, setPoolByPage] = useState<Record<number, MemberCard[]>>({});
    const [fetchOffsetByPage, setFetchOffsetByPage] = useState<Record<number, number>>({});
    const [hasMoreByPage, setHasMoreByPage] = useState<Record<number, boolean>>({});
    const [loadingPool, setLoadingPool] = useState(false);

    const page = Math.floor(offset / limit) + 1;

    const { data: invitesData, isFetching: isFetchingInvites } = useQuery({
        queryKey: ["invites"],
        queryFn: () => listInvites(),
        staleTime: 10_000,
        refetchInterval: 15_000,
    });

    const { data: maleCount = 0 } = useQuery({
        queryKey: ["members-count", "MASCULINO"],
        queryFn: async () => {
            const res = await browseMembers({
                genero: "MASCULINO",
                limit: 1,
                offset: 0,
            });

            const total =
                typeof (res as any)?.total === "number"
                    ? (res as any).total
                    : typeof (res as any)?.count === "number"
                        ? (res as any).count
                        : typeof (res as any)?.total_items === "number"
                            ? (res as any).total_items
                            : Array.isArray((res as any)?.items)
                                ? (res as any).items.length
                                : 0;

            return total;
        },
        staleTime: 30_000,
        refetchInterval: 30_000,
    });

    const { data: femaleCount = 0 } = useQuery({
        queryKey: ["members-count", "FEMININO"],
        queryFn: async () => {
            const res = await browseMembers({
                genero: "FEMININO",
                limit: 1,
                offset: 0,
            });

            const total =
                typeof (res as any)?.total === "number"
                    ? (res as any).total
                    : typeof (res as any)?.count === "number"
                        ? (res as any).count
                        : typeof (res as any)?.total_items === "number"
                            ? (res as any).total_items
                            : Array.isArray((res as any)?.items)
                                ? (res as any).items.length
                                : 0;

            return total;
        },
        staleTime: 30_000,
        refetchInterval: 30_000,
    });

    const sentPendingIds = useMemo(() => {
        const ids = new Set<number>();
        for (const inv of invitesData?.sent_pending ?? []) ids.add(inv.to_user_id);
        return ids;
    }, [invitesData]);

    const excludedIds = useMemo(() => {
        const s = new Set<number>();
        for (const id of sentPendingIds) s.add(id);
        for (const id of hiddenIds) s.add(id);
        return s;
    }, [sentPendingIds, hiddenIds]);

    const selectedIsBlocked = useMemo(() => {
        if (!selectedMember) return false;
        return blockedIds.has(Number(selectedMember.id));
    }, [selectedMember, blockedIds]);

    const currentPool = poolByPage[page] || [];

    const items = useMemo(() => {
        return currentPool.filter((u) => !excludedIds.has(u.id)).slice(0, limit);
    }, [currentPool, excludedIds, limit]);

    const filteredAvailableCount = useMemo(() => {
        return currentPool.filter((u) => !excludedIds.has(u.id)).length;
    }, [currentPool, excludedIds]);

    const visibleIds = useMemo(() => items.map((u) => u.id), [items]);
    const { isOnline } = usePresence(visibleIds, 90_000);

    const canPrev = page > 1 && !loadingPool && !isFetchingInvites;
    const canNext = (hasMoreByPage[page] ?? true) && !loadingPool && !isFetchingInvites;
    const isPageTransitioning = loadingPool || isFetchingInvites;

    function avatarUrl(u: MemberCard) {
        const raw = u.foto_url || "";
        if (!raw) return FALLBACK_AVATAR;
        return resolvePhotoUrl(raw) || FALLBACK_AVATAR;
    }

    async function loadBlocks() {
        try {
            const res = await listBlocks();
            setBlockedIds(new Set((res.items || []).map((x) => x.blocked_user_id)));
        } catch {
            // silencioso
        }
    }

    function resetPaginationState(nextGender?: GenderFilter) {
        const g = nextGender ?? gender;
        setPoolByPage({});
        setFetchOffsetByPage({});
        setHasMoreByPage({});
        setOffset(0);
        setHiddenIds(new Set());
        void ensurePageFilled(1, g, new Set(), sentPendingIds, true);
    }

    async function fetchMoreForPage(
        targetPage: number,
        targetGender: GenderFilter,
        replace = false
    ) {
        const currentFetchOffset = replace ? 0 : (fetchOffsetByPage[targetPage] ?? (targetPage - 1) * limit);
        const alreadyHasMore = replace ? true : (hasMoreByPage[targetPage] ?? true);

        if (!alreadyHasMore && !replace) return;

        setLoadingPool(true);
        try {
            const res = await browseMembers({
                genero: targetGender,
                limit: fetchBatch,
                offset: currentFetchOffset,
            });

            const incoming = res.items || [];

            setPoolByPage((prev) => {
                const base = replace ? [] : (prev[targetPage] || []);
                const map = new Map<number, MemberCard>();

                for (const item of base) map.set(item.id, item);
                for (const item of incoming) map.set(item.id, item);

                return {
                    ...prev,
                    [targetPage]: Array.from(map.values()),
                };
            });

            setFetchOffsetByPage((prev) => ({
                ...prev,
                [targetPage]: currentFetchOffset + incoming.length,
            }));

            setHasMoreByPage((prev) => ({
                ...prev,
                [targetPage]: !!res.has_more,
            }));
        } finally {
            setLoadingPool(false);
        }
    }

    async function ensurePageFilled(
        targetPage: number,
        targetGender: GenderFilter = gender,
        localHiddenIds: Set<number> = hiddenIds,
        localSentPendingIds: Set<number> = sentPendingIds,
        replace = false
    ) {
        let guard = 0;
        let nextPool = replace ? [] : [...(poolByPage[targetPage] || [])];
        let nextFetchOffset = replace
            ? 0
            : (fetchOffsetByPage[targetPage] ?? (targetPage - 1) * limit);
        let nextHasMore = replace ? true : (hasMoreByPage[targetPage] ?? true);

        while (guard < 10) {
            guard += 1;

            const visible = nextPool.filter(
                (u) => !localHiddenIds.has(u.id) && !localSentPendingIds.has(u.id)
            );

            if (visible.length >= limit) break;
            if (!nextHasMore) break;

            const res = await browseMembers({
                genero: targetGender,
                limit: fetchBatch,
                offset: nextFetchOffset,
            });

            const incoming = res.items || [];
            const map = new Map<number, MemberCard>();

            for (const item of nextPool) map.set(item.id, item);
            for (const item of incoming) map.set(item.id, item);

            nextPool = Array.from(map.values());
            nextFetchOffset += incoming.length;
            nextHasMore = !!res.has_more;
        }

        setPoolByPage((prev) => ({
            ...prev,
            [targetPage]: nextPool,
        }));

        setFetchOffsetByPage((prev) => ({
            ...prev,
            [targetPage]: nextFetchOffset,
        }));

        setHasMoreByPage((prev) => ({
            ...prev,
            [targetPage]: nextHasMore,
        }));
    }

    useEffect(() => {
        let cancelled = false;

        (async () => {
            if ((poolByPage[page] || []).length > 0) return;
            if (cancelled) return;
            await ensurePageFilled(page);
        })();

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page]);

    useEffect(() => {
        let cancelled = false;

        (async () => {
            if (cancelled) return;
            if (filteredAvailableCount >= limit) return;
            await ensurePageFilled(page);
        })();

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, filteredAvailableCount, sentPendingIds, hiddenIds]);

    const totalPages = useMemo(() => {
        const knownPages = Object.keys(hasMoreByPage).length;
        return Math.max(page, knownPages || 1);
    }, [hasMoreByPage, page]);

    const visibleCount = items.length;

    const goNextPage = async () => {
        if (isPageTransitioning) return;

        const nextPage = page + 1;
        setOffset((nextPage - 1) * limit);

        if ((poolByPage[nextPage] || []).length === 0) {
            await ensurePageFilled(nextPage);
        }
    };

    const goPrevPage = () => {
        if (isPageTransitioning || page === 1) return;
        const prevPage = page - 1;
        setOffset((prevPage - 1) * limit);
    };

    async function onInvite(userId: number, inviteMessage: string) {
        const nextHidden = new Set(hiddenIds);
        nextHidden.add(userId);
        setHiddenIds(nextHidden);

        try {
            await createInvite(userId, inviteMessage);

            toast({
                title: "Convite enviado ✅",
                description: "A pessoa vai receber um pedido para conversar no privado.",
            });

            qc.invalidateQueries({ queryKey: ["invites"] });
            setSelectedMember(null);

            await ensurePageFilled(page, gender, nextHidden, sentPendingIds);
        } catch (e: any) {
            if (e instanceof ApiError && e.status === 409) {
                toast({
                    title: "Convite já estava pendente",
                    description: "Aguardando a pessoa aceitar ou rejeitar.",
                });
                qc.invalidateQueries({ queryKey: ["invites"] });
                setSelectedMember(null);

                await ensurePageFilled(page, gender, nextHidden, sentPendingIds);
                return;
            }

            setHiddenIds((prev) => {
                const next = new Set(prev);
                next.delete(userId);
                return next;
            });

            if (e instanceof ApiError) {
                toast({
                    title: "Erro",
                    description: e.message || "Não foi possível enviar o convite.",
                    variant: "destructive",
                });
                throw e;
            }

            toast({
                title: "Erro",
                description: "Não foi possível enviar o convite.",
                variant: "destructive",
            });
            throw e;
        }
    }

    async function onBlock(userId: string) {
        try {
            await blockUser(Number(userId));
            await loadBlocks();
            toast({ title: "Usuário bloqueado" });
        } catch (e) {
            const msg = e instanceof ApiError ? e.detail : "Erro ao bloquear";
            toast({ title: msg, variant: "destructive" });
        }
    }

    async function onUnblock(userId: string) {
        try {
            await unblockUser(Number(userId));
            await loadBlocks();
            toast({ title: "Usuário desbloqueado" });
        } catch (e) {
            const msg = e instanceof ApiError ? e.detail : "Erro ao desbloquear";
            toast({ title: msg, variant: "destructive" });
        }
    }

    async function onReport(userId: string, reason: string, details?: string | null) {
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
    }

    return (
        <div className="min-h-screen bg-background pb-24">
            <div className="max-w-lg mx-auto">
                <div className="bg-[#356548] text-white px-4 h-[72px] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 transition"
                            aria-label="Voltar"
                            title="Voltar"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </button>

                        <p className="text-[22px] font-extrabold">Membros</p>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                if (isPageTransitioning) return;
                                resetPaginationState();
                                qc.invalidateQueries({ queryKey: ["members-count", "MASCULINO"] });
                                qc.invalidateQueries({ queryKey: ["members-count", "FEMININO"] });
                            }}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 transition disabled:opacity-50"
                            aria-label="Atualizar membros"
                            title="Atualizar membros"
                            disabled={isPageTransitioning}
                        >
                            <Search className="h-5 w-5" />
                        </button>
                    </div>
                </div>

                <div className="px-4 pt-5">
                    <div className="mb-5 grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                if (isPageTransitioning) return;
                                setGender("MASCULINO");
                                resetPaginationState("MASCULINO");
                            }}
                            disabled={isPageTransitioning}
                            className={[
                                "h-11 rounded-2xl border text-sm font-semibold transition disabled:opacity-50",
                                gender === "MASCULINO"
                                    ? "border-[#356548] bg-[#356548] text-white"
                                    : "border-border bg-card text-foreground",
                            ].join(" ")}
                        >
                            Masculino ({maleCount})
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                if (isPageTransitioning) return;
                                setGender("FEMININO");
                                resetPaginationState("FEMININO");
                            }}
                            disabled={isPageTransitioning}
                            className={[
                                "h-11 rounded-2xl border text-sm font-semibold transition disabled:opacity-50",
                                gender === "FEMININO"
                                    ? "border-[#356548] bg-[#356548] text-white"
                                    : "border-border bg-card text-foreground",
                            ].join(" ")}
                        >
                            Feminino ({femaleCount})
                        </button>
                    </div>

                    <div className="mb-4 flex items-center gap-2">
                        <Users2 className="h-4 w-4 text-[#5b2b86]" />
                        <p className="text-sm font-semibold text-muted-foreground">
                            {loadingPool && items.length === 0 ? "Carregando membros..." : `${visibleCount} nesta página`}
                        </p>
                    </div>

                    {loadingPool && items.length === 0 ? (
                        <div className="text-sm text-muted-foreground">Carregando membros...</div>
                    ) : items.length === 0 ? (
                        <div className="rounded-2xl bg-muted/35 px-4 py-4 text-sm text-muted-foreground">
                            <p className="font-medium">Nenhum membro disponível no momento.</p>
                            <p className="mt-1 text-xs text-muted-foreground/80">
                                Você já pode ter convidado todos os membros disponíveis para este filtro.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {items.map((u) => (
                                <button
                                    key={u.id}
                                    type="button"
                                    disabled={isPageTransitioning}
                                    onClick={async () => {
                                        if (isPageTransitioning) return;

                                        await loadBlocks();
                                        setSelectedMember({
                                            id: String(u.id),
                                            name: u.nome,
                                            age: u.idade || 0,
                                            city: u.cidade || "—",
                                            photo: avatarUrl(u),
                                        });
                                    }}
                                    className={[
                                        "rounded-2xl border border-border bg-card px-3 py-4 shadow-sm transition hover:shadow-md active:scale-[0.99]",
                                        isPageTransitioning ? "pointer-events-none opacity-70" : "",
                                    ].join(" ")}
                                    title={u.nome}
                                >
                                    <div className="flex flex-col items-center text-center">
                                        <div className="relative">
                                            <img
                                                src={avatarUrl(u)}
                                                alt={u.nome}
                                                className="h-16 w-16 rounded-full object-cover bg-[#dfeadf]"
                                                onError={(e) => {
                                                    const img = e.currentTarget;
                                                    if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                                                }}
                                            />
                                            <span
                                                className={[
                                                    "absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card",
                                                    isOnline(u.id) ? "bg-emerald-500" : "bg-muted-foreground/40",
                                                ].join(" ")}
                                                title={isOnline(u.id) ? "Online" : "Offline"}
                                            />
                                        </div>

                                        <span className="mt-3 max-w-full truncate text-[15px] font-semibold leading-tight">
                                            {u.nome}
                                        </span>

                                        <span className="mt-1 text-xs text-muted-foreground">
                                            {u.idade} anos
                                        </span>

                                        <span className="max-w-full truncate text-xs text-muted-foreground">
                                            {u.cidade}
                                        </span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="pt-8 pb-4">
                        <div className="grid gap-2">
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    className="h-11 w-full rounded-2xl border border-border bg-card text-sm font-semibold disabled:opacity-50"
                                    disabled={!canPrev}
                                    onClick={goPrevPage}
                                >
                                    <span className="inline-flex items-center justify-center gap-2">
                                        <ChevronLeft className="h-4 w-4" />
                                        Voltar
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    className="h-11 w-full rounded-2xl border border-[#356548] bg-[#356548] text-sm font-semibold text-white disabled:opacity-50"
                                    disabled={!canNext}
                                    onClick={goNextPage}
                                >
                                    <span className="inline-flex items-center justify-center gap-2">
                                        Mais
                                        <ChevronRight className="h-4 w-4" />
                                    </span>
                                </button>
                            </div>

                            <div className="text-center text-xs text-muted-foreground">
                                Página {page} de {totalPages}
                                {isPageTransitioning ? " • Atualizando…" : ""}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <UserProfileModal
                open={!!selectedMember}
                onClose={() => setSelectedMember(null)}
                user={
                    selectedMember
                        ? {
                            id: selectedMember.id,
                            name: selectedMember.name,
                            age: selectedMember.age || 0,
                            city: selectedMember.city || "—",
                            photo: selectedMember.photo || FALLBACK_AVATAR,
                        }
                        : null
                }
                isBlocked={selectedIsBlocked}
                onInviteChat={(userId, inviteMessage) => onInvite(Number(userId), inviteMessage)}
                onBlock={onBlock}
                onUnblock={onUnblock}
                onReport={onReport}
            />
        </div>
    );
}