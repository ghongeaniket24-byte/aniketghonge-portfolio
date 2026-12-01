# aniketghonge.com

Personal website of **Aniket Lawankush Ghonge** — Senior Supply Chain Leader at Amazon, building production AI systems for enterprise logistics. The site brings together his AI systems portfolio, research, speaking, and awards in one place.

**Live site: https://aniketghonge.com**

![aniketghonge.com](https://image.thum.io/get/width/1200/https://aniketghonge.com)

## What's on the site

- **AI Systems Portfolio** — 10 production AI/ML systems, including the Slotting Optimizer (featured with a live-app screenshot), SONAR, and more.
- **Impact stats** — 4 billion packages a year of long-term capacity, up to $192M in estimated annual savings potential, 96% network adoption, 1,000+ active users.
- **Research** — 6 SSRN working papers on AI agents, decision systems, and governance.
- **Speaking** — Carnegie Mellon, INFORMS, DELIVER America, IEEE iGET, POMS 2027.
- **Awards & Leadership** — Stevie Awards judging (68 reviews), SDCE Pros to Know nominee, Director of Mentorship Programs at PMI Orange County.
- **Book a meeting** — Calendly link for speaking and collaboration intros.
- **Usage tracking** — page views and clicks counted via Upstash Redis (`/api/track` + `/api/stats`), with totals shown in the footer.

## Run locally

Static site, no build step: `index.html` is the entire app (inline CSS + vanilla JS tab navigation).

Open `index.html` directly in a browser, or serve it:

```bash
npx serve .
```

## Tech stack

- Static HTML + CSS + vanilla JavaScript (no framework, no build step)
- Vercel for hosting (auto-deploy on push to `main`)
- Upstash Redis for usage tracking (serverless `api/` functions)
- Calendly for meeting booking

## Deploy

Deployed via Vercel, connected to this GitHub repo for auto-deploy on push to `main`. Custom domain: aniketghonge.com.
