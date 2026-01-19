export type SubjectType = "TRONCAL" | "OPTATIVA";

export interface Materia {
  codigo: string;          // PK (ej "3.4.225")
  nombre: string;
  anioPlan: number;        // 1..N
  cuatriPlan: 1 | 2;
  horas: number;           // 0, 68, 108...
  tipo: SubjectType;
  anteriores: string[];    // codigos (pueden no existir aún)
  createdAt: number;
  updatedAt: number;
}

// Helpers
export const CODIGO_REGEX = /^\d+(\.\d+)+$/; // permite 1.2.001, 3.4.225, etc.

export function normalizeCodigo(input: string): string {
  return input.trim();
}

export function normalizeCodigosList(codigos: string[]): string[] {
  // trim + quitar vacíos + unique
  const set = new Set<string>();
  for (const c of codigos) {
    const v = normalizeCodigo(c);
    if (v) set.add(v);
  }
  return Array.from(set);
}