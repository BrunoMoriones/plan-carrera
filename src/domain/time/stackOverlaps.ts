import { overlaps } from "./timeUtils";
import type { Weekday } from "../../db/appDb";

export type CalendarItem = {
  id: string;
  day: Weekday;
  startMin: number;
  endMin: number;
};

export type PositionedItem<T> = T & {
  col: number;
  colSpan: number; // por ahora siempre 1
  colCount: number;
};

export function stackDay<T extends CalendarItem>(items: T[]): PositionedItem<T>[] {
  const sorted = [...items].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  // cada columna guarda el último item colocado (para chequear choque rápido)
  const cols: T[][] = [];

  const placed: { item: T; col: number }[] = [];

  for (const it of sorted) {
    let placedCol = -1;

    for (let c = 0; c < cols.length; c++) {
      const last = cols[c][cols[c].length - 1];
      if (!overlaps(last.startMin, last.endMin, it.startMin, it.endMin)) {
        cols[c].push(it);
        placedCol = c;
        break;
      }
    }

    if (placedCol === -1) {
      cols.push([it]);
      placedCol = cols.length - 1;
    }

    placed.push({ item: it, col: placedCol });
  }

  const colCount = cols.length;

  return placed.map(({ item, col }) => ({
    ...item,
    col,
    colSpan: 1,
    colCount,
  }));
}