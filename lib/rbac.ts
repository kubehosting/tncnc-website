import { cookies } from "next/headers";
import { emptyAccessProfile, ownerAccessProfile, type AccessProfile } from "@/lib/access-profile";
import { STAFF_ROLE_ID, allPermissionKeys, hasPermission, permissionForPath, type PermissionKey } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { AdminActor } from "@/lib/admin-auth";

export type { AccessProfile } from "@/lib/access-profile";
export { emptyAccessProfile, ownerAccessProfile } from "@/lib/access-profile";

export async function getAccessProfile(actor: AdminActor | null): Promise<AccessProfile> {
  if (!actor) {
    return emptyAccessProfile();
  }
  if (actor.kind === "legacy") {
    return ownerAccessProfile();
  }
  if (actor.user.role === "OWNER") {
    return ownerAccessProfile();
  }

  const roleId = actor.user.accessRoleId || STAFF_ROLE_ID;
  try {
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      select: {
        id: true,
        name: true,
        permissions: { select: { permissionId: true } },
      },
    });
    if (!role) {
      return {
        isOwner: false,
        roleId,
        roleName: "Staff",
        permissions: [],
      };
    }
    return {
      isOwner: false,
      roleId: role.id,
      roleName: role.name,
      permissions: role.permissions
        .map((row) => row.permissionId)
        .filter((key): key is PermissionKey => allPermissionKeys.includes(key as PermissionKey)),
    };
  } catch (error) {
    console.error("Could not load role permissions.", error);
    return emptyAccessProfile();
  }
}

export async function actorHasPermission(
  actor: AdminActor | null,
  needed: PermissionKey | readonly PermissionKey[],
) {
  const profile = await getAccessProfile(actor);
  return hasPermission(profile.permissions, needed);
}

export function canAccessPath(pathname: string, permissions: Iterable<string>) {
  const needed = permissionForPath(pathname);
  if (!needed) {
    return true;
  }
  return hasPermission(permissions, needed);
}

export async function getAccessProfileFromCookies() {
  const { getAdminSecret } = await import("@/lib/admin-auth");
  const { ADMIN_SESSION_COOKIE, parseAdminSession } = await import("@/lib/admin-session");
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  const parsed = await parseAdminSession(token, getAdminSecret());
  if (!parsed) {
    return emptyAccessProfile();
  }
  if (parsed.kind === "legacy") {
    return ownerAccessProfile();
  }
  const user = await prisma.adminUser.findUnique({ where: { id: parsed.userId } });
  if (!user?.active) {
    return emptyAccessProfile();
  }
  return getAccessProfile({ kind: "user", user });
}
