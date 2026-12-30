
"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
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
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [incidents, setIncidents] = useState<Incident[]>([]);

  // Current time is initialized after the browser loads.
  const [now, setNow] = useState<number | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Application");
  const [priority, setPriority] = useState("Medium");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);

  const [editingIncident, setEditingIncident] = useState<Incident | null>(null);
  const [editStatus, setEditStatus] = useState("Open");
  const [editAssignee, setEditAssignee] = useState("");
  const [editRootCause, setEditRootCause] = useState("");
  const [editResolution, setEditResolution] = useState("");
  const [savingUpdate, setSavingUpdate] = useState(false);

  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [search, setSearch] = useState("");

  // Update the current time in the browser, not during prerendering.
  useEffect(() => {
    const updateNow = () => setNow(Date.now());

    updateNow();

    const intervalId = window.setInterval(updateNow, 60000);

    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;

      if (sessionError) setError(sessionError.message);

      setSession(data.session);
      setChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setIncidents([]);
      return;
    }

    async function loadIncidents() {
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
    }

    loadIncidents();
  }, [session]);

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const { error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (loginError) setError(loginError.message);
  }

  async function logout() {
    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) setError(logoutError.message);
  }

  async function addIncident(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!title.trim()) {
      setError("Please enter an incident title.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    const slaHours: Record<string, number> = {
      Critical: 4,
      High: 8,
      Medium: 24,
      Low: 72,
    };

    const deadline = new Date(
      Date.now() + (slaHours[priority] ?? 24) * 3600000
    ).toISOString();

    const { data, error: insertError } = await supabase
      .from("incidents")
      .insert({
        title: title.trim(),
        description: description.trim() || null,
        category,
        priority,
        status: "Open",
        assigned_to: "Unassigned",
        sla_deadline: deadline,
      })
      .select("*")
      .single();

    if (insertError) {
      setError(insertError.message);
    } else {
      setIncidents((previous) => [data as Incident, ...previous]);
      setTitle("");
      setDescription("");
      setCategory("Application");
      setPriority("Medium");
      setShowForm(false);
      setSuccess("Incident created and saved successfully.");
    }

    setLoading(false);
  }

  function startEditing(item: Incident) {
    setEditingIncident(item);
    setEditStatus(item.status || "Open");
    setEditAssignee(item.assigned_to || "");
    setEditRootCause(item.root_cause || "");
    setEditResolution(item.resolution_notes || "");
    setError("");
    setSuccess("");
  }

  async function saveIncidentUpdate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!editingIncident) return;

    setSavingUpdate(true);
    setError("");
    setSuccess("");

    const updates = {
      status: editStatus,
      assigned_to: editAssignee.trim() || "Unassigned",
      root_cause: editRootCause.trim() || null,
      resolution_notes: editResolution.trim() || null,
      resolved_at:
        editStatus === "Resolved"
          ? editingIncident.resolved_at || new Date().toISOString()
          : null,
    };

    const { data, error: updateError } = await supabase
      .from("incidents")
      .update(updates)
      .eq("id", editingIncident.id)
      .select("*")
      .single();

    if (updateError) {
      setError(updateError.message);
    } else {
      setIncidents((previous) =>
        previous.map((item) =>
          item.id === editingIncident.id ? (data as Incident) : item
        )
      );

      setEditingIncident(null);
      setSuccess("Incident details updated successfully.");
    }

    setSavingUpdate(false);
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

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-700">
        Checking login...
      </main>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5">
        <form
          onSubmit={login}
          className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl"
        >
          <h1 className="text-3xl font-bold text-slate-900">
            NEXUS<span className="text-cyan-600">OPS</span>
          </h1>

          <p className="mb-7 mt-2 text-sm text-slate-500">
            Enterprise IT Operations Login
          </p>

          <label className="text-sm font-semibold">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mb-4 mt-2 w-full rounded-lg border p-3"
            placeholder="Enter your email"
          />

          <label className="text-sm font-semibold">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mb-5 mt-2 w-full rounded-lg border p-3"
            placeholder="Enter your password"
          />

          {error && (
            <p className="mb-4 text-sm text-red-600">{error}</p>
          )}

          <button className="w-full rounded-lg bg-slate-900 p-3 font-semibold text-white hover:bg-slate-800">
            Login
          </button>
        </form>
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
        <header className="flex items-center justify-between border-b bg-white px-5 py-5 md:px-9">
          <div>
            <p className="text-xs text-slate-500">Workspace / Overview</p>
            <h2 className="mt-1 text-xl font-bold">
              Operations Dashboard
            </h2>
          </div>

          <button
            onClick={logout}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700"
          >
            Logout
          </button>
        </header>

        <div className="p-5 md:p-9">
          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold">
                Good morning, Admin
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Monitor incidents and IT service performance.
              </p>
            </div>

            <button
              onClick={() => {
                setShowForm((value) => !value);
                setError("");
                setSuccess("");
              }}
              className="rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
            >
              {showForm ? "Cancel" : "+ Create Incident"}
            </button>
          </div>

          {error && (
            <p className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {success && (
            <p className="mb-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
              {success}
            </p>
          )}

          {showForm && (
            <form
              onSubmit={addIncident}
              className="mb-7 grid gap-4 rounded-xl border bg-white p-5 md:grid-cols-4"
            >
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Describe the incident"
                className="rounded-lg border p-3 text-sm md:col-span-2"
              />

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border p-3 text-sm"
              >
                {categories.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>

              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="rounded-lg border p-3 text-sm"
              >
                {priorities.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Additional incident details (optional)"
                rows={3}
                className="rounded-lg border p-3 text-sm md:col-span-4"
              />

              <button
                disabled={loading}
                className="rounded-lg bg-cyan-700 p-3 text-white hover:bg-cyan-800 disabled:opacity-60 md:col-span-4"
              >
                {loading ? "Saving..." : "Save Incident"}
              </button>
            </form>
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
            <div className="mb-5">
              <h3 className="font-bold">SLA Monitoring</h3>
              <p className="mt-1 text-xs text-slate-500">
                Incident deadlines are assigned by priority. Active incidents
                past their deadline are marked as breached.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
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
              {slaTracked.length} incident(s) currently have an SLA deadline.
              Demo targets: Critical 4h, High 8h, Medium 24h, Low 72h.
            </p>
          </section>

          <section className="mt-7 rounded-xl border bg-white p-5 md:p-6">
            <div className="mb-5">
              <h3 className="font-bold">Reports & Analytics</h3>
              <p className="mt-1 text-xs text-slate-500">
                Live analysis calculated from incident records stored in Supabase.
              </p>
            </div>

            <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Resolved Incidents</p>
                <p className="mt-2 text-2xl font-bold">{resolvedCount}</p>
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Average Resolution Time</p>
                <p className="mt-2 text-2xl font-bold">
                  {averageResolution === null
                    ? "—"
                    : `${averageResolution.toFixed(1)} hrs`}
                </p>
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Data Quality Issues</p>
                <p className="mt-2 text-2xl font-bold">{dataQualityIssues}</p>
              </div>

              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Resolution Rate</p>
                <p className="mt-2 text-2xl font-bold">
                  {incidents.length
                    ? Math.round((resolvedCount / incidents.length) * 100)
                    : 0}
                  %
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
                        incidents.filter((item) => item.priority === value)
                          .length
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
                        incidents.filter((item) => item.category === value)
                          .length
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
                        incidents.filter((item) => item.status === value)
                          .length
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
                    <strong className="text-slate-900">
                      {incidents.length}
                    </strong>
                  </div>

                  <div className="flex justify-between">
                    <span>Unresolved incidents</span>
                    <strong className="text-slate-900">
                      {openCount + progressCount}
                    </strong>
                  </div>

                  <div className="flex justify-between">
                    <span>Incidents with SLA deadline</span>
                    <strong className="text-slate-900">
                      {slaTracked.length}
                    </strong>
                  </div>

                  <div className="flex justify-between">
                    <span>Records with required fields missing</span>
                    <strong className="text-slate-900">
                      {dataQualityIssues}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-5 border-t pt-4 text-xs text-slate-500">
              Note: Average resolution time uses resolved records with a
              recorded resolution timestamp. Analytics update when incident
              data changes.
            </p>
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
              <div className="mb-4">
                <h3 className="font-bold">Incident Register</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Search and filter incidents stored in Supabase.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-4">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title, ID, assignee..."
                  className="rounded-lg border p-2 text-sm md:col-span-1"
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
                          onClick={() => startEditing(item)}
                          className="whitespace-nowrap rounded-lg border border-cyan-700 px-3 py-2 text-xs font-semibold text-cyan-800 hover:bg-cyan-50"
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

          {editingIncident && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
              <form
                onSubmit={saveIncidentUpdate}
                className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
              >
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase text-cyan-700">
                      Incident management
                    </p>
                    <h3 className="mt-1 text-xl font-bold">
                      INC-{1000 + editingIncident.id}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {editingIncident.title}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingIncident(null)}
                    className="rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100"
                  >
                    Close
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-semibold">
                    Status
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="mt-2 w-full rounded-lg border p-3 font-normal"
                    >
                      {statuses.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </label>

                  <label className="text-sm font-semibold">
                    Assigned to
                    <input
                      value={editAssignee}
                      onChange={(e) => setEditAssignee(e.target.value)}
                      placeholder="Team or owner name"
                      className="mt-2 w-full rounded-lg border p-3 font-normal"
                    />
                  </label>

                  <label className="text-sm font-semibold sm:col-span-2">
                    Root cause analysis
                    <textarea
                      value={editRootCause}
                      onChange={(e) => setEditRootCause(e.target.value)}
                      rows={3}
                      placeholder="Describe the identified or suspected root cause"
                      className="mt-2 w-full rounded-lg border p-3 font-normal"
                    />
                  </label>

                  <label className="text-sm font-semibold sm:col-span-2">
                    Resolution notes
                    <textarea
                      value={editResolution}
                      onChange={(e) => setEditResolution(e.target.value)}
                      rows={3}
                      placeholder="Document the resolution or next steps"
                      className="mt-2 w-full rounded-lg border p-3 font-normal"
                    />
                  </label>
                </div>

                <div className="mt-6 flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingIncident(null)}
                    className="rounded-lg border px-5 py-3 text-sm font-semibold hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={savingUpdate}
                    className="rounded-lg bg-cyan-700 px-5 py-3 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-60"
                  >
                    {savingUpdate ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          )}

          <footer className="mt-8 pb-5 text-center text-xs text-slate-400">
            NEXUS OPS · Enterprise IT Operations & Incident Monitoring Platform
          </footer>
        </div>
      </section>
    </main>
  );
}
