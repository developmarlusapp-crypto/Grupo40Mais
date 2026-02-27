// src/components/RequireEmailModal.tsx

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
    open: boolean;
}

export default function RequireEmailModal({ open }: Props) {
    const { user, updateUser, refreshMe } = useAuth();
    const { toast } = useToast();

    const [email, setEmail] = useState("");
    const [saving, setSaving] = useState(false);

    // sempre que abrir, preenche com o que tiver
    useEffect(() => {
        if (!open) return;
        setEmail((user?.email || "").trim().toLowerCase());
    }, [open, user?.email]);

    if (!open) return null;

    const trimmed = (email || "").trim().toLowerCase();
    const valid = trimmed.includes("@") && trimmed.includes(".");

    const handleSave = async () => {
        if (!valid) {
            toast({ title: "E-mail inválido", variant: "destructive" });
            return;
        }

        try {
            setSaving(true);

            const ok = await updateUser({ email: trimmed });
            if (!ok) {
                toast({ title: "Não foi possível salvar o e-mail", variant: "destructive" });
                return;
            }

            // reforço: garante que o state e /auth/me estão atualizados
            await refreshMe();

            toast({ title: "E-mail cadastrado com sucesso!" });
            // o modal fecha sozinho porque open vai virar false (user.email atualizado)
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] bg-black/70 flex items-center justify-center p-6">
            <div className="bg-background rounded-2xl p-6 w-full max-w-md text-center shadow-xl">
                <h2 className="text-xl font-bold mb-2">Precisamos do seu e-mail</h2>

                <p className="text-muted-foreground mb-5">
                    Para continuar usando o Grupo 40+, é obrigatório cadastrar um e-mail válido.
                </p>

                <div className="text-left mb-4">
                    <label className="text-sm font-semibold">E-mail</label>
                    <Input
                        className="mt-1 min-h-[48px] text-base"
                        type="email"
                        placeholder="seuemail@exemplo.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={saving}
                    />
                </div>

                <Button
                    className="w-full btn-large"
                    onClick={handleSave}
                    disabled={saving || !valid}
                >
                    {saving ? "Salvando..." : "Salvar e continuar"}
                </Button>

                <p className="text-xs text-muted-foreground mt-3">
                    Você só precisa fazer isso uma vez.
                </p>
            </div>
        </div>
    );
}