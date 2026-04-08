const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const crypto = require('crypto');
const db = require('../db/database');
const razorpay = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? require('razorpay')({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
}) : null;

// Employer auth middleware
const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

function verifyEmployerTokenOptional(req, res, next) {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : req.headers['x-employer-token'];

  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.employerId = decoded.employerId;
      req.employerEmail = decoded.email;
    } catch (err) {
      // Token invalid, continue as guest
    }
  }
  next();
}

const FEATURED_LISTING_PRICE = parseInt(process.env.FEATURED_LISTING_PRICE, 10) || 4900;
const STANDARD_LISTING_PRICE = parseInt(process.env.STANDARD_LISTING_PRICE, 10) || 0;
const APP_URL = process.env.APP_URL || 'http://localhost:3000';

// ─── CACHE for external API calls ────────────────────────────────────────────
let externalCache = { data: [], fetchedAt: 0 };
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes

// ─── FETCH REMOTE JOBS (Remotive API — free, no key needed) ──────────────────
async function fetchRemotiveJobs() {
  try {
    const now = Date.now();
    if (externalCache.data.length && now - externalCache.fetchedAt < CACHE_TTL) {
      return externalCache.data;
    }
    const res = await axios.get('https://remotive.com/api/remote-jobs?limit=40', { timeout: 8000 });
    const mapped = (res.data.jobs || []).map(j => ({
      id: 'ext_' + j.id,
      source: 'remotive',
      title: j.title,
      company: j.company_name,
      category: mapCategory(j.category),
      type: mapType(j.job_type),
      location: j.candidate_required_location || 'Remote',
      salary: j.salary || 'Competitive',
      remote: 1,
      featured: 0,
      description: stripHtml(j.description).slice(0, 1500),
      requirements: JSON.stringify(extractRequirements(j.description)),
      apply_url: j.url,
      logo_url: j.company_logo || '',
      tags: JSON.stringify((j.tags || []).slice(0, 5)),
      views: 0,
      created_at: j.publication_date || new Date().toISOString(),
      status: 'active',
    }));
    externalCache = { data: mapped, fetchedAt: now };
    return mapped;
  } catch (err) {
    console.error('Remotive fetch error:', err.message);
    return externalCache.data; // return stale cache on error
  }
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function stripHtml(html) {
  return (html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function mapCategory(cat) {
  const map = {
    'software dev': 'Engineering', 'devops / sysadmin': 'Engineering',
    'design': 'Design', 'product': 'Product', 'marketing': 'Marketing',
    'sales': 'Sales', 'customer service': 'Customer Success',
    'finance / legal': 'Finance', 'hr': 'HR & Talent',
    'data': 'Data Science', 'writing': 'Marketing',
  };
  const lower = (cat || '').toLowerCase();
  for (const [k, v] of Object.entries(map)) if (lower.includes(k)) return v;
  return 'Engineering';
}

function mapType(t) {
  const map = { 'full_time': 'Full-time', 'part_time': 'Part-time', 'contract': 'Contract', 'internship': 'Internship' };
  return map[t] || 'Full-time';
}

function extractRequirements(html) {
  const text = stripHtml(html);
  const sentences = text.split(/[.•\n]/).map(s => s.trim()).filter(s => s.length > 20 && s.length < 120);
  const req_keywords = ['experience', 'years', 'proficien', 'knowledge', 'familiar', 'degree', 'skill', 'understand', 'ability'];
  return sentences.filter(s => req_keywords.some(k => s.toLowerCase().includes(k))).slice(0, 6);
}

function buildFilters(query) {
  const conditions = ["j.status = 'active'"];
  const params = [];
  if (query.search) { conditions.push("(j.title LIKE ? OR j.company LIKE ? OR j.description LIKE ?)"); const s = `%${query.search}%`; params.push(s, s, s); }
  if (query.category) { conditions.push("j.category = ?"); params.push(query.category); }
  if (query.type) { conditions.push("j.type = ?"); params.push(query.type); }
  if (query.remote === '1') { conditions.push("j.remote = 1"); }
  if (query.location) { conditions.push("j.location LIKE ?"); params.push(`%${query.location}%`); }
  return { where: conditions.join(' AND '), params };
}

// ─── GET /api/jobs ────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { where, params } = buildFilters(req.query);
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 12);
    const offset = (page - 1) * limit;
    const sort = req.query.sort === 'salary' ? 'j.salary DESC' : req.query.sort === 'views' ? 'j.views DESC' : 'j.featured DESC, j.created_at DESC';

    // Get local jobs
    const localJobs = await db.prepare(`SELECT * FROM jobs j WHERE ${where} ORDER BY ${sort} LIMIT ? OFFSET ?`).all([...params, limit + 40, 0]);
    const localTotal = (await db.prepare(`SELECT COUNT(*) as c FROM jobs j WHERE ${where}`).get(params)).c;

    // Merge with external jobs if no specific filters that don't apply to external
    let externalJobs = [];
    if (!req.query.location || req.query.location.toLowerCase().includes('remote')) {
      externalJobs = await fetchRemotiveJobs();
      // apply search/category filter to external jobs
      if (req.query.search) {
        const s = req.query.search.toLowerCase();
        externalJobs = externalJobs.filter(j => j.title.toLowerCase().includes(s) || j.company.toLowerCase().includes(s));
      }
      if (req.query.category) externalJobs = externalJobs.filter(j => j.category === req.query.category);
      if (req.query.type) externalJobs = externalJobs.filter(j => j.type === req.query.type);
    }

    // Merge: local featured first, then mix
    const localIds = new Set(localJobs.map(j => j.id));
    const merged = [...localJobs, ...externalJobs.filter(j => !localIds.has(j.id))];
    const total = merged.length;
    const paginated = merged.slice(offset, offset + limit);

    // Parse JSON fields
    const jobs = paginated.map(j => ({
      ...j,
      remote: !!j.remote,
      featured: !!j.featured,
      requirements: (() => { try { return JSON.parse(j.requirements || '[]'); } catch { return []; } })(),
      tags: (() => { try { return JSON.parse(j.tags || '[]'); } catch { return []; } })(),
    }));

    res.json({ jobs, total, page, pages: Math.ceil(total / limit), limit });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// ─── GET /api/jobs/stats ──────────────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const localCount = (await db.prepare("SELECT COUNT(*) as c FROM jobs WHERE status='active'").get()).c;
    const external = await fetchRemotiveJobs();
    const categories = await db.prepare("SELECT category, COUNT(*) as count FROM jobs WHERE status='active' GROUP BY category ORDER BY count DESC").all();
    const recentApps = (await db.prepare("SELECT COUNT(*) as c FROM applications WHERE created_at > datetime('now', '-7 days')").get()).c;
    res.json({ total_jobs: localCount + external.length, local_jobs: localCount, external_jobs: external.length, categories, applications_this_week: recentApps });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// ─── GET /api/jobs/:id ────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let job;

    if (id.startsWith('ext_')) {
      const external = await fetchRemotiveJobs();
      job = external.find(j => j.id === id);
    } else {
      job = await db.prepare("SELECT * FROM jobs WHERE id = ?").get(id);
      if (job) {
        // increment views
        await db.prepare("UPDATE jobs SET views = views + 1 WHERE id = ?").run(id);
        await db.prepare("INSERT INTO job_views (id, job_id, ip) VALUES (?, ?, ?)").run(uuidv4(), id, req.ip);
      }
    }

    if (!job) return res.status(404).json({ error: 'Job not found' });

    res.json({
      ...job,
      remote: !!job.remote,
      featured: !!job.featured,
      requirements: (() => { try { return JSON.parse(job.requirements || '[]'); } catch { return []; } })(),
      tags: (() => { try { return JSON.parse(job.tags || '[]'); } catch { return []; } })(),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch job' });
  }
});

// ─── POST /api/jobs ───────────────────────────────────────────────────────────
router.post('/', verifyEmployerTokenOptional, async (req, res) => {
  try {
    if (!req.employerId) {
      return res.status(401).json({ error: 'Employer login required to post jobs. Sign up or log in first.' });
    }

    const { title, company, category, type, location, salary, remote, featured, description, requirements, apply_url, company_url, tags, employer_email } = req.body;
    if (!title || !company || !category || !location || !description) {
      return res.status(400).json({ error: 'Missing required fields: title, company, category, location, description' });
    }

    const wantsFeatured = !!featured;
    if (wantsFeatured && !razorpay) {
      return res.status(503).json({ error: 'Razorpay payment is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable featured listings.' });
    }

    const id = uuidv4();
    const featuredValue = wantsFeatured && stripe ? 0 : (wantsFeatured ? 1 : 0);
    await db.prepare(`
      INSERT INTO jobs (id, employer_id, source, title, company, category, type, location, salary, remote, featured, description, requirements, apply_url, company_url, tags, employer_email, status)
      VALUES (?, ?, 'local', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
    `).run(
      id, req.employerId, title, company, category, type || 'Full-time', location,
      salary || 'Competitive', remote ? 1 : 0, featuredValue,
      description, JSON.stringify(Array.isArray(requirements) ? requirements : (requirements || '').split('\n').filter(Boolean)),
      apply_url || '', company_url || '',
      JSON.stringify(Array.isArray(tags) ? tags : []),
      employer_email || req.employerEmail || ''
    );

    const job = await db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
    if (wantsFeatured && razorpay) {
      const order = await razorpay.orders.create({
        amount: FEATURED_LISTING_PRICE * 100, // Razorpay expects amount in paisa (INR)
        currency: 'INR',
        receipt: `job_${id}`,
        notes: {
          job_id: id,
          featured: '1',
          employer_id: req.employerId
        }
      });
      await db.prepare('UPDATE jobs SET razorpay_payment_id = ? WHERE id = ?').run(order.id, id);
      return res.status(201).json({
        success: true,
        job: { ...job, remote: !!job.remote, featured: !!job.featured },
        pendingPayment: true,
        razorpayOrder: {
          id: order.id,
          amount: order.amount,
          currency: order.currency,
          key: process.env.RAZORPAY_KEY_ID
        }
      });
    }

    res.status(201).json({ success: true, job: { ...job, remote: !!job.remote, featured: !!job.featured } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create job' });
  }
});

// ─── PUT /api/jobs/:id ────────────────────────────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, company, category, type, location, salary, remote, featured, description, requirements, apply_url, status } = req.body;
    const existing = await db.prepare("SELECT id FROM jobs WHERE id = ?").get(id);
    if (!existing) return res.status(404).json({ error: 'Job not found' });
    await db.prepare(`UPDATE jobs SET title=?, company=?, category=?, type=?, location=?, salary=?, remote=?, featured=?, description=?, requirements=?, apply_url=?, status=? WHERE id=?`)
      .run(title, company, category, type, location, salary, remote ? 1 : 0, featured ? 1 : 0, description, JSON.stringify(requirements || []), apply_url || '', status || 'active', id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update job' });
  }
});

// ─── POST /api/jobs/verify-payment ────────────────────────────────────────────
router.post('/verify-payment', async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    // Verify payment signature
    const sign = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSign = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(sign.toString())
      .digest('hex');

    if (razorpay_signature === expectedSign) {
      // Get job_id from order
      const order = await razorpay.orders.fetch(razorpay_order_id);
      const jobId = order.notes?.job_id;

      if (jobId) {
        await db.prepare('UPDATE jobs SET featured = 1 WHERE id = ?').run(jobId);
        console.log(`Payment verified for job ${jobId}`);
        return res.json({ success: true, message: 'Payment verified successfully' });
      }
    }

    res.status(400).json({ error: 'Payment verification failed' });
  } catch (err) {
    console.error('Payment verification error:', err);
    res.status(500).json({ error: 'Payment verification failed' });
  }
});

module.exports = router;
