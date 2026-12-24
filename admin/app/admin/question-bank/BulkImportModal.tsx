"use client";

import { useState, useRef, useEffect } from "react";
import * as XLSX from "xlsx";
import {
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  X,
  Layers,
  BrainCircuit,
  Loader2,
  Scissors,
  FileJson,
  BookOpen
} from "lucide-react";
import {
  generateQuestionBankTemplate,
  parseQuestionBankExcel,
  CourseRef,
  ParsedQuestionRow
} from "@/lib/excelTemplate";
import {
  BUILTIN_VERBAL_SUBTYPES,
  BUILTIN_NON_VERBAL_SUBTYPES,
  BUILTIN_DIRECTION_GROUPS,
  QuestionDirectionGroup,
  QuestionSubtype
} from "@/lib/dynamicSubtypes";

const TEMPLATE_TYPES = [
  { id: "verbal_reasoning", label: "Verbal Reasoning (Analogies, Series & Coding)", desc: "Isolated Intelligence Bank: verbal analogies, series, odd word out, coding & blood relations" },
  { id: "non_verbal", label: "Non-Verbal Intelligence (Shapes & IQ)", desc: "Isolated Intelligence Bank: pattern series, analogies & matrices with shape assets" },
  { id: "mcq", label: "Multiple Choice (MCQ)", desc: "Standard 4-option single correct academic questions" },
  { id: "multi_select", label: "Multi-Select", desc: "Multiple checkboxes correct (e.g. 1, 3)" },
  { id: "true_false", label: "True / False", desc: "Binary factual statements" },
  { id: "fill_blank", label: "Fill in Blanks", desc: "Missing words with alternative valid spellings" },
  { id: "numerical", label: "Numerical Calculation", desc: "Exact target value, tolerance, and unit" },
  { id: "column_mapping", label: "Column Mapping", desc: "Match items from Column A to Column B" },
  { id: "universal", label: "Universal Multi-Format Sheet", desc: "Mix multiple question types in a single import" }
];

interface SubjectRef {
  id: number;
  name: string;
  code: string;
  chapters?: Array<{ id: number; title: string; chapter_number?: number }>;
}

interface ExtendedImportRow extends ParsedQuestionRow {
  subject_id?: number | null;
  chapter_id?: number | null;
  subject_label?: string;
  question_text_ur?: string;
  explanation_ur?: string;
}

function normalizeSubTypeCode(raw?: string): string {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "analogy") return "analogy_tests";
  if (s === "coding") return "coding_decoding";
  if (s === "odd_one_out") return "classification_odd_man_out";
  if (s === "series") return "sequence_test";
  if (s === "confusing_instructions_test") return "confusing_instructions";
  return s || "analogy_tests";
}

