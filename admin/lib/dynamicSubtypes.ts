/**
 * Dynamic Subtypes Library for CBT/LMS Questions
 * 
 * Supports user-defined and standard non-verbal & verbal reasoning sub-types:
 * - 8 Non-Verbal categories (Completion of Series, Analogy, Classification, Lateral Inversion,
 *   Discerning Similar Pattern, Paper Folding, Embedded Figure, Matching Figure)
 * - 20 Verbal Reasoning categories (Analogy, Classification/Odd Man Out, Coding-Decoding,
 *   Word Formation, Prefixes & Suffixes, Jumbled Spellings, Sequence, Commonsense,
 *   Ranking/Comparison, Blood Relations, Age Problems, Direction Sense, Mathematical Signs,
 *   Symbol Relations, Diagrammatic Puzzle, Best Reason, Situation Reaction, Number System,
 *   Sitting Arrangement, Miscellaneous)
 * - Dynamic user additions, edits, and deletions via the API & UI
 */

export interface QuestionSubtype {
  id?: number;
  parent_type: "non_verbal" | "verbal_reasoning";
  code: string;
  label: string;
  label_ur: string;
  title?: string;
  title_ur?: string;
  description: string;
  icon: string;
  is_system?: number;
  sort_order?: number;
  question_count?: number;
  defaultPromptEn?: string;
  defaultPromptUr?: string;
  example?: string;
}

