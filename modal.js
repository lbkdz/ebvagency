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
    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ access_key: '2b3f44d7-cdd6-4f09-a505-7517d2d55aeb', subject: 'New Project Inquiry from ' + data.name, from_name: data.name, replyto: data.email, name: data.name, email: data.email, phone: data.phone || 'N/A', service: data.service || 'N/A', message: data.message, redirect: false })
    }).then(function(r) { return r.json(); }).then(function(res) {
      if (res.success) { contactForm.style.display = 'none'; formSuccess.style.display = 'block'; setTimeout(closeModal, 3000); }
      else { submitBtn.textContent = 'Try again'; submitBtn.disabled = false; }
    }).catch(function() { submitBtn.textContent = 'Try again'; submitBtn.disabled = false; });
  });
})();
