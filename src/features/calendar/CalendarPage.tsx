import { useEffect, useMemo, useState } from "react";
import type { Section, Weekday } from "../../db/appDb";
import { listMaterias } from "../../db/materiasRepo";
import { listSections, listBlocksBySection } from "../../db/ofertaRepo";
import { makeTermId, upsertTerm } from "../../db/termsRepo";
import { minToHhmm } from "../../domain/time/timeUtils";
import { stackDay } from "../../domain/time/stackOverlaps";
import {
  DAYS,
  DEFAULT_END_MIN,
  DEFAULT_START_MIN,
  PIXELS_PER_MIN,
  clamp,
  dayLabel,
  heightPx,
  topPx,
} from "../../domain/time/calendarLayout";
import { loadSelection, clearSelection } from "../../db/selectionRepo";

type BlockView = {
  id: string;
  day: Weekday;
  startMin: number;
  endMin: number;
  sectionId: string;
  materiaCodigo: string;
  materiaNombre: string;
  label: string;
};

export default function CalendarPage() {
  const [year, setYear] = useState<number>(2026);
  const [cuatri, setCuatri] = useState<1 | 2>(1);
  const termId = useMemo(() => makeTermId(year, cuatri), [year, cuatri]);

  const [sections, setSections] = useState<Section[]>([]);
  const [blocks, setBlocks] = useState<BlockView[]>([]);

  const [startMin, setStartMin] = useState<number>(DEFAULT_START_MIN);
  const [endMin, setEndMin] = useState<number>(DEFAULT_END_MIN);
  const [startDraft, setStartDraft] = useState<string>(minToHhmm(DEFAULT_START_MIN));
  const [endDraft, setEndDraft] = useState<string>(minToHhmm(DEFAULT_END_MIN));

  useEffect(() => setStartDraft(minToHhmm(startMin)), [startMin]);
  useEffect(() => setEndDraft(minToHhmm(endMin)), [endMin]);

  const [mode, setMode] = useState<"OFERTA" | "SELECCION">("OFERTA");
  const [selection, setSelection] = useState<any | null>(null);

  useEffect(() => {
    loadSelection(termId).then((s) => setSelection(s ?? null)).catch(console.error);
  }, [termId]);

  function isValidHhmm(v: string): boolean {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  }

  function hhmmToMinutesSafe(v: string): number | null {
    if (!isValidHhmm(v)) return null;
    const [h, m] = v.split(":").map(Number);
    return h * 60 + m;
  }

  async function refresh() {
    await upsertTerm(year, cuatri);

    const [mats, secs] = await Promise.all([listMaterias(), listSections(termId)]);
    const indexMat = new Map(mats.map((m) => [m.codigo, m.nombre]));

    const allBlocks: BlockView[] = [];

    for (const s of secs) {
      const bs = await listBlocksBySection(s.id);
      for (const b of bs) {
        allBlocks.push({
          id: b.id,
          day: b.day,
          startMin: b.startMin,
          endMin: b.endMin,
          sectionId: s.id,
          materiaCodigo: s.materiaCodigo,
          materiaNombre: indexMat.get(s.materiaCodigo) ?? "(materia no encontrada)",
          label: s.label,
        });
      }
    }

    const blocksToShow =
      mode === "SELECCION" && selection
        ? allBlocks.filter((b) => selection.chosen?.[b.materiaCodigo] === b.sectionId)
        : allBlocks;

    setSections(secs);
    setBlocks(blocksToShow);
  }

  useEffect(() => {
    refresh().catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termId, mode, selection]);

  const byDay = useMemo(() => {
    const map = new Map<string, BlockView[]>();
    for (const d of DAYS) map.set(d, []);
    for (const b of blocks) {
      if (!map.has(b.day)) map.set(b.day, []);
      map.get(b.day)!.push(b);
    }
    for (const [d, arr] of map.entries()) {
      arr.sort((a, b) => a.startMin - b.startMin || a.materiaCodigo.localeCompare(b.materiaCodigo));
      map.set(d, arr);
    }
    return map;
  }, [blocks]);

  const totalHeight = (endMin - startMin) * PIXELS_PER_MIN;

  const hourTicks = useMemo(() => {
    const ticks: number[] = [];
    const step = 30;
    const start = Math.ceil(startMin / step) * step;
    for (let t = start; t <= endMin; t += step) ticks.push(t);
    return ticks;
  }, [startMin, endMin]);

  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Calendario semanal</h1>
        <p className="text-sm text-gray-600">
          Muestra la oferta cargada para el cuatrimestre seleccionado (Lun–Sáb).
        </p>
      </header>

      {/* Controls */}
      <div className="rounded-lg border bg-white p-4 grid grid-cols-1 gap-4 md:grid-cols-4">
        <div>
          <label className="text-sm font-medium">Año lectivo</label>
          <input
            type="number"
            className="mt-1 w-full rounded border px-3 py-2"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />
        </div>

        <div>
          <label className="text-sm font-medium">Cuatrimestre</label>
          <select
            className="mt-1 w-full rounded border px-3 py-2"
            value={cuatri}
            onChange={(e) => setCuatri(Number(e.target.value) as 1 | 2)}
          >
            <option value={1}>1</option>
            <option value={2}>2</option>
          </select>
        </div>

        <div>
          <label className="text-sm font-medium">Inicio visible</label>
          <input
            type="text"
            className="mt-1 w-full rounded border px-3 py-2"
            value={startDraft}
            onChange={(e) => setStartDraft(e.target.value)}
            onBlur={() => {
              const v = hhmmToMinutesSafe(startDraft);
              if (v == null) {
                setStartDraft(minToHhmm(startMin));
                return;
              }
              setStartMin(clamp(v, 0, endMin - 30));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const v = hhmmToMinutesSafe(startDraft);
                if (v == null) {
                  setStartDraft(minToHhmm(startMin));
                  return;
                }
                setStartMin(clamp(v, 0, endMin - 30));
                e.currentTarget.blur();
              }
            }}
            placeholder="16:30"
          />
        </div>

        <div>
          <label className="text-sm font-medium">Fin visible</label>
          <input
            type="text"
            className="mt-1 w-full rounded border px-3 py-2"
            value={endDraft}
            onChange={(e) => setEndDraft(e.target.value)}
            onBlur={() => {
              const v = hhmmToMinutesSafe(endDraft);
              if (v == null) {
                setEndDraft(minToHhmm(endMin));
                return;
              }
              setEndMin(clamp(v, startMin + 30, 24 * 60));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const v = hhmmToMinutesSafe(endDraft);
                if (v == null) {
                  setEndDraft(minToHhmm(endMin));
                  return;
                }
                setEndMin(clamp(v, startMin + 30, 24 * 60));
                e.currentTarget.blur();
              }
            }}
            placeholder="22:30"
          />
        </div>

        {/* Modo + selección */}
        <div className="md:col-span-4 rounded border bg-gray-50 p-3 text-sm flex flex-wrap items-center gap-4">
          <span>
            Term: <span className="font-mono">{termId}</span>
          </span>

          <label className="flex items-center gap-2">
            <span className="text-gray-600">Modo:</span>
            <select
              className="rounded border px-3 py-2 text-sm bg-white"
              value={mode}
              onChange={(e) => setMode(e.target.value as "OFERTA" | "SELECCION")}
            >
              <option value="OFERTA">Oferta</option>
              <option value="SELECCION">Selección</option>
            </select>
          </label>

          {mode === "SELECCION" && (
            <>
              {selection ? (
                <span className="text-gray-700">
                  Selección guardada ✅ ({Object.keys(selection.chosen ?? {}).length} materias)
                </span>
              ) : (
                <span className="text-gray-700">No hay selección guardada.</span>
              )}

              <button
                className="rounded border bg-white px-3 py-2 text-sm"
                type="button"
                onClick={async () => {
                  await clearSelection(termId);
                  setSelection(null);
                }}
              >
                Borrar selección
              </button>
            </>
          )}

          <span>
            Comisiones: <b>{sections.length}</b>
          </span>
          <span>
            Bloques: <b>{blocks.length}</b>
          </span>
        </div>
      </div>

      {/* Calendar */}
      <div className="rounded-lg border bg-white p-4 overflow-auto">
        <div className="min-w-[1100px]">
          <div className="grid grid-cols-[90px_repeat(6,1fr)] gap-2">
            {/* header row */}
            <div />
            {DAYS.map((d) => (
              <div key={d} className="text-sm font-semibold text-gray-700">
                {dayLabel(d)}
              </div>
            ))}

            {/* body */}
            <div className="relative">
              <div style={{ height: totalHeight }} />
              {hourTicks.map((t) => (
                <div
                  key={t}
                  className="absolute left-0 text-xs text-gray-500"
                  style={{ top: topPx(t, startMin) - 7 }}
                >
                  {minToHhmm(t)}
                </div>
              ))}
            </div>

            {DAYS.map((d) => (
              <div key={d} className="relative border rounded" style={{ height: totalHeight }}>
                {/* grid lines */}
                {hourTicks.map((t) => (
                  <div
                    key={t}
                    className="absolute left-0 right-0 border-t border-gray-100"
                    style={{ top: topPx(t, startMin) }}
                  />
                ))}

                {/* events (apilados si se solapan) */}
                {(() => {
                  const items = byDay.get(d) ?? [];
                  const positioned = stackDay(items);

                  return positioned.map((b) => {
                    const s = clamp(b.startMin, startMin, endMin);
                    const e = clamp(b.endMin, startMin, endMin);
                    if (e <= startMin || s >= endMin) return null;

                    const colCount = b.colCount || 1;
                    const gap = 6;
                    const widthPct = 100 / colCount;

                    return (
                      <div
                        key={b.id}
                        className="absolute rounded border border-blue-300 bg-blue-100 p-2 text-xs shadow-sm"
                        style={{
                          top: topPx(s, startMin),
                          height: heightPx(s, e),
                          left: `calc(${b.col * widthPct}% + ${gap / 2}px)`,
                          width: `calc(${widthPct}% - ${gap}px)`,
                        }}
                        title={`${b.materiaCodigo} ${b.label} ${minToHhmm(b.startMin)}-${minToHhmm(b.endMin)}`}
                      >
                        <div className="h-1 w-10 rounded bg-blue-500 mb-1" />
                        <div className="font-mono opacity-80">
                          {b.materiaCodigo} · {b.label}
                        </div>
                        <div className="font-medium leading-4">{b.materiaNombre}</div>
                        <div className="opacity-80">
                          {minToHhmm(b.startMin)}–{minToHhmm(b.endMin)}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            ))}
          </div>
        </div>

        {blocks.length === 0 && (
          <p className="mt-4 text-sm text-gray-600">
            No hay bloques para este modo/term. Si estás en <b>Selección</b>, guardá una opción desde <b>Recomendador</b>.
          </p>
        )}
      </div>
    </div>
  );
}