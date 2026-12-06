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
    description: "Hybrid logic puzzles, clock angles, and multi-step deductions.",
    icon: "Sparkles",
    defaultPromptEn: "A clock shows 3:15. What is the angle between the hour hand and the minute hand?",
    defaultPromptUr: "گھڑی کے زاویوں اور دیگر متفرق پہلوؤں پر مشتمل سوال کا درست جواب دیں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "vocabulary_synonyms_antonyms",
    label: "Vocabulary, Synonyms & Antonyms",
    label_ur: "ذخیرہ الفاظ، مترادف اور متضاد",
    description: "Synonym/antonym odd-pair detection, contextual sentence completion, and word meanings.",
    icon: "BookOpen",
    defaultPromptEn: "Write the number of the pair the words of which are unlike the others:",
    defaultPromptUr: "مندرجہ ذیل جوڑوں میں سے وہ جوڑا منتخب کریں جو معنی کے لحاظ سے دوسروں سے مختلف ہے:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "time_calendar_sequence",
    label: "Time & Calendar Sequence Tests",
    label_ur: "وقت اور کیلنڈر کا تسلسل",
    description: "Correct sequence of days of the week, months of the year, and date reckoning.",
    icon: "Calendar",
    defaultPromptEn: "If 9th of the month falls 3 days before Saturday, what day will dawn on 21st day of the month?",
    defaultPromptUr: "اگر مہینے کی 9 تاریخ ہفتے سے 3 دن پہلے آتی ہے تو اسی مہینے کی 21 تاریخ کو کون سا دن ہوگا؟"
  },
  {
    parent_type: "verbal_reasoning",
    code: "jumbled_sentences",
    label: "Jumbled Sentences / Word Rearrangement",
    label_ur: "بے ترتیب الفاظ سے بامعنی جملہ",
    description: "Rearrange jumbled words into a sensible sentence (with or without omitting an extra word).",
    icon: "Shuffle",
    defaultPromptEn: "Rearrange the jumbled words to form a meaningful sentence and answer the question:",
    defaultPromptUr: "بے ترتیب الفاظ کو درست ترتیب دے کر بامعنی جملہ بنائیں اور مطلوبہ سوال کا جواب دیں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "confusing_instructions",
    label: "Confusing Instructions Test",
    label_ur: "پیچیدہ ہدایات کا امتحان",
    description: "Carefully follow multi-condition, inverted, or nested instructions to express the answer.",
    icon: "HelpCircle",
    defaultPromptEn: "If 3x divided by 9x gives 3, write y, otherwise write z.",
    defaultPromptUr: "دی گئی پیچیدہ ہدایات کو بغور پڑھ کر شرط کے مطابق درست جواب تحریر کریں:"
  },
  {
    parent_type: "verbal_reasoning",
    code: "hidden_letters",
    label: "Spotting Hidden Letters in Words",
    label_ur: "الفاظ میں پوشیدہ حروف کی تلاش",
    description: "Identify a specific letter based on its occurrence frequency across given words.",
    icon: "Search",
    defaultPromptEn: "What is that which occurs once in FEBRUARY, twice in JANUARY, but never in JUNE?",
    defaultPromptUr: "وہ کون سا حرف ہے جو FEBRUARY میں ایک بار، JANUARY میں دو بار، لیکن JUNE میں بالکل نہیں آتا؟"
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

export interface QuestionDirectionExample {
  prompt?: string;
  options?: string[];
  answer?: string;
  explanation?: string;
}

export interface QuestionDirectionGroup {
  id?: number;
  parent_type: "non_verbal" | "verbal_reasoning";
  subtype_code: string;
  code: string;
  title: string;
  title_ur: string;
  directions_en: string;
  directions_ur: string;
  hint_en?: string;
  hint_ur?: string;
  example_json?: string;
  requires_stem: number; // 1 = question stem required, 0 = stemless (options only)
  is_system?: number;
  sort_order?: number;
  question_count?: number;
}

export const BUILTIN_DIRECTION_GROUPS: QuestionDirectionGroup[] = [
  {
    parent_type: "verbal_reasoning",
    subtype_code: "word_formation",
    code: "wf_cannot_form",
    title: "Word Cannot Be Formed",
    title_ur: "الفاظ جو نہ بن سکیں",
    directions_en: "Find one of the four words given that cannot be formed from the letters of the word in capital letters.",
    directions_ur: "دیئے گئے چار الفاظ میں سے وہ لفظ تلاش کریں جو بڑے حروف میں لکھے گئے لفظ کے حروف سے نہیں بنایا جا سکتا۔",
    example_json: JSON.stringify({
      prompt: "OTHERWISE",
      options: ["there", "three", "wiser", "sense"],
      answer: "(d) sense",
      explanation: "The letter 'n' is not present in OTHERWISE."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "word_formation",
    code: "wf_can_form",
    title: "Word Can Be Formed",
    title_ur: "الفاظ جو بنائے جا سکیں",
    directions_en: "Find the word formed with the letters from the word in capital letters. The letters may be used as many times as they appear in the word.",
    directions_ur: "بڑے حروف میں دیئے گئے لفظ کے حروف استعمال کرتے ہوئے بننے والا درست لفظ منتخب کریں۔ حروف اتنی ہی بار استعمال ہو سکتے ہیں جتنی بار وہ اصل لفظ میں موجود ہیں۔",
    example_json: JSON.stringify({
      prompt: "THERMOMETER",
      options: ["moment", "trees", "therefore", "theme"],
      answer: "(d) theme",
      explanation: "All letters of 'theme' appear in THERMOMETER with sufficient frequency."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "word_formation",
    code: "wf_bridging_word",
    title: "Insert Bridging Word",
    title_ur: "درمیانی ربط والا لفظ درج کریں",
    directions_en: "Insert the word that completes the first word and begins the second.",
    directions_ur: "وہ لفظ درج کریں جو پہلے لفظ کو مکمل کرے اور دوسرے لفظ کا آغاز بنے۔",
    example_json: JSON.stringify({
      prompt: "WEAT ( ) MIT",
      options: ["HER"],
      answer: "HER",
      explanation: "HER completes the first word WEATHER and begins the second HERMIT."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "sequence_test",
    code: "letter_change_series",
    title: "Letter-Change Word Pair Series",
    title_ur: "حروف کی تبدیلی سے الفاظ کا تسلسل",
    directions_en: "The second word in each pair is made from the first by changing one or more letters. Select the word to complete each series.",
    directions_ur: "ہر جوڑے میں دوسرا لفظ پہلے لفظ کے ایک یا زیادہ حروف تبدیل کر کے بنایا گیا ہے۔ سلسلہ مکمل کرنے کے لیے درست لفظ منتخب کریں۔",
    example_json: JSON.stringify({
      prompt: "(boy : bay) (bottles : battles) (top : ?)",
      options: ["what", "who", "tap", "hay"],
      answer: "(c) tap",
      explanation: "'o' is replaced by 'a'."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "word_formation",
    code: "kangaroo_word",
    title: "Kangaroo Word Selection",
    title_ur: "کینگرو لفظ کا انتخاب",
    directions_en: "Given below are groups of few words. Observe the words carefully and tick the choice that contains the Kangaroo word.",
    directions_ur: "نیچے چند الفاظ کے گروپ دیئے گئے ہیں۔ الفاظ کا بغور مشاہدہ کریں اور اس اختیار پر نشان لگائیں جس میں کینگرو لفظ موجود ہے۔",
    hint_en: "A Kangaroo word carries within it a smaller synonym of the original word in the normal sequence. For example, the word 'existence' carries within it the word 'exist' which is its smaller synonymous word.",
    hint_ur: "کینگرو لفظ اپنے اندر اسی ترتیب میں اپنے ہم معنی ایک چھوٹے لفظ کو سموئے ہوتا ہے، مثلاً 'existence' میں 'exist' موجود ہے۔",
    example_json: JSON.stringify({
      prompt: "existence → exist",
      options: ["Instruction", "Instructor", "Institute", "Integer"],
      answer: "(c) Institute",
      explanation: "Institute contains a smaller synonymous root in sequence."
    }),
    requires_stem: 0
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "classification_odd_man_out",
    code: "general_word",
    title: "Identify the General Word",
    title_ur: "عمومی یا گروہی لفظ کی شناخت",
    directions_en: "Some words are related because they belong to the same group or class. The name of the group to which all the words belong is the general word. In the following questions, identify the general word:",
    directions_ur: "چند الفاظ آپس میں جڑے ہوتے ہیں کیونکہ وہ ایک ہی گروہ یا جماعت سے تعلق رکھتے ہیں۔ اس گروہ کا نام عمومی لفظ کہلاتا ہے۔ درج ذیل سوالات میں عمومی لفظ کی شناخت کریں:",
    example_json: JSON.stringify({
      prompt: "(Options only)",
      options: ["vehicle", "bus", "lorry", "train", "car"],
      answer: "(a) vehicle",
      explanation: "All others are vehicles. So 'vehicle' is the general word."
    }),
    requires_stem: 0
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "commonsense_test",
    code: "sentence_completion_always",
    title: "Logical Necessity Sentence Completion",
    title_ur: "لازمی جزو سے جملہ مکمل کریں",
    directions_en: "Select the appropriate word from the choices to complete the sentence.",
    directions_ur: "جملہ مکمل کرنے کے لیے دیئے گئے اختیارات میں سے موزوں ترین لفظ منتخب کریں۔",
    example_json: JSON.stringify({
      prompt: "A mother always has a:",
      options: ["husband", "father", "beauty", "child"],
      answer: "(d) child",
      explanation: "By definition, a mother always has a child."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "number_system",
    code: "series_missing_terms",
    title: "Completion of Series (1 or 2 Missing Terms)",
    title_ur: "اعداد یا حروف کے سلسلے کی تکمیل",
    directions_en: "Digits or letters follow a certain order or pattern. Observe the order carefully and find the missing figure(s) in between or at the end of the series.",
    directions_ur: "دیئے گئے اعداد یا حروف ایک خاص ترتیب کی پیروی کرتے ہیں۔ سلسلہ مکمل کرنے کے لیے گمشدہ عدد یا حرف تلاش کریں۔",
    example_json: JSON.stringify({
      prompt: "0, 3, 7, 12, 18, 25, ___, ___.",
      options: ["35", "33", "34", "44", "42", "45"],
      answer: "(b) 33 and (e) 42",
      explanation: "Differences increase by +1 each step (+3, +4, +5, +6, +7, +8, +9)."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "number_system",
    code: "arithmetical_word_sums",
    title: "Simple Arithmetical Sums",
    title_ur: "سادہ حسابی سوالات",
    directions_en: "Solve the arithmetical calculation based on the four fundamental rules (addition, subtraction, multiplication, division).",
    directions_ur: "بنیادی حسابی اصولوں (جمع، تفریق، ضرب، تقسیم) کی مدد سے درست جواب معلوم کریں۔",
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "analogy_tests",
    code: "analogy_standard",
    title: "Direct Relationship (4-Term Analogy)",
    title_ur: "براہِ راست باہمی تشبیہ",
    directions_en: "There is a certain relationship between the first two objects or ideas. Establish the same relationship between the third and fourth object to find the missing item.",
    directions_ur: "پہلے دو الفاظ کے درمیان ایک خاص تعلق ہے۔ وہی تعلق تیسرے لفظ اور گمشدہ لفظ کے درمیان قائم کر کے درست جواب چنیں۔",
    example_json: JSON.stringify({
      prompt: "BIRD is to NEST as HORSE is to _______.",
      options: ["Gallop", "Mare", "Stable", "Animal"],
      answer: "(c) Stable",
      explanation: "A bird lives in a nest; a horse is kept in a stable."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "analogy_tests",
    code: "analogy_matching_pair",
    title: "Find Matching Relationship Pair",
    title_ur: "ہم آہنگ تعلق والا جوڑا تلاش کریں",
    directions_en: "Identify the pair of words from the choices that shares the same relationship as exists between the given pair of words.",
    directions_ur: "دیئے گئے اختیارات میں سے وہ جوڑا منتخب کریں جن کے درمیان ویسا ہی تعلق ہے جیسا سوال میں دیئے گئے الفاظ کے درمیان ہے۔",
    example_json: JSON.stringify({
      prompt: "Which words have the same relationship as exists between 'hard work' and 'success'?",
      options: ["Examination", "Failure", "Study", "Laziness", "Play", "Copying"],
      answer: "(d) Laziness and (b) Failure",
      explanation: "Success is the result of hard work; failure is the result of laziness."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "classification_odd_man_out",
    code: "odd_word_out",
    title: "Spotting the Stranger Word",
    title_ur: "غیر متعلق لفظ کی نشاندہی",
    directions_en: "A number of words belong to the same class or group except one which belongs to a different class. Pick out the dissimilar or stranger word.",
    directions_ur: "ان الفاظ میں سے ایک کے علاوہ باقی سب ایک ہی گروہ سے تعلق رکھتے ہیں۔ مختلف یا غیر متعلق لفظ کی نشاندہی کریں۔",
    example_json: JSON.stringify({
      prompt: "(1) Scooter, (2) Jeep, (3) Aeroplane, (4) Car, (5) Bus",
      options: ["Scooter", "Jeep", "Aeroplane", "Car", "Bus"],
      answer: "(3) Aeroplane",
      explanation: "All other vehicles move on land, whereas an aeroplane flies in the sky."
    }),
    requires_stem: 0
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "classification_odd_man_out",
    code: "odd_number_out",
    title: "Spotting the Stranger Number",
    title_ur: "غیر متعلق عدد کی نشاندہی",
    directions_en: "Spot out the stranger figure in the given series that does not share the property common to the other numbers.",
    directions_ur: "دیئے گئے اعداد کے سلسلے میں وہ عدد تلاش کریں جو باقی اعداد کی مشترکہ خصوصیت سے مختلف ہے۔",
    example_json: JSON.stringify({
      prompt: "3, 5, 6, 9, 13, 17, 15, 19, 27",
      options: ["3", "6", "13", "27"],
      answer: "6",
      explanation: "All other numbers are odd except 6 which is even."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "vocabulary_synonyms_antonyms",
    code: "synonym_odd_pair",
    title: "Synonym Test (Spot Opposite Pair)",
    title_ur: "مترادف کا امتحان (مختلف جوڑا چنیں)",
    directions_en: "A few pairs of words having the same or similar meaning are given, except one pair whose words are opposite in meaning to each other. Pick out that pair.",
    directions_ur: "مترادف الفاظ کے چند جوڑے دیئے گئے ہیں سوائے ایک جوڑے کے جو آپس میں متضاد ہیں۔ وہ مختلف جوڑا منتخب کریں۔",
    example_json: JSON.stringify({
      prompt: "Write the number of the pair the words of which are unlike the others:",
      options: ["Tall and huge", "Slim and thin", "Intelligent and clever", "Straight and curved", "Bright and shining"],
      answer: "(4) Straight and curved",
      explanation: "All other pairs are synonyms; 'straight' and 'curved' are opposites."
    }),
    requires_stem: 0
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "vocabulary_synonyms_antonyms",
    code: "antonym_odd_pair",
    title: "Antonym Test (Spot Similar Pair)",
    title_ur: "متضاد کا امتحان (ہم معنی جوڑا چنیں)",
    directions_en: "A few pairs of words having meanings opposite to each other are given, except one pair whose words have similar meanings. Pick out that pair.",
    directions_ur: "متضاد الفاظ کے چند جوڑے دیئے گئے ہیں سوائے ایک جوڑے کے جو ہم معنی ہیں۔ وہ مختلف جوڑا منتخب کریں۔",
    example_json: JSON.stringify({
      prompt: "Write the number of the pair which is different from the others:",
      options: ["Sharp and blunt", "Start and begin", "Day and night", "Work and play", "Easy and difficult"],
      answer: "(2) Start and begin",
      explanation: "All other pairs are opposites; 'start' and 'begin' have the same meaning."
    }),
    requires_stem: 0
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "vocabulary_synonyms_antonyms",
    code: "vocab_sentence_fill",
    title: "Vocabulary Sentence Completion",
    title_ur: "موزوں لفظ سے جملہ مکمل کریں",
    directions_en: "Choose the choice that provides the correct word to fill in the blank space in the given sentence.",
    directions_ur: "دیئے گئے جملے میں خالی جگہ پر کرنے کے لیے درست اور موزوں لفظ منتخب کریں۔",
    example_json: JSON.stringify({
      prompt: "There was an atmosphere of ........ in the meeting.",
      options: ["Peace", "Piece", "Peas", "Pice"],
      answer: "(a) Peace",
      explanation: "'Peace' fits the context; the others are homophones/unrelated."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "vocabulary_synonyms_antonyms",
    code: "vocab_bracket_synonym",
    title: "Bracketed Word Synonym",
    title_ur: "قوسین میں دیئے گئے لفظ کا مترادف",
    directions_en: "Out of the following group of words, choose a word which has most nearly the same meaning as the word in brackets.",
    directions_ur: "قوسین میں دیئے گئے لفظ کے قریب ترین ہم معنی (مترادف) لفظ کا انتخاب کریں۔",
    example_json: JSON.stringify({
      prompt: "(Coarse)",
      options: ["Rode", "Rough", "Refined", "Polite", "Timid", "Outspoken"],
      answer: "Rough",
      explanation: "'Rough' has nearly the same meaning as 'Coarse'."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "jumbled_spellings",
    code: "jumbled_with_hint",
    title: "Jumbled Word with Hint & Target Letter",
    title_ur: "بے ترتیب حروف (اشارے کے ساتھ)",
    directions_en: "Rearrange the jumbled letters to form the correct word using the optional hint, and identify the required letter.",
    directions_ur: "بے ترتیب حروف کو درست ترتیب دے کر بامعنی لفظ بنائیں اور مطلوبہ حرف کی نشاندہی کریں۔",
    example_json: JSON.stringify({
      prompt: "VISREL ...... (A metal) — mention the last letter of the correct word.",
      options: ["E", "L", "R", "S"],
      answer: "(c) R",
      explanation: "The correct word is SILVER, whose last letter is R."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "jumbled_spellings",
    code: "jumbled_opposite_pair",
    title: "Jumbled Opposite Word Pair",
    title_ur: "بے ترتیب متضاد الفاظ کا جوڑا",
    directions_en: "The given jumbled words are opposite in meaning to each other. Rearrange both to form correct words and identify the required letters.",
    directions_ur: "دیئے گئے دونوں بے ترتیب الفاظ آپس میں متضاد ہیں۔ دونوں کو درست کر کے مطلوبہ حروف تحریر کریں۔",
    example_json: JSON.stringify({
      prompt: "CAPCET and TEFCEJ — write the first letter of each word.",
      options: ["A and R", "C and T", "P and E", "E and J"],
      answer: "A and R",
      explanation: "The words formed are ACCEPT and REJECT."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "direction_sense",
    code: "direction_distance_facing",
    title: "Path, Distance & Facing Direction",
    title_ur: "سمت، فاصلہ اور آخری رخ",
    directions_en: "Track the person's movements, turns, and distances carefully to determine the final distance from the starting point and/or facing direction.",
    directions_ur: "مقام، سمتوں اور طے کردہ فاصلے کا حساب لگا کر ابتدائی مقام سے دوری اور آخری سمت معلوم کریں۔",
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "coding_decoding",
    code: "coding_letter_shift",
    title: "Letter-Shift Coding & Decoding",
    title_ur: "حروف کی تبدیلی سے کوڈنگ",
    directions_en: "Each letter in the coded word follows a consistent alphabet shift or substitution rule. Discover the pattern to encode or decode the target word.",
    directions_ur: "کوڈ کیے گئے لفظ میں حروف کی تبدیلی کا اصول تلاش کریں اور مطلوبہ لفظ کو ڈی کوڈ کریں۔",
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "mathematical_signs",
    code: "math_artificial_digits",
    title: "Assigning Artificial Values to Digits",
    title_ur: "اعداد کو مصنوعی قدریں تفویض کرنا",
    directions_en: "In this test, digits do not carry their actual values but follow an artificial pattern. Discover the rule to find the missing value.",
    directions_ur: "اس سوال میں اعداد اپنی اصل قدر کے بجائے ایک مخصوص اصول کے تحت مصنوعی قدر رکھتے ہیں۔ اصول تلاش کر کے جواب معلوم کریں۔",
    example_json: JSON.stringify({
      prompt: "If 1 = 0, 2 = 4, 3 = 12, 4 = 32, then 5 = ?",
      options: ["40", "60", "80"],
      answer: "(c) 80",
      explanation: "1×0=0, 2×2=4, 3×4=12, 4×8=32, so 5×16=80."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "mathematical_signs",
    code: "math_insert_signs",
    title: "Inserting Correct Mathematical Signs",
    title_ur: "درست ریاضیاتی علامات درج کرنا",
    directions_en: "Insert the proper mathematical signs (+, −, ×, ÷) between the given figures to make the equation true.",
    directions_ur: "مساوات کو درست ثابت کرنے کے لیے اعداد کے درمیان مناسب ریاضیاتی علامات درج کریں۔",
    example_json: JSON.stringify({
      prompt: "16 _ 4 _ 4 = 8",
      options: ["÷, +", "×, +", "+, −", "−, ÷"],
      answer: "÷, +",
      explanation: "16 ÷ 4 + 4 = 4 + 4 = 8."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "mathematical_signs",
    code: "math_artificial_signs",
    title: "Assigning Artificial Values to Signs",
    title_ur: "ریاضیاتی علامات کو مصنوعی معنی دینا",
    directions_en: "The arithmetical signs used in the question carry artificial meanings or are superfluous. Observe the given equations to find the hidden rule.",
    directions_ur: "دی گئی مساوات میں ریاضیاتی علامات اپنے اصل معنی کے بجائے ایک پوشیدہ اصول کی پیروی کرتی ہیں۔ اصول تلاش کر کے جواب معلوم کریں۔",
    example_json: JSON.stringify({
      prompt: "If 6 × 4 = 32, 8 × 6 = 43, 8 × 8 = 44, then 4 × 8 = ?",
      options: ["8", "4", "24"],
      answer: "(c) 24",
      explanation: "Concatenate the digits and halve: 48 / 2 = 24."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "time_calendar_sequence",
    code: "calendar_day_reckoning",
    title: "Days & Dates Sequence",
    title_ur: "دنوں اور تاریخوں کا تسلسل",
    directions_en: "Calculate the correct day of the week or month based on the given calendar clues.",
    directions_ur: "دیئے گئے اشاروں کی مدد سے ہفتے کا درست دن یا تاریخ معلوم کریں۔",
    example_json: JSON.stringify({
      prompt: "If 9th of the month falls 3 days before Saturday, what day will dawn on 21st day of the month?",
      options: ["Sunday", "Tuesday", "Monday"],
      answer: "(iii) Monday",
      explanation: "9th is Wednesday → 23rd is Wednesday → 21st is Monday."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "jumbled_sentences",
    code: "sentence_rearrange_letter",
    title: "Rearrange Words & Pick Target Letter",
    title_ur: "الفاظ ترتیب دیں اور مطلوبہ حرف چنیں",
    directions_en: "Rearrange the jumbled words to form the best meaningful sentence and answer the question about a specific word or letter.",
    directions_ur: "بے ترتیب الفاظ کو درست ترتیب دے کر بامعنی جملہ بنائیں اور مطلوبہ لفظ یا حرف کا انتخاب کریں۔",
    example_json: JSON.stringify({
      prompt: "Better cure is than prevention. (With what letter would the second word begin?)",
      options: ["Y", "N", "E", "I"],
      answer: "(iv) I",
      explanation: "Prevention is better than cure. Second word is 'is', starting with 'I'."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "jumbled_sentences",
    code: "sentence_rearrange_omit_extra",
    title: "Rearrange Words by Omitting Extra Word",
    title_ur: "اضافی لفظ نکال کر جملہ ترتیب دیں",
    directions_en: "Rearrange the jumbled words to form a sensible sentence by omitting one extra word, and identify the required letter of the omitted word.",
    directions_ur: "ایک اضافی لفظ کو نکال کر باقی الفاظ سے بامعنی جملہ بنائیں اور نکالے گئے لفظ کا مطلوبہ حرف بتائیں۔",
    example_json: JSON.stringify({
      prompt: "The Kashmir of charming is very best scenery. (Last letter of the omitted word?)",
      options: ["y", "g", "t", "r"],
      answer: "(iii) t",
      explanation: "Sentence: 'The scenery of Kashmir is very charming.' Omitted word: 'best' (last letter 't')."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "sequence_test",
    code: "dictionary_order",
    title: "Dictionary Sequence Arrangement",
    title_ur: "لغت (ڈکشنری) کی ترتیب",
    directions_en: "Arrange the given words in the exact alphabetical sequence in which they occur in a dictionary.",
    directions_ur: "دیئے گئے الفاظ کو انگریزی لغت (ڈکشنری) کی حروفِ تہجی کی ترتیب کے مطابق مرتب کریں۔",
    example_json: JSON.stringify({
      prompt: "(a) False, (b) Fallow, (c) Faithful, (d) Fallable, (e) Falcon",
      options: ["(c),(e),(d),(b),(a)", "(c),(d),(e),(b),(a)", "(e),(c),(d),(b),(a)"],
      answer: "(c), (e), (d), (b), (a)",
      explanation: "Faithful < Falcon < Fallable < Fallow < False."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "confusing_instructions",
    code: "conditional_instruction_eval",
    title: "Conditional / Inverted Instructions",
    title_ur: "مشروط اور پیچیدہ ہدایات",
    directions_en: "Read the instructions very carefully, paying attention to conditional clauses ('unless', 'otherwise', 'except'), and express the answer strictly as instructed.",
    directions_ur: "سوال میں دی گئی شرائط کو انتہائی غور سے پڑھیں اور ہدایات کے عین مطابق جواب دیں۔",
    example_json: JSON.stringify({
      prompt: "If 3x divided by 9x gives 3, write y, otherwise write z.",
      options: ["y", "z"],
      answer: "z",
      explanation: "3x / 9x = 1/3 (not 3), so write z."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "hidden_letters",
    code: "letter_occurrence_riddle",
    title: "Hidden Letter Frequency Riddle",
    title_ur: "الفاظ میں پوشیدہ حرف کی پہیلی",
    directions_en: "Spot the single letter of the alphabet that satisfies the given occurrence counts across all stated words.",
    directions_ur: "وہ واحد حرف تلاش کریں جو دیئے گئے الفاظ میں بتائی گئی تعداد کے مطابق موجود ہو۔",
    example_json: JSON.stringify({
      prompt: "What is that which occurs once in FEBRUARY, twice in JANUARY, but never in JUNE?",
      options: ["R", "A", "U", "N"],
      answer: "A",
      explanation: "'A' appears once in FEBRUARY, twice in JANUARY, and zero times in JUNE."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "best_reason",
    code: "syllogism_true_false",
    title: "Syllogistic / Class Deduction",
    title_ur: "منطقی استخراج (درست یا غلط)",
    directions_en: "The first two statements given are correct. State whether the third conclusion is True or False.",
    directions_ur: "پہلے دو بیانات درست ہیں۔ ان کی روشنی میں بتائیں کہ تیسرا بیان صحیح ہے یا غلط۔",
    example_json: JSON.stringify({
      prompt: "(a) All students in a class are wearing green turbans and white shirts. (b) Akbar is wearing a yellow turban and white shirt. (c) Akbar belongs to the same class of others.",
      options: ["True", "False"],
      answer: "False",
      explanation: "Akbar's turban is yellow, not green, so he does not belong to the same class."
    }),
    requires_stem: 1
  },
  {
    parent_type: "verbal_reasoning",
    subtype_code: "best_reason",
    code: "scientific_principle_reason",
    title: "Simple Scientific Principles",
    title_ur: "سادہ سائنسی اصول",
    directions_en: "Select the choice that gives the most scientifically sound explanation for the given everyday phenomenon.",
    directions_ur: "دیئے گئے روزمرہ سائنسی مشاہدے کی سب سے درست سائنسی وجہ منتخب کریں۔",
    example_json: JSON.stringify({
      prompt: "Electricians wear rubber-soled shoes because:",
      options: ["They can walk faster with these.", "These are more durable.", "Rubber is a bad conductor of electricity.", "These are lighter than leather-soled shoes."],
      answer: "(c) Rubber is a bad conductor of electricity.",
      explanation: "Rubber acts as an electrical insulator."
    }),
    requires_stem: 1
  }
];
