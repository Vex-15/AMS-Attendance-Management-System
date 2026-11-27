import { Router } from 'express';
import { getDB } from '../db';
import { recordAudit } from '../audit';
import { asyncRoute, fail } from './helpers';

const router = Router();

router.post(
  '/login',
  asyncRoute(async (req, res) => {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return fail(res, 400, 'Email and password required');
    }

    // Users type emails with stray spaces and mixed case; match on the
    // normalized address so every seeded or admin-created account can sign in.
    const normalizedEmail = email.trim().toLowerCase();

    const db = getDB();
    const user = Array.from(db.users.values()).find(
      (candidate) =>
        candidate.email.trim().toLowerCase() === normalizedEmail &&
        candidate.password === password
    );

    if (!user) {
      recordAudit({
        action: 'auth.failed',
        summary: `Failed sign-in attempt for ${email}`,
        metadata: { email: email.slice(0, 120) },
      });
      return fail(res, 401, 'Invalid credentials');
    }

    recordAudit({
      action: 'auth.login',
      summary: `${user.name} signed in`,
      actorId: user.id,
      metadata: { role: user.role },
    });

    // Extra profile row for the role, so the client can scope its queries.
    let roleData = null;
    if (user.role === 'student') {
      roleData = Array.from(db.students.values()).find((student) => student.userId === user.id) ?? null;
    } else if (user.role === 'teacher') {
      roleData = Array.from(db.teachers.values()).find((teacher) => teacher.userId === user.id) ?? null;
    }

    res.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      roleData,
    });
  })
);

export default router;
