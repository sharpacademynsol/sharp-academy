import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Context } from 'hono';

export async function hashPassword(password: string): Promise<string> {
  const saltBytes = new Uint8Array(12);
  crypto.getRandomValues(saltBytes);
  const salt = Array.from(saltBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hashHex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `sha256:${salt}:${hashHex}`;
}

export async function verifyPassword(password: string, storedHash: string | null | undefined): Promise<boolean> {
  if (!storedHash) return false;
  if (storedHash.startsWith('sha256:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, expected] = parts;
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hashHex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    return hashHex === expected;
  }
  // Legacy / demo compatibility
  if (storedHash === 'student_temp_hash' || storedHash === '$2a$10$demo') {
    return password === 'student123';
  }
  return password === storedHash;
}

export function setStudentSessionCookie(c: Context, studentId: number) {
  setCookie(c, 'sharp_student_session', `student:${studentId}`, {
    path: '/',
    maxAge: 86400 * 14,
    httpOnly: true,
    sameSite: 'Lax',
  });
}

export function clearStudentSessionCookie(c: Context) {
  deleteCookie(c, 'sharp_student_session', { path: '/' });
}

export async function getSessionStudent(c: Context): Promise<any | null> {
  const db = c.env?.DB;
  if (!db) return null;
  const token = getCookie(c, 'sharp_student_session');
  if (!token) return null;

  if (token === 'student_demo_token') {
    return await db
      .prepare(`SELECT id, full_name, email, phone, city, avatar_url, role FROM users WHERE role = 'student' ORDER BY id ASC LIMIT 1`)
      .first();
  }

  if (token.startsWith('student:')) {
    const sid = Number(token.slice('student:'.length));
    if (Number.isFinite(sid) && sid > 0) {
      return await db
        .prepare(`SELECT id, full_name, email, phone, city, avatar_url, role FROM users WHERE id = ? AND is_active = 1`)
        .bind(sid)
        .first();
    }
  }

  return null;
}

export type CourseAccessLevel = 'full' | 'trial' | 'expired_trial' | 'rejected' | 'locked';

export interface CourseAccessState {
  accessLevel: CourseAccessLevel;
  registration: any | null;
  trialDaysLeft: number;
}

export async function getCourseAccessState(
  db: any,
  studentId: number,
  courseId: number | string
): Promise<CourseAccessState> {
  const { results } = await db
    .prepare(`
      SELECT r.*, b.course_id, b.name as batch_name, b.batch_code
      FROM registrations r
      JOIN batches b ON r.batch_id = b.id
      WHERE r.student_id = ? AND b.course_id = ?
      ORDER BY
        CASE r.status
          WHEN 'approved' THEN 1
          WHEN 'pending_verification' THEN 2
          WHEN 'trial' THEN 3
          WHEN 'pending' THEN 4
          ELSE 5
        END,
        r.id DESC
    `)
    .bind(studentId, courseId)
    .all();

  const regs = results || [];
  if (regs.length === 0) {
    return { accessLevel: 'locked', registration: null, trialDaysLeft: 0 };
  }

  const reg = regs[0];
  if (reg.status === 'approved') {
    return { accessLevel: 'full', registration: reg, trialDaysLeft: 0 };
  }

  if (reg.status === 'rejected') {
    return { accessLevel: 'rejected', registration: reg, trialDaysLeft: 0 };
  }

  if (reg.status === 'trial') {
    if (reg.trial_expires_at) {
      const msLeft = new Date(reg.trial_expires_at).getTime() - Date.now();
      const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
      if (msLeft <= 0) {
        return { accessLevel: 'expired_trial', registration: reg, trialDaysLeft: 0 };
      }
      return { accessLevel: 'trial', registration: reg, trialDaysLeft: daysLeft };
    }
    return { accessLevel: 'trial', registration: reg, trialDaysLeft: 7 };
  }

  // pending or pending_verification: grant limited preview while slip is being verified
  if (reg.status === 'pending_verification' || reg.status === 'pending') {
    return { accessLevel: 'trial', registration: reg, trialDaysLeft: 7 };
  }

  return { accessLevel: 'locked', registration: reg, trialDaysLeft: 0 };
}
