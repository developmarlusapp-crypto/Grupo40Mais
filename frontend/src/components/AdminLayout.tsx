// PATH: src/components/AdminLayout.tsx
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { LayoutDashboard, Users, CreditCard, Flag, LogOut, Megaphone } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const AdminLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const isAdmin =
    user?.role === "ADMIN" &&
    localStorage.getItem("g40_admin") === "true";

  useEffect(() => {
    if (!isAdmin) navigate("/admin", { replace: true });
  }, [isAdmin, navigate]);

  if (!isAdmin) return null;

  const nav = [
    { path: "/admin/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { path: "/admin/users", icon: Users, label: "Usuários" },
    { path: "/admin/subscriptions", icon: CreditCard, label: "Assinaturas" },
    { path: "/admin/reports", icon: Flag, label: "Denúncias" },

    // ✅ NOVO ITEM AQUI
    { path: "/admin/ads", icon: Megaphone, label: "Anúncios" },
  ];

  const handleLogout = () => {
    logout();
    navigate("/admin");
  };

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      <aside className="bg-card border-b md:border-r md:border-b-0 border-border md:w-60 md:min-h-screen p-4">
        <h2 className="font-extrabold text-xl mb-4 hidden md:block">
          Admin
        </h2>

        <div className="flex md:flex-col gap-2 overflow-x-auto">
          {nav.map((item) => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex items-center gap-2 px-4 py-3 rounded-xl font-semibold whitespace-nowrap transition-colors min-h-[48px] ${location.pathname === item.path
                ? "bg-primary text-primary-foreground"
                : "hover:bg-muted"
                }`}
            >
              <item.icon className="h-5 w-5" />
              <span className="hidden md:inline">{item.label}</span>
            </button>
          ))}

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-3 rounded-xl font-semibold text-destructive hover:bg-destructive/10 min-h-[48px]"
          >
            <LogOut className="h-5 w-5" />
            <span className="hidden md:inline">Sair</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;