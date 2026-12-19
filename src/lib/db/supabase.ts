/**
 * Spear DZ — Native Supabase Database Client
 *
 * SECURITY INVARIANTS:
 * 1. Connects via environment variables only (SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY).
 * 2. Zero hardcoded credentials, URLs, or fallback secrets.
 * 3. Fails closed when Supabase configuration is missing.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type DbClient = SupabaseClient<any>;

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

export interface DbError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
}

export interface DbResponse<T = any> {
  data: T | null;
  error: DbError | null;
  count?: number | null;
}

const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

let clientInstance: DbClient | null = null;
let usingMockClient = false;

export function resolveSupabaseConfig(): SupabaseConfig | null {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "").trim();

  if (!url || !serviceRoleKey) {
    return null;
  }

  return { url, serviceRoleKey };
}

export function isDatabaseConfigured(): boolean {
  return usingMockClient || resolveSupabaseConfig() !== null;
}

export function isUsingMockDatabaseClient(): boolean {
  return usingMockClient;
}

export function getDatabaseClient(): DbClient {
  if (clientInstance) return clientInstance;

  const cfg = resolveSupabaseConfig();
  if (!cfg) {
    throw new Error(
      "[Supabase Database Error]: Database connection is not configured. Set SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY).",
    );
  }

  clientInstance = createClient<any>(cfg.url, cfg.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return clientInstance;
}

export const dbServer = new Proxy({} as DbClient, {
  get(_target, prop) {
    const client = getDatabaseClient();
    const val = (client as any)[prop];
    return typeof val === "function" ? val.bind(client) : val;
  },
});

export function normalizeDbError(err: unknown): DbError {
  const anyErr = err as { code?: string; message?: string; details?: string; hint?: string } | null;
  const rawMessage = String(anyErr?.message ?? (err || "Unknown database error"));
  return {
    message: rawMessage,
    ...(anyErr?.code ? { code: String(anyErr.code) } : {}),
    ...(anyErr?.details ? { details: String(anyErr.details) } : {}),
    ...(anyErr?.hint ? { hint: String(anyErr.hint) } : {}),
  };
}

export const normalizeMysqlError = normalizeDbError;

export async function pingDatabase(): Promise<{ ok: boolean; version?: string; latencyMs: number; error?: string }> {
  const started = Date.now();
  try {
    const client = getDatabaseClient();
    const { error } = await client.from("site_settings").select("id", { count: "exact", head: true });
    if (error) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        error: normalizeDbError(error).message,
      };
    }
    return {
      ok: true,
      version: "supabase-postgres",
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: normalizeDbError(err).message,
    };
  }
}

function assertIdent(col: string): string {
  const clean = col.trim();
  if (!IDENT_RE.test(clean)) {
    throw new Error(`[Supabase Query Error]: Invalid column identifier "${col}".`);
  }
  return clean;
}

export function sanitizeOrIdentifier(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 128) return null;
  if (/[,()'"\s;]/.test(trimmed)) return null;
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return null;
  }
  return trimmed;
}

export function applyOrEquals<
  T extends {
    orEquals?: (pairs: Array<[string, string | number | null | undefined]>) => T;
    or?: (expr: string) => T;
  },
>(builder: T, pairs: Array<[string, string | number | null | undefined]>): T {
  if (typeof builder.orEquals === "function") {
    return builder.orEquals(pairs);
  }
  if (typeof builder.or === "function") {
    const clauses: string[] = [];
    for (const [col, val] of pairs) {
      const cleanCol = assertIdent(col);
      if (val === null || val === undefined) continue;
      if (typeof val === "string" && val.trim() === "") continue;
      const cleanVal = sanitizeOrIdentifier(String(val));
      if (!cleanVal) {
        throw new Error(`[Supabase Query Error]: Unsafe .or() fallback value for column "${cleanCol}"`);
      }
      clauses.push(`${cleanCol}.eq.${cleanVal}`);
    }
    if (clauses.length === 0) {
      throw new Error("[Supabase Query Error]: Empty .orEquals() predicate is forbidden");
    }
    return builder.or(clauses.join(","));
  }
  throw new Error("[Supabase Query Error]: Query builder does not support .orEquals() or .or()");
}

export function __testResetDatabaseInstance(): void {
  clientInstance = null;
  usingMockClient = false;
}

export function __testSetDatabaseClient(customClient: any): void {
  clientInstance = customClient;
  usingMockClient = Boolean(customClient);
}
