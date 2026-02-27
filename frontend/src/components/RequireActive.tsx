// PATH: src/components/RequireActive.tsx

import { ReactNode, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

export default function RequireActive({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        // se não tem user, deixa o fluxo normal (ou seus guards atuais)
        if (!user) return;

        // ✅ se conta estiver inativa, força ir pro profile
        if (user.active === false) {
            // evita loop se já está no profile
            if (location.pathname !== "/app/profile") {
                navigate("/app/profile", { replace: true });
            }
        }
    }, [user, navigate, location.pathname]);

    // se estiver inativo e não estiver no profile, não renderiza nada
    // (evita disparar queries do chat/membros etc)
    if (user && user.active === false && location.pathname !== "/app/profile") {
        return null;
    }

    return <>{children}</>;
}