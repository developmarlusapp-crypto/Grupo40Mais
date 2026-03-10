// src/pages/Login.tsx

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { toast } = useToast();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const formatPhone = (value: string) => {
    const nums = value.replace(/\D/g, "").slice(0, 11);
    if (nums.length <= 2) return `(${nums}`;
    if (nums.length <= 7) return `(${nums.slice(0, 2)}) ${nums.slice(2)}`;
    return `(${nums.slice(0, 2)}) ${nums.slice(2, 7)}-${nums.slice(7)}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || !password) {
      toast({ title: "Preencha todos os campos", variant: "destructive" });
      return;
    }

    const success = await login(phone, password);
    if (success) {
      navigate("/app");
    } else {
      toast({ title: "Telefone ou senha incorretos", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f6f5] flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <div className="rounded-[28px] border border-[#dbe4dd] bg-white shadow-sm px-6 py-7">
          <button
            onClick={() => navigate("/")}
            className="text-[#356548] font-semibold mb-6 block"
          >
            ← Voltar
          </button>

          <h1 className="text-2xl font-extrabold mb-6 text-[#1f2d24]">Entrar</h1>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div>
              <Label htmlFor="phone" className="text-base font-semibold text-[#1f2d24]">
                Telefone
              </Label>
              <Input
                id="phone"
                className="mt-1 min-h-[48px] text-base border-[#d7e1da] bg-[#f7f9f7] focus-visible:ring-[#356548]"
                placeholder="(11) 99999-9999"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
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

            <Button
              type="submit"
              className="btn-large w-full mt-2 text-lg bg-[#356548] text-white hover:bg-[#2e5a40]"
            >
              Entrar
            </Button>
          </form>

          <p className="text-center mt-6 text-[#5c6a61]">
            Não tem conta?{" "}
            <button
              onClick={() => navigate("/register")}
              className="text-[#356548] font-semibold underline"
            >
              Criar conta
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;