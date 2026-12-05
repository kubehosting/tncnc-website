export const permissionCatalog = [
  { id: "dashboard.view", groupName: "Dashboard", label: "View dashboard", description: "Open the admin home page and summary cards.", sortOrder: 10 },
  { id: "inventory.view", groupName: "Inventory", label: "View products", description: "See inventory cards, SKUs, stock, and photos.", sortOrder: 20 },
  { id: "inventory.create", groupName: "Inventory", label: "Create products", description: "Add a new machine or spare part.", sortOrder: 21 },
  { id: "inventory.update", groupName: "Inventory", label: "Edit products", description: "Change specs, prices, photos, and the main image.", sortOrder: 22 },
  { id: "inventory.delete", groupName: "Inventory", label: "Move to recycle bin", description: "Delete a product from inventory into the recycle bin.", sortOrder: 23 },
  { id: "inventory.import", groupName: "Inventory", label: "Bulk import", description: "Upload CSV or Excel product files.", sortOrder: 24 },
  { id: "inventory.export", groupName: "Inventory", label: "Export to Excel", description: "Download inventory as an Excel file.", sortOrder: 25 },
  { id: "recycle.view", groupName: "Recycle bin", label: "View recycle bin", description: "See deleted products.", sortOrder: 30 },
  { id: "recycle.restore", groupName: "Recycle bin", label: "Restore products", description: "Put a deleted product back in inventory.", sortOrder: 31 },
  { id: "recycle.delete", groupName: "Recycle bin", label: "Delete forever", description: "Permanently remove a product.", sortOrder: 32 },
  { id: "categories.view", groupName: "Categories", label: "View categories", description: "See main, sub, and child categories.", sortOrder: 40 },
  { id: "categories.manage", groupName: "Categories", label: "Manage categories", description: "Create, rename, and delete categories.", sortOrder: 41 },
  { id: "orders.view", groupName: "Orders", label: "View orders", description: "See invoices and order details.", sortOrder: 50 },
  { id: "orders.create", groupName: "Orders", label: "Create orders", description: "Make a new invoice.", sortOrder: 51 },
  { id: "orders.update", groupName: "Orders", label: "Edit orders", description: "Change items, finalize, email, or download PDFs.", sortOrder: 52 },
  { id: "orders.delete", groupName: "Orders", label: "Delete orders", description: "Remove an invoice.", sortOrder: 53 },
  { id: "customers.view", groupName: "Customers", label: "View customers", description: "See the customer list and profiles.", sortOrder: 60 },
  { id: "customers.manage", groupName: "Customers", label: "Manage customers", description: "Create, edit, or delete customers.", sortOrder: 61 },
  { id: "messages.view", groupName: "Messages", label: "View messages", description: "Read website enquiries.", sortOrder: 70 },
  { id: "messages.manage", groupName: "Messages", label: "Manage messages", description: "Mark enquiries read or delete them.", sortOrder: 71 },
  { id: "blog.view", groupName: "Blog", label: "View blog", description: "See blog posts.", sortOrder: 80 },
  { id: "blog.manage", groupName: "Blog", label: "Manage blog", description: "Create, edit, or delete posts.", sortOrder: 81 },
  { id: "coupons.view", groupName: "Coupons", label: "View coupons", description: "See discount codes.", sortOrder: 90 },
  { id: "coupons.manage", groupName: "Coupons", label: "Manage coupons", description: "Create, edit, or disable coupons.", sortOrder: 91 },
  { id: "regions.view", groupName: "Regions", label: "View countries", description: "See service regions.", sortOrder: 100 },
  { id: "regions.manage", groupName: "Regions", label: "Manage countries", description: "Add or edit service regions.", sortOrder: 101 },
  { id: "earnings.view", groupName: "Earnings", label: "View earnings", description: "See revenue totals and charts.", sortOrder: 110 },
  { id: "settings.view", groupName: "Settings", label: "View settings", description: "Open homepage, header, email, payment, and SEO settings.", sortOrder: 120 },
  { id: "settings.manage", groupName: "Settings", label: "Change settings", description: "Save site, email, payment, and SEO settings.", sortOrder: 121 },
  { id: "staff.view", groupName: "Access", label: "View admin users", description: "See the staff list.", sortOrder: 130 },
  { id: "staff.manage", groupName: "Access", label: "Manage admin users", description: "Create staff, reset passwords, and disable logins.", sortOrder: 131 },
  { id: "roles.manage", groupName: "Access", label: "Manage roles and permissions", description: "Create roles and choose which operations they may run.", sortOrder: 132 },
  { id: "cache.clear", groupName: "Tools", label: "Clear cache", description: "Clear the application cache.", sortOrder: 140 },
] as const;