export const BUILTIN_NON_VERBAL_SUBTYPES: QuestionSubtype[] = [
  {
    parent_type: "non_verbal",
    code: "completion_of_series",
    label: "Completion of Series",
    label_ur: "پیٹرن یا اشکال کا تسلسل",
    description: "Progression or sequence of figures governed by rotation, element addition/subtraction, or displacement.",
    icon: "Layers",
    defaultPromptEn: "Look at the pattern sequence below. Which figure should logically replace the question mark (?) in the series?",
    defaultPromptUr: "پیٹرن کے تسلسل کو دیکھ کر درست شکل کا انتخاب کریں جو سوالیہ نشان (؟) کی جگہ آئے:",
    example: "Square rotating 45° clockwise in each consecutive frame"
  },
  {
    parent_type: "non_verbal",
    code: "analogy",
    label: "Analogy",
    label_ur: "اشکال کی باہمی تشبیہ",
    description: "Figure 1 is to Figure 2 as Figure 3 is to [ ? ] based on a geometric transformation rule.",
    icon: "ArrowRightLeft",
    defaultPromptEn: "Figure 1 is to Figure 2 as Figure 3 is to [?]. Select the figure that completes the analogy:",
    defaultPromptUr: "پہلی شکل کا تعلق دوسری سے ہے، وہی تعلق تیسری کا کس شکل سے ہوگا؟ درست متبادل چنیں:",
    example: "Hollow Circle ➔ Shaded Circle :: Hollow Triangle ➔ [ Shaded Triangle ]"
  },
  {
    parent_type: "non_verbal",
    code: "classification",
    label: "Classification (Odd One Out)",
    label_ur: "غیر متعلق شکل کی درجہ بندی / مختلف شکل",
    description: "Identify the single figure that does not share the geometric property common to the other four.",
    icon: "Filter",
    defaultPromptEn: "Four of the following five figures are alike in a certain way. Select the figure that is DIFFERENT (Odd One Out):",
    defaultPromptUr: "ان پانچ اشکال میں سے چار میں ایک جیسی خصوصیت ہے۔ مختلف شکل کی نشاندہی کریں:",
    example: "4 quadrilaterals vs 1 triangle with only 3 sides"
  },
  {
    parent_type: "non_verbal",
    code: "lateral_inversion",
    label: "Lateral Inversion (Mirror & Water Reflection)",
    label_ur: "شکل کا الٹاؤ / آئینہ دار عکس",
    description: "Reflections across vertical/horizontal mirror planes, lateral inversions, or inverted water images.",
    icon: "FlipHorizontal",
    defaultPromptEn: "Which option represents the correct lateral inversion (mirror image) of the stimulus figure?",
    defaultPromptUr: "محرک شکل کا درست آئینہ دار عکس (لیٹرل انورژن) منتخب کریں:",
    example: "Right-pointing arrow reflected into left-pointing arrow"
  },
  {
    parent_type: "non_verbal",
    code: "similar_pattern",
    label: "Discerning the Similar Pattern",
    label_ur: "مشابہ / یکساں پیٹرن کی تلاش",
    description: "Analyze a complex composite stimulus pattern and identify the identically constructed match from options.",
    icon: "Search",
    defaultPromptEn: "Select the option figure that carries the exact similar pattern and structural composition as the question figure:",
    defaultPromptUr: "سوالیہ شکل سے ہو بہو مشابہ اور یکساں ساخت کا حامل پیٹرن منتخب کریں:",
    example: "Identifying identical grid tessellations among rotation distractors"
  },
  {
    parent_type: "non_verbal",
    code: "paper_folding",
    label: "Problem based on Paper Folding",
    label_ur: "کاغذ کو موڑنا اور پنچ کر کے کھولنا",
    description: "A sheet is folded along dashed lines, punched/cut, and then unfolded. Identify the unfolded pattern.",
    icon: "FileText",
    defaultPromptEn: "A square sheet of paper is folded and punched as shown. How will it appear when unfolded?",
    defaultPromptUr: "کاغذ کے چوکور ٹکڑے کو تہہ کر کے سوراخ کیا گیا ہے۔ مکمل کھولنے پر یہ کیسا دکھائی دے گا؟",
    example: "Corner folded diagonally and center punched"
  },
  {
    parent_type: "non_verbal",
    code: "embedded_figure",
    label: "Spotting out the Embedded Figure",
    label_ur: "پوشیدہ / دبی ہوئی شکل کی تلاش",
    description: "Find which complex candidate figure contains the simple target shape hidden within its contours.",
    icon: "Puzzle",
    defaultPromptEn: "In which of the following option figures is the stimulus shape (X) completely embedded / hidden?",
    defaultPromptUr: "مندرجہ ذیل اختیارات میں سے کس شکل میں سوالیہ نشان (X) کی ساخت پوشیدہ / چھپی ہوئی ہے؟",
    example: "Finding a hidden zigzag 'Z' inside intricate geometric lines"
  },
  {
    parent_type: "non_verbal",
    code: "matching_figure",
    label: "Matching the Figure",
    label_ur: "شکل کی مطابقت / ہو بہو ملاپ",
    description: "Pick the exact replica among subtle distractors with minute angle, shading, or orientation shifts.",
    icon: "CheckSquare",
    defaultPromptEn: "Find the figure from the options that exactly matches the question figure in all details:",
    defaultPromptUr: "دی گئی شکل سے تمام پہلوؤں میں مکمل مطابقت رکھنے والی ہو بہو شکل تلاش کریں:",
    example: "Matching a multi-pointed emblem with exact line weights"
  }
];

