// PATH: src/components/AppLayout.tsx
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { Home, MessageCircle, Users } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useMemo } from "react";

import NewUserBanner from "@/components/NewUserBanner";
import { useLatestUserBanner } from "@/hooks/useLatestUserBanner";

// ✅ NOVO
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

  // ✅ Detecta se precisa obrigar email
  const mustFillEmail = !((user?.email || "").trim());

  const navItems = [
    { path: "/app", icon: Home, label: "Início" },
    { path: "/app/chat-geral", icon: Users, label: "Sala Geral" },
    { path: "/app/messages", icon: MessageCircle, label: "Mensagens" },
  ];

  const isActive = (path: string) => {
    if (path === "/app") return location.pathname === "/app";
    return location.pathname.startsWith(path);
  };

  // ✅ Detecta telas com composer (input fixo): chat geral e conversa privada
  const isChatScreen = useMemo(() => {
    const p = location.pathname || "";
    if (p.startsWith("/app/chat-geral")) return true;
    if (/^\/app\/messages\/[^/]+$/.test(p)) return true;
    return false;
  }, [location.pathname]);

  /**
   * Offsets do banner
   */
  const BOTTOM_NAV_PX = 72;
  const COMPOSER_PX = 64;
  const GAP_PX = 12;

  const defaultOffset = 84;
  const chatOffset = BOTTOM_NAV_PX + COMPOSER_PX + GAP_PX;

  const bannerOffset = isChatScreen ? chatOffset : defaultOffset;

  return (
    <div className="min-h-screen bg-background flex flex-col">

      {/* ✅ Banner global */}
      <NewUserBanner
        user={latest}
        open={open}
        onClose={close}
        bottomOffsetPx={bannerOffset}
      />

      {/* ✅ Modal obrigatório de e-mail */}
      <RequireEmailModal open={mustFillEmail} />

      <main className="flex-1 overflow-hidden">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-20">
        <div className="flex">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex-1 flex flex-col items-center justify-center py-3 min-h-[56px] gap-1 transition-colors ${isActive(item.path)
                ? "text-primary font-bold"
                : "text-muted-foreground"
                }`}
            >
              <item.icon className="h-6 w-6" />
              <span className="text-xs font-semibold">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default AppLayout;