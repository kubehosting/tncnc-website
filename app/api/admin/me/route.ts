import { requireAdmin, getAdminActor } from "@/lib/admin-auth";
import { jsonOk } from "@/lib/admin-api";
import { permissionCatalog } from "@/lib/permissions";
import { getAccessProfile } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) {
    return denied;
  }

  const actor = await getAdminActor(request);
  const profile = await getAccessProfile(actor);
  return jsonOk({
    actor:
      actor?.kind === "user"
        ? {
            id: actor.user.id,
            name: actor.user.name,
            email: actor.user.email,
            role: actor.user.role,
          }
        : { id: "desk", name: "Desk operator", email: "", role: "OWNER" },
    access: profile,
    catalog: permissionCatalog,
  });
}
