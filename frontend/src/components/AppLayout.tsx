// PATH: src/components/AppLayout.tsx
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { MessageSquare, Users, User } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useMemo } from "react";

import NewUserBanner from "@/components/NewUserBanner";
import { useLatestUserBanner } from "@/hooks/useLatestUserBanner";
import RequireEmailModal from "@/components/RequireEmailModal";

const AppLayout = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const { latest, open, close } = useLatestUserBanner(45_000);

  useEffect(() => {
    if (!user) navigate("/login", { replace: true });
  }, [user, navigate]);

  if (!user) return null;

  const mustFillEmail = !((user?.email || "").trim());

  const navItems = [
    { path: "/app", icon: MessageSquare, label: "Conversas" },
    { path: "/app/chat-geral", icon: Users, label: "Sala Geral" },
    { path: "/app/profile", icon: User, label: "Perfil" },
  ];

  const isActive = (path: string) => {
    if (path === "/app") {
      return location.pathname === "/app" || location.pathname.startsWith("/app/messages");
    }
    return location.pathname.startsWith(path);
  };

  const isChatScreen = useMemo(() => {
    const p = location.pathname || "";
    if (p.startsWith("/app/chat-geral")) return true;
    if (/^\/app\/messages\/[^/]+$/.test(p)) return true;
    return false;
  }, [location.pathname]);

  const BOTTOM_NAV_PX = 64;
  const COMPOSER_PX = 64;
  const GAP_PX = 12;

  const defaultOffset = 84;
  const chatOffset = BOTTOM_NAV_PX + COMPOSER_PX + GAP_PX;

  const bannerOffset = isChatScreen ? chatOffset : defaultOffset;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <NewUserBanner
        user={latest}
        open={open}
        onClose={close}
        bottomOffsetPx={bannerOffset}
      />

      <RequireEmailModal open={mustFillEmail} />

      <main className="flex-1 overflow-hidden">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-20">
        <div className="flex justify-around items-center h-16 max-w-lg mx-auto">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center gap-1 py-2 px-4 transition-colors ${isActive(item.path)
                ? "text-[#356548]"
                : "text-muted-foreground"
                }`}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-xs font-medium">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default AppLayout;