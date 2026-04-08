# 🚀 TalentDeck Setup Guide — Production Ready

This guide walks through setting up **Stripe payments** and **admin dashboard access** for complete production deployment.

---

## 🔑 1. Admin Token Setup (Dashboard Access)

### What is the Admin Token?
The Admin Token grants access to the **Employer Dashboard** which shows:
- Total active jobs
- Total applications
- New unreviewed applications
- Featured job count
- Recent job postings
- Recent applications

### How to Set Admin Token

1. **Open your `.env` file** in the project root (`talentdeck/talentdeck/.env`)

2. **Generate a strong token** (pick one method):
   ```bash
   # Option A: Using Node.js (if you have it installed)
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   
   # Option B: Using OpenSSL (if you have it installed)
   openssl rand -hex 32
   
   # Option C: Using an online generator
   # Go to https://generate-random.org/token-generator
   # Generate a 32-character hex token
   ```

3. **Update your `.env` file**:
   ```
   ADMIN_TOKEN=<your-generated-token-here>
   ```
   Example:
   ```
   ADMIN_TOKEN=a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6
   ```

4. **Save the file** and **restart the server**:
   ```bash
   npm start
   ```

### How to Access the Dashboard

1. Click **"Dashboard"** in the navigation bar (upper right)
2. A login modal appears requesting your admin token
3. Enter the token you set in `.env`
4. Click **"Access Dashboard →"**
5. Your analytics dashboard loads!

The token is **saved locally** in your browser so you won't need to enter it again until you clear it.

---

## 💳 2. Stripe Integration (Featured Job Listings)

### What is Stripe Integration?
When enabled, employers can pay to make their job listings **"Featured"**:
- Featured jobs appear at the top of the listing
- They have a highlighted border and "Featured" badge
- This can be monetized at $49 per featured listing

### Prerequisites
- A **Stripe account** (sign up free at https://stripe.com)
- Test or production API keys

### Step 1: Create a Stripe Account

1. Go to **https://stripe.com**
2. Click **"Sign up"** or **"Start now"**
3. Complete the registration with your email
4. Verify your email address
5. You now have a Stripe account!

### Step 2: Get Your Stripe API Keys

1. Log into your **Stripe Dashboard** at https://dashboard.stripe.com
2. Click the **"Developers"** tab (upper right)
3. Click **"API keys"** in the left sidebar

You'll see two sections:

#### For Testing (Development):
- **Publishable key** starts with `pk_test_`
- **Secret key** starts with `sk_test_`

#### For Production:
- **Publishable key** starts with `pk_live_`
- **Secret key** starts with `sk_live_`

**⚠️ Important**: Keep your **Secret key** confidential! Never share it publicly.

### Step 3: Get Your Webhook Secret

1. In the **Stripe Dashboard**, go to **"Developers"** → **"Webhooks"**
2. Click **"Add endpoint"** to create a new webhook
3. **Endpoint URL**: Enter `https://your-deployed-app.com/api/payments/webhook`
   - For local testing, use: Cannot be localhost (Stripe needs a public URL)
   - For deployed apps, use your actual domain
4. **Select events**: Search for and select **`checkout.session.completed`**
5. Click **"Add endpoint"**
6. On the webhook details page, find the **"Signing secret"** (starts with `whsec_`)
7. Click the copy icon to copy it

### Step 4: Update Your `.env` File

Open `talentdeck/talentdeck/.env` and add:

```env
# For TESTING (start here):
STRIPE_SECRET_KEY=sk_test_your_secret_key_here
STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here

# For PRODUCTION (after testing works):
# STRIPE_SECRET_KEY=sk_live_your_live_secret_key_here
# STRIPE_PUBLISHABLE_KEY=pk_live_your_live_publishable_key_here
# STRIPE_WEBHOOK_SECRET=whsec_your_live_webhook_secret_here

FEATURED_LISTING_PRICE=4900     # $49.00 in cents
APP_URL=https://your-app-url.com  # Must match your domain exactly
```

### Step 5: Restart Your Server

```bash
npm start
```

### Step 6: Test the Featured Job Checkout

1. Open your app at `http://localhost:3000` (or your deployed URL)
2. Click **"+ Hire Now"** or **"Post a Job"**
3. Fill in job details:
   - Title: "Test Developer"
   - Company: "Test Inc"
   - Category: "Engineering"
   - Location: "Remote"
   - Description: "A test job"
4. **Check the "Feature this listing" checkbox** ✓
5. Click **"Publish Job →"**
6. You're redirected to **Stripe checkout**!

In **test mode**, use these test card numbers:
- **Visa**: `4242 4242 4242 4242`
- **Any expiry date** in the future (e.g., `12/25`)
- **Any CVC** (e.g., `123`)

After payment succeeds, you're redirected back and your job is marked as **Featured**.

---

## 🔒 Production Checklist

Before going live:

- [ ] Set `NODE_ENV=production` in `.env`
- [ ] Use `STRIPE_SECRET_KEY=sk_live_...` (not `sk_test_...`)
- [ ] Set a strong `ADMIN_TOKEN` (32+ random characters)
- [ ] Configure `APP_URL` to your actual domain
- [ ] Set up `ALLOWED_ORIGINS` for CORS protection
- [ ] Ensure your database disk is persistent (Render/Railway)
- [ ] Enable SSL/TLS (automatic on most hosting platforms)
- [ ] Set up SMTP email settings for application notifications (optional)
- [ ] Test everything on a staging deployment first

---

## 🧪 Testing Stripe Locally

For local development **without a public URL**, use **Stripe CLI**:

```bash
# 1. Download Stripe CLI from https://stripe.com/docs/stripe-cli
# 2. Log in to your Stripe account
stripe login

# 3. Forward webhook events to your local server
stripe listen --forward-to localhost:3000/api/payments/webhook

# You'll get a webhook secret — copy it and add to .env:
# STRIPE_WEBHOOK_SECRET=whsec_...

# 4. In another terminal, run your app
npm start

# 5. Complete a test checkout — the webhook will be delivered locally!
```

---

## ❓ Troubleshooting

### "Stripe payment is not configured"
- Check that `STRIPE_SECRET_KEY` is set in `.env`
- Make sure it starts with `sk_test_` or `sk_live_`
- Restart the server after changing `.env`

### "Admin access denied"
- Check your `ADMIN_TOKEN` in the dashboard matches `.env`
- Make sure `ADMIN_TOKEN` has no spaces
- Clear the browser's saved token with the "Clear saved token" link

### Webhook not being received
- For **local testing**: Use Stripe CLI (see "Testing Stripe Locally" above)
- For **production**: Verify your `STRIPE_WEBHOOK_SECRET` is correct
- Check cloud provider firewall allows POST to `/api/payments/webhook`

---

## 📞 Support

- **Stripe help**: https://support.stripe.com
- **Node.js docs**: https://nodejs.org/docs
- **Project repo**: Check README.md for more details

Happy monetizing! 🚀
