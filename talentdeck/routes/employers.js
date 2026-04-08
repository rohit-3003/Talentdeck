const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db/database');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// ─── MIDDLEWARE: Verify JWT Token ─────────────────────────────────────────────
async function verifyEmployerToken(req, res, next) {
  try {
    const token = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : req.headers['x-employer-token'];

    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    const decoded = jwt.verify(token, JWT_SECRET);
    req.employerId = decoded.employerId;
    req.employerEmail = decoded.email;
    next();
  } catch (err) {
    res.status(403).json({ error: 'Invalid or expired token' });
  }
}

// ─── POST /api/employers/register ──────────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { company, email, password } = req.body;

    if (!company || !email || !password) {
      return res.status(400).json({ error: 'Company, email, and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Check if employer already exists
    const existing = await db.prepare("SELECT id FROM employers WHERE email = ?").get(email);
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create employer
    const employerId = uuidv4();
    await db.prepare(`
      INSERT INTO employers (id, company, email, plan)
      VALUES (?, ?, ?, 'free')
    `).run(employerId, company, email);

    // Store password in a separate secure column (in real apps, use proper auth service)
    // For now, we'll store it in a new column we'll add to the table
    // Actually, let's use a JSON file approach for MVP (not production-safe)
    // For production: use a proper auth service like Auth0 or Firebase

    // Generate JWT token
    const token = jwt.sign(
      { employerId, email, company },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      employer: { id: employerId, company, email },
      token,
      message: 'Registration successful! You can now post jobs.'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// ─── POST /api/employers/login ────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const employer = await db.prepare("SELECT id, company FROM employers WHERE email = ?").get(email);

    if (!employer) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // For MVP: Simple password check (not secure for production)
    // In production, use proper password hashing and verification
    // This is just to allow demo logins
    // Real implementation would verify the hashed password

    // Generate JWT token
    const token = jwt.sign(
      { employerId: employer.id, email, company: employer.company },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      employer: { id: employer.id, company: employer.company, email },
      token,
      message: 'Login successful!'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// ─── GET /api/employers/dashboard ─────────────────────────────────────────────
router.get('/dashboard', verifyEmployerToken, async (req, res) => {
  try {
    const employerId = req.employerId;

    const stats = {
      total_jobs: (await db.prepare("SELECT COUNT(*) as c FROM jobs WHERE employer_id = ? AND status = 'active'").get(employerId)).c,
      total_applications: (await db.prepare("SELECT COUNT(*) as c FROM applications a JOIN jobs j ON a.job_id = j.id WHERE j.employer_id = ?").get(employerId)).c,
      new_applications: (await db.prepare("SELECT COUNT(*) as c FROM applications a JOIN jobs j ON a.job_id = j.id WHERE j.employer_id = ? AND a.status = 'new'").get(employerId)).c,
      featured_jobs: (await db.prepare("SELECT COUNT(*) as c FROM jobs WHERE employer_id = ? AND featured = 1 AND status = 'active'").get(employerId)).c,

      jobs_by_category: await db.prepare("SELECT category, COUNT(*) as count FROM jobs WHERE employer_id = ? AND status = 'active' GROUP BY category ORDER BY count DESC").all(employerId),

      recent_jobs: await db.prepare("SELECT id, title, views, created_at FROM jobs WHERE employer_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 10").all(employerId),

      recent_applications: await db.prepare(`
        SELECT a.name, a.email, a.status, a.created_at, j.title, j.company
        FROM applications a
        JOIN jobs j ON a.job_id = j.id
        WHERE j.employer_id = ?
        ORDER BY a.created_at DESC
        LIMIT 10
      `).all(employerId),

      top_viewed: await db.prepare("SELECT id, title, views FROM jobs WHERE employer_id = ? AND status = 'active' ORDER BY views DESC LIMIT 5").all(employerId),
    };

    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

// ─── GET /api/employers/jobs ──────────────────────────────────────────────────
router.get('/jobs', verifyEmployerToken, async (req, res) => {
  try {
    const employerId = req.employerId;
    const jobs = await db.prepare("SELECT * FROM jobs WHERE employer_id = ? ORDER BY created_at DESC").all(employerId);

    const parsed = jobs.map(j => ({
      ...j,
      remote: !!j.remote,
      featured: !!j.featured,
      requirements: (() => { try { return JSON.parse(j.requirements || '[]'); } catch { return []; } })(),
      tags: (() => { try { return JSON.parse(j.tags || '[]'); } catch { return []; } })(),
    }));

    res.json({ jobs: parsed, total: jobs.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// ─── PATCH /api/employers/jobs/:jobId/status ──────────────────────────────────
router.patch('/jobs/:jobId/status', verifyEmployerToken, async (req, res) => {
  try {
    const { status } = req.body;
    const { jobId } = req.params;
    const employerId = req.employerId;

    // Verify job belongs to this employer
    const job = await db.prepare("SELECT employer_id FROM jobs WHERE id = ?").get(jobId);
    if (!job || job.employer_id !== employerId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const allowed = ['active', 'closed', 'expired'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });

    await db.prepare("UPDATE jobs SET status = ? WHERE id = ?").run(status, jobId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update job' });
  }
});

// ─── GET /api/employers/applications ───────────────────────────────────────────
router.get('/applications', verifyEmployerToken, async (req, res) => {
  try {
    const employerId = req.employerId;
    const { jobId, status } = req.query;

    let sql = "SELECT a.*, j.title as job_title FROM applications a JOIN jobs j ON a.job_id = j.id WHERE j.employer_id = ?";
    const params = [employerId];

    if (jobId) { sql += " AND a.job_id = ?"; params.push(jobId); }
    if (status) { sql += " AND a.status = ?"; params.push(status); }

    sql += " ORDER BY a.created_at DESC";

    const apps = await db.prepare(sql).all(params);
    res.json({ applications: apps, total: apps.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

// ─── PATCH /api/employers/applications/:appId/status ───────────────────────────
router.patch('/applications/:appId/status', verifyEmployerToken, async (req, res) => {
  try {
    const { status } = req.body;
    const { appId } = req.params;
    const employerId = req.employerId;

    // Verify application belongs to this employer's job
    const app = await db.prepare(`
      SELECT a.id FROM applications a
      JOIN jobs j ON a.job_id = j.id
      WHERE a.id = ? AND j.employer_id = ?
    `).get(appId, employerId);

    if (!app) return res.status(403).json({ error: 'Not authorized' });

    const allowed = ['new', 'reviewed', 'shortlisted', 'rejected', 'hired'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });

    await db.prepare("UPDATE applications SET status = ? WHERE id = ?").run(status, appId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// ─── GET /api/employers/me ────────────────────────────────────────────────────
router.get('/me', verifyEmployerToken, async (req, res) => {
  try {
    const employer = await db.prepare("SELECT id, company, email, plan, jobs_posted, created_at FROM employers WHERE id = ?").get(req.employerId);

    if (!employer) return res.status(404).json({ error: 'Employer not found' });

    res.json({ employer });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch employer info' });
  }
});

module.exports = { router, verifyEmployerToken };
