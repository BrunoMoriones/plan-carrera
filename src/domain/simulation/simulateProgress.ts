import type { Materia } from "../models/subjects";
import type { MateriaEstado, SubjectStatus } from "../../db/appDb";
import { rankCursables } from "../recommender/rank";

type SimulateInput = {
  materias: Materia[];
  estados: MateriaEstado[];
  includeOptativas: boolean;
  simulated: Record<string, SubjectStatus>;
};

export function simulateProgress(input: SimulateInput) {
  const { materias, estados, includeOptativas, simulated } = input;

  // merge: si existe estado real lo pisamos con el simulado; si no existe lo agregamos
  const mergedByCode = new Map<string, MateriaEstado>();

  for (const e of estados) mergedByCode.set(e.codigo, e);

  for (const [codigo, estado] of Object.entries(simulated)) {
    const prev = mergedByCode.get(codigo);

    // ✅ IMPORTANTE: primero prev, luego piso con lo simulado
    mergedByCode.set(codigo, {
      ...(prev ?? { codigo, updatedAt: Date.now(), estado }),
      codigo,
      estado,
      updatedAt: Date.now(),
    });
  }

  const mergedEstados = Array.from(mergedByCode.values());

  const scoredBefore = rankCursables(materias, estados, { includeOptativas });
  const scoredAfter = rankCursables(materias, mergedEstados, { includeOptativas });

  const beforeSet = new Set(scoredBefore.map((s) => s.codigo));

  const newlyUnlocked = scoredAfter
    .filter((s) => !beforeSet.has(s.codigo))
    .map((s) => s.codigo);

  const afterSet = new Set(scoredAfter.map((s) => s.codigo));

  const noLongerCursable = scoredBefore
    .filter((s) => !afterSet.has(s.codigo))
    .map((s) => s.codigo);

  return {
    mergedEstados,
    scoredBefore,
    scoredAfter,
    newlyUnlocked,
    noLongerCursable,
  };
}
