// PATH: src/hooks/usePresenceUsers.ts
import { useEffect, useMemo, useRef, useState } from "react";
import { presenceUsers, type PresenceItem } from "@/services/presence";

type PresenceMap = Record<number, PresenceItem>;

export function usePresence(userIds: Array<number | string>, intervalMs = 90_000) {
    const ids = useMemo(() => {
        const uniq = new Set<number>();
        (userIds || []).forEach((x) => {
            const n = Number(x);
            if (Number.isFinite(n) && n > 0) uniq.add(n);
        });
        return Array.from(uniq);
    }, [userIds]);

    const [map, setMap] = useState<PresenceMap>({});
    const idsRef = useRef<number[]>([]);
    idsRef.current = ids;

    useEffect(() => {
        let alive = true;

        async function load() {
            const current = idsRef.current;
            if (!current.length) return;

            try {
                const res = await presenceUsers(current);
                if (!alive) return;

                const next: PresenceMap = {};
                for (const it of res.items) next[it.id] = it;

                // merge com o que já tinha (pra não piscar)
                setMap((prev) => ({ ...prev, ...next }));
            } catch {
                // silencioso
            }
        }

        // carrega imediato quando os ids mudam
        load();

        const t = setInterval(load, intervalMs);
        return () => {
            alive = false;
            clearInterval(t);
        };
    }, [ids, intervalMs]);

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