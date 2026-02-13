import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Send, ShieldOff, Flag } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { MOCK_CONVERSATIONS, MOCK_PRIVATE_MESSAGES, type PrivateMessage } from "@/data/mockData";
import SafetyBanner from "@/components/SafetyBanner";
import { useToast } from "@/hooks/use-toast";

const Conversation = () => {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<PrivateMessage[]>(
    MOCK_PRIVATE_MESSAGES.filter((m) => m.conversationId === conversationId)
  );
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const convo = MOCK_CONVERSATIONS.find((c) => c.id === conversationId);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Polling
  useEffect(() => {
    const interval = setInterval(() => {
      // fetch new messages in real app
    }, 2000);
    return () => clearInterval(interval);
  }, [conversationId]);

  const sendMessage = () => {
    if (!text.trim() || !user) return;
    const msg: PrivateMessage = {
      id: "pm" + Date.now(),
      conversationId: conversationId || "",
      senderId: user.id,
      text: text.trim(),
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, msg]);
    setText("");
  };

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  };

  if (!convo) {
    return (
      <div className="px-4 py-12 text-center">
        <p className="text-muted-foreground">Conversa não encontrada.</p>
        <Button onClick={() => navigate("/app/messages")} className="btn-large mt-4">Voltar</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-60px)]">
      {/* Header */}
      <div className="bg-card border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate("/app/messages")}>
          <ArrowLeft className="h-6 w-6" />
        </button>
        <img src={convo.participantPhoto} alt={convo.participantName} className="w-10 h-10 rounded-full object-cover" />
        <div className="flex-1 min-w-0">
          <p className="font-bold truncate">{convo.participantName}</p>
        </div>
        <button onClick={() => toast({ title: "Usuário bloqueado" })} className="p-2 text-muted-foreground hover:text-destructive" title="Bloquear conversa">
          <ShieldOff className="h-5 w-5" />
        </button>
        <button onClick={() => toast({ title: "Denúncia enviada" })} className="p-2 text-muted-foreground hover:text-destructive" title="Denunciar conversa">
          <Flag className="h-5 w-5" />
        </button>
      </div>

      {/* Safety */}
      <div className="px-4 pt-3">
        <SafetyBanner compact />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
        {messages.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">Envie uma mensagem para iniciar a conversa.</p>
        ) : (
          messages.map((msg) => {
            const isMe = msg.senderId === user?.id;
            return (
              <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                <div className={isMe ? "chat-bubble-sent" : "chat-bubble-received"}>
                  <p>{msg.text}</p>
                  <p className={`text-xs mt-1 ${isMe ? "text-primary-foreground/60" : "text-muted-foreground"} text-right`}>
                    {formatTime(msg.timestamp)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border bg-card px-4 py-3">
        <div className="flex gap-3">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Digite sua mensagem..."
            className="min-h-[48px] text-base flex-1"
          />
          <Button onClick={sendMessage} className="min-h-[48px] min-w-[48px] px-4">
            <Send className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Conversation;
