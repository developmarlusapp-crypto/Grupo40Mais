import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MOCK_USERS } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const AdminUserDetail = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const user = MOCK_USERS.find((u) => u.id === userId);

  const [active, setActive] = useState(user?.active ?? true);
  const [subDays, setSubDays] = useState("30");
  const [trialDays, setTrialDays] = useState("7");
  const [hasSub, setHasSub] = useState(false);

  if (!user) {
    return (
      <div>
        <p className="text-muted-foreground">Usuário não encontrado.</p>
        <Button onClick={() => navigate("/admin/users")} className="btn-large mt-4">Voltar</Button>
      </div>
    );
  }

  return (
    <div className="max-w-lg">
      <button onClick={() => navigate("/admin/users")} className="text-primary font-semibold mb-4 flex items-center gap-2">
        <ArrowLeft className="h-5 w-5" /> Voltar
      </button>

      <div className="flex items-center gap-4 mb-6">
        <img src={user.photo} alt={user.name} className="w-20 h-20 rounded-full object-cover" />
        <div>
          <h1 className="text-xl font-extrabold">{user.name}</h1>
          <p className="text-muted-foreground">{user.age} anos · {user.gender} · {user.city}</p>
          <p className="text-sm text-muted-foreground">Cadastro: {user.createdAt}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {/* Status */}
        <div className="card-warm flex items-center justify-between">
          <div>
            <p className="font-bold">Status</p>
            <p className="text-sm text-muted-foreground">{active ? "Ativo" : "Bloqueado"}</p>
          </div>
          <Button
            variant={active ? "destructive" : "default"}
            className="btn-large"
            onClick={() => { setActive(!active); toast({ title: active ? "Usuário bloqueado" : "Usuário ativado" }); }}
          >
            {active ? "Bloquear" : "Ativar"}
          </Button>
        </div>

        {/* Subscription */}
        <div className="card-warm">
          <p className="font-bold mb-3">Assinatura</p>
          {hasSub ? (
            <p className="text-success font-semibold">Assinatura ativa — {subDays} dias</p>
          ) : (
            <>
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <Label className="text-sm font-semibold">Dias</Label>
                  <Input className="min-h-[48px] mt-1" type="number" value={subDays} onChange={(e) => setSubDays(e.target.value)} />
                </div>
                <Button className="btn-large" onClick={() => { setHasSub(true); toast({ title: `Assinatura criada: ${subDays} dias` }); }}>
                  Criar assinatura
                </Button>
              </div>
            </>
          )}
        </div>

        {/* Trial */}
        <div className="card-warm">
          <p className="font-bold mb-3">Trial</p>
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <Label className="text-sm font-semibold">Dias de trial</Label>
              <Input className="min-h-[48px] mt-1" type="number" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
            </div>
            <Button variant="outline" className="btn-large" onClick={() => toast({ title: `Trial: ${trialDays} dias` })}>
              Aplicar trial
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminUserDetail;
