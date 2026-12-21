import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const regId = Number(body.reg_id);
    const action = String(body.action || "");
    const remarks = String(body.admin_remarks || "").trim();
    const trialDays = Math.max(1, Number(body.trial_days || 7));

    if (!regId || !["approve", "trial", "reject"].includes(action)) {
      return NextResponse.json({ error: "Valid reg_id and action are required" }, { status: 400 });
    }

    if (action === "approve") {
      await execute(
        `UPDATE registrations
         SET status = 'approved', enrollment_type = 'full', approved_at = CURRENT_TIMESTAMP,
             approved_by = 'admin', admin_remarks = COALESCE(NULLIF(?, ''), admin_remarks),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [remarks, regId]
      );
      await execute(`UPDATE fee_invoices SET status = 'paid' WHERE registration_id = ?`, [regId]);
      const invs = await query<{ id: number }>(`SELECT id FROM fee_invoices WHERE registration_id = ?`, [regId]);
      for (const inv of invs) {
        await execute(`UPDATE payment_transactions SET status = 'verified' WHERE invoice_id = ?`, [inv.id]);
      }
    } else if (action === "trial") {
      const expiresAt = new Date(Date.now() + trialDays * 86400 * 1000).toISOString();
      await execute(
        `UPDATE registrations
         SET status = 'trial', enrollment_type = 'trial', trial_expires_at = ?,
             admin_remarks = COALESCE(NULLIF(?, ''), admin_remarks),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [expiresAt, remarks, regId]
      );
    } else if (action === "reject") {
      await execute(
        `UPDATE registrations
         SET status = 'rejected', admin_remarks = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [remarks || "Fee slip could not be verified. Please re-upload a clear receipt.", regId]
      );
      const invs = await query<{ id: number }>(`SELECT id FROM fee_invoices WHERE registration_id = ?`, [regId]);
      for (const inv of invs) {
        await execute(`UPDATE payment_transactions SET status = 'rejected' WHERE invoice_id = ?`, [inv.id]);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[API Registrations PATCH Error]", err);
    return NextResponse.json({ error: err.message || "Failed to update registration" }, { status: 500 });
  }
}
