import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MOCK_USERS, type User } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

const AdminUsers = () => {
  const navigate = useNavigate();
  const [users] = useState<User[]>(MOCK_USERS);

  return (
    <div>
      <h1 className="text-2xl font-extrabold mb-6">Usuários</h1>
      <div className="flex flex-col gap-3">
        {users.map((u) => (
          <div key={u.id} className="card-warm flex items-center gap-4">
            <img src={u.photo} alt={u.name} className="w-12 h-12 rounded-full object-cover" />
            <div className="flex-1 min-w-0">
              <p className="font-bold truncate">{u.name}</p>
              <p className="text-sm text-muted-foreground">{u.age} anos · {u.city}</p>
            </div>
            <span className={`text-sm font-semibold px-3 py-1 rounded-full ${u.active ? "bg-success/20 text-success" : "bg-destructive/20 text-destructive"}`}>
              {u.active ? "Ativo" : "Bloqueado"}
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
