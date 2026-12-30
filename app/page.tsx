
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../src/lib/supabase";

type Incident = {
  id: number;
  title: string;
  description: string | null;
  category: string | null;
  priority: string | null;
  status: string;
  assigned_to: string | null;
  root_cause: string | null;
  resolution_notes: string | null;
  created_at: string;
  sla_deadline: string | null;
  resolved_at: string | null;
};

const priorities = ["Critical", "High", "Medium", "Low"];
const categories = ["Application", "Database", "Network", "Access", "Data"];
const statuses = ["Open", "In Progress", "Resolved"];

const priorityStyle: Record<string, string> = {
  Critical: "bg-red-100 text-red-700",
  High: "bg-orange-100 text-orange-700",
  Medium: "bg-amber-100 text-amber-700",
  Low: "bg-blue-100 text-blue-700",
};

const statusStyle: Record<string, string> = {
  Open: "bg-red-50 text-red-700",
  "In Progress": "bg-blue-50 text-blue-700",
  Resolved: "bg-emerald-50 text-emerald-700",
};

const slaHours: Record<string, number> = {
  Critical: 4,
  High: 8,
  Medium: 24,
  Low: 72,
};

const emptyForm = {
  title: "",
  description: "",
  category: "Application",
  priority: "Medium",
  status: "Open",
  assigned_to: "",
  root_cause: "",
  resolution_notes: "",
};

function hoursBetween(start: string, end: string) {
  return Math.max(
    0,
    (new Date(end).getTime() - new Date(start).getTime()) / 3600000
  );
}