export const BUILTIN_VERBAL_SUBTYPES: QuestionSubtype[] = [
  {
    parent_type: "verbal_reasoning",
    code: "analogy_tests",
    label: "Analogy Tests",
    label_ur: "الفاظ کی باہمی تشبیہ",
    description: "Word A : Word B :: Word C : [ ? ] based on defined semantic, functional, or causal connections.",
    icon: "ArrowRightLeft",
    defaultPromptEn: "Doctor : Hospital :: Teacher : [ ? ]. Choose the word that completes the analogy:",
    defaultPromptUr: "ڈاکٹر کا تعلق ہسپتال سے ہے تو استاد کا تعلق کس سے ہوگا؟ درست متبادل چنیں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "classification_odd_man_out",
    label: "Classification (Odd Man Out)",
    label_ur: "غیر متعلق لفظ کا انتخاب",
    description: "Select the single item or concept that violates the categorical rule uniting the other choices.",
    icon: "Filter",
    defaultPromptEn: "Which of the following words does NOT belong to the group formed by the others?",
    defaultPromptUr: "مندرجہ ذیل میں سے وہ لفظ منتخب کریں جو دیگر الفاظ کے گروہ سے مطابقت نہیں رکھتا:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "coding_decoding",
    label: "Coding-Decoding",
    label_ur: "کوڈنگ اور ڈی کوڈنگ",
    description: "Words or values transformed via mathematical shifts, reversing, or symbol substitution.",
    icon: "Hash",
    defaultPromptEn: "If 'DELHI' is coded as 'EDMGI', how will 'LAHORE' be coded in the same language?",
    defaultPromptUr: "اگر ایک مخصوص کوڈ میں 'DELHI' کو 'EDMGI' لکھا جاتا ہے، تو اسی زبان میں 'LAHORE' کا کوڈ کیا ہوگا؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "word_formation",
    label: "Word Formation Test",
    label_ur: "الفاظ سازی کا امتحان",
    description: "Forming words from scrambled letters or verifying which words can/cannot be formed from a parent word.",
    icon: "BookOpen",
    defaultPromptEn: "From the given alternative words, select the word which CANNOT be formed using the letters of 'INTELLIGENCE':",
    defaultPromptUr: "دیئے گئے لفظ 'INTELLIGENCE' کے حروف استعمال کرتے ہوئے کون سا نیا لفظ نہیں بنایا جا سکتا؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "prefixes_suffixes",
    label: "Prefixes & Suffixes",
    label_ur: "سابقے اور لاحقے",
    description: "Prefixes or suffixes that attach to multiple given root words to create valid new terminology.",
    icon: "Tag",
    defaultPromptEn: "Which single prefix can be added to the front of all following words: 'VIEW', 'FORM', 'VIEW', 'ACT'?",
    defaultPromptUr: "کون سا سابقہ مندرجہ ذیل تمام الفاظ کے شروع میں جوڑ کر بامعنی الفاظ تشکیل دیتا ہے؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "jumbled_spellings",
    label: "Order in Chaos – Jumbled Spellings",
    label_ur: "بے ترتیب حروف سے بامعنی لفظ",
    description: "Unscramble chaotic letter sequences into dictionary words and identify their category or odd word.",
    icon: "Shuffle",
    defaultPromptEn: "Rearrange the jumbled letters 'E-L-E-P-T-H-A-N' to form a meaningful word and identify its category:",
    defaultPromptUr: "بے ترتیب حروف کو جوڑ کر بامعنی لفظ بنائیں اور اس کی درست قسم کا تعین کریں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "sequence_test",
    label: "Sequence Test",
    label_ur: "ترتیب اور تسلسل کا امتحان",
    description: "Arrange given life-cycle, temporal, or spatial stages in their correct natural progression.",
    icon: "ListOrdered",
    defaultPromptEn: "Arrange the following in a meaningful logical sequence: 1. Seed, 2. Plant, 3. Fruit, 4. Tree, 5. Flower",
    defaultPromptUr: "مندرجہ ذیل مراحل کو منطقی و قدرتی تسلسل کے مطابق ترتیب دیں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "commonsense_test",
    label: "Commonsense Test",
    label_ur: "عقل سلیم اور فہم و فراست",
    description: "Logical everyday reasoning, cause-effect deductions, and situational intelligence.",
    icon: "Lightbulb",
    defaultPromptEn: "Why are electric wires made of copper rather than iron or silver? Choose the most sensible reason:",
    defaultPromptUr: "روزمرہ عقل و دانشمندی کی رو سے درست اور منطقی جواب کا انتخاب کریں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "comparison_ranking",
    label: "Comparison of Ranking Test",
    label_ur: "درجہ بندی اور موازنہ",
    description: "Relative heights, weights, exam scores, or rank positions in a queue (who is tallest, 3rd, etc.).",
    icon: "BarChart3",
    defaultPromptEn: "Ali is taller than Bilal but shorter than Daniyal. Fahad is taller than Daniyal. Who is the tallest?",
    defaultPromptUr: "علی بلال سے لمبا ہے لیکن دانیال سے چھوٹا ہے۔ فہد دانیال سے لمبا ہے۔ سب سے لمبا کون ہے؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "blood_relations",
    label: "Blood Relation Test",
    label_ur: "خاندانی و خونی رشتے",
    description: "Deduce kinship, maternal/paternal ties, and lineage from descriptive family clues.",
    icon: "Users",
    defaultPromptEn: "Pointing to a photograph, a woman said, 'He is the only son of my grandfather's only son.' How is he related to her?",
    defaultPromptUr: "تصویر کی طرف اشارہ کرتے ہوئے خاتون نے کہا: 'یہ میرے دادا کے اکلوتے بیٹے کا اکلوتا بیٹا ہے۔' اس شخص کا خاتون سے کیا رشتہ ہے؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "age_problems",
    label: "Problem of Age",
    label_ur: "عمروں کے حسابی مسائل",
    description: "Calculate present, past, or future ages from proportional, ratio, and sum relationships.",
    icon: "Calendar",
    defaultPromptEn: "A father's age is 3 times his son's age. Five years ago, it was 4 times. What is the son's present age?",
    defaultPromptUr: "باپ کی عمر بیٹے کی عمر سے تین گنا ہے۔ پانچ سال قبل چار گنا تھی۔ بیٹے کی موجودہ عمر کیا ہے؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "direction_sense",
    label: "Direction Sense Test",
    label_ur: "سمت شناسی کا امتحان",
    description: "Track cardinal directions (North, South, East, West), left/right turns, and net displacement.",
    icon: "Compass",
    defaultPromptEn: "A person walks 10 km North, turns right and walks 6 km, then turns right again and walks 10 km. How far is he from the starting point?",
    defaultPromptUr: "ایک شخص 10 کلومیٹر شمال کی طرف چلتا ہے، دائیں مڑ کر 6 کلومیٹر، پھر دائیں مڑ کر 10 کلومیٹر چلتا ہے۔ وہ ابتدائی مقام سے کتنی دوری پر ہے؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "mathematical_signs",
    label: "Assigning Mathematical Signs",
    label_ur: "ریاضیاتی علامات کا تبادلہ",
    description: "Substitute arithmetic operators (+ means ×, – means ÷) and evaluate expressions with BODMAS.",
    icon: "Calculator",
    defaultPromptEn: "If '+' means '×', '–' means '÷', '×' means '+' and '÷' means '–', what is the value of: 18 + 6 – 3 × 4 ÷ 2?",
    defaultPromptUr: "اگر ریاضیاتی علامات کو تبدیل کیا جائے تو درج ذیل مساوات کی درست قیمت معلوم کریں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "symbol_relation",
    label: "Symbol Relation Interpretation",
    label_ur: "علامتی رشتوں کی تعبیر",
    description: "Decipher symbolic operational statements (e.g., P @ Q means P is greater than Q).",
    icon: "HelpCircle",
    defaultPromptEn: "If 'P # Q' means 'P is father of Q', and 'P $ Q' means 'P is sister of Q', which expression shows that A is aunt of B?",
    defaultPromptUr: "علامتی ضوابط کی روشنی میں درست علامتی تعلق منتخب کریں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "diagrammatic_puzzle",
    label: "Diagrammatic Puzzle",
    label_ur: "تصویری اور ہندسی معمے",
    description: "Logical Venn diagrams, overlapping sets, or number-filled geometric matrices.",
    icon: "Shapes",
    defaultPromptEn: "Which of the following Venn diagrams correctly represents the relationship among: 'Animals', 'Mammals', and 'Dogs'?",
    defaultPromptUr: "کون سی وین ڈایاگرام 'جانور'، 'دودھ پلانے والے جانور'، اور 'کتے' کے درمیان درست تعلق ظاہر کرتی ہے؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "best_reason",
    label: "Best Reason Tests",
    label_ur: "بہترین وجہ کا انتخاب",
    description: "Select the most scientifically valid, rational, and plausible explanation for a natural event.",
    icon: "Award",
    defaultPromptEn: "Why do athletes breathe rapidly after running a 100m race? Choose the best scientific explanation:",
    defaultPromptUr: "کسی واقعہ کی سب سے وزنی، معقول اور سائنسی و عقلی وجہ کا انتخاب کریں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "situation_reaction",
    label: "Situation Reaction Tests",
    label_ur: "ہنگامی صورتحال میں ردعمل",
    description: "Evaluate prompt, ethical, and resourceful human behavior during crises or emergencies.",
    icon: "Activity",
    defaultPromptEn: "While travelling in a train at night, you notice smoke emerging from an adjacent compartment. You would:",
    defaultPromptUr: "ہنگامی یا آزمائشی صورتحال میں آپ کا فوری، اخلاقی اور دانشمندانہ ردعمل کیا ہوگا؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "number_system",
    label: "Problems Based on Number System",
    label_ur: "نظام اعداد کے مسائل",
    description: "Arithmetic series, prime numbers, squares/cubes, divisibility, and digit reversals.",
    icon: "Binary",
    defaultPromptEn: "Find the next missing number in the progression: 2, 6, 12, 20, 30, [ ? ]",
    defaultPromptUr: "اعداد کے نظام اور حسابی اصولوں کے تحت اگلا گمشدہ عدد تلاش کریں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "sitting_arrangement",
    label: "Sitting Arrangement",
    label_ur: "نشستوں کی ترتیب",
    description: "Deduce seating positions in linear rows, rectangular desks, or circular tables.",
    icon: "LayoutGrid",
    defaultPromptEn: "Six friends A, B, C, D, E, and F are sitting in a circle facing the center. B is between A and C. E is opposite B. Who is sitting to the immediate left of D?",
    defaultPromptUr: "چھ دوست دائرے میں مرکز کی طرف منہ کر کے بیٹھے ہیں۔ دی گئی معلومات کی بنیاد پر درست نشست کا تعین کریں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "miscellaneous",
    label: "Miscellaneous Problems",
    label_ur: "متفرق ذہانت کے سوالات",
    description: "Calendar day reckoning, clock angles, hybrid logic puzzles, and multi-step deductions.",
    icon: "Sparkles",
    defaultPromptEn: "If 1st January 2024 was Monday, which day of the week will 1st January 2025 be?",
    defaultPromptUr: "کیلنڈر، گھڑی کے زاویوں اور دیگر متفرق پہلوؤں پر مشتمل سوال کا درست جواب دیں:"
  }
];

