# Deployment Guide (free-tier friendly)

The assignment asks for a live link. Recommended stack: **MongoDB Atlas (free M0) + Render (API + static site)**.
These steps were not executed from the build environment, so treat the first deploy as something to verify.

## 1. Database - MongoDB Atlas
1. Create a free cluster at https://www.mongodb.com/atlas.
2. Database Access: create a user with a strong password.
3. Network Access: allow `0.0.0.0/0` (Render free-tier IPs are not fixed) or Render's outbound IPs.
4. Copy the connection string, e.g. `mongodb+srv://USER:PASS@cluster0.xxxx.mongodb.net/helpdesk`.

## 2. Push the code
```bash
cd helpdesk
git init && git add . && git commit -m "Helpdesk"
# create an empty GitHub repo, then:
git remote add origin https://github.com/<you>/helpdesk.git
git push -u origin main
```
Run `npm install` in `backend/` and `frontend/` once and commit the generated `package-lock.json` files (recommended for reproducible builds).

## 3. Render (blueprint)
1. Render dashboard -> **New -> Blueprint** -> select the repo (uses `render.yaml`).
2. Fill the prompted variables:
   - `helpdesk-api`: `MONGODB_URI` (from Atlas), `CORS_ORIGIN` (the frontend URL, e.g. `https://helpdesk-web.onrender.com`). `JWT_SECRET` is generated.
   - `helpdesk-web`: `VITE_API_URL` = `https://helpdesk-api.onrender.com/api` (your API URL + `/api`).
3. Deploy. If the two URLs differ from the guesses above, update `CORS_ORIGIN` / `VITE_API_URL` and redeploy the static site (Vite bakes the URL in at build time).

## 4. Create the admin account
Render shell for `helpdesk-api` (or run locally with the Atlas URI in `.env`):
```bash
SEED_ADMIN_EMAIL=you@yourdomain.com SEED_ADMIN_PASSWORD='a-strong-password' npm run seed
```
This also creates the demo user and sample tickets. Change or delete the demo user for a real deployment.

## Notes
- Render free web services sleep after inactivity; the first request can take ~30-60 s. Warn reviewers, or ping `/api/health`.
- Alternatives: frontend on Vercel/Netlify (set `VITE_API_URL`), backend on Railway/Fly.io, or `docker compose up` on any VPS.
- Add your live URL and test credentials to the top of `README.md` before submitting.
