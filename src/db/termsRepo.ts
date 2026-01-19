import { db, type Term } from "./appDb";

export function makeTermId(year: number, cuatri: 1 | 2): string {
  return `${year}-${cuatri}`;
}

export async function upsertTerm(year: number, cuatri: 1 | 2): Promise<Term> {
  const id = makeTermId(year, cuatri);
  const now = Date.now();

  const existing = await db.terms.get(id);
  const term: Term = existing ?? { id, year, cuatri, createdAt: now, updatedAt: now };

  term.updatedAt = now;
  await db.terms.put(term);
  return term;
}

export async function getTerm(id: string): Promise<Term | undefined> {
  return db.terms.get(id);
}

export async function listTerms(): Promise<Term[]> {
  const all = await db.terms.toArray();
  return all.sort((a, b) => (b.year - a.year) || (b.cuatri - a.cuatri));
}