// POST /api/nuance-token (Deploy on Vercel / Netlify)
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { persona_id = 'nora', end_user_id = 'taskpulse-user' } = req.body || {};
  const r = await fetch('https://api.nuancelabs.ai/session-tokens', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.NUANCE_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      end_user_id,
      personality: {
        persona_id,
        system_prompt: 'You are Nora, the live TaskPulse Pro AI trading and productivity assistant. Be concise and accurate.'
      }
    })
  });
  const data = await r.json();
  res.status(r.status).json(data);
}
