# VYBE — setup guide

VYBE is a React + Vite music discovery app. It uses Supabase for accounts and saved library data, YouTube Data API for search, and the official YouTube IFrame Player for playback.

## 1. Install the project

Install Node.js LTS from https://nodejs.org/ (if it is not installed), then open this folder in VS Code. In the VS Code terminal run:

```bash
npm install
```

## 2. Create Supabase backend

1. Open https://supabase.com/ and create a new project.
2. Save the project URL and the **anon/public** key from Project Settings → API.
3. In Supabase open SQL Editor → New query.
4. Copy all of `supabase/schema.sql` into the editor and click Run.
5. In Authentication → URL Configuration, add your deployed website URL to Site URL and Redirect URLs. During local development add `http://localhost:5173`.

## 3. Configure environment variables

Copy `.env.example` to a new file named `.env` in the project root.

Fill in:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Do not put a Supabase service-role key in the browser. Do not prefix the YouTube API key with `VITE_`.

## 4. Create YouTube API key

1. Open https://console.cloud.google.com/
2. Create a Google Cloud project.
3. Enable **YouTube Data API v3**.
4. Create an API key under APIs & Services → Credentials.
5. Restrict the key to YouTube Data API v3 where possible.

The YouTube key is used only by the Vercel serverless function in `api/search.js`. Do not expose it in frontend code.

## 5. Run locally

The React frontend runs with:

```bash
npm run dev
```

Open the localhost URL printed by Vite. Authentication and saved data work once Supabase env vars and SQL are configured.

**Note about search locally:** `/api/search` is a Vercel serverless endpoint. To test the API locally, deploy a preview to Vercel or install Vercel CLI and run `vercel dev` after linking the project and adding `YOUTUBE_API_KEY` to the local Vercel environment. The demo home tracks are available before configuring live search.

## 6. Deploy free on Vercel

1. Push this project to a GitHub repository.
2. Import the repository at https://vercel.com/
3. Add these Environment Variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `YOUTUBE_API_KEY`
4. Deploy.
5. Add the deployed Vercel domain to Supabase Authentication → URL Configuration → Redirect URLs.

## Playback and YouTube policy notes

- Playback is embedded through the official YouTube IFrame Player API. VYBE does not download, extract, proxy, or rehost audio/video.
- Playback availability is controlled by YouTube and video owners. Some videos disallow embedding, are age-restricted, private, or unavailable in a user's country.
- YouTube API search quota is limited. The endpoint caches responses at the edge and the UI debounces searches.
- This is an initial functional foundation. Do not promise unlimited music availability or remove YouTube branding/controls.
