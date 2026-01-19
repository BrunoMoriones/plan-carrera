import type { Materia } from "../models/subjects";
import { buildMateriaIndex } from "./graph";
import { buildEstadosIndex, effectiveStatus, isRegularizadaOrBetter } from "./statusLogic";
import type { MateriaEstado } from "../../db/appDb";

export interface CursableInfo {
  codigo: string;
  isCursable: boolean;
  reasons: string[];              // por qué no
  missingSubjects: string[];      // correlativas que no existen
  unmetPrereqs: string[];         // correlativas existentes pero sin regularizar
}

export function computeCursables(materias: Materia[], estados: MateriaEstado[]): CursableInfo[] {
  const index = buildMateriaIndex(materias);
  const stIdx = buildEstadosIndex(estados);

  const res: CursableInfo[] = [];

  for (const m of materias) {
    const missingSubjects: string[] = [];
    const unmetPrereqs: string[] = [];

    // si ya está aprobada/equivalencia, no la consideramos cursable "para recomendar"
    const st = effectiveStatus(m.codigo, stIdx);
    const isClosed =
      st === "CURSANDO" ||
      st === "REGULARIZADA" ||
      st === "APROBADA" ||
      st === "EQUIVALENCIA";

    for (const ant of m.anteriores) {
      if (!index.has(ant)) {
        missingSubjects.push(ant);
      } else {
        const stAnt = effectiveStatus(ant, stIdx);
        if (!isRegularizadaOrBetter(stAnt)) {
          unmetPrereqs.push(ant);
        }
      }
    }

    const reasons: string[] = [];
    if (isClosed) reasons.push("Ya está aprobada/equivalencia.");
    if (missingSubjects.length > 0) reasons.push("Tiene correlativas anteriores no cargadas.");
    if (unmetPrereqs.length > 0) reasons.push("Tiene correlativas anteriores no regularizadas/aprobadas.");

    const isCursable = !isClosed && missingSubjects.length === 0 && unmetPrereqs.length === 0;

    res.push({
      codigo: m.codigo,
      isCursable,
      reasons,
      missingSubjects,
      unmetPrereqs,
    });
  }

  return res;
}