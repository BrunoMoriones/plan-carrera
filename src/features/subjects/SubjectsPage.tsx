import { useEffect, useMemo, useState } from "react";
import type { Materia } from "../../domain/models/subjects";
import { normalizeCodigo } from "../../domain/models/subjects";
import { listMaterias, upsertMateria, deleteMateria } from "../../db/materiasRepo";
import { validateMateria } from "../../domain/rules/validateMateria";

const emptyForm = (): Materia => {
  const now = Date.now();
  return {
    codigo: "",
    nombre: "",
    anioPlan: 1,
    cuatriPlan: 1,
    horas: 68,
    tipo: "TRONCAL",
    anteriores: [],
    createdAt: now,
    updatedAt: now,
  };
};

export default function SubjectsPage() {
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [form, setForm] = useState<Materia>(() => emptyForm());
  const [anteriorInput, setAnteriorInput] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  const indexCodigos = useMemo(() => new Set(materias.map(m => m.codigo)), [materias]);

  async function refresh() {
    const all = await listMaterias();
    setMaterias(
      all.sort(
        (a, b) =>
          (a.anioPlan - b.anioPlan) ||
          (a.cuatriPlan - b.cuatriPlan) ||
          a.codigo.localeCompare(b.codigo)
      )
    );
  }

  useEffect(() => {
    refresh().catch(console.error);
  }, []);

  function addAnteriorFromInput() {
    const v = normalizeCodigo(anteriorInput);
    if (!v) return;

    setForm(prev => ({
      ...prev,
      anteriores: Array.from(new Set([...prev.anteriores, v])),
    }));
    setAnteriorInput("");
  }

  function removeAnterior(code: string) {
    setForm(prev => ({ ...prev, anteriores: prev.anteriores.filter(x => x !== code) }));
  }

  async function onSave() {
    const now = Date.now();
    const toSave: Materia = {
      ...form,
      codigo: form.codigo.trim(),
      nombre: form.nombre.trim(),
      updatedAt: now,
      createdAt: form.createdAt || now,
    };

    const res = validateMateria(toSave);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }

    setErrors([]);
    await upsertMateria(toSave);
    setForm(emptyForm());
    setAnteriorInput("");
    await refresh();
  }

  async function onDelete(codigo: string) {
    if (!confirm(`¿Borrar materia ${codigo}?`)) return;
    await deleteMateria(codigo);
    await refresh();
  }

  function onEdit(m: Materia) {
    setErrors([]);
    setForm({ ...m });
    setAnteriorInput("");
  }

  const pendientes = useMemo(() => {
    const missing: string[] = [];
    for (const a of form.anteriores) {
      if (!indexCodigos.has(a)) missing.push(a);
    }
    return missing;
  }, [form.anteriores, indexCodigos]);

  return (
    <div className="mx-auto max-w-5xl p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Materias</h1>
        <p className="text-sm text-gray-600">
          Cargá materias y correlativas anteriores (por código).
        </p>
      </header>

      {/* FORM */}
      <div className="rounded-lg border bg-white p-4 space-y-4">
        <h2 className="text-lg font-semibold">Alta / Edición</h2>

        {errors.length > 0 && (
          <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <ul className="list-disc pl-5">
              {errors.map(e => <li key={e}>{e}</li>)}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="text-sm font-medium">Código</label>
            <input
              className="mt-1 w-full rounded border px-3 py-2"
              value={form.codigo}
              onChange={(e) => setForm(prev => ({ ...prev, codigo: e.target.value }))}
              placeholder="3.4.225"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Nombre</label>
            <input
              className="mt-1 w-full rounded border px-3 py-2"
              value={form.nombre}
              onChange={(e) => setForm(prev => ({ ...prev, nombre: e.target.value }))}
              placeholder="Algoritmos y Estructuras de Datos"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Año (plan)</label>
            <input
              type="number"
              className="mt-1 w-full rounded border px-3 py-2"
              value={form.anioPlan}
              onChange={(e) => setForm(prev => ({ ...prev, anioPlan: Number(e.target.value) }))}
              min={1}
            />
          </div>

          <div>
            <label className="text-sm font-medium">Cuatrimestre (plan)</label>
            <select
              className="mt-1 w-full rounded border px-3 py-2"
              value={form.cuatriPlan}
              onChange={(e) => setForm(prev => ({ ...prev, cuatriPlan: Number(e.target.value) as 1 | 2 }))}
            >
              <option value={1}>1</option>
              <option value={2}>2</option>
            </select>
          </div>

          <div>
            <label className="text-sm font-medium">Horas</label>
            <input
              type="number"
              className="mt-1 w-full rounded border px-3 py-2"
              value={form.horas}
              onChange={(e) => setForm(prev => ({ ...prev, horas: Number(e.target.value) }))}
              min={0}
            />
            <p className="mt-1 text-xs text-gray-500">Ej: 0, 68, 108, 118, 168</p>
          </div>

          <div>
            <label className="text-sm font-medium">Tipo</label>
            <select
              className="mt-1 w-full rounded border px-3 py-2"
              value={form.tipo}
              onChange={(e) => setForm(prev => ({ ...prev, tipo: e.target.value as Materia["tipo"] }))}
            >
              <option value="TRONCAL">Troncal</option>
              <option value="OPTATIVA">Optativa</option>
            </select>
          </div>
        </div>

        {/* Correlativas */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Correlativas anteriores (códigos)</label>

          <div className="flex gap-2">
            <input
              className="w-full rounded border px-3 py-2"
              value={anteriorInput}
              onChange={(e) => setAnteriorInput(e.target.value)}
              placeholder="Ej: 2.1.110"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addAnteriorFromInput();
                }
              }}
            />
            <button
              className="rounded bg-black px-4 py-2 text-white"
              onClick={addAnteriorFromInput}
              type="button"
            >
              Agregar
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {form.anteriores.map((a) => (
              <span
                key={a}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${
                  indexCodigos.has(a) ? "bg-gray-50" : "bg-yellow-50 border-yellow-200"
                }`}
                title={indexCodigos.has(a) ? "OK" : "Materia no cargada aún"}
              >
                {a}
                <button
                  className="text-gray-600 hover:text-black"
                  onClick={() => removeAnterior(a)}
                  type="button"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>

          {pendientes.length > 0 && (
            <p className="text-sm text-yellow-800">
              Warning: hay {pendientes.length} correlativa(s) que todavía no están cargadas:{" "}
              <span className="font-medium">{pendientes.join(", ")}</span>
            </p>
          )}
        </div>

        <div className="flex gap-2">
          <button className="rounded bg-blue-600 px-4 py-2 text-white" onClick={onSave} type="button">
            Guardar
          </button>

          <button
            className="rounded border px-4 py-2"
            onClick={() => { setForm(emptyForm()); setErrors([]); setAnteriorInput(""); }}
            type="button"
          >
            Limpiar
          </button>
        </div>
      </div>

      {/* LISTADO */}
      <div className="rounded-lg border bg-white p-4 space-y-3">
        <h2 className="text-lg font-semibold">Listado</h2>

        {materias.length === 0 ? (
          <p className="text-sm text-gray-600">Todavía no hay materias cargadas.</p>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-gray-600">
                <tr className="border-b">
                  <th className="py-2 pr-4">Código</th>
                  <th className="py-2 pr-4">Nombre</th>
                  <th className="py-2 pr-4">Plan</th>
                  <th className="py-2 pr-4">Horas</th>
                  <th className="py-2 pr-4">Tipo</th>
                  <th className="py-2 pr-4">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {materias.map((m) => (
                  <tr key={m.codigo} className="border-b last:border-b-0">
                    <td className="py-2 pr-4 font-mono">{m.codigo}</td>
                    <td className="py-2 pr-4">{m.nombre}</td>
                    <td className="py-2 pr-4">{m.anioPlan}° / C{m.cuatriPlan}</td>
                    <td className="py-2 pr-4">{m.horas}</td>
                    <td className="py-2 pr-4">{m.tipo}</td>
                    <td className="py-2 pr-4">
                      <div className="flex gap-2">
                        <button className="rounded border px-3 py-1" onClick={() => onEdit(m)} type="button">
                          Editar
                        </button>
                        <button
                          className="rounded border border-red-200 px-3 py-1 text-red-700"
                          onClick={() => onDelete(m.codigo)}
                          type="button"
                        >
                          Borrar
                        </button>
                      </div>
                    </td>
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