import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { InvoiceForm } from "@/components/admin/invoice-form";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Create Document" };
export const dynamic = "force-dynamic";

export default async function NewInvoicePage() {
  const [customers, inventory] = await Promise.all([
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
    prisma.machine.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      include: { category: { select: { name: true } } },
    }),
  ]);

  return (
    <>
      <AdminPageHeader
        title="Create quotation, invoice, or proforma"
        description="Layouts match your Zoho samples. Quotations and invoices include the product’s main photo."
      />
      <InvoiceForm
        customers={customers.map((customer) => ({
          id: customer.id,
          name: customer.name,
          email: customer.email,
          company: customer.company,
          gstin: customer.gstin,
        }))}
        inventory={inventory.map((item) => ({
          id: item.id,
          name: item.name,
          stock: item.stock,
          price: item.price?.toString() ?? null,
          status: item.status,
          sku: item.sku,
          category: item.category,
        }))}
      />
    </>
  );
}
