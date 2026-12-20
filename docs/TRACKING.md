# EBV website: tracking release v2 (built from lbkdz/ebvagency, main, 20 Dec 2026)

Shared tracking for ebv.agency (GTM, consent, lead source, conversions).

Changed files
- index.html, media.html: one line in <head> (/tracking-head.js), /tracking.js before modal.js,
  "Privacy" and "Cookie settings" links in the footer. index.html: old commented GA4 snippet removed.
- modal.js (Start a Project) and enquire.js (media enquiry): lead source sent with every lead
  (subject shows it, e.g. "[meta]"), generate_lead event, Meta CAPI, then redirect to /thank-you/.
  Same Web3Forms key as today.

New files
- tracking-head.js: Consent Mode v2 (everything refused by default) + Google Tag Manager.
- tracking.js: cookie banner, UTM/gclid/fbclid capture (90 days), click events
  (contact_whatsapp, contact_call, contact_email, form_open, form_start), ebvLead() helper.
- thank-you/index.html: thank-you page (noindex), pushes thank_you_view.
- privacy/index.html: privacy policy (20 Dec 2026, 24-month retention, Dubai address without street). Have it reviewed by a legal adviser when possible.
- netlify/functions/meta-capi.js: Meta Conversions API (hashes email/phone/name server side).

To switch tracking on
1. Done: tracking-head.js uses GTM-M7WZ75QG. Tags are configured inside GTM, not in the code
   (see the tracking plan doc).
2. Optional: Netlify > Site configuration > Environment variables: META_CAPI_TOKEN
   (+ META_TEST_EVENT_CODE while testing only). Then trigger a redeploy.

Any new page (e.g. /events-billboards/): add <script src="/tracking-head.js"></script> right after
<meta charset>, and <script src="/tracking.js"></script> before the page's own scripts. Forms call
window.ebvLead({ event_id, form_id, service, value, email, phone, name, extra, onDone }).

Tested locally in headless Chrome: banner accept/refuse/reopen, consent kept across pages,
UTM + fbclid captured and sent with both forms, generate_lead + user_data, CAPI payload only with
consent, redirect to /thank-you/ from both forms, no JS errors. Not tested with real GTM,
Web3Forms delivery or ad accounts.

## GTM container import (docs/gtm-container-ebv.json)

GTM > Admin > Import container > choose docs/gtm-container-ebv.json > workspace "Default" >
option **Merge** > "Rename conflicting tags, triggers and variables" > Confirm. Then Preview, test, Submit.

What it contains
- Meta Pixel 1233861615882341 (automatic events off): Base on all pages and on consent_update;
  Events: Lead (generate_lead, eventID for deduplication with the Conversions API), Contact
  (WhatsApp, phone, email clicks), FormOpen. Both tags require ad_storage consent.
- GA4 (G-8ERW7N955G, web stream https://ebv.agency): Google tag + events generate_lead, contact_*,
  form_open/form_start. Consent Mode decides cookies. In GA4, mark generate_lead as a key event.
- Not yet included: Google Ads and LinkedIn (no accounts yet).

Conversions API: the Pixel ID is in the code. The function does nothing until the secret token is set.
Optional, later (Netlify only, never in this public repo):
META_CAPI_TOKEN = (Events Manager > Pixel > Settings > Conversions API > Generate access token).
