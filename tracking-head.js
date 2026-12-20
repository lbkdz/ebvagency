/* EBV tracking (1/2): Consent Mode v2 defaults + Google Tag Manager.
   Load in <head>, synchronously, before any other script:
   <script src="/tracking-head.js"></script>
   Replace GTM-XXXXXXX below with the real container ID. */
(function (w, d) {
  var GTM_ID = 'GTM-XXXXXXX';

  w.dataLayer = w.dataLayer || [];
  w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };

  // Everything is refused until the visitor chooses (GDPR for EU visitors, UAE PDPL).
  w.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    functionality_storage: 'granted',
    security_storage: 'granted',
    wait_for_update: 500
  });
  w.gtag('set', 'ads_data_redaction', true);
  w.gtag('set', 'url_passthrough', true);

  w.ebvConsent = function () {
    try { return JSON.parse(localStorage.getItem('ebv_consent')) || null; } catch (e) { return null; }
  };
  w.ebvApplyConsent = function (c) {
    w.gtag('consent', 'update', {
      analytics_storage: c.analytics ? 'granted' : 'denied',
      ad_storage: c.marketing ? 'granted' : 'denied',
      ad_user_data: c.marketing ? 'granted' : 'denied',
      ad_personalization: c.marketing ? 'granted' : 'denied'
    });
  };
  var saved = w.ebvConsent();
  if (saved) w.ebvApplyConsent(saved);

  // Google Tag Manager
  if (GTM_ID.indexOf('XXXX') === -1) {
    w.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var j = d.createElement('script');
    j.async = true;
    j.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    d.head.appendChild(j);
  }
})(window, document);
