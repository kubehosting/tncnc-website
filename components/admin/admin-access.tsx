"use client";

import { createContext, useContext, type ReactNode } from "react";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import { emptyAccessProfile, type AccessProfile } from "@/lib/access-profile";

const AdminAccessContext = createContext<AccessProfile>(emptyAccessProfile());

export function AdminAccessProvider({
  value,
  children,
}: {
  value: AccessProfile;
  children: ReactNode;
}) {
  return <AdminAccessContext.Provider value={value}>{children}</AdminAccessContext.Provider>;
}

export function useAdminAccess() {
  return useContext(AdminAccessContext);
}

export function useCan(needed: PermissionKey | readonly PermissionKey[]) {
  const access = useAdminAccess();
  return hasPermission(access.permissions, needed);
}
