/* Interactive 3D placement maps — one per city section on media.html.
   MapLibre GL (WebGL) + OpenFreeMap vector tiles (3D buildings from zoom 14).
   Pins come from data-lat / data-lng on each .media-card (approximate, landmark level).
   Without WebGL, falls back to the flat Leaflet maps in map-leaflet.js. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STYLE = 'https://tiles.openfreemap.org/styles/liberty';
  // initial view hugs the main cluster of each city (degrees from the median pin); others show every pin
  var FOCUS = { dubai: 0.05, 'abu-dhabi': 0.03 };
  var TILT = 58, BEARING = -18;

  function hasWebGL() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
  }
  function loadScript(src, cb) { var s = document.createElement('script'); s.src = src; s.onload = cb; document.head.appendChild(s); }
  function fallback() {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'vendor/leaflet/leaflet.css'; document.head.appendChild(l);
    loadScript('vendor/leaflet/leaflet.js', function () { loadScript('map-leaflet.js'); });
  }
  if (typeof maplibregl === 'undefined' || !hasWebGL()) { fallback(); return; }

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  // start heavy work only when the element is close to the viewport
  function onNear(el, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); fn(); } }, { rootMargin: '400px 0px' });
    io.observe(el);
  }
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; }
  function scrollToY(y, dur) {
    if (window._lenis) window._lenis.scrollTo(y, { duration: dur }); else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  }

  // desaturate every colour in a style value (strings, or nested expressions) — avoids a costly CSS filter on the canvas
  function grey(v) {
    if (Array.isArray(v)) return v.map(grey);
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = grey(v[k]); }); return o; }
    if (typeof v !== 'string') return v;
    var m;
    if ((m = v.match(/^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%(.*)\)$/))) return 'hsl(' + m[1] + ',' + (parseFloat(m[2]) * 0.08).toFixed(1) + '%,' + m[3] + '%' + (m[4] || '') + ')';
    if ((m = v.match(/^#([0-9a-f]{6})$/i))) { var n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, y = Math.round(0.3 * r + 0.59 * g + 0.11 * b); return 'rgb(' + y + ',' + y + ',' + y + ')'; }
    if ((m = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(.*)\)$/))) { var y2 = Math.round(0.3 * m[1] + 0.59 * m[2] + 0.11 * m[3]); return 'rgb(' + y2 + ',' + y2 + ',' + y2 + (m[4] || '') + ')'; }
    return v;
  }

  // monochrome, 3D-friendly version of the OpenFreeMap "liberty" style
  var stylePromise = fetch(STYLE).then(function (r) { return r.json(); }).then(function (st) {
    st.layers.forEach(function (l) { if (l.paint) Object.keys(l.paint).forEach(function (k) { if (/color$/.test(k)) l.paint[k] = grey(l.paint[k]); }); });
    st.layers.forEach(function (l) {
      if (l.id === 'building-3d') {
        l.paint['fill-extrusion-color'] = ['interpolate', ['linear'], ['get', 'render_height'], 0, '#e6e3dc', 150, '#d3cfc5', 400, '#bcb6a8'];
        l.paint['fill-extrusion-opacity'] = 0.95;
      }
    });
    return st;
  });

  // "illustrated" look (white land, blue water, gold roads, no POI clutter) — used by maps flagged data-style="flat"
  function flatStyle(src) {
    var st = JSON.parse(JSON.stringify(src));
    var GOLD = '#f2c75c', GOLD_D = '#e0b24a', WATER = '#9db2d8';
    st.layers.forEach(function (l) {
      var id = l.id, p = l.paint || (l.paint = {}), lay = l.layout || (l.layout = {});
      if (l.type === 'background') p['background-color'] = '#f7f7f6';
      else if (id === 'water') p['fill-color'] = WATER;
      else if (/^waterway/.test(id) && l.type === 'line') p['line-color'] = WATER;
      else if (/^(park|landcover|landuse)/.test(id) && l.type === 'fill') { p['fill-color'] = '#efefed'; delete p['fill-pattern']; }
      else if (id === 'aeroway_fill') p['fill-color'] = '#ececea';
      else if (id === 'building') { p['fill-color'] = '#e8e8e6'; p['fill-opacity'] = 1; }
      else if (l.type !== 'line') { /* only line layers below */ }
      else if (/^(road|bridge|tunnel)_(motorway|trunk_primary)_casing$/.test(id)) p['line-color'] = GOLD_D;
      else if (/^(road|bridge|tunnel)_(motorway|trunk_primary)$/.test(id)) p['line-color'] = GOLD;
      else if (/^(road|bridge|tunnel)_(motorway_link|link|secondary_tertiary)_casing$/.test(id)) p['line-color'] = '#ead9a8';
      else if (/^(road|bridge|tunnel)_(motorway_link|link|secondary_tertiary)$/.test(id)) p['line-color'] = '#fbefc4';
      else if (/^(road|bridge|tunnel)_(minor|street|service_track|path_pedestrian)/.test(id)) p['line-color'] = /casing/.test(id) ? '#e4e4e2' : '#ffffff';
      if (l.type === 'symbol' && /^(poi|highway-shield|road_shield|housenumber|road_one_way|airport|aerodrome)/.test(id)) lay.visibility = 'none';
      if (id === 'building-3d') lay.visibility = 'none';
    });
    return st;
  }

  document.querySelectorAll('.media-city').forEach(function (section) {
    var el = section.querySelector('.media-map');
    var cards = Array.prototype.filter.call(section.querySelectorAll('.media-card'), function (c) { return c.dataset.lat; });
    if (!el || !cards.length) { if (el) el.remove(); return; }
    el.classList.add('is-gl');
    var flat = el.dataset.style === 'flat';
    if (flat) el.classList.add('is-flat');

    onNear(el, function () { stylePromise.then(function (style) {
      var pts = cards.map(function (c) { return [parseFloat(c.dataset.lng), parseFloat(c.dataset.lat)]; });
      var map = new maplibregl.Map({
        container: el, style: flat ? flatStyle(style) : style, center: pts[0], zoom: 11, pitch: 0, bearing: 0,
        attributionControl: { compact: true }, maxPitch: 75
      });
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');
      // page scrolling must never be captured by the map: wheel zoom only after a click, one-finger touch scrolls the page
      map.scrollZoom.disable();
      map.on('click', function () { map.scrollZoom.enable(); el.setAttribute('data-lenis-prevent', ''); });
      el.addEventListener('mouseleave', function () { map.scrollZoom.disable(); el.removeAttribute('data-lenis-prevent'); });
      if (window.matchMedia('(hover: none)').matches) map.dragPan.disable();

      var bounds = function (arr) { return arr.reduce(function (b, p) { return b.extend(p); }, new maplibregl.LngLatBounds(arr[0], arr[0])); };
      var all = bounds(pts), view = all, focused = false;
      var r = FOCUS[section.id];
      if (r) {
        var mLng = median(pts.map(function (p) { return p[0]; })), mLat = median(pts.map(function (p) { return p[1]; }));
        var near = pts.filter(function (p) { return Math.hypot(p[0] - mLng, p[1] - mLat) <= r; });
        if (near.length >= 2) { view = bounds(near); focused = true; }
      }
      function fit(b, tilted, animate) {
        map.fitBounds(b, { padding: { top: 70, bottom: 60, left: 60, right: 60 }, maxZoom: 15.2, pitch: tilted ? TILT : 0, bearing: tilted ? BEARING : 0, duration: animate && !reduce ? 1400 : 0 });
      }
      if (pts.length === 1) map.jumpTo({ center: pts[0], zoom: 15, pitch: TILT, bearing: BEARING }); else fit(view, focused && !flat, false);

      var markers = [];
      cards.forEach(function (card, i) {
        var n = i + 1, lngLat = pts[i];
        var pin = document.createElement('div'); pin.className = 'media-pin-wrap';
        if (flat) {
          pin.classList.add('flat-pin', i % 2 ? 'lab-l' : 'lab-r');
          pin.innerHTML = '<svg class="flat-pin-svg" width="34" height="44" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 43C17 43 2 27.5 2 16.5a15 15 0 0 1 30 0C32 27.5 17 43 17 43z" fill="#111" stroke="#c9a96e" stroke-width="2"/></svg><b class="flat-pin-no">' + n + '</b><span class="flat-pin-label">' + esc(card.querySelector('h3').textContent) + '</span>';
        } else pin.innerHTML = '<span class="media-pin"><b>' + n + '</b></span>';
        pin.setAttribute('role', 'button'); pin.setAttribute('aria-label', card.querySelector('h3').textContent);
        var img = card.querySelector('.media-photo img');
        var stat = card.querySelector('.media-stats div');
        var html = '<div class="map-pop">' +
          (img ? '<img src="' + esc(img.getAttribute('src')) + '" alt="" />' : '') +
          '<p class="map-pop-tag">' + esc(card.querySelector('.media-tag').textContent) + '</p>' +
          '<h4>' + esc(card.querySelector('h3').textContent) + '</h4>' +
          (stat ? '<p class="map-pop-stat"><b>' + esc(stat.querySelector('dt').textContent) + '</b> ' + esc(stat.querySelector('dd').textContent) + '</p>' : '') +
          '<div class="map-pop-actions"><button type="button" data-act="details">View details</button><button type="button" data-act="enquire">Enquire</button></div></div>';
        var off = flat ? { top: [0, 0], 'top-left': [0, 0], 'top-right': [0, 0], bottom: [0, -46], 'bottom-left': [0, -46], 'bottom-right': [0, -46], left: [10, -24], right: [-10, -24] } : 22;
        var popup = new maplibregl.Popup({ offset: off, maxWidth: '240px', closeButton: true }).setHTML(html);
        popup.on('open', function () {
          var root = popup.getElement();
          root.querySelector('[data-act="details"]').onclick = function () { goCard(card); };
          root.querySelector('[data-act="enquire"]').onclick = function () { enquire(card); };
        });
        var marker = new maplibregl.Marker({ element: pin, anchor: flat ? 'bottom' : 'center' }).setLngLat(lngLat).setPopup(popup).addTo(map);
        pin.addEventListener('mouseenter', function () { card.classList.add('is-active'); });
        pin.addEventListener('mouseleave', function () { card.classList.remove('is-active'); });
        card.addEventListener('mouseenter', function () { pin.classList.add('is-active'); });
        card.addEventListener('mouseleave', function () { pin.classList.remove('is-active'); });
        markers.push(marker);

        // number badge + locate button on the card
        var photo = card.querySelector('.media-photo');
        var badge = document.createElement('span'); badge.className = 'media-pin-no'; badge.textContent = n; badge.setAttribute('aria-hidden', 'true');
        var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'media-locate';
        btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg> Map';
        btn.setAttribute('aria-label', 'Show ' + card.querySelector('h3').textContent + ' on the 3D map');
        btn.addEventListener('click', function () { locate(marker, lngLat); });
        photo.appendChild(badge); photo.appendChild(btn);
      });

      function closePopups() { markers.forEach(function (m) { if (m.getPopup().isOpen()) m.togglePopup(); }); }
      function locate(marker, lngLat) {
        scrollToY(el.getBoundingClientRect().top + window.scrollY - 90, 0.9);
        closePopups();
        setTimeout(function () {
          var opts = flat ? { center: lngLat, zoom: 15.6, pitch: 0, bearing: 0 } : { center: lngLat, zoom: 16.3, pitch: 64, bearing: BEARING - 10 };
          map.once('moveend', function () { if (!marker.getPopup().isOpen()) marker.togglePopup(); });
          if (reduce) map.jumpTo(opts); else map.flyTo(Object.assign({ duration: 2600, essential: false }, opts));
          if (reduce) setTimeout(function () { map.fire('moveend'); }, 0);
        }, 400);
      }
      function goCard(card) {
        scrollToY(card.getBoundingClientRect().top + window.scrollY - 110, 0.9);
        card.classList.add('is-active'); setTimeout(function () { card.classList.remove('is-active'); }, 1800);
      }
      function enquire(card) {
        var sel = document.getElementById('ePlacement');
        if (sel) Array.prototype.forEach.call(sel.options, function (o) { if (o.text === card.dataset.placement) sel.value = o.value; });
        var f = document.getElementById('enquire');
        if (f) scrollToY(f.getBoundingClientRect().top + window.scrollY - 20, 1);
      }

      // controls: 2D/3D toggle and (when the city has outliers) zoom-out-to-all
      var bar = document.createElement('div'); bar.className = 'map-bar';
      var tilt = document.createElement('button'); tilt.type = 'button'; tilt.className = 'map-btn';
      function syncTilt() { tilt.textContent = map.getPitch() > 5 ? '2D' : '3D'; }
      tilt.addEventListener('click', function () { map.easeTo({ pitch: map.getPitch() > 5 ? 0 : TILT, bearing: map.getPitch() > 5 ? 0 : BEARING, duration: reduce ? 0 : 900 }); });
      map.on('pitchend', syncTilt); syncTilt();
      if (flat) { var syncLabels = function () { el.classList.toggle('labels-off', map.getZoom() < 12.2); }; map.on('zoom', syncLabels); map.on('load', syncLabels); syncLabels(); }
      if (flat) map.on('pitch', function () { if (map.getLayer('building-3d')) map.setLayoutProperty('building-3d', 'visibility', map.getPitch() > 5 ? 'visible' : 'none'); });
      bar.appendChild(tilt);
      if (focused) {
        var wide = false, show = document.createElement('button'); show.type = 'button'; show.className = 'map-btn'; show.textContent = 'Show all';
        show.addEventListener('click', function () { wide = !wide; show.textContent = wide ? 'Zoom to centre' : 'Show all'; closePopups(); fit(wide ? all : view, !wide && !flat, true); });
        bar.appendChild(show);
      }
      el.appendChild(bar);
      window.addEventListener('resize', function () { map.resize(); });
    }).catch(function () { el.remove(); }); });
  });
})();
