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
  onInviteChat: (userId: string, inviteMessage: string) => Promise<void>;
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

const inviteSuggestions = [
  "Oi! Vi seu perfil e achei você interessante. Podemos conversar no privado?",
  "Olá! Gostei do seu perfil e queria te conhecer melhor. Aceita conversar?",
  "Oi, tudo bem? Vi você por aqui e quis te chamar para conversar.",
  "Olá! Achei seu perfil muito legal. Topa bater um papo comigo?",
  "Oi! Passei pelo seu perfil e gostei bastante. Podemos conversar em particular?",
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

  const [hasConversation, setHasConversation] = useState<boolean>(false);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteMessage, setInviteMessage] = useState(inviteSuggestions[0]);
  const [sendingInvite, setSendingInvite] = useState(false);

  const safeUser = useMemo(() => user, [user]);

  useEffect(() => {
    if (!open || !safeUser) return;

    setReportOpen(false);
    setReason(reasons[0]);
    setDetails("");
    setHasConversation(false);
    setZoomPhoto(null);

    setInviteOpen(false);
    setInviteMessage(inviteSuggestions[0]);
    setSendingInvite(false);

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
  const remainingChars = 240 - inviteMessage.length;

  const handleInvite = async () => {
    const finalMessage = inviteMessage.trim();
    if (!finalMessage) {
      toast({ title: "Escreva uma mensagem para o convite.", variant: "destructive" });
      return;
    }

    try {
      setSendingInvite(true);
      await onInviteChat(safeUser.id, finalMessage);
      toast({ title: "Convite enviado!" });
      setInviteOpen(false);
      onClose();
    } catch {
      // o toast principal deve sair da página pai
    } finally {
      setSendingInvite(false);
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
    <div className="fixed inset-0 z-50 bg-black/40">
      <div className="flex min-h-dvh items-end justify-center px-4 pb-4 pt-4 sm:items-center sm:py-6">
        <div className="w-full max-w-md overflow-hidden rounded-[28px] border border-border bg-card shadow-xl max-h-[calc(100dvh-2rem)] sm:max-h-[min(88vh,760px)] flex flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-5 shrink-0">
            <p className="text-[20px] font-extrabold leading-none">
              {inviteOpen ? "Enviar convite" : "Perfil"}
            </p>

            <button
              type="button"
              onClick={() => {
                if (inviteOpen) {
                  setInviteOpen(false);
                  return;
                }
                onClose();
              }}
              className="rounded-full p-2 text-foreground/90 transition hover:bg-muted"
              aria-label="Fechar"
              title="Fechar"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 overscroll-contain">
            {!inviteOpen ? (
              <>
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
                        onClick={() => setInviteOpen(true)}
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
                      className="min-h-[110px] w-full rounded-xl border border-border bg-background px-4 py-3 text-base outline-none resize-none"
                      placeholder="Descreva rapidamente o que aconteceu (se quiser)."
                    />

                    <div className="mt-4 flex gap-3 pb-1">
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
              </>
            ) : (
              <div>
                <p className="text-sm text-muted-foreground">
                  Escreva uma mensagem para acompanhar seu convite.
                </p>

                <div className="mt-4">
                  <textarea
                    value={inviteMessage}
                    onChange={(e) => setInviteMessage(e.target.value.slice(0, 240))}
                    className="min-h-[120px] w-full rounded-2xl border border-border bg-background px-4 py-3 text-[15px] outline-none resize-none"
                    placeholder="Escreva sua mensagem..."
                    maxLength={240}
                  />

                  <div className="mt-2 text-right text-xs text-muted-foreground">
                    {remainingChars} caracteres restantes
                  </div>
                </div>

                <div className="mt-5">
                  <p className="mb-3 font-bold">Sugestões</p>

                  <div className="flex flex-col gap-2">
                    {inviteSuggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => setInviteMessage(suggestion)}
                        className="rounded-xl border border-border bg-background px-4 py-3 text-left text-sm hover:bg-muted"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex gap-3 pb-1">
                  <Button
                    variant="outline"
                    className="btn-large flex-1 rounded-2xl"
                    onClick={() => setInviteOpen(false)}
                    disabled={sendingInvite}
                  >
                    Voltar
                  </Button>

                  <Button
                    className="btn-large flex-1 rounded-2xl bg-[#356548] text-white hover:bg-[#2d573d]"
                    onClick={handleInvite}
                    disabled={sendingInvite || !inviteMessage.trim()}
                  >
                    {sendingInvite ? "Enviando..." : "Enviar convite"}
                  </Button>
                </div>
              </div>
            )}
          </div>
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