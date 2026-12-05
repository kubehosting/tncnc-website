import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminAccessProvider } from "@/components/admin/admin-access";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminSecret } from "@/lib/admin-auth";
import { ADMIN_SESSION_COOKIE, isAdminSessionToken } from "@/lib/admin-session";
import { canAccessPath, getAccessProfileFromCookies } from "@/lib/rbac";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  let signedIn = false;
  try {
    signedIn = await isAdminSessionToken(token, getAdminSecret());
  } catch (error) {
    console.error("Admin session check failed.", error);
  }
  if (!signedIn) {
    redirect("/admin/login");
  }

  const access = await getAccessProfileFromCookies();
  const pathname = (await headers()).get("x-pathname") || "/admin";
  const allowed = canAccessPath(pathname, access.permissions);

  return (
    <AdminAccessProvider value={access}>
      <AdminShell>
        {allowed ? (
          children
        ) : (
          <div className="rounded-2xl border border-rose-200 bg-white px-5 py-10 text-center">
            <h1 className="text-xl font-bold text-navy">You do not have access to this page</h1>
            <p className="mt-2 text-sm text-slate-600">
              Your role ({access.roleName}) is not allowed to open this section. Ask an owner to
              change your permissions.
            </p>
          </div>
        )}
      </AdminShell>
    </AdminAccessProvider>
  );
}
