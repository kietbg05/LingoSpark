import { Zap } from "lucide-react";

interface LogoProps {
  /** "dark" = white text (for dark bg), "light" = dark text (for light bg) */
  theme?: "dark" | "light";
  size?: "sm" | "md";
}

export function Logo({ theme = "dark", size = "sm" }: LogoProps) {
  const iconSize  = size === "md" ? "w-9 h-9" : "w-7 h-7";
  const zapSize   = size === "md" ? "w-5 h-5" : "w-3.5 h-3.5";
  const textSize  = size === "md" ? "text-lg"  : "text-sm";
  const textColor = theme === "dark" ? "text-white" : "text-slate-900";

  return (
    <div className="flex items-center gap-2">
      {/* Icon — orange gradient rounded square with lightning bolt */}
      <div
        className={`${iconSize} rounded-xl flex items-center justify-center shadow-md shadow-orange-500/30 shrink-0`}
        style={{ background: "linear-gradient(135deg, #fb923c 0%, #f97316 60%, #ea580c 100%)" }}
      >
        <Zap className={`${zapSize} text-white fill-white`} />
      </div>

      {/* Wordmark */}
      <span className={`font-bold tracking-tight ${textSize} ${textColor}`}>
        Lingo<span className="text-orange-500">Spark</span>
      </span>
    </div>
  );
}
