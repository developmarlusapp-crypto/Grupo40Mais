// PATH: src/pages/admin/Dashboard.tsx

import { useEffect, useState } from "react";
import { Users, Flag, UserCheck, UserX } from "lucide-react";
import { adminUsersStats, adminListReports } from "@/services/admin";
import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";

const Dashboard = () => {
  const { toast } = useToast();

  const [totalUsers, setTotalUsers] = useState(0);
  const [activeUsers, setActiveUsers] = useState(0);
  const [inactiveUsers, setInactiveUsers] = useState(0);

  const [openReports, setOpenReports] = useState(0);

  const load = async () => {
    try {
      // ✅ stats corretos (leves)
      const s = await adminUsersStats();
      setTotalUsers(s.total ?? 0);
      setActiveUsers(s.ativos ?? 0);

      // ✅ compat: se backend mandar inativos, usa; senão cai em pausados
      const inativos = (typeof s.inativos === "number" ? s.inativos : undefined) ?? (s.pausados ?? 0);
      setInactiveUsers(inativos);

      // ✅ pega total real das OPEN
      const r = await adminListReports("OPEN", 1, 0);
      setOpenReports(r.total ?? (r.items || []).length);
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao carregar dashboard";
      toast({ title: msg, variant: "destructive" });
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = [
    { icon: Users, label: "Usuários", value: totalUsers, color: "text-primary" },
    { icon: UserCheck, label: "Ativos", value: activeUsers, color: "text-success" },
    { icon: UserX, label: "Inativos", value: inactiveUsers, color: "text-muted-foreground" },
    { icon: Flag, label: "Denúncias pendentes", value: openReports, color: "text-destructive" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-extrabold mb-6">Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="card-warm flex items-center gap-4">
            <s.icon className={`h-10 w-10 ${s.color}`} />
            <div>
              <p className="text-3xl font-extrabold">{s.value}</p>
              <p className="text-muted-foreground">{s.label}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;