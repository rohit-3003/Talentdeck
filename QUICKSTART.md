# TalentDeck Multi-Employer System - Quick Start Guide

## System Status: ✅ LIVE AND TESTED

The TalentDeck platform has been successfully upgraded to a **multi-employer system** with JWT authentication. The system is now running on `http://localhost:3000`.

---

## 🚀 Quick Start (5 Minutes)

### Step 1: Open the Application
Go to: **http://localhost:3000**

### Step 2: Register Your Employer Account
1. Click **"+ Hire Now"** button (top right of navbar)
2. In the modal, click **"Create one →"** to switch to register form
3. Fill in:
   - **Company Name**: Enter your company name
   - **Email**: Your email address
   - **Password**: At least 6 characters
   - **Confirm Password**: Re-enter password
4. Click **"Create Account →"**
5. ✅ You're now logged in! Your company name appears in the navbar.

### Step 3: Post Your First Job
1. Click **"+ Post Job"** in the navbar (or your company name dropdown)
2. Fill in the job form:
   - **Job Title**: e.g., "Senior Developer"
   - **Company**: Auto-filled with your company
   - **Category**: e.g., "Engineering"
   - **Job Type**: e.g., "Full-time"
   - **Location**: e.g., "Remote" or "San Francisco, CA"
   - **Salary** (optional): e.g., "$100k-$150k"
   - **Remote**: Toggle if this is a remote position
   - **Description**: Full job description
   - **Requirements**: One per line (Node.js, React, AWS, etc.)
   - **Apply URL**: Where candidates submit (your career page)
3. Click **"Publish Job →"**
4. ✅ Job is now live and visible to all job seekers!

### Step 4: View Your Dashboard
1. Click your **company name** in the navbar
2. Select **"📊 Dashboard"**
3. ✅ See your stats:
   - Number of jobs you posted
   - Total applications received
   - New applications (unread)
   - Featured jobs listing
   - Recent job postings
   - Recent applications

### Step 5: Logout
1. Click your **company name** in the navbar
2. Select **"🚪 Logout"**
3. ✅ You're logged out and returned to homepage
4. Click **"+ Hire Now"** to login again

---

## 🧪 Testing Accounts

### Account 1 (Pre-created for testing)
```
Company: TechCorp
Email: admin@techcorp.com
Password: SecurePass123
```
> This account already has a job posted. Use to test login and dashboard.

### Account 2 (Create your own)
- Click "Create one →" in login modal
- Use any email and password
- Perfect for testing registration flow

---

## 📊 Key Features

### 👤 Employer Authentication
- ✅ Register a new employer account
- ✅ Login/logout anytime
- ✅ Secure JWT token (7-day expiration)
- ✅ Password hashing with bcryptjs
- ✅ Session persists across browser refreshes

### 📝 Job Management
- ✅ Post unlimited jobs from your account
- ✅ View only YOUR jobs in dashboard
- ✅ Jobs automatically linked to your employer_id
- ✅ 30-day job expiration (auto-archived)
- ✅ Featured job promotion (optional)

### 📬 Application Tracking
- ✅ Receive applications on your jobs
- ✅ See applicant details (name, email, resume)
- ✅ Update application status (new, reviewed, shortlisted, hired, rejected)
- ✅ Track new applications in dashboard

### 🔐 Data Security
- ✅ Each employer sees ONLY their own data
- ✅ No employer can see other employers' jobs
- ✅ No employer can see other employers' applications
- ✅ Automatic token expiration after 7 days
- ✅ Passwords never stored in plain text

### 📈 Analytics Dashboard
Shows real-time metrics:
- Total jobs posted by you
- Total applications received
- Breakdown by job category
- Most viewed jobs
- Recent applications

---

## 🔗 Important URLs

| URL | Purpose |
|-----|---------|
| http://localhost:3000 | Main application |
| http://localhost:3000/api/employers/register | Registration API |
| http://localhost:3000/api/employers/login | Login API |
| http://localhost:3000/api/employers/dashboard | Dashboard data |

---

## 🎬 Example Workflows

