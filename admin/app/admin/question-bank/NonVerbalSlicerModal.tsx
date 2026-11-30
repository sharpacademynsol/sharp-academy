"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import * as XLSX from "xlsx";
import {
  X,
  Upload,
  Layers,
  Sparkles,
  Scissors,
  Eye,
  Sliders,
  RotateCw,
  RotateCcw,
  Check,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Trash2,
  Plus,
  ZoomIn,
  ZoomOut,
  Download,
  FileSpreadsheet,
  Save,
  HelpCircle,
  RefreshCw,
  Maximize2,
  Copy,
  Crop,
  ChevronLeft,
  ChevronRight,
  Zap
} from "lucide-react";
import { CourseRef, exportNonVerbalQuestionsToExcel } from "@/lib/excelTemplate";
import {
  EnhancementConfig,
  DEFAULT_ENHANCEMENT_CONFIG,
  enhanceImageData,
  rotateCanvas,
  cropAndNormalizeCell,
  estimateDeskewAngle,
  autoDetectFigureBoxes,
  generateDemoScannedSheet
} from "@/lib/imageProcessing";
import {
  SlicerBox,
  BoxRole,
  LAYOUT_PRESETS,
  LayoutPreset,
  reindexBoxes,
  OPTION_LABELS_ALPHA
} from "@/lib/slicerPresets";

export interface NonVerbalSlicerModalProps {
  isOpen: boolean;
  onClose: () => void;
  courses: CourseRef[];
  onImportSuccess?: () => void;
  onApplyToManualEditor?: (data: {
    subType: string;
    matrixGrid?: "2x2" | "3x3";
    problemImages: string[];
    targetSlot?: number;
    options: Array<{ id: string; label: string; image_url: string; text?: string }>;
    correctAnswer: string;
    questionText: string;
    explanation: string;
    topic: string;
    difficulty: "easy" | "medium" | "hard";
  }) => void;
  initialCourseId?: string;
}

type WizardStep = 1 | 2 | 3; // 1: Image Cleanup & Enhance, 2: Interactive Grid Slicer, 3: Review & Importer

