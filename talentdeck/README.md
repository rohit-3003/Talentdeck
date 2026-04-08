# 🚀 TalentDeck — Production Multi-Employer Job Board

A full-stack job board with real-time job data, **multi-employer support**, JWT authentication, resume uploads, application tracking, and employer dashboards.

---

## ✨ Features

| Feature | Details |
|---|---|
| 🏢 **Multi-Employer** | Unlimited employers can register and manage jobs independently |
| 🔐 **JWT Authentication** | Secure employer login with 7-day token expiration |
| 📝 **Job Posting** | Employers post jobs instantly — stored in SQLite with employer_id |
| 📨 **Applications** | Candidates apply with resume upload (PDF/DOCX) |
| 📊 **Employer Dashboard** | Dashboard with stats, recent jobs & applications (employer-specific) |
| 🔍 **Filters** | Search, category, type, location, remote toggle |
| 💾 **Save Jobs** | Candidates save favorite jobs (localStorage) |
| 🔒 **Security** | Helmet, CORS, rate limiting, input validation, bcrypt password hashing |
| 🔄 **Real-time Jobs** | Fetches live remote jobs from Remotive API (free, no key needed) |
| ♻️ **Auto Expiry** | Listings expires after 30 days automatically |

---

## 🛠 Tech Stack

