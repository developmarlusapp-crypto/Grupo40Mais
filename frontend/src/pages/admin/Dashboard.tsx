// PATH: src/pages/admin/Dashboard.tsx
import { useEffect, useState } from "react";
import { Users, Flag } from "lucide-react";
import { adminListUsers, adminListReports } from "@/services/admin";
import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";

const Dashboard = () => {
  const { toast } = useToast();
  const [usersCount, setUsersCount] = useState(0);
  const [openReports, setOpenReports] = useState(0);

  const load = async () => {
    try {
      // ✅ pega total real do backend (sem travar em 200)
      const u = await adminListUsers(undefined, 1, 0);
      setUsersCount(u.total ?? (u.items || []).length);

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
    { icon: Users, label: "Usuários", value: usersCount, color: "text-primary" },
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
