# TalentDeck Multi-Employer System

## Overview
TalentDeck has been successfully upgraded to a **multi-employer platform** with JWT-based authentication. Each employer can now:
- Register their own account
- Post jobs to their own listings
- View their employer dashboard with analytics
- Manage their job postings
- Track applications to their jobs
- Accept and reject candidates

---

## Quick Start

### 1. **Register as an Employer**
Navigate to http://localhost:3000 and click **"+ Hire Now"** in the navbar.

In the login modal:
- Click **"Create one →"** to switch to registration
- Enter company name, email, password
- Click **"Create Account →"**

**Example credentials for testing:**
```
Company: TechCorp
Email: admin@techcorp.com
Password: SecurePass123
```

### 2. **Login to Employer Account**
- Go to http://localhost:3000
- Click **"+ Hire Now"** → **Dashboard**
- Enter your email and password
- Click **"Login →"**

### 3. **Post a Job**
Once logged in:
- Click **"+ Post Job"** in the navbar (now shows your company name)
- Fill in job details:
  - Job Title
  - Company Name (auto-filled from your account)
  - Category (Engineering, Design, etc.)
  - Job Type (Full-time, Part-time, etc.)
  - Location
  - Salary (optional)
  - Remote toggle
  - Description
  - Requirements (one per line)
  - Apply URL (where candidates submit applications)
- Click **"Publish Job →"**

### 4. **View Your Dashboard**
- Click your company name in navbar → **📊 Dashboard**
- View statistics:
  - Number of jobs posted
  - Total applications received
  - New applications (unread)
  - Featured jobs
- See recent job postings and applications

### 5. **Logout**
- Click your company name in navbar → **🚪 Logout**
- You'll be redirected to the homepage

---

## API Endpoints (For Developers)

### Authentication Endpoints

#### **Register New Employer**
```
POST /api/employers/register
Content-Type: application/json

{
  "company": "Your Company",
  "email": "employer@company.com",
  "password": "securepassword"
}

Response:
{
  "success": true,
  "employer": {
    "id": "uuid",
    "company": "Your Company",
    "email": "employer@company.com"
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

#### **Login**
```
POST /api/employers/login
Content-Type: application/json

{
  "email": "employer@company.com",
  "password": "securepassword"
}

Response:
{
  "success": true,
  "employer": { ... },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

#### **Get Employer Profile**
```
GET /api/employers/me
Authorization: Bearer {token}

Response:
{
  "employer": {
    "id": "uuid",
    "company": "Your Company",
    "email": "employer@company.com",
    "plan": "free",
    "jobs_posted": 5,
    "created_at": "2026-04-08 10:32:34"
  }
}
```

### Dashboard Endpoints

#### **Get Employer Dashboard**
```
GET /api/employers/dashboard
Authorization: Bearer {token}

Response:
{
  "total_jobs": 5,
  "total_applications": 24,
  "new_applications": 3,
  "featured_jobs": 1,
  "jobs_by_category": [...],
  "recent_jobs": [...],
  "recent_applications": [...],
  "top_viewed": [...]
}
```

### Job Management Endpoints

#### **Get Employer's Jobs**
```
GET /api/employers/jobs
Authorization: Bearer {token}

Response:
[
  {
    "id": "job-uuid",
    "title": "Senior Developer",
    "company": "Your Company",
    "views": 45,
    "applications": 8,
    ...
  }
]
```

#### **Get Job Applications** (for employer's jobs)
```
GET /api/employers/applications
Authorization: Bearer {token}

Response:
[
  {
    "id": "app-uuid",
    "job_id": "job-uuid",
    "name": "John Doe",
    "email": "john@example.com",
    "status": "new",
    ...
  }
]
```

#### **Update Application Status**
```
PATCH /api/employers/applications/:appId/status
Authorization: Bearer {token}
Content-Type: application/json

{
  "status": "reviewed" | "shortlisted" | "rejected" | "hired"
}
```

---

## Database Schema

### Jobs Table
- `id` - Unique job ID
- `employer_id` - Foreign key to employers table
- `title` - Job title
- `company` - Company name
- `category` - Job category
- `type` - Employment type (Full-time, Part-time, etc.)
- `location` - Job location
- `remote` - Boolean (1 = Remote, 0 = On-site)
- `featured` - Boolean (1 = Featured, 0 = Standard)
- `salary` - Salary range
- `description` - Full job description
- `requirements` - JSON array of requirements
- `status` - Job status (active, closed, draft)
- `views` - Number of views
- `created_at` - Creation timestamp
- `expires_at` - Expiration timestamp (30 days by default)

### Employers Table
- `id` - Unique employer ID
- `company` - Company name
- `email` - Employer email (unique)
- `password` - Hashed password (bcryptjs)
- `plan` - Subscription plan (free, pro, enterprise)
- `api_key` - API key for integrations
- `jobs_posted` - Total jobs posted by employer
- `created_at` - Account creation timestamp

### Applications Table
- `id` - Unique application ID
- `job_id` - Foreign key to jobs table
- `name` - Applicant name
- `email` - Applicant email
- `status` - Application status (new, reviewed, shortlisted, hired, rejected)
- `created_at` - Application timestamp

---

## Security Notes

### JWT Tokens
- **Expiration**: 7 days from issue
- **Algorithm**: HS256
- **Payload**:
  ```json
  {
    "employerId": "uuid",
    "email": "employer@company.com",
    "company": "Company Name",
    "iat": 1234567890,
    "exp": 1234654290
  }
  ```

### Password Security
- Passwords are hashed using **bcryptjs** (rounds: 10)
- Passwords are never stored in plain text
- Never transmitted in logs or responses

### Data Isolation
- Each employer only sees their own jobs and applications
- Database queries filter by `employer_id`
- API endpoints verify employer ownership before returning data

---

## Testing Accounts

### Test Employer 1
```
Company: TechCorp
Email: admin@techcorp.com
Password: SecurePass123
```

### Test Employer 2
```
Company: DesignStudio
Email: hello@designstudio.com
Password: DesignPass456
```

---

## Troubleshooting

### "Email already registered" error
The email is already associated with an employer account. Use a different email or login with existing account.

### "Invalid credentials" error
Email or password is incorrect. Double-check and try again.

### JWT token expired
Token expires after 7 days. Login again to get a new token.

### Dashboard not loading
Clear localStorage and login again:
```javascript
localStorage.removeItem('td_employer_token');
```

### Jobs not showing in employer's jobs list
Ensure you're logged in with the correct employer account, and the jobs were posted with this employer's token.

---

## Feature Roadmap

### Version 2.0 (Planned)
- [ ] Bulk job posting
- [ ] Applicant messaging system
- [ ] Email notifications for applications
- [ ] Resume screening with AI
- [ ] Talent pipeline management
- [ ] Job performance analytics
- [ ] Team collaboration features
- [ ] ATS integration
- [ ] Custom career pages

### Version 3.0 (Future)
- [ ] White-label solutions
- [ ] Advanced candidate matching
- [ ] Video interview integration
- [ ] Background check integration
- [ ] Enterprise SSO

---

## Support

For issues, feature requests, or technical questions, please refer to:
- API Documentation: `/docs/api`
- GitHub Issues: `https://github.com/yourrepo/talentdeck/issues`
- Email: `support@talentdeck.com`

---

**Last Updated**: April 8, 2026
**Version**: 2.0 - Multi-Employer Beta
