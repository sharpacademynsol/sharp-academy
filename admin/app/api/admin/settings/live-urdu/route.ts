import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

const SETTING_KEY = "show_urdu_in_live_exam";

async function ensureSiteSettingsTable() {
  await execute(`
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

export async function GET() {
  try {
    await ensureSiteSettingsTable();
    const rows = await query<{ value: string }>(
      `SELECT value FROM site_settings WHERE key = ?`,
      [SETTING_KEY]
    );
    const showUrdu = rows.length === 0 ? true : rows[0].value !== "0" && rows[0].value !== "false";
    return NextResponse.json({ success: true, showUrdu });
  } catch (err: any) {
    return NextResponse.json({ success: true, showUrdu: true, error: err?.message });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSiteSettingsTable();
    const body = (await req.json()) as any;
    const showUrdu = Boolean(body?.showUrdu);
    const val = showUrdu ? "1" : "0";
    await execute(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES (?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP`,
      [SETTING_KEY, val, val]
    );
    return NextResponse.json({ success: true, showUrdu });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to update setting" },
      { status: 500 }
    );
  }
}
