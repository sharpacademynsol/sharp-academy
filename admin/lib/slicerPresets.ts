/**
 * Layout Presets & Segmentation Logic for Non-Verbal Question Slicing
 * 
 * Supports all 8 standard Non-Verbal reasoning categories + matrix and custom layouts:
 * 1. Completion of Series
 * 2. Analogy
 * 3. Classification (Odd One Out)
 * 4. Lateral Inversion (Mirror & Water Images)
 * 5. Discerning the Similar Pattern
 * 6. Problem based on Paper Folding
 * 7. Spotting out the Embedded Figure
 * 8. Matching the Figure
 * Plus 2x2 Matrix, 3x3 Matrix, and Two-Column
 */

export type BoxRole = "problem" | "option" | "target" | "ignored";

export interface SlicerBox {
  id: string;
  role: BoxRole;
  index: number;
  label: string;
  x: number; // In canvas pixel coordinates
  y: number;
  w: number;
  h: number;
}

export interface LayoutPreset {
  id: string;
  name: string;
  subType: string;
  description: string;
  category: "sequence" | "analogy" | "matrix" | "classification" | "reflection" | "pattern" | "folding" | "embedded" | "custom";
  problemCount: number;
  optionCount: number;
  matrixGrid?: "2x2" | "3x3";
  optionLabels: string[];
  defaultStatementEn: string;
  defaultStatementUr: string;
  generateBoxes: (width: number, height: number) => SlicerBox[];
}

export const OPTION_LABELS_ALPHA = ["A", "B", "C", "D", "E", "F", "G", "H"];
export const OPTION_LABELS_NUMERIC = ["1", "2", "3", "4", "5", "6", "7", "8"];

