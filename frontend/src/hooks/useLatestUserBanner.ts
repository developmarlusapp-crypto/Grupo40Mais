// PATH: src/hooks/useLatestUserBanner.ts
import { useEffect, useRef, useState, useCallback } from "react";
import { getLatestUser, type LatestUser } from "@/services/users";

const LS_LAST_SEEN = "g40_latest_last_seen_user_id";
const LS_DISMISSED_UNTIL = "g40_latest_dismissed_until_id";

function readInt(key: string, fallback = 0) {
    const raw = localStorage.getItem(key);
    const n = raw ? parseInt(raw, 10) : NaN;
    return Number.isFinite(n) ? n : fallback;
}

export function useLatestUserBanner(pollMs = 45_000) {
    const [latest, setLatest] = useState<LatestUser | null>(null);
    const [open, setOpen] = useState(false);

    const inFlight = useRef(false);

    const close = useCallback(() => {
        if (!latest?.id) {
            setOpen(false);
            return;
        }
        // esconde até aparecer um ID maior que este
        localStorage.setItem(LS_DISMISSED_UNTIL, String(latest.id));
        setOpen(false);
    }, [latest?.id]);

    const tick = useCallback(async () => {
        if (inFlight.current) return;
        inFlight.current = true;

        try {
            const u = await getLatestUser();
            if (!u?.id) return;

            const lastSeen = readInt(LS_LAST_SEEN, 0);
            const dismissedUntil = readInt(LS_DISMISSED_UNTIL, 0);

            // atualiza lastSeen sempre que enxergar um id maior
            if (u.id > lastSeen) {
                localStorage.setItem(LS_LAST_SEEN, String(u.id));
            }

            // regra do produto:
            // - se eu fechei no id X, só reabre quando vier id > X
            const shouldShow = u.id > dismissedUntil;

            setLatest(u);
            setOpen(shouldShow);
        } finally {
            inFlight.current = false;
        }
    }, []);

    useEffect(() => {
        tick(); // imediata ao entrar no /app
        const id = window.setInterval(tick, pollMs);
        return () => window.clearInterval(id);
    }, [tick, pollMs]);

    return { latest, open, close, refresh: tick };
}