export type PermissionKey = (typeof permissionCatalog)[number]["id"];

export const allPermissionKeys = permissionCatalog.map((item) => item.id) as PermissionKey[];

export const OWNER_ROLE_ID = "role-owner";
export const STAFF_ROLE_ID = "role-staff";
export const INVENTORY_ROLE_ID = "role-inventory";
export const SALES_ROLE_ID = "role-sales";

export const defaultRolePermissions: Record<string, PermissionKey[]> = {
  [OWNER_ROLE_ID]: allPermissionKeys,
  [STAFF_ROLE_ID]: [
    "dashboard.view",
    "inventory.view",
    "inventory.create",
    "inventory.update",
    "inventory.export",
    "recycle.view",
    "categories.view",
    "orders.view",
    "customers.view",
    "messages.view",
    "blog.view",
    "coupons.view",
    "regions.view",
  ],
  [INVENTORY_ROLE_ID]: [
    "dashboard.view",
    "inventory.view",
    "inventory.create",
    "inventory.update",
    "inventory.delete",
    "inventory.import",
    "inventory.export",
    "recycle.view",
    "recycle.restore",
    "recycle.delete",
    "categories.view",
    "categories.manage",
    "coupons.view",
    "coupons.manage",
  ],
  [SALES_ROLE_ID]: [
    "dashboard.view",
    "inventory.view",
    "orders.view",
    "orders.create",
    "orders.update",
    "customers.view",
    "customers.manage",
    "messages.view",
    "messages.manage",
    "earnings.view",
    "regions.view",
  ],
};

export const defaultRoles = [
  {
    id: OWNER_ROLE_ID,
    name: "Owner",
    slug: "owner",
    description: "Full access to every admin page and operation. This role cannot be deleted.",
    system: true,
  },
  {
    id: STAFF_ROLE_ID,
    name: "Staff",
    slug: "staff",
    description: "Day-to-day catalog and enquiry work, without deleting products or changing access.",
    system: true,
  },
  {
    id: INVENTORY_ROLE_ID,
    name: "Inventory manager",
    slug: "inventory-manager",
    description: "Products, categories, recycle bin, and coupons.",
    system: false,
  },
  {
    id: SALES_ROLE_ID,
    name: "Sales",
    slug: "sales",
    description: "Orders, customers, messages, and earnings.",
    system: false,
  },
] as const;

export function isPermissionKey(value: string): value is PermissionKey {
  return allPermissionKeys.includes(value as PermissionKey);
}

export function hasPermission(granted: Iterable<string>, needed: PermissionKey | readonly PermissionKey[]) {
  const set = granted instanceof Set ? granted : new Set(granted);
  const keys = typeof needed === "string" ? [needed] : [...needed];
  return keys.some((key) => set.has(key));
}

export type AdminOperation =
  | { kind: "any" }
  | { kind: "owner" }
  | { kind: "permission"; keys: PermissionKey[] };

