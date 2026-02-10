import { ShieldAlert } from "lucide-react";

interface SafetyBannerProps {
  compact?: boolean;
}

const SafetyBanner = ({ compact }: SafetyBannerProps) => {
  if (compact) {
    return (
      <div className="safety-banner flex items-center gap-2 text-xs">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>Nunca envie dinheiro ou dados pessoais.</span>
      </div>
    );
  }

  return (
    <div className="safety-banner flex items-start gap-3">
      <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
      <div>
        <p className="font-bold">Respeite as pessoas.</p>
        <p>Nunca envie dinheiro ou dados pessoais.</p>
      </div>
    </div>
  );
};

export default SafetyBanner;
