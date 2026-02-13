import { MOCK_USERS } from "@/contexts/AuthContext";
import { MOCK_REPORTS, MOCK_CONVERSATIONS } from "@/data/mockData";
import { Users, MessageCircle, Flag, CreditCard } from "lucide-react";

const Dashboard = () => {
  const stats = [
    { icon: Users, label: "Usuários", value: MOCK_USERS.length, color: "text-primary" },
    { icon: MessageCircle, label: "Conversas", value: MOCK_CONVERSATIONS.length, color: "text-secondary" },
    { icon: Flag, label: "Denúncias pendentes", value: MOCK_REPORTS.filter((r) => r.status === "pending").length, color: "text-destructive" },
    { icon: CreditCard, label: "Assinantes", value: 3, color: "text-success" },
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
