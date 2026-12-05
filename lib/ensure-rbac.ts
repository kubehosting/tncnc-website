import {
  OWNER_ROLE_ID,
  STAFF_ROLE_ID,
  defaultRolePermissions,
  defaultRoles,
  permissionCatalog,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export async function ensureRbac() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Permission" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "groupName" TEXT NOT NULL,
      "label" TEXT NOT NULL,
      "description" TEXT NOT NULL,
      "sortOrder" INTEGER NOT NULL DEFAULT 0
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Role" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "name" TEXT NOT NULL,
      "slug" TEXT NOT NULL,
      "description" TEXT NOT NULL,
      "system" BOOLEAN NOT NULL DEFAULT false,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "Role_slug_key" ON "Role"("slug")`,
  );
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "RolePermission" (
      "roleId" TEXT NOT NULL,
      "permissionId" TEXT NOT NULL,
      CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
      PRIMARY KEY ("roleId", "permissionId")
    )
  `);

  const userColumns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("AdminUser")`,
  );
  if (!userColumns.some((column) => column.name === "accessRoleId")) {
    await prisma.$executeRawUnsafe(`ALTER TABLE "AdminUser" ADD COLUMN "accessRoleId" TEXT`);
  }

  for (const permission of permissionCatalog) {
    await prisma.permission.upsert({
      where: { id: permission.id },
      update: {
        groupName: permission.groupName,
        label: permission.label,
        description: permission.description,
        sortOrder: permission.sortOrder,
      },
      create: {
        id: permission.id,
        groupName: permission.groupName,
        label: permission.label,
        description: permission.description,
        sortOrder: permission.sortOrder,
      },
    });
  }

  for (const role of defaultRoles) {
    await prisma.role.upsert({
      where: { id: role.id },
      update: {
        name: role.name,
        slug: role.slug,
        description: role.description,
        system: role.system,
      },
      create: {
        id: role.id,
        name: role.name,
        slug: role.slug,
        description: role.description,
        system: role.system,
      },
    });
  }

  for (const [roleId, keys] of Object.entries(defaultRolePermissions)) {
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      select: { system: true, permissions: { select: { permissionId: true } } },
    });
    if (!role) {
      continue;
    }
    const existing = new Set(role.permissions.map((row) => row.permissionId));
    if (role.system && roleId === OWNER_ROLE_ID) {
      for (const key of keys) {
        if (existing.has(key)) {
          continue;
        }
        await prisma.rolePermission.create({ data: { roleId, permissionId: key } });
      }
      continue;
    }
    if (existing.size > 0) {
      continue;
    }
    if (keys.length) {
      await prisma.rolePermission.createMany({
        data: keys.map((permissionId) => ({ roleId, permissionId })),
      });
    }
  }

  const users = await prisma.adminUser.findMany({
    select: { id: true, role: true, accessRoleId: true },
  });
  for (const user of users) {
    if (user.accessRoleId) {
      continue;
    }
    await prisma.adminUser.update({
      where: { id: user.id },
      data: { accessRoleId: user.role === "OWNER" ? OWNER_ROLE_ID : STAFF_ROLE_ID },
    });
  }
}
