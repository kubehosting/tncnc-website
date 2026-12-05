import type { AdminUser } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getSessionSecret,
  parseAdminSession,
  readCookie,
} from "@/lib/admin-session";
import { hasPermission, permissionForRequest } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getAccessProfile } from "@/lib/rbac";

export type AdminActor = { kind: "legacy" } | { kind: "user"; user: AdminUser };

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) {
    return false;
  }
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export function getAdminSecret() {
  return getSessionSecret();
}

export async function hasValidAdminAuth(request: Request) {
  const expected = getAdminSecret();
  if (!expected) {
    return false;
  }

  const header = request.headers.get("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const fromCustom = request.headers.get("x-admin-api-key")?.trim() ?? "";
  const provided = bearer || fromCustom;
  if (provided && timingSafeEqual(provided, expected)) {
    return true;
  }

  return (await parseAdminSession(readCookie(request, ADMIN_SESSION_COOKIE), expected)) !== null;
}

function forbidden() {
  return NextResponse.json({ error: "You do not have permission to do this." }, { status: 403 });
}

export async function requireAdmin(request: Request) {
  if (!getAdminSecret()) {
    return NextResponse.json(
      { error: "Admin API is not configured. Set ADMIN_API_KEY in .env." },
      { status: 503 },
    );
  }

  if (!(await hasValidAdminAuth(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const actor = await getAdminActor(request);
  if (actor === null) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const operation = permissionForRequest(request);
  if (operation.kind === "any") {
    return null;
  }
  if (operation.kind === "owner") {
    if (actor.kind === "legacy" || actor.user.role === "OWNER") {
      return null;
    }
    return forbidden();
  }

  const profile = await getAccessProfile(actor);
  if (!hasPermission(profile.permissions, operation.keys)) {
    return forbidden();
  }
  return null;
}

export async function getAdminActor(request: Request): Promise<AdminActor | null> {
  const header = request.headers.get("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const fromCustom = request.headers.get("x-admin-api-key")?.trim() ?? "";
  if (bearer || fromCustom) {
    return { kind: "legacy" };
  }

  const parsed = await parseAdminSession(
    readCookie(request, ADMIN_SESSION_COOKIE),
    getAdminSecret(),
  );
  if (!parsed) {
    return null;
  }
  if (parsed.kind === "legacy") {
    return { kind: "legacy" };
  }
  const user = await prisma.adminUser.findUnique({ where: { id: parsed.userId } });
  if (!user?.active) {
    return null;
  }
  return { kind: "user", user };
}
