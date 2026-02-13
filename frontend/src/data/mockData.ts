export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userAge: number;
  userCity: string;
  userPhoto: string;
  text: string;
  timestamp: string;
}

export interface PrivateConversation {
  id: string;
  participantId: string;
  participantName: string;
  participantPhoto: string;
  participantAge: number;
  participantCity: string;
  lastMessage: string;
  lastMessageTime: string;
  status: "pending" | "accepted" | "ignored";
  invitedBy: string;
}

export interface PrivateMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  timestamp: string;
}

export interface Report {
  id: string;
  reporterId: string;
  reporterName: string;
  reportedId: string;
  reportedName: string;
  reason: string;
  date: string;
  status: "pending" | "resolved" | "ignored";
}

export const MOCK_GENERAL_MESSAGES: ChatMessage[] = [
  { id: "m1", userId: "2", userName: "Carlos Mendes", userAge: 52, userCity: "Rio de Janeiro", userPhoto: "https://i.pravatar.cc/150?img=3", text: "Bom dia pessoal! Alguém aqui de São Paulo?", timestamp: "2025-02-10T09:00:00" },
  { id: "m2", userId: "3", userName: "Ana Oliveira", userAge: 45, userCity: "Belo Horizonte", userPhoto: "https://i.pravatar.cc/150?img=5", text: "Bom dia Carlos! Sou de BH mas conheço bem SP 😊", timestamp: "2025-02-10T09:02:00" },
  { id: "m3", userId: "4", userName: "Roberto Costa", userAge: 55, userCity: "Curitiba", userPhoto: "https://i.pravatar.cc/150?img=8", text: "Boa tarde a todos! Primeiro dia aqui, prazer!", timestamp: "2025-02-10T09:05:00" },
  { id: "m4", userId: "5", userName: "Lúcia Santos", userAge: 43, userCity: "Porto Alegre", userPhoto: "https://i.pravatar.cc/150?img=9", text: "Bem-vindo Roberto! Aqui é um lugar muito bacana.", timestamp: "2025-02-10T09:08:00" },
  { id: "m5", userId: "2", userName: "Carlos Mendes", userAge: 52, userCity: "Rio de Janeiro", userPhoto: "https://i.pravatar.cc/150?img=3", text: "Roberto, seja muito bem-vindo! Vai gostar daqui.", timestamp: "2025-02-10T09:10:00" },
  { id: "m6", userId: "3", userName: "Ana Oliveira", userAge: 45, userCity: "Belo Horizonte", userPhoto: "https://i.pravatar.cc/150?img=5", text: "Alguém tem dica de filme bom pra assistir?", timestamp: "2025-02-10T09:15:00" },
];

export const MOCK_CONVERSATIONS: PrivateConversation[] = [
  { id: "c1", participantId: "3", participantName: "Ana Oliveira", participantPhoto: "https://i.pravatar.cc/150?img=5", participantAge: 45, participantCity: "Belo Horizonte", lastMessage: "Foi ótimo conversar com você!", lastMessageTime: "2025-02-10T10:30:00", status: "accepted", invitedBy: "1" },
  { id: "c2", participantId: "4", participantName: "Roberto Costa", participantPhoto: "https://i.pravatar.cc/150?img=8", participantAge: 55, participantCity: "Curitiba", lastMessage: "", lastMessageTime: "2025-02-10T09:20:00", status: "pending", invitedBy: "4" },
];

export const MOCK_PRIVATE_MESSAGES: PrivateMessage[] = [
  { id: "pm1", conversationId: "c1", senderId: "1", text: "Oi Ana! Gostei muito da sua mensagem na sala geral.", timestamp: "2025-02-10T10:00:00" },
  { id: "pm2", conversationId: "c1", senderId: "3", text: "Oi! Que bom que se interessou em conversar 😊", timestamp: "2025-02-10T10:05:00" },
  { id: "pm3", conversationId: "c1", senderId: "1", text: "Você disse que conhece SP, o que mais gosta de lá?", timestamp: "2025-02-10T10:10:00" },
  { id: "pm4", conversationId: "c1", senderId: "3", text: "Adoro a Vila Madalena e o Parque Ibirapuera! E você?", timestamp: "2025-02-10T10:20:00" },
  { id: "pm5", conversationId: "c1", senderId: "1", text: "Foi ótimo conversar com você!", timestamp: "2025-02-10T10:30:00" },
];

export const MOCK_REPORTS: Report[] = [
  { id: "r1", reporterId: "1", reporterName: "Maria Silva", reportedId: "99", reportedName: "Fake User", reason: "Pediu dinheiro via PIX", date: "2025-02-08", status: "pending" },
  { id: "r2", reporterId: "3", reporterName: "Ana Oliveira", reportedId: "98", reportedName: "Spam Bot", reason: "Enviando links suspeitos", date: "2025-02-07", status: "resolved" },
];

export const ADMIN_CREDENTIALS = { phone: "admin", password: "admin123" };
