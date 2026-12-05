"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCan } from "@/components/admin/admin-access";
import { adminFetch } from "@/lib/admin-fetch";
import { documentNoun, type DocumentKind } from "@/lib/invoice-kind";

export function InvoiceActions({
  id,
  number,
  kind = "TAX_INVOICE",
  status,
  customerEmail,
  deductsStock = true,
}: {
  id: string;
  number: string;
  kind?: DocumentKind;
  status: string;
  customerEmail: string | null;
  deductsStock?: boolean;
}) {
  const router = useRouter();
  const [to, setTo] = useState(customerEmail ?? "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const canUpdate = useCan("orders.update");

  async function download() {
    setBusy("pdf");
    setMessage("");
    const response = await fetch(`/api/admin/invoices/${id}/pdf`, { credentials: "include" });
    if (!response.ok) {
      setMessage("Could not generate PDF");
      setBusy(null);
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${number}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
    setBusy(null);
  }

  async function email() {
    setBusy("email");
    setMessage("");
    try {
      await adminFetch(`/api/admin/invoices/${id}/email`, {
        method: "POST",
        body: JSON.stringify({ to }),
      });
      setMessage(`Invoice emailed to ${to}`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Email failed");
    } finally {
      setBusy(null);
    }
  }

  async function finalize() {
    setBusy("final");
    setMessage("");
    try {
      await adminFetch(`/api/admin/invoices/${id}/finalize`, { method: "POST", body: "{}" });
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not finalize");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-navy">PDF & email</h2>
      <p className="text-sm text-slate-600">
        Download a {documentNoun(kind)} PDF matching your Zoho layout, including the product main photo.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={download}
          disabled={busy !== null}
          className="rounded-xl bg-gold px-4 py-2 text-sm font-bold text-navy disabled:opacity-60"
        >
          {busy === "pdf" ? "Preparing…" : "Download PDF"}
        </button>
        {status === "DRAFT" && canUpdate ? (
          <button
            type="button"
            onClick={finalize}
            disabled={busy !== null}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            {busy === "final"
              ? "Issuing…"
              : deductsStock
                ? "Finalize & deduct stock"
                : `Issue ${documentNoun(kind)}`}
          </button>
        ) : null}
      </div>
      {canUpdate ? (
        <>
      <label className="block text-sm font-medium">
        Send to
        <input
          type="email"
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </label>
      <button
        type="button"
        onClick={email}
        disabled={busy !== null || !to}
        className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-60"
      >
        {busy === "email" ? "Sending…" : `Email ${documentNoun(kind)} PDF`}
      </button>
        </>
      ) : null}
      {message ? <p className="text-sm text-slate-600">{message}</p> : null}
    </div>
  );
}
