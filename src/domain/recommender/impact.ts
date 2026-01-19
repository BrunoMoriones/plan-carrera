import type { Materia } from "../models/subjects";
import type { MateriaEstado } from "../../db/appDb";
import { computeCursables } from "../rules/cursables";
import { buildEstadosIndex, effectiveStatus } from "../rules/statusLogic";

/**
 * Nuevas materias que se habilitarían si "regularizás" el set de códigos.
 * Devuelve el conjunto de códigos que pasan de no-cursable a cursable.
 */
export function unlockedBySet(
  materias: Materia[],
  estados: MateriaEstado[],
  setToRegularize: string[]
): Set<string> {
  const before = computeCursables(materias, estados);
  const beforeCursables = new Set(before.filter(x => x.isCursable).map(x => x.codigo));

  // Simulación (sin tocar DB)
  const stIdx = buildEstadosIndex(estados);
  const simulated = new Map(stIdx);

  for (const code of setToRegularize) {
    const cur = effectiveStatus(code, stIdx);
    if (cur !== "APROBADA" && cur !== "EQUIVALENCIA") {
      simulated.set(code, "REGULARIZADA");
    }
  }

  const simEstados: MateriaEstado[] = [];
  for (const [codigo, estado] of simulated.entries()) {
    simEstados.push({ codigo, estado, updatedAt: Date.now() });
  }

  const after = computeCursables(materias, simEstados);
  const afterCursables = new Set(after.filter(x => x.isCursable).map(x => x.codigo));

  const unlocked = new Set<string>();
  for (const code of afterCursables) {
    if (!beforeCursables.has(code)) unlocked.add(code);
  }

  // No contamos como "desbloqueo" las propias materias del set
  for (const code of setToRegularize) unlocked.delete(code);

  return unlocked;
}

/**
 * Impacto total: cantidad de descendientes (posteriores) directos/indirectos.
 */
export function totalDescendantsCount(materias: Materia[], start: string): number {
  const index = new Set(materias.map(m => m.codigo));

  const posteriores = new Map<string, string[]>();
  for (const m of materias) {
    for (const ant of m.anteriores) {
      if (!posteriores.has(ant)) posteriores.set(ant, []);
      posteriores.get(ant)!.push(m.codigo);
    }
  }

  const seen = new Set<string>();
  const stack = [start];

  while (stack.length) {
    const u = stack.pop()!;
    for (const v of posteriores.get(u) ?? []) {
      if (!index.has(v)) continue;
      if (!seen.has(v)) {
        seen.add(v);
        stack.push(v);
      }
    }
  }

  return seen.size;
}