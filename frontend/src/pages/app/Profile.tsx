// PATH: src/pages/Profile.tsx
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { resolvePhotoUrl } from "@/lib/media";
import AdSlot from "@/components/AdSlot";

const Profile = () => {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || "");

  // ✅ NOVO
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

    // ✅ NOVO
    const trimmedEmail = (email || "").trim().toLowerCase();

    const nAge = Number(age);

    if (trimmedName.length < 2) {
      toast({ title: "Nome inválido", variant: "destructive" });
      return;
    }

    // ✅ NOVO – validação simples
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
        email: trimmedEmail, // ✅ NOVO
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

  const handleToggleActive = async (val: boolean) => {
    setActive(val);

    try {
      setSavingActive(true);
      const ok = await updateUser({ active: val });
      toast({
        title: ok ? (val ? "Conta ativada" : "Conta pausada") : "Erro ao salvar",
        variant: ok ? "default" : "destructive",
      });

      if (!ok) setActive((prev) => !prev);
    } finally {
      setSavingActive(false);
    }
  };

  return (
    <div className="px-4 py-6 pb-28 max-w-md mx-auto">
      <button onClick={() => navigate("/app")} className="text-primary font-semibold mb-4 flex items-center gap-2">
        <ArrowLeft className="h-5 w-5" /> Voltar
      </button>

      {/* ✅ Ads: PROFILE (Topo) */}
      <AdSlot placement="APP_PROFILE_TOP" />

      <div className="flex flex-col items-center gap-4 mb-8">
        <img
          src={photoSrc}
          alt={user.name}
          className="w-28 h-28 rounded-full object-cover border-4 border-primary/20"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.src !== FALLBACK_AVATAR) img.src = FALLBACK_AVATAR;
          }}
        />

        <label className="cursor-pointer bg-muted text-foreground font-semibold py-2 px-5 rounded-xl text-base hover:bg-muted/80">
          {savingPhoto ? "Salvando..." : "Trocar foto"}
          <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} disabled={savingPhoto} />
        </label>
      </div>

      <div className="flex flex-col gap-5">
        <div>
          <Label className="text-base font-semibold">Nome</Label>
          <Input className="mt-1 min-h-[48px] text-base" value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="card-warm flex gap-4">
          <div className="flex-1">
            <Label className="text-base font-semibold">Idade</Label>
            <Input className="mt-1 min-h-[48px] text-base" type="number" value={age} onChange={(e) => setAge(e.target.value)} />
          </div>
          <div className="flex-1">
            <Label className="text-base font-semibold">Gênero</Label>
            <div className="flex gap-3 mt-1">
              {(["Masculino", "Feminino"] as const).map((g) => (
                <Button
                  key={g}
                  type="button"
                  variant={gender === g ? "default" : "outline"}
                  className="btn-large flex-1"
                  onClick={() => setGender(g)}
                >
                  {g}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <Label className="text-base font-semibold">Telefone</Label>
          <Input className="mt-1 min-h-[48px] text-base" value={user.phone} disabled />
        </div>

        {/* ✅ NOVO: E-mail */}
        <div>
          <Label className="text-base font-semibold">E-mail</Label>
          <Input
            className="mt-1 min-h-[48px] text-base"
            type="email"
            placeholder="seuemail@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <Label className="text-base font-semibold">Cidade</Label>
          <Input className="mt-1 min-h-[48px] text-base" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>

        <Button onClick={handleSaveAll} className="btn-large w-full" disabled={savingAll}>
          {savingAll ? "Salvando..." : "Salvar alterações"}
        </Button>

        {/* ✅ Ads: PROFILE (Meio) */}
        <AdSlot placement="APP_PROFILE_MID" />

        <div className="card-warm flex items-center justify-between">
          <div>
            <p className="font-bold">Conta {active ? "Ativa" : "Pausada"}</p>
            <p className="text-sm text-muted-foreground">{active ? "Visível para outros" : "Invisível"}</p>
          </div>
          <Switch checked={active} onCheckedChange={handleToggleActive} disabled={savingActive} />
        </div>

        <Button
          variant="outline"
          className="btn-large w-full"
          onClick={() => {
            logout();
            navigate("/");
          }}
        >
          Sair
        </Button>

        {/* ✅ Ads: PROFILE (Final) */}
        <AdSlot placement="APP_PROFILE_BOTTOM" />
      </div>
    </div>
  );
};

export default Profile;