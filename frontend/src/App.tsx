// PATH: src/App.tsx

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import Register from "./pages/Register";
import Login from "./pages/Login";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import AppLayout from "./components/AppLayout";
import Home from "./pages/app/Home";
import GeneralChat from "./pages/app/GeneralChat";
import Messages from "./pages/app/Messages";
import Conversation from "./pages/app/Conversation";
import Safety from "./pages/app/Safety";
import Profile from "./pages/app/Profile";
import Members from "./pages/app/Members"; // ✅ NOVO
import AdminLogin from "./pages/admin/AdminLogin";
import AdminLayout from "./components/AdminLayout";
import Dashboard from "./pages/admin/Dashboard";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminUserDetail from "./pages/admin/AdminUserDetail";
import Subscriptions from "./pages/admin/Subscriptions";
import Reports from "./pages/admin/Reports";
import NotFound from "./pages/NotFound";
import Ads from "@/pages/admin/Ads";

// ✅ NOVO
import RequireActive from "@/components/RequireActive";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />

            <Route path="/app" element={<AppLayout />}>
              {/* ✅ tudo que é "app de verdade" exige conta ativa */}
              <Route index element={<RequireActive><Home /></RequireActive>} />
              <Route path="chat-geral" element={<RequireActive><GeneralChat /></RequireActive>} />
              <Route path="members" element={<RequireActive><Members /></RequireActive>} />
              <Route path="messages" element={<RequireActive><Messages /></RequireActive>} />
              <Route path="messages/:conversationId" element={<RequireActive><Conversation /></RequireActive>} />
              <Route path="safety" element={<RequireActive><Safety /></RequireActive>} />

              {/* ✅ Profile fica LIVRE para reativar a conta */}
              <Route path="profile" element={<Profile />} />
            </Route>

            <Route path="/admin" element={<AdminLogin />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="users/:userId" element={<AdminUserDetail />} />
              <Route path="subscriptions" element={<Subscriptions />} />
              <Route path="reports" element={<Reports />} />
              <Route path="ads" element={<Ads />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;