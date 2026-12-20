// Netlify Function: Meta Conversions API for all EBV lead forms.
// Netlify environment variables: META_PIXEL_ID, META_CAPI_TOKEN,
// META_API_VERSION (optional, e.g. v23.0), META_TEST_EVENT_CODE (only while testing).
const crypto = require('crypto');

const sha = (v) => v
  ? crypto.createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex')
  : undefined;

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: '' };

  const origin = event.headers.origin || '';
  if (!/^https:\/\/(www\.)?ebv\.agency$/.test(origin)) return { statusCode: 403, body: '' };

  if (!process.env.META_PIXEL_ID || !process.env.META_CAPI_TOKEN) {
    console.error('Meta CAPI: META_PIXEL_ID or META_CAPI_TOKEN is not set');
    return { statusCode: 500, body: '' };
  }

  let b;
  try { b = JSON.parse(event.body || '{}'); } catch (e) { return { statusCode: 400, body: '' }; }
  if (!b.event_id || !b.email) return { statusCode: 400, body: '' };

  const phone = String(b.phone || '').replace(/\D/g, ''); // E.164 without the +
  const parts = String(b.name || '').trim().split(/\s+/);
  const firstName = parts.shift();
  const lastName = parts.join(' ');

  const userData = {
    em: [sha(b.email)],
    client_ip_address: event.headers['x-nf-client-connection-ip'],
    client_user_agent: event.headers['user-agent']
  };
  if (phone) userData.ph = [sha(phone)];
  if (firstName) userData.fn = [sha(firstName)];
  if (lastName) userData.ln = [sha(lastName)];
  if (b.fbc) userData.fbc = String(b.fbc).slice(0, 500);
  if (b.fbp) userData.fbp = String(b.fbp).slice(0, 200);

  const payload = {
    data: [{
      event_name: 'Lead',
      event_time: Math.floor(Date.now() / 1000),
      event_id: String(b.event_id).slice(0, 64),
      action_source: 'website',
      event_source_url: String(b.page_url || 'https://ebv.agency/').slice(0, 500),
      user_data: userData,
      custom_data: { content_category: String(b.service || '').slice(0, 100), value: Number(b.value) || 0, currency: 'AED' }
    }]
  };
  if (process.env.META_TEST_EVENT_CODE) payload.test_event_code = process.env.META_TEST_EVENT_CODE;

  const version = process.env.META_API_VERSION || 'v23.0';
  const url = `https://graph.facebook.com/${version}/${process.env.META_PIXEL_ID}/events` +
              `?access_token=${encodeURIComponent(process.env.META_CAPI_TOKEN)}`;

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!r.ok) console.error('Meta CAPI', r.status, await r.text());
    return { statusCode: r.ok ? 200 : 502, body: '' };
  } catch (e) {
    console.error('Meta CAPI', e);
    return { statusCode: 502, body: '' };
  }
};
