import { useMemo, useState } from "react";
import { db } from "../../db/appDb";

type PlanId = "uade_v13121_2021" | "uade_v1621_2021";

type PlanOption = {
  id: PlanId;
  label: string;
  file: string; // relativo a public/
};

type PlanMateria = {
  codigo: string;
  nombre: string;
  anioPlan: number;
  cuatriPlan: number; // 1 | 2 (toleramos number)
  horas: number;
  tipo?: "TRONCAL" | "OPTATIVA";
  anteriores?: string[];
};

const PLANS: PlanOption[] = [
  {
    id: "uade_v13121_2021",
    label: "UADE — Lic. Gestión de TI (Online) — Plan V13121 (2021)",
    file: "plans/uade_v13121_2021.json",
  },
  {
    id: "uade_v1621_2021",
    label: "UADE — Ingeniería en Informática — Plan V1621 (2021)",
    file: "plans/uade_v1621_2021.json",
  },
];

type Mode = "REEMPLAZAR" | "MERGE";

export default function PlanLoaderPage() {
  const [planId, setPlanId] = useState<PlanId>("uade_v13121_2021");
  const [mode, setMode] = useState<Mode>("MERGE");
  const [includeOptativas, setIncludeOptativas] = useState<boolean>(true);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string>("");

  const selectedPlan = useMemo(() => PLANS.find((p) => p.id === planId)!, [planId]);

  async function loadPlan() {
    setLoading(true);
    setMsg("");

    try {
      const url = `${import.meta.env.BASE_URL}${selectedPlan.file}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`No se pudo descargar el plan (${res.status})`);

      const raw = (await res.json()) as PlanMateria[];
      if (!Array.isArray(raw)) throw new Error("El archivo de plan no tiene formato de array.");

      // Normalización + validación básica
      const materias = raw
        .map((m) => {
          const codigo = String(m.codigo ?? "").trim(); // permite "1", "2", "3", "3.4.225", etc.
          const nombre = String(m.nombre ?? "").trim();

          // Inferencia de tipo: si viene, lo respeta; si no viene, lo infiere por nombre
          const tipoInferred = m.tipo ?? (/optativa/i.test(nombre) ? "OPTATIVA" : "TRONCAL");

          return {
            codigo,
            nombre,
            anioPlan: Number(m.anioPlan ?? 0),
            cuatriPlan: Number(m.cuatriPlan ?? 0),
            horas: Number(m.horas ?? 0),
            tipo: tipoInferred as "TRONCAL" | "OPTATIVA",
            anteriores: Array.isArray(m.anteriores)
              ? m.anteriores.map((x) => String(x).trim())
              : [],
          };
        })
        .filter((m) => m.codigo && m.nombre);

      // filtro optativas si el user quiere
      const materiasFiltradas = includeOptativas
        ? materias
        : materias.filter((m) => m.tipo !== "OPTATIVA");

      // ✅ Opción A: autodetectar cantidad de años por el máximo anioPlan del plan importado
      const maxAnio = Math.max(1, ...materiasFiltradas.map((m) => Number(m.anioPlan ?? 1)));

      // Warnings: correlativas referencian códigos inexistentes dentro del plan importado
      const codes = new Set(materiasFiltradas.map((m) => m.codigo));
      const missingRefs = new Set<string>();
      for (const m of materiasFiltradas) {
        for (const a of m.anteriores) {
          if (!codes.has(a)) missingRefs.add(a);
        }
      }

      // Modo reemplazar: limpiar materias + estados + oferta (opcional)
      // Nota: Dexie soporta muchas tablas, pero el overload tipado de TS a veces limita la cantidad.
      // Por eso casteamos db.transaction a any.
      await (db as any).transaction(
        "rw",
        db.materias,
        db.estados,
        db.sections,
        db.blocks,
        db.settings,
        async () => {
          if (mode === "REEMPLAZAR") {
            await db.materias.clear();
            await db.estados.clear();
            await db.sections.clear();
            await db.blocks.clear();
          }

          // upsert materias
          await db.materias.bulkPut(materiasFiltradas as any);

          // ✅ guardar cantidadAnios según el plan
          const existingSettings = await db.settings.get("app");
          await db.settings.put({
            ...(existingSettings ?? { id: "app", cantidadAnios: maxAnio, updatedAt: Date.now() }),
            id: "app",
            cantidadAnios: maxAnio,
            updatedAt: Date.now(),
          });

          // crear estados NO_CURSADA para materias nuevas (si no existen)
          const existingEstados = await db.estados.toArray();
          const estadoByCodigo = new Set(existingEstados.map((e: any) => e.codigo));

          const nuevosEstados = materiasFiltradas
            .filter((m) => !estadoByCodigo.has(m.codigo))
            .map((m) => ({
              codigo: m.codigo,
              estado: "NO_CURSADA" as const,
              updatedAt: Date.now(),
            }));

          if (nuevosEstados.length > 0) {
            await db.estados.bulkPut(nuevosEstados);
          }
        }
      );

      const warnText =
        missingRefs.size > 0
          ? ` ⚠️ Correlativas que no están en el plan importado: ${Array.from(missingRefs).join(", ")}`
          : "";

      // conteo de optativas detectadas por inferencia
      const optCount = materias.filter((m) => m.tipo === "OPTATIVA").length;

      setMsg(
        `Plan cargado: ${materiasFiltradas.length} materias. Modo: ${mode}. Años detectados: ${maxAnio}. Optativas detectadas: ${optCount}.${warnText}`
      );
    } catch (e: any) {
      console.error(e);
      setMsg(`Error: ${e?.message ?? "desconocido"}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Planes precargados</h1>
        <p className="text-sm text-gray-600">
          Cargá un plan completo en 1 click (ideal para usuarios sin conocimientos).
        </p>
      </header>

      <div className="rounded-lg border bg-white p-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="md:col-span-2">
          <label className="text-sm font-medium">Plan</label>
          <select
            className="mt-1 w-full rounded border px-3 py-2"
            value={planId}
            onChange={(e) => setPlanId(e.target.value as PlanId)}
          >
            {PLANS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <div className="mt-3 flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="mode"
                checked={mode === "MERGE"}
                onChange={() => setMode("MERGE")}
              />
              Merge (no borra lo existente)
            </label>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="mode"
                checked={mode === "REEMPLAZAR"}
                onChange={() => setMode("REEMPLAZAR")}
              />
              Reemplazar (borra todo y carga limpio)
            </label>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeOptativas}
                onChange={(e) => setIncludeOptativas(e.target.checked)}
              />
              Incluir optativas
            </label>
          </div>
        </div>

        <div className="flex items-end">
          <button
            className="w-full rounded bg-black px-4 py-2 text-white text-sm disabled:opacity-50"
            onClick={loadPlan}
            disabled={loading}
            type="button"
          >
            {loading ? "Cargando..." : "Cargar plan"}
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border bg-white p-4 text-sm">
          {msg}
        </div>
      )}

      <div className="rounded-lg border bg-white p-4 text-sm text-gray-700">
        <div className="font-medium mb-1">Notas</div>
        <ul className="list-disc pl-5 space-y-1">
          <li>Los datos se guardan en el dispositivo (IndexedDB).</li>
          <li>Con “Reemplazar” también limpiamos oferta/horarios para evitar inconsistencias.</li>
        </ul>
      </div>
    </div>
  );
}
