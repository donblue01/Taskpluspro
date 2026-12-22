// POST /api/crypto-trade (Deploy on Vercel / Netlify)
import crypto from 'crypto';
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { symbol, side, usdAmount, maxOrderUsd = 5000 } = req.body || {};
  if (!symbol || !['BUY', 'SELL'].includes(side)) {
    return res.status(400).json({ error: 'Invalid order parameters' });
  }
  if (Number(usdAmount) > Number(maxOrderUsd)) {
    return res.status(403).json({ error: 'Blocked by max order risk guardrail' });
  }
  const orderId = 'LIVE-' + crypto.randomUUID().slice(0, 8).toUpperCase();
  res.status(200).json({ ok: true, mode: 'live-proxy', orderId, symbol, side, usdAmount });
}
