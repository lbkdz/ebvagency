/* EBV tracking (2/2): cookie banner, lead source capture, click events, lead helper.
   Load at the end of <body>, before the form scripts:
   <script src="/tracking.js"></script>
   Needs /tracking-head.js in <head>. */
(function (w, d) {
  var dl = w.dataLayer = w.dataLayer || [];

  /* ---------- 1. Lead source: UTM and click IDs, kept 90 days ---------- */
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
              'gclid', 'gbraid', 'wbraid', 'fbclid', 'li_fat_id'];
  var TTL = 90 * 24 * 3600 * 1000, now = Date.now();
  var params = new URLSearchParams(location.search), hit = {};
  KEYS.forEach(function (k) { var v = params.get(k); if (v) hit[k] = v.slice(0, 200); });

  function read(name) {
    try { var o = JSON.parse(localStorage.getItem(name)); return o && now - o.ts < TTL ? o : null; }
    catch (e) { return null; }
  }
  function save(name, obj) { try { localStorage.setItem(name, JSON.stringify(obj)); } catch (e) {} }

  var touch = { ts: now, landing_page: location.pathname, referrer: (d.referrer || '').slice(0, 200) };
  Object.keys(hit).forEach(function (k) { touch[k] = hit[k]; });
  if (!read('ebv_first_touch')) save('ebv_first_touch', touch);
  if (Object.keys(hit).length) save('ebv_last_touch', touch);
  if (hit.fbclid) save('ebv_fbc', { ts: now, v: 'fb.1.' + now + '.' + hit.fbclid });

  // Flat object to add to every lead (last paid touch + first touch)
  w.ebvAttribution = function () {
    var f = read('ebv_first_touch') || {}, l = read('ebv_last_touch') || {}, out = {};
    KEYS.forEach(function (k) { if (l[k]) out[k] = l[k]; });
    out.first_utm_source = f.utm_source || (f.referrer && f.referrer.indexOf(location.host) === -1 ? 'referral' : 'direct');
    out.first_utm_campaign = f.utm_campaign || '';
    out.first_landing_page = f.landing_page || '';
    out.first_referrer = f.referrer || '';
    return out;
  };
  function cookie(n) { var m = d.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]+)')); return m ? m[1] : ''; }
  function fbc() { var c = cookie('_fbc'); if (c) return c; var s = read('ebv_fbc'); return s ? s.v : ''; }

  // Fill matching hidden inputs (utm_source, gclid, first_utm_source...) in any form on submit
  d.addEventListener('submit', function (e) {
    var a = w.ebvAttribution();
    Object.keys(a).forEach(function (k) {
      var f = e.target.elements && e.target.elements[k];
      if (f && f.type === 'hidden' && !f.value) f.value = a[k];
    });
  }, true);

  /* ---------- 2. Lead helper used by every form ---------- */
  // E.164; a number without country code is treated as a UAE number (+971)
  w.ebvPhone = function (p) {
    p = String(p || '').replace(/[^\d+]/g, '');
    if (!p) return '';
    if (p.indexOf('00') === 0) p = '+' + p.slice(2);
    if (p.charAt(0) !== '+') p = '+971' + p.replace(/^0/, '');
    return p;
  };
  w.ebvEventId = function () {
    return 'lead_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  };
  /* ebvLead({ event_id, form_id, service, value, email, phone, name, extra, onDone })
     Pushes generate_lead for GTM, sends the Meta Conversions API copy (with consent),
     then calls onDone once tags have fired (2.5 s max). */
  w.ebvLead = function (o) {
    var eventId = o.event_id || w.ebvEventId();
    var phone = w.ebvPhone(o.phone);
    var email = String(o.email || '').trim().toLowerCase();
    var done = false;
    function finish() { if (done) return; done = true; if (o.onDone) o.onDone(); }

    var c = w.ebvConsent && w.ebvConsent();
    if (c && c.marketing && email) {
      try {
        fetch('/.netlify/functions/meta-capi', {
          method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event_id: eventId, email: email, phone: phone, name: o.name || '',
            service: o.service || '', value: o.value || 0, page_url: location.href,
            fbc: fbc(), fbp: cookie('_fbp')
          })
        }).catch(function () {});
      } catch (e) {}
    }

    var a = w.ebvAttribution();
    var ev = {
      event: 'generate_lead',
      event_id: eventId,
      form_id: o.form_id || 'unknown',
      lead_service: o.service || 'N/A',
      value: o.value || 0,
      currency: 'AED',
      lead_source: a.utm_source || a.first_utm_source,
      user_data: { email: email, phone_number: phone },
      eventCallback: finish,
      eventTimeout: 2000
    };
    // o.extra: page-specific parameters (lead_tier, industry, budget_range...)
    if (o.extra) Object.keys(o.extra).forEach(function (k) { if (!(k in ev)) ev[k] = o.extra[k]; });
    dl.push(ev);
    setTimeout(finish, 2500); // GTM blocked or not loaded
    return eventId;
  };

  /* ---------- 3. Clicks: WhatsApp, phone, email, form opening ---------- */
  d.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a[href], .open-modal');
    if (!el) return;
    var href = el.getAttribute('href') || '';
    var sec = el.closest('section[id]');
    var where = el.classList.contains('whatsapp-float') ? 'float'
              : el.closest('footer') ? 'footer'
              : el.closest('.nav, .nav-mobile') ? 'nav'
              : el.closest('.hero') ? 'hero'
              : sec ? sec.id : 'page';
    var text = (el.textContent || '').trim().slice(0, 60);
    if (el.classList.contains('open-modal')) {
      dl.push({ event: 'form_open', form_id: 'start_a_project', cta_location: where, link_text: text });
    } else if (href.indexOf('wa.me') > -1 || href.indexOf('whatsapp') > -1) {
      dl.push({ event: 'contact_whatsapp', contact_method: 'whatsapp', cta_location: where, link_text: text });
    } else if (href.indexOf('tel:') === 0) {
      dl.push({ event: 'contact_call', contact_method: 'phone', cta_location: where, link_text: text });
    } else if (href.indexOf('mailto:') === 0) {
      dl.push({ event: 'contact_email', contact_method: 'email', cta_location: where, link_text: text });
    }
  }, true);

  // form_start: first field focused in any form
  var started = {};
  d.addEventListener('focusin', function (e) {
    var f = e.target.form; if (!f) return;
    var id = f.id || 'form';
    if (started[id]) return; started[id] = true;
    dl.push({ event: 'form_start', form_id: id });
  });

  /* ---------- 4. Cookie banner ---------- */
  var css = '.ebv-consent{position:fixed;left:24px;bottom:24px;z-index:99999;max-width:420px;background:#111;color:#fff;' +
    'padding:20px 22px;border:1px solid #333;font:400 13px/1.5 Inter,system-ui,sans-serif;cursor:auto}' +
    '.ebv-consent[hidden]{display:none}.ebv-consent a{color:#fff;text-decoration:underline;cursor:pointer}' +
    '.ebv-consent p{margin:0}.ebv-consent-actions{display:flex;gap:10px;margin-top:14px}' +
    '.ebv-consent button{flex:1;padding:10px 0;border:1px solid #fff;background:transparent;color:#fff;cursor:pointer;' +
    'font:600 11px Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}' +
    '.ebv-consent button[data-consent="accept"]{background:#fff;color:#111}' +
    '@media (max-width:600px){.ebv-consent{left:12px;right:12px;bottom:12px;max-width:none}}';
  var st = d.createElement('style'); st.textContent = css; d.head.appendChild(st);

  var box = d.createElement('div');
  box.className = 'ebv-consent';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Cookie consent');
  box.hidden = true;
  box.innerHTML = '<p>We use cookies to measure our audience and improve our advertising. ' +
    'You can accept or refuse them at any time. <a href="/privacy/">Privacy policy</a></p>' +
    '<div class="ebv-consent-actions"><button type="button" data-consent="reject">Refuse</button>' +
    '<button type="button" data-consent="accept">Accept</button></div>';
  d.body.appendChild(box);
  if (!w.ebvConsent()) box.hidden = false;

  box.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-consent]');
    if (!btn) return;
    var ok = btn.getAttribute('data-consent') === 'accept';
    var c = { analytics: ok, marketing: ok, ts: Date.now() };
    save('ebv_consent', c);
    w.ebvApplyConsent(c);
    dl.push({ event: 'consent_update', consent_marketing: ok });
    box.hidden = true;
  });
  d.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.ebv-cookie-settings')) { e.preventDefault(); box.hidden = false; }
  });
})(window, document);
