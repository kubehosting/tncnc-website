import { requireAdmin } from "@/lib/admin-auth";
import { asString, jsonError, jsonOk, prismaError, readJson } from "@/lib/admin-api";
import { OWNER_ROLE_ID, allPermissionKeys, isPermissionKey } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request);
  if (denied) {
    return denied;
  }
  const { id } = await params;
  const parsed = await readJson(request);
  if ("error" in parsed) {
    return parsed.error;
  }

  const existing = await prisma.role.findUnique({ where: { id } });
  if (!existing) {
    return jsonError("Role not found", 404);
  }

  const name = asString(parsed.data.name);
  const description =
    parsed.data.description === undefined ? undefined : asString(parsed.data.description) || "";
  const permissionIds = Array.isArray(parsed.data.permissionIds)
    ? parsed.data.permissionIds.filter((value): value is string => typeof value === "string" && isPermissionKey(value))
    : undefined;

  if (id === OWNER_ROLE_ID && permissionIds) {
    return jsonError("Owner always has every permission");
  }

  try {
    if (permissionIds) {
      await prisma.$transaction([
        prisma.rolePermission.deleteMany({ where: { roleId: id } }),
        prisma.rolePermission.createMany({
          data: permissionIds.map((permissionId) => ({ roleId: id, permissionId })),
        }),
      ]);
    }

    const role = await prisma.role.update({
      where: { id },
      data: {
        ...(name ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
      },
      include: {
        permissions: { select: { permissionId: true } },
        _count: { select: { users: true } },
      },
    });

    return jsonOk({
      role: {
        id: role.id,
        name: role.name,
        slug: role.slug,
        description: role.description,
        system: role.system,
        userCount: role._count.users,
        permissionIds: id === OWNER_ROLE_ID ? [...allPermissionKeys] : role.permissions.map((row) => row.permissionId),
      },
    });
  } catch (error) {
    return prismaError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request);
  if (denied) {
    return denied;
  }
  const { id } = await params;
  const existing = await prisma.role.findUnique({
    where: { id },
    include: { _count: { select: { users: true } } },
  });
  if (!existing) {
    return jsonError("Role not found", 404);
  }
  if (existing.system) {
    return jsonError("System roles cannot be deleted");
  }
  if (existing._count.users > 0) {
    return jsonError("Move users off this role before deleting it");
  }
  try {
    await prisma.role.delete({ where: { id } });
    return jsonOk({ ok: true });
  } catch (error) {
    return prismaError(error);
  }
}
