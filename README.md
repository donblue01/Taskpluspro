# TaskPulse Pro

**5-Brain AI Agent Workspace, Nora Live Voice Calls, Crypto Trading Desk & Auto-Reply Engine**

TaskPulse Pro is a responsive PWA and Capacitor 6 mobile-ready workspace built for speed, automation, and live voice interaction—ready to deploy on **GitHub Pages + Vercel** and package for the **Google Play Store** and **Apple App Store**.

## Features

- **5-Brain AI Router:** Switch seamlessly between **Gemini Brain** (default fast SSE streaming chat), **Helium Brain** (0ms offline command engine & failover), **Grok**, **OpenAI**, and **ChatGPT**.
- **In-App Nora Live Call:** Full-duplex live voice & optional video panel designed for Nuance Labs' Nuplex API (`/api/nuance-token`) with real-time microphone level monitoring, mute controls, and continuous hands-free speech fallback.
- **Crypto Trading AI Agent:** Live CoinGecko market prices (BTC, ETH, SOL, XRP, DOGE, ADA), natural-language chat commands (e.g., `Buy $250 of BTC`), automated price alerts, a `$25,000` Paper Trading sandbox, live exchange proxy support, risk guardrails, and an emergency **Pause All** kill switch.
- **AI Website & Agent Builder:** Generate responsive HTML websites with live preview and one-click export, and deploy custom AI agents with tailored prompts and tools.
- **Auto-Reply & Moderation Queue:** Match incoming WhatsApp, SMS, and email messages against keyword rules, draft replies with Gemini Brain, and approve before sending or committing to GitHub.
- **GitHub Sync:** Commit moderated auto-replies (`moderated/auto-replies.json`), custom agents (`agents/custom-agents.json`), and generated websites (`sites/latest-site.html`) directly via a browser-stored GitHub Fine-Grained Token.

## Quick Deploy (GitHub + Vercel)

1. Upload `index.html`, `manifest.json`, `sw.js`, `icon.svg`, and the `api/` folder to the root of your GitHub repository.
2. Enable **GitHub Pages** (*Settings → Pages → `main` branch*) or connect the repository directly to **Vercel**.
3. In Vercel → *Project Settings → Environment Variables*, add:
   - `NUANCE_API_KEY` (your Nuance Labs `nk_...` key)
   - `GEMINI_API_KEY` (your Gemini `AIza...` key)
4. Open **Keys & Deploy** inside TaskPulse Pro to paste your live Vercel `/api/*` proxy URLs and optional GitHub token.

## Mobile Store Publishing (Android & iOS)

See [`STORE_PUBLISH_GUIDE.md`](./STORE_PUBLISH_GUIDE.md) for Capacitor 6 build steps, required microphone/camera permission snippets (`native-configs/`), and Play Store / App Store icon assets (`assets/`).

## Security & Risk Notice

- Never commit master API keys (`nk_...`, exchange secrets, or GitHub tokens) directly to a public repository.
- Live crypto execution routes strictly through your own server proxy (`api/crypto-trade.js`); paper trading uses simulated funds.
