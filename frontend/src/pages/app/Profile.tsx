import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

const Profile = () => {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();
  const { toast } = useToast();
  const [city, setCity] = useState(user?.city || "");
  const [active, setActive] = useState(user?.active ?? true);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!user) return null;

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        updateUser({ photo: reader.result as string });
        toast({ title: "Foto atualizada!" });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveCity = () => {
    updateUser({ city });
    toast({ title: "Cidade atualizada!" });
  };

  const handleToggleActive = (val: boolean) => {
    setActive(val);
    updateUser({ active: val });
    toast({ title: val ? "Conta ativada" : "Conta pausada" });
  };

  const handleDelete = () => {
    logout();
    navigate("/");
    toast({ title: "Conta excluída" });
  };

  return (
    <div className="px-4 py-6 max-w-md mx-auto">
      <button onClick={() => navigate("/app")} className="text-primary font-semibold mb-4 flex items-center gap-2">
        <ArrowLeft className="h-5 w-5" /> Voltar
      </button>

      <div className="flex flex-col items-center gap-4 mb-8">
        <img src={user.photo} alt={user.name} className="w-28 h-28 rounded-full object-cover border-4 border-primary/20" />
        <label className="cursor-pointer bg-muted text-foreground font-semibold py-2 px-5 rounded-xl text-base hover:bg-muted/80">
          Trocar foto
          <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
        </label>
      </div>

      <div className="flex flex-col gap-5">
        <div className="card-warm">
          <p className="text-muted-foreground text-sm">Nome</p>
          <p className="font-bold text-lg">{user.name}</p>
        </div>
        <div className="card-warm flex gap-4">
          <div className="flex-1">
            <p className="text-muted-foreground text-sm">Idade</p>
            <p className="font-bold text-lg">{user.age} anos</p>
          </div>
          <div className="flex-1">
            <p className="text-muted-foreground text-sm">Gênero</p>
            <p className="font-bold text-lg">{user.gender}</p>
          </div>
        </div>

        <div>
          <Label className="text-base font-semibold">Cidade</Label>
          <div className="flex gap-3 mt-1">
            <Input className="min-h-[48px] text-base flex-1" value={city} onChange={(e) => setCity(e.target.value)} />
            <Button onClick={handleSaveCity} className="min-h-[48px]">Salvar</Button>
          </div>
        </div>

        <div className="card-warm flex items-center justify-between">
          <div>
            <p className="font-bold">Conta {active ? "Ativa" : "Pausada"}</p>
            <p className="text-sm text-muted-foreground">{active ? "Visível para outros" : "Invisível"}</p>
          </div>
          <Switch checked={active} onCheckedChange={handleToggleActive} />
        </div>

        <Button variant="outline" className="btn-large w-full text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => setDeleteOpen(true)}>
          <Trash2 className="h-5 w-5 mr-2" /> Excluir minha conta
        </Button>

        <Button variant="outline" className="btn-large w-full" onClick={() => { logout(); navigate("/"); }}>
          Sair
        </Button>
      </div>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir conta</DialogTitle>
          </DialogHeader>
          <p className="text-lg py-4">Tem certeza? Essa ação não pode ser desfeita. Todos os seus dados serão removidos.</p>
          <DialogFooter className="flex gap-3">
            <Button variant="outline" onClick={() => setDeleteOpen(false)} className="btn-large flex-1">Cancelar</Button>
            <Button variant="destructive" onClick={handleDelete} className="btn-large flex-1">Excluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Profile;
