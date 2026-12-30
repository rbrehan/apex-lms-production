import React, { useEffect, useMemo, useState } from "react";
import {
  UserPlus,
  Pencil,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { backendClient } from "../../api/backendClient";
import { AddStudentModal } from "../../components/modals/AddStudentModal";

type Category = "Regular" | "Competitive Exam Courses";

type Enquiry = {
  id: string;
  student_name: string;
  parent_name: string;
  phone: string;
  email: string | null;
  previous_school: string | null;
  category: Category;
  class_applied: string | null;
  course_name: string | null;
  source: string | null;
  notes: string | null;
  status: "new" | "contacted" | "interested" | "converted" | "rejected";
  student_id: string | null;
  created_at: string;
};

const PAGE_SIZE = 10;

const emptyForm = {
  student_name: "",
  parent_name: "",
  phone: "",
  email: "",
  previous_school: "",
  category: "Regular" as Category,
  class_applied: "",
  course_name: "",
  source: "Walk-in",
  notes: "",
};

const API = "/admission-enquiries";

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 " +
  "bg-slate-50/70 px-3.5 py-3 text-sm text-slate-800 " +
  "placeholder:text-slate-400 outline-none transition-all " +
  "focus:border-blue-400 focus:bg-white focus:ring-4 " +
  "focus:ring-blue-500/10 hover:border-slate-300 " +
  "dark:border-slate-700 dark:bg-slate-900 " +
  "dark:text-slate-100 dark:focus:bg-slate-900";

const labelClass =
  "block text-sm font-medium text-slate-700 " +
  "dark:text-slate-200";

export default function AdmissionEnquiryPage() {
  const { showToast } = useApp();

  const [form, setForm] = useState(emptyForm);
  const [rows, setRows] = useState<Enquiry[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await backendClient.request<Enquiry[]>(API);
      setRows(Array.isArray(data) ? data : []);
    } catch (error: any) {
      showToast("Loading failed", error.message, "warning");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateField = (key: keyof typeof emptyForm, value: string) => {
    setForm((old) => ({ ...old, [key]: value }));
  };

  const saveEnquiry = async (event: React.FormEvent) => {
    event.preventDefault();

    if (
      form.category === "Regular" &&
      !form.class_applied.trim()
    ) {
      showToast("Required field", "Enter the class applying for.", "warning");
      return;
    }

    if (
      form.category === "Competitive Exam Courses" &&
      !form.course_name.trim()
    ) {
      showToast("Required field", "Enter the competitive exam course.", "warning");
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        await backendClient.request(`${API}/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
      } else {
        await backendClient.request(API, {
          method: "POST",
          body: JSON.stringify(form),
        });
      }

      showToast(
        "Saved",
        editingId ? "Enquiry updated successfully." : "Enquiry saved successfully.",
        "success",
      );

      setForm(emptyForm);
      setEditingId(null);
      await load();
    } catch (error: any) {
      showToast("Save failed", error.message, "warning");
    } finally {
      setSaving(false);
    }
  };

  const editEnquiry = (row: Enquiry) => {
    if (row.student_id) return;

    setEditingId(row.id);
    setForm({
      student_name: row.student_name,
      parent_name: row.parent_name,
      phone: row.phone,
      email: row.email || "",
      previous_school: row.previous_school || "",
      category: row.category,
      class_applied: row.class_applied || "",
      course_name: row.course_name || "",
      source: row.source || "Walk-in",
      notes: row.notes || "",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateStatus = async (row: Enquiry, status: Enquiry["status"]) => {
    try {
      await backendClient.request(`${API}/${row.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (error: any) {
      showToast("Status update failed", error.message, "warning");
    }
  };

  const deleteEnquiry = async () => {
    if (!deleteId) return;

    try {
      await backendClient.request(`${API}/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      showToast("Deleted", "Enquiry deleted successfully.", "success");
      await load();
    } catch (error: any) {
      showToast("Delete failed", error.message, "warning");
    }
  };

  const startStudentAdmission = (row: Enquiry) => {
    if (row.student_id) return;
    setSelectedEnquiry(row);
    setStudentModalOpen(true);
  };

  const linkCreatedStudent = async (student: any) => {
    if (!selectedEnquiry) return;

    try {
      await backendClient.request(`${API}/${selectedEnquiry.id}`, {
        method: "PATCH",
        body: JSON.stringify({ student_id: student.id }),
      });

      showToast(
        "Admission linked",
        "Student created and linked to the enquiry.",
        "success",
      );

      setStudentModalOpen(false);
      setSelectedEnquiry(null);
      await load();
    } catch (error: any) {
      showToast(
        "Student created, but linking failed",
        error.message,
        "warning",
      );
    }
  };

  const modalInitialData = useMemo(() => {
    if (!selectedEnquiry) return undefined;

    return {
      name: selectedEnquiry.student_name,
      parentName: selectedEnquiry.parent_name,
      parentPhone: selectedEnquiry.phone,
      parentEmail: selectedEnquiry.email || "",
      className:
        selectedEnquiry.category === "Regular"
          ? selectedEnquiry.class_applied || ""
          : "",
      referralSource: selectedEnquiry.source || "Walk-in",
    };
  }, [selectedEnquiry]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesSearch =
        !q ||
        row.student_name.toLowerCase().includes(q) ||
        row.parent_name.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        (row.course_name || "").toLowerCase().includes(q) ||
        (row.class_applied || "").toLowerCase().includes(q);

      const matchesCategory =
        categoryFilter === "All" || row.category === categoryFilter;

      const matchesStatus =
        statusFilter === "All" || row.status === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [rows, search, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Admission Enquiry</h1>
          <p className="mt-1 text-sm text-slate-500">
            Record and manage Regular and Competitive Exam admission enquiries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
        >
          <RefreshCw size={15} className="mr-2 inline" />
          Refresh
        </button>
      </div>

      {/* ENQUIRY FORM */}
      <form
        onSubmit={saveEnquiry}
        className="space-y-5 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950"
      >
        <h2 className="text-lg font-bold">
          {editingId ? "Update Enquiry" : "New Admission Enquiry"}
        </h2>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200">
            Admission Category *
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["Regular", "Regular Admission"],
              ["Competitive Exam Courses", "Competitive Exam Admission"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setForm((old) => ({
                    ...old,
                    category: value,
                    class_applied: "",
                    course_name: "",
                  }));
                }}
                className={`rounded-xl border p-4 text-left text-sm font-semibold transition-all ${
                  form.category === value
                    ? "border-blue-400 bg-blue-50 text-blue-700 shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className={labelClass}>
            Student Name *
            <input
              required
              className={inputClass}
              value={form.student_name}
              onChange={(e) => updateField("student_name", e.target.value)}
              placeholder="Enter student name"
            />
          </label>

          <label className={labelClass}>
            Parent / Guardian Name *
            <input
              required
              className={inputClass}
              value={form.parent_name}
              onChange={(e) => updateField("parent_name", e.target.value)}
              placeholder="Enter parent or guardian name"
            />
          </label>

          <label className={labelClass}>
            Contact Number *
            <input
              required
              type="tel"
              className={inputClass}
              value={form.phone}
              onChange={(e) => updateField("phone", e.target.value)}
              placeholder="+91 98765 00000"
            />
          </label>

          <label className={labelClass}>
            Email
            <input
              type="email"
              className={inputClass}
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              placeholder="guardian@example.com"
            />
          </label>

          <label className={labelClass}>
            Previous School
            <input
              className={inputClass}
              value={form.previous_school}
              onChange={(e) => updateField("previous_school", e.target.value)}
              placeholder="Enter previous school"
            />
          </label>

          {form.category === "Regular" ? (
            <label className={labelClass}>
              Class Applying For *
              <input
                required
                className={inputClass}
                placeholder="e.g. Standard 8"
                value={form.class_applied}
                onChange={(e) => updateField("class_applied", e.target.value)}
              />
            </label>
          ) : (
            <label className={labelClass}>
              Competitive Exam Course *
              <input
                required
                className={inputClass}
                placeholder="e.g. JEE / NEET / MHT-CET"
                value={form.course_name}
                onChange={(e) => updateField("course_name", e.target.value)}
              />
            </label>
          )}

          <label className={labelClass}>
            Enquiry Source
            <select
              className={inputClass}
              value={form.source}
              onChange={(e) => updateField("source", e.target.value)}
            >
              {[
                "Walk-in",
                "Website",
                "Advertisement",
                "Social Media",
                "Existing Parent",
                "Staff Reference",
                "Other",
              ].map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label className={`${labelClass} md:col-span-2`}>
            Notes
            <textarea
              rows={3}
              className={inputClass}
              value={form.notes}
              onChange={(e) => updateField("notes", e.target.value)}
              placeholder="Additional notes or follow-up details"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center rounded-xl
            bg-blue-600 px-6 py-3 text-sm font-semibold text-white
            shadow-sm transition-all hover:bg-blue-700
            disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving
              ? "Saving Enquiry..."
              : editingId
                ? "Update Enquiry"
                : "Save Enquiry"}
          </button>

          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
              className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {/* ENQUIRY TABLE */}
      <section className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Admission Enquiry Records</h2>
            <p className="text-xs text-slate-500">
              {filtered.length} enquiry record(s)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search student, guardian, phone..."
              className="w-60 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition-all focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-800 outline-none transition-all focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="All">All Categories</option>
              <option value="Regular">Regular</option>
              <option value="Competitive Exam Courses">Competitive Exam</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-800 outline-none transition-all focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="All">All Statuses</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="interested">Interested</option>
              <option value="converted">Converted</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Loading enquiries...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900">
                <tr>
                  <th className="p-3">Student</th>
                  <th className="p-3">Guardian</th>
                  <th className="p-3">Contact</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Class / Course</th>
                  <th className="p-3">Enquiry Date</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleRows.map((row) => (
                  <tr key={row.id}>
                    <td className="p-3 font-semibold">{row.student_name}</td>
                    <td className="p-3">{row.parent_name}</td>
                    <td className="p-3">{row.phone}</td>
                    <td className="p-3">
                      {row.category === "Regular" ? "Regular" : "Competitive Exam"}
                    </td>
                    <td className="p-3">
                      {row.category === "Regular"
                        ? row.class_applied || "—"
                        : row.course_name || "—"}
                    </td>
                    <td className="p-3">
                      {new Date(row.created_at).toLocaleDateString("en-IN")}
                    </td>
                    <td className="p-3">
                      <select
                        value={row.status}
                        disabled={!!row.student_id}
                        onChange={(e) =>
                          void updateStatus(row, e.target.value as Enquiry["status"])
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        {[
                          ["new", "New"],
                          ["contacted", "Contacted"],
                          ["interested", "Interested"],
                          ["converted", "Converted"],
                          ["rejected", "Rejected"],
                        ].map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        {!row.student_id ? (
                          <button
                            type="button"
                            onClick={() => startStudentAdmission(row)}
                            className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-all hover:bg-blue-700"
                          >
                            <UserPlus size={13} className="mr-1 inline" />
                            Add Student
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-700">
                            Student linked
                          </span>
                        )}

                        {!row.student_id && (
                          <button
                            type="button"
                            onClick={() => editEnquiry(row)}
                            className="rounded-lg border border-slate-200 p-2 transition-all hover:bg-slate-50 dark:border-slate-700"
                            title="Edit"
                          >
                            <Pencil size={14} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setDeleteId(row.id)}
                          className="rounded-lg border border-slate-200 p-2 text-red-600 transition-all hover:bg-red-50 dark:border-slate-700"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {!visibleRows.length && (
                  <tr>
                    <td colSpan={8} className="p-10 text-center text-slate-500">
                      No admission enquiries found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40 dark:border-slate-700"
            >
              Previous
            </button>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40 dark:border-slate-700"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 dark:bg-slate-900">
            <h3 className="text-lg font-bold">Delete enquiry?</h3>
            <p className="mt-2 text-sm text-slate-500">
              This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setDeleteId(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={() => void deleteEnquiry()}
                className="rounded-lg bg-red-600 px-4 py-2 text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <AddStudentModal
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        initialData={modalInitialData}
        onCreated={linkCreatedStudent}
      />
    </div>
  );
}