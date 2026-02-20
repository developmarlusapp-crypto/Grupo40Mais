// PATH: src/components/AdSlot.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { publicGetAds, type PlacementKey } from "@/services/ads";

type Props = {
    placement: PlacementKey;
    className?: string;
};

function renderHtmlWithScripts(container: HTMLElement, html: string) {
    // 1) injeta o HTML
    container.innerHTML = html;

    // 2) recria scripts para eles executarem
    const scripts = Array.from(container.querySelectorAll("script"));
    for (const oldScript of scripts) {
        const newScript = document.createElement("script");

        // copia atributos (async, src, data-*, etc.)
        for (const { name, value } of Array.from(oldScript.attributes)) {
            newScript.setAttribute(name, value);
        }

        // copia conteúdo inline
        if (oldScript.textContent) {
            newScript.textContent = oldScript.textContent;
        }

        // troca o script antigo pelo novo (isso dispara execução)
        oldScript.parentNode?.replaceChild(newScript, oldScript);
    }
}

const AdSlot = ({ placement, className }: Props) => {
    const [ads, setAds] = useState<any[]>([]);
    const containersRef = useRef<Record<string, HTMLDivElement | null>>({});

    useEffect(() => {
        let mounted = true;

        publicGetAds(placement)
            .then((res) => {
                if (!mounted) return;
                setAds(Array.isArray(res) ? res : []);
            })
            .catch(() => {
                if (!mounted) return;
                setAds([]);
            });

        return () => {
            mounted = false;
        };
    }, [placement]);

    // chave estável pra evitar “piscar” e duplicações
    const stableAds = useMemo(() => {
        return (ads || []).filter((a) => a && a.id && a.script_html);
    }, [ads]);

    // após renderizar, executa os scripts de cada ad
    useEffect(() => {
        for (const ad of stableAds) {
            const key = String(ad.id);
            const el = containersRef.current[key];
            if (!el) continue;

            // evita duplicar “por cima”
            el.innerHTML = "";
            renderHtmlWithScripts(el, String(ad.script_html));
        }
    }, [stableAds]);

    if (!stableAds.length) return null;

    return (
        <div className={["my-4 w-full", className || ""].join(" ")}>
            <div className="w-full overflow-hidden rounded-xl border border-border bg-card">
                <div className="p-3 sm:p-4">
                    {stableAds.map((ad) => (
                        <div key={ad.id} className="w-full overflow-x-auto">
                            <div
                                ref={(node) => {
                                    containersRef.current[String(ad.id)] = node;
                                }}
                            />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default AdSlot;