- **Backend**: Node.js + Express.js
- **Database**: SQLite (via sql.js) — zero config, file-based
- **Authentication**: JWT (HS256) + bcryptjs password hashing
- **External Jobs**: [Remotive API](https://remotive.com/api/remote-jobs) — free, no auth
- **File Uploads**: Multer (resumes stored locally)
- **Scheduler**: node-cron for job expiration
- **Payments**: Razorpay-ready (configure in .env)
- **Frontend**: Vanilla HTML/CSS/JS (zero dependencies, fast)

---

## ⚡ Quick Start (Local)

```bash
# If you are in the parent repository root:
cd talentdeck

# 1. Install dependencies
npm install

# 2. Copy env file
cp .env.example .env

# 3. Update environment settings
# - Set APP_URL to your app URL for Razorpay redirects and email resume links
# - Set ADMIN_TOKEN to a strong secret before production

# 4. Start the server (seeds DB automatically)
npm start

# Or with hot reload:
npm run dev
```

Open http://localhost:3000

---

## � Multi-Employer System

### Employer Registration & Login

**Register a new employer account:**
1. Click **"+ Hire Now"** button
2. Click **"Create one →"** to register
3. Enter company name, email, and password
4. Account created — start posting jobs immediately!

**Login to existing account:**
1. Click **"+ Hire Now"** (or your company name if logged in)
2. Enter email and password
3. Click **"Login →"**

### Employer Features

- **Job Dashboard**: View analytics on posted jobs
  - Total jobs posted
  - Applications received
  - New applications
  - Job views and clicks
  
- **Job Management**: 
  - Post unlimited jobs
  - View only YOUR jobs (not all system jobs)
  - Track applications per job
  - Update applicant status
  
- **Data Isolation**: Each employer sees ONLY their own data
  - Your jobs are linked to your employer_id
  - Your applications are from YOUR jobs only
  - No access to other employers' data

### JWT Authentication

- **Token Expiration**: 7 days from issue
- **Token Storage**: Stored in browser localStorage as `td_employer_token`
- **Authorization Header**: All employer API calls include `Authorization: Bearer {token}`
- **Algorithm**: HS256 with JWT_SECRET from environment

### Password Security

- Passwords hashed with bcryptjs (10 rounds)
- Passwords never stored in plain text
- Passwords never transmitted in responses

---

## 🌐 Deploy to Render (Free — Recommended)

1. Push this folder to a GitHub repo
2. Go to [render.com](https://render.com) → New → Web Service
3. Connect your GitHub repo
4. Set the root directory to `talentdeck/talentdeck`
5. Set build command: `npm install`
6. Set start command: `npm start`
7. Add environment variables from `.env.example`
   - Add `JWT_SECRET=your-super-secret-key`
8. Deploy — your app is live in ~2 minutes!

> **Persistent disk**: In Render, add a Disk at `/data` (free tier) so SQLite data survives restarts.

---

## 🚀 Deploy to Railway

```bash
npm install -g @railway/cli
railway login
railway init
railway up
```

---

## 🐳 Deploy with Docker

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

```bash
docker build -t talentdeck .
docker run -p 3000:3000 -v $(pwd)/data:/app/data talentdeck
```

---

## ⚙️ Environment Variables

### Required for Employer Features
```bash
JWT_SECRET=your-very-long-random-secret-key-change-this-in-production
```

### Optional (has defaults)
```bash
PORT=3000                              # Server port
NODE_ENV=development                   # development or production
RAZORPAY_KEY_ID=rzp_test_...           # Razorpay payments (optional)
RAZORPAY_KEY_SECRET=your_secret        # Razorpay secret (optional)
RAZORPAY_WEBHOOK_SECRET=whsec_...      # Razorpay webhook (optional)
FEATURED_LISTING_PRICE=4900            # Featured listing price in rupees
APP_URL=http://localhost:3000          # Used for Razorpay redirects
```

---

## 💰 Monetization Options

### 1. Featured Job Listings (Razorpay)
Add to `.env`:
```
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=your_secret
RAZORPAY_WEBHOOK_SECRET=whsec_...
FEATURED_LISTING_PRICE=4900
APP_URL=https://your-app-url.com
```
Charge ₹4900 for featured placement (shown at top, highlighted border).

Razorpay checkout is handled via `/api/payments/webhook` to automatically mark featured listings paid after successful payment.

### 2. Resume Database Access
Charge employers monthly for access to applications & candidate profiles.

### 3. Job Alert Emails
Build an email subscription system — charge employers for direct access.

### 4. Pricing Tiers
| Plan | Price | Features |
|------|-------|---------|
| Free | $0 | 1-5 active listings per month, standard placement |
| Pro | $49/mo | 20 listings/month, featured placement, priority support |
| Business | $149/mo | Unlimited listings, priority support, dedicated manager |

---

## 📡 API Reference

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/employers/register` | Register new employer |
| POST | `/api/employers/login` | Login and get JWT token |
| GET | `/api/employers/me` | Get current employer profile |

### Employer Endpoints (require JWT token)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/employers/dashboard` | Get employer dashboard stats |
| GET | `/api/employers/jobs` | List this employer's jobs |
| GET | `/api/employers/applications` | List applications to this employer's jobs |
| PATCH | `/api/employers/applications/:id/status` | Update application status |

### Jobs
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/jobs` | List jobs (with filters) |
| GET | `/api/jobs/:id` | Get single job |
| POST | `/api/jobs` | Create job listing (requires JWT token) |
| PUT | `/api/jobs/:id` | Update job |
| DELETE | `/api/jobs/:id` | Close/remove job |
| GET | `/api/jobs/stats` | Platform statistics |

#### Query params for GET /api/jobs:
- `search` — keyword search
- `category` — filter by category
- `type` — Full-time / Part-time / Contract / Internship
- `remote=1` — remote jobs only
- `location` — location string
- `page` — page number (default 1)
- `limit` — results per page (default 12, max 50)
- `sort` — newest / featured / views

### Applications
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/applications` | Submit application (multipart/form-data) |
| GET | `/api/applications?job_id=X` | Get applications for a job |
| PATCH | `/api/applications/:id/status` | Update application status |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/dashboard` | Full analytics dashboard |
| GET | `/api/health` | Health check |

---

## 🔧 Production Checklist

- [ ] Set `NODE_ENV=production` in environment
- [ ] Set a strong `ADMIN_TOKEN`
- [ ] Configure `ALLOWED_ORIGINS` to your domain
- [ ] Add Razorpay keys for paid listings
- [ ] Set up SMTP for email notifications
- [ ] Configure a persistent disk for SQLite (Render/Railway)
- [ ] Add a custom domain + SSL (automatic on Render/Railway)
- [ ] Set up uptime monitoring (UptimeRobot — free)
- [ ] Back up the `data/talentdeck.db` file regularly

---

## 📁 Project Structure

```
talentdeck/
├── server.js          # Express server + middleware + cron
├── package.json
├── .env.example       # Environment variables template
├── db/
│   ├── database.js    # SQLite schema + connection
│   └── seed.js        # Seed data (16 sample jobs)
├── routes/
│   ├── jobs.js        # Job CRUD + Remotive API integration
│   └── applications.js # Application submission + file upload
├── public/
│   └── index.html     # Complete frontend (HTML/CSS/JS)
└── data/              # Auto-created
    ├── talentdeck.db  # SQLite database
    └── resumes/       # Uploaded resume files
```

---

## 🔮 Roadmap

- [ ] Email notifications to employers on new application
- [ ] Razorpay checkout for featured listings
- [ ] Employer account system with JWT auth
- [ ] Job alert subscriptions (weekly digest)
- [ ] Company profile pages
- [ ] Advanced search with Elasticsearch
- [ ] Indeed / LinkedIn job import

---

Built with ❤️.
