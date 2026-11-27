import { Bus, BusFront, Footprints, TrainFront, TramFront, Train, CableCar } from "lucide-react";
import type { Mode } from "@/lib/routing/types";

export const MODE_COLORS: Record<Mode | "walk", string> = {
  metro: "#1769AA",
  microbus: "#FF9F43",
  bus: "#2E9E6A",
  brt: "#8E44AD",
  lrt: "#00A3A3",
  monorail: "#C0392B",
  train: "#6D4C41",
  walk: "#7A869A",
};

const ICONS = { metro: TrainFront, microbus: BusFront, bus: Bus, brt: Bus, lrt: TramFront, monorail: CableCar, train: Train, walk: Footprints };

export function ModeIcon({ mode, size = 18, color, boxed }: { mode: Mode | "walk"; size?: number; color?: string; boxed?: boolean }) {
  const Icon = ICONS[mode];
  const c = color ?? MODE_COLORS[mode];
  if (!boxed) return <Icon size={size} color={c} aria-hidden />;
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-lg" style={{ background: `${c}1a`, width: size + 14, height: size + 14 }}>
      <Icon size={size} color={c} aria-hidden />
    </span>
  );
}