export const LAYOUT_PRESETS: LayoutPreset[] = [
  // 1. Completion of Series (4 + 5)
  {
    id: "series_4_5",
    name: "Completion of Series (4 Figures + 5 Options A-E)",
    subType: "completion_of_series",
    description: "Standard progression: 4 sequence figures + target slot (?), with 5 candidate options A-E.",
    category: "sequence",
    problemCount: 4,
    optionCount: 5,
    optionLabels: ["A", "B", "C", "D", "E"],
    defaultStatementEn: "Examine the sequence below from left to right. Which figure should logically replace the question mark (?)?",
    defaultStatementUr: "نیچے دی گئی شکلوں کے تسلسل پر غور کریں۔ سوالیہ نشان (؟) کی جگہ کون سی شکل آئے گی؟",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const isWide = w / h >= 2.0;

      if (isWide) {
        // Horizontal Strip Scan: Left side = 4 Problem sequence figures; Right side = 5 Options A-E
        const leftMargin = Math.round(w * 0.02);
        const leftWidth = Math.round(w * 0.46);
        const rightStart = Math.round(w * 0.52);
        const rightWidth = Math.round(w * 0.46);

        const boxH = Math.round(h * 0.82);
        const boxY = Math.round(h * 0.09);

        // 4 Problem figures in left block
        const pSlotW = Math.round(leftWidth / 4);
        const pBoxW = Math.round(pSlotW * 0.92);
        const pPadX = Math.round((pSlotW - pBoxW) / 2);

        for (let i = 0; i < 4; i++) {
          boxes.push({
            id: `p-${i + 1}`,
            role: "problem",
            index: i,
            label: `Problem ${i + 1}`,
            x: leftMargin + i * pSlotW + pPadX,
            y: boxY,
            w: pBoxW,
            h: boxH
          });
        }

        // 5 Option figures in right block (A-E)
        const oSlotW = Math.round(rightWidth / 5);
        const oBoxW = Math.round(oSlotW * 0.90);
        const oPadX = Math.round((oSlotW - oBoxW) / 2);
        const labels = ["A", "B", "C", "D", "E"];

        for (let i = 0; i < 5; i++) {
          boxes.push({
            id: `opt-${labels[i]}`,
            role: "option",
            index: i,
            label: `Option ${labels[i]}`,
            x: rightStart + i * oSlotW + oPadX,
            y: boxY,
            w: oBoxW,
            h: boxH
          });
        }
      } else {
        // Two-row stacked layout (Top row = Problems, Bottom row = Options)
        const row1H = Math.round(h * 0.40);
        const row1Y = Math.round(h * 0.08);

        const totalColP = 4;
        const marginX = Math.round(w * 0.04);
        const availableWP = w - marginX * 2;
        const slotWP = Math.round(availableWP / totalColP);
        const boxWP = Math.round(slotWP * 0.88);
        const padXP = Math.round((slotWP - boxWP) / 2);

        for (let i = 0; i < 4; i++) {
          boxes.push({
            id: `p-${i + 1}`,
            role: "problem",
            index: i,
            label: `Problem ${i + 1}`,
            x: marginX + i * slotWP + padXP,
            y: row1Y,
            w: boxWP,
            h: row1H
          });
        }

        const row2H = Math.round(h * 0.38);
        const row2Y = Math.round(h * 0.54);
        const slotWO = Math.round(availableWP / 5);
        const boxWO = Math.round(slotWO * 0.88);
        const padxO = Math.round((slotWO - boxWO) / 2);

        const labels = ["A", "B", "C", "D", "E"];
        for (let i = 0; i < 5; i++) {
          boxes.push({
            id: `opt-${labels[i]}`,
            role: "option",
            index: i,
            label: `Option ${labels[i]}`,
            x: marginX + i * slotWO + padxO,
            y: row2Y,
            w: boxWO,
            h: row2H
          });
        }
      }

      return boxes;
    }
  },

  // 2. Analogy
  {
    id: "analogy_pairs",
    name: "Analogy: Fig 1 : Fig 2 :: Fig 3 : [?] + Options A-E",
    subType: "analogy",
    description: "Geometrical analogy pairs: Figure 1 is to Figure 2 as Figure 3 is to [?], with 5 options.",
    category: "analogy",
    problemCount: 3,
    optionCount: 5,
    optionLabels: ["A", "B", "C", "D", "E"],
    defaultStatementEn: "Figure 1 is to Figure 2 as Figure 3 is to [?]. Select the figure that completes the analogy:",
    defaultStatementUr: "پہلی شکل کا تعلق دوسری سے ہے، وہی تعلق تیسری کا کس شکل سے ہوگا؟ درست متبادل چنیں:",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const isWide = w / h >= 2.0;

      if (isWide) {
        // Strip layout: 3 Problem figures on Left, 5 Options on Right
        const leftMargin = Math.round(w * 0.02);
        const leftWidth = Math.round(w * 0.46);
        const rightStart = Math.round(w * 0.52);
        const rightWidth = Math.round(w * 0.46);
        const boxH = Math.round(h * 0.82);
        const boxY = Math.round(h * 0.09);

        const pSlotW = Math.round(leftWidth / 3);
        const pBoxW = Math.round(pSlotW * 0.90);
        const pPadX = Math.round((pSlotW - pBoxW) / 2);

        boxes.push({
          id: `p-1`,
          role: "problem",
          index: 0,
          label: "Fig 1 (Pair 1: A)",
          x: leftMargin + 0 * pSlotW + pPadX,
          y: boxY,
          w: pBoxW,
          h: boxH
        });
        boxes.push({
          id: `p-2`,
          role: "problem",
          index: 1,
          label: "Fig 2 (Pair 1: B)",
          x: leftMargin + 1 * pSlotW + pPadX,
          y: boxY,
          w: pBoxW,
          h: boxH
        });
        boxes.push({
          id: `p-3`,
          role: "problem",
          index: 2,
          label: "Fig 3 (Pair 2: C)",
          x: leftMargin + 2 * pSlotW + pPadX,
          y: boxY,
          w: pBoxW,
          h: boxH
        });

        const oSlotW = Math.round(rightWidth / 5);
        const oBoxW = Math.round(oSlotW * 0.90);
        const oPadX = Math.round((oSlotW - oBoxW) / 2);
        const labels = ["A", "B", "C", "D", "E"];
        for (let i = 0; i < 5; i++) {
          boxes.push({
            id: `opt-${labels[i]}`,
            role: "option",
            index: i,
            label: `Option ${labels[i]}`,
            x: rightStart + i * oSlotW + oPadX,
            y: boxY,
            w: oBoxW,
            h: boxH
          });
        }
      } else {
        const row1H = Math.round(h * 0.40);
        const row1Y = Math.round(h * 0.08);

        const marginX = Math.round(w * 0.04);
        const availableW = w - marginX * 2;
        const slotWP = Math.round(availableW / 3);
        const boxWP = Math.round(slotWP * 0.88);
        const padXP = Math.round((slotWP - boxWP) / 2);

        boxes.push({
          id: `p-1`,
          role: "problem",
          index: 0,
          label: "Fig 1 (Pair 1: A)",
          x: marginX + 0 * slotWP + padXP,
          y: row1Y,
          w: boxWP,
          h: row1H
        });
        boxes.push({
          id: `p-2`,
          role: "problem",
          index: 1,
          label: "Fig 2 (Pair 1: B)",
          x: marginX + 1 * slotWP + padXP,
          y: row1Y,
          w: boxWP,
          h: row1H
        });
        boxes.push({
          id: `p-3`,
          role: "problem",
          index: 2,
          label: "Fig 3 (Pair 2: C)",
          x: marginX + 2 * slotWP + padXP,
          y: row1Y,
          w: boxWP,
          h: row1H
        });

        const row2H = Math.round(h * 0.38);
        const row2Y = Math.round(h * 0.54);
        const slotWO = Math.round(availableW / 5);
        const boxWO = Math.round(slotWO * 0.88);
        const padxO = Math.round((slotWO - boxWO) / 2);

        const labels = ["A", "B", "C", "D", "E"];
        for (let i = 0; i < 5; i++) {
          boxes.push({
            id: `opt-${labels[i]}`,
            role: "option",
            index: i,
            label: `Option ${labels[i]}`,
            x: marginX + i * slotWO + padxO,
            y: row2Y,
            w: boxWO,
            h: row2H
          });
        }
      }

      return boxes;
    }
  },

  // 3. Classification (Odd One Out)
  {
    id: "classification_5",
    name: "Classification: 5 Options (Odd One Out)",
    subType: "classification",
    description: "Five figures in a single row/grid. Identify the one non-conforming figure.",
    category: "classification",
    problemCount: 0,
    optionCount: 5,
    optionLabels: ["A", "B", "C", "D", "E"],
    defaultStatementEn: "Four of the following five figures are alike in a certain way. Select the figure that is DIFFERENT (Odd One Out):",
    defaultStatementUr: "مندرجہ ذیل پانچ شکلوں میں سے چار کسی نہ کسی طرح ایک جیسی ہیں، مختلف شکل کا انتخاب کریں:",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const marginX = Math.round(w * 0.05);
      const availableW = w - marginX * 2;
      const slotW = Math.round(availableW / 5);
      const boxW = Math.round(slotW * 0.88);
      const padX = Math.round((slotW - boxW) / 2);
      const boxH = Math.round(h * 0.60);
      const boxY = Math.round(h * 0.20);

      const labels = ["A", "B", "C", "D", "E"];
      for (let i = 0; i < 5; i++) {
        boxes.push({
          id: `opt-${labels[i]}`,
          role: "option",
          index: i,
          label: `Option ${labels[i]}`,
          x: marginX + i * slotW + padX,
          y: boxY,
          w: boxW,
          h: boxH
        });
      }

      return boxes;
    }
  },

  // 4. Lateral Inversion (Mirror & Water Reflection)
  {
    id: "lateral_inversion_1_4",
    name: "Lateral Inversion: 1 Stimulus + 4 Mirror Options",
    subType: "lateral_inversion",
    description: "Mirror & reflection assessment: Main stimulus on top, 4 reflection choices below.",
    category: "reflection",
    problemCount: 1,
    optionCount: 4,
    optionLabels: ["A", "B", "C", "D"],
    defaultStatementEn: "Which option represents the correct lateral inversion (mirror image) of the stimulus figure?",
    defaultStatementUr: "محرک شکل کا درست آئینہ دار عکس (لیٹرل انورژن) منتخب کریں:",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const row1H = Math.round(h * 0.40);
      const row1Y = Math.round(h * 0.08);
      const boxSize = Math.round(Math.min(w * 0.35, row1H));

      boxes.push({
        id: "p-1",
        role: "problem",
        index: 0,
        label: "Question Figure",
        x: Math.round(w / 2 - boxSize / 2),
        y: row1Y,
        w: boxSize,
        h: boxSize
      });

      const row2H = Math.round(h * 0.38);
      const row2Y = Math.round(h * 0.54);
      const marginX = Math.round(w * 0.06);
      const availableW = w - marginX * 2;
      const slotW = Math.round(availableW / 4);
      const optW = Math.round(slotW * 0.88);
      const padX = Math.round((slotW - optW) / 2);

      const labels = ["A", "B", "C", "D"];
      for (let i = 0; i < 4; i++) {
        boxes.push({
          id: `opt-${labels[i]}`,
          role: "option",
          index: i,
          label: `Option ${labels[i]}`,
          x: marginX + i * slotW + padX,
          y: row2Y,
          w: optW,
          h: row2H
        });
      }

      return boxes;
    }
  },

  // 5. Discerning the Similar Pattern
  {
    id: "similar_pattern_1_5",
    name: "Similar Pattern: 1 Reference Pattern + 5 Candidate Matches",
    subType: "similar_pattern",
    description: "Pattern matching: Top reference pattern with 5 candidate pattern choices below.",
    category: "pattern",
    problemCount: 1,
    optionCount: 5,
    optionLabels: ["A", "B", "C", "D", "E"],
    defaultStatementEn: "Select the option figure that carries the exact similar pattern and structural composition as the question figure:",
    defaultStatementUr: "سوالیہ شکل سے ہو بہو مشابہ اور یکساں ساخت کا حامل پیٹرن منتخب کریں:",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const row1H = Math.round(h * 0.40);
      const row1Y = Math.round(h * 0.08);
      const boxSize = Math.round(Math.min(w * 0.32, row1H));

      boxes.push({
        id: "p-1",
        role: "problem",
        index: 0,
        label: "Question Pattern",
        x: Math.round(w / 2 - boxSize / 2),
        y: row1Y,
        w: boxSize,
        h: boxSize
      });

      const row2H = Math.round(h * 0.38);
      const row2Y = Math.round(h * 0.54);
      const marginX = Math.round(w * 0.04);
      const availableW = w - marginX * 2;
      const slotW = Math.round(availableW / 5);
      const optW = Math.round(slotW * 0.88);
      const padX = Math.round((slotW - optW) / 2);

      const labels = ["A", "B", "C", "D", "E"];
      for (let i = 0; i < 5; i++) {
        boxes.push({
          id: `opt-${labels[i]}`,
          role: "option",
          index: i,
          label: `Option ${labels[i]}`,
          x: marginX + i * slotW + padX,
          y: row2Y,
          w: optW,
          h: row2H
        });
      }

      return boxes;
    }
  },

  // 6. Problem based on Paper Folding
  {
    id: "paper_folding_3_4",
    name: "Paper Folding: 3 Folding Steps + 4 Unfolded Choices",
    subType: "paper_folding",
    description: "Step 1 (Fold) ➔ Step 2 (Fold) ➔ Step 3 (Punch) in top row, with 4 unfolded pattern options below.",
    category: "folding",
    problemCount: 3,
    optionCount: 4,
    optionLabels: ["A", "B", "C", "D"],
    defaultStatementEn: "A sheet of paper is folded and punched as shown. Which option shows how it will appear when unfolded?",
    defaultStatementUr: "کاغذ کے ٹکڑے کو مراحل کے مطابق موڑ کر سوراخ کیا گیا ہے۔ مکمل کھولنے پر کون سی شکل بنے گی؟",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const row1H = Math.round(h * 0.40);
      const row1Y = Math.round(h * 0.08);

      const marginX = Math.round(w * 0.06);
      const availableW = w - marginX * 2;
      const slotWP = Math.round(availableW / 3);
      const boxWP = Math.round(slotWP * 0.86);
      const padXP = Math.round((slotWP - boxWP) / 2);

      const stepLabels = ["Step 1 (Fold)", "Step 2 (Fold)", "Step 3 (Punch)"];
      for (let i = 0; i < 3; i++) {
        boxes.push({
          id: `p-${i + 1}`,
          role: "problem",
          index: i,
          label: stepLabels[i],
          x: marginX + i * slotWP + padXP,
          y: row1Y,
          w: boxWP,
          h: row1H
        });
      }

      const row2H = Math.round(h * 0.38);
      const row2Y = Math.round(h * 0.54);
      const slotWO = Math.round(availableW / 4);
      const boxWO = Math.round(slotWO * 0.88);
      const padXO = Math.round((slotWO - boxWO) / 2);

      const labels = ["A", "B", "C", "D"];
      for (let i = 0; i < 4; i++) {
        boxes.push({
          id: `opt-${labels[i]}`,
          role: "option",
          index: i,
          label: `Option ${labels[i]}`,
          x: marginX + i * slotWO + padXO,
          y: row2Y,
          w: boxWO,
          h: row2H
        });
      }

      return boxes;
    }
  },

  // 7. Spotting out the Embedded Figure
  {
    id: "embedded_figure_1_4",
    name: "Embedded Figure: 1 Hidden Shape (X) + 4 Complex Figures",
    subType: "embedded_figure",
    description: "Spotting hidden shape: Target shape X on the left, 4 composite option figures on the right.",
    category: "embedded",
    problemCount: 1,
    optionCount: 4,
    optionLabels: ["A", "B", "C", "D"],
    defaultStatementEn: "In which of the following option figures is the stimulus shape (X) completely embedded / hidden?",
    defaultStatementUr: "مندرجہ ذیل اختیارات میں سے کس شکل میں سوالیہ نشان (X) کی ساخت پوشیدہ / چھپی ہوئی ہے؟",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const leftW = Math.round(w * 0.28);
      const rightW = Math.round(w * 0.64);
      const startY = Math.round(h * 0.12);
      const boxH = Math.round(h * 0.36);

      boxes.push({
        id: "p-1",
        role: "problem",
        index: 0,
        label: "Shape (X)",
        x: Math.round(w * 0.04),
        y: startY,
        w: leftW,
        h: boxH
      });

      const optCellW = Math.round((rightW - 30) / 2);
      const optCellH = Math.round((h * 0.78 - 30) / 2);
      const optStartX = Math.round(w * 0.34);
      const labels = ["A", "B", "C", "D"];

      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          const idx = r * 2 + c;
          boxes.push({
            id: `opt-${labels[idx]}`,
            role: "option",
            index: idx,
            label: `Option ${labels[idx]}`,
            x: optStartX + c * (optCellW + 20),
            y: Math.round(h * 0.08) + r * (optCellH + 20),
            w: optCellW,
            h: optCellH
          });
        }
      }

      return boxes;
    }
  },

  // 8. Matching the Figure
  {
    id: "matching_figure_1_5",
    name: "Matching Figure: 1 Target Figure + 5 Close Options (A-E)",
    subType: "matching_figure",
    description: "Direct identical shape match among 5 options with subtle geometric variations.",
    category: "pattern",
    problemCount: 1,
    optionCount: 5,
    optionLabels: ["A", "B", "C", "D", "E"],
    defaultStatementEn: "Find the figure from the options that exactly matches the question figure in all details:",
    defaultStatementUr: "دی گئی شکل سے تمام پہلوؤں میں مکمل مطابقت رکھنے والی ہو بہو شکل تلاش کریں:",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const row1H = Math.round(h * 0.40);
      const row1Y = Math.round(h * 0.08);
      const boxSize = Math.round(Math.min(w * 0.30, row1H));

      boxes.push({
        id: "p-1",
        role: "problem",
        index: 0,
        label: "Target Figure",
        x: Math.round(w / 2 - boxSize / 2),
        y: row1Y,
        w: boxSize,
        h: boxSize
      });

      const row2H = Math.round(h * 0.38);
      const row2Y = Math.round(h * 0.54);
      const marginX = Math.round(w * 0.04);
      const availableW = w - marginX * 2;
      const slotW = Math.round(availableW / 5);
      const optW = Math.round(slotW * 0.88);
      const padX = Math.round((slotW - optW) / 2);

      const labels = ["A", "B", "C", "D", "E"];
      for (let i = 0; i < 5; i++) {
        boxes.push({
          id: `opt-${labels[i]}`,
          role: "option",
          index: i,
          label: `Option ${labels[i]}`,
          x: marginX + i * slotW + padX,
          y: row2Y,
          w: optW,
          h: row2H
        });
      }

      return boxes;
    }
  },

  // 9. Matrix 2x2
  {
    id: "matrix_2x2",
    name: "Matrix: 2x2 Grid (3 Cells + ?) + Options A-D",
    subType: "matrix",
    description: "2x2 shape matrix grid with bottom-right cell missing, plus 4 candidate options.",
    category: "matrix",
    problemCount: 3,
    optionCount: 4,
    matrixGrid: "2x2",
    optionLabels: ["A", "B", "C", "D"],
    defaultStatementEn: "Examine the 2x2 matrix grid. Which figure correctly replaces the question mark (?) in the bottom-right cell?",
    defaultStatementUr: "2x2 میٹرکس گرڈ پر غور کریں۔ نچلے دائیں خانے (؟) میں کون سی شکل آئے گی؟",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const matrixW = Math.round(w * 0.46);
      const matrixH = Math.round(h * 0.84);
      const startX = Math.round(w * 0.04);
      const startY = Math.round(h * 0.08);

      const cellW = Math.round(matrixW * 0.46);
      const cellH = Math.round(matrixH * 0.46);
      const gapX = Math.round(matrixW * 0.08);
      const gapY = Math.round(matrixH * 0.08);

      boxes.push({ id: "p-1", role: "problem", index: 0, label: "Cell (1,1)", x: startX, y: startY, w: cellW, h: cellH });
      boxes.push({ id: "p-2", role: "problem", index: 1, label: "Cell (1,2)", x: startX + cellW + gapX, y: startY, w: cellW, h: cellH });
      boxes.push({ id: "p-3", role: "problem", index: 2, label: "Cell (2,1)", x: startX, y: startY + cellH + gapY, w: cellW, h: cellH });
      boxes.push({ id: "target-q", role: "target", index: 3, label: "Target (?)", x: startX + cellW + gapX, y: startY + cellH + gapY, w: cellW, h: cellH });

      const optStartX = Math.round(w * 0.54);
      const labels = ["A", "B", "C", "D"];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          const idx = r * 2 + c;
          boxes.push({
            id: `opt-${labels[idx]}`,
            role: "option",
            index: idx,
            label: `Option ${labels[idx]}`,
            x: optStartX + c * (cellW + gapX),
            y: startY + r * (cellH + gapY),
            w: cellW,
            h: cellH
          });
        }
      }

      return boxes;
    }
  },

  // 10. Matrix 3x3
  {
    id: "matrix_3x3",
    name: "Matrix: 3x3 Grid (8 Cells + ?) + Options A-F",
    subType: "matrix",
    description: "3x3 complex matrix grid with 8 problem figures and 6 answer options.",
    category: "matrix",
    problemCount: 8,
    optionCount: 6,
    matrixGrid: "3x3",
    optionLabels: ["A", "B", "C", "D", "E", "F"],
    defaultStatementEn: "Analyze the 3x3 pattern matrix both row-wise and column-wise. Which option replaces (?)?",
    defaultStatementUr: "3x3 پیٹرن میٹرکس کو افقی اور عمودی اصولوں کے تحت حل کریں۔ سوالیہ نشان کی شکل منتخب کریں:",
    generateBoxes: (w: number, h: number) => {
      const boxes: SlicerBox[] = [];
      const matrixW = Math.round(w * 0.54);
      const matrixH = Math.round(h * 0.86);
      const startX = Math.round(w * 0.03);
      const startY = Math.round(h * 0.07);

      const cellW = Math.round(matrixW * 0.30);
      const cellH = Math.round(matrixH * 0.30);
      const gapX = Math.round(matrixW * 0.05);
      const gapY = Math.round(matrixH * 0.05);

      let pIdx = 0;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          if (r === 2 && c === 2) {
            boxes.push({
              id: "target-q",
              role: "target",
              index: 8,
              label: "Target (?)",
              x: startX + c * (cellW + gapX),
              y: startY + r * (cellH + gapY),
              w: cellW,
              h: cellH
            });
          } else {
            boxes.push({
              id: `p-${pIdx + 1}`,
              role: "problem",
              index: pIdx,
              label: `Cell (${r + 1},${c + 1})`,
              x: startX + c * (cellW + gapX),
              y: startY + r * (cellH + gapY),
              w: cellW,
              h: cellH
            });
            pIdx++;
          }
        }
      }

      const optStartX = Math.round(w * 0.62);
      const labels = ["A", "B", "C", "D", "E", "F"];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          const idx = r * 2 + c;
          boxes.push({
            id: `opt-${labels[idx]}`,
            role: "option",
            index: idx,
            label: `Option ${labels[idx]}`,
            x: optStartX + c * (cellW + gapX),
            y: startY + r * (cellH + gapY),
            w: cellW,
            h: cellH
          });
        }
      }

      return boxes;
    }
  }
];

/**
 * Recalculate automatic labels and indices when user adds, deletes, or changes box roles.
 * Sorts spatially (top-to-bottom, left-to-right) so indexing matches natural reading order.
 */
export function reindexBoxes(boxes: SlicerBox[]): SlicerBox[] {
  // Sort spatially
  const sorted = [...boxes].sort((a, b) => {
    const rowDiff = Math.abs(a.y - b.y);
    const avgH = (a.h + b.h) / 2;
    if (rowDiff < avgH * 0.45) {
      return a.x - b.x;
    }
    return a.y - b.y;
  });

  let problemIdx = 0;
  let optionIdx = 0;

  return sorted.map((box) => {
    if (box.role === "problem") {
      const idx = problemIdx++;
      return {
        ...box,
        index: idx,
        label: `Problem ${idx + 1}`
      };
    } else if (box.role === "option") {
      const idx = optionIdx++;
      const labelChar = OPTION_LABELS_ALPHA[idx] || String(idx + 1);
      return {
        ...box,
        index: idx,
        label: `Option ${labelChar}`
      };
    } else if (box.role === "target") {
      return {
        ...box,
        label: "Target (?)"
      };
    } else {
      return {
        ...box,
        label: "Ignored"
      };
    }
  });
}
