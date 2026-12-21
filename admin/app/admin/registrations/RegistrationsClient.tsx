"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Eye, FileText, Search, ShieldCheck, X, XCircle } from "lucide-react";

export interface RegistrationRow {
  id: number;
  registration_no: string;
  student_id: number;
  full_name: string;
  email: string;
  phone: string;
  city?: string;
  course_title: string;
  course_code: string;
  batch_name: string;
  batch_code: string;
  status: string;
  enrollment_type?: string;
  trial_expires_at?: string | null;
  net_payable_pkr: number;
  admin_remarks?: string | null;
  created_at?: string;
  slip_url?: string | null;
  payment_method?: string | null;
  transaction_ref?: string | null;
  payment_status?: string | null;
  slip_uploaded_at?: string | null;
}

const STATUS_TABS = [
  { key: "all", label: "All Applications" },
  { key: "pending_verification", label: "Slip Uploaded (Review)" },
  { key: "trial", label: "Free Trial" },
  { key: "pending", label: "Pending Slip" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

function toAdminFileUrl(slipUrl?: string | null): string | null {
  if (!slipUrl) return null;
  if (slipUrl.startsWith("/cdn/")) {
    return `/api/admin/files/${slipUrl.slice("/cdn/".length)}`;
  }
  return slipUrl;
}

export default function RegistrationsClient({
  initialRegistrations,
}: {
  initialRegistrations: RegistrationRow[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<RegistrationRow[]>(initialRegistrations);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [activeReg, setActiveReg] = useState<RegistrationRow | null>(null);
  const [remarks, setRemarks] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.registration_no?.toLowerCase().includes(q) ||
        r.full_name?.toLowerCase().includes(q) ||
        r.email?.toLowerCase().includes(q) ||
        r.course_title?.toLowerCase().includes(q) ||
        r.course_code?.toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, search]);

  const countsByStatus = useMemo(() => {
    const m: Record<string, number> = { all: rows.length };
    rows.forEach((r) => {
      m[r.status] = (m[r.status] || 0) + 1;
    });
    return m;
  }, [rows]);

  const openModal = (r: RegistrationRow) => {
    setActiveReg(r);
    setRemarks(r.admin_remarks || "");
  };

  const handleAction = async (regId: number, action: "approve" | "trial" | "reject", customRemarks?: string) => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/registrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reg_id: regId,
          action,
          admin_remarks: customRemarks ?? remarks,
          trial_days: 7,
        }),
      });
      const data = (await res.json()) as any;
      if (data?.success) {
        const nextStatus = action === "approve" ? "approved" : action === "trial" ? "trial" : "rejected";
        setRows((prev) =>
          prev.map((item) =>
            item.id === regId
              ? {
                  ...item,
                  status: nextStatus,
                  admin_remarks: customRemarks ?? remarks,
                  payment_status: action === "approve" ? "verified" : action === "reject" ? "rejected" : item.payment_status,
                }
              : item
          )
        );
        setActiveReg(null);
        router.refresh();
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900 font-heading">Admissions Pipeline &amp; Fee Verification</h1>
          <p className="text-sm text-slate-500 mt-1">
            Inspect uploaded fee receipts, confirm course admissions for full LMS access, or manage 7-day trials.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search REG #, student, course..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                active
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {tab.label} ({countsByStatus[tab.key] || 0})
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider">
              <th className="p-4">Application No</th>
              <th className="p-4">Student Profile</th>
              <th className="p-4">Contact Info</th>
              <th className="p-4">Selected Program</th>
              <th className="p-4">Fee &amp; Receipt</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-slate-400">
                  No matching applications found.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const adminSlipUrl = toAdminFileUrl(r.slip_url);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/50">
                    <td className="p-4 font-mono font-bold text-blue-600">{r.registration_no}</td>
                    <td className="p-4">
                      <strong className="text-slate-900 block text-sm">{r.full_name}</strong>
                      <span className="text-slate-400 text-[11px]">{r.city || "Lahore, PK"}</span>
                    </td>
                    <td className="p-4">
                      <span className="text-slate-800 block font-mono">{r.phone}</span>
                      <span className="text-slate-400 text-[11px]">{r.email}</span>
                    </td>
                    <td className="p-4">
                      <strong className="text-slate-800 block">
                        [{r.course_code}] {r.course_title}
                      </strong>
                      <span className="text-slate-400 text-[11px]">
                        {r.batch_name} ({r.batch_code})
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-slate-900 font-mono">
                        Rs {Number(r.net_payable_pkr).toLocaleString()}
                      </div>
                      {adminSlipUrl ? (
                        <button
                          type="button"
                          onClick={() => openModal(r)}
                          className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold cursor-pointer transition"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View Fee Slip</span>
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 block mt-0.5">No slip uploaded</span>
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-md font-bold text-[10px] uppercase inline-block ${
                          r.status === "approved"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : r.status === "trial"
                              ? "bg-teal-50 text-teal-800 border border-teal-200"
                              : r.status === "pending_verification"
                                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                : r.status === "rejected"
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {r.status.replace("_", " ")}
                      </span>
                      {r.status === "trial" && r.trial_expires_at && (
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          Exp: {new Date(r.trial_expires_at).toLocaleDateString()}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                        <button
                          type="button"
                          onClick={() => openModal(r)}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2.5 py-1.5 rounded-lg text-[11px] transition cursor-pointer"
                        >
                          Review
                        </button>
                        {r.status !== "approved" && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleAction(r.id, "approve", "")}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg text-[11px] shadow-xs transition cursor-pointer disabled:opacity-50"
                          >
                            Confirm Admission
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Fee Slip & Admission Confirmation Modal */}
      {activeReg && (() => {
        const slipSrc = toAdminFileUrl(activeReg.slip_url);
        const isPdf = slipSrc?.toLowerCase().endsWith(".pdf");
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setActiveReg(null)}
          >
            <div
              className="bg-white w-full max-w-4xl max-h-[92vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs font-black text-blue-600">{activeReg.registration_no}</span>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {activeReg.full_name} — {activeReg.course_title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReg(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
                {/* Left: Uploaded Receipt Preview */}
                <div className="lg:col-span-7 bg-slate-100 rounded-2xl border border-slate-200 p-4 flex flex-col items-center justify-center min-h-[320px]">
                  {slipSrc ? (
                    isPdf ? (
                      <iframe src={slipSrc} className="w-full h-[420px] rounded-xl bg-white border border-slate-200" />
                    ) : (
                      <img
                        src={slipSrc}
                        alt={`Fee slip for ${activeReg.registration_no}`}
                        className="max-h-[420px] w-auto object-contain rounded-xl shadow-sm bg-white"
                      />
                    )
                  ) : (
                    <div className="text-center text-slate-400 space-y-2 py-12">
                      <FileText className="w-10 h-10 mx-auto opacity-50" />
                      <p className="font-bold">No fee slip uploaded yet.</p>
                      <p className="text-[11px]">You can grant a 7-day trial or confirm admission manually.</p>
                    </div>
                  )}
                  {slipSrc && (
                    <a
                      href={slipSrc}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 text-[11px] font-bold text-blue-600 hover:underline"
                    >
                      Open Original File in New Tab ↗
                    </a>
                  )}
                </div>

                {/* Right: Payment Details & Confirmation Actions */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="font-extrabold text-slate-700 uppercase text-[11px]">Enrollment &amp; Payment Details</div>
                    <div><span className="text-slate-400">Batch:</span> <strong className="text-slate-900">{activeReg.batch_name} ({activeReg.batch_code})</strong></div>
                    <div><span className="text-slate-400">Payable Fee:</span> <strong className="text-slate-900 font-mono">Rs {Number(activeReg.net_payable_pkr).toLocaleString()}</strong></div>
                    <div><span className="text-slate-400">Payment Method:</span> <strong className="text-slate-900">{activeReg.payment_method || "—"}</strong></div>
                    <div><span className="text-slate-400">Transaction Ref:</span> <strong className="text-slate-900 font-mono">{activeReg.transaction_ref || "—"}</strong></div>
                    <div><span className="text-slate-400">Current Status:</span> <strong className="uppercase text-indigo-700">{activeReg.status}</strong></div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-700 uppercase text-[11px]">
                      Admin Remarks (Shown to student if rejected)
                    </label>
                    <textarea
                      rows={3}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="e.g. Receipt verified via Meezan Bank / Slip image unclear..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>

                  <div className="space-y-2 pt-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleAction(activeReg.id, "approve")}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Confirm Admission &amp; Unlock Full LMS</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleAction(activeReg.id, "trial")}
                      className="w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                    >
                      <Clock className="w-4 h-4" />
                      <span>Grant / Extend 7-Day Free Trial</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleAction(activeReg.id, "reject")}
                      className="w-full py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject Slip / Application</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
