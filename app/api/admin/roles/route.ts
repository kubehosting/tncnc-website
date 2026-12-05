import { requireAdmin } from "@/lib/admin-auth";
import { asString, jsonError, jsonOk, prismaError, readJson } from "@/lib/admin-api";
import { isPermissionKey } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function slugifyRole(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || `role-${Date.now()}`;
}

export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) {
    return denied;
  }
  try {
    const roles = await prisma.role.findMany({
      orderBy: [{ system: "desc" }, { name: "asc" }],
      include: {
        permissions: { select: { permissionId: true } },
        _count: { select: { users: true } },
      },
    });
    return jsonOk({
      roles: roles.map((role) => ({
        id: role.id,
        name: role.name,
        slug: role.slug,
        description: role.description,
        system: role.system,
        userCount: role._count.users,
        permissionIds: role.permissions.map((row) => row.permissionId),
      })),
    });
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
  const description = asString(parsed.data.description) || "";
  if (!name) {
    return jsonError("Role name is required");
  }
  const permissionIds = Array.isArray(parsed.data.permissionIds)
    ? parsed.data.permissionIds.filter((value): value is string => typeof value === "string" && isPermissionKey(value))
    : [];
  try {
    const role = await prisma.role.create({
      data: {
        name,
        slug: `${slugifyRole(name)}-${Math.random().toString(36).slice(2, 6)}`,
        description,
        system: false,
        permissions: {
          create: permissionIds.map((permissionId) => ({ permissionId })),
        },
      },
      include: { permissions: { select: { permissionId: true } }, _count: { select: { users: true } } },
    });
    return jsonOk(
      {
        role: {
          id: role.id,
          name: role.name,
          slug: role.slug,
          description: role.description,
          system: role.system,
          userCount: role._count.users,
          permissionIds: role.permissions.map((row) => row.permissionId),
        },
      },
      201,
    );
  } catch (error) {
    return prismaError(error);
  }
}
