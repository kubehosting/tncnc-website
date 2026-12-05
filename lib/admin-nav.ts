import type { PermissionKey } from "@/lib/permissions";

export const adminNav = [
  { href: "/admin", label: "Dashboard", permission: "dashboard.view" },
  { href: "/admin/settings/homepage", label: "Home Page Settings", permission: "settings.view" },
  { href: "/admin/settings/header", label: "Header & Footer", permission: "settings.view" },
  { href: "/admin/invoices", label: "Orders", permission: "orders.view" },
  { href: "/admin/regions", label: "Manage Country", permission: "regions.view" },
  { href: "/admin/earnings", label: "Total Earning", permission: "earnings.view" },
  {
    label: "Manage Categories",
    permission: "categories.view",
    children: [
      { href: "/admin/categories", label: "Main Category", permission: "categories.view" },
      { href: "/admin/categories/sub", label: "Sub Category", permission: "categories.view" },
      { href: "/admin/categories/child", label: "Child Category", permission: "categories.view" },
    ],
  },
  {
    label: "Product",
    permission: "inventory.view",
    children: [
      { href: "/admin/inventory", label: "Inventory", permission: "inventory.view" },
      { href: "/admin/inventory/recycle", label: "Recycle bin", permission: "recycle.view" },
      { href: "/admin/inventory/bulk", label: "Bulk Product Import", permission: "inventory.import" },
      { href: "/admin/coupons", label: "Set Coupons", permission: "coupons.view" },
    ],
  },
  { href: "/admin/customers", label: "Customers", permission: "customers.view" },
  { href: "/admin/messages", label: "Messages", permission: "messages.view" },
  { href: "/admin/blog", label: "Blog", permission: "blog.view" },
  {
    label: "Settings",
    permission: "settings.view",
    children: [
      { href: "/admin/settings/general", label: "General Settings", permission: "settings.view" },
      { href: "/admin/settings/homepage", label: "Home Page Settings", permission: "settings.view" },
      { href: "/admin/settings/header", label: "Header & Footer", permission: "settings.view" },
      { href: "/admin/settings/email", label: "Email Settings", permission: "settings.view" },
      { href: "/admin/settings/payment", label: "Payment Settings", permission: "settings.view" },
      { href: "/admin/settings/social", label: "Social Settings", permission: "settings.view" },
      { href: "/admin/settings/seo", label: "SEO Tools", permission: "settings.view" },
    ],
  },
  { href: "/admin/staff", label: "Admin Users", permission: ["staff.view", "roles.manage"] },
  { href: "/admin/tools/cache", label: "Clear Cache", permission: "cache.clear" },
] as const satisfies ReadonlyArray<
  | { href: string; label: string; permission: PermissionKey | readonly PermissionKey[] }
  | {
      label: string;
      permission: PermissionKey | readonly PermissionKey[];
      children: ReadonlyArray<{ href: string; label: string; permission: PermissionKey | readonly PermissionKey[] }>;
    }
>;
