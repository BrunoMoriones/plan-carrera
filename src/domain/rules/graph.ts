import type { Materia } from "../models/subjects";

/** Map codigo -> Materia */
export function buildMateriaIndex(materias: Materia[]): Map<string, Materia> {
  return new Map(materias.map(m => [m.codigo, m]));
}

/** Posteriores derivadas: A -> [B...] si B tiene A como anterior */
export function buildPosteriores(materias: Materia[]): Map<string, string[]> {
  const posteriores = new Map<string, string[]>();

  for (const m of materias) {
    if (!posteriores.has(m.codigo)) posteriores.set(m.codigo, []);
  }

  for (const m of materias) {
    for (const ant of m.anteriores) {
      if (!posteriores.has(ant)) posteriores.set(ant, []);
      posteriores.get(ant)!.push(m.codigo);
    }
  }

  // unique + sort
  for (const [k, arr] of posteriores.entries()) {
    const unique = Array.from(new Set(arr)).sort((a, b) => a.localeCompare(b));
    posteriores.set(k, unique);
  }

  return posteriores;
}