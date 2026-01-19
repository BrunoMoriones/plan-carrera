import { db } from "./appDb";

export async function initDb() {
  const existing = await db.settings.get("app");
  if (!existing) {
    await db.settings.put({
      id: "app",
      cantidadAnios: 4,
      updatedAt: Date.now(),
    });
  }
}