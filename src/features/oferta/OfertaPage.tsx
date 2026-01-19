import { useEffect, useMemo, useState } from "react";
import type { Materia } from "../../domain/models/subjects";
import type { Section, TimeBlock, Weekday } from "../../db/appDb";
import { listMaterias } from "../../db/materiasRepo";
import {
  listSections,
  listBlocksBySection,
  createSection,
  deleteSection,
  addBlock,
  deleteBlock,
} from "../../db/ofertaRepo";
import { upsertTerm, makeTermId } from "../../db/termsRepo";
import { hhmmToMin, minToHhmm } from "../../domain/time/timeUtils";

const DAYS: Weekday[] = ["LUN", "MAR", "MIE", "JUE", "VIE", "SAB"];

type BlockDraft = { day: Weekday; start: string; end: string };

export default function OfertaPage() {
  const [year, setYear] = useState<number>(2026);
  const [cuatri, setCuatri] = useState<1 | 2>(1);

  const termId = useMemo(() => makeTermId(year, cuatri), [year, cuatri]);

  const [materias, setMaterias] = useState<Materia[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [blocksBySection, setBlocksBySection] = useState<Map<string, TimeBlock[]>>(new Map());

  const [selectedMateria, setSelectedMateria] = useState<string>("");
  const [newLabel, setNewLabel] = useState<string>("N1");

  // Draft por sección (para que cada comisión tenga sus propios inputs)
  const [draftBySection, setDraftBySection] = useState<Map<string, BlockDraft>>(new Map());

  function getDraft(sectionId: string): BlockDraft {
    return draftBySection.get(sectionId) ?? { day: "LUN", start: "18:30", end: "22:30" };
  }

  function setDraft(sectionId: string, patch: Partial<BlockDraft>) {
    setDraftBySection((prev) => {
      const next = new Map(prev);
      const current = next.get(sectionId) ?? { day: "LUN", start: "18:30", end: "22:30" };
      next.set(sectionId, { ...current, ...patch });
      return next;
    });
  }

  async function refresh() {
    await upsertTerm(year, cuatri);

    const [mats, secs] = await Promise.all([listMaterias(), listSections(termId)]);

    setMaterias(mats.sort((a, b) => a.codigo.localeCompare(b.codigo)));
    setSections(secs.sort((a, b) => a.materiaCodigo.localeCompare(b.materiaCodigo) || a.label.localeCompare(b.label)));

    const map = new Map<string, TimeBlock[]>();
    for (const s of secs) {
      map.set(s.id, await listBlocksBySection(s.id));
    }
    setBlocksBySection(map);

    // Opcional: inicializar drafts para secciones nuevas si no existen
    setDraftBySection((prev) => {
      const next = new Map(prev);
      for (const s of secs) {
        if (!next.has(s.id)) next.set(s.id, { day: "LUN", start: "18:30", end: "22:30" });
      }
      return next;
    });
  }

  useEffect(() => {
    refresh().catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termId]);

  async function onCreateSection() {
    if (!selectedMateria.trim()) return alert("Elegí una materia.");
    if (!newLabel.trim()) return alert("Ingresá label de comisión (ej N1).");

    await createSection(termId, selectedMateria.trim(), newLabel.trim());
    setNewLabel("N1");
    await refresh();
  }

  async function onDeleteSection(sectionId: string) {
    if (!confirm("¿Borrar comisión y sus horarios?")) return;
    await deleteSection(sectionId);
    // también limpiamos draft
    setDraftBySection((prev) => {
      const next = new Map(prev);
      next.delete(sectionId);
      return next;
    });
    await refresh();
  }

  async function onAddBlock(sectionId: string) {
    const d = getDraft(sectionId);
    const s = hhmmToMin(d.start);
    const e = hhmmToMin(d.end);
    if (!(e > s)) return alert("El horario fin debe ser mayor al inicio.");

    await addBlock(sectionId, d.day, s, e);
    await refresh();
  }

  async function onDeleteBlock(blockId: string) {
    await deleteBlock(blockId);
    await refresh();
  }

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Oferta del cuatrimestre</h1>
        <p className="text-sm text-gray-600">
          Cargá comisiones (una materia puede tener 1..N bloques). Días: Lun–Sáb.
        </p>
      </header>

      {/* Term selector */}
      <div className="rounded-lg border bg-white p-4 grid grid-cols-1 gap-4 md:grid-cols-3">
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

        <div className="rounded border bg-gray-50 p-3 text-sm">
          <div className="text-gray-600">Term ID</div>
          <div className="font-mono text-lg">{termId}</div>
        </div>
      </div>

      {/* Create section */}
      <div className="rounded-lg border bg-white p-4 space-y-3">
        <h2 className="text-lg font-semibold">Agregar comisión</h2>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="text-sm font-medium">Materia</label>
            <select
              className="mt-1 w-full rounded border px-3 py-2"
              value={selectedMateria}
              onChange={(e) => setSelectedMateria(e.target.value)}
            >
              <option value="">— Elegir —</option>
              {materias.map((m) => (
                <option key={m.codigo} value={m.codigo}>
                  {m.codigo} — {m.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm font-medium">Label comisión</label>
            <input
              className="mt-1 w-full rounded border px-3 py-2"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="N1"
            />
          </div>

          <div className="flex items-end">
            <button
              className="rounded bg-black px-4 py-2 text-white"
              onClick={onCreateSection}
              type="button"
            >
              Crear comisión
            </button>
          </div>
        </div>
      </div>

      {/* List sections */}
      <div className="rounded-lg border bg-white p-4 space-y-3">
        <h2 className="text-lg font-semibold">Comisiones cargadas</h2>

        {sections.length === 0 ? (
          <p className="text-sm text-gray-600">No hay comisiones cargadas para {termId}.</p>
        ) : (
          <div className="space-y-3">
            {sections.map((s) => {
              const blocks = blocksBySection.get(s.id) ?? [];
              const d = getDraft(s.id);

              return (
                <div key={s.id} className="rounded-lg border p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-medium">
                      {s.materiaCodigo} · Comisión {s.label}
                      <span className="ml-2 text-xs text-gray-500 font-mono">{s.id}</span>
                    </div>
                    <button
                      className="rounded border border-red-200 px-3 py-1 text-red-700"
                      onClick={() => onDeleteSection(s.id)}
                      type="button"
                    >
                      Borrar
                    </button>
                  </div>

                  {/* Add block (draft por sección) */}
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
                    <select
                      className="rounded border px-2 py-2"
                      value={d.day}
                      onChange={(e) => setDraft(s.id, { day: e.target.value as Weekday })}
                    >
                      {DAYS.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </select>

                    <input
                      className="rounded border px-2 py-2"
                      value={d.start}
                      onChange={(e) => setDraft(s.id, { start: e.target.value })}
                      placeholder="18:30"
                    />

                    <input
                      className="rounded border px-2 py-2"
                      value={d.end}
                      onChange={(e) => setDraft(s.id, { end: e.target.value })}
                      placeholder="22:30"
                    />

                    <button
                      className="rounded bg-blue-600 px-3 py-2 text-white"
                      onClick={() => onAddBlock(s.id)}
                      type="button"
                    >
                      Agregar bloque
                    </button>

                    <div className="text-xs text-gray-500 flex items-center">
                      Tip: soporta 1..N bloques (incluye sábado).
                    </div>
                  </div>

                  {/* Blocks list */}
                  {blocks.length === 0 ? (
                    <p className="text-sm text-gray-600">Sin horarios cargados.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {blocks.map((b) => (
                        <span
                          key={b.id}
                          className="inline-flex items-center gap-2 rounded-full border bg-gray-50 px-3 py-1 text-sm"
                        >
                          {b.day} {minToHhmm(b.startMin)}–{minToHhmm(b.endMin)}
                          <button
                            className="text-gray-600 hover:text-black"
                            onClick={() => onDeleteBlock(b.id)}
                            type="button"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}