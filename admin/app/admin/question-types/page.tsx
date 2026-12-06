import { query } from "@/lib/db";
import { ensureQuestionTypesTable } from "@/app/api/admin/question-types/route";
import { ensureSubtypesTable } from "@/app/api/admin/question-subtypes/route";
import { ensureDirectionGroupsTable } from "@/app/api/admin/question-groups/route";
import QuestionTypesManager from "./QuestionTypesManager";

export const dynamic = "force-dynamic";

export default async function QuestionTypesPage() {
  await ensureQuestionTypesTable();
  await ensureSubtypesTable();
  await ensureDirectionGroupsTable();

  const typesRaw = await query(`SELECT * FROM question_types ORDER BY sort_order ASC, id ASC`);
  const typeCountsRaw = await query<{ question_type: string; count: number }>(`
    SELECT question_type, COUNT(*) as count FROM question_bank GROUP BY question_type
  `);
  const typeCountMap = new Map<string, number>();
  (Array.isArray(typeCountsRaw) ? typeCountsRaw : []).forEach((r) => {
    if (r.question_type) typeCountMap.set(r.question_type, Number(r.count) || 0);
  });

  let subtypesRaw: any[] = [];
  try {
    subtypesRaw = await query(`SELECT * FROM question_subtypes ORDER BY sort_order ASC, id ASC`);
  } catch {}

  const subCountsRaw = await query<{ sub_type: string; count: number }>(`
    SELECT json_extract(options_json, '$.sub_type') as sub_type, COUNT(*) as count
    FROM question_bank
    WHERE options_json IS NOT NULL
    GROUP BY json_extract(options_json, '$.sub_type')
  `);
  const subCountMap = new Map<string, number>();
  (Array.isArray(subCountsRaw) ? subCountsRaw : []).forEach((r) => {
    if (r.sub_type) subCountMap.set(String(r.sub_type).toLowerCase(), Number(r.count) || 0);
  });

  let groupsRaw: any[] = [];
  try {
    groupsRaw = await query(`SELECT * FROM question_direction_groups ORDER BY sort_order ASC, id ASC`);
  } catch {}

  const groupCountsRaw = await query<{ group_code: string; count: number }>(`
    SELECT json_extract(options_json, '$.group_code') as group_code, COUNT(*) as count
    FROM question_bank
    WHERE options_json IS NOT NULL
    GROUP BY json_extract(options_json, '$.group_code')
  `);
  const groupCountMap = new Map<string, number>();
  (Array.isArray(groupCountsRaw) ? groupCountsRaw : []).forEach((r) => {
    if (r.group_code) groupCountMap.set(String(r.group_code).toLowerCase(), Number(r.count) || 0);
  });

  const groupsBySubtype = new Map<string, any[]>();
  (Array.isArray(groupsRaw) ? groupsRaw : []).forEach((g) => {
    const sc = String(g.subtype_code || "").toLowerCase();
    if (!groupsBySubtype.has(sc)) groupsBySubtype.set(sc, []);
    groupsBySubtype.get(sc)!.push({
      ...g,
      question_count: groupCountMap.get(String(g.code).toLowerCase()) || 0
    });
  });

  const subtypesByParent = new Map<string, any[]>();
  (Array.isArray(subtypesRaw) ? subtypesRaw : []).forEach((st) => {
    const p = String(st.parent_type || "");
    if (!subtypesByParent.has(p)) subtypesByParent.set(p, []);
    subtypesByParent.get(p)!.push({
      ...st,
      question_count: subCountMap.get(String(st.code).toLowerCase()) || 0,
      direction_groups: groupsBySubtype.get(String(st.code).toLowerCase()) || []
    });
  });

  const types = (Array.isArray(typesRaw) ? typesRaw : []).map((t: any) => ({
    ...t,
    question_count: typeCountMap.get(t.code) || 0,
    subtypes: subtypesByParent.get(t.code) || []
  }));

  return (
    <div className="w-full space-y-4">
      <QuestionTypesManager initialTypes={types} />
    </div>
  );
}
