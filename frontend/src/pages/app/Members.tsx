// PATH: src/pages/app/Members.tsx
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { browseMembers, type MemberCard } from "@/services/users";
import { createInvite, listInvites } from "@/services/chat";
import { ApiError } from "@/lib/api";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { resolvePhotoUrl } from "@/lib/media";
import { usePresence } from "@/hooks/usePresenceUsers";
import { usePresencePing } from "@/hooks/usePresencePing";
import {
    UserPlus,
    Users2,
    RefreshCw,
    ChevronLeft,
    ChevronRight,
    MapPin,
    Calendar,
    X,
} from "lucide-react";

type GenderFilter = "MASCULINO" | "FEMININO";

export default function Members() {
    const { toast } = useToast();
    const qc = useQueryClient();

    const [gender, setGender] = useState<GenderFilter>("FEMININO");
    const [offset, setOffset] = useState(0);
    const limit = 24;

    // ✅ ping do logado
    usePresencePing(60_000);

    // ✅ Para ocultar imediatamente após clicar (UX)
    const [hiddenIds, setHiddenIds] = useState<Set<number>>(new Set());

    // ✅ Modal simples para foto grande
    const [photoModal, setPhotoModal] = useState<{ open: boolean; url: string; name: string }>(() => ({
        open: false,
        url: "",
        name: "",
    }));

    // ✅ Buscar convites
    const { data: invitesData, isFetching: isFetchingInvites } = useQuery({
        queryKey: ["invites"],
        queryFn: () => listInvites(),
        staleTime: 10_000,
        refetchInterval: 15_000,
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

    const queryKey = useMemo(() => ["members", gender, offset], [gender, offset]);

    const { data, isLoading, isFetching, refetch } = useQuery({
        queryKey,
        queryFn: () => browseMembers({ genero: gender, limit, offset }),
        staleTime: 15_000,
    });

    const rawItems = data?.items ?? [];

    const items = useMemo(() => {
        return rawItems.filter((u) => !excludedIds.has(u.id));
    }, [rawItems, excludedIds]);

    const hasMore = data?.has_more ?? false;
    const total = data?.total ?? 0;

    const page = Math.floor(offset / limit) + 1;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const canPrev = offset > 0 && !isFetching;
    const canNext = hasMore && !isFetching;

    // ✅ presence só dos cards visíveis
    const visibleIds = useMemo(() => items.map((u) => u.id), [items]);
    const { isOnline } = usePresence(visibleIds, 90_000);

    function avatarUrl(u: MemberCard) {
        const raw = u.foto_url || "";
        if (!raw) return FALLBACK_AVATAR;
        return resolvePhotoUrl(raw) || FALLBACK_AVATAR;
    }

    function openPhoto(u: MemberCard) {
        const url = avatarUrl(u);
        if (!url || url === FALLBACK_AVATAR) return;
        setPhotoModal({ open: true, url, name: u.nome });
    }

    async function onInvite(userId: number) {
        setHiddenIds((prev) => {
            const next = new Set(prev);
            next.add(userId);
            return next;
        });

        try {
            await createInvite(userId);

            toast({
                title: "Convite enviado ✅",
                description: "A pessoa vai receber um pedido para conversar no privado.",
            });

            qc.invalidateQueries({ queryKey: ["invites"] });
        } catch (e: any) {
            setHiddenIds((prev) => {
                const next = new Set(prev);
                next.delete(userId);
                return next;
            });

            if (e instanceof ApiError) {
                if (e.status === 409) {
                    toast({
                        title: "Convite já estava pendente",
                        description: "Aguardando a pessoa aceitar ou rejeitar.",
                    });
                    qc.invalidateQueries({ queryKey: ["invites"] });
                    return;
                }

                toast({
                    title: "Erro",
                    description: e.message || "Não foi possível enviar o convite.",
                    variant: "destructive",
                });
                return;
            }

            toast({
                title: "Erro",
                description: "Não foi possível enviar o convite.",
                variant: "destructive",
            });
        }
    }

    return (
        <div className="px-4 py-6 pb-28">
            <div className="max-w-5xl mx-auto space-y-5">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Users2 className="h-6 w-6" />
                        <div>
                            <p className="text-xl font-bold leading-tight">Membros</p>
                            <p className="text-muted-foreground text-sm">{isLoading ? "Carregando..." : `${total} encontrados`}</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-auto sm:w-auto">
                        <div className="grid grid-cols-2 gap-2 w-full sm:hidden">
                            <Button
                                className="w-full"
                                variant={gender === "MASCULINO" ? "default" : "outline"}
                                onClick={() => {
                                    setGender("MASCULINO");
                                    setOffset(0);
                                }}
                            >
                                Masculino
                            </Button>
                            <Button
                                className="w-full"
                                variant={gender === "FEMININO" ? "default" : "outline"}
                                onClick={() => {
                                    setGender("FEMININO");
                                    setOffset(0);
                                }}
                            >
                                Feminino
                            </Button>
                        </div>

                        <div className="hidden sm:flex items-center gap-2">
                            <Button
                                variant={gender === "MASCULINO" ? "default" : "outline"}
                                onClick={() => {
                                    setGender("MASCULINO");
                                    setOffset(0);
                                }}
                            >
                                Masculino
                            </Button>
                            <Button
                                variant={gender === "FEMININO" ? "default" : "outline"}
                                onClick={() => {
                                    setGender("FEMININO");
                                    setOffset(0);
                                }}
                            >
                                Feminino
                            </Button>

                            <Button variant="outline" onClick={() => refetch()} disabled={isFetching} title="Atualizar lista">
                                <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
                            </Button>
                        </div>

                        <div className="sm:hidden w-full">
                            <Button
                                variant="outline"
                                onClick={() => refetch()}
                                disabled={isFetching}
                                title="Atualizar lista"
                                className="w-full justify-center"
                            >
                                <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
                                Atualizar
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Body */}
                {isLoading ? (
                    <div className="text-sm text-muted-foreground">Carregando membros...</div>
                ) : items.length === 0 ? (
                    <div className="text-sm text-muted-foreground">
                        Nenhum membro disponível no momento (ou você já enviou convite para todos desta página).
                    </div>
                ) : (
                    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                        {items.map((u) => (
                            <div key={u.id} className="card-warm p-4 hover:shadow-md transition-shadow">
                                <div className="flex items-center gap-4">
                                    <button
                                        type="button"
                                        onClick={() => openPhoto(u)}
                                        className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2"
                                        title="Abrir foto"
                                    >
                                        <div className="relative">
                                            <img src={avatarUrl(u)} alt={u.nome} className="h-16 w-16 rounded-full object-cover" />
                                            <span
                                                className={[
                                                    "absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-background",
                                                    isOnline(u.id) ? "bg-emerald-500" : "bg-muted-foreground/40",
                                                ].join(" ")}
                                                title={isOnline(u.id) ? "Online" : "Offline"}
                                            />
                                        </div>
                                    </button>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="font-bold text-base truncate">{u.nome}</p>
                                            <span className="text-xs text-muted-foreground shrink-0">
                                                {isOnline(u.id) ? "Online" : "Offline"}
                                            </span>
                                        </div>

                                        <div className="mt-1 flex flex-col gap-1">
                                            <div className="flex items-center gap-2 text-sm text-muted-foreground truncate">
                                                <MapPin className="h-4 w-4" />
                                                <span className="truncate">{u.cidade}</span>
                                            </div>

                                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                <Calendar className="h-4 w-4" />
                                                <span>{u.idade} anos</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* CTA */}
                                <div className="mt-4">
                                    <Button onClick={() => onInvite(u.id)} className="w-full" title="Enviar convite para conversa privada">
                                        <UserPlus className="h-4 w-4 mr-2" />
                                        Convidar para conversa privada
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Footer / Paginação */}
                <div className="pt-2">
                    <div className="hidden sm:flex items-center justify-between">
                        <Button variant="outline" disabled={!canPrev} onClick={() => setOffset((v) => Math.max(0, v - limit))}>
                            <ChevronLeft className="h-4 w-4 mr-2" />
                            Voltar
                        </Button>

                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>
                                Página {page} de {totalPages}
                            </span>
                            {(isFetching || isFetchingInvites) && <span>• Atualizando…</span>}
                        </div>

                        <Button disabled={!canNext} onClick={() => setOffset((v) => v + limit)}>
                            Mais
                            <ChevronRight className="h-4 w-4 ml-2" />
                        </Button>
                    </div>

                    <div className="sm:hidden grid gap-2">
                        <div className="grid grid-cols-2 gap-2">
                            <Button
                                variant="outline"
                                className="w-full justify-center"
                                disabled={!canPrev}
                                onClick={() => setOffset((v) => Math.max(0, v - limit))}
                            >
                                <ChevronLeft className="h-5 w-5 mr-2" />
                                Voltar
                            </Button>

                            <Button className="w-full justify-center" disabled={!canNext} onClick={() => setOffset((v) => v + limit)}>
                                Mais
                                <ChevronRight className="h-5 w-5 ml-2" />
                            </Button>
                        </div>

                        <div className="text-center text-xs text-muted-foreground">
                            Página {page} de {totalPages}
                            {(isFetching || isFetchingInvites) ? " • Atualizando…" : ""}
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal foto grande */}
            {photoModal.open && (
                <div
                    className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
                    onClick={() => setPhotoModal({ open: false, url: "", name: "" })}
                >
                    <div
                        className="bg-background rounded-xl max-w-md w-full overflow-hidden shadow-lg"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between p-3 border-b">
                            <p className="font-semibold truncate pr-2">{photoModal.name}</p>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setPhotoModal({ open: false, url: "", name: "" })}
                                title="Fechar"
                            >
                                <X className="h-5 w-5" />
                            </Button>
                        </div>

                        <div className="p-4 flex items-center justify-center">
                            <img src={photoModal.url} alt={photoModal.name} className="max-h-[70vh] w-auto rounded-lg object-contain" />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}