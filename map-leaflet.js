/* Interactive placement maps — one per city section on media.html.
   Pins come from data-lat / data-lng on each .media-card. Coordinates are
   approximate (landmark level) — refine them on the cards if needed. */
(function () {
  if (typeof L === 'undefined') return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  var ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
  var FOCUS = { dubai: 0.05 }; // degrees: initial view hugs the main cluster

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; }

  document.querySelectorAll('.media-city').forEach(function (section) {
    var el = section.querySelector('.media-map');
    var cards = Array.prototype.filter.call(section.querySelectorAll('.media-card'), function (c) { return c.dataset.lat; });
    if (!el || !cards.length) { if (el) el.remove(); return; }

    var map = L.map(el, { scrollWheelZoom: false, zoomControl: true, attributionControl: true, zoomSnap: 0.5 });
    L.tileLayer(TILES, { attribution: ATTR, maxZoom: 19 }).addTo(map);

    // wheel zoom only after the user clicks the map, so page scrolling never gets hijacked
    map.on('click focus', function () { map.scrollWheelZoom.enable(); el.setAttribute('data-lenis-prevent', ''); });
    el.addEventListener('mouseleave', function () { map.scrollWheelZoom.disable(); el.removeAttribute('data-lenis-prevent'); });

    var pins = [];
    cards.forEach(function (card, i) {
      var lat = parseFloat(card.dataset.lat), lng = parseFloat(card.dataset.lng);
      var n = i + 1;
      var icon = L.divIcon({ className: 'media-pin-wrap', html: '<span class="media-pin"><b>' + n + '</b></span>', iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -18] });
      var m = L.marker([lat, lng], { icon: icon, title: card.querySelector('h3').textContent, riseOnHover: true }).addTo(map);

      var img = card.querySelector('.media-photo img');
      var stat = card.querySelector('.media-stats div');
      var html = '<div class="map-pop">' +
        (img ? '<img src="' + esc(img.getAttribute('src')) + '" alt="" />' : '') +
        '<p class="map-pop-tag">' + esc(card.querySelector('.media-tag').textContent) + '</p>' +
        '<h4>' + esc(card.querySelector('h3').textContent) + '</h4>' +
        (stat ? '<p class="map-pop-stat"><b>' + esc(stat.querySelector('dt').textContent) + '</b> ' + esc(stat.querySelector('dd').textContent) + '</p>' : '') +
        '<div class="map-pop-actions"><button type="button" data-act="details">View details</button><button type="button" data-act="enquire">Enquire</button></div></div>';
      m.bindPopup(html, { minWidth: 220, maxWidth: 240 });
      m.on('popupopen', function (e) {
        var root = e.popup.getElement();
        root.querySelector('[data-act="details"]').onclick = function () { goCard(card); };
        root.querySelector('[data-act="enquire"]').onclick = function () { enquire(card); };
      });
      m.on('mouseover', function () { card.classList.add('is-active'); });
      m.on('mouseout', function () { card.classList.remove('is-active'); });

      // number badge + locate button on the card
      var photo = card.querySelector('.media-photo');
      var badge = document.createElement('span'); badge.className = 'media-pin-no'; badge.textContent = n; badge.setAttribute('aria-hidden', 'true');
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'media-locate';
      btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg> Map';
      btn.setAttribute('aria-label', 'Show ' + card.querySelector('h3').textContent + ' on the map');
      btn.addEventListener('click', function () { locate(m, [lat, lng]); });
      photo.appendChild(badge); photo.appendChild(btn);
      card.addEventListener('mouseenter', function () { m.getElement() && m.getElement().classList.add('is-active'); });
      card.addEventListener('mouseleave', function () { m.getElement() && m.getElement().classList.remove('is-active'); });
      pins.push({ m: m, ll: [lat, lng] });
    });

    function locate(marker, ll) {
      var top = el.getBoundingClientRect().top + window.scrollY - 90;
      if (window._lenis) window._lenis.scrollTo(top, { duration: 0.9 }); else window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
      setTimeout(function () {
        if (reduce) map.setView(ll, 15); else map.flyTo(ll, 15, { duration: 1.1 });
        setTimeout(function () { marker.openPopup(); }, reduce ? 0 : 1150);
      }, 350);
    }
    function goCard(card) {
      var top = card.getBoundingClientRect().top + window.scrollY - 110;
      if (window._lenis) window._lenis.scrollTo(top, { duration: 0.9 }); else window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
      card.classList.add('is-active'); setTimeout(function () { card.classList.remove('is-active'); }, 1800);
    }
    function enquire(card) {
      var sel = document.getElementById('ePlacement');
      if (sel) Array.prototype.forEach.call(sel.options, function (o) { if (o.text === card.dataset.placement) sel.value = o.value; });
      var f = document.getElementById('enquire');
      if (f) { var top = f.getBoundingClientRect().top + window.scrollY - 20; if (window._lenis) window._lenis.scrollTo(top, { duration: 1 }); else window.scrollTo({ top: top, behavior: 'smooth' }); }
    }

    // initial view: the main cluster, with a "Show all" control for outliers
    var all = L.latLngBounds(pins.map(function (p) { return p.ll; }));
    var focusR = FOCUS[section.id];
    var view = all;
    if (focusR) {
      var mLat = median(pins.map(function (p) { return p.ll[0]; })), mLng = median(pins.map(function (p) { return p.ll[1]; }));
      var near = pins.filter(function (p) { return Math.hypot(p.ll[0] - mLat, p.ll[1] - mLng) <= focusR; });
      if (near.length >= 2) view = L.latLngBounds(near.map(function (p) { return p.ll; }));
    }
    function fit(b) { map.fitBounds(b, { padding: [50, 50], maxZoom: 14, animate: false }); }
    fit(view);
    if (pins.length === 1) map.setView(pins[0].ll, 14);

    if (view !== all) {
      var Ctl = L.Control.extend({ options: { position: 'topright' }, onAdd: function () {
        var b = L.DomUtil.create('button', 'map-showall'); b.type = 'button'; b.textContent = 'Show all'; var wide = false;
        L.DomEvent.disableClickPropagation(b);
        b.addEventListener('click', function () { wide = !wide; b.textContent = wide ? 'Zoom to centre' : 'Show all'; map.fitBounds(wide ? all : view, { padding: [50, 50], maxZoom: 14, animate: !reduce }); });
        return b; } });
      map.addControl(new Ctl());
    }
    // map was hidden by reveal animation at init time on some browsers
    setTimeout(function () { map.invalidateSize(); }, 600);
    window.addEventListener('resize', function () { map.invalidateSize(); });
  });
})();
