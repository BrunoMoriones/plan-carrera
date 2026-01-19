import type { Materia } from "../models/subjects";
import { CODIGO_REGEX, normalizeCodigosList } from "../models/subjects";

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export function validateMateria(m: Materia): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!m.codigo || !CODIGO_REGEX.test(m.codigo.trim())) {
    errors.push("El código es obligatorio y debe tener formato tipo 1.2.001 / 3.4.225");
  }

  if (!m.nombre || m.nombre.trim().length < 3) {
    errors.push("El nombre es obligatorio (mínimo 3 caracteres).");
  }

  if (!Number.isFinite(m.anioPlan) || m.anioPlan < 1) {
    errors.push("El año del plan debe ser >= 1.");
  }

  if (!(m.cuatriPlan === 1 || m.cuatriPlan === 2)) {
    errors.push("El cuatrimestre debe ser 1 o 2.");
  }

  if (!Number.isFinite(m.horas) || m.horas < 0) {
    errors.push("Las horas deben ser un número >= 0.");
  }

  if (m.anteriores.includes(m.codigo)) {
    errors.push("Una materia no puede ser correlativa de sí misma.");
  }

  // normalizar anteriores (trim + unique + quitar vacíos)
  m.anteriores = normalizeCodigosList(m.anteriores);

  return { ok: errors.length === 0, errors, warnings };
}