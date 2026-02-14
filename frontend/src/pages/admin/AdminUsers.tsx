// PATH: src/pages/admin/AdminUsers.tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { adminListUsers, type AdminUser } from "@/services/admin";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";

const AdminUsers = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [users, setUsers] = useState<AdminUser[]>([]);

  const load = async () => {
    try {
      const res = await adminListUsers(undefined, 200);
      setUsers(res.items || []);
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao carregar usuários";
      toast({ title: msg, variant: "destructive" });
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-extrabold mb-6">Usuários</h1>
      <div className="flex flex-col gap-3">
        {users.map((u) => (
          <div key={u.id} className="card-warm flex items-center gap-4">
            <img src={FALLBACK_AVATAR} alt={u.nome} className="w-12 h-12 rounded-full object-cover" />
            <div className="flex-1 min-w-0">
              <p className="font-bold truncate">{u.nome}</p>
              <p className="text-sm text-muted-foreground">{u.idade} anos · {u.cidade}</p>
            </div>
            <span className={`text-sm font-semibold px-3 py-1 rounded-full ${u.conta_ativa ? "bg-success/20 text-success" : "bg-destructive/20 text-destructive"}`}>
              {u.conta_ativa ? "Ativo" : "Bloqueado"}
            </span>
            <Button variant="outline" size="sm" className="min-h-[40px]" onClick={() => navigate(`/admin/users/${u.id}`)}>
              Ver
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminUsers;
