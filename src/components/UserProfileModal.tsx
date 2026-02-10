import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MessageCircle, ShieldOff, Flag } from "lucide-react";

interface UserProfileModalProps {
  open: boolean;
  onClose: () => void;
  user: {
    id: string;
    name: string;
    age: number;
    city: string;
    photo: string;
  } | null;
  onInviteChat: (userId: string) => void;
  onBlock: (userId: string) => void;
  onReport: (userId: string) => void;
}

const UserProfileModal = ({ open, onClose, user, onInviteChat, onBlock, onReport }: UserProfileModalProps) => {
  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm mx-auto">
        <DialogHeader>
          <DialogTitle className="sr-only">Perfil</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          <img
            src={user.photo}
            alt={user.name}
            className="w-24 h-24 rounded-full object-cover border-4 border-primary/20"
          />
          <div className="text-center">
            <h3 className="text-xl font-bold">{user.name}</h3>
            <p className="text-muted-foreground">{user.age} anos · {user.city}</p>
          </div>

          <div className="flex flex-col gap-3 w-full mt-2">
            <Button
              className="btn-large w-full"
              onClick={() => { onInviteChat(user.id); onClose(); }}
            >
              <MessageCircle className="h-5 w-5 mr-2" />
              Conversar em particular
            </Button>
            <Button
              variant="outline"
              className="btn-large w-full"
              onClick={() => { onBlock(user.id); onClose(); }}
            >
              <ShieldOff className="h-5 w-5 mr-2" />
              Bloquear
            </Button>
            <Button
              variant="outline"
              className="btn-large w-full text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={() => { onReport(user.id); onClose(); }}
            >
              <Flag className="h-5 w-5 mr-2" />
              Denunciar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default UserProfileModal;
