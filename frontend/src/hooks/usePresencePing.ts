// PATH: src/hooks/usePresencePing.ts
import { useEffect, useRef } from "react";
import { presencePing } from "@/services/presence";

export function usePresencePing(intervalMs = 60_000) {
    const did = useRef(false);

    useEffect(() => {
        let alive = true;

        async function ping() {
            try {
                await presencePing();
            } catch {
                // silencioso
            }
        }

        // 1x imediato quando entra
        if (!did.current) {
            did.current = true;
            ping();
        }

        const t = setInterval(() => {
            if (!alive) return;
            ping();
        }, intervalMs);

        return () => {
            alive = false;
            clearInterval(t);
        };
    }, [intervalMs]);
}