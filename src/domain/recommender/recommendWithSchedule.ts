import type { Materia } from "../models/subjects";
import type { MateriaEstado } from "../../db/appDb";
import type { ScoredSubject } from "./rank";
import type { TermOfferSection } from "../schedule/scheduler";
import { findSchedules } from "../schedule/scheduler";
import { recommendTopPacks, type RecommendedPack } from "./recommend";

export interface ScheduledPack extends RecommendedPack {
  schedules: { assignment: { materiaCodigo: string; sectionId: string; label: string }[] }[];
  isFeasible: boolean;
  reason?: string;
}

export interface RecommendScheduleOptions {
  k: number;
  includeOptativas: boolean;
  topN: number;
  maxHorasSugeridas?: number;

  termOffer: TermOfferSection[];
  maxSchedulesPerPack: number; // 1..3
  onlyWithinWindow?: { startMin: number; endMin: number };
  strictOffer: boolean; // si true, solo packs con oferta para todas
}

export function recommendTopPacksWithSchedule(
  materias: Materia[],
  estados: MateriaEstado[],
  scoredCursables: ScoredSubject[],
  options: RecommendScheduleOptions
): ScheduledPack[] {
  // Primero: packs por lógica actual
  const base = recommendTopPacks(materias, estados, scoredCursables, {
    k: options.k,
    includeOptativas: options.includeOptativas,
    topN: Math.max(options.topN, 10), // generamos más y luego filtramos por factibilidad
    maxHorasSugeridas: options.maxHorasSugeridas,
  });

  const out: ScheduledPack[] = [];

  for (const p of base) {
    const schedules = findSchedules(p.codes, options.termOffer, {
      maxSolutions: options.maxSchedulesPerPack,
      onlyWithinWindow: options.onlyWithinWindow,
    });

    const feasible = schedules.length > 0;

    if (!feasible && options.strictOffer) {
      continue;
    }

    out.push({
      ...p,
      schedules: schedules.map(a => ({ assignment: a })),
      isFeasible: feasible,
      reason: feasible ? undefined : "No hay combinación de comisiones sin solape (o falta oferta).",
    });
  }

  // Preferimos factibles arriba; luego por desbloqueo/horas ya viene bastante bien
  out.sort((a, b) => {
    if (a.isFeasible !== b.isFeasible) return a.isFeasible ? -1 : 1;
    if (b.unlockedCount !== a.unlockedCount) return b.unlockedCount - a.unlockedCount;
    if (a.totalHoras !== b.totalHoras) return a.totalHoras - b.totalHoras;
    return (b.score ?? 0) - (a.score ?? 0);
  });

  return out.slice(0, options.topN);
}