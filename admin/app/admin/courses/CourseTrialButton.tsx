"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Sliders, X } from "lucide-react";

export default function CourseTrialButton({
  courseId,
  courseCode,
  courseTitle,
  trialEnabled,
  trialDays,
  trialLessonsLimit,
  trialChaptersLimit,
  trialTopicsLimit,
}: {
  courseId: number;
  courseCode: string;
  courseTitle: string;
  trialEnabled: number;
  trialDays: number;
  trialLessonsLimit: number;
  trialChaptersLimit: number;
  trialTopicsLimit: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(Boolean(trialEnabled));
  const [days, setDays] = useState(trialDays || 7);
  const [lessonsLimit, setLessonsLimit] = useState(trialLessonsLimit ?? 1);
  const [chaptersLimit, setChaptersLimit] = useState(trialChaptersLimit ?? 1);
  const [topicsLimit, setTopicsLimit] = useState(trialTopicsLimit ?? 2);
  const [selectedTopicIds, setSelectedTopicIds] = useState<number[]>([]);
  const [hierarchy, setHierarchy] = useState<any[]>([]);

  const openModal = async () => {
    setOpen(true);
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/courses/trial?course_id=${courseId}`);
      const data = (await res.json()) as any;
      if (data?.success && data.course) {
        setEnabled(Boolean(data.course.trial_enabled));
        setDays(Number(data.course.trial_days || 7));
        setLessonsLimit(Number(data.course.trial_lessons_limit ?? 1));
        setChaptersLimit(Number(data.course.trial_chapters_limit ?? 1));
        setTopicsLimit(Number(data.course.trial_topics_limit ?? 2));
        try {
          const parsed = JSON.parse(data.course.trial_allowed_topics_json || "[]");
          setSelectedTopicIds(Array.isArray(parsed) ? parsed.map(Number) : []);
        } catch {
          setSelectedTopicIds([]);
        }
        setHierarchy(data.hierarchy || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleTopic = (tid: number) => {
    setSelectedTopicIds((prev) =>
      prev.includes(tid) ? prev.filter((id) => id !== tid) : [...prev, tid]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/courses/trial", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_id: courseId,
          trial_enabled: enabled ? 1 : 0,
          trial_days: days,
          trial_lessons_limit: lessonsLimit,
          trial_chapters_limit: chaptersLimit,
          trial_topics_limit: topicsLimit,
          trial_allowed_topic_ids: selectedTopicIds,
        }),
      });
      const data = (await res.json()) as any;
      if (data?.success) {
        setOpen(false);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className={`mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold transition cursor-pointer ${
          trialEnabled
            ? "bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-200"
            : "bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
        }`}
        title="Configure which and how much content is included in this course's Free Trial"
      >
        <Sliders className="w-3 h-3" />
        <span>
          {trialEnabled
            ? `Trial: ${trialDays}d • ${trialLessonsLimit}L / ${trialChaptersLimit}Ch / ${trialTopicsLimit}T`
            : "Trial Off (Configure)"}
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white w-full max-w-3xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-black text-teal-700">{courseCode}</span>
                <h3 className="text-base font-extrabold text-slate-900">
                  Free Trial Content &amp; Access — {courseTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 text-xs">
              <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="w-4 h-4 accent-teal-600"
                />
                <div>
                  <strong className="text-slate-900 block">Offer Free Trial for This Course</strong>
                  <span className="text-[11px] text-slate-600">
                    When enabled, students selecting this course on the registration page can start a limited free trial.
                  </span>
                </div>
              </label>

              {enabled && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Trial Days</label>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={days}
                        onChange={(e) => setDays(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Lessons Limit</label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={lessonsLimit}
                        onChange={(e) => setLessonsLimit(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Chapters / Subject</label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={chaptersLimit}
                        onChange={(e) => setChaptersLimit(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Topics / Chapter</label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={topicsLimit}
                        onChange={(e) => setTopicsLimit(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700 uppercase text-[11px]">
                        Pick Specific Trial Topics (Optional Override — {selectedTopicIds.length} selected)
                      </span>
                      {selectedTopicIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedTopicIds([])}
                          className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          Clear Specific Selection (Use Limits Above)
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Leave unchecked to automatically unlock the first {chaptersLimit} chapter(s) and {topicsLimit} topic(s) per subject, or check specific topics below.
                    </p>

                    {loading ? (
                      <div className="p-4 text-center text-slate-400">Loading course subjects &amp; topics...</div>
                    ) : hierarchy.length === 0 ? (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-400">
                        No subjects assigned to this course yet.
                      </div>
                    ) : (
                      <div className="max-h-64 overflow-y-auto space-y-2.5 border border-slate-200 rounded-2xl p-3 bg-slate-50">
                        {hierarchy.map((s) => (
                          <div key={s.id} className="space-y-1.5">
                            <div className="font-extrabold text-slate-900">
                              <span className="font-mono text-blue-600 mr-1.5">{s.code}</span>
                              {s.name}
                            </div>
                            {(s.chapters || []).map((ch: any) => (
                              <div key={ch.id} className="ml-3 pl-3 border-l border-slate-300 space-y-1">
                                <div className="font-bold text-slate-700">
                                  Ch {ch.chapter_number}: {ch.title}
                                </div>
                                {(ch.topics || []).length > 0 && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pl-2">
                                    {ch.topics.map((tp: any) => (
                                      <label
                                        key={tp.id}
                                        className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-teal-400"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={selectedTopicIds.includes(Number(tp.id))}
                                          onChange={() => toggleTopic(Number(tp.id))}
                                          className="accent-teal-600"
                                        />
                                        <span className="truncate">{tp.topic_number}. {tp.title}</span>
                                      </label>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Trial Settings"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
