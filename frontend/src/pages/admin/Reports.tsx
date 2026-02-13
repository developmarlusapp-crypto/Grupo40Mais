import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MOCK_REPORTS, type Report } from "@/data/mockData";
import { useToast } from "@/hooks/use-toast";

const Reports = () => {
  const { toast } = useToast();
  const [reports, setReports] = useState<Report[]>(MOCK_REPORTS);

  const handleAction = (id: string, action: "resolved" | "ignored") => {
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status: action } : r)));
    toast({ title: action === "resolved" ? "Usuário bloqueado" : "Denúncia ignorada" });
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold mb-6">Denúncias</h1>
      <div className="flex flex-col gap-3">
        {reports.map((r) => (
          <div key={r.id} className="card-warm">
            <div className="flex items-start justify-between mb-2">
              <div>
                <p className="font-bold">{r.reportedName}</p>
                <p className="text-sm text-muted-foreground">Denunciado por {r.reporterName}</p>
              </div>
              <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
                r.status === "pending" ? "bg-warning/20 text-warning-foreground" :
                r.status === "resolved" ? "bg-success/20 text-success" : "bg-muted text-muted-foreground"
              }`}>
                {r.status === "pending" ? "Pendente" : r.status === "resolved" ? "Resolvido" : "Ignorado"}
              </span>
            </div>
            <p className="text-muted-foreground mb-3">Motivo: {r.reason}</p>
            <p className="text-xs text-muted-foreground mb-3">Data: {r.date}</p>
            {r.status === "pending" && (
              <div className="flex gap-3">
                <Button variant="destructive" className="btn-large flex-1" onClick={() => handleAction(r.id, "resolved")}>
                  Bloquear usuário
                </Button>
                <Button variant="outline" className="btn-large flex-1" onClick={() => handleAction(r.id, "ignored")}>
                  Ignorar
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Reports;
