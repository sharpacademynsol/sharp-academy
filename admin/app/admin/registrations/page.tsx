import { query } from "@/lib/db";
import RegistrationsClient from "./RegistrationsClient";

export const dynamic = "force-dynamic";

export default async function RegistrationsPage() {
  const registrations = await query(`
    SELECT r.*, u.full_name, u.email, u.phone, u.city,
           c.title as course_title, c.code as course_code, b.name as batch_name, b.batch_code,
           (SELECT pt.slip_attachment_url FROM payment_transactions pt JOIN fee_invoices fi ON pt.invoice_id = fi.id WHERE fi.registration_id = r.id ORDER BY pt.id DESC LIMIT 1) as slip_url,
           (SELECT pt.payment_method FROM payment_transactions pt JOIN fee_invoices fi ON pt.invoice_id = fi.id WHERE fi.registration_id = r.id ORDER BY pt.id DESC LIMIT 1) as payment_method,
           (SELECT pt.transaction_ref FROM payment_transactions pt JOIN fee_invoices fi ON pt.invoice_id = fi.id WHERE fi.registration_id = r.id ORDER BY pt.id DESC LIMIT 1) as transaction_ref,
           (SELECT pt.status FROM payment_transactions pt JOIN fee_invoices fi ON pt.invoice_id = fi.id WHERE fi.registration_id = r.id ORDER BY pt.id DESC LIMIT 1) as payment_status,
           (SELECT pt.created_at FROM payment_transactions pt JOIN fee_invoices fi ON pt.invoice_id = fi.id WHERE fi.registration_id = r.id ORDER BY pt.id DESC LIMIT 1) as slip_uploaded_at
    FROM registrations r
    JOIN users u ON r.student_id = u.id
    JOIN batches b ON r.batch_id = b.id
    JOIN courses c ON b.course_id = c.id
    ORDER BY r.id DESC
  `);

  return (
    <RegistrationsClient initialRegistrations={Array.isArray(registrations) ? registrations : []} />
  );
}