export default function BulkImportModal({
  isOpen,
  onClose,
  courses,
  subjects = [],
  onImportSuccess,
  defaultType = "verbal_reasoning",
  onOpenSlicer
}: {
  isOpen: boolean;
  onClose: () => void;
  courses: CourseRef[];
  subjects?: SubjectRef[];
  onImportSuccess: () => void;
  defaultType?: string;
  onOpenSlicer?: () => void;
}) {
  const [importFormat, setImportFormat] = useState<"excel" | "json">("excel");
  const [selectedType, setSelectedType] = useState<string>(
    defaultType && defaultType !== "all" ? defaultType : "verbal_reasoning"
  );
  const [defaultSubType, setDefaultSubType] = useState<string>("");
  const [defaultGroupCode, setDefaultGroupCode] = useState<string>("");
  const [verbalSubtypes, setVerbalSubtypes] = useState<QuestionSubtype[]>(BUILTIN_VERBAL_SUBTYPES);
  const [nonVerbalSubtypes, setNonVerbalSubtypes] = useState<QuestionSubtype[]>(BUILTIN_NON_VERBAL_SUBTYPES);
  const [directionGroups, setDirectionGroups] = useState<QuestionDirectionGroup[]>(BUILTIN_DIRECTION_GROUPS);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id ? String(subjects[0].id) : ""
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    subjects[0]?.chapters?.[0]?.id ? String(subjects[0].chapters[0].id) : ""
  );

  // File / JSON state
  const [file, setFile] = useState<File | null>(null);
  const [jsonText, setJsonText] = useState<string>("");
  const [parsedRows, setParsedRows] = useState<ExtendedImportRow[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [importSuccess, setImportSuccess] = useState<{ count: number } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (defaultType && defaultType !== "all") {
      setSelectedType(defaultType);
    }
    setDefaultSubType("");
    setDefaultGroupCode("");
    setErrorMessage(null);
    if (isOpen) {
      fetch("/api/admin/question-groups")
        .then((r) => r.json())
        .then((d: any) => {
          if (d?.success && Array.isArray(d.groups)) {
            setDirectionGroups(d.groups);
          }
        })
        .catch(() => {});
      fetch("/api/admin/question-types")
        .then((r) => r.json())
        .then((d: any) => {
          if (d?.success && Array.isArray(d.types)) {
            const vr = d.types.find((t: any) => t.code === "verbal_reasoning");
            const nv = d.types.find((t: any) => t.code === "non_verbal");
            if (Array.isArray(vr?.subtypes) && vr.subtypes.length > 0) setVerbalSubtypes(vr.subtypes);
            if (Array.isArray(nv?.subtypes) && nv.subtypes.length > 0) setNonVerbalSubtypes(nv.subtypes);
          }
        })
        .catch(() => {});
    }
  }, [defaultType, isOpen]);

  if (!isOpen) return null;

  const isIntelligence = selectedType === "verbal_reasoning" || selectedType === "non_verbal";
  const selectedSubject = subjects.find((s) => String(s.id) === selectedSubjectId);

  // Download Excel Template
  const handleDownloadTemplate = () => {
    const wb = generateQuestionBankTemplate(
      selectedType,
      courses,
      courses[0]?.id ? String(courses[0].id) : "1",
      defaultSubType || undefined,
      defaultGroupCode || undefined
    );
    const filename = `question_bank_template_${selectedType}.xlsx`;
    XLSX.writeFile(wb, filename);
  };

  // Download Sample JSON
  const handleDownloadSampleJson = () => {
    const sample =
      selectedType === "verbal_reasoning"
        ? [
            {
              question_type: "verbal_reasoning",
              sub_type: defaultSubType || "analogy_tests",
              group_code: defaultGroupCode || "analogy_standard",
              question_text: "Doctor : Hospital :: Teacher : ?",
              question_text_ur: "ڈاکٹر : ہسپتال :: استاد : ؟",
              options: ["Court", "School", "Bank", "Factory"],
              correct_answer: "2",
              explanation: "A doctor works in a hospital; a teacher works in a school.",
              explanation_ur: "ڈاکٹر ہسپتال میں کام کرتا ہے اور استاد اسکول میں پڑھاتا ہے۔",
              difficulty: "easy",
              marks: 10
            }
          ]
        : selectedType === "non_verbal"
        ? [
            {
              question_type: "non_verbal",
              sub_type: defaultSubType || "completion_of_series",
              group_code: defaultGroupCode || "series_type1",
              question_text: "Examine the sequence below from left to right. Which figure replaces (?)?",
              question_text_ur: "نیچے دی گئی شکلوں کے تسلسل پر غور کریں۔ سوالیہ نشان (؟) کی جگہ کون سی شکل آئے گی؟",
              problem_images: ["/uploads/shapes/fig1.png", "/uploads/shapes/fig2.png"],
              options: [
                { id: "1", label: "A", image_url: "/uploads/shapes/optA.png", text: "Option A" },
                { id: "2", label: "B", image_url: "/uploads/shapes/optB.png", text: "Option B" }
              ],
              correct_answer: "1",
              explanation: "Each figure rotates 45 degrees clockwise.",
              explanation_ur: "ہر شکل گھڑی کی سمت 45 ڈگری گھومتی ہے۔",
              difficulty: "medium",
              marks: 10
            }
          ]
        : [
            {
              question_type: selectedType === "universal" ? "mcq" : selectedType,
              question_text: "What is the SI unit of Force?",
              question_text_ur: "قوت (Force) کی بین الاقوامی اکائی کیا ہے؟",
              options: ["Joule", "Newton", "Watt", "Pascal"],
              correct_answer: "2",
              explanation: "The SI unit of Force is Newton (N).",
              difficulty: "easy",
              marks: 1
            }
          ];

    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `question_bank_sample_${selectedType}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Parse Excel / CSV
  const processExcelBuffer = (buffer: ArrayBuffer) => {
    setErrorMessage(null);
    const results = parseQuestionBankExcel(
      buffer,
      courses,
      0,
      selectedType === "universal" ? undefined : selectedType
    );

    const enriched: ExtendedImportRow[] = results.map((r) => {
      const rowIsIntel = r.question_type === "verbal_reasoning" || r.question_type === "non_verbal";
      let updatedOptionsJson = r.options_json;

      if (rowIsIntel && (defaultSubType || defaultGroupCode)) {
        try {
          const parsedOpt = JSON.parse(r.options_json || "{}");
          if (defaultSubType && !parsedOpt.sub_type) parsedOpt.sub_type = defaultSubType;
          if (defaultGroupCode && !parsedOpt.group_code) parsedOpt.group_code = defaultGroupCode;
          updatedOptionsJson = JSON.stringify(parsedOpt);
        } catch {}
      } else if (r.question_type === "verbal_reasoning") {
        try {
          const parsedOpt = JSON.parse(r.options_json || "{}");
          parsedOpt.sub_type = normalizeSubTypeCode(parsedOpt.sub_type);
          updatedOptionsJson = JSON.stringify(parsedOpt);
        } catch {}
      }

      return {
        ...r,
        options_json: updatedOptionsJson,
        course_id: 0,
        course_code: rowIsIntel ? "Intelligence Bank" : (selectedSubject?.code || "Academic"),
        subject_id: rowIsIntel ? null : (selectedSubjectId ? Number(selectedSubjectId) : null),
        chapter_id: rowIsIntel ? null : (selectedChapterId ? Number(selectedChapterId) : null),
        subject_label: rowIsIntel ? "Isolated Bank" : (selectedSubject ? `${selectedSubject.code}` : "Unassigned")
      };
    });

    setParsedRows(enriched);
  };

  // Parse JSON Array or { questions: [...] }
  const parseJsonPayload = (rawText: string) => {
    setErrorMessage(null);
    try {
      const parsed = JSON.parse(rawText);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.questions)
        ? parsed.questions
        : null;

      if (!list) {
        throw new Error("JSON must be an array of question objects or { \"questions\": [...] }.");
      }

      const rows: ExtendedImportRow[] = list.map((item: any, idx: number) => {
        const errors: string[] = [];
        const qType = String(
          item.question_type || (selectedType === "universal" ? "mcq" : selectedType)
        ).trim();
        const rowIsIntel = qType === "verbal_reasoning" || qType === "non_verbal";

        const rawGroupCode = String(item.group_code || item.direction_group || defaultGroupCode || "").trim();
        const qText = String(item.question_text || item.question || "").trim();
        if (!qText && !rawGroupCode) errors.push("Missing question_text");

        const qTextUr = item.question_text_ur ? String(item.question_text_ur).trim() : "";
        const exp = String(item.explanation || "").trim();
        const expUr = item.explanation_ur ? String(item.explanation_ur).trim() : "";

        // Build options_json cleanly
        let optionsJsonStr = "{}";
        if (typeof item.options_json === "string") {
          optionsJsonStr = item.options_json;
        } else if (item.options_json && typeof item.options_json === "object") {
          optionsJsonStr = JSON.stringify(item.options_json);
        } else if (qType === "verbal_reasoning") {
          const rawSub = item.sub_type || defaultSubType || "analogy_tests";
          const subCode = normalizeSubTypeCode(rawSub);
          const rawOpts = Array.isArray(item.options) ? item.options : [];
          const formattedOpts = rawOpts.map((o: any, oIdx: number) =>
            typeof o === "string"
              ? { id: String(oIdx + 1), label: String.fromCharCode(65 + oIdx), text: o }
              : {
                  id: String(o.id || oIdx + 1),
                  label: o.label || String.fromCharCode(65 + oIdx),
                  text: String(o.text || "")
                }
          );
          const isMultiVerbal = item.selection_mode === "multi" || Array.isArray(item.correct_answer);
          optionsJsonStr = JSON.stringify({
            sub_type: subCode,
            ...(rawGroupCode ? { group_code: rawGroupCode } : {}),
            ...(isMultiVerbal ? { selection_mode: "multi" } : {}),
            options: formattedOpts
          });
        } else if (qType === "non_verbal") {
          const rawSub = item.sub_type || defaultSubType || "completion_of_series";
          const rawOpts = Array.isArray(item.options) ? item.options : [];
          const formattedOpts = rawOpts.map((o: any, oIdx: number) => ({
            id: String(o.id || oIdx + 1),
            label: o.label || String.fromCharCode(65 + oIdx),
            image_url: String(o.image_url || ""),
            text: String(o.text || `Option ${String.fromCharCode(65 + oIdx)}`)
          }));
          optionsJsonStr = JSON.stringify({
            sub_type: rawSub,
            ...(rawGroupCode ? { group_code: rawGroupCode } : {}),
            problem_images: Array.isArray(item.problem_images) ? item.problem_images : [],
            target_placeholder: "?",
            options: formattedOpts
          });
        } else if (qType === "mcq" || qType === "multi_select") {
          const rawOpts = Array.isArray(item.options) ? item.options : [];
          const formattedOpts = rawOpts.map((o: any, oIdx: number) =>
            typeof o === "string"
              ? { id: String(oIdx + 1), text: o }
              : { id: String(o.id || oIdx + 1), text: String(o.text || "") }
          );
          optionsJsonStr = JSON.stringify(formattedOpts);
        } else if (qType === "true_false") {
          optionsJsonStr = JSON.stringify([
            { id: "true", text: "True" },
            { id: "false", text: "False" }
          ]);
        }

        const correctAns =
          item.correct_answer !== undefined && item.correct_answer !== null
            ? typeof item.correct_answer === "string"
              ? item.correct_answer
              : JSON.stringify(item.correct_answer)
            : "";

        if (!correctAns) errors.push("Missing correct_answer");

        const diffRaw = String(item.difficulty || "medium").toLowerCase();
        const difficulty: "easy" | "medium" | "hard" =
          diffRaw === "easy" || diffRaw === "hard" ? diffRaw : "medium";

        return {
          rowNumber: idx + 1,
          course_id: 0,
          course_code: rowIsIntel ? "Intelligence Bank" : (selectedSubject?.code || "Academic"),
          subject_id: rowIsIntel ? null : (item.subject_id ? Number(item.subject_id) : selectedSubjectId ? Number(selectedSubjectId) : null),
          chapter_id: rowIsIntel ? null : (item.chapter_id ? Number(item.chapter_id) : selectedChapterId ? Number(selectedChapterId) : null),
          subject_label: rowIsIntel ? "Isolated Bank" : (selectedSubject ? selectedSubject.code : "Academic"),
          topic: String(item.topic || (rowIsIntel ? "Intelligence" : selectedSubject?.name || "General")),
          difficulty,
          question_type: qType,
          marks: Number(item.marks) || 10,
          question_text: qText,
          question_text_ur: qTextUr,
          options_json: optionsJsonStr,
          correct_answer: correctAns,
          explanation: exp,
          explanation_ur: expUr,
          tags: String(item.tags || qType),
          isValid: errors.length === 0,
          errors
        };
      });

      setParsedRows(rows);
    } catch (err: any) {
      setErrorMessage("Invalid JSON: " + err.message);
      setParsedRows([]);
    }
  };

  // File Change (Excel)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setIsParsing(true);
    try {
      const buffer = await uploadedFile.arrayBuffer();
      processExcelBuffer(buffer);
    } catch (err: any) {
      setErrorMessage("Error parsing spreadsheet: " + err.message);
      setParsedRows([]);
    } finally {
      setIsParsing(false);
    }
  };

  // File Change (JSON)
  const handleJsonFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setIsParsing(true);
    try {
      const text = await uploadedFile.text();
      setJsonText(text);
      parseJsonPayload(text);
    } catch (err: any) {
      setErrorMessage("Error reading JSON file: " + err.message);
      setParsedRows([]);
    } finally {
      setIsParsing(false);
    }
  };

  // Drag and Drop support
  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files?.[0];
    if (!droppedFile) return;

    setFile(droppedFile);
    setIsParsing(true);
    try {
      if (importFormat === "json" || droppedFile.name.toLowerCase().endsWith(".json")) {
        setImportFormat("json");
        const text = await droppedFile.text();
        setJsonText(text);
        parseJsonPayload(text);
      } else {
        const buffer = await droppedFile.arrayBuffer();
        processExcelBuffer(buffer);
      }
    } catch (err: any) {
      setErrorMessage("Error parsing file: " + err.message);
      setParsedRows([]);
    } finally {
      setIsParsing(false);
    }
  };

  // Submit valid rows to backend API
  const handleConfirmImport = async () => {
    const validQuestions = parsedRows.filter((r) => r.isValid);
    if (validQuestions.length === 0) {
      setErrorMessage("No valid questions found to import.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/question-bank/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions: validQuestions })
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || "Failed to bulk import questions");
      }

      const data = (await res.json()) as any;
      const importedCount = data.count || validQuestions.length;
      setImportSuccess({ count: importedCount });
      setTimeout(() => {
        setImportSuccess(null);
        setParsedRows([]);
        setFile(null);
        setJsonText("");
        onImportSuccess();
        onClose();
      }, 1500);
    } catch (err: any) {
      setErrorMessage("Import failed: " + (err.message || "Server error while importing"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinishSuccess = () => {
    setImportSuccess(null);
    setParsedRows([]);
    setFile(null);
    setJsonText("");
    onImportSuccess();
    onClose();
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;
  const invalidCount = parsedRows.filter((r) => !r.isValid).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh] relative">
        {/* Spinner Overlay */}
        {isSubmitting && (
          <div className="absolute inset-0 z-50 bg-white/95 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shadow-xs">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-black text-slate-900 font-heading">
                Importing {validCount.toLocaleString()} Questions...
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Writing questions into the database in optimized batch chunks. Please wait...
              </p>
            </div>
          </div>
        )}

        {/* Full-Modal Success Overlay */}
        {importSuccess && (
          <div className="absolute inset-0 z-50 bg-white/95 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4 animate-in fade-in duration-150">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shadow-sm">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1">
              <h4 className="text-lg font-black text-slate-900 font-heading">
                Bulk Import Completed Successfully!
              </h4>
              <p className="text-sm text-emerald-700 font-semibold">
                {importSuccess.count.toLocaleString()} questions have been added to the Question Bank.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFinishSuccess}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer"
            >
              Done &amp; Refresh Bank
            </button>
          </div>
        )}

        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              {importFormat === "json" ? <FileJson className="w-5 h-5" /> : <FileSpreadsheet className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base font-heading">
                Bulk Import Questions (Excel &amp; JSON)
              </h3>
              <p className="text-xs text-slate-500">
                Course-independent for Verbal &amp; Non-Verbal, or assign Subject &amp; Unit for Academic questions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Format Switcher */}
            <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => { setImportFormat("excel"); setParsedRows([]); setErrorMessage(null); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  importFormat === "excel" ? "bg-white text-emerald-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel / CSV</span>
              </button>
              <button
                type="button"
                onClick={() => { setImportFormat("json"); setParsedRows([]); setErrorMessage(null); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  importFormat === "json" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>JSON Format</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* STEP 1: Format & Destination (No Target Course required!) */}
          <div className="bg-emerald-50/40 p-4 rounded-2xl border border-emerald-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-950 font-bold text-xs uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] flex items-center justify-center font-black">1</span>
                <span>Select Question Format &amp; Destination</span>
              </div>
              <span className="text-[11px] text-emerald-700 font-semibold bg-emerald-100/60 px-2.5 py-0.5 rounded-md">
                {importFormat === "json" ? ".json Array" : ".xlsx / .csv"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Question Type Selection */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Question Format / Type</label>
                <select
                  value={selectedType}
                  onChange={(e) => {
                    setSelectedType(e.target.value);
                    setDefaultSubType("");
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  {TEMPLATE_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>

              {/* Right Column: Intelligence Subtype & Direction Group OR Academic Subject/Chapter */}
              {isIntelligence ? (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-teal-700 uppercase">
                      Default Subtype (Isolated Bank — No Course Needed)
                    </label>
                    <select
                      value={defaultSubType}
                      onChange={(e) => {
                        setDefaultSubType(e.target.value);
                        setDefaultGroupCode("");
                      }}
                      className="w-full px-3 py-2 bg-white border border-teal-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      <option value="">Use subtype from file (Auto)</option>
                      {(selectedType === "verbal_reasoning"
                        ? verbalSubtypes
                        : nonVerbalSubtypes
                      ).map((st) => (
                        <option key={st.code} value={st.code}>
                          {st.title || st.label} ({st.title_ur || st.label_ur})
                        </option>
                      ))}
                    </select>
                  </div>
                  {(() => {
                    const matchingGroups = defaultSubType
                      ? directionGroups.filter((g) => g.subtype_code === defaultSubType)
                      : directionGroups.filter((g) => g.parent_type === selectedType);
                    if (matchingGroups.length === 0) return null;
                    return (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-indigo-700 uppercase">
                          Default Direction Group / Question Class (Optional)
                        </label>
                        <select
                          value={defaultGroupCode}
                          onChange={(e) => setDefaultGroupCode(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                          <option value="">Use group_code from file / None</option>
                          {matchingGroups.map((g) => (
                            <option key={g.code} value={g.code}>
                              {g.title} {g.requires_stem === 0 ? "(Stemless)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 uppercase">Subject (Optional)</label>
                    <select
                      value={selectedSubjectId}
                      onChange={(e) => {
                        const sid = e.target.value;
                        setSelectedSubjectId(sid);
                        const subj = subjects.find((s) => String(s.id) === sid);
                        setSelectedChapterId(subj?.chapters?.[0]?.id ? String(subj.chapters[0].id) : "");
                      }}
                      className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                    >
                      <option value="">None / From File</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={String(s.id)}>{s.code} - {s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 uppercase">Unit / Chapter</label>
                    <select
                      value={selectedChapterId}
                      onChange={(e) => setSelectedChapterId(e.target.value)}
                      className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                    >
                      <option value="">None</option>
                      {(selectedSubject?.chapters || []).map((ch) => (
                        <option key={ch.id} value={String(ch.id)}>{ch.title}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-slate-500">
                {TEMPLATE_TYPES.find((t) => t.id === selectedType)?.desc}
              </p>

              {importFormat === "excel" ? (
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Excel Template</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDownloadSampleJson}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Sample JSON</span>
                </button>
              )}
            </div>
          </div>

          {/* Non-Verbal Image Slicer Callout */}
          {selectedType === "non_verbal" && onOpenSlicer && (
            <div className="p-3.5 rounded-2xl bg-orange-50 border border-orange-200/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
                  <Scissors className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-orange-950">
                    Importing from Scanned Papers or Hand-Drawn Diagrams?
                  </p>
                  <p className="text-[11px] text-orange-700">
                    Use the Non-Verbal Image Slicer to clean, deskew, and crop figures directly into the bank.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSlicer();
                }}
                className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs transition shrink-0 cursor-pointer"
              >
                Open Image Slicer
              </button>
            </div>
          )}

          {/* STEP 2: Upload Excel OR Upload/Paste JSON */}
          {importFormat === "excel" ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-slate-800 font-bold text-xs uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-black">2</span>
                <span>Upload Completed Excel File (.xlsx, .xls, .csv)</span>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`p-6 border-2 border-dashed rounded-2xl text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
                  file ? "border-emerald-400 bg-emerald-50/20" : "border-slate-300 hover:border-blue-400 bg-slate-50/60"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center">
                  <Upload className="w-5 h-5 text-blue-600" />
                </div>
                {file ? (
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">{file.name}</span>
                    <span className="text-[11px] text-slate-400">
                      {(file.size / 1024).toFixed(1)} KB • Click or drop another file to replace
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-xs font-bold text-slate-700 block">
                      Click to browse or drag and drop your completed spreadsheet
                    </span>
                    <span className="text-[11px] text-slate-400">Supports .xlsx, .xls, and .csv files</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-800 font-bold text-xs uppercase tracking-wider">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-black">2</span>
                  <span>Upload .json File or Paste JSON Array</span>
                </div>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Browse .json File</span>
                </button>
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleJsonFileChange}
                  className="hidden"
                />
              </div>

              <textarea
                rows={6}
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                placeholder='Paste JSON array here, e.g. [{ "question_text": "...", "question_text_ur": "...", "options": ["A", "B", "C", "D"], "correct_answer": "1" }]'
                className="w-full p-3 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => parseJsonPayload(jsonText)}
                  disabled={!jsonText.trim()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                >
                  Validate &amp; Preview JSON
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Parse Results & Validation Table */}
          {isParsing ? (
            <div className="py-8 text-center text-xs text-slate-400 space-y-2">
              <FileSpreadsheet className="w-6 h-6 animate-pulse text-emerald-500 mx-auto" />
              <span>Analyzing questions &amp; validating formatting...</span>
            </div>
          ) : parsedRows.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-700">Total Rows: {parsedRows.length}</span>
                  <span className="text-emerald-700 font-semibold flex items-center gap-1 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {validCount} Valid
                  </span>
                  {invalidCount > 0 && (
                    <span className="text-rose-700 font-semibold flex items-center gap-1 bg-rose-100/70 px-2 py-0.5 rounded-md">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {invalidCount} Invalid
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400">Only valid rows will be imported</span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] sticky top-0">
                    <tr>
                      <th className="p-2.5">Row</th>
                      <th className="p-2.5">Target</th>
                      <th className="p-2.5">Format</th>
                      <th className="p-2.5">Question Statement</th>
                      <th className="p-2.5">Correct Answer</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {parsedRows.map((r, i) => (
                      <tr key={i} className={`hover:bg-slate-50/50 ${!r.isValid ? "bg-rose-50/30" : ""}`}>
                        <td className="p-2.5 font-mono text-[10px] text-slate-400 font-bold">#{r.rowNumber}</td>
                        <td className="p-2.5 font-semibold text-slate-700">
                          {r.question_type === "verbal_reasoning" || r.question_type === "non_verbal" ? (
                            <span className="text-[11px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                              Isolated Bank
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded flex items-center gap-1 w-fit">
                              <BookOpen className="w-3 h-3" />
                              {r.subject_label || "Academic"}
                            </span>
                          )}
                        </td>
                        <td className="p-2.5">
                          {r.question_type === "non_verbal" ? (
                            <span className="bg-orange-50 text-orange-700 border border-orange-200 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase flex items-center gap-1 w-fit">
                              <Layers className="w-2.5 h-2.5" />
                              <span>Non-Verbal</span>
                            </span>
                          ) : r.question_type === "verbal_reasoning" ? (
                            <span className="bg-teal-50 text-teal-700 border border-teal-200 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase flex items-center gap-1 w-fit">
                              <BrainCircuit className="w-2.5 h-2.5" />
                              <span>Verbal</span>
                            </span>
                          ) : (
                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase">
                              {r.question_type}
                            </span>
                          )}
                        </td>
                        <td className="p-2.5 max-w-sm">
                          <div className="font-medium text-slate-900 truncate">{r.question_text}</div>
                          {r.question_text_ur && (
                            <div dir="rtl" className="font-urdu text-sm text-emerald-800 truncate">
                              {r.question_text_ur}
                            </div>
                          )}
                        </td>
                        <td className="p-2.5 font-mono text-emerald-700 font-bold max-w-[130px] truncate">
                          {r.question_type === "non_verbal" || r.question_type === "verbal_reasoning" ? (
                            <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200 text-[11px] inline-block">
                              Option {String.fromCharCode(64 + (Number(r.correct_answer) || 1))} (#{r.correct_answer})
                            </span>
                          ) : (
                            r.correct_answer
                          )}
                        </td>
                        <td className="p-2.5">
                          {r.isValid ? (
                            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-bold">
                              ✓ Valid
                            </span>
                          ) : (
                            <span
                              className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded text-[10px] font-bold cursor-help"
                              title={r.errors.join(", ")}
                            >
                              ✗ {r.errors[0]}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {importSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                <div>
                  <strong className="text-sm block">Bulk Import Complete!</strong>
                  <span className="text-xs text-emerald-700">
                    Successfully inserted {importSuccess.count} questions into the bank.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleFinishSuccess}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Done
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={validCount === 0 || isSubmitting}
            onClick={handleConfirmImport}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Import {validCount > 0 ? `${validCount} Valid ` : ""}to Bank</span>
          </button>
        </div>
      </div>
    </div>
  );
}
