// PATH: src/components/EmojiPicker.tsx

import { useEffect, useRef, useState } from "react";
import { Smile, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
    disabled?: boolean;
    onPick: (emoji: string) => void;

    // ✅ controlado pelo pai (opcional)
    open?: boolean;
    onOpenChange?: (open: boolean) => void;

    // ✅ opcional: fechar ao selecionar (default false)
    closeOnPick?: boolean;
};

const EMOJIS_30 = [
    "😀", "😁", "😂", "🤣", "😊", "😍", "😘", "😎", "🤔",
    "😅", "😢", "😭", "😡", "😴", "😱", "🤯", "🥳", "🤝",
    "👍", "👎", "👏", "🙏", "💪", "🔥", "❤️", "💔", "🎉",
    "✅", "❌", "⚠️",
];

export default function EmojiPicker({
    disabled = false,
    onPick,

    open: openProp,
    onOpenChange,
    closeOnPick = false,
}: Props) {
    // ✅ suporta controlado e não-controlado
    const [openInternal, setOpenInternal] = useState(false);
    const open = openProp ?? openInternal;

    const setOpen = (v: boolean) => {
        if (onOpenChange) onOpenChange(v);
        else setOpenInternal(v);
    };

    const rootRef = useRef<HTMLDivElement>(null);

    const close = () => setOpen(false);
    const toggle = () => {
        if (disabled) return;
        setOpen(!open);
    };

    // ✅ fecha ao clicar fora / ESC
    useEffect(() => {
        const onDown = (e: MouseEvent) => {
            if (!open) return;
            const el = rootRef.current;
            if (!el) return;
            if (el.contains(e.target as Node)) return;
            close();
        };

        const onKey = (e: KeyboardEvent) => {
            if (!open) return;
            if (e.key === "Escape") close();
        };

        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    const onSelect = (emoji: string) => {
        if (disabled) return;

        onPick(emoji);

        // ✅ por padrão NÃO fecha (pra dar várias risadas seguidas 😆😆😆)
        if (closeOnPick) close();
    };

    return (
        <div ref={rootRef} className="absolute left-2 top-1/2 -translate-y-1/2 z-10">
            <button
                type="button"
                onClick={toggle}
                disabled={disabled}
                className={[
                    "h-9 w-9 rounded-full flex items-center justify-center",
                    "text-muted-foreground hover:text-foreground hover:bg-muted",
                    disabled ? "opacity-50 cursor-not-allowed" : "",
                ].join(" ")}
                aria-label="Emojis"
                title="Emojis"
            >
                <Smile className="h-5 w-5" />
            </button>

            {open && (
                <div
                    className="absolute z-[200] bottom-[54px] left-0 w-[260px] rounded-2xl border bg-card shadow-xl p-3"
                    role="dialog"
                    aria-label="Seletor de emojis"
                >
                    <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-extrabold">Emojis</p>

                        {/* ✅ X pra fechar */}
                        <button
                            type="button"
                            onClick={close}
                            className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-muted"
                            aria-label="Fechar emojis"
                            title="Fechar"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="grid grid-cols-8 gap-1">
                        {EMOJIS_30.map((e) => (
                            <Button
                                key={e}
                                type="button"
                                variant="ghost"
                                className="h-9 w-9 p-0 rounded-xl text-lg"
                                onClick={() => onSelect(e)}
                                disabled={disabled}
                            >
                                {e}
                            </Button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}