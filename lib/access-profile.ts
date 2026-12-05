import { OWNER_ROLE_ID, allPermissionKeys, type PermissionKey } from "@/lib/permissions";

export type AccessProfile = {
  isOwner: boolean;
  roleId: string | null;
  roleName: string;
  permissions: PermissionKey[];
};

export function emptyAccessProfile(): AccessProfile {
  return {
    isOwner: false,
    roleId: null,
    roleName: "No access",
    permissions: [],
  };
}

export function ownerAccessProfile(): AccessProfile {
  return {
    isOwner: true,
    roleId: OWNER_ROLE_ID,
    roleName: "Owner",
    permissions: [...allPermissionKeys],
  };
}
