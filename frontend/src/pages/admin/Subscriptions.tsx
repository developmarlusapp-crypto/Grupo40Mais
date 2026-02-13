import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

const MOCK_SUBS = [
  { userId: "1", userName: "Maria Silva", plan: "Mensal", expiresAt: "2025-03-15", status: "active" },
  { userId: "2", userName: "Carlos Mendes", plan: "Trimestral", expiresAt: "2025-05-20", status: "active" },
  { userId: "4", userName: "Roberto Costa", plan: "Trial", expiresAt: "2025-02-17", status: "trial" },
];

const Subscriptions = () => {
  const { toast } = useToast();
  const [globalTrialDays, setGlobalTrialDays] = useState("7");

  return (
    <div>
      <h1 className="text-2xl font-extrabold mb-6">Assinaturas</h1>

      {/* Global trial config */}
      <div className="card-warm mb-6">
        <p className="font-bold mb-3">Configuração global de trial</p>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <Label className="text-sm font-semibold">Dias de trial para novos usuários</Label>
            <Input className="min-h-[48px] mt-1" type="number" value={globalTrialDays} onChange={(e) => setGlobalTrialDays(e.target.value)} />
          </div>
          <Button className="btn-large" onClick={() => toast({ title: `Trial global: ${globalTrialDays} dias` })}>
            Salvar
          </Button>
        </div>
      </div>

      {/* Subscriptions list */}
      <div className="flex flex-col gap-3">
        {MOCK_SUBS.map((s) => (
          <div key={s.userId} className="card-warm flex items-center justify-between">
            <div>
              <p className="font-bold">{s.userName}</p>
              <p className="text-sm text-muted-foreground">{s.plan} · Expira: {s.expiresAt}</p>
            </div>
            <span className={`text-sm font-semibold px-3 py-1 rounded-full ${
              s.status === "active" ? "bg-success/20 text-success" : "bg-warning/20 text-warning-foreground"
            }`}>
              {s.status === "active" ? "Ativo" : "Trial"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Subscriptions;