export function permissionForRequest(request: Request): AdminOperation {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();
  const forever = url.searchParams.get("forever") === "1";

  if (
    path === "/api/admin/me" ||
    path === "/api/admin/login" ||
    path === "/api/admin/logout" ||
    path === "/api/admin/reset-password"
  ) {
    return { kind: "any" };
  }

  const rules: Array<{ test: boolean; op: AdminOperation }> = [
    {
      test: path === "/api/admin/uploads" && method === "POST",
      op: {
        kind: "permission",
        keys: ["inventory.create", "inventory.update", "settings.manage", "categories.manage"],
      },
    },
    { test: path === "/api/admin/machines/export", op: { kind: "permission", keys: ["inventory.export"] } },
    { test: path === "/api/admin/machines/bulk", op: { kind: "permission", keys: ["inventory.import"] } },
    {
      test: path === "/api/admin/machines/import-template",
      op: { kind: "permission", keys: ["inventory.import"] },
    },
    {
      test: /^\/api\/admin\/machines\/[^/]+\/restore$/.test(path),
      op: { kind: "permission", keys: ["recycle.restore"] },
    },
    {
      test: /^\/api\/admin\/machines\/[^/]+$/.test(path) && method === "GET",
      op: { kind: "permission", keys: ["inventory.view"] },
    },
    {
      test: /^\/api\/admin\/machines\/[^/]+$/.test(path) && method === "PATCH",
      op: { kind: "permission", keys: ["inventory.update"] },
    },
    {
      test: /^\/api\/admin\/machines\/[^/]+$/.test(path) && method === "DELETE",
      op: { kind: "permission", keys: [forever ? "recycle.delete" : "inventory.delete"] },
    },
    {
      test: path === "/api/admin/machines" && method === "GET",
      op: { kind: "permission", keys: ["inventory.view", "inventory.create", "inventory.update"] },
    },
    {
      test: path === "/api/admin/machines" && method === "POST",
      op: { kind: "permission", keys: ["inventory.create"] },
    },
    { test: path === "/api/admin/taxonomy" && method === "GET", op: { kind: "permission", keys: ["categories.view"] } },
    { test: path === "/api/admin/taxonomy", op: { kind: "permission", keys: ["categories.manage"] } },
    {
      test: path === "/api/admin/categories" && method === "GET",
      op: { kind: "permission", keys: ["categories.view"] },
    },
    {
      test: /^\/api\/admin\/categories\/[^/]+$/.test(path) && method === "GET",
      op: { kind: "permission", keys: ["categories.view"] },
    },
    {
      test: path === "/api/admin/categories" || /^\/api\/admin\/categories\/[^/]+$/.test(path),
      op: { kind: "permission", keys: ["categories.manage"] },
    },
    {
      test: path === "/api/admin/invoices" && method === "GET",
      op: { kind: "permission", keys: ["orders.view"] },
    },
    {
      test: path === "/api/admin/invoices" && method === "POST",
      op: { kind: "permission", keys: ["orders.create"] },
    },
    {
      test: /^\/api\/admin\/invoices\/[^/]+$/.test(path) && method === "GET",
      op: { kind: "permission", keys: ["orders.view"] },
    },
    {
      test: /^\/api\/admin\/invoices\/[^/]+\//.test(path) && method === "GET",
      op: { kind: "permission", keys: ["orders.view"] },
    },
    {
      test: /^\/api\/admin\/invoices\/[^/]+$/.test(path) && method === "DELETE",
      op: { kind: "permission", keys: ["orders.delete"] },
    },
    {
      test:
        /^\/api\/admin\/invoices\/[^/]+/.test(path) ||
        path.startsWith("/api/admin/invoice-items"),
      op: { kind: "permission", keys: ["orders.update"] },
    },
    {
      test: path === "/api/admin/customers" && method === "GET",
      op: { kind: "permission", keys: ["customers.view"] },
    },
    {
      test: /^\/api\/admin\/customers\/[^/]+$/.test(path) && method === "GET",
      op: { kind: "permission", keys: ["customers.view"] },
    },
    {
      test: /^\/api\/admin\/customers(\/|$)/.test(path),
      op: { kind: "permission", keys: ["customers.manage"] },
    },
    {
      test: path === "/api/admin/messages" && method === "GET",
      op: { kind: "permission", keys: ["messages.view"] },
    },
    {
      test: /^\/api\/admin\/messages\/[^/]+$/.test(path) && method === "GET",
      op: { kind: "permission", keys: ["messages.view"] },
    },
    {
      test: /^\/api\/admin\/messages(\/|$)/.test(path),
      op: { kind: "permission", keys: ["messages.manage"] },
    },
    {
      test: path === "/api/admin/blog" && method === "GET",
      op: { kind: "permission", keys: ["blog.view"] },
    },
    {
      test: /^\/api\/admin\/blog\/[^/]+$/.test(path) && method === "GET",
      op: { kind: "permission", keys: ["blog.view"] },
    },
    {
      test: /^\/api\/admin\/blog(\/|$)/.test(path),
      op: { kind: "permission", keys: ["blog.manage"] },
    },
    {
      test: path === "/api/admin/coupons" && method === "GET",
      op: { kind: "permission", keys: ["coupons.view"] },
    },
    {
      test: /^\/api\/admin\/coupons\/[^/]+$/.test(path) && method === "GET",
      op: { kind: "permission", keys: ["coupons.view"] },
    },
    {
      test: /^\/api\/admin\/coupons(\/|$)/.test(path),
      op: { kind: "permission", keys: ["coupons.manage"] },
    },
    {
      test: path === "/api/admin/regions" && method === "GET",
      op: { kind: "permission", keys: ["regions.view"] },
    },
    {
      test: /^\/api\/admin\/regions\/[^/]+$/.test(path) && method === "GET",
      op: { kind: "permission", keys: ["regions.view"] },
    },
    {
      test: /^\/api\/admin\/regions(\/|$)/.test(path),
      op: { kind: "permission", keys: ["regions.manage"] },
    },
    {
      test: path === "/api/admin/settings" && method === "GET",
      op: { kind: "permission", keys: ["settings.view"] },
    },
    {
      test: path === "/api/admin/settings",
      op: { kind: "permission", keys: ["settings.manage"] },
    },
    {
      test: path === "/api/admin/staff" && method === "GET",
      op: { kind: "permission", keys: ["staff.view"] },
    },
    {
      test: /^\/api\/admin\/staff(\/|$)/.test(path),
      op: { kind: "permission", keys: ["staff.manage"] },
    },
    {
      test: path === "/api/admin/roles" && method === "GET",
      op: { kind: "permission", keys: ["staff.view", "roles.manage"] },
    },
    {
      test: /^\/api\/admin\/roles(\/|$)/.test(path),
      op: { kind: "permission", keys: ["roles.manage"] },
    },
    {
      test: path === "/api/admin/cache",
      op: { kind: "permission", keys: ["cache.clear"] },
    },
  ];

  for (const rule of rules) {
    if (rule.test) {
      return rule.op;
    }
  }

  return { kind: "owner" };
}

