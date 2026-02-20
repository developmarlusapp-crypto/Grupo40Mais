// PATH: src/pages/app/Safety.tsx
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShieldCheck, ArrowLeft, Unlock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { listBlocks, unblockUser } from "@/services/moderation";
import { ApiError } from "@/lib/api";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { getUserFromCache } from "@/lib/userCache";
import { resolvePhotoUrl } from "@/lib/media";
import AdSlot from "@/components/AdSlot";

const Safety = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [blockedIds, setBlockedIds] = useState<number[]>([]);
  const [showBlocked, setShowBlocked] = useState(false);

  const load = async () => {
    try {
      const res = await listBlocks();
      setBlockedIds((res.items || []).map((x) => x.blocked_user_id));
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao carregar bloqueados";
      toast({ title: msg, variant: "destructive" });
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unblock = async (targetId: number) => {
    try {
      await unblockUser(targetId);
      toast({ title: "Usuário desbloqueado" });
      await load();
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao desbloquear";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const blockedUsersUI = useMemo(() => {
    return blockedIds.map((id) => {
      const c = getUserFromCache(String(id));
      const rawPhoto = c?.photo || "";
      return {
        id,
        name: c?.name || `Usuário #${id}`,
        photo: resolvePhotoUrl(rawPhoto) || FALLBACK_AVATAR,
        age: c?.age || 0,
        city: c?.city || "—",
      };
    });
  }, [blockedIds]);

  return (
    <div className="px-4 py-6 pb-28 max-w-md mx-auto">
      <button onClick={() => navigate("/app")} className="text-primary font-semibold mb-4 flex items-center gap-2">
        <ArrowLeft className="h-5 w-5" /> Voltar
      </button>

      <div className="card-warm mb-4">
        <div className="flex items-start gap-4">
          <ShieldCheck className="h-10 w-10 text-success shrink-0 mt-1" />
          <div>
            <h2 className="text-xl font-extrabold mb-2">Sua segurança</h2>
            <p className="text-lg leading-relaxed">
              <strong>Nunca envie dinheiro ou dados pessoais.</strong>
            </p>
            <p className="text-muted-foreground mt-2">Se alguém pedir, denuncie e bloqueie imediatamente.</p>
          </div>
        </div>
      </div>

      {/* ✅ Ads: SAFETY (Meio) */}
      <AdSlot placement="APP_SAFETY_MID" />

      <Button onClick={() => setShowBlocked(!showBlocked)} variant="outline" className="btn-large w-full">
        {showBlocked ? "Ocultar bloqueios" : "Ver bloqueios"}
      </Button>

      {showBlocked && (
        <div className="mt-4 flex flex-col gap-3">
          {blockedUsersUI.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">Nenhum usuário bloqueado.</p>
          ) : (
            blockedUsersUI.map((u) => (
              <div key={u.id} className="card-warm flex items-center gap-3">
                <img
                  src={u.photo}
                  alt={u.name}
                  className="w-12 h-12 rounded-full object-cover"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                  }}
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">{u.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {u.age ? `${u.age} anos` : "—"} · {u.city || "—"}
                  </p>
                </div>

                <Button variant="outline" size="sm" onClick={() => unblock(u.id)} className="min-h-[40px]">
                  <Unlock className="h-4 w-4 mr-2" /> Desbloquear
                </Button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ✅ Ads: SAFETY (Final) */}
      <AdSlot placement="APP_SAFETY_BOTTOM" />
    </div>
  );
};

export default Safety;