/**
 * Resolves metadata for any subtype code (standard or user-created).
 * Falls back to humanizing the code if it's a completely new custom subtype.
 */
export function getSubtypeMeta(
  code: string,
  parentType?: "non_verbal" | "verbal_reasoning"
): { code: string; label: string; label_ur: string; title: string; title_ur: string; description: string; icon: string } {
  if (!code) {
    return {
      code: "general",
      label: "General",
      label_ur: "عام",
      title: "General",
      title_ur: "عام",
      description: "Standard reasoning category",
      icon: "Layers"
    };
  }

  const clean = code.toLowerCase().trim();

  // 1. Check Non-Verbal built-ins
  const nv = BUILTIN_NON_VERBAL_SUBTYPES.find(
    (s) => s.code.toLowerCase() === clean || s.label.toLowerCase() === clean
  );
  if (nv) return { ...nv, title: nv.label, title_ur: nv.label_ur };

  // Check alias compatibility for legacy codes
  if (clean === "series") {
    const s = BUILTIN_NON_VERBAL_SUBTYPES[0];
    return { ...s, title: s.label, title_ur: s.label_ur };
  }
  if (clean === "odd_one_out") {
    const s = BUILTIN_NON_VERBAL_SUBTYPES[2];
    return { ...s, title: s.label, title_ur: s.label_ur };
  }

  // 2. Check Verbal built-ins
  const vr = BUILTIN_VERBAL_SUBTYPES.find(
    (s) => s.code.toLowerCase() === clean || s.label.toLowerCase() === clean
  );
  if (vr) return { ...vr, title: vr.label, title_ur: vr.label_ur };

  if (clean === "analogy") {
    const s = BUILTIN_VERBAL_SUBTYPES[0];
    return { ...s, title: s.label, title_ur: s.label_ur };
  }
  if (clean === "coding") {
    const s = BUILTIN_VERBAL_SUBTYPES[2];
    return { ...s, title: s.label, title_ur: s.label_ur };
  }

  // 3. Dynamic Fallback: Humanize the slug
  const humanLabel = clean
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    code: clean,
    label: humanLabel,
    label_ur: humanLabel,
    title: humanLabel,
    title_ur: humanLabel,
    description: "Custom user-defined question sub-type",
    icon: parentType === "verbal_reasoning" ? "BrainCircuit" : "Layers"
  };
}
