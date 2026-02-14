// PATH: src/pages/admin/Subscriptions.tsx
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { adminGetTrialSettings, adminUpdateTrialSettings } from "@/services/admin";
import { ApiError } from "@/lib/api";

const Subscriptions = () => {
  const { toast } = useToast();
  const [globalTrialDays, setGlobalTrialDays] = useState("7");
  const [trialEnabled, setTrialEnabled] = useState("1");

  const load = async () => {
    try {
      const cfg = await adminGetTrialSettings();
      setGlobalTrialDays(String(cfg.trial_days));
      setTrialEnabled(String(cfg.trial_enabled));
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao carregar trial";
      toast({ title: msg, variant: "destructive" });
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    try {
      await adminUpdateTrialSettings({
        trial_enabled: Number(trialEnabled || "0"),
        trial_days: Number(globalTrialDays || "0"),
      });
      toast({ title: `Trial global: ${globalTrialDays} dias` });
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao salvar trial";
      toast({ title: msg, variant: "destructive" });
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold mb-6">Assinaturas</h1>

      <div className="card-warm mb-6">
        <p className="font-bold mb-3">Configuração global de trial</p>

        <div className="flex gap-3 items-end mb-3">
          <div className="flex-1">
            <Label className="text-sm font-semibold">Trial ativo (0/1)</Label>
            <Input className="min-h-[48px] mt-1" type="number" value={trialEnabled} onChange={(e) => setTrialEnabled(e.target.value)} />
          </div>
          <div className="flex-1">
            <Label className="text-sm font-semibold">Dias de trial para novos usuários</Label>
            <Input className="min-h-[48px] mt-1" type="number" value={globalTrialDays} onChange={(e) => setGlobalTrialDays(e.target.value)} />
          </div>
        </div>

        <Button className="btn-large" onClick={save}>
          Salvar
        </Button>
      </div>
    </div>
  );
};

export default Subscriptions;
