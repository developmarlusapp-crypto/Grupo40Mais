import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ADMIN_CREDENTIALS } from "@/data/mockData";
import { useToast } from "@/hooks/use-toast";

const AdminLogin = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (phone === ADMIN_CREDENTIALS.phone && password === ADMIN_CREDENTIALS.password) {
      localStorage.setItem("g40_admin", "true");
      navigate("/admin/dashboard");
    } else {
      toast({ title: "Credenciais inválidas", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-extrabold mb-6">Admin — Entrar</h1>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <Label className="text-base font-semibold">Usuário</Label>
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
