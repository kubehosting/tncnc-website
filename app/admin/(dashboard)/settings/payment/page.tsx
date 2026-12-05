import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { SettingsForm } from "@/components/admin/settings-form";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = { title: "Payment Settings" };
export const dynamic = "force-dynamic";

export default async function PaymentSettingsPage() {
  const settings = await getSiteSettings();
  return (
    <>
      <AdminPageHeader
        title="Payment Settings"
        description="Legal letterhead, GSTIN, bank details, and terms printed on quotations, tax invoices, and proformas."
      />
      <SettingsForm
        initial={settings}
        keys={[
          { name: "gstRate", label: "Default GST %" },
          { name: "paymentNote", label: "Payment note", multiline: true },
          { name: "legalName", label: "Legal name on documents" },
          { name: "gstin", label: "GSTIN" },
          { name: "legalAddress", label: "Legal address", multiline: true },
          { name: "legalPhone", label: "Document phone" },
          { name: "legalEmail", label: "Document email" },
          { name: "invoiceLogoUrl", label: "Logo path", hint: "Default /ais-logo.png" },
          { name: "invoiceStampUrl", label: "Signature stamp path", hint: "Default /ais-stamp.png" },
          { name: "bankAccountName", label: "Bank account holder" },
          { name: "bankName", label: "Bank name" },
          { name: "bankAccountNumber", label: "Account number" },
          { name: "bankIfsc", label: "IFSC" },
          { name: "bankBranch", label: "Branch" },
          { name: "bankAccountType", label: "Account type" },
          { name: "quoteTerms", label: "Quotation terms", multiline: true },
          { name: "invoiceTerms", label: "Tax invoice terms", multiline: true },
          { name: "proformaTerms", label: "Proforma terms", multiline: true },
        ]}
      />
    </>
  );
}
