(function() {
  var modal = document.getElementById('contactModal');
  var modalClose = document.getElementById('modalClose');
  var contactForm = document.getElementById('contactForm');
  var formSuccess = document.getElementById('formSuccess');
  function openModal() { modal.classList.add('active'); document.body.style.overflow = 'hidden'; }
  function closeModal() { modal.classList.remove('active'); document.body.style.overflow = ''; }
  document.querySelectorAll('.open-modal').forEach(function(btn) { btn.addEventListener('click', openModal); });
  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', function(e) { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeModal(); });
  contactForm.addEventListener('submit', function(e) {
    e.preventDefault();
    var submitBtn = contactForm.querySelector('.modal-submit');
    submitBtn.textContent = 'Sending…';
    submitBtn.disabled = true;
    var data = Object.fromEntries(new FormData(contactForm));
    var eventId = window.ebvEventId ? window.ebvEventId() : '';
    var attr = window.ebvAttribution ? window.ebvAttribution() : {};
    var source = attr.utm_source || attr.first_utm_source || 'direct';
    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(Object.assign({}, attr, { access_key: '2b3f44d7-cdd6-4f09-a505-7517d2d55aeb', subject: 'New Project Inquiry from ' + data.name + ' [' + source + ']', from_name: data.name, replyto: data.email, name: data.name, email: data.email, phone: data.phone || 'N/A', service: data.service || 'N/A', message: data.message, event_id: eventId, redirect: false }))
    }).then(function(r) { return r.json(); }).then(function(res) {
      if (res.success) {
        // EBV tracking: conversion event + Meta CAPI, then thank-you page
        if (window.ebvLead) {
          window.ebvLead({
            event_id: eventId, form_id: 'start_a_project', service: data.service || '',
            email: data.email, phone: data.phone, name: data.name,
            onDone: function () { location.href = '/thank-you/?form=project'; }
          });
        } else { contactForm.style.display = 'none'; formSuccess.style.display = 'block'; setTimeout(closeModal, 3000); }
      }
      else { submitBtn.textContent = 'Try again'; submitBtn.disabled = false; }
    }).catch(function() { submitBtn.textContent = 'Try again'; submitBtn.disabled = false; });
  });
})();
