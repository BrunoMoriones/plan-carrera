import { useEffect, useMemo, useState } from "react";
import type { Materia } from "../../domain/models/subjects";
import { listMaterias } from "../../db/materiasRepo";
import { getAllEstados } from "../../db/estadosRepo";
import type { MateriaEstado } from "../../db/appDb";
import { rankCursables } from "../../domain/recommender/rank";
import { recommendTopPacks } from "../../domain/recommender/recommend";

import { makeTermId } from "../../db/termsRepo";
import { loadTermOffer } from "../../domain/schedule/termOffer";
import { recommendTopPacksWithSchedule } from "../../domain/recommender/recommendWithSchedule";
import { hhmmToMin } from "../../domain/time/timeUtils";
import { saveSelection } from "../../db/selectionRepo";
import type { ScheduledPack } from "../../domain/recommender/recommendWithSchedule";

export default function RecommendPage() {
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [estados, setEstados] = useState<MateriaEstado[]>([]);

  const [k, setK] = useState<number>(3);
  const [includeOptativas, setIncludeOptativas] = useState<boolean>(false);
  const [maxHoras, setMaxHoras] = useState<number | "">("");

  const [useOffer, setUseOffer] = useState<boolean>(true);
  const [strictOffer, setStrictOffer] = useState<boolean>(true);
  const [termYear, setTermYear] = useState<number>(2026);
  const [termCuatri, setTermCuatri] = useState<1 | 2>(1);

  const termId = useMemo(() => makeTermId(termYear, termCuatri), [termYear, termCuatri]);

  useEffect(() => {
    Promise.all([listMaterias(), getAllEstados()])
      .then(([m, e]) => {
        setMaterias(m);
        setEstados(e);
      })
      .catch(console.error);
  }, []);

  const scored = useMemo(() => {
    return rankCursables(materias, estados, { includeOptativas });
  }, [materias, estados, includeOptativas]);

  // termOffer cache
  const [termOfferCount, setTermOfferCount] = useState<number>(0);
  const [termOffer, setTermOffer] = useState<any[]>([]);

  useEffect(() => {
    if (!useOffer) return;

    loadTermOffer(termId)
      .then((offer) => {
        setTermOffer(offer);
        setTermOfferCount(offer.length);
      })
      .catch((err) => {
        console.error(err);
        setTermOffer([]);
        setTermOfferCount(0);
      });
  }, [useOffer, termId]);

  const sectionBlocksById = useMemo(() => {
    const map = new Map<string, { day: string; startMin: number; endMin: number }[]>();
    for (const s of termOffer as any[]) {
      map.set(s.id, s.blocks ?? []);
    }
    return map;
  }, [termOffer]);

  const computedScheduledPacks = useMemo((): ScheduledPack[] => {
    if (!useOffer) return [];

    return recommendTopPacksWithSchedule(materias, estados, scored, {
      k,
      includeOptativas,
      topN: 5,
      maxHorasSugeridas: maxHoras === "" ? undefined : maxHoras,

      termOffer,
      maxSchedulesPerPack: 3,
      onlyWithinWindow: { startMin: hhmmToMin("16:30"), endMin: hhmmToMin("22:30") },
      strictOffer,
    });
  }, [useOffer, materias, estados, scored, k, includeOptativas, maxHoras, termOffer, strictOffer]);

  const packs = useMemo(() => {
    if (useOffer) return [];
    return recommendTopPacks(materias, estados, scored, {
      k,
      includeOptativas,
      maxHorasSugeridas: maxHoras === "" ? undefined : maxHoras,
      topN: 5,
    });
  }, [materias, estados, scored, k, includeOptativas, maxHoras, useOffer]);

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Recomendador</h1>
        <p className="text-sm text-gray-600">
          Lista A: cursables hoy. Lista B: Top 5 combinaciones (K materias). Opcionalmente valida por horarios del term.
        </p>
      </header>

      {/* Controles */}
      <div className="rounded-lg border bg-white p-4 grid grid-cols-1 gap-4 md:grid-cols-4">
        <div>
          <label className="text-sm font-medium">Cantidad (K)</label>
          <select
            className="mt-1 w-full rounded border px-3 py-2"
            value={k}
            onChange={(e) => setK(Number(e.target.value))}
          >
            {Array.from({ length: 5 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} materia{n === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end gap-2">
          <input
            id="opt"
            type="checkbox"
            className="h-4 w-4"
            checked={includeOptativas}
            onChange={(e) => setIncludeOptativas(e.target.checked)}
          />
          <label htmlFor="opt" className="text-sm">
            Incluir optativas
          </label>
        </div>

        <div>
          <label className="text-sm font-medium">Máx horas sugeridas (opcional)</label>
          <input
            type="number"
            className="mt-1 w-full rounded border px-3 py-2"
            placeholder="Ej: 204"
            value={maxHoras}
            onChange={(e) => setMaxHoras(e.target.value === "" ? "" : Number(e.target.value))}
            min={0}
          />
          <p className="mt-1 text-xs text-gray-500">Se usa para penalizar packs pesados.</p>
        </div>

        <div className="rounded border bg-gray-50 p-3 text-sm">
          <div className="text-gray-600">Cursables hoy</div>
          <div className="text-2xl font-semibold">{scored.length}</div>
        </div>

        {/* Oferta + term */}
        <div className="md:col-span-4 rounded border bg-white p-3 space-y-3">
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={useOffer}
                onChange={(e) => setUseOffer(e.target.checked)}
              />
              Usar oferta (horarios)
            </label>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={strictOffer}
                onChange={(e) => setStrictOffer(e.target.checked)}
                disabled={!useOffer}
              />
              Modo estricto (solo packs factibles)
            </label>

            <div className="text-xs text-gray-600">
              Ventana: <span className="font-mono">16:30–22:30</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="text-sm font-medium">Año lectivo</label>
              <input
                type="number"
                className="mt-1 w-full rounded border px-3 py-2"
                value={termYear}
                onChange={(e) => setTermYear(Number(e.target.value))}
                disabled={!useOffer}
              />
            </div>

            <div>
              <label className="text-sm font-medium">Cuatrimestre</label>
              <select
                className="mt-1 w-full rounded border px-3 py-2"
                value={termCuatri}
                onChange={(e) => setTermCuatri(Number(e.target.value) as 1 | 2)}
                disabled={!useOffer}
              >
                <option value={1}>1</option>
                <option value={2}>2</option>
              </select>
            </div>

            <div className="rounded border bg-gray-50 p-3 text-sm">
              <div className="text-gray-600">Term</div>
              <div className="font-mono text-lg">{termId}</div>
              {useOffer && (
                <div className="text-xs text-gray-600 mt-1">
                  Secciones cargadas: <b>{termOfferCount}</b>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Lista B */}
      <div className="rounded-lg border bg-white p-4 space-y-3">
        <h2 className="text-lg font-semibold">Lista B — Top 5 recomendadas</h2>

        {useOffer ? (
          computedScheduledPacks.length === 0 ? (
            <p className="text-sm text-gray-600">
              No hay combinaciones factibles (o falta oferta para este term).
            </p>
          ) : (
            <div className="space-y-3">
              {computedScheduledPacks.map((p, idx) => (
                <div key={idx} className="rounded-lg border p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-medium">
                      #{idx + 1} — {p.codes.join(" · ")}
                    </div>

                    <div className="flex items-center gap-3 text-sm">
                      <span className="text-gray-600">
                        Horas: <b>{p.totalHoras}</b> · Desbloquea: <b>{p.unlockedCount}</b>
                      </span>

                      {p.isFeasible ? (
                        <span className="text-green-700 font-medium">
                          Factible ✅ ({p.schedules.length})
                        </span>
                      ) : (
                        <span className="text-red-700 font-medium">No factible ❌</span>
                      )}
                    </div>
                  </div>

                  {p.unlockedCount > 0 && (
                    <div className="text-sm text-gray-700">
                      <span className="font-medium">Habilita:</span>{" "}
                      <span className="font-mono">{p.unlocked.join(", ")}</span>
                    </div>
                  )}

                  {!p.isFeasible && p.reason && (
                    <div className="text-xs text-gray-600">{p.reason}</div>
                  )}

                  {/* Guardar selección */}
                  {p.isFeasible && p.schedules.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {p.schedules.map((sch, i) => {
                      // armo resumen por materia
                      const rows = sch.assignment.map((a) => {
                        const blocks = sectionBlocksById.get(a.sectionId) ?? [];
                        const times = blocks
                          .slice()
                          .sort((x, y) => (x.day as any).localeCompare(y.day as any) || x.startMin - y.startMin)
                          .map((b) => `${dayShort(String(b.day))} ${minToHhmmLocal(b.startMin)}–${minToHhmmLocal(b.endMin)}`)
                          .join(" · ");

                        return { ...a, times };
                      });

                      return (
                        <div key={i} className="rounded border bg-gray-50 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-sm font-medium">Opción {i + 1}</div>

                            <button
                              className="rounded bg-black px-3 py-2 text-white text-sm"
                              type="button"
                              onClick={async () => {
                                const chosen: Record<string, string> = {};
                                for (const a of sch.assignment) {
                                  chosen[a.materiaCodigo] = a.sectionId;
                                }

                                await saveSelection({
                                  termId,
                                  createdAt: Date.now(),
                                  k,
                                  includeOptativas,
                                  chosen,
                                });

                                alert(`Selección guardada para ${termId} (opción ${i + 1}).`);
                              }}
                            >
                              Elegir opción {i + 1}
                            </button>
                          </div>

                          <div className="mt-2 text-xs text-gray-700 space-y-1">
                            {rows.map((r) => (
                              <div key={r.materiaCodigo} className="flex flex-wrap gap-2">
                                <span className="font-mono">{r.materiaCodigo}</span>
                                <span className="text-gray-600">·</span>
                                <span>{r.label}</span>
                                {r.times ? (
                                  <>
                                    <span className="text-gray-600">·</span>
                                    <span className="font-mono">{r.times}</span>
                                  </>
                                ) : (
                                  <span className="text-gray-500">(sin bloques)</span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : packs.length === 0 ? (
          <p className="text-sm text-gray-600">No hay combinaciones (¿hay materias cursables?).</p>
        ) : (
          <div className="space-y-3">
            {packs.map((p, idx) => (
              <div key={idx} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium">
                    #{idx + 1} — {p.codes.join(" · ")}
                  </div>
                  <div className="text-sm text-gray-600">
                    Horas: <b>{p.totalHoras}</b> · Desbloquea: <b>{p.unlockedCount}</b>
                  </div>
                </div>

                {p.unlockedCount > 0 && (
                  <div className="mt-2 text-sm text-gray-700">
                    <span className="font-medium">Habilita:</span>{" "}
                    <span className="font-mono">{p.unlocked.join(", ")}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lista A */}
      <div className="rounded-lg border bg-white p-4 space-y-3">
        <h2 className="text-lg font-semibold">Lista A — Materias cursables hoy</h2>

        {scored.length === 0 ? (
          <p className="text-sm text-gray-600">No hay materias cursables hoy.</p>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-gray-600">
                <tr className="border-b">
                  <th className="py-2 pr-4">Código</th>
                  <th className="py-2 pr-4">Nombre</th>
                  <th className="py-2 pr-4">Horas</th>
                  <th className="py-2 pr-4">Tipo</th>
                  <th className="py-2 pr-4">Desbloqueo directo</th>
                  <th className="py-2 pr-4">Impacto total</th>
                </tr>
              </thead>
              <tbody>
                {scored.map((s) => (
                  <tr key={s.codigo} className="border-b last:border-b-0">
                    <td className="py-2 pr-4 font-mono">{s.codigo}</td>
                    <td className="py-2 pr-4">{s.nombre}</td>
                    <td className="py-2 pr-4">{s.horas}</td>
                    <td className="py-2 pr-4">{s.tipo}</td>
                    <td className="py-2 pr-4">{s.directUnlock}</td>
                    <td className="py-2 pr-4">{s.totalImpact}</td>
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

function dayShort(d: string) {
  switch (d) {
    case "MON": return "Lun";
    case "TUE": return "Mar";
    case "WED": return "Mié";
    case "THU": return "Jue";
    case "FRI": return "Vie";
    case "SAT": return "Sáb";
    default: return d;
  }
}

function minToHhmmLocal(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}