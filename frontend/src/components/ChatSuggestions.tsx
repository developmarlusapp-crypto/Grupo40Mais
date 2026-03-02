// src/components/ChatSuggestions.tsx

import { useEffect, useState } from "react";
import {
    listPublicSuggestions,
    listPrivateSuggestions,
    type ChatSuggestion,
} from "@/services/chat";

type Props = {
    type: "public" | "private";
    onSelect: (text: string) => void;
    hideAfterFirstSend?: boolean;
    hasSentFirstMessage?: boolean;
};

const ChatSuggestions = ({
    type,
    onSelect,
    hideAfterFirstSend = true,
    hasSentFirstMessage = false,
}: Props) => {
    const [items, setItems] = useState<ChatSuggestion[]>([]);

    useEffect(() => {
        let mounted = true;

        const load = async () => {
            try {
                const data =
                    type === "public"
                        ? await listPublicSuggestions()
                        : await listPrivateSuggestions();

                if (!mounted) return;

                // 🔥 aceita os dois formatos:
                // 1) array direto
                // 2) { items: [...] }

                if (Array.isArray(data)) {
                    setItems(data);
                } else if (data && Array.isArray((data as any).items)) {
                    setItems((data as any).items);
                } else {
                    setItems([]);
                }

            } catch {
                if (!mounted) return;
                setItems([]);
            }
        };

        load();

        return () => {
            mounted = false;
        };
    }, [type]);

    if (!items.length) return null;
    if (hideAfterFirstSend && hasSentFirstMessage) return null;

    return (
        <div className="px-4 pb-3 pt-2 overflow-x-auto">
            <div className="flex gap-2 min-w-max">
                {items.map((s) => (
                    <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelect(s.text)}
                        className="whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold bg-muted/80 hover:bg-muted transition shadow-sm">
                        {s.text}
                    </button>
                ))}
            </div>
        </div>
    );
};

export default ChatSuggestions;