import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MOCK_CONVERSATIONS, type PrivateConversation } from "@/data/mockData";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { MessageCircle, Check, X } from "lucide-react";

const Messages = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [conversations, setConversations] = useState<PrivateConversation[]>(MOCK_CONVERSATIONS);

  const pendingInvites = conversations.filter((c) => c.status === "pending" && c.invitedBy !== user?.id);
  const activeConvos = conversations.filter((c) => c.status === "accepted");

  const acceptInvite = (id: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, status: "accepted" as const } : c)));
    toast({ title: "Convite aceito!" });
  };

  const ignoreInvite = (id: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, status: "ignored" as const } : c)));
    toast({ title: "Convite ignorado" });
  };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  };

  return (
    <div className="px-4 py-6 max-w-md mx-auto">
      <h2 className="text-xl font-extrabold mb-4">Mensagens</h2>

      {/* Pending invites */}
      {pendingInvites.length > 0 && (
        <div className="mb-6">
          <h3 className="text-base font-bold text-muted-foreground mb-3">Convites pendentes</h3>
          <div className="flex flex-col gap-3">
            {pendingInvites.map((c) => (
              <div key={c.id} className="card-warm">
                <div className="flex items-center gap-3 mb-3">
                  <img src={c.participantPhoto} alt={c.participantName} className="w-12 h-12 rounded-full object-cover" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold">{c.participantName}</p>
                    <p className="text-sm text-muted-foreground">quer conversar com você</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button onClick={() => acceptInvite(c.id)} className="btn-large flex-1">
                    <Check className="h-5 w-5 mr-2" /> Aceitar
                  </Button>
                  <Button variant="outline" onClick={() => ignoreInvite(c.id)} className="btn-large flex-1">
                    <X className="h-5 w-5 mr-2" /> Ignorar
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active conversations */}
      {activeConvos.length > 0 ? (
        <div className="flex flex-col gap-3">
          {activeConvos.map((c) => (
            <button
              key={c.id}
              onClick={() => navigate(`/app/messages/${c.id}`)}
              className="card-warm flex items-center gap-3 text-left hover:shadow-md transition-shadow"
            >
              <img src={c.participantPhoto} alt={c.participantName} className="w-14 h-14 rounded-full object-cover" />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline">
                  <p className="font-bold truncate">{c.participantName}</p>
                  <span className="text-xs text-muted-foreground shrink-0 ml-2">{formatTime(c.lastMessageTime)}</span>
                </div>
                <p className="text-muted-foreground text-sm truncate mt-1">{c.lastMessage || "Envie a primeira mensagem"}</p>
              </div>
            </button>
          ))}
        </div>
      ) : pendingInvites.length === 0 ? (
        <div className="text-center py-12">
          <MessageCircle className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground text-lg">Você ainda não tem conversas privadas.</p>
        </div>
      ) : null}
    </div>
  );
};

export default Messages;
