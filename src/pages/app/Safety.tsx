import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShieldCheck, ArrowLeft, Unlock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const MOCK_BLOCKED = [
  { id: "99", name: "Fake User" },
  { id: "98", name: "Spam Bot" },
];

const Safety = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [blocked, setBlocked] = useState(MOCK_BLOCKED);
  const [showBlocked, setShowBlocked] = useState(false);

  const unblock = (id: string) => {
    setBlocked((prev) => prev.filter((u) => u.id !== id));
    toast({ title: "Usuário desbloqueado" });
  };

  return (
    <div className="px-4 py-6 max-w-md mx-auto">
      <button onClick={() => navigate("/app")} className="text-primary font-semibold mb-4 flex items-center gap-2">
        <ArrowLeft className="h-5 w-5" /> Voltar
      </button>

      <div className="card-warm mb-6">
        <div className="flex items-start gap-4">
          <ShieldCheck className="h-10 w-10 text-success shrink-0 mt-1" />
          <div>
            <h2 className="text-xl font-extrabold mb-2">Sua segurança</h2>
            <p className="text-lg leading-relaxed">
              <strong>Nunca envie dinheiro ou dados pessoais.</strong>
            </p>
            <p className="text-muted-foreground mt-2">
              Se alguém pedir, denuncie e bloqueie imediatamente.
            </p>
          </div>
        </div>
      </div>

      <Button onClick={() => setShowBlocked(!showBlocked)} variant="outline" className="btn-large w-full">
        {showBlocked ? "Ocultar bloqueados" : "Ver bloqueados"}
      </Button>

      {showBlocked && (
        <div className="mt-4 flex flex-col gap-3">
          {blocked.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">Nenhum usuário bloqueado.</p>
          ) : (
            blocked.map((u) => (
              <div key={u.id} className="card-warm flex items-center justify-between">
                <p className="font-semibold">{u.name}</p>
                <Button variant="outline" size="sm" onClick={() => unblock(u.id)} className="min-h-[40px]">
                  <Unlock className="h-4 w-4 mr-2" /> Desbloquear
                </Button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default Safety;
