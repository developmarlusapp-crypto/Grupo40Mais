import React, { createContext, useContext, useState, useCallback } from "react";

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
}

interface AuthContextType {
  user: User | null;
  login: (phone: string, password: string) => boolean;
  logout: () => void;
  register: (data: Omit<User, "id" | "active" | "createdAt">) => boolean;
  updateUser: (data: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const MOCK_USERS: User[] = [
  { id: "1", name: "Maria Silva", phone: "(11) 99999-1234", age: 48, gender: "Feminino", city: "São Paulo", photo: "https://i.pravatar.cc/150?img=1", active: true, createdAt: "2025-01-15" },
  { id: "2", name: "Carlos Mendes", phone: "(21) 98888-5678", age: 52, gender: "Masculino", city: "Rio de Janeiro", photo: "https://i.pravatar.cc/150?img=3", active: true, createdAt: "2025-01-20" },
  { id: "3", name: "Ana Oliveira", phone: "(31) 97777-9012", age: 45, gender: "Feminino", city: "Belo Horizonte", photo: "https://i.pravatar.cc/150?img=5", active: true, createdAt: "2025-02-01" },
  { id: "4", name: "Roberto Costa", phone: "(41) 96666-3456", age: 55, gender: "Masculino", city: "Curitiba", photo: "https://i.pravatar.cc/150?img=8", active: true, createdAt: "2025-02-05" },
  { id: "5", name: "Lúcia Santos", phone: "(51) 95555-7890", age: 43, gender: "Feminino", city: "Porto Alegre", photo: "https://i.pravatar.cc/150?img=9", active: true, createdAt: "2025-02-10" },
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem("g40_user");
    return stored ? JSON.parse(stored) : null;
  });

  const login = useCallback((phone: string, _password: string) => {
    const found = MOCK_USERS.find((u) => u.phone === phone) || MOCK_USERS[0];
    if (found) {
      setUser(found);
      localStorage.setItem("g40_user", JSON.stringify(found));
      localStorage.setItem("g40_token", "mock-token-" + found.id);
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem("g40_user");
    localStorage.removeItem("g40_token");
  }, []);

  const register = useCallback((data: Omit<User, "id" | "active" | "createdAt">) => {
    const newUser: User = {
      ...data,
      id: String(Date.now()),
      active: true,
      createdAt: new Date().toISOString().split("T")[0],
    };
    setUser(newUser);
    localStorage.setItem("g40_user", JSON.stringify(newUser));
    localStorage.setItem("g40_token", "mock-token-" + newUser.id);
    return true;
  }, []);

  const updateUser = useCallback((data: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...data };
      localStorage.setItem("g40_user", JSON.stringify(updated));
      return updated;
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, register, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export { MOCK_USERS };
