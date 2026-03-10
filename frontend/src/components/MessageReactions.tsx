// PATH: src/components/MessageReactions.tsx

import { useMemo, useState } from "react";
import { SmilePlus } from "lucide-react";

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
    showPickerButton?: boolean;
};

export default function MessageReactions({
    reactions = [],
    onReact,
    disabled,
    className,
    showPickerButton = true,
}: Props) {
    const [pickerOpen, setPickerOpen] = useState(false);

    const sorted = useMemo(() => {
        return [...reactions].sort((a, b) => b.count - a.count);
    }, [reactions]);

    const hasReactions = sorted.length > 0;

    return (
        <div className={["mt-2 flex flex-wrap items-center gap-2", className].filter(Boolean).join(" ")}>
            {sorted.map((r) => (
                <button
                    key={r.emoji}
                    type="button"
                    disabled={disabled}
                    onClick={() => onReact(r.emoji)}
                    className={[
                        "inline-flex items-center gap-1.5 text-[13px] transition-opacity",
                        disabled ? "opacity-60 cursor-not-allowed" : "hover:opacity-80",
                        r.reacted_by_me ? "font-semibold" : "font-medium",
                    ].join(" ")}
                    aria-label={`Reagir com ${r.emoji}`}
                    title={r.reacted_by_me ? "Remover reação" : "Reagir"}
                >
                    <span className="text-[16px] leading-none">{r.emoji}</span>
                    <span className="text-muted-foreground">{r.count}</span>
                </button>
            ))}

            {showPickerButton && (
                <div className="relative">
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => setPickerOpen((v) => !v)}
                        className={[
                            "inline-flex items-center gap-1.5 text-[13px] text-[#eda51c] transition-opacity",
                            disabled ? "opacity-60 cursor-not-allowed" : "hover:opacity-80",
                        ].join(" ")}
                        aria-label="Adicionar reação"
                        title="Adicionar reação"
                    >
                        <SmilePlus className="h-4 w-4" />
                        {!hasReactions && <span>Reagir</span>}
                    </button>

                    {pickerOpen && !disabled && (
                        <div className="absolute left-0 top-full z-20 mt-2 w-[280px] max-w-[80vw] rounded-2xl border border-border bg-card px-3 py-3 shadow-sm">
                            <div className="flex flex-wrap items-center gap-3">
                                {EMOJIS.map((emoji) => (
                                    <button
                                        key={emoji}
                                        type="button"
                                        className="flex h-9 w-9 items-center justify-center rounded-full text-[22px] transition-colors hover:bg-muted"
                                        onClick={() => {
                                            onReact(emoji);
                                            setPickerOpen(false);
                                        }}
                                        aria-label={`Selecionar reação ${emoji}`}
                                        title={`Reagir com ${emoji}`}
                                    >
                                        {emoji}
                                    </button>
                                ))}
                            </div>

                            <p className="mt-3 text-[12px] text-muted-foreground">
                                Selecione uma reação
                            </p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}