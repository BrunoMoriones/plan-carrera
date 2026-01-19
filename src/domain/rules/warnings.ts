import type { Materia } from "../models/subjects";
import { buildMateriaIndex } from "./graph";

export interface MissingRef {
  materia: string;   // codigo de la materia que tiene la referencia
  missing: string;   // codigo de la correlativa que no existe
}

export interface WeirdLoadWarning {
  materia: string;   // materia que depende
  anterior: string;  // correlativa anterior
  materiaAnio: number;
  anteriorAnio: number;
}

export function findMissingRefs(materias: Materia[]): MissingRef[] {
  const index = buildMateriaIndex(materias);
  const res: MissingRef[] = [];

  for (const m of materias) {
    for (const ant of m.anteriores) {
      if (!index.has(ant)) {
        res.push({ materia: m.codigo, missing: ant });
      }
    }
  }
  return res;
}

// warning: materia depende de una ubicada en un año mayor (según plan oficial)
export function findWeirdLoad(materias: Materia[]): WeirdLoadWarning[] {
  const index = buildMateriaIndex(materias);
  const res: WeirdLoadWarning[] = [];

  for (const m of materias) {
    for (const ant of m.anteriores) {
      const a = index.get(ant);
      if (!a) continue;
      if (a.anioPlan > m.anioPlan) {
        res.push({
          materia: m.codigo,
          anterior: ant,
          materiaAnio: m.anioPlan,
          anteriorAnio: a.anioPlan,
        });
      }
    }
  }
  return res;
}