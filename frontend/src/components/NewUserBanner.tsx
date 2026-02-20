// PATH: src/components/NewUserBanner.tsx
import { X } from "lucide-react";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { resolvePhotoUrl } from "@/lib/media";
import type { LatestUser } from "@/services/users";

type Props = {
    user: LatestUser | null;
    open: boolean;
    onClose: () => void;

    /**
     * ✅ NOVO: offset do fundo em px (para não ficar atrás do input do chat)
     * Se não vier, usa o padrão antigo (84px).
     */
    bottomOffsetPx?: number;
};

export default function NewUserBanner({ user, open, onClose, bottomOffsetPx }: Props) {
    if (!open || !user) return null;

    const photoSrc = resolvePhotoUrl(user.foto_url) || FALLBACK_AVATAR;

    const idadeText = typeof (user as any).idade === "number" ? `${(user as any).idade} anos` : null;

    const cidadeText =
        typeof (user as any).cidade === "string" && (user as any).cidade.trim().length > 0
            ? (user as any).cidade
            : null;

    const offset = typeof bottomOffsetPx === "number" ? bottomOffsetPx : 84;

    return (
        <div
            className="
        fixed left-4
        z-40
        w-[280px] max-w-[calc(100vw-32px)]
        rounded-2xl border border-border bg-card shadow-lg
        overflow-hidden
      "
            style={{
                // ✅ safe-area iOS + offset dinâmico (chat = maior)
                bottom: `calc(${offset}px + env(safe-area-inset-bottom))`,
            }}
            role="status"
            aria-live="polite"
        >
            <div className="flex items-start gap-3 p-3">
                <img
                    src={photoSrc}
                    alt={user.nome}
                    className="w-11 h-11 rounded-full object-cover border border-border shrink-0"
                    onError={(e) => {
                        const img = e.currentTarget;
                        if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                    }}
                />

                <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-muted-foreground">Novo registro</p>

                    <p className="font-extrabold truncate">{user.nome}</p>

                    {(idadeText || cidadeText) && (
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {idadeText}
                            {idadeText && cidadeText && " · "}
                            {cidadeText}
                        </p>
                    )}
                </div>

                <button
                    onClick={onClose}
                    className="p-1 text-muted-foreground hover:opacity-70 transition"
                    aria-label="Fechar"
                    type="button"
                >
                    <X className="h-5 w-5" />
                </button>
            </div>
        </div>
    );
}