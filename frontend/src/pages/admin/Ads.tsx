// PATH: src/pages/admin/Ads.tsx
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import {
    adminListAds,
    adminCreateAd,
    adminDeleteAd,
    adminUpdateAd,
    type PlacementKey,
} from "@/services/ads";

const GROUPS: { title: string; items: { key: PlacementKey; label: string }[] }[] = [
    {
        title: "App (logado)",
        items: [
            { key: "APP_HOME_TOP", label: "Início — topo" },
            { key: "APP_HOME_BOTTOM", label: "Início — final" },
            { key: "APP_MEMBERS_TOP", label: "Membros — topo" },
            { key: "APP_MESSAGES_TOP", label: "Mensagens — topo" },
            { key: "APP_SAFETY_TOP", label: "Segurança — topo" },
            { key: "APP_PROFILE_BOTTOM", label: "Perfil — final" },
        ],
    },
    {
        title: "Chat",
        items: [
            { key: "APP_CHAT_GERAL_TOP", label: "Sala Geral — topo (abaixo do banner)" },
            { key: "APP_CONVERSATION_TOP", label: "Conversa privada — topo (abaixo do header)" },
        ],
    },
];

const Ads = () => {
    const { toast } = useToast();

    const [ads, setAds] = useState<any[]>([]);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);

    const [name, setName] = useState("");
    const [provider, setProvider] = useState("");
    const [scriptHtml, setScriptHtml] = useState("");
    const [notes, setNotes] = useState("");
    const [active, setActive] = useState(true);

    const [placements, setPlacements] = useState<PlacementKey[]>([]);
    const selectedCount = placements.length;

    const resetForm = () => {
        setName("");
        setProvider("");
        setScriptHtml("");
        setNotes("");
        setActive(true);
        setPlacements([]);
        setEditingId(null);
        setShowForm(false);
    };

    const load = async () => {
        try {
            const res = await adminListAds();
            setAds(res || []);
        } catch {
            toast({ title: "Erro ao carregar anúncios", variant: "destructive" });
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const togglePlacement = (key: PlacementKey) => {
        setPlacements((prev) => {
            const has = prev.includes(key);
            if (has) return prev.filter((x) => x !== key);
            return [...prev, key];
        });
    };

    const handleSubmit = async () => {
        if (!name || !scriptHtml) {
            toast({ title: "Nome e Script são obrigatórios", variant: "destructive" });
            return;
        }
        if (placements.length === 0) {
            toast({ title: "Selecione pelo menos 1 local de exibição", variant: "destructive" });
            return;
        }

        try {
            const payload = {
                name,
                provider: provider || null,
                script_html: scriptHtml,
                notes: notes || null,
                active: active ? 1 : 0,
                placements,
            };

            if (editingId) {
                await adminUpdateAd(editingId, payload);
                toast({ title: "Anúncio atualizado com sucesso" });
            } else {
                await adminCreateAd(payload);
                toast({ title: "Anúncio criado com sucesso" });
            }

            resetForm();
            load();
        } catch {
            toast({ title: "Erro ao salvar anúncio", variant: "destructive" });
        }
    };

    const toggleActive = async (ad: any) => {
        try {
            await adminUpdateAd(ad.id, { active: ad.active ? 0 : 1 });
            load();
        } catch {
            toast({ title: "Erro ao atualizar anúncio", variant: "destructive" });
        }
    };

    const handleDelete = async (id: number) => {
        try {
            await adminDeleteAd(id);
            toast({ title: "Anúncio removido" });
            load();
        } catch {
            toast({ title: "Erro ao excluir", variant: "destructive" });
        }
    };

    const handleEdit = (ad: any) => {
        setEditingId(ad.id);
        setName(ad.name || "");
        setProvider(ad.provider || "");
        setScriptHtml(ad.script_html || "");
        setNotes(ad.notes || "");
        setActive(Boolean(ad.active));
        setPlacements((ad.placements || []) as PlacementKey[]);
        setShowForm(true);
    };

    const placementsSummary = useMemo(() => {
        if (!selectedCount) return "Nenhum local selecionado";
        return `${selectedCount} local(is) selecionado(s)`;
    }, [selectedCount]);

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-extrabold">Anúncios</h1>

                {!showForm && (
                    <Button
                        onClick={() => {
                            setEditingId(null);
                            setShowForm(true);
                        }}
                        className="btn-large"
                    >
                        Adicionar Anúncio
                    </Button>
                )}
            </div>

            {showForm && (
                <div className="card-warm flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="font-bold">{editingId ? "Editar anúncio" : "Novo anúncio"}</p>
                            <p className="text-sm text-muted-foreground">{placementsSummary}</p>
                        </div>

                        <div className="flex items-center gap-3">
                            <Label className="text-sm font-semibold">Ativo</Label>
                            <Switch checked={active} onCheckedChange={setActive} />
                        </div>
                    </div>

                    <div>
                        <Label>Nome</Label>
                        <Input value={name} onChange={(e) => setName(e.target.value)} />
                    </div>

                    <div>
                        <Label>Provider (ex: Google Ads)</Label>
                        <Input value={provider} onChange={(e) => setProvider(e.target.value)} />
                    </div>

                    <div>
                        <Label>Script HTML</Label>
                        <textarea
                            className="w-full border border-border rounded-xl p-3 min-h-[120px]"
                            value={scriptHtml}
                            onChange={(e) => setScriptHtml(e.target.value)}
                        />
                    </div>

                    <div>
                        <Label>Observações (opcional)</Label>
                        <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
                    </div>

                    <div className="border border-border rounded-2xl p-4">
                        <p className="font-bold mb-3">Onde esse anúncio vai aparecer?</p>

                        <div className="flex flex-col gap-4">
                            {GROUPS.map((g) => (
                                <div key={g.title}>
                                    <p className="text-sm font-semibold text-muted-foreground mb-2">{g.title}</p>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {g.items.map((it) => {
                                            const checked = placements.includes(it.key);
                                            return (
                                                <button
                                                    key={it.key}
                                                    type="button"
                                                    onClick={() => togglePlacement(it.key)}
                                                    className={[
                                                        "text-left px-4 py-3 rounded-xl border font-semibold transition",
                                                        checked
                                                            ? "border-primary bg-primary/10"
                                                            : "border-border hover:bg-muted",
                                                    ].join(" ")}
                                                >
                                                    {it.label}
                                                    <div className="text-xs text-muted-foreground mt-1">{it.key}</div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <Button onClick={handleSubmit} className="btn-large flex-1">
                            {editingId ? "Atualizar" : "Salvar"}
                        </Button>

                        <Button variant="outline" onClick={resetForm} className="btn-large">
                            Cancelar
                        </Button>
                    </div>
                </div>
            )}

            {!showForm && (
                <>
                    {ads.length === 0 && (
                        <div className="card-warm text-center text-muted-foreground">
                            Nenhum anúncio cadastrado ainda.
                        </div>
                    )}

                    <div className="flex flex-col gap-3">
                        {ads.map((ad) => (
                            <div key={ad.id} className="card-warm flex justify-between items-center">
                                <div>
                                    <p className="font-bold">{ad.name}</p>
                                    <p className="text-sm text-muted-foreground">{ad.active ? "Ativo" : "Inativo"}</p>

                                    {Array.isArray(ad.placements) && ad.placements.length > 0 && (
                                        <p className="text-xs text-muted-foreground mt-1">{ad.placements.length} local(is)</p>
                                    )}
                                </div>

                                <div className="flex gap-2">
                                    <Button variant="outline" onClick={() => handleEdit(ad)}>
                                        Editar
                                    </Button>

                                    <Button variant="outline" onClick={() => toggleActive(ad)}>
                                        {ad.active ? "Desativar" : "Ativar"}
                                    </Button>

                                    <Button variant="destructive" onClick={() => handleDelete(ad.id)}>
                                        Excluir
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

export default Ads;