# 🚀 AeroFind — Deployment Guide
## Real-time flights via Amadeus API + Netlify

---

## What's in this folder

```
aerofind-netlify/
├── index.html                  ← Your website
├── netlify.toml                ← Netlify config
├── netlify/
│   └── functions/
│       └── flights.js          ← Backend (calls Amadeus API)
└── DEPLOY.md                   ← This file
```

---

## Step 1 — Get Free Amadeus API Keys

1. Go to https://developers.amadeus.com
2. Click **Register** → sign up free
3. Go to **My Apps** → **Create New App**
4. Name it "AeroFind" → click Create
5. Copy your:
   - **API Key** (Client ID)
   - **API Secret** (Client Secret)

---

## Step 2 — Deploy to Netlify

1. Go to https://netlify.com → Log in
2. Click **Add new site** → **Deploy manually**
3. **Drag and drop the entire `aerofind-netlify` FOLDER** (not just the HTML file)
4. Wait ~10 seconds for deployment

---

## Step 3 — Add Your Amadeus Keys as Environment Variables

This is the critical step — keys must be added as environment variables, NOT in the code.

1. In Netlify dashboard → click your site
2. Go to **Site configuration** → **Environment variables**
3. Click **Add a variable** and add these two:

| Key | Value |
|-----|-------|
| `AMADEUS_API_KEY` | your API Key (Client ID) |
| `AMADEUS_API_SECRET` | your API Secret (Client Secret) |

4. Click **Save**
5. Go to **Deploys** → click **Trigger deploy** → **Deploy site**

---

## Step 4 — Test It

1. Open your Netlify URL
2. Search for any route (e.g. Chicago → New Delhi)
3. You should see **real live prices** from Amadeus!

---

## Notes

- Amadeus free tier = **2,000 API calls/month** (test environment)
- Test environment uses **real routes but slightly adjusted prices**
- To get fully live production prices, upgrade to Amadeus production (still free to apply)
- If a route has no results, the site falls back to demo data automatically

---

## Troubleshooting

**"No flights found"** → Try a date at least 7 days in the future. Amadeus test environment has limited near-term data.

**"Function error"** → Check that environment variables are set correctly in Netlify dashboard and you triggered a redeploy after adding them.

**Email still not working** → Your EmailJS credentials are already baked into index.html and will continue working.
