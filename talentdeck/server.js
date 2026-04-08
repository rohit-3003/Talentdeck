require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
const cron = require('node-cron');
const crypto = require('crypto');
const db = require('./db/database');
const { ready } = db;

// Auto-seed on first run
// Seed will run after the database is initialized.
require('./db/seed');

const app = express();
const PORT = process.env.PORT || 3000;
const APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'change-this-to-a-secure-random-string';
const JWT_SECRET = process.env.JWT_SECRET || 'change-this-to-a-secure-random-string-in-production';
const razorpay = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? require('razorpay')({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
}) : null;
const razorpayWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';

app.disable('x-powered-by');
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

function verifyAdmin(req, res, next) {
  const header = req.headers.authorization || req.query.token || req.headers['x-admin-token'];
  if (!header) return res.status(401).json({ error: 'Unauthorized' });
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : header.trim();
  if (token !== ADMIN_TOKEN) return res.status(403).json({ error: 'Forbidden' });
  next();
}

// ─── SECURITY & MIDDLEWARE ────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false })); // CSP off so fonts/CDN work
app.use(compression());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean) : '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    if (req.originalUrl === '/api/payments/webhook') req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ─── RATE LIMITING ────────────────────────────────────────────────────────────
const generalLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 300, message: { error: 'Too many requests, please slow down.' } });
const postLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: { error: 'Too many posts, please try again later.' } });

app.use('/api', generalLimiter);
app.use('/api/jobs', (req, res, next) => { if (req.method === 'POST') return postLimiter(req, res, next); next(); });
app.use('/api/applications', (req, res, next) => { if (req.method === 'POST') return postLimiter(req, res, next); next(); });

// ─── STATIC FILES ─────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// Resume file serving (protected)
app.use('/resumes', (req, res, next) => {
  // In production, add auth check here
  next();
}, express.static(path.join(__dirname, 'data/resumes')));

// ─── API ROUTES ───────────────────────────────────────────────────────────────
const { router: employersRouter, verifyEmployerToken } = require('./routes/employers');
app.use('/api/employers', employersRouter);
app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/applications', require('./routes/applications'));

app.post('/api/payments/webhook', async (req, res) => {
  if (!razorpay || !razorpayWebhookSecret) return res.status(404).send('Webhook not configured');

  const secret = razorpayWebhookSecret;
  const expectedSignature = crypto.createHmac('sha256', secret).update(JSON.stringify(req.body)).digest('hex');

  if (req.headers['x-razorpay-signature'] !== expectedSignature) {
    console.error('Razorpay webhook signature verification failed');
    return res.status(400).send('Webhook signature verification failed');
  }

  const event = req.body.event;
  if (event === 'payment.captured') {
    const paymentEntity = req.body.payload.payment.entity;
    const jobId = paymentEntity.notes?.job_id;
    if (jobId) {
      await db.prepare('UPDATE jobs SET featured = 1, razorpay_payment_id = ? WHERE id = ?').run(paymentEntity.id, jobId);
      console.log(`Razorpay payment captured for job ${jobId}`);
    }
  }

  res.json({ received: true });
});

// ─── ADMIN API ────────────────────────────────────────────────────────────────
app.get('/api/admin/dashboard', verifyAdmin, async (req, res) => {
  try {
    const stats = {
      total_jobs: (await db.prepare("SELECT COUNT(*) as c FROM jobs WHERE status='active'").get()).c,
      total_applications: (await db.prepare("SELECT COUNT(*) as c FROM applications").get()).c,
      new_applications: (await db.prepare("SELECT COUNT(*) as c FROM applications WHERE status='new'").get()).c,
      featured_jobs: (await db.prepare("SELECT COUNT(*) as c FROM jobs WHERE featured=1 AND status='active'").get()).c,
      jobs_by_category: await db.prepare("SELECT category, COUNT(*) as count FROM jobs WHERE status='active' GROUP BY category ORDER BY count DESC").all(),
      jobs_by_type: await db.prepare("SELECT type, COUNT(*) as count FROM jobs WHERE status='active' GROUP BY type").all(),
      recent_jobs: await db.prepare("SELECT id, title, company, views, created_at FROM jobs WHERE status='active' ORDER BY created_at DESC LIMIT 10").all(),
      recent_applications: await db.prepare("SELECT a.name, a.email, a.status, a.created_at, j.title, j.company FROM applications a JOIN jobs j ON a.job_id=j.id ORDER BY a.created_at DESC LIMIT 10").all(),
      top_viewed: await db.prepare("SELECT id, title, company, views FROM jobs WHERE status='active' ORDER BY views DESC LIMIT 5").all(),
    };
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

// ─── CRON: expire old jobs ────────────────────────────────────────────────────
cron.schedule('0 2 * * *', async () => {
  await db.prepare("UPDATE jobs SET status='expired' WHERE expires_at < datetime('now') AND status='active'").run();
  console.log('🕐 Expired old jobs if any exist');
});

// ─── HEALTH CHECK ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' });
});

// ─── SPA FALLBACK ─────────────────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── ERROR HANDLER ────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

ready
  .then(() => {
    require('./db/seed');
    app.listen(PORT, () => {
      console.log(`\n🚀 TalentDeck running on http://localhost:${PORT}`);
      console.log(`📊 Admin dashboard: http://localhost:${PORT}/admin`);
      console.log(`🔌 API: http://localhost:${PORT}/api/jobs\n`);
    });
  })
  .catch((err) => {
    console.error('Failed to start TalentDeck:', err);
    process.exit(1);
  });

module.exports = app;
