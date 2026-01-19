import type { MateriaEstado, SubjectStatus } from "../../db/appDb";

export function getEffectiveStatus(
  codigo: string,
  estadosIndex: Map<string, MateriaEstado>
): SubjectStatus {
  return estadosIndex.get(codigo)?.estado ?? "NO_CURSADA";
}

export function statusLabel(s: SubjectStatus): string {
  switch (s) {
    case "NO_CURSADA": return "No cursada";
    case "CURSANDO": return "Cursando";
    case "REGULARIZADA": return "Regularizada";
    case "APROBADA": return "Aprobada";
    case "EQUIVALENCIA": return "Equivalencia";
    case "RECURSAR": return "Recursar";
  }
}

export function statusClasses(s: SubjectStatus): string {
  // Colores (Tailwind)
  switch (s) {
    case "APROBADA":
      return "bg-green-100 border-green-300 text-green-900";
    case "EQUIVALENCIA":
      return "bg-emerald-100 border-emerald-300 text-emerald-900";
    case "REGULARIZADA":
      return "bg-yellow-100 border-yellow-300 text-yellow-900";
    case "CURSANDO":
      return "bg-blue-100 border-blue-300 text-blue-900";
    case "RECURSAR":
      return "bg-red-100 border-red-300 text-red-900";
    case "NO_CURSADA":
    default:
      return "bg-gray-50 border-gray-200 text-gray-900";
  }
}
