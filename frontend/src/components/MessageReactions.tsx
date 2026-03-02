// PATH: src/components/MessageReactions.tsx

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type ReactionSummary = {
    emoji: string;
    count: number;
    reacted_by_me: boolean;
};

const EMOJIS = ["❤️", "👍", "😂", "😮", "😢", "🙏", "🔥", "👏", "😍", "🤝", "🎉", "💯", "😡"];

type Props = {
    reactions?: ReactionSummary[];
    onReact: (emoji: string) => void;
    disabled?: boolean;
    className?: string;
};

export default function MessageReactions({
    reactions = [],
    onReact,
    disabled,
    className,
}: Props) {
    const [open, setOpen] = useState(false);

    const sorted = useMemo(() => {
        const list = [...(reactions || [])];
        list.sort((a, b) => b.count - a.count);
        return list;
    }, [reactions]);

    // ✅ qual emoji eu já reagi (pra dar highlight no popover)
    const myEmoji = useMemo(() => {
        return (reactions || []).find((r) => r.reacted_by_me)?.emoji || null;
    }, [reactions]);

    return (
        <div className={["mt-2 flex flex-wrap items-center gap-2", className].filter(Boolean).join(" ")}>
            {sorted.map((r) => (
                <button
                    key={`${r.emoji}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => onReact(r.emoji)}
                    className={[
                        "rounded-full px-2.5 py-1 text-[12px] font-bold",
                        "bg-black/10 hover:bg-black/15",
                        "border border-white/15",
                        "flex items-center gap-1.5",
                        disabled ? "opacity-60 cursor-not-allowed" : "",
                        r.reacted_by_me ? "ring-2 ring-white/35" : "",
                    ].join(" ")}
                    aria-label={`Reagir com ${r.emoji}`}
                    title={r.reacted_by_me ? "Remover reação" : "Reagir"}
                >
                    <span className="text-[14px] leading-none">{r.emoji}</span>
                    <span className="text-white/90">{r.count}</span>
                </button>
            ))}

            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <button
                        type="button"
                        disabled={disabled}
                        className={[
                            // ✅ botão mais leve (menos peso visual)
                            "rounded-full px-2.5 py-1 text-[12px] font-semibold",
                            "bg-black/10 hover:bg-black/15",
                            "border border-white/15",
                            "flex items-center gap-1.5",
                            "opacity-85 hover:opacity-100 transition",
                            disabled ? "opacity-60 cursor-not-allowed" : "",
                        ].join(" ")}
                        aria-label="Adicionar reação"
                        title="Adicionar reação"
                    >
                        <Plus className="h-4 w-4 text-white/90" />
                        <span className="text-white/90">Reagir</span>
                    </button>
                </PopoverTrigger>

                {/* ✅ popover mais compacto e com limite no mobile */}
                <PopoverContent
                    align="start"
                    sideOffset={8}
                    className="w-[280px] max-w-[90vw] p-2"
                >
                    {/* ✅ grid responsivo (não quebra feio no mobile) */}
                    <div className="grid grid-cols-7 gap-1">
                        {EMOJIS.map((e) => {
                            const isSelected = myEmoji === e;

                            return (
                                <Button
                                    key={e}
                                    type="button"
                                    variant="ghost"
                                    // ✅ botões menores + highlight do emoji selecionado
                                    className={[
                                        "h-9 w-9 p-0 text-lg rounded-xl",
                                        "hover:bg-muted/60",
                                        isSelected ? "bg-muted ring-2 ring-primary/50" : "",
                                    ].join(" ")}
                                    onClick={() => {
                                        onReact(e);
                                        setOpen(false);
                                    }}
                                    aria-label={`Selecionar reação ${e}`}
                                    title={isSelected ? "Sua reação atual (clique para remover)" : `Reagir com ${e}`}
                                >
                                    {e}
                                </Button>
                            );
                        })}
                    </div>

                    {/* ✅ dica sutil */}
                    <p className="mt-2 text-[11px] text-muted-foreground">
                        {myEmoji ? `Sua reação atual: ${myEmoji}` : "Selecione uma reação"}
                    </p>
                </PopoverContent>
            </Popover>
        </div>
    );
}