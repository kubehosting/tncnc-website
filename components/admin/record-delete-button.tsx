"use client";

import { useRouter } from "next/navigation";
import { useCan } from "@/components/admin/admin-access";
import { adminFetch } from "@/lib/admin-fetch";
import type { PermissionKey } from "@/lib/permissions";

export function RecordDeleteButton({
  href,
  permission,
}: {
  href: string;
  permission: PermissionKey;
}) {
  const router = useRouter();
  const allowed = useCan(permission);
  if (!allowed) {
    return null;
  }
  return (
    <button
      type="button"
      className="text-sm font-semibold text-rose-700"
      onClick={async () => {
        if (!window.confirm("Delete this record?")) {
          return;
        }
        await adminFetch(href, { method: "DELETE" });
        router.refresh();
      }}
    >
      Delete
    </button>
  );
}
