import { requireAdmin } from "@/lib/admin-auth";
import {
  asOptionalString,
  asString,
  jsonError,
  jsonOk,
  prismaError,
  readJson,
} from "@/lib/admin-api";
import { OWNER_ROLE_ID, STAFF_ROLE_ID } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { hashPassword, isValidEmail, normalizeEmail } from "@/lib/password";

export const dynamic = "force-dynamic";

function asRole(value: unknown) {
  return value === "OWNER" || value === "STAFF" ? value : undefined;
}

async function resolveAccessRole(roleId: unknown, fallback: "OWNER" | "STAFF") {
  const wanted = typeof roleId === "string" ? roleId.trim() : "";
  if (wanted) {
    const role = await prisma.role.findUnique({ where: { id: wanted }, select: { id: true } });
    if (!role) {
      return { error: jsonError("Choose a valid role") as Response };
    }
    return {
      accessRoleId: role.id,
      role: role.id === OWNER_ROLE_ID ? ("OWNER" as const) : ("STAFF" as const),
    };
  }
  return {
    accessRoleId: fallback === "OWNER" ? OWNER_ROLE_ID : STAFF_ROLE_ID,
    role: fallback,
  };
}

export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) {
    return denied;
  }
  try {
    const users = await prisma.adminUser.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        accessRoleId: true,
        createdAt: true,
        accessRole: { select: { id: true, name: true } },
      },
    });
    return jsonOk({ users });
  } catch (error) {
    return prismaError(error);
  }
}

export async function POST(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) {
    return denied;
  }
  const parsed = await readJson(request);
  if ("error" in parsed) {
    return parsed.error;
  }
  const name = asString(parsed.data.name);
  const emailRaw = asString(parsed.data.email);
  const password = typeof parsed.data.password === "string" ? parsed.data.password : "";
  const roleHint = asRole(parsed.data.role) ?? "STAFF";
  const resolved = await resolveAccessRole(parsed.data.accessRoleId, roleHint);
  if ("error" in resolved) {
    return resolved.error;
  }
  if (!name || !emailRaw || !isValidEmail(emailRaw)) {
    return jsonError("Name and a valid email are required");
  }
  if (password.length < 8) {
    return jsonError("Password must be at least 8 characters");
  }
  const email = normalizeEmail(emailRaw);
  try {
    const user = await prisma.adminUser.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
        role: resolved.role,
        accessRoleId: resolved.accessRoleId,
        active: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        accessRoleId: true,
        createdAt: true,
        accessRole: { select: { id: true, name: true } },
      },
    });
    return jsonOk({ user }, 201);
  } catch (error) {
    return prismaError(error);
  }
}
