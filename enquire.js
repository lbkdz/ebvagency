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
      body: JSON.stringify({
        access_key: '4976c216-4111-44aa-ac63-5a25d5d3dfef',
        subject: 'Media Enquiry from ' + d.name,
        from_name: d.name,
        replyto: d.email,
        name: d.name,
        email: d.email,
        phone: d.phone || 'N/A',
        service: 'Digital & Media — ' + d.interest,
        message: message,
        redirect: false
      })
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (res.success) { form.hidden = true; ok.hidden = false; }
      else throw new Error('rejected');
    }).catch(function () {
      btn.textContent = 'Send Enquiry →';
      btn.disabled = false;
      err.hidden = false;
    });
  });
})();
