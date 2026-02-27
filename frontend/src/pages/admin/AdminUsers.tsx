// PATH: src/pages/admin/AdminUsers.tsx

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { adminListUsers, type AdminUser } from "@/services/admin";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";

const PAGE_SIZE = 50;

const AdminUsers = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);

  const offset = users.length;
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const loadMore = async (reset = false) => {
    if (loading) return;
    if (!hasMore && !reset) return;

    setLoading(true);
    try {
      const currentOffset = reset ? 0 : offset;
      const res = await adminListUsers(undefined, PAGE_SIZE, currentOffset);

      const newItems = res.items || [];
      const nextTotal = res.total ?? (reset ? newItems.length : Math.max(total, currentOffset + newItems.length));

      setTotal(nextTotal);

      if (reset) {
        setUsers(newItems);
      } else {
        setUsers((prev) => {
          const existingIds = new Set(prev.map((x) => x.id));
          const merged = [...prev];
          for (const it of newItems) if (!existingIds.has(it.id)) merged.push(it);
          return merged;
        });
      }

      const nextHasMore = res.has_more ?? (currentOffset + newItems.length < nextTotal);
      setHasMore(Boolean(nextHasMore));
    } catch (e) {
      const msg = e instanceof ApiError ? e.detail : "Erro ao carregar usuários";
      toast({ title: msg, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMore(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (first?.isIntersecting) loadMore(false);
      },
      { root: null, rootMargin: "300px", threshold: 0 }
    );

    obs.observe(el);
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sentinelRef.current, hasMore, loading, users.length]);

  const headerText = useMemo(() => {
    if (total > 0) return `Usuários (${users.length}/${total})`;
    return `Usuários (${users.length})`;
  }, [users.length, total]);

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-extrabold">{headerText}</h1>

        <Button variant="outline" onClick={() => loadMore(true)} disabled={loading}>
          Atualizar
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        {users.map((u) => {
          const isActive = Number(u.conta_ativa) === 1;

          return (
            <div key={u.id} className="card-warm flex items-center gap-4">
              <img src={FALLBACK_AVATAR} alt={u.nome} className="w-12 h-12 rounded-full object-cover" />
              <div className="flex-1 min-w-0">
                <p className="font-bold truncate">{u.nome}</p>
                <p className="text-sm text-muted-foreground">
                  {u.idade} anos · {u.cidade}
                </p>
              </div>

              {/* ✅ AJUSTE: “Bloqueado” -> “Inativo” */}
              <span
                className={[
                  "text-sm font-semibold px-3 py-1 rounded-full",
                  isActive ? "bg-success/20 text-success" : "bg-muted text-muted-foreground",
                ].join(" ")}
              >
                {isActive ? "Ativo" : "Inativo"}
              </span>

              <Button variant="outline" size="sm" className="min-h-[40px]" onClick={() => navigate(`/admin/users/${u.id}`)}>
                Ver
              </Button>
            </div>
          );
        })}

        <div ref={sentinelRef} />

        <div className="py-4 text-center text-sm text-muted-foreground">
          {loading ? "Carregando..." : hasMore ? "Role para carregar mais" : "Fim da lista"}
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;