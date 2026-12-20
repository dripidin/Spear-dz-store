import type { NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE_NAME, verifyCsrfOrigin } from "@/lib/auth/admin-auth";
import { getDatabaseClient, isDatabaseConfigured, isUsingMockDatabaseClient } from "@/lib/db";

import crypto from "node:crypto";

export const STAFF_COOKIE = "spear_staff_session";
export const STAFF_SESSION_TTL_SECONDS = 12 * 60 * 60;
export const STAFF_REVOCATION_TABLE = "confirmation_session_revocations";

const LOGIN_MAX_FAILURES = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_BUCKETS = 2000;
const MAX_REVOKED_SIDS = 5000;

export interface StaffPayload {
  sub: string;
  role: "confirmer";
  sid: string;
  iat: number;
  exp: number;
}

interface SecurityMemory {
  revokedSids: Map<string, number>;
  revokedMembersBefore: Map<string, number>;
  loginAttempts: Map<string, { count: number; resetAt: number }>;
}

function getOrCreateSecMem(): SecurityMemory {
  const g = globalThis as { __orvaStaffSecMem?: SecurityMemory };
  const existing = g.__orvaStaffSecMem;
  if (existing !== undefined) return existing;
  const fresh: SecurityMemory = {
    revokedSids: new Map(),
    revokedMembersBefore: new Map(),
    loginAttempts: new Map(),
  };
  g.__orvaStaffSecMem = fresh;
  return fresh;
}

const secMem: SecurityMemory = getOrCreateSecMem();

export function __testResetStaffAuthSecurityState(): void {
  secMem.revokedSids.clear();
  secMem.revokedMembersBefore.clear();
  secMem.loginAttempts.clear();
}

function getStaffSecret(): string {
  const configured =
    process.env.STAFF_JWT_SECRET ||
    process.env.ADMIN_JWT_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    process.env.SPEAR_ADMIN_PASSWORD ||
    process.env.ORVA_ADMIN_PASSWORD;

  if (configured && configured.trim().length >= 16) {
    return configured.trim();
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "[FATAL SECURITY EXCEPTION]: Production deployment requires STAFF_JWT_SECRET or ADMIN_JWT_SECRET (>= 16 chars).",
    );
  }

  return "orva-store-dev-staff-jwt-secret-key-32chars!!";
}

function signDomainSeparatedBody(body: string): string {
  return crypto.createHmac("sha256", getStaffSecret()).update(`orva_staff_v1.${body}`).digest("base64url");
}

