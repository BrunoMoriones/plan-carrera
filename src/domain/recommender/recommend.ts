import type { Materia } from "../models/subjects";
import type { MateriaEstado } from "../../db/appDb";
import type { ScoredSubject } from "./rank";
import { unlockedBySet } from "./impact";

export interface RecommendOptions {
  k: number;                 // 3 o 4
  includeOptativas: boolean;
  maxHorasSugeridas?: number; // opcional
  topN: number;              // 5
}

export interface RecommendedPack {
  codes: string[];
  totalHoras: number;
  unlocked: string[];        // qué materias nuevas habilita el set
  unlockedCount: number;
  score: number;
}

function sumHoras(items: ScoredSubject[]): number {
  let s = 0;
  for (const x of items) s += x.horas;
  return s;
}

// Genera combinaciones con poda simple
export function recommendTopPacks(
  materias: Materia[],
  estados: MateriaEstado[],
  scoredCursables: ScoredSubject[],
  options: RecommendOptions
): RecommendedPack[] {
  const k = options.k;
  const topN = options.topN;

  // limitamos el universo para evitar combinatoria enorme (ajustable)
  const CANDIDATE_LIMIT = options.k <= 4 ? 20 : 14;
  const candidates = scoredCursables.slice(0, CANDIDATE_LIMIT);

  const results: RecommendedPack[] = [];

  function tryAddPack(codes: string[], totalHoras: number, unlocked: string[], score: number) {
    const pack: RecommendedPack = {
      codes,
      totalHoras,
      unlocked,
      unlockedCount: unlocked.length,
      score,
    };
    results.push(pack);
    results.sort((a, b) => b.score - a.score);
    if (results.length > topN) results.pop();
  }

  function computeScore(unlockedCount: number, totalHoras: number): number {
    const maxH = options.maxHorasSugeridas;
    const over = maxH != null ? Math.max(0, totalHoras - maxH) : 0;
    // peso fuerte al desbloqueo, penalización suave por exceder horas
    return unlockedCount * 1000 - over * 5 - totalHoras * 0.1;
  }

  // backtracking combinaciones
  function bt(start: number, picked: ScoredSubject[]) {
    if (picked.length === k) {
      const codes = picked.map(p => p.codigo);
      const totalHoras = sumHoras(picked);

      // poda por horas (si existe)
      if (options.maxHorasSugeridas != null && totalHoras > options.maxHorasSugeridas * 1.4) {
        // tolerancia 40% para igual mostrar alternativas si no hay muchas opciones
        return;
      }

      const unlockedSet = unlockedBySet(materias, estados, codes);
      const unlocked = Array.from(unlockedSet).sort((a, b) => a.localeCompare(b));
      const score = computeScore(unlocked.length, totalHoras);

      tryAddPack(codes, totalHoras, unlocked, score);
      return;
    }

    for (let i = start; i < candidates.length; i++) {
      picked.push(candidates[i]);
      bt(i + 1, picked);
      picked.pop();
    }
  }

  bt(0, []);

  // desempate estable: más unlocked, menos horas
  results.sort((a, b) => {
    if (b.unlockedCount !== a.unlockedCount) return b.unlockedCount - a.unlockedCount;
    if (a.totalHoras !== b.totalHoras) return a.totalHoras - b.totalHoras;
    return b.score - a.score;
  });

  return results.slice(0, topN);
}