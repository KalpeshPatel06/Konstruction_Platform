import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  accent?: "default" | "warning" | "danger";
}

const accentMap = {
  default: "bg-amber-500/10 text-amber-600",
  warning: "bg-orange-500/10 text-orange-600",
  danger: "bg-red-500/10 text-red-600",
};

export function KpiCard({ label, value, icon: Icon, accent = "default" }: KpiCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <div className={cn("h-8 w-8 rounded-md flex items-center justify-center", accentMap[accent])}>
          <Icon size={16} strokeWidth={2.25} />
        </div>
      </div>
      <div className="text-2xl font-semibold text-slate-900">{value}</div>
    </div>
  );
}
