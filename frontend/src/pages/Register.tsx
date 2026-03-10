// src/pages/Register.tsx

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

const Register = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { register } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    age: "",
    gender: "",
    city: "",
  });
  const [photo, setPhoto] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptWhatsapp, setAcceptWhatsapp] = useState(false);

  const formatPhone = (value: string) => {
    const nums = value.replace(/\D/g, "").slice(0, 11);
    if (nums.length <= 2) return `(${nums}`;
    if (nums.length <= 7) return `(${nums.slice(0, 2)}) ${nums.slice(2)}`;
    return `(${nums.slice(0, 2)}) ${nums.slice(2, 7)}-${nums.slice(7)}`;
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setPhoto(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !form.name ||
      !form.email ||
      !form.phone ||
      !form.age ||
      !form.gender ||
      !form.city ||
      !password
    ) {
      toast({ title: "Preencha todos os campos", variant: "destructive" });
      return;
    }

    if (!acceptTerms || !acceptWhatsapp) {
      toast({ title: "Aceite os termos obrigatórios", variant: "destructive" });
      return;
    }

    if (!photo) {
      toast({ title: "Envie uma foto", variant: "destructive" });
      return;
    }

    const ok = await register({
      name: form.name,
      email: form.email,
      phone: form.phone,
      password,
      age: Number(form.age),
      gender: form.gender as "Masculino" | "Feminino",
      city: form.city,
      photo,
    });

    if (ok) {
      toast({ title: "Conta criada com sucesso!" });
      navigate("/app");
    } else {
      toast({ title: "Não foi possível criar a conta", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f6f5] px-6 py-8">
      <div className="max-w-md mx-auto">
        <div className="rounded-[28px] border border-[#dbe4dd] bg-white shadow-sm px-6 py-7">
          <button
            onClick={() => navigate("/")}
            className="text-[#356548] font-semibold mb-6 block"
          >
            ← Voltar
          </button>

          <h1 className="text-2xl font-extrabold mb-6 text-[#1f2d24]">Criar minha conta</h1>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div>
              <Label htmlFor="name" className="text-base font-semibold text-[#1f2d24]">
                Nome
              </Label>
              <Input
                id="name"
                className="mt-1 min-h-[48px] text-base border-[#d7e1da] bg-[#f7f9f7] focus-visible:ring-[#356548]"
                placeholder="Seu nome completo"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="email" className="text-base font-semibold text-[#1f2d24]">
                E-mail
              </Label>
              <Input
                id="email"
                type="email"
                className="mt-1 min-h-[48px] text-base border-[#d7e1da] bg-[#f7f9f7] focus-visible:ring-[#356548]"
                placeholder="seuemail@exemplo.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="phone" className="text-base font-semibold text-[#1f2d24]">
                Telefone
              </Label>
              <Input
                id="phone"
                className="mt-1 min-h-[48px] text-base border-[#d7e1da] bg-[#f7f9f7] focus-visible:ring-[#356548]"
                placeholder="(11) 99999-9999"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: formatPhone(e.target.value) })}
              />
            </div>

            <div>
              <Label htmlFor="password" className="text-base font-semibold text-[#1f2d24]">
                Senha
              </Label>
              <Input
                id="password"
                type="password"
                className="mt-1 min-h-[48px] text-base border-[#d7e1da] bg-[#f7f9f7] focus-visible:ring-[#356548]"
                placeholder="Sua senha"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="age" className="text-base font-semibold text-[#1f2d24]">
                Idade
              </Label>
              <Input
                id="age"
                type="number"
                className="mt-1 min-h-[48px] text-base border-[#d7e1da] bg-[#f7f9f7] focus-visible:ring-[#356548]"
                placeholder="Ex: 45"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
              />
            </div>

            <div>
              <Label className="text-base font-semibold text-[#1f2d24]">Gênero</Label>
              <div className="flex gap-3 mt-2">
                {["Masculino", "Feminino"].map((g) => (
                  <Button
                    key={g}
                    type="button"
                    variant={form.gender === g ? "default" : "outline"}
                    className={
                      form.gender === g
                        ? "btn-large flex-1 bg-[#356548] text-white hover:bg-[#2e5a40]"
                        : "btn-large flex-1 border-[#d7e1da] text-[#356548] bg-white hover:bg-[#356548]/5"
                    }
                    onClick={() => setForm({ ...form, gender: g })}
                  >
                    {g}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="city" className="text-base font-semibold text-[#1f2d24]">
                Cidade
              </Label>
              <Input
                id="city"
                className="mt-1 min-h-[48px] text-base border-[#d7e1da] bg-[#f7f9f7] focus-visible:ring-[#356548]"
                placeholder="Sua cidade"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>

            <div>
              <Label className="text-base font-semibold text-[#1f2d24]">Foto</Label>
              <div className="mt-2 flex items-center gap-4">
                {photo && (
                  <img
                    src={photo}
                    alt="Preview"
                    className="w-20 h-20 rounded-full object-cover border-2 border-[#356548]/30"
                  />
                )}

                <label className="cursor-pointer bg-[#e7efe9] text-[#356548] font-semibold py-3 px-5 rounded-xl text-base hover:bg-[#dde9e0]">
                  {photo ? "Trocar foto" : "Escolher foto"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoChange}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-col gap-3 mt-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox
                  checked={acceptTerms}
                  onCheckedChange={(v) => setAcceptTerms(!!v)}
                  className="mt-1 h-6 w-6"
                />
                <span className="text-base text-[#36433b]">
                  Aceito os{" "}
                  <button
                    type="button"
                    onClick={() => navigate("/terms")}
                    className="text-[#356548] underline"
                  >
                    Termos
                  </button>{" "}
                  e a{" "}
                  <button
                    type="button"
                    onClick={() => navigate("/privacy")}
                    className="text-[#356548] underline"
                  >
                    Privacidade
                  </button>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox
                  checked={acceptWhatsapp}
                  onCheckedChange={(v) => setAcceptWhatsapp(!!v)}
                  className="mt-1 h-6 w-6"
                />
                <span className="text-base text-[#36433b]">
                  Aceito receber mensagens no WhatsApp
                </span>
              </label>
            </div>

            <Button
              type="submit"
              className="btn-large w-full mt-4 text-lg bg-[#356548] text-white hover:bg-[#2e5a40]"
            >
              Criar conta
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Register;