function BarRow({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const width = total ? (count / total) * 100 : 0;

  return (
    <div>
      <div className="mb-1.5 flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-semibold">{count}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

export default function Home() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState<number | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);

  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [search, setSearch] = useState("");

  async function loadIncidents() {
    setLoading(true);

    const { data, error: fetchError } = await supabase
      .from("incidents")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setIncidents((data ?? []) as Incident[]);
      setError("");
    }

    setLoading(false);
  }

  useEffect(() => {
    const updateNow = () => setNow(Date.now());
    updateNow();

    const intervalId = window.setInterval(updateNow, 60000);

    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    loadIncidents();
  }, []);

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setNotice("");
    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // Corrected Manage function
  function startEdit(item: Incident) {
    setEditingId(item.id);

    setForm({
      title: item.title || "",
      description: item.description || "",
      category: item.category || "Application",
      priority: item.priority || "Medium",
      status: item.status || "Open",
      assigned_to: item.assigned_to || "",
      root_cause: item.root_cause || "",
      resolution_notes: item.resolution_notes || "",
    });

    setError("");
    setNotice("");
    setShowForm(true);

    // Automatically bring the edit form into view
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  }

  async function saveIncident(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.title.trim()) {
      setError("Please enter an incident title.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    const currentTime = new Date().toISOString();

    if (editingId === null) {
      const deadline = new Date(
        Date.now() + slaHours[form.priority] * 3600000
      ).toISOString();

      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        category: form.category,
        priority: form.priority,
        status: form.status,
        assigned_to: form.assigned_to.trim() || null,
        root_cause: form.root_cause.trim() || null,
        resolution_notes: form.resolution_notes.trim() || null,
        created_at: currentTime,
        sla_deadline: deadline,
        resolved_at: form.status === "Resolved" ? currentTime : null,
      };

      const { error: insertError } = await supabase
        .from("incidents")
        .insert(payload);

      if (insertError) {
        setError(insertError.message);
        setSaving(false);
        return;
      }

      setNotice("Incident created successfully.");
    } else {
      const existing = incidents.find((item) => item.id === editingId);

      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        category: form.category,
        priority: form.priority,
        status: form.status,
        assigned_to: form.assigned_to.trim() || null,
        root_cause: form.root_cause.trim() || null,
        resolution_notes: form.resolution_notes.trim() || null,
        resolved_at:
          form.status === "Resolved"
            ? existing?.resolved_at || currentTime
            : null,
      };

      const { error: updateError } = await supabase
        .from("incidents")
        .update(payload)
        .eq("id", editingId);

      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }

      setNotice("Incident updated successfully.");
    }

    setShowForm(false);
    setForm(emptyForm);
    setEditingId(null);

    await loadIncidents();

    setSaving(false);
  }

  const openCount = incidents.filter(
    (item) => item.status === "Open"
  ).length;

  const progressCount = incidents.filter(
    (item) => item.status === "In Progress"
  ).length;

  const resolvedCount = incidents.filter(
    (item) => item.status === "Resolved"
  ).length;

  const criticalCount = incidents.filter(
    (item) => item.priority === "Critical"
  ).length;

  const slaTracked = incidents.filter((item) => item.sla_deadline);

  const slaBreached = slaTracked.filter((item) => {
    const deadline = new Date(item.sla_deadline as string).getTime();

    if (item.status === "Resolved") {
      return item.resolved_at
        ? new Date(item.resolved_at).getTime() > deadline
        : false;
    }

    return now !== null && deadline < now;
  }).length;

  const slaWithin = slaTracked.length - slaBreached;

  const slaCompliance = slaTracked.length
    ? Math.round((slaWithin / slaTracked.length) * 100)
    : 100;

  const averageResolution = useMemo(() => {
    const resolved = incidents.filter(
      (item) => item.status === "Resolved" && item.resolved_at
    );

    if (!resolved.length) return null;

    const totalHours = resolved.reduce(
      (sum, item) =>
        sum + hoursBetween(item.created_at, item.resolved_at as string),
      0
    );

    return totalHours / resolved.length;
  }, [incidents]);

  const dataQualityIssues = incidents.filter(
    (item) =>
      !item.title?.trim() ||
      !item.category ||
      !item.priority ||
      !item.status
  ).length;

  const filtered = incidents.filter((item) => {
    const matchesStatus =
      statusFilter === "All" || item.status === statusFilter;

    const matchesPriority =
      priorityFilter === "All" || item.priority === priorityFilter;

    const matchesCategory =
      categoryFilter === "All" || item.category === categoryFilter;

    const query = search.trim().toLowerCase();

    const matchesSearch =
      !query ||
      [
        item.title,
        item.description,
        item.assigned_to,
        item.category,
        item.priority,
        `INC-${1000 + item.id}`,
      ].some((value) => (value || "").toLowerCase().includes(query));

    return (
      matchesStatus &&
      matchesPriority &&
      matchesCategory &&
      matchesSearch
    );
  });

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-700">
        Loading NEXUS OPS dashboard...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-800">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 bg-slate-950 p-6 text-white lg:block">
        <h1 className="mb-2 text-xl font-bold">
          NEXUS<span className="text-cyan-400">OPS</span>
        </h1>

        <p className="text-xs text-slate-400">
          IT Operations Management
        </p>

        <div className="mt-10 rounded-lg bg-cyan-500/15 px-4 py-3 text-sm text-cyan-300">
          ▦ &nbsp; Overview
        </div>

        <div className="mt-2 px-4 py-3 text-sm text-slate-400">
          ◉ &nbsp; Incidents
        </div>

        <div className="px-4 py-3 text-sm text-slate-400">
          ◷ &nbsp; SLA Monitoring
        </div>

        <div className="px-4 py-3 text-sm text-slate-400">
          ▤ &nbsp; Reports & Analytics
        </div>

        <div className="absolute bottom-6 text-xs text-slate-500">
          Enterprise IT Operations
          <br />
          Monitoring Platform
        </div>
      </aside>

      <section className="lg:ml-64">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b bg-white px-5 py-5 md:px-9">
          <div>
            <p className="text-xs text-slate-500">
              Workspace / Overview
            </p>
            <h2 className="mt-1 text-xl font-bold">
              Operations Dashboard
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
              Public Interactive View
            </span>

            <button
              type="button"
              onClick={startCreate}
              className="rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700"
            >
              + Create Incident
            </button>
          </div>
        </header>

        <div className="p-5 md:p-9">
          <div className="mb-7">
            <h2 className="text-2xl font-bold">
              Welcome to NEXUS OPS
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Monitor and manage incidents and IT service performance.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-700">
              {notice}
            </div>
          )}

          {showForm && (
            <section className="mb-7 rounded-xl border border-cyan-200 bg-white p-5 shadow-sm md:p-6">
              <div className="mb-5 flex items-center justify-between">
                <h3 className="text-lg font-bold">
                  {editingId === null
                    ? "Create New Incident"
                    : `Manage Incident · INC-${1000 + editingId}`}
                </h3>

                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50"
                >
                  Close
                </button>
              </div>

              <form
                onSubmit={saveIncident}
                className="grid gap-4 md:grid-cols-2"
              >
                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm font-medium">
                    Incident Title *
                  </label>

                  <input
                    required
                    maxLength={150}
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    className="w-full rounded-lg border p-3 text-sm"
                    placeholder="Example: Users unable to access database"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm font-medium">
                    Description
                  </label>

                  <textarea
                    maxLength={2000}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    className="w-full rounded-lg border p-3 text-sm"
                    rows={3}
                    placeholder="Describe the incident..."
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Category
                  </label>

                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full rounded-lg border p-3 text-sm"
                  >
                    {categories.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Priority
                  </label>

                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value })
                    }
                    className="w-full rounded-lg border p-3 text-sm"
                  >
                    {priorities.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Status
                  </label>

                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                    className="w-full rounded-lg border p-3 text-sm"
                  >
                    {statuses.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Assigned To
                  </label>

                  <input
                    maxLength={100}
                    value={form.assigned_to}
                    onChange={(e) =>
                      setForm({ ...form, assigned_to: e.target.value })
                    }
                    className="w-full rounded-lg border p-3 text-sm"
                    placeholder="IT Support"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Root Cause
                  </label>

                  <input
                    maxLength={1000}
                    value={form.root_cause}
                    onChange={(e) =>
                      setForm({ ...form, root_cause: e.target.value })
                    }
                    className="w-full rounded-lg border p-3 text-sm"
                    placeholder="Root cause (optional)"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Resolution Notes
                  </label>

                  <input
                    maxLength={1000}
                    value={form.resolution_notes}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        resolution_notes: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border p-3 text-sm"
                    placeholder="Resolution details (optional)"
                  />
                </div>

                <div className="flex flex-wrap gap-3 pt-2 md:col-span-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-cyan-600 px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingId === null
                        ? "Create Incident"
                        : "Save Changes"}
                  </button>

                  <button
                    type="button"
                    onClick={closeForm}
                    className="rounded-lg border px-5 py-3 text-sm hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Total Incidents", value: incidents.length },
              { label: "Open Incidents", value: openCount },
              { label: "In Progress", value: progressCount },
              { label: "Critical Incidents", value: criticalCount },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border bg-white p-5 shadow-sm"
              >
                <p className="text-sm text-slate-500">{item.label}</p>
                <p className="mt-3 text-3xl font-bold">{item.value}</p>
              </div>
            ))}
          </div>

          <section className="mt-7 rounded-xl border bg-white p-5 md:p-6">
            <h3 className="font-bold">SLA Monitoring</h3>

            <p className="mt-1 text-xs text-slate-500">
              Active incidents past their deadline are marked as breached.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg bg-emerald-50 p-4">
                <p className="text-sm text-emerald-800">Within SLA</p>
                <p className="mt-2 text-2xl font-bold text-emerald-700">
                  {slaWithin}
                </p>
              </div>

              <div className="rounded-lg bg-red-50 p-4">
                <p className="text-sm text-red-800">SLA Breached</p>
                <p className="mt-2 text-2xl font-bold text-red-700">
                  {slaBreached}
                </p>
              </div>

              <div className="rounded-lg bg-cyan-50 p-4">
                <p className="text-sm text-cyan-800">SLA Compliance</p>
                <p className="mt-2 text-2xl font-bold text-cyan-700">
                  {slaCompliance}%
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs text-slate-500">
              {slaTracked.length} incident(s) have an SLA deadline. Targets:
              Critical 4h, High 8h, Medium 24h, Low 72h.
            </p>
          </section>

          <section className="mt-7 rounded-xl border bg-white p-5 md:p-6">
            <h3 className="font-bold">Reports & Analytics</h3>

            <p className="mt-1 text-xs text-slate-500">
              Calculated from incident records stored in Supabase.
            </p>

            <div className="mb-6 mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Resolved Incidents</p>
                <p className="mt-2 text-2xl font-bold">{resolvedCount}</p>
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">
                  Average Resolution Time
                </p>
                <p className="mt-2 text-2xl font-bold">
                  {averageResolution === null
                    ? "—"
                    : `${averageResolution.toFixed(1)} hrs`}
                </p>
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Data Quality Issues</p>
                <p className="mt-2 text-2xl font-bold">
                  {dataQualityIssues}
                </p>
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Resolution Rate</p>
                <p className="mt-2 text-2xl font-bold">
                  {incidents.length
                    ? Math.round((resolvedCount / incidents.length) * 100)
                    : 0}%
                </p>
              </div>
            </div>

            <div className="grid gap-7 lg:grid-cols-2">
              <div>
                <h4 className="mb-4 text-sm font-semibold">
                  Incidents by Priority
                </h4>

                <div className="space-y-4">
                  {priorities.map((value) => (
                    <BarRow
                      key={value}
                      label={value}
                      count={
                        incidents.filter(
                          (item) => item.priority === value
                        ).length
                      }
                      total={incidents.length}
                      color={
                        value === "Critical"
                          ? "bg-red-500"
                          : value === "High"
                            ? "bg-orange-500"
                            : value === "Medium"
                              ? "bg-amber-500"
                              : "bg-blue-500"
                      }
                    />
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-4 text-sm font-semibold">
                  Incidents by Category
                </h4>

                <div className="space-y-4">
                  {categories.map((value) => (
                    <BarRow
                      key={value}
                      label={value}
                      count={
                        incidents.filter(
                          (item) => item.category === value
                        ).length
                      }
                      total={incidents.length}
                      color="bg-cyan-600"
                    />
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-4 text-sm font-semibold">
                  Status Distribution
                </h4>

                <div className="space-y-4">
                  {statuses.map((value) => (
                    <BarRow
                      key={value}
                      label={value}
                      count={
                        incidents.filter(
                          (item) => item.status === value
                        ).length
                      }
                      total={incidents.length}
                      color={
                        value === "Open"
                          ? "bg-red-500"
                          : value === "In Progress"
                            ? "bg-blue-500"
                            : "bg-emerald-500"
                      }
                    />
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-4 text-sm font-semibold">
                  Operational Summary
                </h4>

                <div className="space-y-3 text-sm text-slate-600">
                  <div className="flex justify-between">
                    <span>Total tracked incidents</span>
                    <strong>{incidents.length}</strong>
                  </div>

                  <div className="flex justify-between">
                    <span>Unresolved incidents</span>
                    <strong>{openCount + progressCount}</strong>
                  </div>

                  <div className="flex justify-between">
                    <span>Incidents with SLA deadline</span>
                    <strong>{slaTracked.length}</strong>
                  </div>

                  <div className="flex justify-between">
                    <span>Required fields missing</span>
                    <strong>{dataQualityIssues}</strong>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="mt-7 grid gap-5 xl:grid-cols-3">
            <div className="rounded-xl border bg-white p-6 xl:col-span-2">
              <h3 className="font-bold">Incident Status Overview</h3>

              <p className="mt-1 text-xs text-slate-500">
                Current distribution of recorded incidents
              </p>

              <div className="mt-7 space-y-5">
                {[
                  {
                    label: "Open",
                    count: openCount,
                    color: "bg-red-500",
                  },
                  {
                    label: "In Progress",
                    count: progressCount,
                    color: "bg-blue-500",
                  },
                  {
                    label: "Resolved",
                    count: resolvedCount,
                    color: "bg-emerald-500",
                  },
                ].map((item) => (
                  <BarRow
                    key={item.label}
                    label={item.label}
                    count={item.count}
                    total={incidents.length}
                    color={item.color}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-xl border bg-white p-6">
              <h3 className="font-bold">Service Health</h3>

              <p className="mt-1 text-xs text-slate-500">
                Illustrative monitoring indicators
              </p>

              <div className="mt-6 space-y-5">
                {[
                  "Application services",
                  "Database services",
                  "Network services",
                ].map((service) => (
                  <div
                    key={service}
                    className="flex justify-between text-sm"
                  >
                    <span>{service}</span>
                    <span className="font-semibold text-emerald-600">
                      Operational
                    </span>
                  </div>
                ))}

                <div className="border-t pt-4 text-xs text-slate-500">
                  Demo environment · Sample monitoring indicators
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7 overflow-hidden rounded-xl border bg-white">
            <div className="border-b p-5">
              <h3 className="font-bold">Incident Register</h3>

              <p className="mt-1 text-xs text-slate-500">
                Search, filter and manage incident records.
              </p>

              <div className="mt-4 grid gap-3 md:grid-cols-4">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title, ID, assignee..."
                  className="rounded-lg border p-2 text-sm"
                />

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border p-2 text-sm"
                >
                  <option>All</option>
                  {statuses.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="rounded-lg border p-2 text-sm"
                >
                  <option>All</option>
                  {priorities.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-lg border p-2 text-sm"
                >
                  <option>All</option>
                  {categories.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    {[
                      "Incident",
                      "Category",
                      "Priority",
                      "Status",
                      "Assignee",
                      "Reported",
                      "SLA Deadline",
                      "Action",
                    ].map((value) => (
                      <th
                        key={value}
                        className="whitespace-nowrap px-5 py-4 font-semibold"
                      >
                        {value}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <p className="font-semibold">
                          INC-{1000 + item.id}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {item.title}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        {item.category || "-"}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            priorityStyle[item.priority || ""] || ""
                          }`}
                        >
                          {item.priority || "-"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            statusStyle[item.status] || ""
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {item.assigned_to || "Unassigned"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                        {new Date(item.created_at).toLocaleString()}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                        {item.sla_deadline
                          ? new Date(item.sla_deadline).toLocaleString()
                          : "Not set"}
                      </td>

                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="rounded-lg border border-cyan-200 px-3 py-2 text-xs font-semibold text-cyan-700 hover:bg-cyan-50"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}

                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="p-8 text-center text-slate-500"
                      >
                        No incidents match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t px-5 py-4 text-xs text-slate-500">
              Showing {filtered.length} of {incidents.length} incidents
            </div>
          </div>

          <footer className="mt-8 pb-5 text-center text-xs text-slate-400">
            NEXUS OPS · Enterprise IT Operations & Incident Monitoring Platform
            <br />
            Public interactive demonstration dashboard
          </footer>
        </div>
      </section>
    </main>
  );
}
