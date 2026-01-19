import { useEffect, useMemo, useState } from "react";
import type { Materia } from "../../domain/models/subjects";
import { listMaterias } from "../../db/materiasRepo";
import { getAllEstados } from "../../db/estadosRepo";
import { detectCycles } from "../../domain/rules/cycles";
import { findMissingRefs, findWeirdLoad } from "../../domain/rules/warnings";
import { computeCursables } from "../../domain/rules/cursables";

export default function HealthPage() {
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [estados, setEstados] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([listMaterias(), getAllEstados()])
      .then(([m, e]) => {
        setMaterias(m);
        setEstados(e);
      })
      .catch(console.error);
  }, []);

  const cycles = useMemo(() => detectCycles(materias), [materias]);
  const missing = useMemo(() => findMissingRefs(materias), [materias]);
  const weird = useMemo(() => findWeirdLoad(materias), [materias]);
  const cursables = useMemo(() => computeCursables(materias, estados), [materias, estados]);

  const cursablesCount = cursables.filter(c => c.isCursable).length;

  return (
    <div className="mx-auto max-w-5xl p-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Validaciones / Salud del plan</h1>
        <p className="text-sm text-gray-600">
          Resumen de consistencia y disponibilidad de cursada.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card title="Materias cargadas" value={materias.length} />
        <Card title="Materias cursables hoy" value={cursablesCount} />
        <Card title="Refs pendientes" value={missing.length} />
      </div>

      {/* Ciclos */}
      <Section title="Ciclos (ERROR)">
        {cycles.hasCycle ? (
          <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800 space-y-2">
            <p>Se detectaron ciclos de correlativas. Esto invalida el grafo:</p>
            <ul className="list-disc pl-5">
              {cycles.cycles.map((c, i) => (
                <li key={i}>
                  {c.join(" -> ")} {"->"} {c[0]}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-green-700">OK: no se detectaron ciclos.</p>
        )}
      </Section>

      {/* Missing refs */}
      <Section title="Correlativas anteriores no cargadas (Warning)">
        {missing.length === 0 ? (
          <p className="text-sm text-green-700">OK: no hay referencias pendientes.</p>
        ) : (
          <div className="rounded border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-900">
            <ul className="list-disc pl-5">
              {missing.slice(0, 100).map((x, i) => (
                <li key={i}>
                  {x.materia} requiere {x.missing} (no cargada)
                </li>
              ))}
            </ul>
            {missing.length > 100 && (
              <p className="mt-2 text-xs text-yellow-800">Mostrando 100 de {missing.length}…</p>
            )}
          </div>
        )}
      </Section>

      {/* Weird load */}
      <Section title="Carga rara (Warning)">
        {weird.length === 0 ? (
          <p className="text-sm text-green-700">OK: no hay dependencias con año mayor.</p>
        ) : (
          <div className="rounded border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-900">
            <ul className="list-disc pl-5">
              {weird.slice(0, 100).map((w, i) => (
                <li key={i}>
                  {w.materia} (año {w.materiaAnio}) depende de {w.anterior} (año {w.anteriorAnio})
                </li>
              ))}
            </ul>
            {weird.length > 100 && (
              <p className="mt-2 text-xs text-yellow-800">Mostrando 100 de {weird.length}…</p>
            )}
          </div>
        )}
      </Section>

      {/* Cursables */}
      <Section title="Cursables hoy (detalle)">
        <div className="rounded border bg-white p-3 text-sm">
          <ul className="list-disc pl-5">
            {cursables
              .filter(c => c.isCursable)
              .slice(0, 200)
              .map(c => (
                <li key={c.codigo}>{c.codigo}</li>
              ))}
          </ul>
          {cursables.filter(c => c.isCursable).length > 200 && (
            <p className="mt-2 text-xs text-gray-500">Mostrando 200…</p>
          )}
        </div>
      </Section>
    </div>
  );
}

function Card(props: { title: string; value: number }) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="text-sm text-gray-600">{props.title}</div>
      <div className="text-2xl font-semibold">{props.value}</div>
    </div>
  );
}

function Section(props: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-white p-4 space-y-2">
      <h2 className="text-lg font-semibold">{props.title}</h2>
      {props.children}
    </div>
  );
}