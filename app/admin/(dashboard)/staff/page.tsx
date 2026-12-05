import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { StaffAccess } from "@/components/admin/staff-access";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Admin Users" };
export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const [users, roles] = await Promise.all([
    prisma.adminUser.findMany({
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
    }),
    prisma.role.findMany({
      orderBy: [{ system: "desc" }, { name: "asc" }],
      include: {
        permissions: { select: { permissionId: true } },
        _count: { select: { users: true } },
      },
    }),
  ]);

  return (
    <>
      <AdminPageHeader
        title="Admin users and roles"
        description="Named logins use a role. Each role has operation-level permissions for inventory, orders, settings, and access."
      />
      <StaffAccess
        users={users.map((user) => ({
          ...user,
          createdAt: user.createdAt.toISOString(),
        }))}
        roles={roles.map((role) => ({
          id: role.id,
          name: role.name,
          slug: role.slug,
          description: role.description,
          system: role.system,
          userCount: role._count.users,
          permissionIds: role.permissions.map((row) => row.permissionId),
        }))}
      />
    </>
  );
}
