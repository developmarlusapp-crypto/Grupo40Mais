// PATH: src/pages/admin/AdminUserDetail.tsx
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";
import { adminListUsers, adminUpdateUser, adminRenewSubscription, type AdminUser } from "@/services/admin";
import { FALLBACK_AVATAR } from "@/lib/avatar";

const AdminUserDetail = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [user, setUser] = useState<AdminUser | null>(null);
  const [subDays, setSubDays] = useState("30");
  const [planName, setPlanName] = useState("Mensal");
  const [priceCents, setPriceCents] = useState("0");

  const load = async () => {
    try {
      const res = await adminListUsers(undefined, 200);
      const found = (res.items || []).find((u) => String(u.id) === String(userId));
      setUser(found || null);
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao carregar usuário";
      toast({ title: msg, variant: "destructive" });
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (!user) {
    return (
      <div>
        <p className="text-muted-foreground">Usuário não encontrado.</p>
        <Button onClick={() => navigate("/admin/users")} className="btn-large mt-4">Voltar</Button>
      </div>
    );
  }

  const toggleActive = async () => {
    try {
      const next = user.conta_ativa ? 0 : 1;
      const updated = await adminUpdateUser(user.id, { conta_ativa: next });
      setUser(updated);
      toast({ title: next ? "Usuário ativado" : "Usuário bloqueado" });
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao atualizar usuário";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const renew = async () => {
    try {
      const days = Number(subDays || "0");
      if (!days || days < 1) {
        toast({ title: "Dias inválidos", variant: "destructive" });
        return;
      }

      await adminRenewSubscription({
        user_id: user.id,
        days,
        plan_name: planName || undefined,
        price_cents: Number(priceCents || "0"),
      });

      toast({ title: `Assinatura renovada: ${days} dias` });
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao renovar assinatura";
      toast({ title: msg, variant: "destructive" });
    }
  };

  return (
    <div className="max-w-lg">
      <button onClick={() => navigate("/admin/users")} className="text-primary font-semibold mb-4 flex items-center gap-2">
        <ArrowLeft className="h-5 w-5" /> Voltar
      </button>

      <div className="flex items-center gap-4 mb-6">
        <img src={FALLBACK_AVATAR} alt={user.nome} className="w-20 h-20 rounded-full object-cover" />
        <div>
          <h1 className="text-xl font-extrabold">{user.nome}</h1>
          <p className="text-muted-foreground">{user.idade} anos · {user.genero} · {user.cidade}</p>
          <p className="text-sm text-muted-foreground">Telefone: {user.telefone}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="card-warm flex items-center justify-between">
          <div>
            <p className="font-bold">Status</p>
            <p className="text-sm text-muted-foreground">{user.conta_ativa ? "Ativo" : "Bloqueado"}</p>
          </div>
          <Button
            variant={user.conta_ativa ? "destructive" : "default"}
            className="btn-large"
            onClick={toggleActive}
          >
            {user.conta_ativa ? "Bloquear" : "Ativar"}
          </Button>
        </div>

        <div className="card-warm">
          <p className="font-bold mb-3">Assinatura</p>
          <div className="flex flex-col gap-3">
            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <Label className="text-sm font-semibold">Dias</Label>
                <Input className="min-h-[48px] mt-1" type="number" value={subDays} onChange={(e) => setSubDays(e.target.value)} />
              </div>
              <div className="flex-1">
                <Label className="text-sm font-semibold">Plano (opcional)</Label>
                <Input className="min-h-[48px] mt-1" value={planName} onChange={(e) => setPlanName(e.target.value)} />
              </div>
            </div>

            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <Label className="text-sm font-semibold">Preço (centavos) opcional</Label>
                <Input className="min-h-[48px] mt-1" type="number" value={priceCents} onChange={(e) => setPriceCents(e.target.value)} />
              </div>
              <Button className="btn-large" onClick={renew}>
                Renovar
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminUserDetail;
