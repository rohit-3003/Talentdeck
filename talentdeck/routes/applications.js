const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');
const db = require('../db/database');

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = parseInt(process.env.SMTP_PORT, 10) || 587;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const FROM_EMAIL = process.env.FROM_EMAIL || SMTP_USER || 'noreply@talentdeck.com';
const APP_URL = process.env.APP_URL || 'http://localhost:3000';

const mailTransporter = SMTP_HOST && SMTP_USER && SMTP_PASS ? nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_PORT === 465,
  auth: { user: SMTP_USER, pass: SMTP_PASS },
}) : null;

async function sendApplicationNotification({ to, job, applicant, resumeFilename }) {
  if (!mailTransporter || !to) return;
  const resumeUrl = resumeFilename ? `${APP_URL}/resumes/${resumeFilename}` : 'No resume provided.';
  const subject = `New application for ${job?.title || 'your job listing'}`;
  const text = `New application received for ${job?.title || 'a job'} at ${job?.company || 'your company'}.

Applicant:
Name: ${applicant.name}
Email: ${applicant.email}
Phone: ${applicant.phone || 'N/A'}
LinkedIn: ${applicant.linkedin || 'N/A'}
Portfolio: ${applicant.portfolio || 'N/A'}
Cover Letter:
${applicant.cover_letter || 'N/A'}

Resume: ${resumeUrl}
`;
  const html = `
    <h2>New application for ${job?.title || 'your job listing'}</h2>
    <p><strong>Company:</strong> ${job?.company || 'N/A'}</p>
    <p><strong>Name:</strong> ${applicant.name}</p>
    <p><strong>Email:</strong> ${applicant.email}</p>
    <p><strong>Phone:</strong> ${applicant.phone || 'N/A'}</p>
    <p><strong>LinkedIn:</strong> ${applicant.linkedin || 'N/A'}</p>
    <p><strong>Portfolio:</strong> ${applicant.portfolio || 'N/A'}</p>
    <p><strong>Resume:</strong> <a href="${resumeUrl}">${resumeUrl}</a></p>
    <h3>Cover Letter</h3>
    <p>${applicant.cover_letter ? applicant.cover_letter.replace(/\n/g, '<br>') : 'N/A'}</p>
  `;

  await mailTransporter.sendMail({
    from: FROM_EMAIL,
    to,
    subject,
    text,
    html,
  });
}

// ─── MULTER SETUP ─────────────────────────────────────────────────────────────
const uploadDir = path.join(__dirname, '../data/resumes');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname)}`),
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx'];
    if (allowed.includes(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('Only PDF and Word documents allowed'));
  },
});

// ─── POST /api/applications ───────────────────────────────────────────────────
router.post('/', upload.single('resume'), async (req, res) => {
  try {
    const { job_id, name, email, phone, linkedin, portfolio, cover_letter } = req.body;
    if (!job_id || !name || !email) return res.status(400).json({ error: 'job_id, name, and email are required' });

    // Validate email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Invalid email address' });

    // Check for duplicate application
    const dupe = await db.prepare("SELECT id FROM applications WHERE job_id = ? AND email = ?").get(job_id, email);
    if (dupe) return res.status(409).json({ error: 'You have already applied to this job' });

    const id = uuidv4();
    const resumeFilename = req.file?.filename || '';
    await db.prepare(`
      INSERT INTO applications (id, job_id, name, email, phone, linkedin, portfolio, cover_letter, resume_path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, job_id, name, email, phone || '', linkedin || '', portfolio || '', cover_letter || '', resumeFilename);

    const job = await db.prepare('SELECT title, company, employer_email FROM jobs WHERE id = ?').get(job_id);
    const notifyEmail = (req.body.employer_email || job?.employer_email || FROM_EMAIL).trim();
    if (mailTransporter && notifyEmail) {
      try {
        await sendApplicationNotification({
          to: notifyEmail,
          job,
          applicant: { name, email, phone, linkedin, portfolio, cover_letter },
          resumeFilename,
        });
      } catch (emailErr) {
        console.error('Application notification failed:', emailErr.message || emailErr);
      }
    }

    res.status(201).json({ success: true, application_id: id, message: 'Application submitted successfully!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to submit application' });
  }
});

// ─── GET /api/applications (employer view — filter by job_id) ─────────────────
router.get('/', async (req, res) => {
  try {
    const { job_id, status } = req.query;
    let sql = "SELECT a.*, j.title as job_title, j.company FROM applications a JOIN jobs j ON a.job_id = j.id WHERE 1=1";
    const params = [];
    if (job_id) { sql += " AND a.job_id = ?"; params.push(job_id); }
    if (status) { sql += " AND a.status = ?"; params.push(status); }
    sql += " ORDER BY a.created_at DESC";
    const apps = await db.prepare(sql).all(params);
    res.json({ applications: apps, total: apps.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

// ─── GET /api/applications/job/:jobId ─────────────────────────────────────────
router.get('/job/:jobId', async (req, res) => {
  try {
    const apps = await db.prepare("SELECT * FROM applications WHERE job_id = ? ORDER BY created_at DESC").all(req.params.jobId);
    res.json({ applications: apps, total: apps.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

// ─── PATCH /api/applications/:id/status ──────────────────────────────────────
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['new', 'reviewed', 'shortlisted', 'rejected', 'hired'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });
    await db.prepare("UPDATE applications SET status = ? WHERE id = ?").run(status, req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update status' });
  }
});

module.exports = router;