### Workflow 1: New Employer
```
1. Register → Company created
2. Post Job → Job associated with your company
3. Candidate applies → You see in dashboard
4. Review candidate → Update status
```

### Workflow 2: Team Hiring
```
1. Team Lead registers employer account
2. Posts 5 open positions
3. Receives 40+ applications
4. Dashboard shows all 40 applications
5. Sorts by status: reviewed, shortlisted, hired
```

### Workflow 3: Job Board Browsing
```
1. Any visitor can browse jobs without login
2. Search/filter by category, type, location, etc.
3. View job details and apply
4. Logged-in employers see full dashboard
```

---

## ❓ FAQ

### Q: Can I post a job without registering?
**A:** No. Job posting requires employer account with valid JWT token. This prevents spam and ensures accountability.

### Q: Will my data be visible to other employers?
**A:** No. Each employer's data is completely isolated. Your jobs, applications, and analytics are private.

### Q: How long does my JWT token last?
**A:** 7 days. After 7 days, you'll need to login again. You can login anytime to get a fresh token.

### Q: Can I have multiple accounts?
**A:** Yes. Each email address can register a separate employer account. You must logout and login to switch accounts.

### Q: What if I forget my password?
**A:** Currently, there's no password reset. Contact support or register with a new email. (Password reset coming in v2.1)

### Q: How do candidates apply?
**A:** Candidates click "Apply" on your job posting, enter their info, and optionally upload a resume. You see all applications in your dashboard.

### Q: Can I edit a job after posting?
**A:** Not yet. You can delete and repost. (Job editing coming in v2.1)

### Q: Is there a job posting limit?
**A:** No limit on free plan. Post as many as you need!

### Q: Can I use an API to post jobs programmatically?
**A:** Yes! Auth with your token and POST to `/api/jobs` endpoint. See IMPLEMENTATION_NOTES.md for API docs.

---

## 🛠️ Troubleshooting

### Login doesn't work
- ✓ Confirm email spelling
- ✓ Confirm password is correct
- ✓ Check CAPS LOCK is off
- ✓ Try registering with different email
- ✓ Clear browser cache and try again

### Can't see my jobs in dashboard
- ✓ Make sure you're logged in (check navbar shows company name)
- ✓ ✅ Try posting a new job from "Post Job" button
- ✓ If still not showing, clear localStorage and re-login:
  ```javascript
  localStorage.removeItem('td_employer_token');
  location.reload();
  ```

### Job posted but doesn't appear in search
- ✓ Refresh the page (F5)
- ✓ Clear browser cache
- ✓ Try searching without filters
- ✓ Check job status is "active" (not "draft")

### Logout doesn't work
- ✓ Click company name → "Logout"
- ✓ If stuck, clear browser storage:
  ```javascript
  localStorage.removeItem('td_employer_token');
  location.reload();
  ```

### Application not received
- ✓ Confirm your job is active
- ✓ Confirm candidates can apply with valid URL
- ✓ Check email notifications (coming in v2.1)
- ✓ Refresh dashboard to see latest applications

---

## 📧 Support

- 🐛 **Bug Report**: Check IMPLEMENTATION_NOTES.md or contact team
- 💡 **Feature Request**: See "Future Enhancements" section
- 🤔 **Technical Question**: See API documentation

---

## 🎉 What's Next?

The system is production-ready! You can:

1. **Deploy to production** (Render, Railway, Heroku, etc.)
2. **Configure domain** (custom.domain.com)
3. **Scale hiring** (unlimited employers)
4. **Add team members** (forthcoming feature)
5. **Integrate with ATS** (Greenhouse, Workday - forthcoming)

---

## 📝 Version History

**v2.0 - Multi-Employer Release** ✅ CURRENT
- Complete employer registration and login
- JWT authentication with 7-day expiration
- Employer-specific dashboards
- Job isolation by employer_id
- Application tracking

**v1.0 - Single Admin Release** (Deprecated)
- Admin token-based access (single user)
- All-global job listing (no isolation)

---

**Ready to start hiring? Register now at http://localhost:3000!** 🚀

