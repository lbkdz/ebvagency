(function () {
  var form = document.getElementById('enquireForm');
  if (!form) return;
  var ok = document.getElementById('enquireSuccess');
  var err = document.getElementById('enquireError');
  var btn = form.querySelector('.enquire-submit');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    err.hidden = true;
    btn.textContent = 'Sending…';
    btn.disabled = true;
    var d = Object.fromEntries(new FormData(form));
    var eventId = window.ebvEventId ? window.ebvEventId() : '';
    var attr = window.ebvAttribution ? window.ebvAttribution() : {};
    var source = attr.utm_source || attr.first_utm_source || 'direct';
    var message = [
      'Placement: ' + d.placement,
      'Budget: ' + d.budget,
      'Interest: ' + d.interest,
      'Company: ' + (d.company || 'N/A'),
      '',
      d.message || '(no message)'
    ].join('\n');

    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(Object.assign({}, attr, {
        access_key: '2b3f44d7-cdd6-4f09-a505-7517d2d55aeb',
        subject: 'Media Enquiry from ' + d.name + ' [' + source + ']',
        from_name: d.name,
        replyto: d.email,
        name: d.name,
        email: d.email,
        phone: d.phone || 'N/A',
        service: 'Digital & Media — ' + d.interest,
        message: message,
        event_id: eventId,
        redirect: false
      }))
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (res.success) {
        // EBV tracking: conversion event + Meta CAPI, then thank-you page
        if (window.ebvLead) {
          window.ebvLead({
            event_id: eventId, form_id: 'media_enquiry', service: 'Digital & Media - ' + (d.interest || ''),
            email: d.email, phone: d.phone, name: d.name,
            onDone: function () { location.href = '/thank-you/?form=media'; }
          });
        } else { form.hidden = true; ok.hidden = false; }
      }
      else throw new Error('rejected');
    }).catch(function () {
      btn.textContent = 'Send Enquiry →';
      btn.disabled = false;
      err.hidden = false;
    });
  });
})();
