// api/submit.js — Vercel serverless function
// מקבל PDF חתום מהדפדפן ושולח אותו במייל לבעל המסמך, אוטומטית.
// דורש שני משתני סביבה: RESEND_API_KEY ו-OWNER_EMAIL (ראה README).

module.exports = async (req, res) => {
  // CORS — מאפשר לקובץ החתימה (שנפתח בכל מקום) לפנות לשרת
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    // Vercel מפענח גוף JSON אוטומטית; ליתר ביטחון תומכים גם במחרוזת
    var body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
    body = body || {};

    var pdfBase64 = body.pdfBase64;
    var docName = body.docName || 'document';
    var signerName = body.signerName || '';

    if (!pdfBase64) return res.status(400).json({ error: 'missing pdfBase64' });

    var ownerEmail = process.env.OWNER_EMAIL;
    var apiKey = process.env.RESEND_API_KEY;
    if (!ownerEmail || !apiKey) {
      return res.status(500).json({ error: 'server not configured: set OWNER_EMAIL and RESEND_API_KEY' });
    }

    var subject = 'מסמך חתום' + (signerName ? (' מאת ' + signerName) : '');
    var html = '<p>מצורף המסמך החתום' + (signerName ? (' מאת ' + signerName) : '') + '.</p>';

    var resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Signature <onboarding@resend.dev>',
        to: [ownerEmail],
        subject: subject,
        html: html,
        attachments: [{ filename: docName + '-signed.pdf', content: pdfBase64 }]
      })
    });

    if (!resp.ok) {
      var detail = await resp.text();
      return res.status(502).json({ error: 'email send failed', detail: detail });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message ? e.message : e) });
  }
};
