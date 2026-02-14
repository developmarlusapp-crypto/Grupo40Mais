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
      const u = await adminListUsers(undefined, 200);
      setUsersCount((u.items || []).length);

      const r = await adminListReports("OPEN", 200);
      setOpenReports((r.items || []).length);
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
