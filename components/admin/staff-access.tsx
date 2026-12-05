"use client";

import { useState } from "react";
import { useCan } from "@/components/admin/admin-access";
import { RolesManager, type AccessRole } from "@/components/admin/roles-manager";
import { StaffManager } from "@/components/admin/staff-manager";

type StaffUser = Parameters<typeof StaffManager>[0]["initial"][number];

export function StaffAccess({ users, roles }: { users: StaffUser[]; roles: AccessRole[] }) {
  const canViewStaff = useCan("staff.view");
  const canManageRoles = useCan("roles.manage");
  const [tab, setTab] = useState<"users" | "roles">(canViewStaff ? "users" : "roles");
  const showRoles = tab === "roles" && canManageRoles;

  return (
    <>
      <div className="mb-5 flex gap-2">
        {canViewStaff ? (
        <button
          type="button"
          onClick={() => setTab("users")}
          className={`rounded-xl px-4 py-2 text-sm font-bold ${
            tab === "users" ? "bg-navy text-white" : "border border-slate-200 bg-white text-navy"
          }`}
        >
          Users
        </button>
        ) : null}
        {canManageRoles ? (
          <button
            type="button"
            onClick={() => setTab("roles")}
            className={`rounded-xl px-4 py-2 text-sm font-bold ${
              tab === "roles" ? "bg-navy text-white" : "border border-slate-200 bg-white text-navy"
            }`}
          >
            Roles and permissions
          </button>
        ) : null}
      </div>
      {showRoles ? (
        <RolesManager initial={roles} />
      ) : (
        <StaffManager initial={users} roles={roles} />
      )}
    </>
  );
}
