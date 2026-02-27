// PATH: src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { FALLBACK_AVATAR } from "@/lib/avatar";
import { loginApi, meApi, registerApi } from "@/services/auth";
import { updateMeProfileApi } from "@/services/me";
import { ApiError } from "@/lib/api";

export interface User {
  id: string;
  name: string;
  phone: string;
  age: number;
  gender: "Masculino" | "Feminino";
  city: string;
  photo: string;
  active: boolean;
  createdAt: string;
  role?: "USER" | "ADMIN";
  email?: string; // ✅ opcional no front
}

interface AuthContextType {
  user: User | null;
  login: (phone: string, password: string) => Promise<boolean>;
  logout: () => void;
  register: (data: {
    name: string;
    email: string; // ✅ NOVO
    phone: string;
    password: string;
    age: number;
    gender: "Masculino" | "Feminino";
    city: string;
    photo?: string | null;
  }) => Promise<boolean>;
  updateUser: (data: Partial<User>) => Promise<boolean>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function mapGeneroToApi(g: "Masculino" | "Feminino") {
  return g === "Masculino" ? "MASCULINO" : "FEMININO";
}
function mapGeneroFromApi(g: string): "Masculino" | "Feminino" {
  return g?.toUpperCase() === "MASCULINO" ? "Masculino" : "Feminino";
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem("g40_user");
    return stored ? JSON.parse(stored) : null;
  });

  const persistUser = (u: User | null) => {
    setUser(u);
    if (u) localStorage.setItem("g40_user", JSON.stringify(u));
    else localStorage.removeItem("g40_user");
  };

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem("g40_token");
    if (!token) return;

    try {
      const me = await meApi();

      const mapped: User = {
        id: String(me.id),
        name: me.nome,
        phone: me.telefone,
        age: me.idade,
        gender: mapGeneroFromApi(me.genero),
        city: me.cidade,
        photo: me.foto_url || FALLBACK_AVATAR,
        active: me.conta_ativa === 1,
        createdAt: me.created_at || "",
        role: me.role,
        email: me.email, // ✅ se o backend passar
      };

      persistUser(mapped);

      if (me.role === "ADMIN") {
        localStorage.setItem("g40_admin", "true");
      }
    } catch {
      persistUser(null);
      localStorage.removeItem("g40_token");
      localStorage.removeItem("g40_admin");
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(
    async (phone: string, password: string) => {
      try {
        const tok = await loginApi({ telefone: phone, senha: password });
        localStorage.setItem("g40_token", tok.access_token);

        await refreshMe();
        return true;
      } catch (e) {
        if (e instanceof ApiError) return false;
        return false;
      }
    },
    [refreshMe]
  );

  const logout = useCallback(() => {
    persistUser(null);
    localStorage.removeItem("g40_token");
    localStorage.removeItem("g40_admin");
  }, []);

  const updateUser = useCallback(
    async (data: Partial<User>) => {
      if (!user) return false;

      try {
        const payload: any = {};

        // ✅ novos campos
        if (typeof data.name === "string") payload.nome = data.name;
        if (typeof data.phone === "string") payload.telefone = data.phone;
        if (typeof data.age === "number") payload.idade = data.age;
        if (typeof data.gender === "string") payload.genero = mapGeneroToApi(data.gender as any);

        // ✅ email (se quiser atualizar via perfil)
        if (typeof data.email === "string") payload.email = data.email;

        // ✅ já existiam
        if (typeof data.city === "string") payload.cidade = data.city;
        if (typeof data.active === "boolean") payload.conta_ativa = data.active ? 1 : 0;

        if (typeof data.photo === "string" && data.photo.startsWith("data:image/")) {
          payload.foto_base64 = data.photo;
        }

        // sem payload -> só atualiza local
        if (Object.keys(payload).length === 0) {
          setUser((prev) => {
            if (!prev) return prev;
            const updated = { ...prev, ...data };
            localStorage.setItem("g40_user", JSON.stringify(updated));
            return updated;
          });
          return true;
        }

        const res = await updateMeProfileApi(payload);

        setUser((prev) => {
          if (!prev) return prev;

          const updated: User = {
            ...prev,

            name: typeof res.nome === "string" ? res.nome : typeof data.name === "string" ? data.name : prev.name,
            phone:
              typeof res.telefone === "string"
                ? res.telefone
                : typeof data.phone === "string"
                  ? data.phone
                  : prev.phone,
            age: typeof res.idade === "number" ? res.idade : typeof data.age === "number" ? data.age : prev.age,
            gender:
              typeof res.genero === "string"
                ? mapGeneroFromApi(res.genero)
                : typeof data.gender === "string"
                  ? data.gender
                  : prev.gender,

            // ✅ email
            email: typeof res.email === "string" ? res.email : typeof data.email === "string" ? data.email : prev.email,

            city: typeof res.cidade === "string" ? res.cidade : typeof data.city === "string" ? data.city : prev.city,
            active:
              typeof res.conta_ativa === "number"
                ? res.conta_ativa === 1
                : typeof data.active === "boolean"
                  ? data.active
                  : prev.active,

            photo: res.foto_url || prev.photo,
          };

          localStorage.setItem("g40_user", JSON.stringify(updated));
          return updated;
        });

        return true;
      } catch {
        return false;
      }
    },
    [user]
  );

  const register = useCallback(
    async (data: {
      name: string;
      email: string; // ✅ NOVO
      phone: string;
      password: string;
      age: number;
      gender: "Masculino" | "Feminino";
      city: string;
      photo?: string | null;
    }) => {
      try {
        const tok = await registerApi({
          nome: data.name,
          telefone: data.phone,
          email: data.email, // ✅ NOVO (aqui estava o problema do 422)
          senha: data.password,
          idade: data.age,
          genero: mapGeneroToApi(data.gender),
          cidade: data.city,
        });

        localStorage.setItem("g40_token", tok.access_token);

        if (data.photo && data.photo.startsWith("data:image/")) {
          await updateMeProfileApi({ foto_base64: data.photo });
        }

        await refreshMe();
        return true;
      } catch {
        return false;
      }
    },
    [refreshMe]
  );

  return (
    <AuthContext.Provider value={{ user, login, logout, register, updateUser, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};