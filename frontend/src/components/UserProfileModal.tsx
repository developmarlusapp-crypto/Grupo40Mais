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

  // ✅ NOVO: zoom de foto
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  const safeUser = useMemo(() => user, [user]);

  // ✅ reseta estado quando abre/fecha ou troca usuário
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
        const found = (res.items || []).some((c) => String(c.other_user_id) === String(safeUser.id));
        setHasConversation(found);
      } catch {
        // silencioso: se falhar, deixa como false (mostra botão)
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
    } catch (e) {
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
      // mantém modal aberto pra refletir o estado (a página pai atualiza o isBlocked)
    } catch (e) {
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
    } catch (e) {
      toast({ title: "Erro ao enviar denúncia", variant: "destructive" });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-4">
      <div className="w-full max-w-md bg-card rounded-2xl shadow-xl border border-border overflow-hidden">
        <div className="p-4 flex items-center justify-between border-b border-border">
          <p className="font-extrabold text-lg">Perfil</p>
          <button onClick={onClose} className="p-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-4">
            {/* ✅ Foto: clique abre zoom */}
            <button
              type="button"
              onClick={() => setZoomPhoto(photoSrc)}
              className="shrink-0"
              aria-label={`Ver foto de ${safeUser.name}`}
            >
              <img
                src={photoSrc}
                alt={safeUser.name}
                className="w-20 h-20 rounded-full object-cover border border-border"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
                }}
              />
            </button>

            <div className="min-w-0">
              <p className="font-extrabold text-lg truncate">{safeUser.name}</p>
              <p className="text-sm text-muted-foreground">
                {safeUser.age ? `${safeUser.age} anos` : "—"} · {safeUser.city || "—"}
              </p>
            </div>
          </div>

          {!reportOpen ? (
            <div className="mt-5 flex flex-col gap-3">
              {/* ✅ Se já existe conversa, não mostrar convidar */}
              {!hasConversation && (
                <Button onClick={handleInvite} className="btn-large w-full">
                  <MessageCircle className="h-5 w-5 mr-2" />
                  Convidar para conversar
                </Button>
              )}

              <Button
                onClick={handleBlockToggle}
                variant={isBlocked ? "outline" : "destructive"}
                className="btn-large w-full"
              >
                {isBlocked ? (
                  <>
                    <ShieldCheck className="h-5 w-5 mr-2" />
                    Desbloquear
                  </>
                ) : (
                  <>
                    <ShieldOff className="h-5 w-5 mr-2" />
                    Bloquear
                  </>
                )}
              </Button>

              <Button onClick={() => setReportOpen(true)} variant="outline" className="btn-large w-full">
                <Flag className="h-5 w-5 mr-2" />
                Denunciar
              </Button>
            </div>
          ) : (
            <div className="mt-5">
              <p className="font-bold mb-2">Motivo da denúncia</p>

              <div className="flex flex-col gap-2">
                {reasons.map((r) => (
                  <button
                    key={r}
                    onClick={() => setReason(r)}
                    className={`text-left px-4 py-3 rounded-xl border font-semibold ${reason === r ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                      }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <p className="font-bold mt-4 mb-2">Detalhes (opcional)</p>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full min-h-[110px] rounded-xl border border-border bg-background px-4 py-3 text-base"
                placeholder="Descreva rapidamente o que aconteceu (se quiser)."
              />

              <div className="flex gap-3 mt-4">
                <Button variant="outline" className="btn-large flex-1" onClick={() => setReportOpen(false)}>
                  Voltar
                </Button>
                <Button className="btn-large flex-1" onClick={handleReport}>
                  Enviar denúncia
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ✅ NOVO: modal de zoom da foto (por cima do perfil) */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] px-4"
          onClick={() => setZoomPhoto(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setZoomPhoto(null)}
              className="absolute -top-10 right-0 text-white text-2xl"
              aria-label="Fechar"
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
