"use client";

import { FormEvent, useMemo, useState } from "react";
import { adminFetch } from "@/lib/admin-fetch";
import { OWNER_ROLE_ID, permissionCatalog, type PermissionKey } from "@/lib/permissions";

export type AccessRole = {
  id: string;
  name: string;
  slug: string;
  description: string;
  system: boolean;
  userCount: number;
  permissionIds: string[];
};

const groups = [...new Set(permissionCatalog.map((item) => item.groupName))];

export function RolesManager({ initial }: { initial: AccessRole[] }) {
  const [roles, setRoles] = useState(initial);
  const [selectedId, setSelectedId] = useState(initial[0]?.id ?? "");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  const selected = roles.find((role) => role.id === selectedId) ?? roles[0];
  const selectedKeys = useMemo(() => new Set(selected?.permissionIds ?? []), [selected]);

  async function refresh(nextId?: string) {
    const payload = (await adminFetch("/api/admin/roles")) as { roles: AccessRole[] };
    setRoles(payload.roles);
    if (nextId) {
      setSelectedId(nextId);
    }
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const payload = (await adminFetch("/api/admin/roles", {
        method: "POST",
        body: JSON.stringify({ name, description, permissionIds: [] }),
      })) as { role: AccessRole };
      setName("");
      setDescription("");
      await refresh(payload.role.id);
      setMessage("Role created. Tick the operations it may run, then save.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create role");
    } finally {
      setPending(false);
    }
  }

  async function savePermissions(permissionIds: string[]) {
    if (!selected) {
      return;
    }
    setPending(true);
    setMessage("");
    try {
      await adminFetch(`/api/admin/roles/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({ permissionIds }),
      });
      await refresh(selected.id);
      setMessage(`Saved permissions for ${selected.name}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save permissions");
    } finally {
      setPending(false);
    }
  }

  function toggle(key: PermissionKey) {
    if (!selected || selected.id === OWNER_ROLE_ID) {
      return;
    }
    const next = new Set(selectedKeys);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    void savePermissions([...next]);
  }

  async function removeRole() {
    if (!selected || selected.system) {
      return;
    }
    if (!window.confirm(`Delete role “${selected.name}”?`)) {
      return;
    }
    setPending(true);
    setMessage("");
    try {
      await adminFetch(`/api/admin/roles/${selected.id}`, { method: "DELETE" });
      await refresh(OWNER_ROLE_ID);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not delete role");
    } finally {
      setPending(false);
    }
  }

  if (!selected) {
    return <p className="text-sm text-slate-500">No roles yet.</p>;
  }

  const locked = selected.id === OWNER_ROLE_ID;

  return (
    <div className="grid gap-6 xl:grid-cols-[16rem_1fr]">
      <div className="space-y-3">
        <div className="rounded-xl bg-white p-3 shadow-sm">
          <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Roles</p>
          <ul className="space-y-1">
            {roles.map((role) => (
              <li key={role.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(role.id)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                    role.id === selected.id ? "bg-navy text-white" : "text-navy hover:bg-slate-50"
                  }`}
                >
                  <span className="block font-semibold">{role.name}</span>
                  <span className={`block text-[11px] ${role.id === selected.id ? "text-white/70" : "text-slate-500"}`}>
                    {role.userCount} {role.userCount === 1 ? "user" : "users"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <form onSubmit={onCreate} className="space-y-2 rounded-xl bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-navy">New role</h2>
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Role name"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What this role is for"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-gold px-3 py-2 text-xs font-bold text-navy disabled:opacity-60"
          >
            Create role
          </button>
        </form>
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-navy">{selected.name}</h2>
            <p className="mt-1 text-sm text-slate-600">{selected.description}</p>
          </div>
          {selected.system ? (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              System role
            </span>
          ) : (
            <button type="button" onClick={removeRole} className="text-xs font-semibold text-rose-700">
              Delete role
            </button>
          )}
        </div>
        {locked ? (
          <p className="mt-3 text-sm text-slate-500">Owner always has every operation. These boxes cannot be changed.</p>
        ) : (
          <p className="mt-3 text-sm text-slate-500">Tick the operations this role may run. Changes save immediately.</p>
        )}

        <div className="mt-5 space-y-5">
          {groups.map((group) => (
            <section key={group}>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{group}</h3>
              <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {permissionCatalog
                  .filter((item) => item.groupName === group)
                  .map((item) => (
                    <li key={item.id} className="flex items-start gap-3 px-3 py-2.5">
                      <input
                        type="checkbox"
                        className="mt-1 accent-navy"
                        checked={locked || selectedKeys.has(item.id)}
                        disabled={locked || pending}
                        onChange={() => toggle(item.id)}
                        aria-label={item.label}
                      />
                      <div>
                        <p className="text-sm font-medium text-navy">{item.label}</p>
                        <p className="text-xs text-slate-500">{item.description}</p>
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
        {message ? <p className="mt-4 text-sm text-slate-600">{message}</p> : null}
      </div>
    </div>
  );
}
