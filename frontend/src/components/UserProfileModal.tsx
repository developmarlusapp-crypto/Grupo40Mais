// PATH: src/components/UserProfileModal.tsx
import { useMemo, useState, useEffect } from "react";
import { X, ShieldOff, ShieldCheck, Flag, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { resolvePhotoUrl } from "@/lib/media";
import { listPrivateConversations } from "@/services/chat";

type UserMini = {
  id: string;
  name: string;
  age?: number;
  city?: string;
  photo?: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  user: UserMini | null;

  isBlocked?: boolean;
  onInviteChat: (userId: string) => Promise<void>;
  onBlock: (userId: string) => Promise<void>;
  onUnblock: (userId: string) => Promise<void>;
  onReport: (userId: string, reason: string, details?: string | null) => Promise<void>;
};

const reasons = [
  "Assédio / Ofensas",
  "Conteúdo sexual impróprio",
  "Golpe / Pedido de dinheiro",
  "Spam",
  "Falsidade / Perfil fake",
  "Outro",
];

const UserProfileModal = ({
  open,
  onClose,
  user,
  isBlocked,
  onInviteChat,
  onBlock,
  onUnblock,
  onReport,
}: Props) => {
  const { toast } = useToast();
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState(reasons[0]);
  const [details, setDetails] = useState("");

  // ✅ se já existe conversa privada, não mostrar "Convidar"
  const [hasConversation, setHasConversation] = useState<boolean>(false);

  // ✅ zoom de foto
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  const safeUser = useMemo(() => user, [user]);

  useEffect(() => {
    if (!open || !safeUser) return;

    setReportOpen(false);
    setReason(reasons[0]);
    setDetails("");
    setHasConversation(false);
    setZoomPhoto(null);

    (async () => {
      try {
        const res = await listPrivateConversations();
        const found = (res.items || []).some(
          (c) => String(c.other_user_id) === String(safeUser.id)
        );
        setHasConversation(found);
      } catch {
        // silencioso
      }
    })();
  }, [open, safeUser?.id]);

  if (!open || !safeUser) return null;

  const photoSrc = resolvePhotoUrl(safeUser.photo) || FALLBACK_AVATAR;

  const handleInvite = async () => {
    try {
      await onInviteChat(safeUser.id);
      toast({ title: "Convite enviado!" });
      onClose();
    } catch {
      toast({ title: "Não foi possível enviar o convite", variant: "destructive" });
    }
  };

  const handleBlockToggle = async () => {
    try {
      if (isBlocked) {
        await onUnblock(safeUser.id);
        toast({ title: "Usuário desbloqueado" });
      } else {
        await onBlock(safeUser.id);
        toast({ title: "Usuário bloqueado" });
      }
    } catch {
      toast({ title: "Erro ao atualizar bloqueio", variant: "destructive" });
    }
  };

  const handleReport = async () => {
    try {
      await onReport(safeUser.id, reason, details?.trim() ? details.trim() : null);
      toast({ title: "Denúncia enviada" });
      setReportOpen(false);
      setDetails("");
      setReason(reasons[0]);
      onClose();
    } catch {
      toast({ title: "Erro ao enviar denúncia", variant: "destructive" });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-4">
      <div className="w-full max-w-md overflow-hidden rounded-[28px] border border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-5">
          <p className="text-[20px] font-extrabold leading-none">Perfil</p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-foreground/90 transition hover:bg-muted"
            aria-label="Fechar"
            title="Fechar"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setZoomPhoto(photoSrc)}
              className="shrink-0 rounded-full"
              aria-label={`Ver foto de ${safeUser.name}`}
              title={`Ver foto de ${safeUser.name}`}
            >
              <img
                src={photoSrc}
                alt={safeUser.name}
                className="h-20 w-20 rounded-full border border-border object-cover"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                }}
              />
            </button>

            <div className="min-w-0">
              <p className="truncate text-[18px] font-extrabold">{safeUser.name}</p>
              <p className="text-[15px] text-muted-foreground">
                {safeUser.age ? `${safeUser.age} anos` : "—"} · {safeUser.city || "—"}
              </p>
            </div>
          </div>

          {!reportOpen ? (
            <div className="mt-6 flex flex-col gap-3">
              {!hasConversation && (
                <Button
                  onClick={handleInvite}
                  className="btn-large w-full rounded-2xl bg-[#356548] text-white hover:bg-[#2d573d]"
                >
                  <MessageCircle className="mr-2 h-5 w-5" />
                  Convidar para conversar
                </Button>
              )}

              <Button
                onClick={handleBlockToggle}
                className={[
                  "btn-large w-full rounded-2xl text-white",
                  isBlocked
                    ? "bg-[#b45309] hover:bg-[#92400e]"
                    : "bg-red-600 hover:bg-red-700",
                ].join(" ")}
              >
                {isBlocked ? (
                  <>
                    <ShieldCheck className="mr-2 h-5 w-5" />
                    Desbloquear
                  </>
                ) : (
                  <>
                    <ShieldOff className="mr-2 h-5 w-5" />
                    Bloquear
                  </>
                )}
              </Button>

              <Button
                onClick={() => setReportOpen(true)}
                className="btn-large w-full rounded-2xl bg-amber-500 text-white hover:bg-amber-600"
              >
                <Flag className="mr-2 h-5 w-5" />
                Denunciar
              </Button>
            </div>
          ) : (
            <div className="mt-6">
              <p className="mb-2 font-bold">Motivo da denúncia</p>

              <div className="flex flex-col gap-2">
                {reasons.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className={`rounded-xl border px-4 py-3 text-left font-semibold ${reason === r
                      ? "border-[#356548] bg-[#356548]/10"
                      : "border-border hover:bg-muted"
                      }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <p className="mb-2 mt-4 font-bold">Detalhes (opcional)</p>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="min-h-[110px] w-full rounded-xl border border-border bg-background px-4 py-3 text-base"
                placeholder="Descreva rapidamente o que aconteceu (se quiser)."
              />

              <div className="mt-4 flex gap-3">
                <Button
                  variant="outline"
                  className="btn-large flex-1 rounded-2xl"
                  onClick={() => setReportOpen(false)}
                >
                  Voltar
                </Button>
                <Button
                  className="btn-large flex-1 rounded-2xl bg-amber-500 text-white hover:bg-amber-600"
                  onClick={handleReport}
                >
                  Enviar denúncia
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {zoomPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 px-4"
          onClick={() => setZoomPhoto(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomPhoto(null)}
              className="absolute -top-10 right-0 text-2xl text-white"
              aria-label="Fechar"
              title="Fechar"
            >
              ✕
            </button>

            <img
              src={zoomPhoto}
              alt={`Foto de ${safeUser.name}`}
              className="max-h-[80vh] max-w-[90vw] rounded-lg object-contain"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default UserProfileModal;