import { useEffect, useMemo, useState } from "react";
import type { Materia } from "../../domain/models/subjects";
import { listMaterias } from "../../db/materiasRepo";
import { getAllEstados, setEstado } from "../../db/estadosRepo";
import type { MateriaEstado, SubjectStatus } from "../../db/appDb";
import { getEffectiveStatus, statusClasses, statusLabel } from "../../domain/rules/estadoHelpers";
import { db } from "../../db/appDb";

const STATUS_OPTIONS: SubjectStatus[] = [
  "NO_CURSADA",
  "CURSANDO",
  "REGULARIZADA",
  "APROBADA",
  "EQUIVALENCIA",
  "RECURSAR",
];

export default function GridPage() {
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [estados, setEstados] = useState<MateriaEstado[]>([]);
  const [cantidadAnios, setCantidadAnios] = useState<number>(4);

  async function refreshAll() {
    const [mats, est, settings] = await Promise.all([
      listMaterias(),
      getAllEstados(),
      db.settings.get("app"),
    ]);

    setMaterias(
      mats.sort(
        (a, b) =>
          (a.anioPlan - b.anioPlan) ||
          (a.cuatriPlan - b.cuatriPlan) ||
          a.codigo.localeCompare(b.codigo)
      )
    );
    setEstados(est);
    setCantidadAnios(settings?.cantidadAnios ?? 4);
  }

  useEffect(() => {
    refreshAll().catch(console.error);
  }, []);

  const estadosIndex = useMemo(() => new Map(estados.map(e => [e.codigo, e])), [estados]);

  const grid = useMemo(() => {
    // grid[anio][cuatri] -> materias
    const map = new Map<string, Materia[]>();
    for (const m of materias) {
      const key = `${m.anioPlan}-${m.cuatriPlan}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(m);
    }
    // ordenar dentro de cada celda por código
    for (const [k, arr] of map.entries()) {
      arr.sort((a,b) => a.codigo.localeCompare(b.codigo));
      map.set(k, arr);
    }
    return map;
  }, [materias]);

  async function changeStatus(codigo: string, newStatus: SubjectStatus) {
    await setEstado(codigo, newStatus);
    // refrescar solo estados
    setEstados(await getAllEstados());
  }

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Malla (Plan oficial)</h1>
        <p className="text-sm text-gray-600">
          Click en una materia para cambiar su estado.
        </p>
      </header>

      {materias.length === 0 ? (
        <div className="rounded-lg border bg-white p-4">
          <p className="text-sm text-gray-700">
            No hay materias cargadas. Andá a <b>Materias</b> para cargar el plan.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Grid por año */}
          {Array.from({ length: cantidadAnios }, (_, i) => i + 1).map((anio) => (
            <div key={anio} className="rounded-lg border bg-white p-4 space-y-3">
              <h2 className="text-lg font-semibold">Año {anio}</h2>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {[1, 2].map((cuatri) => {
                  const key = `${anio}-${cuatri}`;
                  const items = grid.get(key) ?? [];
                  return (
                    <div key={key} className="rounded-lg border p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="font-medium">Cuatrimestre {cuatri}</h3>
                        <span className="text-xs text-gray-500">{items.length} materia(s)</span>
                      </div>

                      {items.length === 0 ? (
                        <p className="text-sm text-gray-500">Sin materias en este cuatri.</p>
                      ) : (
                        <div className="space-y-2">
                          {items.map((m) => {
                            const st = getEffectiveStatus(m.codigo, estadosIndex);
                            return (
                              <div
                                key={m.codigo}
                                className={`rounded-lg border p-3 ${statusClasses(st)}`}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <div className="text-xs font-mono opacity-80">{m.codigo}</div>
                                    <div className="font-medium">{m.nombre}</div>
                                    <div className="text-xs opacity-80">
                                      {m.tipo} · {m.horas} hs · Estado: {statusLabel(st)}
                                    </div>
                                  </div>

                                  <select
                                    className="rounded border bg-white px-2 py-1 text-sm"
                                    value={st}
                                    onChange={(e) => changeStatus(m.codigo, e.target.value as SubjectStatus)}
                                  >
                                    {STATUS_OPTIONS.map((s) => (
                                      <option key={s} value={s}>
                                        {statusLabel(s)}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}