export default function NonVerbalSlicerModal({
  isOpen,
  onClose,
  courses,
  onImportSuccess,
  onApplyToManualEditor,
  initialCourseId
}: NonVerbalSlicerModalProps) {
  // Wizard Navigation
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);

  // Raw Loaded Image
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [sourceDataUrl, setSourceDataUrl] = useState<string | null>(null);

  // Enhancement Configuration
  const [enhConfig, setEnhConfig] = useState<EnhancementConfig>({
    ...DEFAULT_ENHANCEMENT_CONFIG
  });
  const [previewMode, setPreviewMode] = useState<"enhanced" | "original" | "split">("enhanced");
  const [isProcessingEnhance, setIsProcessingEnhance] = useState(false);

  // Canvases
  const rawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const enhancedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const editorCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Step 2: Presets & Slicer Boxes
  const [selectedPresetId, setSelectedPresetId] = useState<string>("series_4_5");
  const [boxes, setBoxes] = useState<SlicerBox[]>([]);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [isDrawingMode, setIsDrawingMode] = useState<boolean>(false);
  const [activeDrawingRole, setActiveDrawingRole] = useState<BoxRole>("problem");
  const [drawToolMode, setDrawToolMode] = useState<
    "problem" | "option" | "target" | "strip_problems" | "strip_options"
  >("problem");
  const [targetSlotIndex, setTargetSlotIndex] = useState<number>(-1);
  const [useSlicedTargetImage, setUseSlicedTargetImage] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [canvasViewMode, setCanvasViewMode] = useState<"fit" | "actual">("fit");
  const [hoverCursor, setHoverCursor] = useState<string>("crosshair");

  // Multi-cell strip drafting state (preview split in real time)
  const [stripDraft, setStripDraft] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
    count: number;
    role: BoxRole;
  } | null>(null);
  const stripDraftRef = useRef<{
    x: number;
    y: number;
    w: number;
    h: number;
    count: number;
    role: BoxRole;
  } | null>(null);

  // Performance refs to eliminate drag lag and main-thread freeze
  const isDraggingRef = useRef<boolean>(false);
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null);
  const enhTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Mouse Interaction on Slicer Canvas
  const [dragState, setDragState] = useState<{
    type: "move" | "resize" | "draw" | null;
    boxId: string | null;
    handle: string | null; // "tl", "tr", "bl", "br", "t", "b", "l", "r"
    startX: number;
    startY: number;
    origBox?: SlicerBox;
  }>({ type: null, boxId: null, handle: null, startX: 0, startY: 0 });

  // Sliced Output Figures (Normalized PNG Data URLs)
  const [slicedThumbnails, setSlicedThumbnails] = useState<
    Array<{ id: string; role: BoxRole; label: string; index: number; dataUrl: string }>
  >([]);

  // Step 3: Question Metadata & Form
  const [courseId, setCourseId] = useState<string>(
    initialCourseId || (courses[0]?.id ? String(courses[0].id) : "1")
  );
  const [topic, setTopic] = useState<string>("Non-Verbal Intelligence");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [marks, setMarks] = useState<number>(10);
  const [tags, setTags] = useState<string>("non-verbal, intelligence, shapes, cbt");
  const [questionStatement, setQuestionStatement] = useState<string>(
    LAYOUT_PRESETS[0].defaultStatementEn + " / " + LAYOUT_PRESETS[0].defaultStatementUr
  );
  const [explanation, setExplanation] = useState<string>(
    "By analyzing the transformation across the consecutive problem figures, the identified option is the correct continuation of the pattern."
  );
  const [correctOptionLabel, setCorrectOptionLabel] = useState<string>("A");

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitSuccessMsg, setSubmitSuccessMsg] = useState<string | null>(null);
  const [submitErrorMsg, setSubmitErrorMsg] = useState<string | null>(null);

  // File Upload Reference
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Active Layout Preset
  const activePreset = useMemo(() => {
    return LAYOUT_PRESETS.find((p) => p.id === selectedPresetId) || LAYOUT_PRESETS[0];
  }, [selectedPresetId]);

  // Load initial synthetic demo if empty
  const handleLoadDemoSheet = () => {
    const demoUrl = generateDemoScannedSheet();
    loadNewImage(demoUrl);
  };

  // Helper to load image
  const loadNewImage = (dataUrl: string) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      setSourceImage(img);
      setSourceDataUrl(dataUrl);

      // Reset configs
      setEnhConfig({ ...DEFAULT_ENHANCEMENT_CONFIG });
      setCurrentStep(1);
      setSubmitSuccessMsg(null);
      setSubmitErrorMsg(null);
    };
    img.src = dataUrl;
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === "string") {
        loadNewImage(event.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Apply Enhancements to Raw Canvas
  const applyImageEnhancement = useCallback(() => {
    if (!sourceImage) return;
    setIsProcessingEnhance(true);

    try {
      // 1. Prepare base canvas with rotation & downsample safety clamp for massive scans
      let origW = sourceImage.naturalWidth || sourceImage.width;
      let origH = sourceImage.naturalHeight || sourceImage.height;
      const maxDim = 1920;
      if (origW > maxDim || origH > maxDim) {
        const scale = Math.min(maxDim / origW, maxDim / origH);
        origW = Math.round(origW * scale);
        origH = Math.round(origH * scale);
      }

      const baseCanvas = document.createElement("canvas");
      baseCanvas.width = origW;
      baseCanvas.height = origH;
      const baseCtx = baseCanvas.getContext("2d", { willReadFrequently: true });
      if (!baseCtx) return;

      baseCtx.fillStyle = "#ffffff";
      baseCtx.fillRect(0, 0, origW, origH);
      baseCtx.drawImage(sourceImage, 0, 0, origW, origH);

      // Rotate if deskew angle is set
      const rotated = Math.abs(enhConfig.deskewAngle) > 0.01
        ? rotateCanvas(baseCanvas, enhConfig.deskewAngle)
        : baseCanvas;

      rawCanvasRef.current = rotated;

      // 2. Extract ImageData and enhance
      const rotCtx = rotated.getContext("2d", { willReadFrequently: true });
      if (!rotCtx) return;

      const imgData = rotCtx.getImageData(0, 0, rotated.width, rotated.height);
      const enhancedData = enhanceImageData(imgData, enhConfig);

      // 3. Put onto enhanced canvas
      const enhancedCanvas = document.createElement("canvas");
      enhancedCanvas.width = rotated.width;
      enhancedCanvas.height = rotated.height;
      const enhCtx = enhancedCanvas.getContext("2d");
      if (enhCtx) {
        enhCtx.putImageData(enhancedData, 0, 0);
      }
      enhancedCanvasRef.current = enhancedCanvas;
    } catch (err) {
      console.error("[Enhancement Error]", err);
    } finally {
      setIsProcessingEnhance(false);
    }
  }, [sourceImage, enhConfig]);

  // Debounced enhancement whenever image or config changes
  useEffect(() => {
    if (!sourceImage) return;
    if (enhTimerRef.current) clearTimeout(enhTimerRef.current);
    enhTimerRef.current = setTimeout(() => {
      applyImageEnhancement();
    }, 120);

    return () => {
      if (enhTimerRef.current) clearTimeout(enhTimerRef.current);
    };
  }, [sourceImage, enhConfig, applyImageEnhancement]);

  // Auto-Deskew Estimation
  const handleAutoDeskew = () => {
    if (!enhancedCanvasRef.current) return;
    try {
      const ctx = enhancedCanvasRef.current.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      const imgData = ctx.getImageData(0, 0, enhancedCanvasRef.current.width, enhancedCanvasRef.current.height);
      // Binary from green channel
      const binary = new Uint8ClampedArray(imgData.width * imgData.height);
      for (let i = 0; i < binary.length; i++) {
        binary[i] = imgData.data[i * 4] < 128 ? 0 : 255;
      }
      const estimated = estimateDeskewAngle(binary, imgData.width, imgData.height, 12, 0.4);
      setEnhConfig((prev) => ({ ...prev, deskewAngle: Math.round(estimated * 10) / 10 }));
    } catch (err) {
      console.warn("Auto deskew error:", err);
    }
  };

  // Switch to Step 2: Initialize Grid Boxes from Preset
  const handleProceedToSegmentation = () => {
    if (!enhancedCanvasRef.current) return;
    const w = enhancedCanvasRef.current.width;
    const h = enhancedCanvasRef.current.height;

    const initialBoxes = activePreset.generateBoxes(w, h);
    setBoxes(reindexBoxes(initialBoxes));
    setSelectedBoxId(initialBoxes[0]?.id || null);
    setCurrentStep(2);
  };

  // Change Preset in Step 2
  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = LAYOUT_PRESETS.find((p) => p.id === presetId);
    if (preset && enhancedCanvasRef.current) {
      const w = enhancedCanvasRef.current.width;
      const h = enhancedCanvasRef.current.height;
      const newBoxes = preset.generateBoxes(w, h);
      setBoxes(reindexBoxes(newBoxes));
      setSelectedBoxId(newBoxes[0]?.id || null);

      // Auto update question statement template
      setQuestionStatement(`${preset.defaultStatementEn} / ${preset.defaultStatementUr}`);
    }
  };

  // Auto-Detect Grid & Figures using projection profiles
  const handleAutoDetectGrid = () => {
    if (!enhancedCanvasRef.current) return;
    const ctx = enhancedCanvasRef.current.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const w = enhancedCanvasRef.current.width;
    const h = enhancedCanvasRef.current.height;
    const imgData = ctx.getImageData(0, 0, w, h);

    const binary = new Uint8ClampedArray(w * h);
    for (let i = 0; i < binary.length; i++) {
      binary[i] = imgData.data[i * 4] < 128 ? 0 : 255;
    }

    const detected = autoDetectFigureBoxes(
      binary,
      w,
      h,
      activePreset.problemCount,
      activePreset.optionCount
    );

    if (detected.length > 0) {
      const newBoxes: SlicerBox[] = detected.map((b, idx) => ({
        id: `box-detect-${idx + 1}`,
        role: b.role,
        index: idx,
        label: `${b.role === "problem" ? "Problem" : "Option"} ${idx + 1}`,
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h
      }));

      setBoxes(reindexBoxes(newBoxes));
      setSelectedBoxId(newBoxes[0]?.id || null);
    } else {
      const fallback = activePreset.generateBoxes(w, h);
      setBoxes(reindexBoxes(fallback));
      setSelectedBoxId(fallback[0]?.id || null);
    }
  };

  // Generate Sliced Figures whenever boxes or canvas change
  const refreshSlicedThumbnails = useCallback(() => {
    if (!enhancedCanvasRef.current || boxes.length === 0 || isDraggingRef.current) return;
    const canvas = enhancedCanvasRef.current;
    // Step 2 preview uses lightweight 128px output to keep CPU load at 0% during interactive box editing
    // Step 3 uses high-quality 256px output for crisp review & final LMS import
    const targetOutputSize = currentStep === 2 ? 128 : 256;

    const thumbs = boxes
      .filter((b) => b.role !== "ignored")
      .map((b) => {
        const url = cropAndNormalizeCell(canvas, b, {
          paddingPercent: enhConfig.paddingPercent,
          makeSquare: enhConfig.makeSquare,
          outputSize: targetOutputSize
        });
        return {
          id: b.id,
          role: b.role,
          label: b.label,
          index: b.index,
          dataUrl: url
        };
      });

    setSlicedThumbnails(thumbs);
  }, [boxes, currentStep, enhConfig.paddingPercent, enhConfig.makeSquare]);

  useEffect(() => {
    if (currentStep !== 2 && currentStep !== 3) return;
    if (isDraggingRef.current) return;

    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      refreshSlicedThumbnails();
    }, 120);

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, [boxes, currentStep, refreshSlicedThumbnails]);

  // Step 2 Canvas Mouse Interaction & Dragging
  const checkHandleHit = (x: number, y: number, box: SlicerBox): string | null => {
    // Proportional radius to avoid covering the whole box when small
    const handleRadius = Math.max(5, Math.min(8, Math.min(box.w, box.h) * 0.22));
    const corners = [
      { id: "tl", x: box.x, y: box.y },
      { id: "tr", x: box.x + box.w, y: box.y },
      { id: "bl", x: box.x, y: box.y + box.h },
      { id: "br", x: box.x + box.w, y: box.y + box.h },
      { id: "t", x: box.x + box.w / 2, y: box.y },
      { id: "b", x: box.x + box.w / 2, y: box.y + box.h },
      { id: "l", x: box.x, y: box.y + box.h / 2 },
      { id: "r", x: box.x + box.w, y: box.y + box.h / 2 }
    ];

    for (const h of corners) {
      if (Math.hypot(x - h.x, y - h.y) <= handleRadius) {
        return h.id;
      }
    }
    return null;
  };

  const handleCanvasHoverMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragState.type || !editorCanvasRef.current) return;
    const rect = editorCanvasRef.current.getBoundingClientRect();
    const scaleX = editorCanvasRef.current.width / rect.width;
    const scaleY = editorCanvasRef.current.height / rect.height;

    const curX = (e.clientX - rect.left) * scaleX;
    const curY = (e.clientY - rect.top) * scaleY;

    // Check selected box handles or delete badge
    if (selectedBoxId) {
      const selBox = boxes.find((b) => b.id === selectedBoxId);
      if (selBox) {
        const delX = selBox.x + selBox.w;
        const delY = Math.max(12, selBox.y - 12);
        if (Math.hypot(curX - delX, curY - delY) <= 16) {
          setHoverCursor("pointer");
          return;
        }

        const handleHit = checkHandleHit(curX, curY, selBox);
        if (handleHit) {
          if (handleHit === "tl" || handleHit === "br") setHoverCursor("nwse-resize");
          else if (handleHit === "tr" || handleHit === "bl") setHoverCursor("nesw-resize");
          else if (handleHit === "t" || handleHit === "b") setHoverCursor("ns-resize");
          else if (handleHit === "l" || handleHit === "r") setHoverCursor("ew-resize");
          return;
        }
      }
    }

    // Check if hovering any box or its top label pill
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      const isInside =
        curX >= b.x - 4 &&
        curX <= b.x + b.w + 4 &&
        curY >= Math.max(0, b.y - 24) &&
        curY <= b.y + b.h + 4;

      if (isInside) {
        setHoverCursor("grab");
        return;
      }
    }

    // Otherwise crosshair for drawing
    setHoverCursor("crosshair");
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!editorCanvasRef.current || !enhancedCanvasRef.current) return;
    const rect = editorCanvasRef.current.getBoundingClientRect();
    const scaleX = editorCanvasRef.current.width / rect.width;
    const scaleY = editorCanvasRef.current.height / rect.height;

    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    // Immediately flag dragging to completely disable thumbnail generation during mouse interaction
    isDraggingRef.current = true;

    // 1. Check delete '✕' button hit on currently selected box
    if (selectedBoxId) {
      const selBox = boxes.find((b) => b.id === selectedBoxId);
      if (selBox) {
        const delX = selBox.x + selBox.w;
        const delY = Math.max(12, selBox.y - 12);
        if (Math.hypot(clickX - delX, clickY - delY) <= 16) {
          isDraggingRef.current = false;
          handleDeleteBox();
          return;
        }

        // 2. Check resize handles on selected box
        const handleHit = checkHandleHit(clickX, clickY, selBox);
        if (handleHit) {
          setDragState({
            type: "resize",
            boxId: selBox.id,
            handle: handleHit,
            startX: clickX,
            startY: clickY,
            origBox: { ...selBox }
          });
          return;
        }
      }
    }

    // 3. Check hit on existing boxes (reverse order to pick topmost)
    // Includes header pill tag (top y - 24 to y + h)!
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      const isInside =
        clickX >= b.x - 4 &&
        clickX <= b.x + b.w + 4 &&
        clickY >= Math.max(0, b.y - 24) &&
        clickY <= b.y + b.h + 4;

      if (isInside) {
        setSelectedBoxId(b.id);
        setDragState({
          type: "move",
          boxId: b.id,
          handle: null,
          startX: clickX,
          startY: clickY,
          origBox: { ...b }
        });
        return;
      }
    }

    // 4. Clicked empty canvas area:
    // Prepare for freeform drag-to-draw of any size & position, or strip split
    setSelectedBoxId(null);
    setDragState({
      type: "draw",
      boxId: null,
      handle: null,
      startX: clickX,
      startY: clickY
    });
  };

  // Global window listeners for drag move & release so movement never gets stuck
  useEffect(() => {
    if (!dragState.type) return;

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!editorCanvasRef.current) return;
      isDraggingRef.current = true;
      const rect = editorCanvasRef.current.getBoundingClientRect();
      const scaleX = editorCanvasRef.current.width / rect.width;
      const scaleY = editorCanvasRef.current.height / rect.height;

      const curX = (e.clientX - rect.left) * scaleX;
      const curY = (e.clientY - rect.top) * scaleY;

      const dx = curX - dragState.startX;
      const dy = curY - dragState.startY;

      if (dragState.type === "move" && dragState.origBox && dragState.boxId) {
        const orig = dragState.origBox;
        setBoxes((prev) =>
          prev.map((b) =>
            b.id === dragState.boxId
              ? {
                  ...b,
                  x: Math.round(Math.max(0, orig.x + dx)),
                  y: Math.round(Math.max(0, orig.y + dy))
                }
              : b
          )
        );
      } else if (
        dragState.type === "resize" &&
        dragState.origBox &&
        dragState.handle &&
        dragState.boxId
      ) {
        const orig = dragState.origBox;
        let nx = orig.x;
        let ny = orig.y;
        let nw = orig.w;
        let nh = orig.h;

        if (dragState.handle.includes("r")) nw = Math.max(10, orig.w + dx);
        if (dragState.handle.includes("b")) nh = Math.max(10, orig.h + dy);
        if (dragState.handle.includes("l")) {
          nw = Math.max(10, orig.w - dx);
          nx = orig.x + dx;
        }
        if (dragState.handle.includes("t")) {
          nh = Math.max(10, orig.h - dy);
          ny = orig.y + dy;
        }

        setBoxes((prev) =>
          prev.map((b) =>
            b.id === dragState.boxId
              ? {
                  ...b,
                  x: Math.round(nx),
                  y: Math.round(ny),
                  w: Math.round(nw),
                  h: Math.round(nh)
                }
              : b
          )
        );
      } else if (dragState.type === "draw") {
        const curW = Math.round(Math.abs(curX - dragState.startX));
        const curH = Math.round(Math.abs(curY - dragState.startY));
        const curLeft = Math.round(Math.min(dragState.startX, curX));
        const curTop = Math.round(Math.min(dragState.startY, curY));

        // Fast strip-splitter drafting mode
        if (drawToolMode === "strip_problems" || drawToolMode === "strip_options") {
          const count = drawToolMode === "strip_problems" ? 4 : 5;
          const role: BoxRole = drawToolMode === "strip_problems" ? "problem" : "option";
          const draft = {
            x: curLeft,
            y: curTop,
            w: curW,
            h: curH,
            count,
            role
          };
          stripDraftRef.current = draft;
          setStripDraft(draft);
          return;
        }

        // Standard single box drawing
        const dist = Math.hypot(curX - dragState.startX, curY - dragState.startY);
        if (!dragState.boxId && dist >= 8) {
          const newId = `box-user-${Date.now()}`;
          const effectiveRole =
            drawToolMode === "target" ? "target" : drawToolMode === "option" ? "option" : "problem";
          const newBox: SlicerBox = {
            id: newId,
            role: effectiveRole,
            index: boxes.length,
            label: `${effectiveRole === "problem" ? "Problem" : effectiveRole === "target" ? "Target (?)" : "Option"} ${boxes.length + 1}`,
            x: curLeft,
            y: curTop,
            w: Math.max(15, curW),
            h: Math.max(15, curH)
          };
          setBoxes((prev) => [...prev, newBox]);
          setSelectedBoxId(newId);
          setDragState((prev) => ({
            ...prev,
            boxId: newId,
            origBox: newBox
          }));
          return;
        }

        if (dragState.boxId) {
          setBoxes((prev) =>
            prev.map((b) => (b.id === dragState.boxId ? { ...b, x: curLeft, y: curTop, w: Math.max(15, curW), h: Math.max(15, curH) } : b))
          );
        }
      }
    };

    const handleWindowMouseUp = () => {
      isDraggingRef.current = false;
      const draft = stripDraftRef.current;
      stripDraftRef.current = null;
      setStripDraft(null);

      if (draft && draft.w >= 30 && draft.h >= 20) {
        // Multi-cell strip splitter commit!
        const gap = 2;
        const count = draft.count;
        const totalGap = (count - 1) * gap;
        const cellW = Math.max(10, Math.floor((draft.w - totalGap) / count));
        const newBoxesToAdd: SlicerBox[] = [];

        for (let i = 0; i < count; i++) {
          const letter = String.fromCharCode(65 + i);
          const label = draft.role === "problem" ? `Problem ${i + 1}` : `Option ${letter}`;
          newBoxesToAdd.push({
            id: `box-${draft.role}-${Date.now()}-${i}`,
            role: draft.role,
            index: i,
            label,
            x: draft.x + i * (cellW + gap),
            y: draft.y,
            w: cellW,
            h: draft.h
          });
        }

        // Replace boxes of this role or combine
        setBoxes((prev) => {
          const filtered = prev.filter((b) => b.role !== draft.role);
          const combined = draft.role === "problem" ? [...newBoxesToAdd, ...filtered] : [...filtered, ...newBoxesToAdd];
          return reindexBoxes(combined);
        });
        setSelectedBoxId(newBoxesToAdd[0]?.id || null);
      } else {
        setBoxes((prev) => reindexBoxes(prev));
      }

      setDragState({ type: null, boxId: null, handle: null, startX: 0, startY: 0 });

      // Debounced thumbnail refresh right after drag/drop release
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        refreshSlicedThumbnails();
      }, 50);
    };

    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
    };
  }, [dragState, drawToolMode, boxes.length, refreshSlicedThumbnails]);

  // Render Box Editor on HTML5 Canvas
  useEffect(() => {
    if (currentStep !== 2 || !editorCanvasRef.current || !enhancedCanvasRef.current) return;

    const canvas = editorCanvasRef.current;
    const srcCanvas = enhancedCanvasRef.current;

    // Guard canvas reallocation to prevent thrashing GPU buffer
    if (canvas.width !== srcCanvas.width || canvas.height !== srcCanvas.height) {
      canvas.width = srcCanvas.width;
      canvas.height = srcCanvas.height;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // 1. Draw enhanced background
    ctx.drawImage(srcCanvas, 0, 0);

    // 2. Draw semi-transparent dim overlay
    ctx.fillStyle = "rgba(15, 23, 42, 0.15)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 3. Draw each box
    boxes.forEach((b) => {
      const isSelected = b.id === selectedBoxId;

      // Clear dark overlay inside the box to highlight it
      ctx.drawImage(
        srcCanvas,
        b.x,
        b.y,
        b.w,
        b.h,
        b.x,
        b.y,
        b.w,
        b.h
      );

      // Box border color
      let strokeColor = "#3b82f6"; // Blue for problem
      let badgeBg = "#1d4ed8";
      if (b.role === "option") {
        strokeColor = "#10b981"; // Emerald for option
        badgeBg = "#047857";
      } else if (b.role === "target") {
        strokeColor = "#f59e0b"; // Amber for target
        badgeBg = "#b45309";
      } else if (b.role === "ignored") {
        strokeColor = "#94a3b8"; // Slate for ignored
        badgeBg = "#475569";
      }

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isSelected ? 3.5 : 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      // Label Pill Tag
      ctx.fillStyle = badgeBg;
      ctx.font = "bold 13px 'Segoe UI', Arial, sans-serif";
      const tagText = b.label;
      const tagW = ctx.measureText(tagText).width + 16;
      const tagH = 22;

      ctx.fillRect(b.x, Math.max(0, b.y - tagH), tagW, tagH);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(tagText, b.x + 8, Math.max(15, b.y - 6));

      // Draw handles if selected
      if (isSelected) {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.5;

        const handleRadius = 6;
        const corners = [
          { x: b.x, y: b.y },
          { x: b.x + b.w, y: b.y },
          { x: b.x, y: b.y + b.h },
          { x: b.x + b.w, y: b.y + b.h },
          { x: b.x + b.w / 2, y: b.y },
          { x: b.x + b.w / 2, y: b.y + b.h },
          { x: b.x, y: b.y + b.h / 2 },
          { x: b.x + b.w, y: b.y + b.h / 2 }
        ];

        corners.forEach((c) => {
          ctx.beginPath();
          ctx.arc(c.x, c.y, handleRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // Draw close/delete '✕' badge at top-right
        const delX = b.x + b.w;
        const delY = Math.max(12, b.y - 12);
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(delX, delY, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✕", delX, delY);
        ctx.textAlign = "start";
        ctx.textBaseline = "alphabetic";
      }
    });

    // 4. Draw active Strip Drafting Preview
    if (stripDraft) {
      const { x, y, w, h, count, role } = stripDraft;
      const stroke = role === "problem" ? "#2563eb" : "#059669";
      const fill = role === "problem" ? "rgba(37, 99, 235, 0.12)" : "rgba(5, 150, 105, 0.12)";
      ctx.strokeStyle = stroke;
      ctx.fillStyle = fill;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x, y, w, h);
      ctx.fillRect(x, y, w, h);

      const cellW = w / count;
      for (let i = 0; i < count; i++) {
        const cx = x + i * cellW;
        if (i > 0) {
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.lineTo(cx, y + h);
          ctx.stroke();
        }
        const cellLabel = role === "problem" ? `P${i + 1}` : `Opt ${String.fromCharCode(65 + i)}`;
        ctx.fillStyle = stroke;
        ctx.font = "bold 13px sans-serif";
        ctx.fillText(cellLabel, cx + 6, Math.min(y + 18, y + h - 4));
      }
      ctx.setLineDash([]);
    }
  }, [boxes, selectedBoxId, currentStep, stripDraft]);

  // Selected Box actions
  const handleChangeRole = (role: BoxRole) => {
    if (!selectedBoxId) return;
    setBoxes((prev) =>
      reindexBoxes(
        prev.map((b) => (b.id === selectedBoxId ? { ...b, role } : b))
      )
    );
  };

  const handleDeleteBox = () => {
    if (!selectedBoxId) return;
    setBoxes((prev) => reindexBoxes(prev.filter((b) => b.id !== selectedBoxId)));
    setSelectedBoxId(null);
  };

  const handleAddBox = (role: BoxRole) => {
    if (!enhancedCanvasRef.current) return;
    const w = enhancedCanvasRef.current.width;
    const h = enhancedCanvasRef.current.height;
    const boxSize = Math.round(Math.min(w, h) * 0.30);

    const sameRoleBoxes = boxes.filter((b) => b.role === role);
    let newX = Math.round(w / 2 - boxSize / 2);
    let newY = Math.round(h / 2 - boxSize / 2);
    let newW = boxSize;
    let newH = boxSize;

    if (sameRoleBoxes.length > 0) {
      const last = sameRoleBoxes[sameRoleBoxes.length - 1];
      newW = last.w;
      newH = last.h;
      newY = last.y;
      newX = last.x + last.w + 10;
      if (newX + newW > w) {
        newX = Math.max(10, last.x);
        newY = Math.min(h - newH, last.y + last.h + 10);
      }
    }

    const newBox: SlicerBox = {
      id: `box-${Date.now()}`,
      role,
      index: boxes.length,
      label: `${role === "problem" ? "Problem" : role === "target" ? "Target (?)" : "Option"} ${boxes.length + 1}`,
      x: newX,
      y: newY,
      w: newW,
      h: newH
    };

    setBoxes((prev) => reindexBoxes([...prev, newBox]));
    setSelectedBoxId(newBox.id);
  };

  const handleDuplicateBox = () => {
    if (!selectedBoxId) return;
    const orig = boxes.find((b) => b.id === selectedBoxId);
    if (!orig) return;

    const newId = `box-dup-${Date.now()}`;
    const newBox: SlicerBox = {
      ...orig,
      id: newId,
      x: orig.x + orig.w + 10,
      y: orig.y
    };
    setBoxes((prev) => reindexBoxes([...prev, newBox]));
    setSelectedBoxId(newId);
  };

  const handleMakeSquare = () => {
    if (!selectedBoxId) return;
    setBoxes((prev) =>
      prev.map((b) => {
        if (b.id !== selectedBoxId) return b;
        const size = Math.max(b.w, b.h);
        return { ...b, w: size, h: size };
      })
    );
  };

  const selectedBox = useMemo(() => {
    return boxes.find((b) => b.id === selectedBoxId) || null;
  }, [boxes, selectedBoxId]);

  const handleUpdateSelectedBox = (updates: Partial<SlicerBox>) => {
    if (!selectedBoxId) return;
    setBoxes((prev) =>
      prev.map((b) => (b.id === selectedBoxId ? { ...b, ...updates } : b))
    );
  };

  const handleNudgeSelectedBox = (dx: number, dy: number) => {
    if (!selectedBoxId) return;
    setBoxes((prev) =>
      prev.map((b) =>
        b.id === selectedBoxId
          ? {
              ...b,
              x: Math.round(Math.max(0, b.x + dx)),
              y: Math.round(Math.max(0, b.y + dy))
            }
          : b
      )
    );
  };

  const handleResizeSelectedBox = (dw: number, dh: number) => {
    if (!selectedBoxId) return;
    setBoxes((prev) =>
      prev.map((b) =>
        b.id === selectedBoxId
          ? {
              ...b,
              w: Math.round(Math.max(10, b.w + dw)),
              h: Math.round(Math.max(10, b.h + dh))
            }
          : b
      )
    );
  };

  const handleApplySizeToRole = (role: BoxRole) => {
    if (!selectedBox) return;
    setBoxes((prev) =>
      prev.map((b) => (b.role === role ? { ...b, w: selectedBox.w, h: selectedBox.h } : b))
    );
  };

  const handleApplySizeToAll = () => {
    if (!selectedBox) return;
    setBoxes((prev) =>
      prev.map((b) => ({ ...b, w: selectedBox.w, h: selectedBox.h }))
    );
  };

  const handleClearAllBoxes = () => {
    if (boxes.length === 0) return;
    if (confirm("Are you sure you want to clear all bounding boxes? You can freely draw new ones.")) {
      setBoxes([]);
      setSelectedBoxId(null);
    }
  };

  // Keyboard shortcut listener for box movement, deletion, and duplication
  useEffect(() => {
    if (currentStep !== 2) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedBoxId) {
          e.preventDefault();
          handleDeleteBox();
        }
      } else if (e.key === "Escape") {
        setSelectedBoxId(null);
      } else if (e.key === "d" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleDuplicateBox();
      } else if (selectedBoxId && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        setBoxes((prev) =>
          prev.map((b) =>
            b.id === selectedBoxId ? { ...b, x: Math.max(0, b.x + dx), y: Math.max(0, b.y + dy) } : b
          )
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentStep, selectedBoxId, boxes]);

  // Align All Boxes in Row / Height / Width
  const handleAlignRowBoxes = () => {
    if (boxes.length < 2) return;
    const problems = boxes.filter((b) => b.role === "problem");
    if (problems.length > 0) {
      const avgY = Math.round(problems.reduce((s, b) => s + b.y, 0) / problems.length);
      const avgH = Math.round(problems.reduce((s, b) => s + b.h, 0) / problems.length);
      const avgW = Math.round(problems.reduce((s, b) => s + b.w, 0) / problems.length);
      setBoxes((prev) =>
        prev.map((b) =>
          b.role === "problem" ? { ...b, y: avgY, h: avgH, w: avgW } : b
        )
      );
    }
    const options = boxes.filter((b) => b.role === "option");
    if (options.length > 0) {
      const avgY = Math.round(options.reduce((s, b) => s + b.y, 0) / options.length);
      const avgH = Math.round(options.reduce((s, b) => s + b.h, 0) / options.length);
      const avgW = Math.round(options.reduce((s, b) => s + b.w, 0) / options.length);
      setBoxes((prev) =>
        prev.map((b) =>
          b.role === "option" ? { ...b, y: avgY, h: avgH, w: avgW } : b
        )
      );
    }
  };

  const handleAlignWidths = () => {
    if (boxes.length < 2) return;
    const selected = boxes.find((b) => b.id === selectedBoxId);
    const targetW = selected ? selected.w : Math.round(boxes.reduce((s, b) => s + b.w, 0) / boxes.length);
    setBoxes((prev) => prev.map((b) => ({ ...b, w: targetW })));
  };

  // 1-Click Auto-Fit: Uses projection profile analysis to snap boxes directly over the figures
  const handleAutoFitScan = () => {
    handleAutoDetectGrid();
  };

  // Group Row Actions: Shift, Resize, Distribute Evenly
  const handleShiftGroup = (role: BoxRole, dx: number, dy: number) => {
    setBoxes((prev) =>
      prev.map((b) =>
        b.role === role
          ? {
              ...b,
              x: Math.round(Math.max(0, b.x + dx)),
              y: Math.round(Math.max(0, b.y + dy))
            }
          : b
      )
    );
  };

  const handleResizeGroup = (role: BoxRole, dw: number, dh: number) => {
    setBoxes((prev) =>
      prev.map((b) =>
        b.role === role
          ? {
              ...b,
              w: Math.round(Math.max(10, b.w + dw)),
              h: Math.round(Math.max(10, b.h + dh))
            }
          : b
      )
    );
  };

  const handleDistributeGroup = (role: BoxRole) => {
    setBoxes((prev) => {
      const group = prev.filter((b) => b.role === role).sort((a, b) => a.x - b.x);
      if (group.length <= 1) return prev;

      const first = group[0];
      const last = group[group.length - 1];
      const totalSpan = (last.x + last.w) - first.x;
      const totalBoxW = group.reduce((sum, b) => sum + b.w, 0);
      const avgBoxW = Math.round(totalBoxW / group.length);
      const avgBoxH = Math.round(group.reduce((sum, b) => sum + b.h, 0) / group.length);
      const avgY = Math.round(group.reduce((sum, b) => sum + b.y, 0) / group.length);

      const netGap = Math.max(0, Math.round((totalSpan - avgBoxW * group.length) / (group.length - 1)));

      const updatedMap = new Map<string, Partial<SlicerBox>>();
      group.forEach((b, idx) => {
        updatedMap.set(b.id, {
          x: first.x + idx * (avgBoxW + netGap),
          y: avgY,
          w: avgBoxW,
          h: avgBoxH
        });
      });

      return prev.map((b) => {
        const u = updatedMap.get(b.id);
        return u ? { ...b, ...u } : b;
      });
    });
  };

  // Swap helpers for Step 3 figure re-ordering
  const handleSwapProblemBoxes = (idxA: number, idxB: number) => {
    const problemBoxes = boxes.filter((b) => b.role === "problem");
    if (idxA < 0 || idxA >= problemBoxes.length || idxB < 0 || idxB >= problemBoxes.length) return;
    const boxA = problemBoxes[idxA];
    const boxB = problemBoxes[idxB];
    setBoxes((prev) =>
      prev.map((b) => {
        if (b.id === boxA.id) {
          return { ...b, x: boxB.x, y: boxB.y, w: boxB.w, h: boxB.h };
        }
        if (b.id === boxB.id) {
          return { ...b, x: boxA.x, y: boxA.y, w: boxA.w, h: boxA.h };
        }
        return b;
      })
    );
  };

  const handleSwapOptionBoxes = (idxA: number, idxB: number) => {
    const optionBoxes = boxes.filter((b) => b.role === "option");
    if (idxA < 0 || idxA >= optionBoxes.length || idxB < 0 || idxB >= optionBoxes.length) return;
    const boxA = optionBoxes[idxA];
    const boxB = optionBoxes[idxB];
    setBoxes((prev) =>
      prev.map((b) => {
        if (b.id === boxA.id) {
          return { ...b, x: boxB.x, y: boxB.y, w: boxB.w, h: boxB.h };
        }
        if (b.id === boxB.id) {
          return { ...b, x: boxA.x, y: boxA.y, w: boxA.w, h: boxA.h };
        }
        return b;
      })
    );
  };

  // Effective Target Slot in Problem Sequence
  const problemBoxesList = useMemo(() => boxes.filter((b) => b.role === "problem"), [boxes]);
  const optionBoxesList = useMemo(() => boxes.filter((b) => b.role === "option"), [boxes]);
  const targetBoxItem = useMemo(() => boxes.find((b) => b.role === "target"), [boxes]);

  const effectiveTargetSlot = useMemo(() => {
    if (targetSlotIndex >= 0 && targetSlotIndex <= problemBoxesList.length) {
      return targetSlotIndex;
    }
    return problemBoxesList.length; // Default at end
  }, [targetSlotIndex, problemBoxesList.length]);

  // Step 3 Submit: Upload Slices & Create Question
  const handleSaveToQuestionBank = async () => {
    if (slicedThumbnails.length === 0) return;
    setIsSubmitting(true);
    setSubmitErrorMsg(null);
    setSubmitSuccessMsg(null);

    try {
      // 1. Batch upload sliced shapes to backend
      const uploadPayload = {
        items: slicedThumbnails.map((s) => ({
          id: s.id,
          label: s.label,
          role: s.role,
          dataUrl: s.dataUrl
        }))
      };

      const uploadRes = await fetch("/api/admin/shapes/batch-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(uploadPayload)
      });

      if (!uploadRes.ok) {
        const errJson = (await uploadRes.json()) as any;
        throw new Error(errJson?.error || "Failed to upload sliced shape assets.");
      }

      const uploadData = (await uploadRes.json()) as any;
      const uploadedMap = new Map<string, string>();
      (uploadData?.uploaded || []).forEach((u: any) => {
        uploadedMap.set(u.id, u.url);
      });

      // 2. Assemble Problem Figures and Options
      const problemFigures: string[] = [];
      problemBoxesList.forEach((b) => {
        const url = uploadedMap.get(b.id) || "";
        if (url) problemFigures.push(url);
      });

      const optionsList: Array<{ id: string; label: string; image_url: string; text?: string }> = [];
      optionBoxesList.forEach((b, idx) => {
        const url = uploadedMap.get(b.id) || "";
        const optLetter = OPTION_LABELS_ALPHA[idx] || String(idx + 1);
        optionsList.push({
          id: String(idx + 1),
          label: optLetter,
          image_url: url,
          text: `Option ${optLetter}`
        });
      });

      // Map correct answer number
      let correctNum = "1";
      const targetMatch = optionsList.find(
        (o) => o.label.toUpperCase() === correctOptionLabel.toUpperCase()
      );
      if (targetMatch) {
        correctNum = targetMatch.id;
      }

      const targetBoxUrl = targetBoxItem ? uploadedMap.get(targetBoxItem.id) : undefined;

      // Assemble options_json
      const optionsJson = JSON.stringify({
        sub_type: activePreset.subType,
        problem_images: problemFigures,
        target_slot: effectiveTargetSlot,
        target_placeholder: "?",
        ...(useSlicedTargetImage && targetBoxUrl ? { target_image_url: targetBoxUrl } : {}),
        options: optionsList,
        ...(activePreset.matrixGrid ? { matrix_grid: activePreset.matrixGrid } : {})
      });

      // 3. Create question in Question Bank
      const questionPayload = {
        course_id: Number(courseId) || 1,
        topic: topic || "Non-Verbal Intelligence",
        difficulty,
        question_text: questionStatement,
        question_type: "non_verbal",
        marks: Number(marks) || 10,
        options_json: optionsJson,
        correct_answer: correctNum,
        explanation,
        tags
      };

      const createRes = await fetch("/api/admin/question-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(questionPayload)
      });

      if (!createRes.ok) {
        const createErr = (await createRes.json()) as any;
        throw new Error(createErr?.error || "Failed to create question in database.");
      }

      setSubmitSuccessMsg("Question and all segmented shape assets saved to Question Bank successfully!");
      if (onImportSuccess) {
        onImportSuccess();
      }
    } catch (err: any) {
      console.error("[Question Creation Error]", err);
      setSubmitErrorMsg(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Apply Directly to Open Manual Question Editor
  const handleApplyToManualEditor = () => {
    if (!onApplyToManualEditor || slicedThumbnails.length === 0) return;

    const problemImages = problemBoxesList
      .map((b) => {
        const found = slicedThumbnails.find((t) => t.id === b.id);
        return found ? found.dataUrl : "";
      })
      .filter(Boolean);

    const optionsList = optionBoxesList.map((b, idx) => {
      const found = slicedThumbnails.find((t) => t.id === b.id);
      const optLetter = OPTION_LABELS_ALPHA[idx] || String(idx + 1);
      return {
        id: String(idx + 1),
        label: optLetter,
        image_url: found ? found.dataUrl : "",
        text: `Option ${optLetter}`
      };
    });

    let correctNum = "1";
    const targetMatch = optionsList.find(
      (o) => o.label.toUpperCase() === correctOptionLabel.toUpperCase()
    );
    if (targetMatch) correctNum = targetMatch.id;

    onApplyToManualEditor({
      subType: activePreset.subType,
      matrixGrid: activePreset.matrixGrid,
      problemImages,
      targetSlot: effectiveTargetSlot,
      options: optionsList,
      correctAnswer: correctNum,
      questionText: questionStatement,
      explanation,
      topic,
      difficulty
    });

    onClose();
  };

  // Export to Standard Excel Sheet
  const handleExportToExcel = () => {
    const matchedCourse = courses.find((c) => String(c.id) === courseId) || courses[0];
    const problemImages = problemBoxesList.map((b) => {
      const found = slicedThumbnails.find((t) => t.id === b.id);
      return found ? found.dataUrl : "";
    });

    const optionsList = optionBoxesList.map((b, idx) => {
      const found = slicedThumbnails.find((t) => t.id === b.id);
      const optLetter = OPTION_LABELS_ALPHA[idx] || String(idx + 1);
      return {
        label: optLetter,
        url: found ? found.dataUrl : ""
      };
    });

    const wb = exportNonVerbalQuestionsToExcel([
      {
        courseCode: matchedCourse ? matchedCourse.code : "CS-101",
        topic,
        difficulty,
        marks,
        questionStatement,
        subType: activePreset.subType,
        problemFigures: problemImages,
        targetSlot: effectiveTargetSlot,
        options: optionsList,
        correctOption: correctOptionLabel,
        explanation,
        tags
      }
    ]);

    XLSX.writeFile(wb, `non_verbal_sliced_question_${Date.now()}.xlsx`);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/80 backdrop-blur-md overflow-hidden animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-7xl h-[94vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
        
        {/* ======================================================== */}
        {/* HEADER BAR & STEPPER                                     */}
        {/* ======================================================== */}
        <header className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-600 to-amber-500 text-white flex items-center justify-center shadow-md">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-slate-900 tracking-tight">
                  Non-Verbal Image Slicer & Enhancer
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 border border-orange-200">
                  CV Powered
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Clean scanned or hand-drawn pages, slice variable reasoning grids, and import directly into the LMS.
              </p>
            </div>
          </div>

          {/* Stepper Wizard Progress */}
          <div className="flex items-center gap-1 sm:gap-3 bg-white p-1 rounded-2xl border border-slate-200 shadow-2xs">
            {[
              { num: 1, label: "1. Enhance & Deskew" },
              { num: 2, label: "2. Grid & Slicer" },
              { num: 3, label: "3. Review & Import" }
            ].map((st) => (
              <button
                key={st.num}
                type="button"
                onClick={() => {
                  if (st.num === 1) setCurrentStep(1);
                  else if (st.num === 2 && sourceImage) handleProceedToSegmentation();
                  else if (st.num === 3 && boxes.length > 0) setCurrentStep(3);
                }}
                disabled={!sourceImage && st.num > 1}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  currentStep === st.num
                    ? "bg-orange-600 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                }`}
              >
                <span>{st.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* ======================================================== */}
        {/* BODY CONTAINER: STEP 1, 2, or 3                           */}
        {/* ======================================================== */}
        <main className="flex-1 overflow-hidden flex flex-col">
          
          {/* ====================================================== */}
          {/* STEP 1: IMAGE CLEANUP, ADAPTIVE THRESHOLD & DESKEW     */}
          {/* ====================================================== */}
          {currentStep === 1 && (
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
              
              {/* Left Controls Sidebar (Enhancement Options) */}
              <aside className="w-full lg:w-80 p-5 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 overflow-y-auto space-y-5 shrink-0">
                
                {/* Upload & Demo Sheet */}
                <div className="space-y-2.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                    Source Page / Scan
                  </span>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    className="hidden"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-2.5 rounded-xl border-2 border-dashed border-orange-300 hover:border-orange-500 bg-orange-50/50 hover:bg-orange-50 text-orange-950 font-bold text-xs flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Upload className="w-4 h-4 text-orange-600" />
                      <span>Upload Scan</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleLoadDemoSheet}
                      className="px-3 py-2.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex flex-col items-center justify-center gap-1 transition shadow-2xs cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span>Load Demo Sheet</span>
                    </button>
                  </div>
                </div>

                {/* Preset Filters */}
                <div className="space-y-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                    Enhancement Presets
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      {
                        label: "Smooth Textbook",
                        cfg: { mode: "adaptive" as const, sensitivity: 16, noiseFilterRadius: 1, edgeSmoothing: 2, lineStraightening: 1 }
                      },
                      {
                        label: "Vector Clean (Smooth)",
                        cfg: { mode: "adaptive" as const, sensitivity: 18, noiseFilterRadius: 1, edgeSmoothing: 3, lineStraightening: 2 }
                      },
                      {
                        label: "Pencil / Faint",
                        cfg: { mode: "adaptive" as const, sensitivity: 26, noiseFilterRadius: 1, edgeSmoothing: 2, lineStraightening: 1 }
                      },
                      {
                        label: "High Contrast",
                        cfg: { mode: "otsu" as const, sensitivity: 15, noiseFilterRadius: 0, edgeSmoothing: 1, lineStraightening: 0 }
                      },
                      {
                        label: "Raw Grayscale",
                        cfg: { mode: "raw" as const, sensitivity: 15, noiseFilterRadius: 0, edgeSmoothing: 0, lineStraightening: 0 }
                      }
                    ].map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setEnhConfig((prev) => ({ ...prev, ...p.cfg }))}
                        className={`px-2 py-1.5 rounded-xl text-xs font-bold border transition text-left ${
                          enhConfig.mode === p.cfg.mode && enhConfig.sensitivity === p.cfg.sensitivity
                            ? "bg-orange-600 text-white border-orange-600 shadow-2xs"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Adaptive Threshold Sensitivity */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-700">Adaptive Sensitivity</span>
                    <span className="font-mono text-orange-600 font-bold">{enhConfig.sensitivity}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="45"
                    value={enhConfig.sensitivity}
                    onChange={(e) =>
                      setEnhConfig((prev) => ({ ...prev, sensitivity: Number(e.target.value) }))
                    }
                    className="w-full accent-orange-600 cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-400">
                    Higher values capture faint pencil strokes; lower values suppress background grain.
                  </p>
                </div>

                {/* Edge Smoothing & Curve Refinement */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-700">Edge Smoothing & Anti-Aliasing</span>
                    <span className="font-mono text-orange-600 font-bold">{enhConfig.edgeSmoothing ?? 2}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="5"
                    step="1"
                    value={enhConfig.edgeSmoothing ?? 2}
                    onChange={(e) =>
                      setEnhConfig((prev) => ({ ...prev, edgeSmoothing: Number(e.target.value) }))
                    }
                    className="w-full accent-orange-600 cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-400">
                    Eliminates jagged pixel stairs, making lines straight and curves smooth.
                  </p>
                </div>

                {/* Line Straightening & Notch Filter */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-700">Line Straightening & Refinement</span>
                    <span className="font-mono text-orange-600 font-bold">
                      {(enhConfig.lineStraightening ?? 1) === 0 ? "Off" : `Level ${enhConfig.lineStraightening ?? 1}`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="3"
                    step="1"
                    value={enhConfig.lineStraightening ?? 1}
                    onChange={(e) =>
                      setEnhConfig((prev) => ({ ...prev, lineStraightening: Number(e.target.value) }))
                    }
                    className="w-full accent-orange-600 cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-400">
                    Fills micro-notches along lines and aligns rough hand-drawn pen boundaries.
                  </p>
                </div>

                {/* Speckle Noise Filter */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-700">Noise & Speckle Filter</span>
                    <span className="font-mono text-orange-600 font-bold">{enhConfig.noiseFilterRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="3"
                    step="1"
                    value={enhConfig.noiseFilterRadius}
                    onChange={(e) =>
                      setEnhConfig((prev) => ({ ...prev, noiseFilterRadius: Number(e.target.value) }))
                    }
                    className="w-full accent-orange-600 cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-400">
                    Erases scanner dust, paper specks, and bleed-through dots.
                  </p>
                </div>

                {/* Deskew & Rotation */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">Deskew & Rotation</span>
                    <button
                      type="button"
                      onClick={handleAutoDeskew}
                      className="text-[10px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-lg transition"
                    >
                      Auto Deskew
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min="-20"
                      max="20"
                      step="0.2"
                      value={enhConfig.deskewAngle}
                      onChange={(e) =>
                        setEnhConfig((prev) => ({ ...prev, deskewAngle: Number(e.target.value) }))
                      }
                      className="w-full accent-orange-600 cursor-pointer"
                    />
                    <span className="font-mono text-xs font-bold text-slate-600 w-12 text-right">
                      {enhConfig.deskewAngle}°
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setEnhConfig((prev) => ({
                          ...prev,
                          deskewAngle: (prev.deskewAngle - 90) % 360
                        }))
                      }
                      className="flex-1 py-1 px-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> -90°
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEnhConfig((prev) => ({
                          ...prev,
                          deskewAngle: (prev.deskewAngle + 90) % 360
                        }))
                      }
                      className="flex-1 py-1 px-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1"
                    >
                      <RotateCw className="w-3.5 h-3.5" /> +90°
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnhConfig((prev) => ({ ...prev, deskewAngle: 0 }))}
                      className="py-1 px-2.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-500 hover:bg-slate-50"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {/* Shape Padding */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-700">Shape Margin Padding</span>
                    <span className="font-mono text-orange-600 font-bold">{enhConfig.paddingPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="25"
                    value={enhConfig.paddingPercent}
                    onChange={(e) =>
                      setEnhConfig((prev) => ({ ...prev, paddingPercent: Number(e.target.value) }))
                    }
                    className="w-full accent-orange-600 cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-400">
                    Consistent white margin around each extracted figure.
                  </p>
                </div>

              </aside>

              {/* Center Canvas Preview Area */}
              <div className="flex-1 flex flex-col bg-slate-900/5 relative overflow-hidden">
                
                {/* View Toolbar */}
                <div className="px-5 py-3 border-b border-slate-200 bg-white flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500">Preview Mode:</span>
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                      {[
                        { id: "enhanced" as const, label: "Enhanced Clean" },
                        { id: "original" as const, label: "Original Scan" }
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPreviewMode(m.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                            previewMode === m.id
                              ? "bg-white text-slate-900 shadow-2xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {sourceImage && (
                      <span className="text-[11px] font-mono text-slate-400">
                        {sourceImage.naturalWidth || sourceImage.width} × {sourceImage.naturalHeight || sourceImage.height} px
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={handleProceedToSegmentation}
                      disabled={!sourceImage}
                      className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition cursor-pointer"
                    >
                      <span>Next: Grid & Box Slicer</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Main Image Viewport */}
                <div className="flex-1 overflow-auto p-6 flex items-center justify-center">
                  {!sourceImage ? (
                    <div className="max-w-md text-center p-8 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-4">
                      <div className="w-16 h-16 rounded-3xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
                        <Upload className="w-8 h-8" />
                      </div>
                      <h3 className="text-base font-bold text-slate-900">
                        No Non-Verbal Image Loaded
                      </h3>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Upload a scanned question paper, mobile photograph of textbook diagrams, or click below to load our built-in non-verbal test sheet.
                      </p>
                      <div className="flex justify-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={handleLoadDemoSheet}
                          className="px-4 py-2.5 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 shadow-xs transition cursor-pointer flex items-center gap-1.5"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>Load Sample Test Sheet</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="relative border border-slate-300 rounded-2xl shadow-lg overflow-hidden bg-white max-w-full">
                      {previewMode === "original" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={sourceDataUrl || ""}
                          alt="Original Scan"
                          className="max-h-[68vh] object-contain block"
                        />
                      ) : (
                        enhancedCanvasRef.current && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={enhancedCanvasRef.current.toDataURL()}
                            alt="Enhanced Clean"
                            className="max-h-[68vh] object-contain block"
                          />
                        )
                      )}
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* ====================================================== */}
          {/* STEP 2: INTERACTIVE GRID & BOUNDING BOX SEGMENTATION   */}
          {/* ====================================================== */}
          {currentStep === 2 && (
            <div className="flex-1 flex flex-col overflow-hidden">
              
              {/* Presets Bar & Action Controls */}
              <div className="px-5 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                    <Layers className="w-4 h-4 text-orange-600" />
                    <span>Preset:</span>
                  </span>

                  <select
                    value={selectedPresetId}
                    onChange={(e) => handleSelectPreset(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  >
                    {LAYOUT_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handleAutoFitScan}
                    className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                    title="1-Click Auto-Fit: Generates 4 Problem figures on the left and 5 Option choices on the right perfectly aligned"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
                    <span>⚡ Auto-Fit Scan</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAutoDetectGrid}
                    className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>Auto-Detect Shapes</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAlignRowBoxes}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
                    title="Align row heights and baseline"
                  >
                    Align Heights
                  </button>

                  <button
                    type="button"
                    onClick={handleAlignWidths}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
                    title="Equalize all figure box widths"
                  >
                    Align Widths
                  </button>

                  {/* Draw Tool Mode Selector */}
                  <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 pl-2 pr-0.5">Drag to Draw:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawToolMode("problem");
                        setActiveDrawingRole("problem");
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                        drawToolMode === "problem"
                          ? "bg-blue-600 text-white shadow-2xs"
                          : "text-slate-600 hover:bg-white"
                      }`}
                    >
                      Problem Box
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawToolMode("option");
                        setActiveDrawingRole("option");
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                        drawToolMode === "option"
                          ? "bg-emerald-600 text-white shadow-2xs"
                          : "text-slate-600 hover:bg-white"
                      }`}
                    >
                      Option Box
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawToolMode("target");
                        setActiveDrawingRole("target");
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                        drawToolMode === "target"
                          ? "bg-amber-600 text-white shadow-2xs"
                          : "text-slate-600 hover:bg-white"
                      }`}
                    >
                      Target (?)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawToolMode("strip_problems")}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer flex items-center gap-1 ${
                        drawToolMode === "strip_problems"
                          ? "bg-blue-600 text-white shadow-2xs"
                          : "text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200"
                      }`}
                      title="Draw 1 rectangle over all problem figures: automatically splits into 4 figures upon mouse release"
                    >
                      <Zap className="w-2.5 h-2.5" />
                      <span>⚡ Strip ➔ 4 Problems</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawToolMode("strip_options")}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer flex items-center gap-1 ${
                        drawToolMode === "strip_options"
                          ? "bg-emerald-600 text-white shadow-2xs"
                          : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200"
                      }`}
                      title="Draw 1 rectangle over all option figures: automatically splits into 5 option figures (A-E) upon mouse release"
                    >
                      <Zap className="w-2.5 h-2.5" />
                      <span>⚡ Strip ➔ 5 Options</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleAddBox("problem")}
                    className="px-2.5 py-1.5 rounded-xl border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> + Problem
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBox("option")}
                    className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> + Option
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBox("target")}
                    className="px-2.5 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 text-xs font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> + Target (?)
                  </button>

                  <button
                    type="button"
                    onClick={handleClearAllBoxes}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-300 text-slate-500 hover:text-rose-700 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    title="Clear all boxes to draw freeform"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear All
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="ml-2 px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition cursor-pointer"
                  >
                    <span>Next: Review & Import</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* ROW GROUP ACTIONS BAR */}
              <div className="px-5 py-1.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
                {/* Left: Problems Row Group Controls */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black uppercase text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 flex items-center gap-1">
                    <span>Problems Row ({boxes.filter((b) => b.role === "problem").length})</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">Shift:</span>
                  <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => handleShiftGroup("problem", -5, 0)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="Shift All Problems Left 5px"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShiftGroup("problem", 0, -5)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="Shift All Problems Up 5px"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShiftGroup("problem", 0, 5)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="Shift All Problems Down 5px"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShiftGroup("problem", 5, 0)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="Shift All Problems Right 5px"
                    >
                      →
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold ml-1">Size:</span>
                  <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => handleResizeGroup("problem", -5, 0)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="W -5px for all Problems"
                    >
                      W -5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResizeGroup("problem", 5, 0)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="W +5px for all Problems"
                    >
                      W +5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResizeGroup("problem", 0, -5)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="H -5px for all Problems"
                    >
                      H -5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResizeGroup("problem", 0, 5)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="H +5px for all Problems"
                    >
                      H +5
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDistributeGroup("problem")}
                    className="px-2 py-1 rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 text-[10px] font-bold cursor-pointer"
                    title="Distribute all problem boxes evenly horizontally"
                  >
                    ↔ Distribute Evenly
                  </button>
                </div>

                {/* Right: Options Row Group Controls */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                    <span>Options Row ({boxes.filter((b) => b.role === "option").length})</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">Shift:</span>
                  <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => handleShiftGroup("option", -5, 0)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="Shift All Options Left 5px"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShiftGroup("option", 0, -5)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="Shift All Options Up 5px"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShiftGroup("option", 0, 5)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="Shift All Options Down 5px"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShiftGroup("option", 5, 0)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="Shift All Options Right 5px"
                    >
                      →
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold ml-1">Size:</span>
                  <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => handleResizeGroup("option", -5, 0)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="W -5px for all Options"
                    >
                      W -5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResizeGroup("option", 5, 0)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="W +5px for all Options"
                    >
                      W +5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResizeGroup("option", 0, -5)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="H -5px for all Options"
                    >
                      H -5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResizeGroup("option", 0, 5)}
                      className="px-1.5 py-0.5 rounded hover:bg-slate-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                      title="H +5px for all Options"
                    >
                      H +5
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDistributeGroup("option")}
                    className="px-2 py-1 rounded-lg border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-700 text-[10px] font-bold cursor-pointer"
                    title="Distribute all option boxes evenly horizontally"
                  >
                    ↔ Distribute Evenly
                  </button>
                </div>
              </div>

              {/* DEDICATED NUMERIC POSITION & DIMENSIONS INSPECTOR BAR */}
              {selectedBox ? (
                <div className="px-5 py-2 bg-gradient-to-r from-orange-50/90 via-amber-50/50 to-white border-b border-orange-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0 shadow-2xs">
                  {/* Left: Box Label & Role Switcher */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-slate-800 flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          selectedBox.role === "problem"
                            ? "bg-blue-600 ring-2 ring-blue-300"
                            : selectedBox.role === "target"
                            ? "bg-amber-500 ring-2 ring-amber-300"
                            : "bg-emerald-600 ring-2 ring-emerald-300"
                        }`}
                      />
                      <span>Selected: {selectedBox.label}</span>
                    </span>

                    <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => handleChangeRole("problem")}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                          selectedBox.role === "problem"
                            ? "bg-blue-600 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        Problem
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeRole("option")}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                          selectedBox.role === "option"
                            ? "bg-emerald-600 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        Option
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeRole("target")}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                          selectedBox.role === "target"
                            ? "bg-amber-600 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        Target (?)
                      </button>
                    </div>
                  </div>

                  {/* Center: Numeric Position (X, Y) & Dimensions (W, H) */}
                  <div className="flex items-center gap-3 flex-wrap">
                    {/* Position X & Y */}
                    <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Position:</span>
                      <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                        <span>X:</span>
                        <input
                          type="number"
                          min="0"
                          value={selectedBox.x}
                          onChange={(e) => handleUpdateSelectedBox({ x: Math.max(0, Number(e.target.value)) })}
                          className="w-14 px-1 py-0.5 rounded border border-slate-300 font-mono text-xs font-bold text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500"
                        />
                        <span className="text-[10px] text-slate-400">px</span>
                      </label>
                      <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                        <span>Y:</span>
                        <input
                          type="number"
                          min="0"
                          value={selectedBox.y}
                          onChange={(e) => handleUpdateSelectedBox({ y: Math.max(0, Number(e.target.value)) })}
                          className="w-14 px-1 py-0.5 rounded border border-slate-300 font-mono text-xs font-bold text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500"
                        />
                        <span className="text-[10px] text-slate-400">px</span>
                      </label>

                      {/* Directional Nudge Buttons */}
                      <div className="flex items-center gap-0.5 border-l border-slate-200 pl-1.5 ml-1">
                        <button
                          type="button"
                          onClick={() => handleNudgeSelectedBox(-2, 0)}
                          className="w-5 h-5 rounded hover:bg-slate-100 flex items-center justify-center text-slate-600 font-bold cursor-pointer"
                          title="Nudge Left 2px (or use Left Arrow)"
                        >
                          ←
                        </button>
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() => handleNudgeSelectedBox(0, -2)}
                            className="w-5 h-2.5 rounded hover:bg-slate-100 flex items-center justify-center text-[8px] text-slate-600 font-bold cursor-pointer"
                            title="Nudge Up 2px"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNudgeSelectedBox(0, 2)}
                            className="w-5 h-2.5 rounded hover:bg-slate-100 flex items-center justify-center text-[8px] text-slate-600 font-bold cursor-pointer"
                            title="Nudge Down 2px"
                          >
                            ▼
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleNudgeSelectedBox(2, 0)}
                          className="w-5 h-5 rounded hover:bg-slate-100 flex items-center justify-center text-slate-600 font-bold cursor-pointer"
                          title="Nudge Right 2px (or use Right Arrow)"
                        >
                          →
                        </button>
                      </div>
                    </div>

                    {/* Dimensions W & H */}
                    <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Dimensions:</span>
                      <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                        <span className="text-orange-600 font-bold">W:</span>
                        <input
                          type="number"
                          min="10"
                          value={selectedBox.w}
                          onChange={(e) => handleUpdateSelectedBox({ w: Math.max(10, Number(e.target.value)) })}
                          className="w-14 px-1 py-0.5 rounded border border-slate-300 font-mono text-xs font-bold text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500"
                        />
                        <span className="text-[10px] text-slate-400">px</span>
                      </label>

                      {/* W Quick Stepper */}
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleResizeSelectedBox(-5, 0)}
                          className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-600 cursor-pointer"
                          title="Decrease Width by 5px"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResizeSelectedBox(5, 0)}
                          className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-600 cursor-pointer"
                          title="Increase Width by 5px"
                        >
                          +5
                        </button>
                      </div>

                      <span className="text-slate-300 font-bold">×</span>

                      <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                        <span className="text-orange-600 font-bold">H:</span>
                        <input
                          type="number"
                          min="10"
                          value={selectedBox.h}
                          onChange={(e) => handleUpdateSelectedBox({ h: Math.max(10, Number(e.target.value)) })}
                          className="w-14 px-1 py-0.5 rounded border border-slate-300 font-mono text-xs font-bold text-slate-800 text-center focus:outline-none focus:ring-1 focus:ring-orange-500"
                        />
                        <span className="text-[10px] text-slate-400">px</span>
                      </label>

                      {/* H Quick Stepper */}
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleResizeSelectedBox(0, -5)}
                          className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-600 cursor-pointer"
                          title="Decrease Height by 5px"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResizeSelectedBox(0, 5)}
                          className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-600 cursor-pointer"
                          title="Increase Height by 5px"
                        >
                          +5
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleMakeSquare}
                        className="ml-1 px-2 py-0.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                        title="Force 1:1 Square"
                      >
                        <Crop className="w-3 h-3 text-orange-600" />
                        <span>1:1 Sq</span>
                      </button>
                    </div>
                  </div>

                  {/* Right: Bulk Size Propagator Buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {selectedBox.role === "problem" && (
                      <button
                        type="button"
                        onClick={() => handleApplySizeToRole("problem")}
                        className="px-2.5 py-1 rounded-xl border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-[11px] shadow-2xs transition cursor-pointer"
                        title={`Apply ${selectedBox.w}×${selectedBox.h}px to all Problem figures`}
                      >
                        Apply W×H to All Problems
                      </button>
                    )}

                    {selectedBox.role === "option" && (
                      <button
                        type="button"
                        onClick={() => handleApplySizeToRole("option")}
                        className="px-2.5 py-1 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px] shadow-2xs transition cursor-pointer"
                        title={`Apply ${selectedBox.w}×${selectedBox.h}px to all Option choices`}
                      >
                        Apply W×H to All Options
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleApplySizeToAll}
                      className="px-2.5 py-1 rounded-xl border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-800 font-bold text-[11px] shadow-2xs transition cursor-pointer"
                      title={`Apply ${selectedBox.w}×${selectedBox.h}px to ALL boxes on canvas`}
                    >
                      Apply W×H to All ({boxes.length})
                    </button>

                    <button
                      type="button"
                      onClick={handleDuplicateBox}
                      className="p-1 rounded-lg border border-slate-200 hover:bg-white text-slate-600 cursor-pointer"
                      title="Duplicate Box (Ctrl+D)"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleDeleteBox}
                      className="p-1 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                      title="Delete Box (Del)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="px-5 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-600">Tip:</span>
                    <span className="text-[11px]">
                      Click on any box or its label header to select it, drag to reposition, or enter numeric width/height.
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium">
                    Use Arrow keys to nudge (Shift+Arrow for 10px) • Click & drag on empty canvas to draw new box
                  </span>
                </div>
              )}

              {/* Main Interactive Canvas & Sliced Thumbnails Strip */}
              <div className="flex-1 flex flex-col overflow-hidden bg-slate-900/10">
                
                {/* Canvas View & Zoom Controls */}
                <div className="px-5 py-1.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Canvas View:</span>
                    <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => { setCanvasViewMode("fit"); setZoomLevel(1); }}
                        className={`px-2.5 py-0.5 rounded text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                          canvasViewMode === "fit"
                            ? "bg-orange-600 text-white shadow-xs"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                        title="Fit entire scan width to window (shows all 4 problems and all 5 options without scrolling)"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>Fit Entire Scan (100% Visible)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setCanvasViewMode("actual"); setZoomLevel(1); }}
                        className={`px-2.5 py-0.5 rounded text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                          canvasViewMode === "actual"
                            ? "bg-orange-600 text-white shadow-xs"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                        title="View at 1:1 original pixel resolution with horizontal scrolling"
                      >
                        <span>1:1 Actual Size (Scroll)</span>
                      </button>
                    </div>

                    {canvasViewMode === "actual" && (
                      <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs ml-1">
                        <button
                          type="button"
                          onClick={() => setZoomLevel((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
                          className="w-5 h-5 rounded hover:bg-slate-100 flex items-center justify-center font-bold text-slate-600 cursor-pointer"
                          title="Zoom Out"
                        >
                          -
                        </button>
                        <span className="font-mono text-[10px] font-bold text-slate-700 px-1">
                          {Math.round(zoomLevel * 100)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => setZoomLevel((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))}
                          className="w-5 h-5 rounded hover:bg-slate-100 flex items-center justify-center font-bold text-slate-600 cursor-pointer"
                          title="Zoom In"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>

                  {enhancedCanvasRef.current && (
                    <span className="text-[10px] font-mono text-slate-400">
                      Scan: {enhancedCanvasRef.current.width} × {enhancedCanvasRef.current.height} px
                    </span>
                  )}
                </div>

                {/* Canvas Viewport */}
                <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
                  <div
                    className={`relative border-2 border-slate-300 rounded-2xl shadow-xl bg-white select-none transition-all ${
                      canvasViewMode === "fit" ? "w-full max-w-full" : "w-auto max-w-none"
                    }`}
                  >
                    <canvas
                      ref={editorCanvasRef}
                      onMouseDown={handleCanvasMouseDown}
                      onMouseMove={handleCanvasHoverMove}
                      className="block transition-all"
                      style={{
                        width:
                          canvasViewMode === "fit"
                            ? "100%"
                            : `${Math.round((enhancedCanvasRef.current?.width || 1000) * zoomLevel)}px`,
                        maxWidth: canvasViewMode === "fit" ? "100%" : "none",
                        height: "auto",
                        maxHeight: canvasViewMode === "fit" ? "54vh" : "none",
                        cursor:
                          dragState.type === "move"
                            ? "grabbing"
                            : dragState.type === "resize"
                            ? "crosshair"
                            : hoverCursor
                      }}
                    />
                  </div>
                </div>

                {/* Bottom Sliced Figures Real-Time Strip */}
                <div className="h-36 bg-white border-t border-slate-200 px-5 py-2 flex flex-col justify-between shrink-0 shadow-lg">
                  <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-100">
                    <span className="font-bold text-slate-700 flex items-center gap-1.5">
                      <Scissors className="w-3.5 h-3.5 text-orange-600" />
                      <span>Live Normalized Figures Strip ({slicedThumbnails.length} extracted):</span>
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Auto-trimmed to pure white 1:1 square framing with {enhConfig.paddingPercent}% margin padding
                    </span>
                  </div>

                  <div className="flex items-center gap-3 overflow-x-auto py-1">
                    {slicedThumbnails.map((th) => (
                      <div
                        key={th.id}
                        onClick={() => setSelectedBoxId(th.id)}
                        className={`group relative flex flex-col items-center p-1.5 rounded-xl border transition shrink-0 cursor-pointer ${
                          selectedBoxId === th.id
                            ? "border-orange-500 bg-orange-50/50 shadow-sm ring-2 ring-orange-400/30"
                            : "border-slate-200 bg-slate-50 hover:bg-white"
                        }`}
                      >
                        {/* Instant delete ✕ button on hover */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBoxes((prev) => reindexBoxes(prev.filter((b) => b.id !== th.id)));
                            if (selectedBoxId === th.id) setSelectedBoxId(null);
                          }}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity shadow-xs hover:bg-rose-600 cursor-pointer z-10"
                          title="Delete this sliced box"
                        >
                          ✕
                        </button>

                        <div className="flex items-center gap-1 mb-1">
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              th.role === "problem"
                                ? "bg-blue-100 text-blue-800"
                                : th.role === "target"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {th.label}
                          </span>
                        </div>
                        <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 p-0.5 flex items-center justify-center shadow-2xs">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={th.dataUrl}
                            alt={th.label}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* ====================================================== */}
          {/* STEP 3: QUESTION REVIEW, BILINGUAL METADATA & IMPORT    */}
          {/* ====================================================== */}
          {currentStep === 3 && (
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden bg-slate-50/50">
              
              {/* Left Column: Visual Question Preview */}
              <div className="flex-1 p-6 overflow-y-auto space-y-6">
                
                {/* Visual Preview Card */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 text-xs font-bold uppercase tracking-wider">
                        Non-Verbal: {activePreset.name}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        Marks: {marks}
                      </span>
                    </div>

                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                      Correct Answer: Option {correctOptionLabel}
                    </span>
                  </div>

                  {/* Question Statement Display */}
                  <div className="text-sm font-semibold text-slate-800 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    {questionStatement}
                  </div>

                  {/* Dynamic Problem Sequence Figures Row with Interactive Target (?) Slot */}
                  {problemBoxesList.length > 0 && (
                    <div className="space-y-3 p-4 rounded-2xl bg-amber-50/40 border border-amber-200">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                          <Scissors className="w-3.5 h-3.5 text-amber-700" />
                          <span>Problem Sequence Figures (Position Target & Reorder):</span>
                        </span>

                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-slate-500 font-bold text-[11px]">Target Position:</span>
                          <select
                            value={effectiveTargetSlot}
                            onChange={(e) => setTargetSlotIndex(Number(e.target.value))}
                            className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs font-bold text-amber-900 shadow-2xs focus:ring-1 focus:ring-orange-500 cursor-pointer"
                          >
                            <option value={problemBoxesList.length}>At End (Slot {problemBoxesList.length + 1})</option>
                            {problemBoxesList.map((_, pIdx) => (
                              <option key={pIdx} value={pIdx}>
                                Slot {pIdx + 1} {pIdx === 0 ? "(At Start)" : `(After Fig ${pIdx})`}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1">
                        {Array.from({ length: problemBoxesList.length + 1 }).map((_, slotIdx) => {
                          const isTargetHere = slotIdx === effectiveTargetSlot;
                          const probBox = slotIdx < problemBoxesList.length ? problemBoxesList[slotIdx] : null;
                          const probTh = probBox ? slicedThumbnails.find((t) => t.id === probBox.id) : null;
                          const targetTh = targetBoxItem ? slicedThumbnails.find((t) => t.id === targetBoxItem.id) : null;

                          return (
                            <React.Fragment key={`slot-render-${slotIdx}`}>
                              {/* If Target (?) belongs at this slot */}
                              {isTargetHere && (
                                <div className="flex items-center gap-2 shrink-0">
                                  <div className="flex flex-col items-center p-2 rounded-2xl bg-amber-100/70 border-2 border-dashed border-amber-500 shadow-sm relative">
                                    <div className="flex items-center justify-between w-full mb-1 gap-1">
                                      <span className="text-[10px] font-black text-amber-900 uppercase">Target (?)</span>
                                      <div className="flex items-center gap-0.5">
                                        <button
                                          type="button"
                                          disabled={effectiveTargetSlot <= 0}
                                          onClick={() => setTargetSlotIndex(Math.max(0, effectiveTargetSlot - 1))}
                                          className="p-0.5 rounded hover:bg-amber-200 disabled:opacity-25 text-amber-900 font-bold cursor-pointer"
                                          title="Move Target earlier"
                                        >
                                          <ChevronLeft className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={effectiveTargetSlot >= problemBoxesList.length}
                                          onClick={() => setTargetSlotIndex(Math.min(problemBoxesList.length, effectiveTargetSlot + 1))}
                                          className="p-0.5 rounded hover:bg-amber-200 disabled:opacity-25 text-amber-900 font-bold cursor-pointer"
                                          title="Move Target later"
                                        >
                                          <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    <div className="w-20 h-20 rounded-xl bg-white border border-amber-300 p-1 flex items-center justify-center shadow-2xs">
                                      {useSlicedTargetImage && targetTh ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={targetTh.dataUrl} alt="Target Slice" className="max-h-full max-w-full object-contain" />
                                      ) : (
                                        <div className="text-center">
                                          <span className="text-3xl font-black text-amber-600 block leading-none">?</span>
                                          <span className="text-[8px] font-black uppercase text-amber-700 tracking-wider">Missing</span>
                                        </div>
                                      )}
                                    </div>
                                    <span className="text-[9px] font-bold text-amber-800 mt-1">
                                      Slot {effectiveTargetSlot + 1}
                                    </span>
                                  </div>

                                  {slotIdx < problemBoxesList.length && (
                                    <span className="text-amber-500 font-bold text-sm select-none">→</span>
                                  )}
                                </div>
                              )}

                              {/* Problem Figure (if not past list) */}
                              {probBox && (
                                <div className="flex items-center gap-2 shrink-0">
                                  <div className="flex flex-col items-center p-2 rounded-2xl bg-white border border-slate-200 shadow-2xs hover:shadow-xs transition">
                                    <div className="flex items-center justify-between w-full mb-1 gap-1">
                                      <span className="text-[10px] font-bold text-slate-600">Fig {slotIdx + 1}</span>
                                      <div className="flex items-center gap-0.5">
                                        <button
                                          type="button"
                                          disabled={slotIdx <= 0}
                                          onClick={() => handleSwapProblemBoxes(slotIdx, slotIdx - 1)}
                                          className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-20 text-slate-500 cursor-pointer"
                                          title="Swap with previous figure"
                                        >
                                          <ChevronLeft className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={slotIdx >= problemBoxesList.length - 1}
                                          onClick={() => handleSwapProblemBoxes(slotIdx, slotIdx + 1)}
                                          className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-20 text-slate-500 cursor-pointer"
                                          title="Swap with next figure"
                                        >
                                          <ChevronRight className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>

                                    <div className="w-20 h-20 rounded-xl bg-slate-50 border border-slate-200 p-1 flex items-center justify-center">
                                      {probTh ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={probTh.dataUrl} alt={probBox.label} className="max-h-full max-w-full object-contain" />
                                      ) : (
                                        <span className="text-[10px] text-slate-400">Empty</span>
                                      )}
                                    </div>
                                    <span className="text-[9px] font-bold text-slate-400 mt-1">
                                      {probBox.label}
                                    </span>
                                  </div>

                                  {(slotIdx < problemBoxesList.length - 1 || effectiveTargetSlot > slotIdx) && (
                                    <span className="text-slate-300 font-bold text-sm select-none">→</span>
                                  )}
                                </div>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Options Choice Grid with Radio Selection for Correct Answer */}
                  <div className="space-y-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                      Candidate Options (Click one to set as Correct Answer):
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                      {optionBoxesList.map((b, idx) => {
                        const th = slicedThumbnails.find((t) => t.id === b.id);
                        const optChar = OPTION_LABELS_ALPHA[idx] || String(idx + 1);
                        const isCorrect = correctOptionLabel.toUpperCase() === optChar;

                        return (
                          <div
                            key={b.id}
                            onClick={() => setCorrectOptionLabel(optChar)}
                            className={`p-3 rounded-2xl border-2 transition flex flex-col items-center gap-2 cursor-pointer ${
                              isCorrect
                                ? "border-emerald-500 bg-emerald-50/50 shadow-md ring-2 ring-emerald-500/30"
                                : "border-slate-200 bg-white hover:border-slate-300 shadow-2xs"
                            }`}
                          >
                            <div className="flex items-center justify-between w-full">
                              <span
                                className={`w-6 h-6 rounded-lg font-black text-xs flex items-center justify-center ${
                                  isCorrect
                                    ? "bg-emerald-600 text-white"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {optChar}
                              </span>

                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  disabled={idx <= 0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSwapOptionBoxes(idx, idx - 1);
                                  }}
                                  className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-20 text-slate-400 hover:text-slate-700 cursor-pointer"
                                  title="Swap with previous option"
                                >
                                  <ChevronLeft className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx >= optionBoxesList.length - 1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSwapOptionBoxes(idx, idx + 1);
                                  }}
                                  className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-20 text-slate-400 hover:text-slate-700 cursor-pointer"
                                  title="Swap with next option"
                                >
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            <div className="w-20 h-20 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center">
                              {th && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={th.dataUrl} alt={b.label} className="max-h-full max-w-full object-contain" />
                              )}
                            </div>

                            <div className="flex items-center justify-center w-full">
                              {isCorrect ? (
                                <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-0.5">
                                  <Check className="w-3.5 h-3.5" /> Correct
                                </span>
                              ) : (
                                <span className="text-[10px] font-medium text-slate-400">
                                  Option {optChar}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Explanation Preview */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                    <span className="font-bold text-slate-900 block">Explanation & Logic:</span>
                    <p className="leading-relaxed">{explanation}</p>
                  </div>
                </div>

              </div>

              {/* Right Column: Metadata & Destination Importer Actions */}
              <aside className="w-full lg:w-96 p-6 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white overflow-y-auto space-y-5 shrink-0 shadow-lg">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">
                  Question Details & Target LMS
                </h3>

                {/* Course Selection */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Course</label>
                  <select
                    value={courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-orange-500"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.code} - {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Subtype Selection */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Non-Verbal Sub-Type Category</label>
                  <select
                    value={selectedPresetId}
                    onChange={(e) => handleSelectPreset(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-orange-500"
                  >
                    {LAYOUT_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Target (?) Slot Positioning Control */}
                <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-amber-900">
                      Target (?) Sequence Placement
                    </label>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-900">
                      Slot {effectiveTargetSlot + 1}
                    </span>
                  </div>

                  <select
                    value={effectiveTargetSlot}
                    onChange={(e) => setTargetSlotIndex(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-xs font-bold text-amber-900 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value={problemBoxesList.length}>At End (Slot {problemBoxesList.length + 1})</option>
                    {problemBoxesList.map((_, pIdx) => (
                      <option key={pIdx} value={pIdx}>
                        Slot {pIdx + 1} {pIdx === 0 ? "(At Start)" : `(After Fig ${pIdx})`}
                      </option>
                    ))}
                  </select>

                  {targetBoxItem && (
                    <label className="flex items-center gap-2 pt-1 text-xs text-amber-900 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useSlicedTargetImage}
                        onChange={(e) => setUseSlicedTargetImage(e.target.checked)}
                        className="rounded border-amber-300 text-orange-600 focus:ring-orange-500"
                      />
                      <span>Use Sliced '?' Image (from Canvas)</span>
                    </label>
                  )}
                </div>

                {/* Topic & Difficulty */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Topic</label>
                    <input
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-orange-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Difficulty</label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-orange-500"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                </div>

                {/* Question Statement Input */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">
                    Question Statement (Urdu & English)
                  </label>
                  <textarea
                    rows={3}
                    value={questionStatement}
                    onChange={(e) => setQuestionStatement(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                {/* Explanation Input */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">
                    Step-by-Step Explanation
                  </label>
                  <textarea
                    rows={3}
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                {/* Feedback Banners */}
                {submitSuccessMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{submitSuccessMsg}</span>
                  </div>
                )}
                {submitErrorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{submitErrorMsg}</span>
                  </div>
                )}

                {/* Action Buttons: 3 Integration Routes */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  
                  {/* Action 1: Save Directly to Question Bank */}
                  <button
                    type="button"
                    onClick={handleSaveToQuestionBank}
                    disabled={isSubmitting}
                    className="w-full py-3 rounded-2xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md active:scale-95 transition cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSubmitting ? "Uploading Assets & Saving..." : "Save Directly to Question Bank"}</span>
                  </button>

                  {/* Action 2: Attach to Open Manual Editor */}
                  {onApplyToManualEditor && (
                    <button
                      type="button"
                      onClick={handleApplyToManualEditor}
                      className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <Layers className="w-4 h-4 text-slate-600" />
                      <span>Attach to Active Question Editor</span>
                    </button>
                  )}

                  {/* Action 3: Export to Standard Excel (.xlsx) */}
                  <button
                    type="button"
                    onClick={handleExportToExcel}
                    className="w-full py-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    <span>Export as Excel Spreadsheet (.xlsx)</span>
                  </button>

                </div>
              </aside>

            </div>
          )}

        </main>

        {/* ======================================================== */}
        {/* FOOTER NAVIGATION                                        */}
        {/* ======================================================== */}
        <footer className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div>
            {currentStep > 1 && (
              <button
                type="button"
                onClick={() => setCurrentStep((prev) => (prev - 1) as WizardStep)}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-white text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-white text-slate-600 text-xs font-bold transition"
            >
              Close
            </button>
          </div>
        </footer>

      </div>
    </div>
  );
}
