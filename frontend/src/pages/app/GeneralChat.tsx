import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { MOCK_GENERAL_MESSAGES, type ChatMessage } from "@/data/mockData";
import UserProfileModal from "@/components/UserProfileModal";
import SafetyBanner from "@/components/SafetyBanner";
import { useToast } from "@/hooks/use-toast";

const GeneralChat = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>(MOCK_GENERAL_MESSAGES);
  const [text, setText] = useState("");
  const [selectedUser, setSelectedUser] = useState<ChatMessage | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Polling mock
  useEffect(() => {
    const interval = setInterval(() => {
      // In real app, fetch new messages here
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const sendMessage = () => {
    if (!text.trim() || !user) return;
    const msg: ChatMessage = {
      id: "m" + Date.now(),
      userId: user.id,
      userName: user.name,
      userAge: user.age,
      userCity: user.city,
      userPhoto: user.photo,
      text: text.trim(),
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, msg]);
    setText("");
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)]">
      {/* Safety */}
      <div className="px-4 pt-3">
        <SafetyBanner />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-4">
        {messages.map((msg) => {
          const isMe = msg.userId === user?.id;
          return (
            <div key={msg.id} className="flex items-start gap-3">
              <button
                onClick={() => !isMe && setSelectedUser(msg)}
                className="shrink-0"
                disabled={isMe}
              >
                <img src={msg.userPhoto} alt={msg.userName} className="w-10 h-10 rounded-full object-cover" />
              </button>
              <div className="flex-1 min-w-0">
                <button
                  onClick={() => !isMe && setSelectedUser(msg)}
                  className="text-left"
                  disabled={isMe}
                >
                  <p className="font-bold text-sm">
                    {msg.userName}{" "}
                    <span className="font-normal text-muted-foreground">{msg.userAge} · {msg.userCity}</span>
                  </p>
                </button>
                <p className="mt-1 bg-muted rounded-2xl rounded-tl-md px-4 py-3 inline-block">{msg.text}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border bg-card px-4 py-3">
        <div className="flex gap-3 max-w-2xl mx-auto">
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

      <UserProfileModal
        open={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        user={selectedUser ? { id: selectedUser.userId, name: selectedUser.userName, age: selectedUser.userAge, city: selectedUser.userCity, photo: selectedUser.userPhoto } : null}
        onInviteChat={(id) => toast({ title: "Convite enviado!" })}
        onBlock={(id) => toast({ title: "Usuário bloqueado" })}
        onReport={(id) => toast({ title: "Denúncia enviada" })}
      />
    </div>
  );
};

export default GeneralChat;
