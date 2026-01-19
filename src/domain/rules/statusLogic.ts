import type { MateriaEstado, SubjectStatus } from "../../db/appDb";

export function buildEstadosIndex(estados: MateriaEstado[]): Map<string, SubjectStatus> {
  return new Map(estados.map(e => [e.codigo, e.estado]));
}

export function effectiveStatus(code: string, idx: Map<string, SubjectStatus>): SubjectStatus {
  return idx.get(code) ?? "NO_CURSADA";
}

export function isRegularizadaOrBetter(s: SubjectStatus): boolean {
  return s === "REGULARIZADA" || s === "APROBADA" || s === "EQUIVALENCIA";
}

export function isAprobadaOrEquivalencia(s: SubjectStatus): boolean {
  return s === "APROBADA" || s === "EQUIVALENCIA";
}