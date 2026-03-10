// PATH: src/pages/Profile.tsx

import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Ban } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { resolvePhotoUrl } from "@/lib/media";
import AdSlot from "@/components/AdSlot";

const TOPBAR_PX = 68;

const Profile = () => {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [age, setAge] = useState(String(user?.age ?? ""));
  const [gender, setGender] = useState<"Masculino" | "Feminino">(user?.gender ?? "Masculino");
  const [city, setCity] = useState(user?.city || "");
  const [active, setActive] = useState(user?.active ?? true);

  const [savingPhoto, setSavingPhoto] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [savingActive, setSavingActive] = useState(false);

  if (!user) return null;

  const photoSrc = useMemo(() => {
    return resolvePhotoUrl(user.photo) || FALLBACK_AVATAR;
  }, [user.photo]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Arquivo inválido", variant: "destructive" });
      return;
    }

    const maxMB = 5;
    if (file.size > maxMB * 1024 * 1024) {
      toast({ title: `Imagem muito grande (máx ${maxMB}MB)`, variant: "destructive" });
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setSavingPhoto(true);
        const ok = await updateUser({ photo: reader.result as string });
        toast({
          title: ok ? "Foto atualizada!" : "Erro ao salvar foto",
          variant: ok ? "default" : "destructive",
        });
      } finally {
        setSavingPhoto(false);
        e.target.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAll = async () => {
    const trimmedName = (name || "").trim();
    const trimmedCity = (city || "").trim();
    const trimmedEmail = (email || "").trim().toLowerCase();
    const nAge = Number(age);

    if (trimmedName.length < 2) {
      toast({ title: "Nome inválido", variant: "destructive" });
      return;
    }

    if (!trimmedEmail || !trimmedEmail.includes("@") || !trimmedEmail.includes(".")) {
      toast({ title: "E-mail inválido", variant: "destructive" });
      return;
    }

    if (!Number.isFinite(nAge) || nAge < 18 || nAge > 120) {
      toast({ title: "Idade inválida", variant: "destructive" });
      return;
    }

    if (trimmedCity.length < 2) {
      toast({ title: "Cidade inválida", variant: "destructive" });
      return;
    }

    try {
      setSavingAll(true);
      const ok = await updateUser({
        name: trimmedName,
        email: trimmedEmail,
        age: nAge,
        gender,
        city: trimmedCity,
      });

      toast({
        title: ok ? "Dados atualizados!" : "Erro ao salvar dados",
        variant: ok ? "default" : "destructive",
      });
    } finally {
      setSavingAll(false);
    }
  };

  const handleToggleActive = async (val: boolean, redirectOnActivate = false) => {
    setActive(val);

    try {
      setSavingActive(true);
      const ok = await updateUser({ active: val });

      toast({
        title: ok ? (val ? "Conta ativada ✅" : "Conta desativada") : "Erro ao salvar",
        variant: ok ? "default" : "destructive",
      });

      if (!ok) {
        setActive((prev) => !prev);
        return;
      }

      if (val && redirectOnActivate) {
        navigate("/app", { replace: true });
      }
    } finally {
      setSavingActive(false);
    }
  };

  const isInactive = active === false;

  return (
    <div className="min-h-screen w-full bg-[#f5f6f5]">
      {/* TOPO VERDE */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-transparent">
        <div
          className="max-w-lg mx-auto bg-[#356548] text-white px-4 flex items-center gap-3"
          style={{ height: TOPBAR_PX }}
        >
          <button
            type="button"
            onClick={() => navigate("/app")}
            className="rounded-full p-1 hover:bg-white/10 transition-colors"
            aria-label="Voltar"
            title="Voltar"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[20px] font-extrabold leading-none">Perfil</p>
            <p className="mt-1 truncate text-[12px] text-white/80">
              Edite seus dados e configurações da conta
            </p>
          </div>
        </div>
      </div>

      {/* CONTEÚDO */}
      <div
        className="max-w-lg mx-auto px-4 pb-36 md:pb-44"
        style={{ paddingTop: TOPBAR_PX + 16 }}
      >
        {isInactive && (
          <div className="mb-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[15px] font-extrabold text-foreground">Sua conta está desativada</p>
            <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
              Para acessar chat, membros e todas as funcionalidades do Grupo 40+, você precisa ativar sua conta novamente.
            </p>

            <div className="mt-4 flex gap-2">
              <Button
                className="h-11 flex-1 rounded-full bg-[#39a55a] text-white hover:bg-[#318d4c]"
                disabled={savingActive}
                onClick={() => handleToggleActive(true, true)}
                title="Ativar conta e voltar para o app"
              >
                {savingActive ? "Ativando..." : "Ativar agora"}
              </Button>

              <Button
                variant="outline"
                className="h-11 rounded-full"
                disabled={savingActive}
                onClick={() => {
                  logout();
                  navigate("/", { replace: true });
                }}
                title="Sair"
              >
                Sair
              </Button>
            </div>
          </div>
        )}

        <div className="mb-4">
          <AdSlot placement="APP_PROFILE_TOP" />
        </div>

        {/* AVATAR */}
        <div className="flex flex-col items-center pt-4 pb-4">
          <img
            src={photoSrc}
            alt={user.name}
            className="h-24 w-24 rounded-full object-cover bg-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
            onError={(e) => {
              const img = e.currentTarget;
              if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
            }}
          />

          <h2 className="mt-3 text-center text-lg font-bold text-foreground">{name || user.name}</h2>

          <label className="mt-3 cursor-pointer rounded-full bg-[#356548] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2d563d] transition-colors">
            {savingPhoto ? "Salvando..." : "Trocar foto"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoChange}
              disabled={savingPhoto}
            />
          </label>
        </div>

        {/* FORM */}
        <div className="space-y-4">
          <div>
            <Label className="text-xs font-medium text-[#356548]">Nome</Label>
            <Input
              className="mt-1 h-12 rounded-xl border border-[#d8ddd8] bg-white px-4 text-sm shadow-none"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-xs font-medium text-[#356548]">Idade</Label>
              <Input
                className="mt-1 h-12 rounded-xl border border-[#d8ddd8] bg-white px-4 text-sm shadow-none"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </div>

            <div>
              <Label className="text-xs font-medium text-[#356548]">Gênero</Label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(["Masculino", "Feminino"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={[
                      "h-12 rounded-xl border text-sm font-semibold transition-colors",
                      gender === g
                        ? "border-[#39a55a] bg-[#39a55a] text-white"
                        : "border-[#d8ddd8] bg-white text-foreground",
                    ].join(" ")}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <Label className="text-xs font-medium text-[#356548]">Telefone</Label>
            <Input
              className="mt-1 h-12 rounded-xl border border-[#d8ddd8] bg-white px-4 text-sm shadow-none disabled:opacity-100 disabled:text-foreground"
              value={user.phone}
              disabled
            />
          </div>

          <div>
            <Label className="text-xs font-medium text-[#356548]">E-mail</Label>
            <Input
              className="mt-1 h-12 rounded-xl border border-[#d8ddd8] bg-white px-4 text-sm shadow-none"
              type="email"
              placeholder="seuemail@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <Label className="text-xs font-medium text-[#356548]">Cidade</Label>
            <Input
              className="mt-1 h-12 rounded-xl border border-[#d8ddd8] bg-white px-4 text-sm shadow-none"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={savingAll}
            className="w-full rounded-xl bg-[#39a55a] py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {savingAll ? "Salvando..." : "Salvar alterações"}
          </button>

          <div className="pt-1">
            <AdSlot placement="APP_PROFILE_MID" />
          </div>

          {/* CONTA */}
          <div className="pt-2">
            <h3 className="mb-3 text-base font-bold text-foreground">Conta</h3>

            <div className="space-y-3">
              <div className="rounded-xl border border-[#d8ddd8] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      Conta {active ? "ativa" : "desativada"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {active ? "Visível para outros usuários" : "Você não aparece para outros"}
                    </p>
                  </div>

                  <Switch
                    checked={active}
                    onCheckedChange={(v) => handleToggleActive(v, true)}
                    disabled={savingActive}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleToggleActive(false)}
                disabled={savingActive || !active}
                className="w-full rounded-xl bg-white py-3 text-sm font-medium text-foreground border border-[#d8ddd8] disabled:opacity-50"
              >
                Pausar conta
              </button>

              <button
                type="button"
                onClick={() => navigate("/app/safety")}
                className="w-full rounded-xl bg-white py-3 text-sm font-medium text-foreground border border-[#d8ddd8] inline-flex items-center justify-center gap-2"
              >
                <Ban className="h-4 w-4" />
                Usuários bloqueados
              </button>

              <button
                type="button"
                className="w-full rounded-xl border border-destructive py-3 text-sm font-medium text-destructive opacity-60 cursor-not-allowed"
                disabled
              >
                Excluir conta
              </button>

              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate("/", { replace: true });
                }}
                className="w-full rounded-xl bg-white py-3 text-sm font-medium text-foreground border border-[#d8ddd8]"
              >
                Sair
              </button>
            </div>
          </div>

          <div className="pt-1">
            <AdSlot placement="APP_PROFILE_BOTTOM" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;