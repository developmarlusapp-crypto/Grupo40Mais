import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const Privacy = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-background px-6 py-8 max-w-2xl mx-auto">
      <button onClick={() => navigate(-1)} className="text-primary font-semibold mb-6 flex items-center gap-2">
        <ArrowLeft className="h-5 w-5" /> Voltar
      </button>
      <h1 className="text-2xl font-extrabold mb-6">Política de Privacidade</h1>
      <div className="flex flex-col gap-4 text-muted-foreground leading-relaxed">
        <p>Sua privacidade é importante para nós. Veja como tratamos seus dados.</p>
        <p><strong>1. Coleta:</strong> Coletamos apenas os dados necessários para o funcionamento da plataforma: nome, telefone, idade, gênero, cidade e foto.</p>
        <p><strong>2. Uso:</strong> Seus dados são usados exclusivamente para identificação no app e comunicação sobre o serviço.</p>
        <p><strong>3. Compartilhamento:</strong> Não compartilhamos seus dados com terceiros.</p>
        <p><strong>4. Exclusão:</strong> Você pode excluir sua conta a qualquer momento, removendo todos os seus dados.</p>
        <p><strong>5. Contato:</strong> Para dúvidas sobre privacidade, entre em contato pelo suporte do app.</p>
        <p className="text-sm">Última atualização: Fevereiro 2025</p>
      </div>
    </div>
  );
};

export default Privacy;
