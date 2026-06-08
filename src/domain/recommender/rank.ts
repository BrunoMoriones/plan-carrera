import type { Materia } from "../models/subjects";
import type { MateriaEstado } from "../../db/appDb";
import { computeCursables } from "../rules/cursables";
import { unlockedBySet, totalDescendantsCount } from "./impact";

export interface ScoredSubject {
  codigo: string;
  nombre: string;
  horas: number;
  tipo: "TRONCAL" | "OPTATIVA";
  anioPlan: number;
  cuatriPlan: 1 | 2;
  directUnlock: number; // cuántas habilita si la regularizás
  totalImpact: number;  // descendientes totales
}

export interface RankOptions {
  includeOptativas: boolean;
}

export function rankCursables(
  materias: Materia[],
  estados: MateriaEstado[],
  options: RankOptions
): ScoredSubject[] {
  const cursables = computeCursables(materias, estados).filter(c => c.isCursable);

  const index = new Map(materias.map(m => [m.codigo, m]));

  const scored: ScoredSubject[] = [];

  for (const c of cursables) {
    const m = index.get(c.codigo);
    if (!m) continue;

    if (!options.includeOptativas && m.tipo === "OPTATIVA") continue;

    const unlocked = unlockedBySet(materias, estados, [m.codigo]);

    scored.push({
      codigo: m.codigo,
      nombre: m.nombre,
      horas: m.horas,
      tipo: m.tipo,
      anioPlan: m.anioPlan,
      cuatriPlan: m.cuatriPlan,
      directUnlock: unlocked.size,
      totalImpact: totalDescendantsCount(materias, m.codigo),
    });
  }

  // Orden: más desbloqueo, luego más impacto total, luego menos horas
  scored.sort((a, b) => {
    if (b.directUnlock !== a.directUnlock) return b.directUnlock - a.directUnlock;
    if (b.totalImpact !== a.totalImpact) return b.totalImpact - a.totalImpact;
    if (a.horas !== b.horas) return a.horas - b.horas;
    return a.codigo.localeCompare(b.codigo);
  });

  return scored;
}