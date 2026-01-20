import { useEffect, useMemo, useState } from "react";
import type { Materia } from "../../domain/models/subjects";
import { listMaterias } from "../../db/materiasRepo";
import { getAllEstados } from "../../db/estadosRepo";
import type { MateriaEstado, SubjectStatus } from "../../db/appDb";
import { rankCursables } from "../../domain/recommender/rank";
import { simulateProgress } from "../../domain/simulation/simulateProgress";

export default function SimulatePage() {
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [estados, setEstados] = useState<MateriaEstado[]>([]);

  const [includeOptativas, setIncludeOptativas] = useState<boolean>(false);

  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<ReturnType<typeof simulateProgress> | null>(null);

  useEffect(() => {
    Promise.all([listMaterias(), getAllEstados()])
      .then(([m, e]) => {
        setMaterias(m);
        setEstados(e);
      })
      .catch(console.error);
  }, []);

  const cursablesHoy = useMemo(() => {
    return rankCursables(materias, estados, { includeOptativas });
  }, [materias, estados, includeOptativas]);

  const selectedCount = useMemo(
    () => Object.values(selected).filter(Boolean).length,
    [selected]
  );

  const materiaByCodigo = useMemo(() => {
    const map = new Map<string, Materia>();
    for (const m of materias) map.set(m.codigo, m);
    return map;
  }, [materias]);

  function toggle(codigo: string) {
    setSelected((prev) => ({ ...prev, [codigo]: !prev[codigo] }));
  }

  function clear() {
    setSelected({});
    setResult(null);
  }

  function simulate() {
    // materias seleccionadas => simuladas como REGULARIZADA (habilitan correlativas para cursar)
    const simulated: Record<string, SubjectStatus> = {};
    for (const [codigo, isOn] of Object.entries(selected)) {
      if (isOn) simulated[codigo] = "REGULARIZADA";
    }

    // Compat: algunos módulos viejos usan materiaCodigo en vez de codigo
    const estadosCompat = estados.map((e) => ({
      ...e,
      materiaCodigo: e.codigo,
    }));

    const r = simulateProgress({
      materias,
      estados: estadosCompat,
      includeOptativas,
      simulated,
    });

    setResult(r);
  }

  const unlockedNames = useMemo(() => {
    if (!result) return [];
    return result.newlyUnlocked.map((c) => {
      const m = materiaByCodigo.get(c);
      return m ? `${c} — ${m.nombre}` : c;
    });
  }, [result, materiaByCodigo]);

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Simulación de avance</h1>
        <p className="text-sm text-gray-600">
          Elegí materias a simular como <b>REGULARIZADAS</b> (habilitan correlativas para cursar) y mirá cómo cambia la Lista A.
        </p>
      </header>

      {/* Controles */}
      <div className="rounded-lg border bg-white p-4 grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="flex items-end gap-2">
          <input
            id="opt-sim"
            type="checkbox"
            className="h-4 w-4"
            checked={includeOptativas}
            onChange={(e) => setIncludeOptativas(e.target.checked)}
          />
          <label htmlFor="opt-sim" className="text-sm">
            Incluir optativas
          </label>
        </div>

        <div className="rounded border bg-gray-50 p-3 text-sm">
          <div className="text-gray-600">Cursables hoy</div>
          <div className="text-2xl font-semibold">{cursablesHoy.length}</div>
        </div>

        <div className="rounded border bg-gray-50 p-3 text-sm">
          <div className="text-gray-600">Seleccionadas para simular</div>
          <div className="text-2xl font-semibold">{selectedCount}</div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <button
            className="rounded bg-black px-4 py-2 text-white text-sm disabled:opacity-50"
            type="button"
            onClick={simulate}
            disabled={selectedCount === 0}
          >
            Simular
          </button>
          <button className="rounded border px-4 py-2 text-sm" type="button" onClick={clear}>
            Limpiar
          </button>
        </div>
      </div>

      {/* ✅ Resultado ahora va acá (más visible) */}
      {result && (
        <div className="rounded-lg border bg-white p-4 space-y-4">
          <h2 className="text-lg font-semibold">Resultado de la simulación</h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded border bg-gray-50 p-3 text-sm">
              <div className="text-gray-600">Lista A antes</div>
              <div className="text-2xl font-semibold">{result.scoredBefore.length}</div>
            </div>

            <div className="rounded border bg-gray-50 p-3 text-sm">
              <div className="text-gray-600">Lista A después</div>
              <div className="text-2xl font-semibold">{result.scoredAfter.length}</div>
            </div>

            <div className="rounded border bg-gray-50 p-3 text-sm">
              <div className="text-gray-600">Nuevas cursables</div>
              <div className="text-2xl font-semibold">{result.newlyUnlocked.length}</div>
            </div>
          </div>

          {result.newlyUnlocked.length === 0 ? (
            <p className="text-sm text-gray-600">
              No se desbloquearon materias nuevas con esta simulación.
            </p>
          ) : (
            <div className="text-sm space-y-2">
              <div className="font-medium">
                Materias que aparecen como cursables luego de simular:
              </div>
              <ul className="list-disc pl-5 space-y-1">
                {unlockedNames.map((t) => (
                  <li key={t} className="font-mono text-xs">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Elegir materias */}
      <div className="rounded-lg border bg-white p-4 space-y-3">
        <h2 className="text-lg font-semibold">Elegir materias (desde Lista A actual)</h2>

        {cursablesHoy.length === 0 ? (
          <p className="text-sm text-gray-600">No hay materias cursables hoy para simular.</p>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-gray-600">
                <tr className="border-b">
                  <th className="py-2 pr-4">Sel</th>
                  <th className="py-2 pr-4">Código</th>
                  <th className="py-2 pr-4">Nombre</th>
                  <th className="py-2 pr-4">Horas</th>
                  <th className="py-2 pr-4">Tipo</th>
                </tr>
              </thead>
              <tbody>
                {cursablesHoy.map((s) => (
                  <tr key={s.codigo} className="border-b last:border-b-0">
                    <td className="py-2 pr-4">
                      <input
                        type="checkbox"
                        checked={!!selected[s.codigo]}
                        onChange={() => toggle(s.codigo)}
                      />
                    </td>
                    <td className="py-2 pr-4 font-mono">{s.codigo}</td>
                    <td className="py-2 pr-4">{s.nombre}</td>
                    <td className="py-2 pr-4">{s.horas}</td>
                    <td className="py-2 pr-4">{s.tipo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
