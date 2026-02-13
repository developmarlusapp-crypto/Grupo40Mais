import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const Terms = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-background px-6 py-8 max-w-2xl mx-auto">
      <button onClick={() => navigate(-1)} className="text-primary font-semibold mb-6 flex items-center gap-2">
        <ArrowLeft className="h-5 w-5" /> Voltar
      </button>
      <h1 className="text-2xl font-extrabold mb-6">Termos de Uso</h1>
      <div className="flex flex-col gap-4 text-muted-foreground leading-relaxed">
        <p>Ao utilizar o Grupo 40 Mais, você concorda com os termos descritos abaixo.</p>
        <p><strong>1. Uso responsável:</strong> Você se compromete a tratar todos os membros com respeito e dignidade.</p>
        <p><strong>2. Veracidade:</strong> As informações do seu perfil devem ser verdadeiras.</p>
        <p><strong>3. Segurança:</strong> Nunca compartilhe dados bancários, senhas ou documentos pessoais com outros usuários.</p>
        <p><strong>4. Moderação:</strong> A equipe pode remover contas que violem estas regras sem aviso prévio.</p>
        <p><strong>5. Privacidade:</strong> Seus dados são tratados conforme nossa Política de Privacidade.</p>
        <p className="text-sm">Última atualização: Fevereiro 2025</p>
      </div>
    </div>
  );
};

export default Terms;
