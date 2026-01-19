import type { Weekday } from "../../db/appDb";

export const DAYS: Weekday[] = ["LUN", "MAR", "MIE", "JUE", "VIE", "SAB"];

export const DEFAULT_START_MIN = 16 * 60 + 30; // 16:30
export const DEFAULT_END_MIN = 22 * 60 + 30;   // 22:30
export const PIXELS_PER_MIN = 1;               // 1 min = 2px (alto total 720px)

export function clamp(min: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, min));
}

export function topPx(timeMin: number, dayStartMin: number): number {
  return (timeMin - dayStartMin) * PIXELS_PER_MIN;
}

export function heightPx(startMin: number, endMin: number): number {
  return Math.max(12, (endMin - startMin) * PIXELS_PER_MIN);
}

export function dayLabel(d: Weekday): string {
  switch (d) {
    case "LUN": return "Lun";
    case "MAR": return "Mar";
    case "MIE": return "Mié";
    case "JUE": return "Jue";
    case "VIE": return "Vie";
    case "SAB": return "Sáb";
  }
}