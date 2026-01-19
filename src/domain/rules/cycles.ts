import type { Materia } from "../models/subjects";
import { buildMateriaIndex } from "./graph";

export interface CycleResult {
  hasCycle: boolean;
  cycles: string[][]; // lista de ciclos (cada uno lista de codigos)
}

/**
 * Detecta ciclos usando DFS.
 * Si hay un ciclo, devuelve una ruta aproximada del ciclo.
 */
export function detectCycles(materias: Materia[]): CycleResult {
  const index = buildMateriaIndex(materias);

  const visited = new Set<string>();
  const stack = new Set<string>();
  const parent = new Map<string, string | null>();
  const cycles: string[][] = [];

  function dfs(u: string) {
    visited.add(u);
    stack.add(u);

    const m = index.get(u);
    const anteriores = m?.anteriores ?? [];

    for (const v of anteriores) {
      if (!index.has(v)) continue; // referencias pendientes no cuentan para ciclos

      if (!visited.has(v)) {
        parent.set(v, u);
        dfs(v);
      } else if (stack.has(v)) {
        // encontramos back-edge: u -> v, reconstruimos ciclo
        const cycle: string[] = [v];
        let cur: string | null = u;
        while (cur && cur !== v) {
          cycle.push(cur);
          cur = parent.get(cur) ?? null;
        }
        cycle.reverse();
        cycles.push(cycle);
      }
    }

    stack.delete(u);
  }

  for (const m of materias) {
    if (!visited.has(m.codigo)) {
      parent.set(m.codigo, null);
      dfs(m.codigo);
    }
  }

  return { hasCycle: cycles.length > 0, cycles };
}