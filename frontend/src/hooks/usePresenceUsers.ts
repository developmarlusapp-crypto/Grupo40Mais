// PATH: src/hooks/usePresenceUsers.ts
import { useEffect, useMemo, useRef, useState } from "react";
import { presenceUsers, type PresenceItem } from "@/services/presence";

type PresenceMap = Record<number, PresenceItem>;

export function usePresence(userIds: Array<number | string>, intervalMs = 90_000) {
    // normaliza ids e gera uma CHAVE estável
    const idsKey = useMemo(() => {
        const uniq = new Set<number>();
        (userIds || []).forEach((x) => {
            const n = Number(x);
            if (Number.isFinite(n) && n > 0) uniq.add(n);
        });

        const arr = Array.from(uniq);
        arr.sort((a, b) => a - b);
        return arr.join(","); // ✅ chave estável
    }, [userIds]);

    const idsArr = useMemo(() => {
        if (!idsKey) return [];
        return idsKey.split(",").map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0);
    }, [idsKey]);

    const [map, setMap] = useState<PresenceMap>({});

    const inFlightRef = useRef(false);

    useEffect(() => {
        let alive = true;

        async function load() {
            if (!idsArr.length) return;
            if (inFlightRef.current) return; // ✅ evita overlap (super importante)
            inFlightRef.current = true;

            try {
                const res = await presenceUsers(idsArr);
                if (!alive) return;

                const next: PresenceMap = {};
                for (const it of res.items) next[it.id] = it;

                setMap((prev) => ({ ...prev, ...next }));
            } catch {
                // silencioso
            } finally {
                inFlightRef.current = false;
            }
        }

        // ✅ só dispara quando idsKey muda de verdade
        load();

        const t = setInterval(load, intervalMs);
        return () => {
            alive = false;
            clearInterval(t);
        };
    }, [idsKey, intervalMs]); // ✅ agora depende de string estável

    function isOnline(id: number | string) {
        const n = Number(id);
        return Boolean(map[n]?.online);
    }

    function lastSeenAt(id: number | string) {
        const n = Number(id);
        return map[n]?.last_seen_at ?? null;
    }

    return { map, isOnline, lastSeenAt };
}