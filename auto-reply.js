// POST /api/auto-reply (24/7 SMS / WhatsApp / Email Webhook)
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { from = 'Unknown', message = '', channel = 'WhatsApp' } = req.body || {};
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({ reply: `Thanks ${from}, received your ${channel} message. We will follow up shortly.`, moderated: true });
  }
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: `Draft a concise, safe ${channel} auto-reply to ${from}: "${message}"` }] }]
    })
  });
  const data = await r.json();
  const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Thanks for reaching out!';
  res.status(200).json({ from, channel, reply, moderated: false, timestamp: new Date().toISOString() });
}
