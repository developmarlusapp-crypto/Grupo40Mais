// PATH: src/pages/admin/AdminLogin.tsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

const AdminLogin = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { login, user, refreshMe } = useAuth();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const ok = await login(phone, password);
    if (!ok) {
      toast({ title: "Credenciais inválidas", variant: "destructive" });
      return;
    }

    await refreshMe();

    const isAdmin = localStorage.getItem("g40_admin") === "true";
    if (!isAdmin) {
      toast({ title: "Acesso restrito (admin only)", variant: "destructive" });
      localStorage.removeItem("g40_admin");
      return;
    }

    navigate("/admin/dashboard");
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-extrabold mb-6">Admin — Entrar</h1>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <Label className="text-base font-semibold">Telefone</Label>
            <Input className="mt-1 min-h-[48px] text-base" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <Label className="text-base font-semibold">Senha</Label>
            <Input type="password" className="mt-1 min-h-[48px] text-base" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" className="btn-large w-full text-lg">Entrar</Button>
        </form>
      </div>
    </div>
  );
};

export default AdminLogin;
