// PATH: src/pages/admin/Reports.tsx
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { adminListReports, adminUpdateReport, type AdminReport } from "@/services/admin";
import { ApiError, normalizePhone } from "@/lib/api";

const Reports = () => {
  const { toast } = useToast();
  const [reports, setReports] = useState<AdminReport[]>([]);

  const load = async () => {
    try {
      const res = await adminListReports(undefined, 200);
      setReports(res.items || []);
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao carregar denúncias";
      toast({ title: msg, variant: "destructive" });
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAction = async (id: number, action: "RESOLVED" | "IGNORED") => {
    try {
      const updated = await adminUpdateReport(id, action);
      setReports((prev) => prev.map((r) => (r.id === id ? updated : r)));
      toast({ title: action === "RESOLVED" ? "Denúncia resolvida" : "Denúncia ignorada" });
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao atualizar denúncia";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const badge = (s: AdminReport["status"]) => {
    if (s === "OPEN") return { label: "Pendente", cls: "bg-warning/20 text-warning-foreground" };
    if (s === "RESOLVED") return { label: "Resolvido", cls: "bg-success/20 text-success" };
    return { label: "Ignorado", cls: "bg-muted text-muted-foreground" };
  };

  const formatPhoneBR = (raw?: string | null) => {
    const d = normalizePhone(raw || "");
    if (!d) return "-";

    // 11 dígitos (celular BR): (11) 99999-9999
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;

    // 10 dígitos: (11) 9999-9999
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;

    // fallback
    return d;
  };

  const formatDateBR = (isoOrAny: string) => {
    try {
      const d = new Date(isoOrAny);
      if (Number.isNaN(d.getTime())) return isoOrAny;
      return new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(d);
    } catch {
      return isoOrAny;
    }
  };

  const renderUserLine = (
    label: "Usuário" | "Denunciado por",
    u: AdminReport["reporter"] | AdminReport["target"] | null | undefined,
    fallbackId: number
  ) => {
    const nome = u?.nome?.trim();
    const tel = u?.telefone ? formatPhoneBR(u.telefone) : null;

    if (nome) {
      return (
        <p className={label === "Usuário" ? "font-bold" : "text-sm text-muted-foreground"}>
          {label}: {nome} {tel ? <span className="text-muted-foreground">({tel})</span> : null}
        </p>
      );
    }

    // fallback seguro (não quebra nada)
    return (
      <p className={label === "Usuário" ? "font-bold" : "text-sm text-muted-foreground"}>
        {label}: #{fallbackId}
      </p>
    );
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold mb-6">Denúncias</h1>

      <div className="flex flex-col gap-3">
        {reports.map((r) => {
          const b = badge(r.status);

          return (
            <div key={r.id} className="card-warm">
              <div className="flex items-start justify-between mb-2">
                <div className="space-y-0.5">
                  {renderUserLine("Usuário", r.target, r.target_user_id)}
                  {renderUserLine("Denunciado por", r.reporter, r.reporter_user_id)}
                </div>

                <span className={`text-xs font-semibold px-3 py-1 rounded-full ${b.cls}`}>{b.label}</span>
              </div>

              <p className="text-muted-foreground mb-2">Motivo: {r.reason}</p>
              {r.details ? <p className="text-muted-foreground mb-2">Detalhes: {r.details}</p> : null}

              <p className="text-xs text-muted-foreground mb-3">Data: {formatDateBR(r.created_at)}</p>

              {r.status === "OPEN" && (
                <div className="flex gap-3">
                  <Button
                    variant="destructive"
                    className="btn-large flex-1"
                    onClick={() => handleAction(r.id, "RESOLVED")}
                  >
                    Resolver
                  </Button>
                  <Button
                    variant="outline"
                    className="btn-large flex-1"
                    onClick={() => handleAction(r.id, "IGNORED")}
                  >
                    Ignorar
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Reports;