export function signStaffSession(memberId: string, minIatMs?: number): string {
  const now = minIatMs && Number.isFinite(minIatMs) ? Math.max(Date.now(), Math.floor(minIatMs)) : Date.now();
  const payload: StaffPayload = {
    sub: memberId,
    role: "confirmer",
    sid: crypto.randomUUID(),
    iat: now,
    exp: now + STAFF_SESSION_TTL_SECONDS * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signDomainSeparatedBody(body);
  return `${body}.${sig}`;
}

export function readStaffSession(request: Pick<NextRequest, "cookies">): StaffPayload | null {
  try {
    const token = request.cookies.get(STAFF_COOKIE)?.value;
    if (!token || typeof token !== "string") return null;

    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    if (!body || !sig) return null;

    const expected = signDomainSeparatedBody(body);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<StaffPayload>;
    if (
      payload.role !== "confirmer" ||
      typeof payload.sub !== "string" ||
      !payload.sub.trim() ||
      typeof payload.exp !== "number" ||
      payload.exp < Date.now()
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      role: "confirmer",
      sid: typeof payload.sid === "string" ? payload.sid : "legacy",
      iat: typeof payload.iat === "number" ? payload.iat : 0,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

function pruneRevocationMaps() {
  const now = Date.now();
  for (const [sid, exp] of secMem.revokedSids.entries()) {
    if (exp < now) secMem.revokedSids.delete(sid);
  }
  for (const [key, entry] of secMem.loginAttempts.entries()) {
    if (entry.resetAt < now) secMem.loginAttempts.delete(key);
  }
}

function isDevDbUnavailable(err: unknown): boolean {
  if (process.env.NODE_ENV === "production") return false;
  const errMsg =
    typeof err === "object" && err !== null && "message" in err ? (err as { message?: unknown }).message : undefined;
  const msg = String(errMsg ?? err ?? "");
  return /Access denied for user|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|Database connection is not configured|fetch failed/i.test(
    msg,
  );
}

export async function revokeStaffSession(sid: string, exp?: number): Promise<void> {
  if (!sid) return;
  pruneRevocationMaps();
  const expiresMs = exp && Number.isFinite(exp) ? exp : Date.now() + STAFF_SESSION_TTL_SECONDS * 1000;
  if (!secMem.revokedSids.has(sid) && secMem.revokedSids.size >= MAX_REVOKED_SIDS) {
    const oldestSid = secMem.revokedSids.keys().next().value;
    if (oldestSid !== undefined) secMem.revokedSids.delete(oldestSid);
  }
  secMem.revokedSids.set(sid, expiresMs);

  if (!isDatabaseConfigured()) return;
  try {
    const db = getDatabaseClient();
    const { error } = await db
      .from(STAFF_REVOCATION_TABLE)
      .upsert({ sid, expires_at: new Date(expiresMs).toISOString() }, { onConflict: "sid", ignoreDuplicates: true });
    if (error) {
      throw new Error(error.message);
    }
  } catch (err) {
    if (process.env.NODE_ENV === "production") {
      throw err instanceof Error ? err : new Error("Staff session revocation persistence failed");
    }
    if (!isDevDbUnavailable(err)) {
      console.warn("[staff-auth] Revocation DB persist warning:", err);
    }
  }
}

export function revokeAllSessionsForMember(memberId: string, cutoffMs = Date.now()): void {
  const cleanId = String(memberId || "").trim();
  if (!cleanId) return;
  const prev = secMem.revokedMembersBefore.get(cleanId) ?? 0;
  secMem.revokedMembersBefore.set(cleanId, Math.max(cutoffMs, prev));
}

export function clearMemberSessionRevocation(memberId: string): void {
  const cleanId = String(memberId || "").trim();
  if (!cleanId) return;
  secMem.revokedMembersBefore.delete(cleanId);
}

export async function isStaffSessionRevoked(
  sid: string,
  memberId?: string,
  iat?: number,
  tokensValidAfter?: number | null,
): Promise<boolean> {
  if (!sid) return true;
  pruneRevocationMaps();

  if (secMem.revokedSids.has(sid)) return true;

  const memCutoff = memberId ? secMem.revokedMembersBefore.get(memberId) : undefined;
  const dbCutoff =
    typeof tokensValidAfter === "number" && Number.isFinite(tokensValidAfter) ? tokensValidAfter : undefined;
  const effectiveCutoff =
    memCutoff !== undefined && dbCutoff !== undefined ? Math.max(memCutoff, dbCutoff) : (memCutoff ?? dbCutoff);
  if (effectiveCutoff !== undefined && (iat ?? 0) <= effectiveCutoff) {
    return true;
  }

  if (!isDatabaseConfigured()) return false;

  try {
    const db = getDatabaseClient();
    const q = db.from(STAFF_REVOCATION_TABLE).select("sid");
    if (isUsingMockDatabaseClient() && typeof q?.eq !== "function") {
      return secMem.revokedSids.has(sid);
    }
    const { data, error } = await q.eq("sid", sid).maybeSingle();
    if (error) {
      const code = String(error.code ?? "");
      const msg = String(error.message ?? "");
      if (
        code === "42P01" ||
        code === "PGRST205" ||
        msg.includes("does not exist") ||
        msg.includes("Could not find the table") ||
        isDevDbUnavailable(error)
      ) {
        return secMem.revokedSids.has(sid);
      }
      console.error("[staff-auth] Fail-closed revocation lookup error:", msg);
      return true;
    }
    if (data?.sid) {
      secMem.revokedSids.set(sid, Date.now() + STAFF_SESSION_TTL_SECONDS * 1000);
      return true;
    }
    return false;
  } catch (err) {
    const codeVal =
      typeof err === "object" && err !== null && "code" in err ? (err as { code?: unknown }).code : undefined;
    const msgVal =
      typeof err === "object" && err !== null && "message" in err ? (err as { message?: unknown }).message : undefined;
    const code = String(codeVal ?? "");
    const msg = String(msgVal ?? "");
    if (
      code === "42P01" ||
      code === "PGRST205" ||
      msg.includes("does not exist") ||
      msg.includes("Could not find the table") ||
      isDevDbUnavailable(err)
    ) {
      return secMem.revokedSids.has(sid);
    }
    console.error("[staff-auth] Fail-closed revocation lookup error:", msg);
    return true;
  }
}

export function checkStaffLoginRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  pruneRevocationMaps();
  const entry = secMem.loginAttempts.get(key);
  if (!entry || entry.resetAt <= Date.now()) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= LOGIN_MAX_FAILURES) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - Date.now()) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordStaffLoginFailure(key: string): void {
  pruneRevocationMaps();
  const now = Date.now();
  if (!secMem.loginAttempts.has(key) && secMem.loginAttempts.size >= MAX_BUCKETS) {
    const oldestKey = secMem.loginAttempts.keys().next().value;
    if (oldestKey !== undefined) {
      secMem.loginAttempts.delete(oldestKey);
    }
  }
  const current = secMem.loginAttempts.get(key);
  if (!current || current.resetAt <= now) {
    secMem.loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    current.count += 1;
  }
}

export function clearStaffLoginFailures(key: string): void {
  secMem.loginAttempts.delete(key);
}

export function verifyStaffCsrfOrigin(request: NextRequest): boolean {
  return verifyCsrfOrigin(request, [STAFF_COOKIE, SESSION_COOKIE_NAME]);
}

export function setStaffSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: STAFF_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: STAFF_SESSION_TTL_SECONDS,
  });
}

export function clearStaffSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: STAFF_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
