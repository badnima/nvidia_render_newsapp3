# Company News Researcher

Render-ready web app that researches the top four public news updates from the current date for a fixed company watchlist.

## Run Locally

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Deploy On Render

1. Push this folder to a GitHub repository.
2. In Render, create a new Blueprint or Web Service from the repository.
3. Render will read `render.yaml` and run:
   - `npm install`
   - `npm start`

## News Sources

The app uses direct RSS feeds where available, Yahoo Finance ticker feeds for public companies, and source-constrained Google News RSS searches. The tracked source domains are:

- Yahoo Finance
- Bloomberg
- The Economist
- MarketWatch
- Engadget
- TechCrunch
- The Verge
- TechRadar
- Ars Technica
- VentureBeat AI
- MIT Technology Review AI
- AI News
- WIRED AI
- WIRED Top Stories
- IEEE Spectrum AI
- The Rundown AI
- TLDR AI
- The Batch / DeepLearning.AI
- Ground News

Set `ENABLE_GOOGLE_NEWS=false` to disable Google News RSS searches and rely only on direct source feeds.

Set `ARTICLES_PER_COMPANY` to change how many ranked articles each company card displays. The default is `4`.
