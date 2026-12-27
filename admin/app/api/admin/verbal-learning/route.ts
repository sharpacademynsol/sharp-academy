import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const action = String(body?.action || "");

    if (action === "update_group") {
      const code = String(body.direction_group_code || "").trim();
      if (!code) return NextResponse.json({ error: "direction_group_code is required" }, { status: 400 });

      const directionsEn = String(body.directions_en || "").trim();
      const directionsUr = String(body.directions_ur || "").trim();
      const promptEn = String(body.prompt_en || "").trim();
      const promptUr = String(body.prompt_ur || "").trim();
      const rulesEn = Array.isArray(body.rules_en) ? body.rules_en : [];
      const rulesUr = Array.isArray(body.rules_ur) ? body.rules_ur : [];
      const pitfallsEn = Array.isArray(body.pitfalls_en) ? body.pitfalls_en : [];
      const pitfallsUr = Array.isArray(body.pitfalls_ur) ? body.pitfalls_ur : [];

      await execute(
        `UPDATE vl_direction_groups
         SET directions_en = ?, directions_ur = ?, prompt_en = ?, prompt_ur = ?,
             rules_json_en = ?, rules_json_ur = ?, pitfalls_json_en = ?, pitfalls_json_ur = ?
         WHERE direction_group_code = ?`,
        [
          directionsEn,
          directionsUr,
          promptEn,
          promptUr,
          JSON.stringify(rulesEn),
          JSON.stringify(rulesUr),
          JSON.stringify(pitfallsEn),
          JSON.stringify(pitfallsUr),
          code,
        ]
      );

      // Keep question_direction_groups and subject_topics in sync
      const combinedEn = [directionsEn, ...rulesEn].filter(Boolean).join("\n");
      const combinedUr = [directionsUr, ...rulesUr].filter(Boolean).join("\n");
      await execute(
        `UPDATE question_direction_groups
         SET directions_en = ?, directions_ur = ?, hint_en = ?, hint_ur = ?
         WHERE code = ?`,
        [combinedEn, combinedUr, promptEn, promptUr, code]
      ).catch(() => {});

      await execute(
        `UPDATE subject_topics SET summary = ? WHERE direction_group_code = ?`,
        [combinedEn, code]
      ).catch(() => {});

      return NextResponse.json({ success: true });
    }

    if (action === "upsert_topic") {
      const code = String(body.direction_group_code || "").trim();
      const topicId = String(body.topic_id || "").trim() || `${code}-T-${Date.now()}`;
      const unitCode = String(body.unit_code || topicId).trim();
      const titleEn = String(body.title_en || "").trim();
      const titleUr = String(body.title_ur || "").trim();
      const conceptEn = String(body.concept_en || "").trim();
      const conceptUr = String(body.concept_ur || "").trim();
      const demoEn = String(body.demo_en || "").trim();
      const demoUr = String(body.demo_ur || "").trim();

      if (!code || !titleEn || !conceptEn) {
        return NextResponse.json({ error: "direction_group_code, title_en, and concept_en are required" }, { status: 400 });
      }

      const existing = await query<{ topic_id: string }>(
        `SELECT topic_id FROM vl_teaching_topics WHERE topic_id = ?`,
        [topicId]
      );

      if (existing.length > 0) {
        await execute(
          `UPDATE vl_teaching_topics
           SET title_en = ?, title_ur = ?, concept_en = ?, concept_ur = ?, demo_en = ?, demo_ur = ?
           WHERE topic_id = ?`,
          [titleEn, titleUr, conceptEn, conceptUr, demoEn, demoUr, topicId]
        );
      } else {
        const maxRows = await query<{ m: number }>(
          `SELECT COALESCE(MAX(sort_order), 0) as m FROM vl_teaching_topics WHERE direction_group_code = ?`,
          [code]
        );
        const nextSort = Number(maxRows[0]?.m || 0) + 1;
        await execute(
          `INSERT INTO vl_teaching_topics (
            topic_id, direction_group_code, unit_code, title_en, title_ur, concept_en, concept_ur, demo_en, demo_ur, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [topicId, code, unitCode, titleEn, titleUr, conceptEn, conceptUr, demoEn, demoUr, nextSort]
        );
      }

      const updated = await query<any>(
        `SELECT * FROM vl_teaching_topics WHERE direction_group_code = ? ORDER BY sort_order ASC, topic_id ASC`,
        [code]
      );
      return NextResponse.json({ success: true, topics: updated });
    }

    if (action === "upsert_example") {
      const code = String(body.direction_group_code || "").trim();
      const exampleId = String(body.example_id || "").trim() || `${code}-EX-${Date.now()}`;
      const stimulusEn = String(body.stimulus_en || "").trim();
      const stimulusUr = String(body.stimulus_ur || "").trim();
      const explanationEn = String(body.explanation_en || "").trim();
      const explanationUr = String(body.explanation_ur || "").trim();
      const correctKey = String(body.correct_option_key || "A").trim().toUpperCase();
      const options: Array<{ key: string; text: string }> = Array.isArray(body.options) ? body.options : [];
      const problemImages: string[] = Array.isArray(body.problem_images) ? body.problem_images.filter(Boolean) : [];

      if (!code || !stimulusEn) {
        return NextResponse.json({ error: "direction_group_code and stimulus_en are required" }, { status: 400 });
      }

      const payloadJson = JSON.stringify(problemImages.length > 0 ? { problem_images: problemImages } : {});
      const existing = await query<{ example_id: string }>(
        `SELECT example_id FROM vl_examples WHERE example_id = ?`,
        [exampleId]
      );

      if (existing.length > 0) {
        await execute(
          `UPDATE vl_examples SET stimulus_en = ?, stimulus_ur = ?, payload_json = ? WHERE example_id = ?`,
          [stimulusEn, stimulusUr, payloadJson, exampleId]
        );
      } else {
        const maxRows = await query<{ m: number }>(
          `SELECT COALESCE(MAX(sort_order), 0) as m FROM vl_examples WHERE direction_group_code = ?`,
          [code]
        );
        const nextSort = Number(maxRows[0]?.m || 0) + 1;
        await execute(
          `INSERT INTO vl_examples (example_id, direction_group_code, example_kind, stimulus_en, stimulus_ur, payload_json, sort_order)
           VALUES (?, ?, 'guided', ?, ?, ?, ?)`,
          [exampleId, code, stimulusEn, stimulusUr, payloadJson, nextSort]
        );
      }

      await execute(`DELETE FROM vl_example_options WHERE example_id = ?`, [exampleId]);
      for (let i = 0; i < options.length; i++) {
        const o = options[i];
        const k = String(o.key || String.fromCharCode(65 + i)).trim().toUpperCase();
        const t = String(o.text || "").trim();
        if (!t) continue;
        await execute(
          `INSERT INTO vl_example_options (option_id, example_id, option_key, label_en, label_ur, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [`${exampleId}-${k}`, exampleId, k, t, t, i + 1]
        );
      }

      await execute(
        `INSERT INTO vl_example_solutions (example_id, correct_option_key, explanation_en, explanation_ur)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(example_id) DO UPDATE SET
           correct_option_key = excluded.correct_option_key,
           explanation_en = excluded.explanation_en,
           explanation_ur = excluded.explanation_ur`,
        [exampleId, correctKey, explanationEn, explanationUr]
      );

      const exRows = await query<any>(
        `SELECT e.*, s.correct_option_key, s.explanation_en, s.explanation_ur
         FROM vl_examples e
         LEFT JOIN vl_example_solutions s ON e.example_id = s.example_id
         WHERE e.direction_group_code = ?
         ORDER BY e.sort_order ASC`,
        [code]
      );
      for (const ex of exRows) {
        ex.options = await query<any>(
          `SELECT * FROM vl_example_options WHERE example_id = ? ORDER BY sort_order ASC`,
          [ex.example_id]
        );
      }
      return NextResponse.json({ success: true, examples: exRows });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("[API Verbal Learning PUT Error]", err);
    return NextResponse.json({ error: err?.message || "Failed to update lecture content" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const action = String(body?.action || "");

    if (action === "delete_topic") {
      const topicId = String(body.topic_id || "").trim();
      if (!topicId) return NextResponse.json({ error: "topic_id is required" }, { status: 400 });
      await execute(`DELETE FROM vl_teaching_topics WHERE topic_id = ?`, [topicId]);
      return NextResponse.json({ success: true });
    }

    if (action === "delete_example") {
      const exampleId = String(body.example_id || "").trim();
      if (!exampleId) return NextResponse.json({ error: "example_id is required" }, { status: 400 });
      await execute(`DELETE FROM vl_example_options WHERE example_id = ?`, [exampleId]);
      await execute(`DELETE FROM vl_example_solutions WHERE example_id = ?`, [exampleId]);
      await execute(`DELETE FROM vl_examples WHERE example_id = ?`, [exampleId]);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("[API Verbal Learning DELETE Error]", err);
    return NextResponse.json({ error: err?.message || "Failed to delete lecture content" }, { status: 500 });
  }
}
