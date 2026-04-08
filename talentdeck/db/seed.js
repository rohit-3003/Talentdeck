const db = require('./database');
const { v4: uuidv4 } = require('uuid');

const SEED_JOBS = [
  { title: 'Senior Full-Stack Engineer', company: 'Vercel', category: 'Engineering', type: 'Full-time', location: 'Remote', salary: '$130k – $160k', remote: 1, featured: 1, description: 'Join our infrastructure team building the edge runtime and developer tooling that millions rely on daily. You will collaborate directly with product to ship features that make deployment feel magical.\n\nWe move fast, care deeply about developer experience, and value engineers who can own problems end-to-end.', requirements: JSON.stringify(['5+ years of full-stack experience','Expert-level TypeScript & Node.js','Experience with CDN and edge computing','Strong understanding of CI/CD pipelines','Open source contributions a bonus']), apply_url: 'https://vercel.com/careers', tags: JSON.stringify(['React','Node.js','TypeScript','Edge']) },
  { title: 'Product Designer (0–1)', company: 'Linear', category: 'Design', type: 'Full-time', location: 'San Francisco, CA', salary: '$110k – $140k', remote: 0, featured: 1, description: 'Help craft the future of project management. You will own core user flows and the design system for a product used by thousands of high-performing teams worldwide.', requirements: JSON.stringify(['3+ years of product design','Figma expert','Strong portfolio showing interaction design','Design systems experience','B2B SaaS a plus']), apply_url: 'https://linear.app/careers', tags: JSON.stringify(['Figma','UX','Design Systems']) },
  { title: 'Growth Marketing Lead', company: 'Notion', category: 'Marketing', type: 'Full-time', location: 'New York, NY', salary: '$100k – $130k', remote: 1, featured: 0, description: 'Own paid acquisition, SEO strategy, and lifecycle campaigns for one of the fastest-growing productivity tools. You will build and lead a team from scratch.', requirements: JSON.stringify(['4+ years in growth/performance marketing','Google Ads & Meta hands-on','Strong analytical mindset','HubSpot or Marketo experience','PLG experience preferred']), apply_url: 'https://notion.so/careers', tags: JSON.stringify(['SEO','Paid Ads','Analytics']) },
  { title: 'Enterprise Account Executive', company: 'Stripe', category: 'Sales', type: 'Full-time', location: 'Chicago, IL', salary: '$120k – $180k OTE', remote: 0, featured: 0, description: 'Manage a strategic book of enterprise business and close seven-figure deals. You will sell Stripe\'s payment infrastructure to some of the largest companies in the world.', requirements: JSON.stringify(['5+ years enterprise software sales','C-suite relationship building','Consistent quota attainment','Fintech knowledge a plus','Strong negotiation skills']), apply_url: 'https://stripe.com/jobs', tags: JSON.stringify(['Enterprise','SaaS','Fintech']) },
  { title: 'ML Engineer — NLP', company: 'Cohere', category: 'Engineering', type: 'Full-time', location: 'Remote', salary: '$150k – $200k', remote: 1, featured: 0, description: 'Work on fine-tuning large language models, inference optimization, and novel training techniques for enterprise AI applications.', requirements: JSON.stringify(['PhD or MS in ML/CS','Strong Python & PyTorch','Transformer architecture expertise','Distributed training experience','Publications a bonus']), apply_url: 'https://cohere.com/careers', tags: JSON.stringify(['PyTorch','LLM','NLP','Python']) },
  { title: 'Frontend Engineer (React)', company: 'Figma', category: 'Engineering', type: 'Full-time', location: 'San Francisco, CA', salary: '$140k – $175k', remote: 1, featured: 0, description: 'Work on one of the most complex and beloved web applications in the world. Push the browser to its limits on the Figma editor team.', requirements: JSON.stringify(['4+ years React','Deep browser rendering knowledge','TypeScript proficiency','WebGL or Canvas a plus','Strong UI fundamentals']), apply_url: 'https://figma.com/careers', tags: JSON.stringify(['React','TypeScript','WebGL']) },
  { title: 'Brand Designer', company: 'Spotify', category: 'Design', type: 'Contract', location: 'Remote', salary: '$70 – $100/hr', remote: 1, featured: 0, description: '6-month contract for campaign visuals, social assets, and seasonal marketing materials for one of the world\'s biggest consumer brands.', requirements: JSON.stringify(['3+ years brand design','Illustrator & Photoshop expert','Motion design a plus','Consumer-facing portfolio','Fast feedback cycles']), apply_url: 'https://spotify.com/jobs', tags: JSON.stringify(['Branding','Illustrator','Motion']) },
  { title: 'Data Analyst', company: 'Airbnb', category: 'Data Science', type: 'Full-time', location: 'Remote', salary: '$95k – $120k', remote: 1, featured: 0, description: 'Derive insights from large datasets to influence product decisions. You will work closely with the Experiences team to understand host and guest behaviour.', requirements: JSON.stringify(['2+ years analytics','SQL expert','Python or R','Tableau or Looker','Strong business acumen']), apply_url: 'https://airbnb.com/careers', tags: JSON.stringify(['SQL','Python','Tableau']) },
  { title: 'iOS Engineer (Swift)', company: 'Duolingo', category: 'Engineering', type: 'Full-time', location: 'Pittsburgh, PA', salary: '$120k – $150k', remote: 0, featured: 0, description: 'Build delightful, performant learning experiences for millions of language learners. Own features end-to-end on the Duolingo iOS app.', requirements: JSON.stringify(['3+ years iOS','Swift & UIKit','Animations & performance','CoreData experience','Passion for education']), apply_url: 'https://duolingo.com/careers', tags: JSON.stringify(['Swift','iOS','UIKit']) },
  { title: 'Head of Operations', company: 'Loom', category: 'Operations', type: 'Full-time', location: 'Austin, TX', salary: '$130k – $160k', remote: 0, featured: 0, description: 'Lead cross-functional teams and own the OKR process at a high-growth company. You will build internal systems that scale as we grow from 300 to 1000 employees.', requirements: JSON.stringify(['7+ years operations / CoS role','High-growth startup experience','Project management background','SQL or data fluency','Exceptional communication']), apply_url: 'https://loom.com/careers', tags: JSON.stringify(['Operations','Leadership','Strategy']) },
  { title: 'Product Manager — Payments', company: 'Shopify', category: 'Product', type: 'Full-time', location: 'Remote', salary: 'CAD $130k – $165k', remote: 1, featured: 0, description: 'Lead the payments roadmap helping merchants accept money from anywhere in the world. Work with engineering, legal and finance to ship global payment methods.', requirements: JSON.stringify(['4+ years product management','Payments or fintech a plus','Strong data analysis','Excellent stakeholder comms','Technical API understanding']), apply_url: 'https://shopify.com/careers', tags: JSON.stringify(['Product','Payments','Fintech']) },
  { title: 'Finance Manager (FP&A)', company: 'Canva', category: 'Finance', type: 'Full-time', location: 'Sydney, Australia', salary: 'AUD $120k – $150k', remote: 0, featured: 0, description: 'Own annual planning, monthly forecasting, and board reporting for one of the fastest-growing design platforms in the world.', requirements: JSON.stringify(['5+ years FP&A','Excel & financial modelling expert','SaaS experience','CPA or CFA preferred','Clear business communication']), apply_url: 'https://canva.com/careers', tags: JSON.stringify(['Finance','FP&A','Excel']) },
  { title: 'Customer Success Manager', company: 'Intercom', category: 'Customer Success', type: 'Full-time', location: 'Dublin, Ireland', salary: '€60k – €80k', remote: 0, featured: 0, description: 'Own a portfolio of enterprise accounts, lead QBRs, and advocate for customer needs with the product team. Help our customers unlock the full value of Intercom.', requirements: JSON.stringify(['3+ years CSM role','Enterprise account management','Technical aptitude','Excellent communication','SaaS background']), apply_url: 'https://intercom.com/careers', tags: JSON.stringify(['SaaS','Account Management','B2B']) },
  { title: 'DevOps Engineer', company: 'HashiCorp', category: 'Engineering', type: 'Contract', location: 'Remote', salary: '$90 – $120/hr', remote: 1, featured: 0, description: '6-month contract to build infrastructure tooling for internal platforms using Terraform and Kubernetes on AWS.', requirements: JSON.stringify(['Terraform & Kubernetes expert','AWS/GCP/Azure certified','CI/CD pipelines','Go programming a plus','IaC best practices']), apply_url: 'https://hashicorp.com/jobs', tags: JSON.stringify(['Terraform','Kubernetes','AWS','DevOps']) },
  { title: 'Marketing Intern — Summer 2025', company: 'HubSpot', category: 'Marketing', type: 'Internship', location: 'Boston, MA', salary: '$25/hr', remote: 0, featured: 0, description: '12-week paid internship on the marketing team. Assist with content creation, social media strategy, and campaign reporting.', requirements: JSON.stringify(['Marketing degree in progress','Strong writing skills','Social media familiarity','Eager to learn','HubSpot certifications a bonus']), apply_url: 'https://hubspot.com/careers', tags: JSON.stringify(['Marketing','Internship','Content']) },
  { title: 'Recruiter / Talent Partner', company: 'OpenAI', category: 'HR & Talent', type: 'Full-time', location: 'San Francisco, CA', salary: '$110k – $140k', remote: 0, featured: 0, description: 'Own full-cycle technical recruiting for research and engineering teams at one of the most important companies in the world.', requirements: JSON.stringify(['4+ years technical recruiting','AI/tech company experience','Strong sourcing skills','Data-driven approach','Confidentiality essential']), apply_url: 'https://openai.com/careers', tags: JSON.stringify(['Recruiting','Talent','HR']) },
];

const stmt = db.prepare(`
  INSERT OR IGNORE INTO jobs (id, source, title, company, category, type, location, salary, remote, featured, description, requirements, apply_url, tags, created_at)
  VALUES (?, 'local', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '-' || ? || ' days'))
`);

const insertMany = db.transaction(async (jobs) => {
  for (let i = 0; i < jobs.length; i += 1) {
    const job = jobs[i];
    await stmt.run(
      uuidv4(),
      job.title,
      job.company,
      job.category,
      job.type,
      job.location,
      job.salary,
      job.remote,
      job.featured,
      job.description,
      job.requirements,
      job.apply_url,
      job.tags,
      String(i)
    );
  }
});

(async () => {
  try {
    await db.ready;
    const existing = await db.prepare("SELECT COUNT(*) as c FROM jobs WHERE source='local'").get();
    if (existing.c === 0) {
      await insertMany(SEED_JOBS);
      console.log(`✅ Seeded ${SEED_JOBS.length} jobs`);
    } else {
      console.log(`ℹ️  Database already seeded (${existing.c} local jobs)`);
    }
  } catch (err) {
    console.error('Failed to seed database:', err);
  }
})();
