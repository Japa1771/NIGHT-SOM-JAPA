import { eq, and, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { users, clients } from "./schema";

let _db: any = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      const queryClient = postgres(process.env.DATABASE_URL);
      _db = drizzle(queryClient);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: any): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(users).values(user).onConflictDoUpdate({ target: users.openId, set: user });
}

export async function getClientsByUserId(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(clients).where(and(eq(clients.userId, userId), isNull(clients.deletedAt)));
}

export async function getClientById(id: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(clients).where(and(eq(clients.id, id), eq(clients.userId, userId), isNull(clients.deletedAt))).limit(1);
  return result[0];
}

export async function createClient(client: any) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return await db.insert(clients).values(client);
}

export async function updateClient(id: number, userId: number, data: any) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return await db.update(clients).set(data).where(and(eq(clients.id, id), eq(clients.userId, userId)));
}

export async function deleteClient(id: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  return await db.update(clients).set({ deletedAt: new Date() }).where(and(eq(clients.id, id), eq(clients.userId, userId)));
}

export async function getClientByCPF(cpf: string, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(clients).where(and(eq(clients.cpf, cpf), eq(clients.userId, userId), isNull(clients.deletedAt))).limit(1);
  return result[0];
}
