import { HardHat } from "lucide-react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  iconOnly?: boolean;
  size?: "sm" | "md" | "lg";
}

const sizeMap = {
  sm: { icon: 16, text: "text-sm", box: "h-7 w-7" },
  md: { icon: 20, text: "text-lg", box: "h-9 w-9" },
  lg: { icon: 28, text: "text-2xl", box: "h-12 w-12" },
};

/**
 * Konstruction Platform wordmark.
 * The K and P are the user's own initials, so they're always rendered in the
 * accent color and a heavier weight than the rest of the word — a small but
 * deliberate signature baked into the brand rather than a generic wordmark.
 */
export function Logo({ className, iconOnly = false, size = "md" }: LogoProps) {
  const s = sizeMap[size];

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div
        className={cn(
          "flex items-center justify-center rounded-lg bg-amber-500 text-slate-900 shrink-0",
          s.box
        )}
      >
        <HardHat size={s.icon} strokeWidth={2.25} />
      </div>
      {!iconOnly && (
        <span className={cn("font-semibold tracking-tight text-slate-900 dark:text-white", s.text)}>
          <span className="text-amber-500 font-extrabold">K</span>
          onstruction{" "}
          <span className="text-amber-500 font-extrabold">P</span>
          latform
        </span>
      )}
    </div>
  );
}
