import { Link } from "@tanstack/react-router";
import mark from "@/assets/playden-mark.png.asset.json";

type Size = "sm" | "md" | "lg";

const markSize: Record<Size, string> = {
  sm: "h-7 w-7",
  md: "h-9 w-9",
  lg: "h-14 w-14",
};
const wordSize: Record<Size, string> = {
  sm: "text-lg",
  md: "text-xl",
  lg: "text-3xl",
};

export function BrandMark({ size = "md", className = "" }: { size?: Size; className?: string }) {
  return (
    <span className={`brand-mark ${markSize[size]} ${className}`}>
      <img src={mark.url} alt="" aria-hidden="true" className="h-full w-full object-contain" draggable={false} />
    </span>
  );
}

export function BrandLockup({
  size = "md",
  showWord = true,
  className = "",
}: { size?: Size; showWord?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandMark size={size} />
      {showWord && (
        <span className={`brand-word font-display font-bold tracking-tight ${wordSize[size]}`}>
          Play<span className="text-g">Den</span>
        </span>
      )}
    </span>
  );
}

export function BrandLink({ size = "md", className = "" }: { size?: Size; className?: string }) {
  return (
    <Link to="/" aria-label="PlayDen home" className={`group inline-flex items-center ${className}`}>
      <BrandLockup size={size} className="transition-transform duration-300 group-hover:-translate-y-0.5" />
    </Link>
  );
}

export function BrandLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24" role="status" aria-live="polite">
      <span className="brand-loader-ring">
        <BrandMark size="lg" className="animate-brand-pulse" />
      </span>
      <span className="text-xs uppercase tracking-[0.3em] text-muted-2">{label}</span>
    </div>
  );
}
