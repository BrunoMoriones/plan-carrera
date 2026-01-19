import Dexie, { type Table } from "dexie";
import type { Materia } from "../domain/models/subjects";
import type { TermSelection } from "./selectionRepo"; // si preferís, mové el type a appDb.ts

export type SubjectStatus =
  | "NO_CURSADA"
  | "CURSANDO"
  | "REGULARIZADA"
  | "APROBADA"
  | "EQUIVALENCIA"
  | "RECURSAR";

export interface MateriaEstado {
  codigo: string; // PK
  estado: SubjectStatus;
  updatedAt: number;
}

export interface Settings {
  id: "app"; // PK fijo
  cantidadAnios: number;
  updatedAt: number;
}

export type Weekday = "LUN" | "MAR" | "MIE" | "JUE" | "VIE" | "SAB";

export interface Term {
  id: string; // "2026-1"
  year: number;
  cuatri: 1 | 2;
  createdAt: number;
  updatedAt: number;
}

export interface Section {
  id: string; // PK (ej `${termId}|${materiaCodigo}|${label}`)
  termId: string;      // "2026-1"
  materiaCodigo: string;
  label: string;       // "N1", "A", etc.
  createdAt: number;
  updatedAt: number;
}

export interface TimeBlock {
  id: string;       // PK
  sectionId: string;
  day: Weekday;
  startMin: number; // minutos desde 00:00
  endMin: number;
}

export class appDb extends Dexie {
  materias!: Table<Materia, string>;
  estados!: Table<MateriaEstado, string>;
  settings!: Table<Settings, string>;
  terms!: Table<Term, string>;
  sections!: Table<Section, string>;
  blocks!: Table<TimeBlock, string>;
  termSelection!: Table<TermSelection, string>;

  constructor() {
    super("planCarreraDb");
    this.version(1).stores({
      materias: "codigo, anioPlan, cuatriPlan, tipo",
      estados: "codigo, estado",
      settings: "id",
    });
    this.version(2).stores({
      materias: "codigo, anioPlan, cuatriPlan, tipo",
      estados: "codigo, estado",
      settings: "id",
      terms: "id, year, cuatri",
      sections: "id, termId, materiaCodigo",
      blocks: "id, sectionId, day, startMin, endMin",
      termSelection: "termId",
    });
  }
}

export const db = new appDb();