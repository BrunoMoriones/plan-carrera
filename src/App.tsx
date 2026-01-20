import { useState } from "react";
import SubjectsPage from "./features/subjects/SubjectsPage";
import GridPage from "./features/grid/GridPage";
import HealthPage from "./features/health/HealthPage";
import RecommendPage from "./features/recommend/RecommendPage";
import OfertaPage from "./features/oferta/OfertaPage";
import CalendarPage from "./features/calendar/CalendarPage";
import SimulatePage from "./features/simulate/SimulatePage";
import PlanLoaderPage from "./features/plan/PlanLoaderPage";

type Tab =
  | "planes"
  | "materias"
  | "malla"
  | "validaciones"
  | "recomendador"
  | "oferta"
  | "calendario"
  | "simulacion";

export default function App() {
  const [tab, setTab] = useState<Tab>("materias");

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-6xl p-6">
        <div className="mb-4 flex flex-wrap gap-2">
          <TabButton active={tab === "planes"} onClick={() => setTab("planes")}>
            Planes
          </TabButton>
          <TabButton active={tab === "materias"} onClick={() => setTab("materias")}>
            Materias
          </TabButton>
          <TabButton active={tab === "malla"} onClick={() => setTab("malla")}>
            Malla
          </TabButton>
          <TabButton active={tab === "validaciones"} onClick={() => setTab("validaciones")}>
            Validaciones
          </TabButton>
          <TabButton active={tab === "recomendador"} onClick={() => setTab("recomendador")}>
            Recomendador
          </TabButton>
          <TabButton active={tab === "oferta"} onClick={() => setTab("oferta")}>
            Oferta
          </TabButton>
          <TabButton active={tab === "calendario"} onClick={() => setTab("calendario")}>
            Calendario
          </TabButton>
          <TabButton active={tab === "simulacion"} onClick={() => setTab("simulacion")}>
            Simulación
          </TabButton>
        </div>

        {tab === "planes" && <PlanLoaderPage />}
        {tab === "materias" && <SubjectsPage />}
        {tab === "malla" && <GridPage />}
        {tab === "validaciones" && <HealthPage />}
        {tab === "recomendador" && <RecommendPage />}
        {tab === "oferta" && <OfertaPage />}
        {tab === "calendario" && <CalendarPage />}
        {tab === "simulacion" && <SimulatePage />}
      </div>
    </div>
  );
}

function TabButton(props: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      className={`rounded px-4 py-2 text-sm ${
        props.active ? "bg-black text-white" : "border bg-white"
      }`}
      onClick={props.onClick}
      type="button"
    >
      {props.children}
    </button>
  );
}