export function permissionForPath(pathname: string): PermissionKey | PermissionKey[] | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  const rules: Array<[string | RegExp, PermissionKey | PermissionKey[]]> = [
    ["/admin/inventory/recycle", "recycle.view"],
    ["/admin/inventory/bulk", "inventory.import"],
    ["/admin/inventory/new", "inventory.create"],
    [/^\/admin\/inventory\/[^/]+$/, "inventory.update"],
    ["/admin/inventory", "inventory.view"],
    ["/admin/categories", "categories.view"],
    ["/admin/invoices/new", "orders.create"],
    [/^\/admin\/invoices\/[^/]+$/, "orders.view"],
    ["/admin/invoices", "orders.view"],
    [/^\/admin\/customers\/[^/]+$/, "customers.view"],
    ["/admin/customers", "customers.view"],
    ["/admin/messages", "messages.view"],
    ["/admin/blog", "blog.view"],
    ["/admin/coupons", "coupons.view"],
    ["/admin/regions", "regions.view"],
    ["/admin/earnings", "earnings.view"],
    ["/admin/settings", "settings.view"],
    ["/admin/staff", ["staff.view", "roles.manage"]],
    ["/admin/tools/cache", "cache.clear"],
    ["/admin", "dashboard.view"],
  ];

  for (const [match, key] of rules) {
    if (typeof match === "string") {
      if (path === match || path.startsWith(`${match}/`)) {
        return key;
      }
    } else if (match.test(path)) {
      return key;
    }
  }
  return "dashboard.view";
}
