import type { TermOfferSection } from "./scheduler";
import { listSections, listBlocksBySection } from "../../db/ofertaRepo";
import type { Section } from "../../db/appDb";

export async function loadTermOffer(termId: string): Promise<TermOfferSection[]> {
  const secs: Section[] = await listSections(termId);
  const out: TermOfferSection[] = [];

  for (const s of secs) {
    const blocks = await listBlocksBySection(s.id);
    out.push({
      id: s.id,
      materiaCodigo: s.materiaCodigo,
      label: s.label,
      blocks: blocks.map(b => ({ day: b.day, startMin: b.startMin, endMin: b.endMin })),
    });
  }

  return out;
}