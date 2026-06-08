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
  maxSchedulesPerPack: number;
  onlyWithinWindow?: { startMin: number; endMin: number };
  strictOffer: boolean;
}

export function recommendTopPacksWithSchedule(
  materias: Materia[],
  estados: MateriaEstado[],
  scoredCursables: ScoredSubject[],
  options: RecommendScheduleOptions
): ScheduledPack[] {
  const offeredCodes = new Set(options.termOffer.map((s) => s.materiaCodigo));

  /*
    En modo estricto, solo tiene sentido recomendar materias que tengan oferta cargada.
    Si no hacemos esto, el algoritmo puede gastar sus primeros Top N packs en materias
    cursables pero sin comisión, y luego las descarta todas.
  */
  const scoredForSchedule = options.strictOffer
    ? scoredCursables.filter((s) => offeredCodes.has(s.codigo))
    : scoredCursables;

  if (scoredForSchedule.length < options.k) {
    return [];
  }

  /*
    Generamos más combinaciones base que las 5 finales.
    Luego filtramos por factibilidad horaria y recién ahí devolvemos Top 5.
  */
  const base = recommendTopPacks(materias, estados, scoredForSchedule, {
    k: options.k,
    includeOptativas: options.includeOptativas,
    topN: Math.max(options.topN * 50, 100),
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
      schedules: schedules.map((a) => ({ assignment: a })),
      isFeasible: feasible,
      reason: feasible
        ? undefined
        : "No hay combinación de comisiones sin solape o falta oferta para alguna materia.",
    });
  }

  out.sort((a, b) => {
    if (a.isFeasible !== b.isFeasible) return a.isFeasible ? -1 : 1;
    if (b.unlockedCount !== a.unlockedCount) return b.unlockedCount - a.unlockedCount;
    if (a.totalHoras !== b.totalHoras) return a.totalHoras - b.totalHoras;
    return b.score - a.score;
  });

  return out.slice(0, options.topN);
}