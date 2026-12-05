"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useCan } from "@/components/admin/admin-access";
import { adminFetch } from "@/lib/admin-fetch";

export type RecycledProduct = {
  id: string;
  name: string;
  sku: string | null;
  subcategory: string | null;
  childCategory: string | null;
  deletedAt: string;
  category: { id: string; name: string };
};

function deletedLabel(value: string) {
  return `${new Intl.DateTimeFormat("en-SG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Singapore",
  }).format(new Date(value))} SGT`;
}

function matchesQuery(row: RecycledProduct, needle: string) {
  if (!needle) {
    return true;
  }
  const haystack = [
    row.name,
    row.sku ?? "",
    row.category.name,
    row.subcategory ?? "",
    row.childCategory ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

export function RecycleBin({ rows }: { rows: RecycledProduct[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const canRestore = useCan("recycle.restore");
  const canDeleteForever = useCan("recycle.delete");

  const categories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of rows) {
      if (!seen.has(row.category.id)) {
        seen.set(row.category.id, row.category.name);
      }
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [rows]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (categoryId !== "all" && row.category.id !== categoryId) {
        return false;
      }
      return matchesQuery(row, needle);
    });
  }, [rows, categoryId, query]);

  const visibleIds = visible.map((row) => row.id);
  const selectedVisible = selectedIds.filter((id) => visibleIds.includes(id));
  const allVisibleSelected = visibleIds.length > 0 && selectedVisible.length === visibleIds.length;
  const busy = pendingId !== "";

  function search(event: FormEvent) {
    event.preventDefault();
    setQuery(draftQuery);
    setSelectedIds([]);
  }

  function toggleOne(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  function toggleSelectAll() {
    setSelectedIds(allVisibleSelected ? [] : visibleIds);
  }

  async function restore(row: RecycledProduct) {
    setPendingId(row.id);
    setError("");
    try {
      await adminFetch(`/api/admin/machines/${row.id}/restore`, { method: "POST" });
      setSelectedIds((current) => current.filter((id) => id !== row.id));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore product");
    } finally {
      setPendingId("");
    }
  }

  async function removeForever(row: RecycledProduct) {
    if (!window.confirm(`Delete “${row.name}” forever? This cannot be restored.`)) {
      return;
    }
    setPendingId(row.id);
    setError("");
    try {
      await adminFetch(`/api/admin/machines/${row.id}?forever=1`, { method: "DELETE" });
      setSelectedIds((current) => current.filter((id) => id !== row.id));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete product");
    } finally {
      setPendingId("");
    }
  }

  async function restoreSelected() {
    const targets = visible.filter((row) => selectedIds.includes(row.id));
    if (targets.length === 0) {
      return;
    }
    setPendingId("bulk");
    setError("");
    const failed: string[] = [];
    for (const row of targets) {
      try {
        await adminFetch(`/api/admin/machines/${row.id}/restore`, { method: "POST" });
      } catch {
        failed.push(row.name);
      }
    }
    setSelectedIds([]);
    setPendingId("");
    if (failed.length) {
      setError(`Could not restore: ${failed.join(", ")}`);
    }
    router.refresh();
  }

  async function removeSelectedForever() {
    const targets = visible.filter((row) => selectedIds.includes(row.id));
    if (targets.length === 0) {
      return;
    }
    if (
      !window.confirm(
        `Delete ${targets.length} ${targets.length === 1 ? "product" : "products"} forever? This cannot be restored.`,
      )
    ) {
      return;
    }
    setPendingId("bulk");
    setError("");
    const failed: string[] = [];
    for (const row of targets) {
      try {
        await adminFetch(`/api/admin/machines/${row.id}?forever=1`, { method: "DELETE" });
      } catch {
        failed.push(row.name);
      }
    }
    setSelectedIds([]);
    setPendingId("");
    if (failed.length) {
      setError(`Could not delete: ${failed.join(", ")}`);
    }
    router.refresh();
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-sm text-slate-500">
        The recycle bin is empty.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <form
        onSubmit={search}
        className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
      >
        <div className="flex flex-col gap-2 lg:flex-row lg:items-end">
          <label className="block lg:w-56">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Filter
            </span>
            <select
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                setSelectedIds([]);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold"
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0 flex-1">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Search
            </span>
            <input
              value={draftQuery}
              onChange={(event) => setDraftQuery(event.target.value)}
              placeholder="Name, SKU, or category"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
            >
              Search
            </button>
            <button
              type="button"
              onClick={toggleSelectAll}
              disabled={visible.length === 0}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-navy disabled:opacity-50"
            >
              {allVisibleSelected ? "Clear selection" : "Select all"}
            </button>
          </div>
        </div>
        {selectedVisible.length > 0 ? (
          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              {selectedVisible.length} selected
            </p>
            <div className="flex flex-wrap gap-2">
              {canRestore ? (
              <button
                type="button"
                disabled={busy}
                onClick={restoreSelected}
                className="rounded-lg bg-navy px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                Restore selected
              </button>
              ) : null}
              {canDeleteForever ? (
              <button
                type="button"
                disabled={busy}
                onClick={removeSelectedForever}
                className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-60"
              >
                Delete selected forever
              </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </form>

      {error ? <p className="text-sm text-rose-600">{error}</p> : null}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-sm text-slate-500">
          No deleted products match that search.
        </div>
      ) : (
        visible.map((row) => {
          const path = [row.category.name, row.subcategory, row.childCategory]
            .filter(Boolean)
            .join(" · ");
          const rowBusy = pendingId === row.id || pendingId === "bulk";
          const checked = selectedIds.includes(row.id);
          return (
            <article
              key={row.id}
              className={`flex flex-col gap-3 rounded-2xl border bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between ${
                checked ? "border-gold ring-2 ring-gold/30" : "border-slate-200"
              }`}
            >
              <div className="flex min-w-0 items-start gap-3">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleOne(row.id)}
                  aria-label={`Select ${row.name}`}
                  className="mt-1 h-4 w-4 shrink-0 accent-navy"
                />
                <div className="min-w-0">
                  <h2 className="font-semibold text-navy">{row.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {row.sku ? `SKU ${row.sku} · ` : ""}
                    {path}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Deleted {deletedLabel(row.deletedAt)}</p>
                </div>
              </div>
              <div className="flex gap-2 sm:shrink-0">
                {canRestore ? (
                <button
                  type="button"
                  disabled={rowBusy}
                  onClick={() => restore(row)}
                  className="rounded-lg bg-navy px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                >
                  Restore
                </button>
                ) : null}
                {canDeleteForever ? (
                <button
                  type="button"
                  disabled={rowBusy}
                  onClick={() => removeForever(row)}
                  className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-60"
                >
                  Delete forever
                </button>
                ) : null}
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
