import type { Weekday } from "../../db/appDb";
import { overlaps } from "../time/timeUtils";

export type TermOfferBlock = {
  day: Weekday;
  startMin: number;
  endMin: number;
};

export type TermOfferSection = {
  id: string;            // sectionId
  materiaCodigo: string;
  label: string;
  blocks: TermOfferBlock[];
};

export type ScheduleAssignment = {
  materiaCodigo: string;
  sectionId: string;
  label: string;
};

type Occupied = {
  day: Weekday;
  startMin: number;
  endMin: number;
  materiaCodigo: string;
};

export interface ScheduleOptions {
  onlyWithinWindow?: { startMin: number; endMin: number }; // ej 16:30–22:30
  maxSolutions: number; // 1..3
}

function blocksFitWindow(blocks: TermOfferBlock[], win?: { startMin: number; endMin: number }): boolean {
  if (!win) return true;
  return blocks.every(b => b.startMin >= win.startMin && b.endMin <= win.endMin);
}

function conflicts(occupied: Occupied[], blocks: TermOfferBlock[]): boolean {
  for (const b of blocks) {
    for (const o of occupied) {
      if (o.day !== b.day) continue;
      if (overlaps(o.startMin, o.endMin, b.startMin, b.endMin)) return true;
    }
  }
  return false;
}

/**
 * Encuentra hasta N asignaciones de comisiones sin solapes.
 * Si una materia no tiene secciones, no hay solución.
 */
export function findSchedules(
  materiasCodes: string[],
  sections: TermOfferSection[],
  options: ScheduleOptions
): ScheduleAssignment[][] {
  const maxSolutions = options.maxSolutions;

  // index: materia -> secciones
  const byMateria = new Map<string, TermOfferSection[]>();
  for (const s of sections) {
    if (!byMateria.has(s.materiaCodigo)) byMateria.set(s.materiaCodigo, []);
    byMateria.get(s.materiaCodigo)!.push(s);
  }

  // si falta oferta para alguna materia => imposible
  for (const code of materiasCodes) {
    const list = byMateria.get(code) ?? [];
    if (list.length === 0) return [];
  }

  // ordenar materias por "menos opciones" primero (poda)
  const ordered = [...materiasCodes].sort((a, b) => {
    const la = (byMateria.get(a) ?? []).length;
    const lb = (byMateria.get(b) ?? []).length;
    return la - lb;
  });

  // filtrar secciones que no entran en ventana
  for (const code of ordered) {
    const list = (byMateria.get(code) ?? []).filter(s => blocksFitWindow(s.blocks, options.onlyWithinWindow));
    byMateria.set(code, list);
    if (list.length === 0) return []; // ninguna comisión válida dentro de ventana
  }

  // ordenar secciones por heurística (menos bloques primero, luego por inicio más temprano)
  for (const code of ordered) {
    const list = byMateria.get(code)!;
    list.sort((a, b) => {
      if (a.blocks.length !== b.blocks.length) return a.blocks.length - b.blocks.length;
      const aMin = Math.min(...a.blocks.map(x => x.startMin));
      const bMin = Math.min(...b.blocks.map(x => x.startMin));
      return aMin - bMin;
    });
  }

  const solutions: ScheduleAssignment[][] = [];
  const picked: ScheduleAssignment[] = [];
  const occupied: Occupied[] = [];

  function bt(idx: number) {
    if (solutions.length >= maxSolutions) return;
    if (idx === ordered.length) {
      solutions.push([...picked]);
      return;
    }

    const code = ordered[idx];
    const opts = byMateria.get(code)!;

    for (const sec of opts) {
      if (conflicts(occupied, sec.blocks)) continue;

      // ocupar
      for (const b of sec.blocks) {
        occupied.push({ ...b, materiaCodigo: code });
      }
      picked.push({ materiaCodigo: code, sectionId: sec.id, label: sec.label });

      bt(idx + 1);

      // desocupar
      picked.pop();
      occupied.splice(occupied.length - sec.blocks.length, sec.blocks.length);
      if (solutions.length >= maxSolutions) return;
    }
  }

  bt(0);
  return solutions;
}