/* Orcha Events musician page
   Usage in a Squarespace Code block:
     <div id="musician-page" data-musician="lee"></div>
     <script>
     fetch('https://raw.githubusercontent.com/conorclmurphy/Orcha-code/main/musician-page.js', {cache: 'no-cache'})
       .then(function (r) { return r.text(); })
       .then(function (t) { var s = document.createElement('script'); s.textContent = t; document.body.appendChild(s); });
     </script>
   Change data-musician to the musician's "slug" from musicians.json.
   Same look as the venue pages. */
(function () {
  // After sending: show the date and email they entered so they can spot a wrong year or a typo (like on Clinch Music)
  function doneCheck(d, e) {
    var esc2 = function (s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''), nice = d, past = false;
    if (m) { var dt = new Date(+m[1], +m[2] - 1, +m[3]), t0 = new Date(); t0.setHours(0, 0, 0, 0); past = dt < t0; try { nice = dt.toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (x) {} }
    if (!d && !e) return '';
    return '<div class="vp-done-check"><p class="vp-done-h">Please double-check your details:</p>'
      + (d ? '<p><strong>Event date:</strong> ' + esc2(nice) + '</p>' : '')
      + (past ? '<p class="vp-done-warn">This date has already passed. Did you mean a different year?</p>' : '')
      + (e ? '<p><strong>Email:</strong> ' + esc2(e) + '</p>' : '')
      + '<p class="vp-done-s">If either of these is wrong, please send the form again with the right details.</p></div>'
      + '<style>.vp-done-check{margin-top:16px;padding:14px 16px;border:1px solid rgba(235,252,114,.45);border-radius:12px;background:rgba(235,252,114,.07)}.vp-done-check p{margin:.3em 0;font-size:16px;line-height:1.45}.vp-done-check .vp-done-h{margin-top:0;font-weight:600}.vp-done-check .vp-done-warn{font-weight:700;color:#e8a33d}.vp-done-check .vp-done-s{margin:.7em 0 0;font-size:14px;opacity:.85}</style>';
  }

  var DATA_URL = 'https://raw.githubusercontent.com/conorclmurphy/Orcha-code/main/musicians-orcha.json';
  var VENUES_URL = 'https://raw.githubusercontent.com/conorclmurphy/Orcha-code/main/venues-orcha.json';
  var HLS_URL = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js';
  var FORM_URL = 'https://api.web3forms.com/submit';
  var FALLBACK_ENQUIRY = 'https://www.orchaevents.com/home#enquiremain';
  var root = document.getElementById('musician-page');
  if (!root) return;

  // Paint the whole page section black so there's no patterned or lighter band around this page
  (function () {
    var sec = root.closest('section');
    if (!sec) return;
    sec.style.backgroundColor = '#212e21';
    var sb = sec.querySelector('.section-background');
    if (sb) { sb.style.backgroundColor = '#212e21'; Array.prototype.forEach.call(sb.children, function (c) { c.style.opacity = '0'; }); }
  })();
  var slug = '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Themed video controls (replaces the browser's own grey controls): play/pause, progress, time, sound, full screen.
  var IC = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5l13 7.5-13 7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>',
    vol: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>',
    mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>'
  };
  // Start videos at 720p (sharp on a phone, quick to begin) and let the player step up to 1080p once it's running,
  // rather than waiting for a full 1080p chunk before anything plays.
  function vpStartLevel(lv) {
    // smallest version that is at least 540p (so 720p if there is one, otherwise 1080p); never the 360p one
    var best = -1, top = 0, sh = function (l) { return Math.min(l.width || l.height || 0, l.height || l.width || 0); };
    lv.forEach(function (l, i) {
      if (sh(l) > sh(lv[top])) top = i;
      if (sh(l) >= 540 && (best === -1 || sh(l) < sh(lv[best]))) best = i;
    });
    return best === -1 ? top : best;
  }
  function vpFull(wrap, el, land) {
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    var done = function () { if (land) try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} };
    if (wrap.requestFullscreen) wrap.requestFullscreen().then(done).catch(function () { if (el.webkitEnterFullscreen) el.webkitEnterFullscreen(); });
    else if (wrap.webkitRequestFullscreen) { wrap.webkitRequestFullscreen(); done(); }
    else if (el.webkitEnterFullscreen) el.webkitEnterFullscreen();
  }
  function vpTime(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); }
  function vpCtl(wrap, el, opts) {
    opts = opts || {};
    if (wrap.querySelector('.vp-ctl')) return;
    var c = document.createElement('div');
    c.className = 'vp-ctl';
    c.innerHTML = '<button type="button" class="vp-c-pp" aria-label="Pause">' + IC.pause + '</button>'
      + '<div class="vp-c-bar" role="slider" aria-label="Seek" tabindex="0"><i class="vp-c-buf"></i><i class="vp-c-fill"></i></div>'
      + '<span class="vp-c-t">0:00</span>'
      + '<button type="button" class="vp-c-m" aria-label="Mute">' + IC.vol + '</button>'
      + (opts.noFull ? '' : '<button type="button" class="vp-c-f" aria-label="Full screen">' + IC.full + '</button>');
    wrap.appendChild(c);
    var pp = c.querySelector('.vp-c-pp'), bar = c.querySelector('.vp-c-bar'), fill = c.querySelector('.vp-c-fill'), buf = c.querySelector('.vp-c-buf'),
      tt = c.querySelector('.vp-c-t'), mu = c.querySelector('.vp-c-m'), fu = c.querySelector('.vp-c-f'), idle = null;
    function toggle() { if (el.paused || el.ended) { var pr = el.play(); if (pr && pr.catch) pr.catch(function () {}); } else el.pause(); }
    function wake() { wrap.classList.remove('vp-idle'); clearTimeout(idle); if (!el.paused) idle = setTimeout(function () { wrap.classList.add('vp-idle'); }, 2500); }
    function sync() {
      var d = el.duration || 0;
      fill.style.width = d ? (el.currentTime / d * 100) + '%' : '0';
      try { if (el.buffered.length && d) buf.style.width = (el.buffered.end(el.buffered.length - 1) / d * 100) + '%'; } catch (e) {}
      tt.textContent = vpTime(el.currentTime) + (d && isFinite(d) ? ' / ' + vpTime(d) : '');
    }
    function icons() {
      pp.innerHTML = el.paused ? IC.play : IC.pause; pp.setAttribute('aria-label', el.paused ? 'Play' : 'Pause');
      mu.innerHTML = el.muted ? IC.mute : IC.vol; mu.setAttribute('aria-label', el.muted ? 'Unmute' : 'Mute');
    }
    el.removeAttribute('controls');
    el.addEventListener('play', function () {
      // only one video plays at a time
      Array.prototype.forEach.call(document.querySelectorAll('#musician-page video'), function (o) { if (o !== el && !o.paused) o.pause(); });
      wrap.classList.add('vp-playing'); wrap.classList.remove('vp-paused'); icons(); wake();
    });
    el.addEventListener('pause', function () { if (!el.ended) wrap.classList.add('vp-paused'); icons(); wake(); });
    el.addEventListener('ended', function () { wrap.classList.remove('vp-paused'); icons(); });
    el.addEventListener('timeupdate', sync); el.addEventListener('progress', sync); el.addEventListener('loadedmetadata', sync);
    el.addEventListener('volumechange', icons);
    el.addEventListener('click', function () { if (wrap.classList.contains('vp-playing')) toggle(); });
    wrap.addEventListener('mousemove', wake); wrap.addEventListener('touchstart', wake, { passive: true });
    pp.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
    mu.addEventListener('click', function (e) { e.stopPropagation(); el.muted = !el.muted; });
    function seek(e) { var r = bar.getBoundingClientRect(), x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; if (el.duration) el.currentTime = Math.max(0, Math.min(1, x / r.width)) * el.duration; sync(); }
    var drag = false;
    bar.addEventListener('pointerdown', function (e) { e.stopPropagation(); drag = true; seek(e); try { bar.setPointerCapture(e.pointerId); } catch (x) {} });
    bar.addEventListener('pointermove', function (e) { if (drag) seek(e); });
    bar.addEventListener('pointerup', function () { drag = false; });
    bar.addEventListener('click', function (e) { e.stopPropagation(); });
    bar.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') el.currentTime += 5; else if (e.key === 'ArrowLeft') el.currentTime -= 5; });
    if (fu) fu.addEventListener('click', function (e) {
      e.stopPropagation();
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      vpFull(wrap, el, !!wrap.closest('.vp-crop'));
    });
    icons(); sync();
  }

  function firstSentence(t) {
    t = String(t || ''); var re = /[.!?](\s|$)/g, m;
    while ((m = re.exec(t))) { if (!/(^|[\s.])[A-Z]$/.test(t.slice(0, m.index))) return t.slice(0, m.index + 1); }
    return t;
  }

  // Fonts and styles, scoped to #musician-page so they don't affect the rest of the site.
  if (!document.getElementById('vp-fonts')) {
    var f = document.createElement('link');
    f.id = 'vp-fonts'; f.rel = 'stylesheet';
    f.href = 'https://fonts.googleapis.com/css2?family=Sansita:wght@400;700&family=Nunito+Sans:wght@400;600;700&display=swap';
    document.head.appendChild(f);
  }
  var css = '\
#musician-page{--vp-radius:14px;--vp-radius-sm:10px;--vp-bg:#212e21;--vp-surface:#2c3b2c;--vp-ink:#f4f3e8;--vp-muted:#c4c3b2;--vp-line:#3d503d;--vp-bottle:#182218;--vp-brass:#ebfc72;--vp-accent-text:#ebfc72;--vp-on-dark:#f4f3e8;\
--vp-display:"Sansita",Georgia,serif;--vp-body:"Nunito Sans",Arial,sans-serif;\
background:var(--vp-bg);color:var(--vp-ink);font-family:var(--vp-body);font-size:16px;line-height:1.65;font-weight:400;text-align:left}\
#musician-page[data-theme="light"]{--vp-bg:#f4f3e8;--vp-surface:#f7f6ec;--vp-ink:#212e21;--vp-muted:#4f5e4f;--vp-line:#dcdbc9;--vp-bottle:#212e21;--vp-accent-text:#1b7f7a}\
#musician-page *{box-sizing:border-box}\
#musician-page h1,#musician-page h2,#musician-page h3{font-family:var(--vp-display);font-weight:400;letter-spacing:-.01em;text-transform:none;color:inherit;text-wrap:balance}\
#musician-page p{margin:0}\
#musician-page .vp-pad{padding-left:max(16px,4vw);padding-right:max(16px,4vw)}\
#musician-page .vp-hero{position:relative;z-index:0;min-height:min(70vh,600px);display:flex;align-items:flex-end;color:var(--vp-on-dark);background:#212e21;overflow:hidden}\
#musician-page .vp-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;max-width:none}\
#musician-page .vp-hero:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(0,0,0,.85) 100%)}\
#musician-page .vp-hero:before{content:"";position:absolute;left:0;right:0;top:0;height:35%;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(24,34,24,.6) 0%,rgba(24,34,24,0) 100%)}\
#musician-page .vp-hero-in{position:relative;z-index:1;width:100%;padding-top:48px;padding-bottom:40px}\
#musician-page .vp-eyebrow{font-size:12px;letter-spacing:.18em;text-transform:uppercase;font-weight:500}\
#musician-page .vp-hero h1{font-size:clamp(40px,7vw,76px);line-height:1.02;margin:10px 0 12px;color:var(--vp-on-dark)}\
#musician-page .vp-lede{max-width:56ch;font-size:18px;opacity:.92}\
#musician-page .vp-facts{background:var(--vp-bottle);color:var(--vp-on-dark);display:flex;flex-wrap:wrap;gap:20px 40px;align-items:center;padding-top:22px;padding-bottom:22px}\
#musician-page .vp-fact span{display:block;font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.75}\
#musician-page .vp-fact strong{font-family:var(--vp-display);font-weight:400;font-size:24px;color:var(--vp-brass)}\
#musician-page .vp-btn{display:inline-block;margin-left:auto;text-decoration:none;font-weight:500;letter-spacing:.04em;padding:14px 26px;border-radius:999px;background:var(--vp-brass);color:#212e21;border:0}\
#musician-page .vp-btn:focus-visible,#musician-page button:focus-visible{outline:2px solid var(--vp-brass);outline-offset:3px}\
#musician-page .vp-body{display:grid;grid-template-columns:minmax(0,1fr) clamp(340px,26vw,400px);gap:clamp(40px,4vw,72px);align-items:start;max-width:none;margin:0;padding-top:72px;padding-bottom:72px}\
#musician-page .vp-main{display:grid;gap:72px;min-width:0;container-type:inline-size}\
#musician-page .vp-aside{position:sticky;top:var(--vp-sticky-top,24px);min-width:0}\
#musician-page .vp-main h2{font-size:clamp(28px,4vw,40px);margin:0 0 20px;color:var(--vp-ink)}\
#musician-page .vp-about p{font-size:20px;max-width:62ch}\
#musician-page .vp-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:24px 48px;align-items:start}\
#musician-page .vp-space{display:grid;grid-template-columns:minmax(0,1fr);gap:24px 48px;padding:36px 0;border-bottom:1px solid var(--vp-line);align-items:center}\
#musician-page .vp-space.vp-has-video{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr)}\
#musician-page .vp-space{align-items:start}\
#musician-page .vp-space-text{display:grid;gap:10px;min-width:0}\
#musician-page .vp-spaces{border-top:1px solid var(--vp-line)}\
#musician-page .vp-space h3{font-size:24px;margin:0}\
#musician-page .vp-cap{color:var(--vp-accent-text);font-size:14px;font-weight:500}\
#musician-page .vp-space p{color:var(--vp-muted);max-width:62ch}\
#musician-page .vp-capnote{margin-top:20px;font-weight:500;color:var(--vp-accent-text)}\
#musician-page .vp-gallery{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}\
#musician-page .vp-gallery button{padding:0;border:0;background:var(--vp-line);cursor:zoom-in;aspect-ratio:4/3;overflow:hidden;border-radius:var(--vp-radius-sm)}\
#musician-page .vp-gallery img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .4s}\
#musician-page .vp-gallery button:hover img{transform:scale(1.04)}\
#musician-page .vp-space-gallery{grid-column:1/-1;min-width:0}\
#musician-page .vp-gallery.vp-g6{grid-template-columns:repeat(3,minmax(0,1fr))}\
#musician-page .vp-more{margin-top:16px;font:inherit;font-weight:500;background:none;border:1px solid var(--vp-ink);border-radius:999px;color:var(--vp-ink);padding:10px 18px;cursor:pointer}\
#musician-page .vp-video{margin:0;display:grid;gap:8px;min-width:0}\
#musician-page .vp-vwrap{position:relative}\
#musician-page .vp-video video{width:100%;aspect-ratio:16/9;background:#182218;display:block;object-fit:cover;border-radius:var(--vp-radius);overflow:hidden}\
#musician-page .vp-play{position:absolute;inset:0;margin:auto;width:76px;height:76px;border-radius:50%;border:0;padding:0;background:var(--vp-brass);color:#212e21;display:grid;place-items:center;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.35);transition:transform .15s}\
#musician-page .vp-play:hover{transform:scale(1.08)}\
#musician-page .vp-play svg{width:28px;height:28px;margin-left:4px}\
#musician-page .vp-vwrap.vp-playing .vp-play{display:none}\
#musician-page .vp-os-sub{margin:-6px 0 14px;color:var(--vp-muted);font-size:15px}\
#musician-page .vp-os-w{position:relative}\
#musician-page .vp-os{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-bottom:2px}\
#musician-page .vp-os::-webkit-scrollbar{display:none}\
#musician-page .vp-os-a{position:absolute;top:50%;transform:translateY(-50%);z-index:2;width:42px;height:42px;border-radius:50%;border:1px solid rgba(244,243,232,.35);background:rgba(0,0,0,.45);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#f4f3e8;font-size:24px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.35);transition:opacity .2s}\
#musician-page .vp-os-a:hover{background:rgba(235,252,114,.45);border-color:#ebfc72}\
#musician-page .vp-os-a[disabled]{opacity:0;pointer-events:none}\
#musician-page .vp-os-l{left:-12px}\
#musician-page .vp-os-r{right:-12px}\
#musician-page .vp-os-t{flex:0 0 calc((100% - 40px) / 4.5);scroll-snap-align:start;position:relative;padding:0;border:0;cursor:pointer;aspect-ratio:9/16;overflow:hidden;border-radius:var(--vp-radius-sm);background:#182218;display:block}\
#musician-page .vp-os-t img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .45s}\
#musician-page .vp-os-t:hover img{transform:scale(1.05)}\
#musician-page .vp-os-t:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 55%,rgba(0,0,0,.55))}\
#musician-page .vp-os-t span{position:absolute;left:8px;bottom:8px;z-index:1;display:flex;align-items:center;gap:5px;color:#fff;font-size:12px;font-weight:600;text-shadow:0 1px 3px rgba(0,0,0,.6)}\
#musician-page .vp-os-t span svg{width:14px;height:14px}\
#musician-page .vp-oslb{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.96);display:flex;align-items:center;justify-content:center;gap:12px;padding:16px}\
#musician-page .vp-oslb[hidden]{display:none}\
#musician-page .vp-oslb video{max-height:88vh;max-height:88dvh;max-width:min(100%,520px);aspect-ratio:9/16;background:#000;border-radius:var(--vp-radius);object-fit:contain}\
#musician-page .vp-oslb button{flex:none;width:46px;height:46px;border-radius:50%;border:1px solid rgba(244,243,232,.35);background:rgba(0,0,0,.4);color:#fff;font-size:22px;line-height:1;cursor:pointer}\
#musician-page .vp-oslb .vp-os-x{position:absolute;top:14px;right:14px}\
#musician-page .vp-oslb .vp-os-n{position:absolute;bottom:18px;left:0;right:0;text-align:center;color:rgba(244,243,232,.8);font-size:13px;pointer-events:none}\
@media (max-width:1000px){#musician-page .vp-os-t{flex-basis:38%}#musician-page .vp-os-l{left:4px}#musician-page .vp-os-r{right:4px}#musician-page .vp-os-a{width:38px;height:38px}}\
@media (max-width:640px){#musician-page .vp-oslb{padding:0}#musician-page .vp-oslb video{max-height:100dvh;max-width:100%;border-radius:0}#musician-page .vp-oslb .vp-os-p,#musician-page .vp-oslb .vp-os-f{position:absolute;top:50%;transform:translateY(-50%)}#musician-page .vp-oslb .vp-os-p{left:8px}#musician-page .vp-oslb .vp-os-f{right:8px}}\
#musician-page .vp-video figcaption{font-size:13px;color:var(--vp-muted)}\
#musician-page .vp-loc p{margin-bottom:12px;color:var(--vp-muted)}\
#musician-page .vp-similar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}\
#musician-page .vp-card{display:grid;gap:10px;text-decoration:none;color:inherit;min-width:0}\
#musician-page .vp-card-img{aspect-ratio:4/3;border-radius:var(--vp-radius);overflow:hidden;background:var(--vp-line)}\
#musician-page .vp-similar .vp-card-img{position:relative}#musician-page .vp-similar .vp-card-img:after{content:"";position:absolute;right:8px;bottom:8px;width:30px;height:31px;background:url(data:image/png;base64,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) center/contain no-repeat;opacity:.9;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6));pointer-events:none;z-index:2}#musician-page .vp-similar .vp-card-img.vp-any-img:after{display:none}\
#musician-page .vp-card-img img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .4s}\
#musician-page .vp-card:hover .vp-card-img img{transform:scale(1.04)}\
#musician-page .vp-card h3{font-size:22px;margin:0}\
#musician-page .vp-card p{margin:0;color:var(--vp-muted);font-size:14px}\
#musician-page .vp-card .vp-cap{margin-top:-4px}\
#musician-page .vp-card,#musician-page .vp-card.wd2-hover,#musician-page .vp-card.wd2-hover:hover{box-shadow:none!important;transform:none!important;border-radius:0!important;overflow:visible!important;outline:none}#musician-page .vp-card-img{transition:box-shadow .25s}#musician-page .vp-card:hover .vp-card-img,#musician-page .vp-card:focus-visible .vp-card-img{box-shadow:0 0 0 3px var(--vp-brass),0 8px 24px rgba(0,0,0,.35)}\
@container (max-width:460px){#musician-page .vp-similar{grid-template-columns:1fr}}\
#musician-page .vp-loc a{color:var(--vp-accent-text);font-weight:500}\
#musician-page .vp-map{width:100%;max-width:640px;height:300px;border:1px solid var(--vp-line);border-radius:var(--vp-radius);display:block;margin-bottom:12px;background:var(--vp-line)}\
#musician-page .vp-form{background:var(--vp-surface);border:1px solid var(--vp-line);border-radius:20px;padding:20px 22px;display:grid;gap:9px;scroll-margin-top:24px}\
#musician-page .vp-form h2{font-size:22px;margin:0 0 2px}#musician-page .vp-who{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0 4px}#musician-page .vp-who-o{display:flex;align-items:center;gap:10px;min-width:0;padding:7px 10px 7px 7px;border-radius:999px;border:1.5px solid var(--vp-line);background:rgba(244,243,232,.04);color:var(--vp-on-dark);font:inherit;text-align:left;cursor:pointer;transition:border-color .2s,background .2s,opacity .2s;opacity:.72}#musician-page .vp-who-o:hover{opacity:1;border-color:rgba(235,252,114,.6)}#musician-page .vp-who-o.vp-who-on{opacity:1;border-color:var(--vp-brass);background:rgba(235,252,114,.12)}#musician-page .vp-who-av{position:relative;flex:none;width:42px!important;height:42px!important;min-width:42px;border-radius:50%;background:#3d503d;display:grid;place-items:center;color:var(--vp-brass);transition:box-shadow .2s}#musician-page .vp-who-av>svg{width:20px;height:20px}#musician-page .vp-who-clip{position:absolute;inset:0;border-radius:50%;overflow:hidden}#musician-page .vp-who-clip img,#musician-page .vp-who-mini img{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;margin:0!important;object-fit:cover!important;display:block!important;border-radius:0!important}#musician-page .vp-who-on .vp-who-av{box-shadow:0 0 0 2px var(--vp-brass),0 0 0 5px rgba(235,252,114,.22)}#musician-page .vp-who-av i{position:absolute;right:-4px;bottom:-4px;width:19px;height:19px;border-radius:50%;background:var(--vp-brass);color:#212e21;display:grid;place-items:center;box-shadow:0 0 0 2px #2c3b2c;transform:scale(0);transition:transform .25s cubic-bezier(.3,1.5,.5,1)}#musician-page .vp-who-on .vp-who-av i{transform:none}#musician-page .vp-who-av i svg{width:11px;height:11px}#musician-page .vp-who-t{display:grid;line-height:1.2;min-width:0}#musician-page .vp-who-t small{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--vp-muted);white-space:nowrap}#musician-page .vp-who-t b{font-family:var(--vp-display);font-weight:400;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#musician-page .vp-who-mini{position:relative;flex:none;width:28px!important;height:28px!important;border-radius:50%;overflow:hidden;margin:-4px 0;box-shadow:0 0 0 2px rgba(33,46,33,.6)}\
#musician-page .vp-form .vp-sub{color:var(--vp-muted);font-size:14px;margin-top:-6px}\
#musician-page .vp-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}\
#musician-page .vp-field{display:grid;gap:4px;min-width:0}\
#musician-page .vp-field label{font-size:12.5px;font-weight:500;color:var(--vp-ink)}\
#musician-page .vp-field label i{font-style:normal;color:var(--vp-muted);font-weight:400}\
#musician-page .vp-field input,#musician-page .vp-field select,#musician-page .vp-field textarea{font:inherit;font-size:15px;width:100%;padding:7px 13px;border:1px solid var(--vp-line);border-radius:var(--vp-radius-sm);background:var(--vp-bg);color:var(--vp-ink);color-scheme:dark}\
#musician-page[data-theme="light"] .vp-field input,#musician-page[data-theme="light"] .vp-field select,#musician-page[data-theme="light"] .vp-field textarea{color-scheme:light}\
#musician-page .vp-field textarea{min-height:58px;resize:vertical}\
#musician-page .vp-field input,#musician-page .vp-field select{display:block;height:40px;min-height:40px;line-height:22px;margin:0;-webkit-appearance:none;-moz-appearance:none;appearance:none}\
#musician-page .vp-field input[type=date]{text-align:left;min-width:0}\
#musician-page .vp-field input[type=date]::-webkit-date-and-time-value{text-align:left;margin:0}\
#musician-page .vp-field input[type=date]::-webkit-datetime-edit{padding:0;line-height:22px}\
#musician-page .vp-field input[type=date]::-webkit-calendar-picker-indicator{opacity:.7;cursor:pointer;filter:invert(1)}\
#musician-page[data-theme="light"] .vp-field input[type=date]::-webkit-calendar-picker-indicator{filter:none}\
#musician-page .vp-field select{padding-right:36px;cursor:pointer;background-repeat:no-repeat;background-position:right 13px center;background-size:12px;background-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 12 8%27%3E%3Cpath d=%27M1 1l5 5 5-5%27 fill=%27none%27 stroke=%27%23ebfc72%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E")}\
#musician-page .vp-field input:focus,#musician-page .vp-field select:focus,#musician-page .vp-field textarea:focus{outline:2px solid var(--vp-brass);outline-offset:0;border-color:transparent}\
#musician-page .vp-form .vp-btn{padding-top:12px;padding-bottom:12px;margin:4px 0 0;width:100%;font:inherit;font-weight:500;cursor:pointer}\
#musician-page .vp-form .vp-btn[disabled]{opacity:.6;cursor:wait}\
#musician-page .vp-status{font-size:14px;margin:0}\
#musician-page .vp-status a{color:inherit;text-decoration:underline}\
#musician-page .vp-status.vp-err{color:#f0a48c}\
#musician-page .vp-done{display:grid;gap:8px}\
#musician-page .vp-done h2{color:var(--vp-brass)}\
#musician-page .vp-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;overflow:hidden}@media (min-width:1001px){#musician-page .vp-aside .vp-form{max-height:calc(100vh - 48px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(235,252,114,.5) transparent}}@keyframes vpField{0%{box-shadow:0 0 0 0 rgba(235,252,114,0);background-color:inherit}30%{box-shadow:0 0 0 3px rgba(235,252,114,.7);background-color:rgba(235,252,114,.22)}100%{box-shadow:0 0 0 0 rgba(235,252,114,0)}}#musician-page .vp-form .vp-flashfield{animation:vpField 1.3s ease-out;border-color:var(--vp-brass)!important}\
@container (max-width:640px){#musician-page .vp-space.vp-has-video,#musician-page .vp-split{grid-template-columns:1fr}}\
#musician-page .vp-sheet-bar{display:none}\
@media (max-width:1000px){\
#musician-page .vp-body{grid-template-columns:1fr;padding-bottom:110px}\
#musician-page .vp-aside{position:fixed;left:0;right:0;bottom:0;top:auto;z-index:9998;pointer-events:none;padding:0 max(12px,env(safe-area-inset-right,0px)) calc(12px + env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px))}\
#musician-page .vp-sheet{pointer-events:auto;max-width:560px;margin:0 auto;display:flex;flex-direction:column;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.4)}\
#musician-page .vp-sheet-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:15px 22px;border:0;border-radius:999px;background:var(--vp-brass);color:#212e21;font:inherit;font-weight:600;font-size:16px;cursor:pointer;text-align:left}\
#musician-page .vp-sheet-bar svg{width:20px;height:20px;flex:none;transition:transform .2s}\
#musician-page .vp-sheet .vp-form{display:none}\
#musician-page .vp-open .vp-sheet{background:var(--vp-surface);border:1px solid var(--vp-line);max-height:calc(100vh - var(--vp-sheet-top,24px) - 12px);max-height:calc(100dvh - var(--vp-sheet-top,24px) - 12px)}\
#musician-page .vp-open .vp-sheet-bar{border-radius:0;background:var(--vp-surface);color:var(--vp-ink);border-bottom:1px solid var(--vp-line);font-family:var(--vp-display);font-weight:400;font-size:20px}\
#musician-page .vp-open .vp-sheet-bar svg{transform:rotate(180deg);color:var(--vp-brass)}\
#musician-page .vp-open .vp-sheet .vp-form{display:grid;border:0;border-radius:0;overflow-y:auto;overscroll-behavior:contain}#musician-page .vp-aside.vp-open{top:var(--vp-sheet-top,12px)}#musician-page .vp-aside.vp-open .vp-sheet{height:100%;max-height:none}#musician-page .vp-aside.vp-open .vp-form{flex:1 1 auto;min-height:0;-webkit-overflow-scrolling:touch;padding-bottom:40px}html.vp-lock,html.vp-lock body{overflow:hidden!important;overscroll-behavior:none}#musician-page .vp-open .vp-sheet-bar.vp-pulse{animation:none}\
#musician-page .vp-sheet .vp-form h2{display:none}\
#musician-page .vp-aside:not(.vp-open) .vp-sheet{max-width:230px;transition:max-width .25s;overflow:visible;box-shadow:none}#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar{padding:11px 18px;font-size:15px;justify-content:center;gap:8px;background:#182218;color:var(--vp-brass);border:1.5px solid var(--vp-brass);animation:vpTempt 2.8s ease-in-out infinite}#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar svg{color:var(--vp-brass)}#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar.vp-pulse{animation:vpPulse .9s ease-out 2}#musician-page .vp-aside:not(.vp-open) .vp-sheet:has(.vp-bar-msg){max-width:340px}@keyframes vpTempt{0%,100%{box-shadow:0 6px 20px rgba(0,0,0,.45),0 0 0 0 rgba(235,252,114,.45)}50%{box-shadow:0 6px 20px rgba(0,0,0,.45),0 0 0 9px rgba(235,252,114,0)}}@media (prefers-reduced-motion:reduce){#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar{animation:none}}\
}\
#musician-page .vp-lb{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px}\
#musician-page .vp-lb[hidden]{display:none}\
#musician-page .vp-lb img{max-height:78vh;max-width:100%;object-fit:contain;border-radius:var(--vp-radius)}\
#musician-page .vp-lb-bar{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;align-items:center;color:var(--vp-on-dark)}\
#musician-page .vp-lb-bar button{font:inherit;border-radius:999px;background:none;border:1px solid rgba(244,243,232,.4);color:var(--vp-on-dark);padding:8px 14px;cursor:pointer}\
#musician-page .vp-msg{padding:40px 16px;color:var(--vp-muted)}\
@media (max-width:760px){#musician-page .vp-space.vp-has-video,#musician-page .vp-split{grid-template-columns:1fr}}\
@media (max-width:640px){#musician-page .vp-gallery,#musician-page .vp-gallery.vp-g6{grid-template-columns:repeat(2,minmax(0,1fr))}#musician-page .vp-play{width:60px;height:60px}#musician-page .vp-row{gap:10px}#musician-page .vp-main{gap:56px}#musician-page .vp-body{padding-top:52px;padding-bottom:52px;gap:56px}#musician-page .vp-btn{margin-left:0}}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  var st2 = document.createElement('style');
  st2.textContent = '\
#musician-page .vp-about p+p{margin-top:16px}\
#musician-page .vp-about p{font-size:18px}\
#musician-page .vp-tags{display:flex;flex-wrap:wrap;gap:8px;margin-top:20px}\
#musician-page .vp-tag{display:inline-block;padding:6px 14px;border-radius:999px;border:1px solid var(--vp-line);color:var(--vp-accent-text);font-size:13.5px;font-weight:500}\
#musician-page .vp-similar.vp-three{grid-template-columns:repeat(3,minmax(0,1fr))}\
#musician-page .vp-card-img{aspect-ratio:4/3}\
#musician-page .vp-videos{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:20px;align-items:start}\
#musician-page .vp-videos .vp-video:not(.vp-tall){grid-column:span 2}\
#musician-page .vp-video.vp-tall video{aspect-ratio:9/16;object-fit:cover}\
#musician-page .vp-video.vp-tall{width:100%;max-width:340px}\
#musician-page .vp-h2row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 20px;margin-bottom:18px}#musician-page .vp-h2row h2{margin:0}\
#musician-page .vp-btn.vp-btn-ghost{background:transparent;color:var(--vp-brass);border:1.5px solid var(--vp-brass);padding:9px 18px;font-size:14px}#musician-page .vp-btn.vp-btn-ghost:hover{background:var(--vp-brass);color:#212e21}\
#musician-page video:fullscreen{object-fit:contain!important;aspect-ratio:auto!important;width:100%!important;height:100%!important;max-width:none!important;border-radius:0!important;background:#000}\
#musician-page video:-webkit-full-screen{object-fit:contain!important;aspect-ratio:auto!important;width:100%!important;height:100%!important;max-width:none!important;border-radius:0!important;background:#000}\
#musician-page .vp-split.vp-split-tall{grid-template-columns:minmax(0,1fr) minmax(220px,320px)}\
#musician-page .vp-split.vp-split-tall .vp-video.vp-tall{justify-self:end}\
@container (max-width:640px){#musician-page .vp-similar.vp-three{grid-template-columns:repeat(2,minmax(0,1fr))}#musician-page .vp-videos{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}#musician-page .vp-videos .vp-video:not(.vp-tall){grid-column:1/-1}#musician-page .vp-split.vp-split-tall{grid-template-columns:1fr}#musician-page .vp-split.vp-split-tall .vp-video.vp-tall{justify-self:center;max-width:320px}}\
@container (max-width:380px){#musician-page .vp-similar.vp-three{grid-template-columns:1fr}}\
@media (min-width:900px){#musician-page .vp-hero.vp-portrait{background:#000}#musician-page .vp-hero img{left:auto;right:0;width:60%;-webkit-mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.6) 18%,#000 42%);mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.6) 18%,#000 42%)}#musician-page .vp-hero:after{background:linear-gradient(180deg,rgba(0,0,0,0) 60%,rgba(0,0,0,.7) 100%)}#musician-page .vp-hero.vp-portrait:after{background:linear-gradient(180deg,rgba(0,0,0,0) 60%,rgba(0,0,0,.6) 100%)}#musician-page .vp-hero.vp-portrait:before{background:linear-gradient(180deg,rgba(0,0,0,.45) 0%,rgba(0,0,0,.15) 30%,rgba(0,0,0,.15) 100%)}#musician-page .vp-hero:not(.vp-portrait) img{width:100%;-webkit-mask-image:none;mask-image:none}#musician-page .vp-hero.vp-portrait img{width:75%;-webkit-mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.6) 12%,#000 30%);mask-image:linear-gradient(90deg,transparent 0,rgba(0,0,0,.6) 12%,#000 30%)}}\
@media (max-width:899px){#musician-page .vp-hero{min-height:330px}#musician-page .vp-hero-in{padding-top:24px;padding-bottom:20px}#musician-page .vp-hero h1{font-size:44px;margin-bottom:0}#musician-page .vp-facts{gap:10px 24px;padding-top:14px;padding-bottom:16px}#musician-page .vp-fact strong{font-size:17px;line-height:1.35}#musician-page .vp-fact span{font-size:10px;margin-bottom:2px}}\
#musician-page .vp-hero:before,#musician-page .vp-hero.vp-portrait:before{top:0;bottom:0;height:auto;background:linear-gradient(90deg,rgba(10,16,10,.55) 0%,rgba(10,16,10,.2) 55%,rgba(10,16,10,0) 80%),linear-gradient(180deg,rgba(10,16,10,.55) 0%,rgba(10,16,10,.3) 30%,rgba(10,16,10,.4) 70%,rgba(10,16,10,.7) 100%)}#musician-page .vp-facts{align-items:flex-end}#musician-page .vp-facts .vp-btn{margin-left:0}\
@media (max-width:899px){#musician-page .vp-facts .vp-btn{padding:9px 18px;font-size:14px;letter-spacing:.02em}}#musician-page .vp-hero .vp-facts{background:none;padding:0;margin-top:18px;text-shadow:0 1px 8px rgba(0,0,0,.55)}#musician-page .vp-hero .vp-facts .vp-btn{text-shadow:none}#musician-page .vp-hero h1{margin-bottom:0}#musician-page .vp-similar.vp-two{grid-template-columns:repeat(2,minmax(0,1fr))}#musician-page .vp-card[hidden]{display:none}#musician-page .vp-pk-step[hidden],#musician-page .vp-field[hidden],#musician-page .vp-lineup[hidden]{display:none}#musician-page .vp-pk-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}#musician-page .vp-pk{font:inherit;color:var(--vp-on-dark);text-align:left;cursor:pointer;background:none;border:0;padding:0;display:grid;gap:6px}#musician-page .vp-pk .vp-card-img{position:relative;aspect-ratio:3/2;transition:box-shadow .2s}#musician-page .vp-pk:hover .vp-card-img,#musician-page .vp-pk.vp-picked .vp-card-img{box-shadow:0 0 0 3px var(--vp-brass)}#musician-page .vp-pk.vp-picked .vp-tick{display:grid}#musician-page .vp-pk strong{font-family:var(--vp-display);font-weight:400;font-size:20px;margin-top:4px}#musician-page .vp-pk>span:not(.vp-tick){color:var(--vp-muted);font-size:14px;line-height:1.45}#musician-page .vp-pk-meta{font-style:normal;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--vp-brass)}#musician-page .vp-pk-price{font-weight:600;color:var(--vp-on-dark);font-size:16px;margin-top:2px}#musician-page .vp-pk-add small{font-family:var(--vp-body);font-size:14px;color:var(--vp-brass);margin-left:6px}#musician-page .vp-pk-total{margin-top:24px;display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}#musician-page .vp-pk-total[hidden]{display:none}#musician-page .vp-pk-total span{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--vp-muted)}#musician-page .vp-pk-total strong{font-family:var(--vp-display);font-weight:400;font-size:30px;color:var(--vp-on-dark)}#musician-page .vp-any-img{display:grid;place-items:center;background:rgba(235,252,114,.1);border:2px dashed rgba(235,252,114,.5)}#musician-page .vp-any-img>span:first-child{font-family:var(--vp-display);font-size:30px;color:var(--vp-brass)}#musician-page .vp-any-sub{font-size:13px;color:var(--vp-muted)}#musician-page .vp-lineups.vp-whens{grid-template-columns:repeat(3,minmax(0,1fr))}#musician-page .vp-whens .vp-lineup{padding:18px}#musician-page .vp-whens .vp-lineup strong{font-size:21px}@container (max-width:640px){#musician-page .vp-lineups.vp-whens{grid-template-columns:1fr}}#musician-page .vp-when-hint{margin:24px 0 -6px;color:var(--vp-on-dark);font-weight:600;font-size:17px}#musician-page .vp-pk-tag{font:inherit;font-size:16px;font-weight:600;padding:13px 24px;background:rgba(235,252,114,.12);border:2px solid var(--vp-brass);color:var(--vp-brass);cursor:pointer;transition:background .2s,border-color .2s,color .2s,transform .15s}#musician-page .vp-pk-tag:active{transform:scale(.96)}#musician-page .vp-pk-tag:not(.vp-picked):before{content:"+ "}@keyframes vpNudge{0%,100%{box-shadow:0 0 0 0 rgba(235,252,114,.5)}50%{box-shadow:0 0 0 7px rgba(235,252,114,0)}}#musician-page .vp-when-tags.vp-none .vp-pk-tag{animation:vpNudge 2.2s ease-in-out infinite}#musician-page .vp-when-tags.vp-none .vp-pk-tag:nth-child(2){animation-delay:.3s}#musician-page .vp-when-tags.vp-none .vp-pk-tag:nth-child(3){animation-delay:.6s}@media (prefers-reduced-motion:reduce){#musician-page .vp-when-tags.vp-none .vp-pk-tag{animation:none}}#musician-page .vp-when-tags{gap:10px}#musician-page .vp-pk-tag:hover{background:rgba(235,252,114,.25)}#musician-page .vp-pk-tag.vp-picked{background:var(--vp-brass);border-color:var(--vp-brass);color:#212e21}#musician-page .vp-pk-tag.vp-picked:before{content:"\\2713  "}#musician-page .vp-pk-solo{font:inherit;color:var(--vp-on-dark);cursor:pointer;position:relative;width:100%;display:flex;align-items:center;justify-content:space-between;gap:16px;text-align:left;padding:24px 26px;border-radius:var(--vp-radius);border:2px solid rgba(244,243,232,.18);background:rgba(244,243,232,.05);transition:border-color .2s,background .2s}#musician-page .vp-pk-solo:hover{border-color:var(--vp-brass)}#musician-page .vp-pk-solo.vp-picked{border-color:var(--vp-brass);background:rgba(235,252,114,.12)}#musician-page .vp-pk-solo-l{display:grid;gap:4px}#musician-page .vp-pk-solo strong{font-family:var(--vp-display);font-weight:400;font-size:28px}#musician-page .vp-pk-solo-l span{color:var(--vp-muted);font-size:15px}#musician-page .vp-pk-solo b{font-size:20px;white-space:nowrap;margin-right:34px}#musician-page .vp-pk-solo .vp-tick{top:50%;right:18px;margin-top:-15px}#musician-page .vp-pk-solo.vp-picked .vp-tick{display:grid}#musician-page .vp-lineups.vp-extras{grid-template-columns:repeat(3,minmax(0,1fr))}#musician-page .vp-pk-linewrap,#musician-page .vp-pk-djwrap{margin-top:26px}#musician-page .vp-pk-linewrap[hidden],#musician-page .vp-pk-djwrap[hidden]{display:none}#musician-page .vp-pk-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}#musician-page .vp-pk-row .vp-pk strong{font-size:18px}#musician-page .vp-pk-row .vp-pk{opacity:.7;transition:opacity .45s,filter .45s,transform .45s}#musician-page .vp-pk-row .vp-pk:hover{opacity:1}#musician-page .vp-pk-row.vp-has-pick .vp-pk:not(.vp-picked){opacity:.22;filter:grayscale(1);transform:scale(.96)}#musician-page .vp-pk-row.vp-has-pick .vp-pk:not(.vp-picked):hover{opacity:.5}#musician-page .vp-pk-row .vp-pk.vp-picked{opacity:1;filter:none;transform:translateY(-4px)}@keyframes vpRise{0%{opacity:0;transform:translateY(26px)}100%{opacity:1;transform:none}}#musician-page .vp-pk-sum.vp-rise{animation:vpRise .6s cubic-bezier(.2,.8,.2,1)}#musician-page .vp-pk-tname{font-family:var(--vp-display);font-size:18px;color:var(--vp-on-dark)}#musician-page .vp-pk-budget{margin-top:14px;padding:12px 14px 8px;max-width:420px;border-radius:var(--vp-radius);background:rgba(244,243,232,.1);-webkit-backdrop-filter:blur(14px) saturate(140%);backdrop-filter:blur(14px) saturate(140%);border:1px solid rgba(244,243,232,.28);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 8px 24px rgba(0,0,0,.18)}#musician-page .vp-pk-budget .vp-pk-group{margin:0 0 4px;font-size:14px}#musician-page .vp-pk-bud-val{display:block;font-family:var(--vp-display);font-size:22px;line-height:1.1;color:var(--vp-brass);margin:0 0 6px}#musician-page .vp-pk-range{-webkit-appearance:none;appearance:none;width:100%;height:6px;border-radius:999px;margin:4px 0;cursor:pointer;background:linear-gradient(to right,var(--vp-brass) 0,var(--vp-brass) var(--vp-fill,66.6%),rgba(255,255,255,.18) var(--vp-fill,66.6%));outline:none}#musician-page .vp-pk-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:22px;height:22px;border-radius:50%;background:var(--vp-brass);border:3px solid #212e21;box-shadow:0 0 0 2px var(--vp-brass),0 4px 10px rgba(0,0,0,.35)}#musician-page .vp-pk-range::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:var(--vp-brass);border:3px solid #212e21;box-shadow:0 0 0 2px var(--vp-brass)}#musician-page .vp-pk-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 2px var(--vp-brass),0 0 0 6px rgba(235,252,114,.35)}#musician-page .vp-pk-bud-scale{display:flex;justify-content:space-between;font-size:11px;color:var(--vp-muted);margin-top:4px}@container (max-width:640px){#musician-page .vp-pk-row{grid-template-columns:repeat(2,minmax(0,1fr))}#musician-page .vp-lineups.vp-extras{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}}#musician-page .vp-pk-next{position:sticky;bottom:16px;z-index:3;margin-top:22px;display:flex;align-items:center;justify-content:space-between;gap:12px 18px;flex-wrap:wrap;padding:12px 12px 12px 20px;border-radius:999px;background:#182218;border:1px solid var(--vp-brass);box-shadow:0 10px 30px rgba(0,0,0,.45)}#musician-page .vp-pk-next[hidden]{display:none}#musician-page .vp-pk-next[data-next=result]{position:static;box-shadow:none}#musician-page .vp-pk-next-when{position:static;margin-top:18px}@keyframes vpPop{0%{opacity:0;transform:translateY(-10px)}100%{opacity:1;transform:none}}#musician-page .vp-pk-next.vp-pop{animation:vpPop .45s cubic-bezier(.2,.8,.2,1)}#musician-page .vp-pk-next-t{font-size:14px;color:var(--vp-on-dark);min-width:0}#musician-page .vp-pk-next .vp-btn{margin:0;padding:11px 22px}@media (max-width:1000px){#musician-page .vp-pk-next{bottom:84px;border-radius:22px}}#musician-page .vp-explore[hidden]{display:none}#musician-page .vp-pk-lp{display:block;margin-top:6px;color:var(--vp-brass);font-weight:500}#musician-page .vp-pk-starts{display:grid;gap:14px}#musician-page .vp-pk-from{font-size:18px;color:var(--vp-brass);font-weight:500;text-align:right;line-height:1.2}#musician-page .vp-pk-from small{display:block;font-size:12px;color:var(--vp-muted);font-weight:400;letter-spacing:.02em}#musician-page .vp-nosolo-img{background:rgba(244,243,232,.04);border-color:rgba(244,243,232,.3)}#musician-page .vp-nosolo-img>span:first-child{color:var(--vp-muted)}#musician-page .vp-pk-nosolo.vp-picked .vp-card-img,#musician-page .vp-pk-any.vp-picked .vp-card-img{border-style:solid;border-color:var(--vp-brass)}#musician-page .vp-pk-nosolo.vp-picked .vp-tick,#musician-page .vp-pk-any.vp-picked .vp-tick{display:grid}#musician-page .vp-pk-sum{margin-top:14px;padding:18px 22px;border-radius:var(--vp-radius);background:rgba(244,243,232,.05);border:1px solid rgba(244,243,232,.14);max-width:620px}#musician-page .vp-pk-sum[hidden]{display:none}#musician-page .vp-pk-sum h3{font-size:18px;margin:0 0 10px;color:var(--vp-on-dark)}#musician-page .vp-pk-sum ul{margin:0;padding:0;list-style:none;display:grid;gap:8px}#musician-page .vp-pk-sum li{position:relative;padding-left:26px;color:var(--vp-on-dark);font-size:15px;line-height:1.45}#musician-page .vp-pk-sum li:before{content:"\\2713";position:absolute;left:0;top:0;color:var(--vp-brass);font-weight:700}#musician-page .vp-lineup.vp-has-img{padding:0 0 18px;overflow:hidden;align-content:start}#musician-page .vp-lineup.vp-has-img>strong,#musician-page .vp-lineup.vp-has-img>span:not(.vp-x-img){padding:0 20px}#musician-page .vp-pk-djwrap .vp-x-img{aspect-ratio:16/7}#musician-page .vp-pk-djwrap .vp-lineups{grid-template-columns:repeat(2,minmax(0,1fr))}#musician-page .vp-has-img>strong{font-size:21px}#musician-page .vp-x-img{display:block;aspect-ratio:16/10;overflow:hidden;margin-bottom:8px;background:var(--vp-line)}#musician-page .vp-x-img img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .4s}#musician-page .vp-lineup.vp-has-img:hover .vp-x-img img{transform:scale(1.04)}@keyframes vpFlash{0%{box-shadow:0 0 0 0 rgba(235,252,114,.0)}25%{box-shadow:0 0 0 4px rgba(235,252,114,.9),0 0 40px rgba(235,252,114,.45)}100%{box-shadow:0 0 0 0 rgba(235,252,114,0)}}#musician-page .vp-form.vp-flash{animation:vpFlash 1.8s ease-out 2}#musician-page .vp-form.vp-flash #vp-fname{border-color:var(--vp-brass)}@keyframes vpPulse{0%{box-shadow:0 0 0 0 rgba(235,252,114,0)}35%{box-shadow:0 0 0 3px rgba(235,252,114,.85),0 0 26px rgba(235,252,114,.35)}100%{box-shadow:0 0 0 0 rgba(235,252,114,0)}}#musician-page .vp-form.vp-pulse,#musician-page .vp-sheet-bar.vp-pulse{animation:vpPulse .9s ease-out 2}#musician-page .vp-sheet-bar.vp-bar-msg span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:calc(100% - 30px)}#musician-page .vp-pk-tradwrap{order:9;grid-column:1/-1;margin:-4px 0 6px;padding:14px 16px;border-radius:var(--vp-radius);background:rgba(235,252,114,.08);border:1px dashed rgba(235,252,114,.45)}#musician-page .vp-pk-tradwrap .vp-pk-group{margin:0 0 10px;font-size:17px}#musician-page .vp-pk-tradwrap[hidden]{display:none}#musician-page .vp-pk-mains{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:stretch}#musician-page .vp-pk-mains:not(.vp-pk-started) .vp-pk-opt{grid-template-rows:1fr}#musician-page .vp-pk-mains:not(.vp-pk-started) .vp-pk-card{height:100%}#musician-page .vp-pk-mains.vp-pk-started{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}#musician-page .vp-pk-opt.vp-pk-wide{grid-column:1/-1}#musician-page .vp-pk-opt.vp-pk-wide .vp-x-img{aspect-ratio:4/1}#musician-page .vp-pk-addhead{display:none}#musician-page .vp-pk-addtag{display:none;font-style:normal;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--vp-brass);padding:0 20px;margin-bottom:-2px}#musician-page .vp-pk-isadd .vp-pk-addtag{display:block}#musician-page .vp-pk-mains+.vp-pk-next{margin-top:18px}#musician-page .vp-pk-wbar{display:none}@media (max-width:760px){#musician-page.vp-pk-wz .vp-pk-wbar{display:flex;align-items:center;gap:10px;margin:8px 0 -4px;padding:10px 0;scroll-margin-top:70px}#musician-page.vp-pk-wz .vp-pk-back{font:inherit;font-size:14px;color:var(--vp-brass);background:none;border:1.5px solid rgba(235,252,114,.5);border-radius:999px;padding:5px 12px;cursor:pointer}#musician-page.vp-pk-wz .vp-pk-dots{display:flex;gap:6px}#musician-page.vp-pk-wz .vp-pk-dots i{width:8px;height:8px;border-radius:50%;background:rgba(244,243,232,.25);transition:background .2s,width .2s}#musician-page.vp-pk-wz .vp-pk-dots i.vp-on{background:var(--vp-brass)}#musician-page.vp-pk-wz .vp-pk-dots i.vp-on:nth-last-child(1),#musician-page.vp-pk-wz[data-ws="1"] .vp-pk-dots i:nth-child(1),#musician-page.vp-pk-wz[data-ws="2"] .vp-pk-dots i:nth-child(2){width:22px;border-radius:4px}#musician-page.vp-pk-wz .vp-pk-wlabel{margin-left:auto;font-size:12px;letter-spacing:.06em;color:var(--vp-muted)}#musician-page.vp-pk-wz .vp-pk-step>.vp-step{display:none}#musician-page.vp-pk-wz:not([data-ws="3"]) .vp-pk-step[data-step=result]{display:none!important}#musician-page.vp-pk-wz[data-ws="3"] .vp-pk-step[data-step=pick]{display:none!important}#musician-page.vp-pk-wz:not([data-ws="3"]) .vp-explore{display:none!important}#musician-page.vp-pk-wz[data-ws="1"] .vp-pk-sub,#musician-page.vp-pk-wz[data-ws="1"] .vp-pk-addhead,#musician-page.vp-pk-wz[data-ws="1"] .vp-pk-next[data-next=result]{display:none!important}#musician-page.vp-pk-wz[data-ws="1"] .vp-pk-opt{order:0!important}#musician-page.vp-pk-wz[data-ws="1"] .vp-pk-addtag{display:none}#musician-page.vp-pk-wz .vp-pk-mains,#musician-page.vp-pk-wz .vp-pk-mains.vp-pk-started{display:flex!important;flex-direction:column;gap:10px}#musician-page.vp-pk-wz .vp-pk-opt{display:grid;gap:8px;grid-column:auto!important;width:100%}#musician-page.vp-pk-wz .vp-pk-step[data-step]{padding-top:6px!important;margin-top:0!important}#musician-page.vp-pk-wz .vp-pk-wbar{margin-bottom:-44px}#musician-page.vp-pk-wz .vp-pk-card.vp-lineup.vp-has-img{display:grid;grid-template-columns:76px 1fr;grid-template-rows:auto auto;column-gap:14px;row-gap:2px;align-items:center;align-content:center;padding:8px 40px 8px 8px;min-height:92px;height:auto!important}#musician-page.vp-pk-wz .vp-pk-card .vp-x-img{grid-row:1/3;grid-column:1;width:76px;height:76px;aspect-ratio:1/1!important;margin:0;border-radius:10px}#musician-page.vp-pk-wz .vp-pk-card>strong{grid-column:2;align-self:end;padding:0!important;font-size:17px;line-height:1.25}#musician-page.vp-pk-wz .vp-pk-card>strong small{display:block;margin-top:2px}#musician-page.vp-pk-wz .vp-pk-card>span:not(.vp-x-img):not(.vp-tick){grid-column:2;align-self:start;padding:0!important;font-size:13px;line-height:1.4;color:var(--vp-muted)}#musician-page.vp-pk-wz .vp-pk-card .vp-pk-addtag{position:absolute;top:8px;right:10px;left:auto;margin:0;padding:2px 8px;font-size:9.5px}#musician-page.vp-pk-wz .vp-pk-card .vp-tick{top:50%!important;right:12px!important;left:auto!important;transform:translateY(-50%)}#musician-page.vp-pk-wz .vp-pk-addhead{order:2;margin-top:10px}#musician-page.vp-pk-wz .vp-pk-row{display:flex!important;overflow-x:auto;scroll-snap-type:x mandatory;gap:10px;margin:0!important;padding:4px 0 10px!important;scrollbar-width:none}#musician-page.vp-pk-wz .vp-pk-row::-webkit-scrollbar{display:none}#musician-page.vp-pk-wz .vp-pk-row .vp-pk{flex:0 0 64%;scroll-snap-align:start}#musician-page.vp-pk-wz .vp-pk-row .vp-pk .vp-card-img{aspect-ratio:16/10}#musician-page.vp-pk-wz .vp-pk-in-r{animation:vpPkInR .3s ease-out}#musician-page.vp-pk-wz .vp-pk-in-l{animation:vpPkInL .3s ease-out}}@keyframes vpPkInR{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:none}}@keyframes vpPkInL{from{opacity:0;transform:translateX(-40px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){#musician-page.vp-pk-wz .vp-pk-in-r,#musician-page.vp-pk-wz .vp-pk-in-l{animation:none}}#musician-page .vp-pk-opt{display:grid;gap:10px}@container (max-width:640px){#musician-page .vp-pk-mains,#musician-page .vp-pk-mains.vp-pk-started{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}#musician-page .vp-pk-mains:not(.vp-pk-started) .vp-pk-opt[data-o=dj]{grid-column:1/-1}#musician-page .vp-pk-mains:not(.vp-pk-started) .vp-pk-opt[data-o=dj] .vp-x-img{aspect-ratio:4/1!important}#musician-page .vp-pk-opt.vp-pk-ismain{grid-column:1/-1}#musician-page .vp-pk-opt.vp-pk-ismain .vp-x-img{aspect-ratio:3/1!important}#musician-page .vp-pk-opt.vp-pk-wide{grid-column:auto}#musician-page .vp-pk-opt.vp-pk-wide .vp-x-img{aspect-ratio:2/1!important}#musician-page .vp-pk-addhead:not([hidden]){display:block;order:2;grid-column:1/-1;margin-top:6px;font-size:14px;color:var(--vp-muted)}#musician-page .vp-pk-addhead strong{color:var(--vp-on-dark);font-size:16px;margin-right:4px}#musician-page .vp-pk-isadd .vp-pk-addtag{display:none}#musician-page .vp-pk-isadd{align-content:start}}#musician-page .vp-pk-card{position:relative;width:100%}#musician-page .vp-pk-card .vp-tick{top:10px;right:10px;z-index:2}#musician-page .vp-pk-card.vp-picked .vp-tick{display:grid}#musician-page .vp-pk-cprice{display:block;font-family:var(--vp-body);font-size:14px;color:var(--vp-brass);margin-top:4px}#musician-page .vp-pk-sub{padding:14px 16px;border-radius:var(--vp-radius);background:rgba(235,252,114,.08);border:1px dashed rgba(235,252,114,.45)}#musician-page .vp-pk-sub[hidden]{display:none}#musician-page .vp-pk-sub .vp-pk-group{margin:0 0 10px;font-size:17px}#musician-page .vp-pk-opt.vp-on .vp-pk-sub{animation:vpPop .45s cubic-bezier(.2,.8,.2,1)}#musician-page .vp-pk-change{margin:0;padding:8px 16px;font-size:14px}#musician-page .vp-pk-change[hidden]{display:none}#musician-page .vp-pk-hours{display:block;font-style:normal;font-size:15px;letter-spacing:.04em;text-transform:none;color:var(--vp-brass);margin-top:4px}#musician-page .vp-pk-hours.vp-pk-big{display:table;font-family:var(--vp-body);font-size:15px;letter-spacing:.02em;line-height:1.3;margin-top:10px;padding:6px 14px;border-radius:999px;border:1.5px solid var(--vp-brass);background:rgba(235,252,114,.14);font-weight:600}#musician-page .vp-pk-opt[data-o=solo]{order:1}#musician-page .vp-pk-opt[data-o=trad]{order:2}#musician-page .vp-pk-opt[data-o=dj]{order:3}@container (max-width:640px){#musician-page .vp-pk-card.vp-lineup.vp-has-img{padding:0 0 10px;gap:2px}#musician-page .vp-pk-card .vp-x-img{aspect-ratio:2/1!important;margin-bottom:6px}#musician-page .vp-pk-card>strong{font-size:17px!important;line-height:1.2;padding:0 12px!important}#musician-page .vp-pk-card .vp-pk-cprice{font-size:12px;margin-top:2px}#musician-page .vp-pk-card>span:not(.vp-x-img):not(.vp-tick){display:none}#musician-page .vp-pk-card .vp-tick{width:24px;height:24px;top:6px;right:6px;font-size:13px}#musician-page .vp-pk-sub{padding:10px 12px}#musician-page .vp-pk-sub .vp-pk-group{font-size:15px;margin-bottom:8px}#musician-page .vp-pk-pill{padding:8px 13px;font-size:14px}#musician-page.vp-pk-page .vp-about p{font-size:14.5px;line-height:1.55}#musician-page .vp-when-hint{font-size:15px;margin-top:16px}#musician-page .vp-when-tags{flex-wrap:nowrap;gap:6px}#musician-page .vp-pk-tag{font-size:12px;padding:8px 10px;white-space:nowrap;flex:0 1 auto}#musician-page .vp-pk-tag:not(.vp-picked):before{content:"+"}}#musician-page .vp-pk-pills{display:flex;flex-wrap:wrap;gap:10px}#musician-page .vp-pk-pill{font:inherit;cursor:pointer;padding:10px 18px;border-radius:999px;border:2px solid rgba(244,243,232,.22);background:rgba(244,243,232,.05);color:var(--vp-on-dark);font-size:15px;text-align:left;transition:border-color .2s,background .2s}#musician-page .vp-pk-pill strong{font-weight:600}#musician-page .vp-pk-pill span{color:var(--vp-muted);font-size:14px}#musician-page .vp-pk-pill:hover{border-color:var(--vp-brass)}#musician-page .vp-pk-pill.vp-picked{border-color:var(--vp-brass);background:var(--vp-brass);color:#212e21}#musician-page .vp-pk-pill.vp-picked span{color:#212e21}#musician-page .vp-aside.vp-aside-off{opacity:0;visibility:hidden;pointer-events:none}@keyframes vpAsideIn{0%{opacity:0;transform:translateY(30px)}100%{opacity:1;transform:none}}#musician-page .vp-aside.vp-aside-in .vp-sheet,#musician-page .vp-aside.vp-aside-in .vp-form{animation:vpAsideIn .6s cubic-bezier(.2,.8,.2,1)}#musician-page .vp-pk-picks{margin-top:18px}#musician-page .vp-pk-picks[hidden]{display:none}#musician-page .vp-pk-picks-t{display:block;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--vp-brass);margin-bottom:8px}#musician-page .vp-pk-chips{display:flex;flex-wrap:wrap;gap:8px}@keyframes vpDrop{0%{opacity:0;transform:translateY(-40px) scale(.9)}70%{transform:translateY(4px)}100%{opacity:1;transform:none}}#musician-page .vp-pk-chip{font:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:8px;padding:4px 12px 4px 4px;border-radius:999px;background:var(--vp-brass);color:#212e21;border:0;font-weight:600;font-size:15px;transition:opacity .2s}#musician-page .vp-ghost{position:fixed;z-index:99991;object-fit:cover;border-radius:14px;pointer-events:none;box-shadow:0 12px 30px rgba(0,0,0,.45),0 0 0 3px var(--vp-brass);transform-origin:0 0;transition:transform .9s cubic-bezier(.55,0,.25,1),border-radius .9s,opacity .9s;background:var(--vp-line)}@keyframes vpLand{0%{transform:scale(1)}40%{transform:scale(1.18)}100%{transform:scale(1)}}#musician-page .vp-chip-land{animation:vpLand .5s ease-out}#musician-page .vp-pk-chip img{width:34px;height:34px;border-radius:50%;object-fit:cover}#musician-page .vp-pk-chip b{font-size:13px;opacity:.7;margin-left:2px}#musician-page .vp-main>section{min-width:0}#musician-page [data-step=musician] .vp-car{position:relative}#musician-page [data-step=musician] .vp-performers{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:12px;padding:4px 2px 12px;scrollbar-width:none;-webkit-overflow-scrolling:touch;scroll-behavior:smooth}#musician-page [data-step=musician] .vp-performers::-webkit-scrollbar{display:none}#musician-page [data-step=musician] .vp-performers>.vp-performer{flex:0 0 calc((100% - 48px)/5);scroll-snap-align:start;min-width:0}#musician-page [data-step=musician] .vp-pick h3{font-size:16px}#musician-page [data-step=musician] .vp-any-sub{font-size:12px}#musician-page .vp-car-btn{position:absolute;top:calc(50% - 46px);z-index:3;width:44px;height:44px;border-radius:50%;border:1.5px solid var(--vp-brass);background:rgba(0,0,0,.88);color:var(--vp-brass);cursor:pointer;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.4);transition:opacity .2s,background .2s}#musician-page .vp-car-btn svg{width:22px;height:22px}#musician-page .vp-car-btn:hover{background:var(--vp-brass);color:#212e21}#musician-page .vp-car-btn:disabled{opacity:0;pointer-events:none}#musician-page .vp-car-prev{left:-14px}#musician-page .vp-car-next{right:-14px}@container (max-width:640px){#musician-page [data-step=musician] .vp-performers{margin:0 -16px;padding:4px 16px 14px;scroll-padding:0 16px}#musician-page .vp-car-btn{display:none}#musician-page [data-step=musician] .vp-performers::-webkit-scrollbar{display:none}#musician-page [data-step=musician] .vp-performers>.vp-performer{flex:0 0 44%}#musician-page [data-step=musician] .vp-performers>.vp-performer.vp-is-picked{display:none}#musician-page .vp-pk-tradwrap{order:0}}#musician-page .vp-elist{border:1px dashed rgba(235,252,114,.5);background:rgba(235,252,114,.07);border-radius:14px;padding:10px 14px;margin:2px 0 6px}#musician-page .vp-elist[hidden]{display:none}#musician-page .vp-elist-t{display:block;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--vp-brass);margin-bottom:6px}#musician-page .vp-elist ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}#musician-page .vp-elist li{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;font-size:14px;color:var(--vp-on-dark);line-height:1.35}#musician-page .vp-elist li button{font:inherit;background:none;border:0;color:var(--vp-muted);cursor:pointer;padding:0 2px;font-size:13px}#musician-page .vp-elist li button:hover{color:var(--vp-brass)}#musician-page .vp-add{font:inherit;cursor:pointer;width:100%;margin:0;padding:11px 18px;font-size:15px;text-align:center}#musician-page .vp-add-note{margin:0;font-size:13px;color:var(--vp-muted);line-height:1.45}#musician-page .vp-add-note a{color:var(--vp-brass)}#musician-page .vp-add-note[hidden],#musician-page .vp-add[hidden]{display:none}#musician-page .vp-pk-other{margin-top:28px;padding:18px 20px;border-radius:var(--vp-radius);border:1px solid rgba(244,243,232,.16);background:rgba(244,243,232,.04);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px 20px}#musician-page .vp-pk-other strong{display:block;font-family:var(--vp-display);font-weight:400;font-size:21px;color:var(--vp-on-dark);margin-bottom:4px}#musician-page .vp-pk-other span{color:var(--vp-muted);font-size:15px;line-height:1.45}#musician-page .vp-pk-other .vp-btn{margin:0;white-space:nowrap}#musician-page .vp-pm{position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.78);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:20px}#musician-page .vp-pm[hidden]{display:none}@keyframes vpPmIn{0%{opacity:0;transform:translateY(24px) scale(.98)}100%{opacity:1;transform:none}}#musician-page .vp-pm-box{position:relative;width:100%;max-width:640px;max-height:calc(100vh - 40px);max-height:calc(100dvh - 40px);overflow-y:auto;overscroll-behavior:contain;background:var(--vp-surface);border:1px solid var(--vp-line);border-radius:20px;box-shadow:0 20px 60px rgba(0,0,0,.5);animation:vpPmIn .35s cubic-bezier(.2,.8,.2,1)}#musician-page .vp-pm-x{position:absolute;top:12px;right:12px;z-index:2;width:38px;height:38px;border-radius:50%;border:0;background:rgba(0,0,0,.7);color:#f4f3e8;font-size:16px;cursor:pointer}#musician-page .vp-pm-top{position:relative}#musician-page .vp-pm-top img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}#musician-page .vp-pm-top:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 45%,rgba(0,0,0,.85) 100%)}#musician-page .vp-pm-top h3{position:absolute;left:24px;bottom:14px;z-index:1;margin:0;font-family:var(--vp-display);font-weight:400;font-size:34px;color:#f4f3e8}#musician-page .vp-pm-in{padding:18px 24px 24px;display:grid;gap:12px}#musician-page .vp-pm-in .vp-tags{margin:0}#musician-page .vp-pm-in p{margin:0;color:var(--vp-on-dark);line-height:1.6;font-size:15.5px}#musician-page .vp-pm-vid{position:relative;margin:4px 0 0}#musician-page .vp-pm-vid video{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:var(--vp-radius);background:#182218;display:block}#musician-page .vp-pm-tall{max-width:300px}#musician-page .vp-pm-tall video{aspect-ratio:9/16}#musician-page .vp-pm-btns{display:flex;flex-wrap:wrap;gap:10px;position:sticky;bottom:0;z-index:2;margin:6px -24px -24px;padding:14px 24px 18px;background:var(--vp-surface);border-top:1px solid var(--vp-line)}#musician-page .vp-performer.vp-skipped{opacity:.35;filter:grayscale(1);transition:opacity .3s,filter .3s}#musician-page .vp-performer.vp-skipped:hover{opacity:.7}#musician-page .vp-pm-skip{color:var(--vp-muted)!important;border-color:rgba(244,243,232,.3)!important}#musician-page .vp-pm-btns .vp-btn{margin:0;font:inherit;cursor:pointer;padding:12px 22px;font-size:15px}@media (max-width:640px){#musician-page .vp-pm{padding:0;align-items:flex-end}#musician-page .vp-pm-box{border-radius:20px 20px 0 0;max-height:92dvh}#musician-page .vp-pm-top h3{font-size:28px}}#musician-page .vp-arw{width:15px;height:15px;margin-left:6px;vertical-align:-2px}#musician-page .vp-collage{position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:2px;opacity:.55;filter:grayscale(.3)}#musician-page .vp-collage img{width:100%;height:100%;object-fit:cover;display:block}#musician-page .vp-pk-any .vp-any-img{position:relative;overflow:hidden}#musician-page .vp-pk-any .vp-any-label{position:relative;z-index:1;padding:6px 18px;border-radius:999px;background:rgba(0,0,0,.75);font-family:var(--vp-display);font-size:26px;color:var(--vp-brass)}#musician-page .vp-pk-any:hover .vp-collage,#musician-page .vp-pk-any.vp-picked .vp-collage{opacity:.85;filter:none}#musician-page .vp-collage{transition:opacity .3s,filter .3s}@container (max-width:640px){#musician-page .vp-pk-any .vp-any-label{padding:4px 12px;font-size:20px}}#musician-page .vp-build-note.vp-pk-mnote{color:var(--vp-on-dark)}#musician-page .vp-pk-price-line{display:block;color:var(--vp-brass);font-weight:600;font-size:17px;margin-bottom:4px}#musician-page .vp-rel .vp-card-img{position:relative}#musician-page .vp-rel .vp-here .vp-card-img{box-shadow:0 0 0 3px var(--vp-brass)}#musician-page .vp-here-tag{position:absolute;left:10px;top:10px;padding:4px 10px;border-radius:999px;background:var(--vp-brass);color:#212e21;font-size:12px;font-weight:600}#musician-page .vp-rel p{min-height:0}#musician-page .vp-tabs{display:flex;gap:10px;flex-wrap:wrap;padding-top:18px;padding-bottom:6px}#musician-page .vp-tab{flex:1 1 160px;display:grid;gap:2px;text-decoration:none!important;padding:12px 18px;border-radius:14px;border:1.5px solid rgba(244,243,232,.18);background:rgba(244,243,232,.04);color:var(--vp-on-dark)!important;transition:border-color .2s,background .2s}#musician-page .vp-tab strong{font-family:var(--vp-display);font-weight:400;font-size:19px}#musician-page .vp-tab span{font-size:13px;color:var(--vp-muted)}#musician-page .vp-tab:hover{border-color:var(--vp-brass)}#musician-page .vp-tab.vp-tab-on{border-color:var(--vp-brass);background:rgba(235,252,114,.12)}#musician-page .vp-tab.vp-tab-on span{color:var(--vp-brass)}@media (max-width:640px){#musician-page .vp-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;gap:8px}#musician-page .vp-tabs::-webkit-scrollbar{display:none}#musician-page .vp-tab{flex:0 0 auto;padding:9px 14px}#musician-page .vp-tab strong{font-size:16px}#musician-page .vp-tab span{font-size:12px}}#musician-page.vp-theme-dj .vp-hero:after{background:linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.85) 100%),radial-gradient(120% 90% at 85% 10%,rgba(124,92,255,.35) 0%,rgba(124,92,255,0) 55%),radial-gradient(90% 80% at 10% 100%,rgba(235,252,114,.28) 0%,rgba(235,252,114,0) 60%)}#musician-page.vp-theme-dj .vp-eyebrow{color:#b9a8ff}#musician-page.vp-theme-dj .vp-tab.vp-tab-on{border-color:#8f7bff;background:linear-gradient(135deg,rgba(124,92,255,.22),rgba(235,252,114,.14))}#musician-page.vp-theme-dj .vp-tab.vp-tab-on span{color:#c9bcff}#musician-page.vp-theme-dj .vp-tag{border-color:rgba(143,123,255,.55)}#musician-page.vp-theme-dj .vp-main h2:after{content:"";display:block;width:46px;height:3px;border-radius:3px;margin-top:10px;background:linear-gradient(90deg,#8f7bff,#ebfc72)}#musician-page .vp-pk-btns{display:flex;flex-wrap:wrap;gap:12px;align-items:center}#musician-page .vp-pk-reset{font:inherit;cursor:pointer;margin:0;padding:12px 22px;font-size:15px}#musician-page .vp-pk-cta{display:flex;flex-direction:column;align-items:flex-start;gap:14px;margin-top:18px}#musician-page .vp-pk-cta .vp-btn{margin:0;position:static}#musician-page .vp-pk-foot{margin:0;font-size:16px;line-height:1.55;color:var(--vp-on-dark);opacity:.85;max-width:620px}#musician-page .vp-pk-group{font-size:22px;margin:30px 0 6px;color:var(--vp-on-dark)}#musician-page .vp-build h2+.vp-pk-group{margin-top:0}#musician-page .vp-pk-small{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}#musician-page .vp-pk-small .vp-pk{padding:18px;border-radius:var(--vp-radius);border:2px solid rgba(244,243,232,.18);background:rgba(244,243,232,.05);align-content:start}#musician-page .vp-pk-small .vp-pk:hover,#musician-page .vp-pk-small .vp-pk.vp-picked{border-color:var(--vp-brass)}#musician-page .vp-pk-small .vp-pk.vp-picked{background:rgba(235,252,114,.12)}#musician-page .vp-pk-small .vp-pk-price{font-size:13px;font-weight:500;color:var(--vp-brass)}@container (max-width:640px){#musician-page .vp-pk-small{grid-template-columns:repeat(2,minmax(0,1fr))}}@container (max-width:640px){#musician-page .vp-pk-grid{grid-template-columns:1fr}}#musician-page .vp-step{display:inline-block;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--vp-brass);margin-bottom:6px}#musician-page .vp-build h2{margin-bottom:18px}#musician-page .vp-build .vp-h2row{margin-bottom:6px}#musician-page .vp-build .vp-h2row h2{margin-bottom:0}#musician-page .vp-build-note{margin:-6px 0 18px;color:var(--vp-muted)}#musician-page .vp-lineups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}#musician-page .vp-lineup{font:inherit;text-align:left;cursor:pointer;display:grid;gap:6px;padding:22px 24px;border-radius:var(--vp-radius);background:rgba(244,243,232,.05);border:2px solid rgba(244,243,232,.18);color:var(--vp-on-dark);transition:border-color .2s,background .2s}#musician-page .vp-lineup strong{font-family:var(--vp-display);font-weight:400;font-size:26px;color:var(--vp-on-dark)}#musician-page .vp-lineup span{color:var(--vp-muted);font-size:15px;line-height:1.45}#musician-page .vp-lineup:hover{border-color:var(--vp-brass)}#musician-page .vp-lineup.vp-picked{border-color:var(--vp-brass);background:rgba(235,252,114,.12)}#musician-page .vp-performers{grid-template-columns:repeat(4,minmax(0,1fr));gap:18px 14px}#musician-page .vp-performer{gap:6px}#musician-page .vp-pick{font:inherit;color:inherit;background:none;border:0;padding:0;text-align:left;cursor:pointer;display:grid;gap:8px}#musician-page .vp-pick h3{font-size:19px}#musician-page .vp-performer a{font-size:13px;color:var(--vp-brass);text-decoration:none}#musician-page .vp-pick .vp-card-img{position:relative;transition:box-shadow .2s}#musician-page .vp-pick:hover .vp-card-img{box-shadow:0 0 0 3px var(--vp-brass)}#musician-page .vp-tick{position:absolute;top:8px;right:8px;width:30px;height:30px;border-radius:50%;background:var(--vp-brass);color:#212e21;display:none;place-items:center;font-weight:700}#musician-page .vp-pick.vp-picked .vp-card-img{box-shadow:0 0 0 3px var(--vp-brass)}#musician-page .vp-pick.vp-picked .vp-tick{display:grid}@container (max-width:640px){#musician-page .vp-performers{grid-template-columns:repeat(2,minmax(0,1fr))}#musician-page .vp-lineups{grid-template-columns:1fr}}@container (min-width:461px){#musician-page .vp-split.vp-split-tall{grid-template-columns:minmax(0,1fr) minmax(200px,260px)!important;gap:24px 32px;align-items:center}#musician-page .vp-split.vp-split-tall .vp-video.vp-tall{justify-self:end;max-width:260px}}/* tidy builder: tag sits on the photo so cards line up */#musician-page .vp-pk-card .vp-pk-addtag{position:absolute;top:10px;left:10px;z-index:2;margin:0;padding:4px 10px;border-radius:999px;background:rgba(33,46,33,.82);font-size:10.5px;line-height:1.3}#musician-page .vp-pk-budget.vp-pk-budget .vp-pk-group{font-size:15px;margin:0 0 4px}@media (min-width:900px){#musician-page .vp-pk-mains.vp-pk-started{align-items:stretch;grid-auto-rows:auto;row-gap:0;column-gap:16px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-opt{grid-row:span 2;grid-template-rows:subgrid;row-gap:10px;margin-bottom:16px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-card{height:100%;align-content:start}#musician-page .vp-pk-mains.vp-pk-started .vp-x-img{aspect-ratio:21/9!important}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-opt.vp-pk-wide .vp-x-img{aspect-ratio:5/1!important}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-card.vp-lineup.vp-has-img{padding-bottom:14px;gap:4px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-card>strong{font-size:22px;padding:0 18px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-card>span:not(.vp-x-img):not(.vp-tick){font-size:14px;padding:0 18px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-sub{padding:12px 14px;align-self:start}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-sub .vp-pk-group{font-size:16px;margin:0 0 8px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-pills{gap:8px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-pill{padding:7px 14px;font-size:14px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-pill span{font-size:13px}}@media (max-width:899px){#musician-page .vp-pk-sub .vp-pk-pill{padding:7px 12px;font-size:13px;line-height:1.3}#musician-page .vp-pk-sub .vp-pk-pill span{font-size:12px}#musician-page .vp-pk-budget.vp-pk-budget{padding:10px 11px 6px}#musician-page .vp-pk-budget.vp-pk-budget .vp-pk-group{font-size:13px;line-height:1.3}#musician-page .vp-pk-bud-val{font-size:20px}}';
  document.head.appendChild(st2);
  var st3 = document.createElement('style');
  st3.textContent = '#musician-page .vp-hero h1.vp-sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}'
    + '#musician-page .vp-hero h1.vp-sr+.vp-facts{margin-top:14px}'
    + '#musician-page .vp-pk-parts{margin:4px 0 14px;padding:14px 16px;border-radius:var(--vp-radius);border:1px solid rgba(235,252,114,.45);background:rgba(235,252,114,.08)}#musician-page .vp-pk-parts[hidden]{display:none}'
    + '#musician-page .vp-pk-parts-t{display:block;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--vp-brass);margin-bottom:10px}'
    + '#musician-page .vp-pk-parts-row{display:flex;flex-wrap:wrap;gap:8px}#musician-page .vp-pk-part{font:inherit;font-size:14.5px;cursor:pointer;padding:8px 14px;border-radius:999px;border:1.5px solid rgba(244,243,232,.25);background:none;color:var(--vp-on-dark)}'
    + '#musician-page .vp-pk-part.vp-done{border-color:var(--vp-brass);color:var(--vp-brass)}#musician-page .vp-pk-part.vp-on{background:var(--vp-brass);border-color:var(--vp-brass);color:#212e21;font-weight:600}'
    + '#musician-page .vp-pk-budget{display:grid;grid-template-columns:1fr auto;grid-template-areas:"h h" "note note" "val btn" "rng rng" "sc sc" "msg msg";align-items:center;column-gap:12px}'
    + '#musician-page .vp-pk-budget>h3{grid-area:h}#musician-page .vp-pk-bud-note{grid-area:note;margin:0 0 8px!important;font-size:13px;line-height:1.4;color:var(--vp-muted)}#musician-page .vp-pk-budget>.vp-pk-bud-val{grid-area:val;margin:0}#musician-page .vp-pk-budget>.vp-pk-range{grid-area:rng;margin-top:8px}#musician-page .vp-pk-budget>.vp-pk-bud-scale{grid-area:sc}'
    + '#musician-page .vp-pk-budget>.vp-pk-bud-ok{display:contents}#musician-page .vp-pk-bud-ok>.vp-pk-bud-btn{grid-area:btn;justify-self:end;white-space:nowrap}'
    + '@container (max-width:640px){#musician-page .vp-pk-bud-ok>.vp-pk-bud-btn{padding:7px 11px;font-size:12.5px}#musician-page .vp-pk-budget .vp-pk-bud-val{font-size:18px}}#musician-page .vp-pk-bud-ok>.vp-pk-bud-msg{grid-area:msg;margin-top:6px}#musician-page .vp-pk-bud-msg:empty{display:none}'
    + '#musician-page .vp-pk-bud-ok{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:12px}#musician-page .vp-pk-bud-btn{margin:0;font:inherit;font-weight:600;cursor:pointer;padding:10px 18px;font-size:14.5px}'
    + '#musician-page .vp-pk-bud-btn.vp-ok{background:transparent;color:var(--vp-brass);border:1.5px solid var(--vp-brass)}#musician-page .vp-pk-bud-msg{font-size:14px;color:var(--vp-muted)}#musician-page .vp-pk-bud-msg.vp-err{color:#f0a48c;font-weight:600}'
    + '#musician-page .vp-pk-budget.vp-flashfield{animation:vpField 1.3s ease-out}'
    // Packages: once something is picked, the three options sit side by side in compact columns (wider screens only)
    + '@container (min-width:641px){#musician-page .vp-pk-mains.vp-pk-started{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-pk-opt{gap:8px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-opt.vp-pk-wide{grid-column:auto}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-pk-card .vp-x-img,#musician-page .vp-pk-mains.vp-pk-started .vp-pk-opt.vp-pk-wide .vp-x-img{aspect-ratio:16/9!important;margin-bottom:6px}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-pk-card.vp-lineup.vp-has-img{padding:0 0 12px;gap:3px}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-pk-card>strong{font-size:18px!important;line-height:1.2;padding:0 14px!important}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-pk-card>span:not(.vp-x-img):not(.vp-tick){padding:0 14px!important;font-size:13px;line-height:1.4}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-pk-cprice{font-size:13px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-addtag{padding:0 14px;font-size:10px}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-pk-sub{padding:10px 11px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-sub .vp-pk-group{font-size:14.5px;margin:0 0 8px}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-pk-pills{gap:6px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-pill{padding:7px 12px;font-size:13.5px;border-width:1.5px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-pill span{font-size:12.5px}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-pk-budget{max-width:none;margin-top:10px}#musician-page .vp-pk-mains.vp-pk-started .vp-pk-bud-btn{padding:7px 12px;font-size:13px}'
    + '#musician-page .vp-pk-mains.vp-pk-started .vp-tick{width:24px;height:24px;font-size:13px;top:8px;right:8px}}'
    // "When do you need music?": a pick-one choice (no plus signs, no pulsing)
    + '#musician-page .vp-when-tags{gap:8px!important}#musician-page .vp-when-tags.vp-none .vp-pk-tag,#musician-page .vp-pk-tag{animation:none!important}'
    + '#musician-page .vp-pk-tag{display:inline-flex;align-items:center;gap:9px;font:inherit;font-size:15px;font-weight:500;padding:10px 18px 10px 14px;border-radius:999px;border:1.5px solid rgba(244,243,232,.22);background:rgba(244,243,232,.04);color:var(--vp-on-dark);cursor:pointer;box-shadow:none;transition:border-color .2s,background .2s}'
    + '#musician-page .vp-pk-tag:hover{border-color:var(--vp-brass);background:rgba(235,252,114,.08)}'
    + '#musician-page .vp-pk-tag:before,#musician-page .vp-pk-tag:not(.vp-picked):before,#musician-page .vp-pk-tag.vp-picked:before{content:"";flex:none;width:15px;height:15px;border-radius:50%;border:2px solid rgba(244,243,232,.45);box-sizing:border-box;transition:border-color .2s,background .2s}'
    + '#musician-page .vp-pk-tag.vp-picked{background:rgba(235,252,114,.14);border-color:var(--vp-brass);color:var(--vp-on-dark);font-weight:600}'
    + '#musician-page .vp-pk-tag.vp-picked:before{border-color:var(--vp-brass);background:var(--vp-brass);box-shadow:inset 0 0 0 3px #212e21}'
    + '@container (max-width:640px){#musician-page .vp-when-tags{flex-wrap:wrap!important}#musician-page .vp-pk-tag{font-size:13.5px;padding:8px 13px 8px 11px;gap:7px;white-space:nowrap}#musician-page .vp-pk-tag:before,#musician-page .vp-pk-tag:not(.vp-picked):before{width:13px;height:13px;content:""}}'
    + '#musician-page .vp-pk-days{margin-top:14px}#musician-page .vp-pk-days[hidden]{display:none}#musician-page .vp-pk-days>h3{font-size:19px;margin:0 0 12px;color:var(--vp-on-dark)}'
    + '#musician-page .vp-pk-days-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;align-items:stretch}'
    + '#musician-page .vp-pk-day{font:inherit;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:16px;border-radius:var(--vp-radius);border:1.5px solid rgba(244,243,232,.18);background:rgba(244,243,232,.05);color:var(--vp-on-dark);transition:border-color .2s}'
    + '#musician-page .vp-pk-day:hover{border-color:var(--vp-brass)}#musician-page .vp-pk-day.vp-on{border-color:var(--vp-brass);background:rgba(235,252,114,.1)}'
    + '#musician-page .vp-pk-day-t{font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--vp-brass)}#musician-page .vp-pk-day-t em{font-style:normal;margin-left:6px;padding:2px 8px;border-radius:999px;background:var(--vp-brass);color:#212e21;letter-spacing:.06em;font-size:10px}'
    + '#musician-page .vp-pk-day strong{font-family:var(--vp-display);font-weight:400;font-size:19px;line-height:1.2}'
    + '#musician-page .vp-pk-day ul{list-style:none;margin:2px 0 0;padding:0;display:grid;gap:4px}#musician-page .vp-pk-day li{position:relative;padding-left:18px;font-size:13.5px;line-height:1.4;color:var(--vp-muted)}#musician-page .vp-pk-day li:before{content:"\\2713";position:absolute;left:0;color:var(--vp-brass);font-weight:700}'
    + '#musician-page .vp-pk-day-h{margin-top:auto;padding-top:6px;font-size:13px;color:var(--vp-muted)}#musician-page .vp-pk-day-p{font-weight:600;font-size:16px;color:var(--vp-on-dark)}#musician-page .vp-pk-day-go{font-size:13px;color:var(--vp-brass);font-weight:600}'
    + '#musician-page .vp-pk-day-empty{border-style:dashed;justify-content:center}#musician-page .vp-pk-day-empty strong{color:var(--vp-muted);font-size:17px}'
    + '#musician-page .vp-pk-grand{margin-top:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 20px;padding:16px 20px;border-radius:var(--vp-radius);background:var(--vp-brass);color:#212e21}'
    + '#musician-page .vp-pk-grand span{display:block;font-size:12px;letter-spacing:.14em;text-transform:uppercase;font-weight:600}#musician-page .vp-pk-grand small{display:block;font-size:13px;margin-top:2px}'
    + '#musician-page .vp-pk-grand strong{font-family:var(--vp-display);font-weight:400;font-size:clamp(24px,3vw,32px);line-height:1}'
    + '#musician-page .vp-pk-tpart{display:block;font-family:var(--vp-body);font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--vp-brass);margin-bottom:2px}'
    + '#musician-page .vp-pk-more{margin-top:18px;padding:18px 20px;border-radius:var(--vp-radius);border:1px dashed rgba(235,252,114,.55);background:rgba(235,252,114,.06);max-width:620px}#musician-page .vp-pk-more[hidden]{display:none}'
    + '#musician-page .vp-pk-more h3{font-size:19px;margin:0 0 4px;color:var(--vp-on-dark)}#musician-page .vp-pk-more p{color:var(--vp-muted);font-size:14.5px;margin:0 0 12px}'
    + '#musician-page .vp-pk-more-btns{display:flex;flex-wrap:wrap;gap:10px}#musician-page .vp-pk-more-btns .vp-btn{margin:0;font:inherit;font-weight:600;cursor:pointer;padding:10px 18px;font-size:14.5px}'
    + '#musician-page .vp-pk-nextpart{margin:0;font:inherit;font-weight:600;cursor:pointer;padding:12px 22px}#musician-page .vp-pk-nextpart[hidden],#musician-page .vp-pk-go[hidden]{display:none}'
    + '#musician-page .vp-elist .vp-el-who{display:flex;align-items:center;gap:10px;min-width:0}#musician-page .vp-elist li.vp-el-m{align-items:center}'
    + '#musician-page .vp-elist .vp-el-who img{width:38px;height:38px;border-radius:50%;object-fit:cover;flex:none;border:2px solid var(--vp-brass)}#musician-page .vp-el-bubbles{display:flex;flex-wrap:wrap;gap:12px;margin:4px 0 2px}#musician-page .vp-el-bubbles:empty{display:none}#musician-page .vp-el-bub{position:relative;width:60px;height:60px;flex:none}#musician-page .vp-el-bub img{width:60px;height:60px;border-radius:50%;object-fit:cover;display:block;border:2px solid var(--vp-brass)}#musician-page .vp-el-bub button{position:absolute;top:-4px;right:-4px;width:22px;height:22px;border-radius:50%;border:0;background:#182218;color:#f4f3e8;font-size:11px;line-height:1;cursor:pointer;display:grid;place-items:center;padding:0;box-shadow:0 0 0 2px var(--vp-brass)}#musician-page .vp-el-bub button:hover{background:var(--vp-brass);color:#212e21}#musician-page .vp-elist ul:empty{display:none}#musician-page .vp-el-bubbles:not(:empty)+ul:not(:empty){margin-top:10px}'
    + '#musician-page .vp-choose{display:grid;gap:10px;justify-items:start}#musician-page .vp-choose.vp-choose-tight{margin-bottom:-48px}#musician-page .vp-choose .vp-add{margin:0;font:inherit;font-weight:600;cursor:pointer;padding:14px 26px}#musician-page .vp-choose .vp-add[disabled]{opacity:.6}#musician-page .vp-choose .vp-add-note{color:var(--vp-muted);font-size:14.5px;max-width:60ch}#musician-page .vp-choose .vp-add-note a{color:var(--vp-brass)}'
    + '@media (max-width:640px){#musician-page .vp-choose.vp-choose-tight{margin-bottom:-36px}#musician-page .vp-choose .vp-add{width:100%}}'
    + '#musician-page .vp-addpk{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 18px;padding:12px 16px;border-radius:var(--vp-radius);border:1px solid rgba(235,252,114,.45);background:rgba(235,252,114,.08)}'
    + '#musician-page .vp-addpk>div{flex:1 1 200px;min-width:0}#musician-page .vp-addpk h2{font-size:17px!important;line-height:1.25!important;margin:0 0 2px!important}#musician-page .vp-addpk p{color:var(--vp-muted);max-width:52ch;font-size:14px;line-height:1.35;margin:0}'
    + '#musician-page#musician-page .vp-addpk .vp-addpk-btn.vp-addpk-btn{margin:0;white-space:nowrap;padding:9px 16px!important;font-size:14.5px!important;min-height:0!important;line-height:1.2!important}'
    + '#musician-page .vp-pk-with{margin:0 0 16px;padding:12px 16px;border-radius:var(--vp-radius-sm);background:rgba(235,252,114,.12);border:1px solid var(--vp-brass);color:var(--vp-on-dark);font-size:15px}#musician-page .vp-pk-with strong{color:var(--vp-brass)}'
    + '#musician-page.vp-anon .vp-hero{min-height:min(48vh,420px)}#musician-page.vp-anon .vp-hero-in{padding-bottom:28px}'
    + '#musician-page.vp-anon .vp-body{padding-top:36px}#musician-page.vp-anon .vp-main h2{margin-bottom:12px}'
    + '@container (min-width:641px){#musician-page.vp-anon .vp-split.vp-split-tall{grid-template-columns:minmax(0,1fr) minmax(180px,220px)!important}#musician-page.vp-anon .vp-split.vp-split-tall .vp-video.vp-tall{max-width:220px}}'
    + '@media (max-width:899px){#musician-page.vp-anon .vp-hero{min-height:260px}#musician-page.vp-anon .vp-body{padding-top:28px}}';
  document.head.appendChild(st3);

  var st4 = document.createElement('style');
  st4.textContent = '#musician-page .vp-ctl{position:absolute;left:0;right:0;bottom:0;z-index:3;display:none;align-items:center;gap:8px;padding:28px 10px 10px;background:linear-gradient(180deg,transparent,rgba(10,16,10,.85));border-radius:0 0 var(--vp-radius) var(--vp-radius);transition:opacity .25s}'
    + '#musician-page .vp-playing>.vp-ctl{display:flex}#musician-page .vp-playing.vp-idle>.vp-ctl{opacity:0}#musician-page .vp-playing.vp-idle{cursor:none}'
    + '#musician-page .vp-ctl button{flex:none;width:32px;height:32px;padding:6px;margin:0;border:0;border-radius:50%;background:transparent;color:#f4f3e8;cursor:pointer;display:grid;place-items:center;box-shadow:none;transition:color .15s,background .15s}'
    + '#musician-page .vp-ctl button:hover{color:#ebfc72;background:rgba(244,243,232,.08)}#musician-page .vp-ctl svg{width:100%;height:100%;display:block}'
    + '#musician-page .vp-ctl .vp-c-pp{width:36px;height:36px;padding:9px;background:#ebfc72;color:#212e21}#musician-page .vp-ctl .vp-c-pp:hover{background:#f3ffa3;color:#212e21}'
    + '#musician-page .vp-c-bar{position:relative;flex:1;height:5px;border-radius:99px;background:rgba(244,243,232,.22);cursor:pointer;touch-action:none;outline:none}'
    + '#musician-page .vp-c-bar:before{content:"";position:absolute;left:0;right:0;top:-10px;bottom:-10px}'
    + '#musician-page .vp-c-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:inherit;width:0;pointer-events:none}#musician-page .vp-c-buf{background:rgba(244,243,232,.25)}'
    + '#musician-page .vp-c-fill{background:#ebfc72}#musician-page .vp-c-fill:after{content:"";position:absolute;right:-6px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:#ebfc72;box-shadow:0 0 0 3px rgba(235,252,114,.25)}'
    + '#musician-page .vp-c-t{flex:none;font-size:12px;font-variant-numeric:tabular-nums;color:#f4f3e8;opacity:.9;min-width:74px;text-align:center}'
    + '#musician-page .vp-vwrap.vp-playing.vp-paused .vp-play{display:grid}'
    + '#musician-page .vp-vwrap:fullscreen{background:#182218;display:flex;align-items:center;justify-content:center}#musician-page .vp-vwrap:fullscreen video{width:100%;height:100%;max-height:100vh;object-fit:contain;border-radius:0}#musician-page .vp-vwrap:fullscreen>.vp-ctl{border-radius:0;padding:40px 24px 20px}'
    // Two portrait videos side by side next to the bio
    + '#musician-page .vp-split.vp-split-pair{grid-template-columns:minmax(0,1fr) minmax(320px,460px)}'
    + '#musician-page .vp-pair{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}#musician-page .vp-pair .vp-video{max-width:none!important}'
    + '@container (max-width:640px){#musician-page .vp-split.vp-split-pair{grid-template-columns:1fr}#musician-page .vp-pair{gap:10px}}'
    + '@media (max-width:760px){#musician-page .vp-split.vp-split-pair{grid-template-columns:1fr}}'
    + '#musician-page .vp-crop video{aspect-ratio:9/16!important;object-fit:cover!important;width:100%;height:auto}'
    + '#musician-page .vp-crop.vp-open video{object-fit:contain!important;background:#000}'
    + '#musician-page .vp-crop .vp-vwrap:fullscreen video,#musician-page .vp-crop .vp-vwrap:-webkit-full-screen video{aspect-ratio:auto!important;object-fit:contain!important;height:100%}'
    + '#musician-page .vp-crop .vp-vwrap:after{content:"";position:absolute;top:10px;right:10px;width:26px;height:26px;border-radius:50%;background:rgba(10,16,10,.6) url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27%3E%3Cpath fill=%27none%27 stroke=%27%23eae6dd%27 stroke-width=%272%27 stroke-linecap=%27round%27 d=%27M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5%27/%3E%3C/svg%3E") center/14px no-repeat;pointer-events:none}'
    + '#musician-page .vp-crop.vp-open .vp-vwrap:after{display:none}'
    + '#musician-page .vp-vwrap{container-type:inline-size}@container (max-width:300px){#musician-page .vp-c-t{display:none}#musician-page .vp-ctl{gap:4px;padding-left:8px;padding-right:6px}#musician-page .vp-ctl button{width:28px;height:28px}#musician-page .vp-ctl .vp-c-pp{width:32px;height:32px;padding:8px}}'
    // "On stage" full-screen player in the site colours
    // (same look as the photo viewer on the venue pages: black backdrop, rounded media, dark glass arrows at the edges, count underneath)
    + '#musician-page .vp-oslb{background:rgba(0,0,0,.96);gap:0;padding:16px}'
    + '#musician-page .vp-oslb .vp-os-fr{position:relative;flex:none;height:min(84vh,84dvh,calc((100vw - 150px) * 16 / 9));aspect-ratio:9/16;border-radius:var(--vp-radius);overflow:hidden;background:#000}'
    + '#musician-page .vp-oslb .vp-os-fr video{display:block;width:100%;height:100%;max-height:none;max-width:none;object-fit:cover;border-radius:0;aspect-ratio:auto;border:0}'
    + '#musician-page .vp-oslb .vp-os-fr .vp-ctl{border-radius:0}'
    + '#musician-page .vp-oslb .vp-os-fr.vp-wait:before{content:"";position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid rgba(244,243,232,.25);border-top-color:#f4f3e8;animation:vpSpin .8s linear infinite;z-index:2;pointer-events:none}'
    + '@keyframes vpSpin{to{transform:rotate(360deg)}}'
    + '#musician-page .vp-oslb .vp-os-p,#musician-page .vp-oslb .vp-os-f{position:absolute;top:50%;transform:translateY(-50%);z-index:2;width:52px;height:52px;padding:0;display:grid;place-items:center;color:#f4f3e8;background:rgba(0,0,0,.45);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(244,243,232,.35);transition:background .2s}'
    + '#musician-page .vp-oslb .vp-os-p{left:18px}#musician-page .vp-oslb .vp-os-f{right:18px}'
    + '#musician-page .vp-oslb .vp-os-p svg,#musician-page .vp-oslb .vp-os-f svg{width:22px;height:22px}'
    + '#musician-page .vp-oslb .vp-os-p:hover,#musician-page .vp-oslb .vp-os-f:hover{background:rgba(235,252,114,.45);border-color:#ebfc72}'
    + '#musician-page .vp-oslb .vp-os-x{top:16px;right:18px;z-index:2;width:44px;height:44px;border:0;background:rgba(244,243,232,.12);color:#f4f3e8;font-size:26px;line-height:1}'
    + '#musician-page .vp-oslb .vp-os-n{position:absolute;top:auto;bottom:18px;left:50%;right:auto;font-family:inherit;letter-spacing:0;transform:translateX(-50%);color:#f4f3e8;font-size:14px;opacity:.8}'
    + '@media (max-width:640px){#musician-page .vp-oslb{padding:16px 0;touch-action:none;overscroll-behavior:contain}#musician-page .vp-oslb .vp-os-fr{height:min(80vh,80dvh,calc(100vw * 16 / 9))}#musician-page .vp-oslb .vp-os-p,#musician-page .vp-oslb .vp-os-f{width:40px;height:40px;background:rgba(0,0,0,.6)}#musician-page .vp-oslb .vp-os-p{left:8px}#musician-page .vp-oslb .vp-os-f{right:8px}#musician-page .vp-oslb .vp-os-n{bottom:10px}}';
  // Phones: the floating booking button is a small glass bubble; it opens out to say what was added, then tucks back in.
  var st5 = document.createElement('style');
  st5.textContent = '@media (max-width:1000px){'
    + '#musician-page .vp-aside:not(.vp-open) .vp-sheet{max-width:250px;transition:max-width .35s cubic-bezier(.3,.7,.2,1)}'
    + '#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar{padding:9px 16px;font-size:14px;font-weight:600;gap:7px;white-space:nowrap;background:rgba(24,34,24,.72);-webkit-backdrop-filter:blur(14px) saturate(150%);backdrop-filter:blur(14px) saturate(150%);border:1px solid rgba(235,252,114,.65);color:#ebfc72;box-shadow:0 6px 20px rgba(0,0,0,.4);animation:none}'
    + '#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar svg{width:16px;height:16px}'
    + '#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar span:not(.vp-who-mini){display:inline-flex;align-items:center;gap:7px;overflow:hidden;text-overflow:ellipsis}'
    + '#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar span[data-n]:after{content:attr(data-n);flex:none;min-width:20px;height:20px;padding:0 6px;border-radius:99px;background:#ebfc72;color:#212e21;font-size:12px;font-weight:700;line-height:20px;text-align:center}'
    + '#musician-page .vp-aside.vp-mini:not(.vp-open) .vp-sheet{max-width:130px}'
    + '#musician-page .vp-aside.vp-mini:not(.vp-open) .vp-sheet-bar:not(.vp-bar-msg){padding:8px 13px}'
    + '#musician-page .vp-aside.vp-mini:not(.vp-open) .vp-sheet-bar:not(.vp-bar-msg) span:not(.vp-who-mini){font-size:0}'
    + '#musician-page .vp-aside.vp-mini:not(.vp-open) .vp-sheet-bar:not(.vp-bar-msg) span:not(.vp-who-mini):before{content:"Book";font-size:14px}'
    + '#musician-page .vp-aside:not(.vp-open) .vp-sheet:has(.vp-bar-msg){max-width:340px}'
    + '#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar.vp-bar-msg{background:#ebfc72;color:#212e21;border-color:#ebfc72}#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar.vp-bar-msg svg{color:#212e21}#musician-page .vp-aside:not(.vp-open) .vp-sheet-bar.vp-bar-msg span[data-n]:after{display:none}'
    + '}';
  document.head.appendChild(st4);
  document.head.appendChild(st5);
  var keyHandler = null;

  function load() {
    slug = (root.getAttribute('data-musician') || '').trim().toLowerCase();
    root.innerHTML = '<style>@keyframes wd2Shim{0%{background-position:-400px 0}100%{background-position:400px 0}}.wd2-sk{background:#2c3b2c linear-gradient(90deg,rgba(244,243,232,0) 0,rgba(244,243,232,.07) 50%,rgba(244,243,232,0) 100%) no-repeat;background-size:400px 100%;animation:wd2Shim 1.3s ease-in-out infinite;border-radius:14px}@media (prefers-reduced-motion:reduce){.wd2-sk{animation:none}}</style><div style="background:#212e21;padding:0 0 40px"><div class="wd2-sk" style="height:min(62vh,560px);border-radius:0"></div><div style="max-width:1100px;margin:0 auto;padding:28px clamp(16px,4vw,48px);display:grid;gap:12px"><div class="wd2-sk" style="height:34px;width:min(320px,70%)"></div><div class="wd2-sk" style="height:14px;width:min(620px,95%)"></div><div class="wd2-sk" style="height:14px;width:min(540px,85%)"></div><div class="wd2-sk" style="height:14px;width:min(460px,75%)"></div></div></div>';
    var getData = window.WD2_MUSICIANS ? Promise.resolve(window.WD2_MUSICIANS)
      : fetch(DATA_URL, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    getData
      .then(function (DATA) {
        var m = null;
        for (var i = 0; i < DATA.musicians.length; i++) if (DATA.musicians[i].slug === slug) m = DATA.musicians[i];
        // a page copied from another musician's page shows the musician whose address it sits at, even if its code block still names the old one
        var pth = location.pathname.replace(/\/+$/, '').toLowerCase(), own = function (x) { try { return new URL(x.url).pathname.replace(/\/+$/, '').toLowerCase() === pth; } catch (e) { return false; } };
        if (pth && !(m && own(m))) for (var j = 0; j < DATA.musicians.length; j++) if (DATA.musicians[j].live !== false && own(DATA.musicians[j])) { m = DATA.musicians[j]; slug = m.slug; break; }
        if (!m) { root.innerHTML = '<div class="vp-msg">No musician called "' + esc(slug) + '" in musicians.json. Check the data-musician name in this code block.</div>'; return; }
        render(DATA, m);
      })
      .catch(function () {
        root.innerHTML = '<div class="vp-msg">Musician details could not be loaded. Please refresh the page.</div>';
      });
  }
  window.WD2MusicianPageReload = load;
  load();

  function render(DATA, m) {
    var img = function (p, w) { return (/^https?:/.test(p) ? p : DATA.imageBase + p) + (/\?/.test(p) ? '' : '?format=' + w + 'w'); };
    // Image descriptions for Google and for screen readers: say what the photo shows, in plain words
    var actAlt = function (o) {
      if (!o) return 'Live music for events in Ireland';
      if (o.packages) return 'Event entertainment packages in Ireland';
      if (o.builder || o.tradBand === 'band') return 'Modern trad band playing live at an event in Ireland';
      if (o.related) return (o.subjectName || o.name) + ' for events in Ireland';
      var ev = o.events || [], cer = ev.indexOf('ceremony') !== -1, late = ev.indexOf('day2') !== -1 || ev.indexOf('afterdinner') !== -1;
      return 'Live musician for events in Ireland, ' + o.name;
    };
    // Heart button: saves this act to the couple's enquiry (their photo shows in every form) and lets them keep browsing
    var HEART = '<i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></i>';
    var heartBtn = function (extra, text) { return '<button type="button" class="vp-add vp-heart' + (extra ? ' ' + extra : '') + '" aria-pressed="false" aria-label="Save to my enquiry">' + HEART + (text ? '<span class="vp-heart-t">Save to my enquiry</span>' : '') + '</button>'; };
    var L = DATA.eventLabels || { ceremony: 'Ceremony & drinks reception', day2: 'Day 2', afterdinner: 'After dinner' };
    var ORDER = ['ceremony', 'day2', 'afterdinner'];
    var sets = [];
    // Ceremony view: opened from the ceremony & drinks reception page (?for=ceremony). The same profile, but with the
    // musician's calmer ceremony videos/clips/bio where musicians.json has them under "ceremony": {videos, onstage, bio, photo}.
    var cer = /[?&]for=ceremony\b/.test(location.search) && (DATA.ceremonyList || []).indexOf(m.slug) !== -1, cm = (cer && m.ceremony) || {};
    var cq = cer ? '?for=ceremony' : '';
    if (cm.photo) m = Object.assign({}, m, { photo: cm.photo, photoPosition: cm.photoPosition || m.photoPosition });
    var bio = cm.bio || m.bio || [];
    var vids = cm.videos || m.videos || [];
    var events = ORDER.filter(function (e) { return (m.events || []).indexOf(e) !== -1; });
    var extras = [];
    if (m.tradBand) extras.push('Trad band');
    if (m.duo) extras.push('Duo');

    var h = '';
    var pos = m.photoPosition ? ' style="object-position:' + esc(m.photoPosition) + '"' : '';
    h += '<header class="vp-hero"><img src="' + img(m.photo, 2500) + '" alt="' + esc(actAlt(m)) + '"' + pos + '>';
    h += '<div class="vp-hero-in vp-pad"><div class="vp-eyebrow">Orcha Events · ' + esc(m.eyebrow || 'Live musician') + '</div>';
    // Musicians with hidden names get no visible heading: the "Available for" line is the first thing under the photo
    h += '<h1' + (m.hideName ? ' class="vp-sr"' : '') + '>' + esc(m.hideName ? 'Live wedding musician' : m.name) + '</h1>';

    h += '<div class="vp-facts">';
    if (m.facts) m.facts.forEach(function (f) { h += '<div class="vp-fact"><span>' + esc(f.label) + '</span><strong>' + esc(f.value) + '</strong></div>'; });
    else {
      h += '<div class="vp-fact">' + '<span>' + (m.hideName ? 'Available for' : 'Performs at') + '</span>' + '<strong>' + esc(events.map(function (e) { return L[e]; }).join(' · ') || 'Corporate & private events') + '</strong></div>';
      if (extras.length) h += '<div class="vp-fact"><span>Also available</span><strong>' + esc(extras.join(' · ')) + '</strong></div>';
    }
    h += '<a class="vp-btn" href="#vp-enquire">Check availability</a>' + (m.packages ? '' : heartBtn('vp-heart-hero', false)) + '</div></div></header>';
    // DJ pages: a row of tabs under the banner to switch between DJ / DJ & Sax / Karaoke
    if (m.related) {
      h += '<nav class="vp-tabs vp-pad" aria-label="' + esc(m.relatedTitle || 'Options') + '">';
      m.related.forEach(function (sl) {
        var o = DATA.musicians.filter(function (x) { return x.slug === sl; })[0]; if (!o) return;
        var here = o.slug === m.slug, pr = ((o.facts || [])[0] || {}).value || '';
        h += '<a class="vp-tab' + (here ? ' vp-tab-on' : '') + '" href="' + esc(o.url) + '"' + (here ? ' aria-current="page"' : '') + '><strong>' + esc(o.name) + '</strong><span>' + esc(pr) + '</span></a>';
      });
      h += '</nav>';
    }

    var allVideos = [];
    function videoTag(x, label, crop) {
      var mm = x.seconds ? Math.floor(x.seconds / 60) + ':' + ('0' + Math.round(x.seconds % 60)).slice(-2) : '';
      allVideos.push(x);
      return '<figure class="vp-video' + (x.shape === 'tall' ? ' vp-tall' : '') + (crop ? ' vp-tall vp-crop' : '') + '"><div class="vp-vwrap"><video data-v="' + (allVideos.length - 1) + '" playsinline preload="none" poster="' + (x.posterUrl ? x.posterUrl : x.poster ? img(x.poster, 1500) : (x.base || DATA.videoBase) + x.id + '/thumbnail') + '" aria-label="Video of ' + esc(label) + '"></video>'
        + '<button type="button" class="vp-play" aria-label="Play video of ' + esc(label) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4l15 8-15 8z"/></svg></button></div><figcaption>' + esc(x.title || (m.hideName ? 'Live video' : label + ' live')) + (mm ? ' · ' + mm : '') + '</figcaption></figure>';
    }
    function galleryTag(list, label) {
      if (!list || !list.length) return '';
      var n = list.length >= 6 ? 6 : list.length >= 4 ? 4 : list.length;
      var si = sets.push(list) - 1, shown = list.slice(0, n);
      var g = '<div class="vp-gallery' + (n === 6 ? ' vp-g6' : '') + '" data-set="' + si + '">';
      shown.forEach(function (p, i) {
        g += '<button type="button" data-set="' + si + '" data-i="' + i + '" aria-label="Open photo ' + (i + 1) + ' of ' + list.length + ' of ' + esc(label) + '"><img loading="lazy" src="' + img(p, 750) + '" alt="' + esc(label) + ' performing live at an event, photo ' + (i + 1) + '"></button>';
      });
      g += '</div>';
      if (list.length > shown.length) g += '<button class="vp-more" type="button" data-set="' + si + '" data-i="0">View all ' + list.length + ' photos</button>';
      return g;
    }

    h += '<div class="vp-body vp-pad"><div class="vp-main">';

    // About, with the first video beside it when there is one
    if (m.packages && events.length) var tags = '<p class="vp-build-note vp-when-hint">' + esc(m.packages.whenHint || 'When do you need music? Tap all that apply.') + '</p><div class="vp-tags vp-when-tags">'
      + events.map(function (e) { return '<button type="button" class="vp-tag vp-pk-tag" data-when="' + esc(e) + '" aria-pressed="false">' + esc(L[e]) + '</button>'; }).join('')
      + '<button type="button" class="vp-tag vp-pk-tag" data-when="other" aria-pressed="false">Other</button></div>'
      + '<button type="button" class="vp-pk-reset2" hidden>\u21ba Start again</button>'
      + '<div class="vp-pk-next vp-pk-next-when" data-next="pick" hidden><span class="vp-pk-next-t"></span><button type="button" class="vp-btn">Next: choose your music ↓</button></div>';
    else var tags = '<div class="vp-tags">' + events.map(function (e) { return '<span class="vp-tag">' + esc(L[e]) + '</span>'; }).join('')
      + extras.concat(m.tags || []).map(function (x) { return '<span class="vp-tag">' + esc(x) + '</span>'; }).join('') + '</div>';
    var aboutText = '<h2>' + esc(m.aboutTitle || ('About ' + m.name)) + '</h2>' + (bio.length ? bio.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') : '<p>' + esc(m.name) + ' is one of the live musicians on the Orcha Events roster. Get in touch to hear more and check availability for your date.</p>') + tags;
    // Two portrait videos sit side by side next to the bio instead of one there and one under "More videos"
    // On phones, a landscape + portrait pair also sits side by side: the landscape one is shown as a portrait crop
    // and opens full screen (in landscape) when played.
    var narrow = (window.innerWidth || 1000) <= 760;
    var mix = vids.length >= 2 && (vids[0].shape === 'tall') !== (vids[1].shape === 'tall');
    var many = vids.length > 2;
    var pair = vids.length >= 2 && ((vids[0].shape === 'tall' && vids[1].shape === 'tall') || mix || many);
    if (pair) {
      var pv = many ? vids.slice() : mix ? (vids[0].shape === 'tall' ? [vids[1], vids[0]] : [vids[0], vids[1]]) : [vids[0], vids[1]];
      h += '<section class="vp-about vp-split vp-split-pair"><div>' + aboutText + '</div>' + (many ? '<div class="vp-pair-w">' : '') + '<div class="vp-pair' + (many ? ' vp-pair-scroll' : '') + '">' + pv.map(function (x) { return videoTag(x, m.name, x.shape !== 'tall'); }).join('') + '</div>' + (many ? '<button type="button" class="vp-pa vp-pa-l" aria-label="Previous videos" disabled>‹</button><button type="button" class="vp-pa vp-pa-r" aria-label="More videos">›</button></div>' : '') + '</section>';
    }
    else if (vids.length) h += '<section class="vp-about vp-split' + (vids[0].shape === 'tall' ? ' vp-split-tall' : '') + '"><div>' + aboutText + '</div>' + videoTag(vids[0], m.name) + '</section>';
    else h += '<section class="vp-about">' + aboutText + '</section>';

    // Any videos beyond the ones beside the bio go first in "Recent videos" (no separate "More videos" section)
    var extraVids = pair ? [] : vids.slice(1);

    // "On stage": short clips from the musician's social media, shown as tall tiles; tapping one opens it full screen.
    // Nothing here names the musician or links out, so anonymous profiles stay anonymous.
    var onstage = extraVids.concat(cm.onstage || m.onstage || []);
    if (onstage.length) {
      h += '<section class="vp-onstage"><h2>' + esc(m.onstageTitle || 'Recent videos') + '</h2><p class="vp-os-sub">' + esc(m.onstageSub || 'Real moments from recent gigs.') + '</p><div class="vp-os-w"><button type="button" class="vp-os-a vp-os-l" aria-label="Scroll clips left" disabled>‹</button><div class="vp-os">';
      onstage.forEach(function (x, i) {
        var mm = x.seconds ? Math.floor(x.seconds / 60) + ':' + ('0' + Math.round(x.seconds % 60)).slice(-2) : '';
        var th = x.posterUrl ? x.posterUrl : x.poster ? img(x.poster, 750) : (x.base || DATA.videoBase) + x.id + '/thumbnail';
        h += '<button type="button" class="vp-os-t" data-os="' + i + '" aria-label="Play clip ' + (i + 1) + ' of ' + onstage.length + '"><img loading="lazy" src="' + esc(th) + '" alt="' + esc(actAlt(m)) + ', live video clip ' + (i + 1) + '"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4l15 8-15 8z"/></svg>' + mm + '</span></button>';
      });
      h += '</div><button type="button" class="vp-os-a vp-os-r" aria-label="Scroll clips right">›</button></div></section>';
    }

    // Instagram box that links straight to an account we own (the trad band's House of Trad page). Set in musicians.json as
    // "instagram": { "handle": "...", "name": "House of Trad" }. Solo musicians don't get one: their profiles stay anonymous.
    var ig = m.instagram, igHandle = ig && String(ig.handle || '').replace(/^@/, '');
    if (ig && igHandle && /^[A-Za-z0-9._]{2,30}$/.test(igHandle)) {
      var igUrl = /^https:\/\/(www\.)?instagram\.com\//.test(ig.url || '') ? ig.url : 'https://www.instagram.com/' + igHandle + '/', igName = ig.name || m.name;
      // tiles: the page's videos (they play right in the box), then the band photo, then any extra images listed in
      // musicians.json as instagram.tiles (these open Instagram). Phones show 3, desktop up to 5.
      var igVidTile = function (x) {
        allVideos.push(x);
        return '<span class="vp-ig-t vp-ig-vid"><span class="vp-vwrap"><video data-v="' + (allVideos.length - 1) + '" playsinline preload="none" poster="' + esc(x.posterUrl ? x.posterUrl : x.poster ? img(x.poster, 750) : (x.base || DATA.videoBase) + x.id + '/thumbnail') + '" aria-label="' + esc(igName) + ' video"></video>'
          + '<button type="button" class="vp-play" aria-label="Play video"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4l15 8-15 8z"/></svg></button></span></span>';
      };
      var igImgTile = function (src) { return '<a class="vp-ig-t" href="' + esc(igUrl) + '" target="_blank" rel="noopener" aria-label="' + esc(igName) + ' on Instagram"><img loading="lazy" src="' + esc(src) + '" alt=""></a>'; };
      // Reels from the account itself (musicians.json "instagram.reels": the codes from each reel's link). Each tile shows the reel's
      // own cover through Instagram's embed and opens that reel on Instagram when tapped (Instagram won't play reels inside other sites).
      var igReel = function (c) {
        var u = 'https://www.instagram.com/reel/' + c + '/';
        return '<a class="vp-ig-t vp-ig-reel" href="' + esc(u) + '" target="_blank" rel="noopener" aria-label="Watch this ' + esc(igName) + ' reel on Instagram">'
          + '<img src="https://raw.githubusercontent.com/conorclmurphy/Orcha-code/main/img/house-of-trad/' + esc(c) + '.jpg" alt="" loading="lazy" decoding="async">'
          + '<span class="vp-ig-rp"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M10 8.5l6 3.5-6 3.5z"/></svg></span></a>';
      };
      if (ig.reels && ig.reels.length) igVidTile = null;
      var igList = ig.reels && ig.reels.length ? ig.reels.slice(0, 5).map(function (c) { return { r: c }; }) : (m.videos || []).map(function (x) { return { v: x }; }).concat(m.photo ? [{ i: img(m.photo, 750) }] : []).concat((ig.tiles || []).map(function (t) { return { i: img(t, 500) }; })).slice(0, 5);
      h += '<section class="vp-ig">' + (ig.title ? '<h2>' + esc(ig.title) + '</h2>' : '')  // no heading unless "title" is set in musicians.json
        + '<div class="vp-ig-card"><a class="vp-ig-head" href="' + esc(igUrl) + '" target="_blank" rel="noopener" aria-label="' + esc(igName) + ' on Instagram (opens Instagram)">' + (m.photo ? '<img class="vp-ig-av" loading="lazy" src="' + esc(img(m.photo, 300)) + '" alt="">' : '')
        + '<span class="vp-ig-id"><strong>' + esc(igName) + '</strong><em>@' + esc(igHandle) + '</em></span>'
        + '<span class="vp-ig-go"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor"/></svg>View on Instagram</span></a>'
        + (igList.length ? '<div class="vp-ig-grid">' + igList.map(function (t) { return t.r ? igReel(t.r) : t.v ? igVidTile(t.v) : igImgTile(t.i); }).join('') + '</div>' : '')
        + '<a class="vp-ig-note" href="' + esc(igUrl) + '" target="_blank" rel="noopener">' + esc(ig.text || 'More clips, sessions and behind the scenes.') + '</a></div></section>';
    }

    if (m.gallery && m.gallery.length) h += '<section><h2>Gallery</h2>' + galleryTag(m.gallery, m.name) + '</section>';

    // Solo musician profiles: offer to add this musician to a package
    var soloPage = !m.builder && !m.packages && !m.related;
    if (soloPage) h += '<section class="vp-choose vp-choose-tight">' + heartBtn('', true) + '<p class="vp-add-note" hidden></p></section>';
    if (soloPage) h += '<section class="vp-addpk"><div><h2>Want more than 2 hours of music?</h2><p>Pair with a second musician, a band or a DJ.</p></div>'
      + '<a class="vp-btn vp-addpk-btn" href="/packages">Add to a package →</a></section>';

    // Build-your-band pages (the trad band): step 1 pick the line-up, step 2 pick the solo performer
    if (m.builder) {
      var b = m.builder;
      h += '<section class="vp-build"><h2>' + esc(b.step1 || 'Choose your line-up') + '</h2><div class="vp-lineups">';
      b.lineups.forEach(function (x) {
        h += '<button type="button" class="vp-lineup" data-lineup="' + esc(x.title) + '" data-needs="' + esc(x.needs || '') + '"><strong>' + esc(x.title) + '</strong><span>' + esc(x.text) + '</span></button>';
      });
      h += '</div>';
      // House of Trad: once a line-up is picked, a small add-on pops up underneath (the céilí package). Ticking it changes the form's line-up to e.g. "Duo + Céilí package"
      var luV = m.addon && m.addon.video;
      if (m.addon) h += '<div class="vp-lu-addon" hidden>'
        + (luV ? '<button type="button" class="vp-lu-vid" aria-label="Play a clip of the céilí"><video src="' + esc(luV.mp4) + '" poster="' + esc(luV.poster || '') + '" preload="none" playsinline loop></video><span class="vp-lu-vp" aria-hidden="true"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 4.5l13 7.5-13 7.5z"/></svg></span></button>' : '')
        + '<div class="vp-lu-addon-t"><strong>' + esc(m.addon.title) + '?</strong><span>' + esc(m.addon.short || m.addon.text) + '</span></div>'
        + '<button type="button" class="vp-addon-opt vp-lu-ceili" aria-pressed="false" data-addon="' + esc((m.addon.options || ['Add-on'])[0]) + '">' + esc((m.addon.options || ['Add-on'])[0]) + '</button></div>';
      h += '</section>';
      var pool = [];
    }

    // Packages page: 1 pick the main act (solo musician, trad band or DJ), 2 add the other two as add-ons; the matching package lights up
    if (m.packages) {
      var P = m.packages, euro = function (n) { return '€' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
      var BANDS = P.bands || [], bandMin = BANDS.filter(function (b) { return b.from; }).map(function (b) { return b.from; }).sort(function (a, b) { return a - b; })[0];
      var xImg = function (id) { var x = P.extras.filter(function (e) { return e.id === id; })[0]; return x && x.image; };
      var pill = function (attr, val, label, sub) { return '<button type="button" class="vp-pk-pill" data-' + attr + '="' + esc(val) + '"><strong>' + esc(label) + '</strong>' + (sub ? ' <span>' + esc(sub) + '</span>' : '') + '</button>'; };
      var OPTS = [
        { id: 'solo', title: 'Solo musician', price: 'From ' + euro(P.soloFrom), text: 'One of our hand-picked singer-guitarists.', image: xImg('second'),
          sub: '<h3 class="vp-pk-group">How many musicians?</h3><div class="vp-pk-pills">' + pill('solo', '1', 'One musician', '2 hours') + pill('solo', '2', 'Two, back to back', '4 hours') + '</div>'
            + '<div class="vp-pk-budget" hidden style="display:none!important"><h3 class="vp-pk-group">Maximum budget for your solo musician</h3>'
            + '<p class="vp-pk-bud-note">This will allow us to give you all the options within this budget.</p>'
            + '<output class="vp-pk-bud-val" for="vp-pk-range">€650</output>'
            + '<input type="range" id="vp-pk-range" class="vp-pk-range" min="650" max="1500" step="50" value="650" aria-label="Maximum budget for your solo musician">'
            + '<div class="vp-pk-bud-scale"><span>€650</span><span>€1,500</span></div>'
            + '<div class="vp-pk-bud-ok"><button type="button" class="vp-btn vp-pk-bud-btn">Confirm budget</button><span class="vp-pk-bud-msg" role="status" aria-live="polite"></span></div></div>' },
        { id: 'trad', title: 'Band', price: bandMin ? 'From ' + euro(bandMin) : '', text: 'Modern trad band, jazz band or show band.', image: xImg('trad'),
          sub: '<h3 class="vp-pk-group">Choose your band</h3><div class="vp-pk-pills">' + BANDS.map(function (x) { return pill('line', x.title, x.title, x.from ? 'from ' + euro(x.from) : 'price on request'); }).join('') + '</div>'
            + (P.ceiliPrice ? (''
            + '<div class="vp-pk-ceili"><span class="vp-pk-ceili-t"><strong>Céilí package</strong><span>With an Irish dancer, before the trad band</span></span>'
            + '<button type="button" class="vp-pk-pill vp-pk-ceili-b" data-ceili="1"><span class="vp-ca">+ Add</span><span class="vp-cb">✓ Added</span> <em>from ' + euro(P.ceiliPrice) + '</em></button></div>'
            + '<style>#musician-page .vp-pk-ceili[hidden]{display:none!important}#musician-page .vp-pk-ceili{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding-top:12px;border-top:1px solid rgba(244,243,232,.12)}'
            + '#musician-page .vp-pk-ceili-t{display:flex;flex-direction:column;gap:1px;min-width:0}#musician-page .vp-pk-ceili-t strong{font-size:15px;line-height:1.25;color:var(--vp-on-dark)}#musician-page .vp-pk-ceili-t span{font-size:12.5px;line-height:1.35;color:var(--vp-muted)}'
            + '#musician-page .vp-pk-pill.vp-pk-ceili-b{flex:none;white-space:nowrap;padding:7px 13px!important;font-size:13.5px!important}#musician-page .vp-pk-ceili-b em{font-style:normal;opacity:.75}'
            + '#musician-page .vp-pk-ceili-b .vp-cb,#musician-page .vp-pk-ceili-b.vp-picked .vp-ca{display:none}#musician-page .vp-pk-ceili-b.vp-picked .vp-cb{display:inline}</style>') : '') },
        { id: 'dj', title: 'DJ', price: 'From ' + euro(P.djFrom), text: 'A DJ set with professional audio and lighting.', image: xImg('dj'),
          sub: '<h3 class="vp-pk-group">Add to the DJ</h3><div class="vp-pk-pills">' + pill('dx', '', 'DJ only', '') + P.djExtras.map(function (x) { return pill('dx', x.title, '+ ' + x.title, '+' + (x.priceFrom ? 'from ' : '') + euro(x.price)); }).join('') + '</div>' }
      ];
      h += '<div class="vp-pk-wbar" aria-hidden="true"><button type="button" class="vp-pk-back" hidden>‹ Back</button><span class="vp-pk-dots"><i></i><i></i><i></i><i></i><i></i></span><span class="vp-pk-wlabel"></span></div>';
      h += '<section class="vp-build vp-pk-step" data-step="pick"><span class="vp-step">Step 1</span><div class="vp-pk-parts" hidden></div><h2>What would you like?</h2><p class="vp-build-note vp-pk-picknote">Choose your main act. You can add the others next.</p><div class="vp-pk-mains">';
      OPTS.forEach(function (o) {
        h += '<div class="vp-pk-opt" data-o="' + o.id + '"><button type="button" class="vp-lineup vp-has-img vp-pk-card" data-o="' + o.id + '">'
          + (o.image ? '<span class="vp-x-img"><img loading="lazy" src="' + img(o.image, 600) + '" alt="' + esc(o.title) + ' for events in Ireland"></span>' : '')
          + '<em class="vp-pk-addtag">Add-on</em><strong>' + esc(o.title) + ' <small class="vp-pk-cprice">' + esc(o.price) + '</small></strong><span>' + esc(o.text) + '</span><b class="vp-pk-addcta">+ Add to package</b><span class="vp-tick" aria-hidden="true">✓</span></button>'
          + '<div class="vp-pk-sub" hidden>' + o.sub + '</div></div>';
      });
      h += '<div class="vp-pk-addhead" hidden><strong>Add-ons</strong> <span>Optional. Add one or both.</span></div></div>'
        + '<div class="vp-pk-next" data-next="result" hidden><span class="vp-pk-next-t">Happy with your add-ons?</span><button type="button" class="vp-btn">Next: see your package ↓</button></div>'
        + '<div class="vp-pk-wnav"><span class="vp-pk-wnav-t"></span><button type="button" class="vp-btn vp-pk-wnext">Next →</button></div></section>';
      h += '<section class="vp-build vp-pk-step" data-step="result" hidden><span class="vp-step">Your package</span><h2>Here\'s what you\'ve built</h2><div class="vp-pk-row" hidden style="display:none!important">';
      P.list.forEach(function (x) {
        h += '<button type="button" class="vp-pk" data-id="' + esc(x.id) + '"><div class="vp-card-img"><img loading="lazy" src="' + img(x.image, 500) + '" alt="' + esc(x.title) + ' entertainment package"' + (x.imagePosition ? ' style="object-position:' + esc(x.imagePosition) + '"' : '') + '><span class="vp-tick" aria-hidden="true">✓</span></div>'
          + '<strong>' + esc(x.title) + '</strong><em class="vp-pk-meta">' + esc(x.hours) + '</em><span>' + esc(x.text) + '</span><b class="vp-pk-price">From ' + euro(x.from) + '</b></button>';
      });
      h += '</div><div class="vp-pk-total"><span class="vp-pk-tname"></span><strong></strong></div><div class="vp-pk-sum" hidden><h3>What\'s included</h3><ul></ul></div><div class="vp-pk-days" hidden></div><div class="vp-pk-more" hidden></div><div class="vp-pk-cta"><div class="vp-pk-btns"><button type="button" class="vp-btn vp-pk-nextpart" hidden></button><a class="vp-btn vp-pk-go" href="#vp-enquire">Check availability</a><button type="button" class="vp-btn vp-btn-ghost vp-pk-reset">↺ Start again</button></div>'
        + (P.note ? '<p class="vp-pk-foot">' + esc(P.note) + '</p>' : '') + '</div>'
        + '<div class="vp-pk-other"><div><strong>Want something different?</strong><span>Tell us what you have in mind and we\'ll put together something just for you.</span></div><a class="vp-btn vp-btn-ghost" href="/home#enquiremain">Send us a general enquiry →</a></div></section>';
    }
    if (!soloPage && !m.packages) h += '<section class="vp-choose' + (m.related ? ' vp-choose-tight' : '') + '">' + heartBtn('', true) + '<p class="vp-add-note" hidden></p></section>';
    // Optional add-on box on an option page (House of Trad: add a ceili). Set in musicians.json as
    // "addon": { "title": "...", "text": "...", "options": ["Ceili", "Irish dancer"] }. What is ticked goes to us with the enquiry as "Add-on".
    if (m.addon && !m.builder) {
      h += '<section class="vp-addon"><span class="vp-addon-tag">Add-on</span><h2>' + esc(m.addon.title) + '</h2><p>' + esc(m.addon.text) + '</p><div class="vp-addon-opts">'
        + (m.addon.options || []).map(function (o) { return '<button type="button" class="vp-addon-opt" aria-pressed="false" data-addon="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div></section>';
    }
    // "Add to a package" box on option pages. DJ pages use the wording below; other option pages (House of Trad) set their own in musicians.json as "addpk".
    var apk = m.addpk || { title: 'Want live music too?', text: 'Add a solo musician or a band.', href: '/packages?dj=' + encodeURIComponent(m.slug) };
    if (m.related) h += '<section class="vp-addpk"><div><h2>' + esc(apk.title) + '</h2><p>' + esc(apk.text) + '</p></div>'
      + '<a class="vp-btn vp-addpk-btn" href="' + esc(apk.href) + '">Add to a package →</a></section>';
    // DJ pages: show the other DJ options as cards (DJ / DJ & Sax / Karaoke), with this one marked
    if (m.related) {
      h += '<section><div class="vp-h2row"><h2>' + esc(m.relatedTitle || 'More options') + '</h2></div><div class="vp-similar ' + (m.related.length === 2 ? 'vp-two' : 'vp-three') + ' vp-rel">';
      m.related.forEach(function (sl) {
        var o = DATA.musicians.filter(function (x) { return x.slug === sl; })[0]; if (!o) return;
        var here = o.slug === m.slug;
        h += '<a class="vp-card' + (here ? ' vp-here' : '') + '" href="' + esc(o.url) + '"' + (here ? ' aria-current="page"' : '') + '><div class="vp-card-img"><img loading="lazy" src="' + img(o.photo, 750) + '" alt="' + esc(actAlt(o)) + '"' + (o.cardPosition || o.photoPosition ? ' style="object-position:' + esc(o.cardPosition || o.photoPosition) + '"' : '') + '>' + (here ? '<span class="vp-here-tag">You\'re here</span>' : '') + '</div>'
          + '<h3>' + esc(o.name) + '</h3><p>' + esc(o.cardText || '') + '</p></a>';
      });
      h += '</div></section>';
    }

    // Other musicians: three who cover the most of the same events and extras
    var others = DATA.musicians.filter(function (o) { return o.live && o.url && o.slug !== m.slug && o.listed !== false && (!cer || DATA.ceremonyList.indexOf(o.slug) !== -1); });
    function score(o) {
      var s = 0; (o.events || []).forEach(function (e) { if (events.indexOf(e) !== -1) s += 2; });
      if (m.tradBand && o.tradBand) s += 2; if (m.duo && o.duo) s += 1; return s;
    }
    var seed = 0; for (var c = 0; c < m.slug.length; c++) seed += m.slug.charCodeAt(c);
    // Remember which musicians this visitor has opened, and show ones they haven't seen first.
    var seen = [];
    try { seen = JSON.parse(localStorage.getItem('orchaSeenMusicians') || '[]'); } catch (e) {}
    // Keep the list in viewing order (latest last), so once everything has been seen
    // the suggestions are the ones looked at longest ago, never the ones just viewed.
    if (!Array.isArray(seen)) seen = [];
    seen = seen.filter(function (x) { return x !== m.slug; }); seen.push(m.slug);
    try { localStorage.setItem('orchaSeenMusicians', JSON.stringify(seen)); } catch (e) {}
    function isSeen(o) { return seen.indexOf(o.slug); }
    others.sort(function (a, b) { return isSeen(a) - isSeen(b) || score(b) - score(a) || ((a.slug.charCodeAt(0) + seed) % 7) - ((b.slug.charCodeAt(0) + seed) % 7); });
    others = others.slice(0, 3);
    if (others.length && !m.builder && !m.packages && !m.related) {
      h += '<section><div class="vp-h2row"><h2>' + (cer ? 'Other ceremony musicians' : 'Other musicians') + '</h2><a class="vp-btn vp-btn-ghost" href="' + (cer ? '/ceremony-musicians' : '/musicians') + '">← ' + (cer ? 'All ceremony musicians' : 'All musicians') + '</a></div><div class="vp-similar vp-three">';
      others.forEach(function (o) {
        var oe = ORDER.filter(function (e) { return (o.events || []).indexOf(e) !== -1; }).map(function (e) { return L[e]; });
        h += '<a class="vp-card" href="' + esc(o.url + cq) + '"><div class="vp-card-img"><img loading="lazy" src="' + img(o.photo, 750) + '" alt="' + esc(actAlt(o)) + '"' + (o.photoPosition ? ' style="object-position:' + esc(o.photoPosition) + '"' : '') + '></div>'
          + (o.hideName ? '' : '<h3>' + esc(o.name) + '</h3>') + '<p>' + esc(oe.join(' · ') || 'Singer & guitarist') + '</p></a>';
      });
      h += '</div></section>';
    }

    // Explore more: one venue (filled in once venues.json loads) and the DJ options
    var dj = DATA.djCard;
    h += '<section class="vp-explore"' + (m.packages ? ' hidden' : '') + '><h2>Explore more</h2><div class="vp-similar vp-three">';
    h += '<a class="vp-card vp-venue-card" href="/venues" hidden><div class="vp-card-img"><img loading="lazy" alt=""></div><h3></h3><p></p></a>';
    var trad = DATA.tradCard;
    if (trad && trad.url !== m.url && !(m.related && m.related.indexOf('trad') !== -1)) h += '<a class="vp-card" href="' + esc(trad.url) + '"><div class="vp-card-img"><img loading="lazy" src="' + img(trad.image, 750) + '" alt="' + esc(trad.title) + ' for events in Ireland"></div><h3>' + esc(trad.title) + '</h3><p>' + esc(trad.text) + '</p></a>';
    if (dj && !(m.related && m.related.indexOf('djs') !== -1)) h += '<a class="vp-card vp-dj-card" href="' + esc(dj.url) + '"><div class="vp-card-img"><img loading="lazy" src="' + img(dj.image, 750) + '" alt="' + esc(dj.title) + ' for events in Ireland"></div><h3>' + esc(dj.title) + '</h3><p>' + esc(dj.text) + '</p></a>';
    h += '</div></section>';
    h += '</div>';  // end of main column

    // Enquiry form, same questions as the home page form, with the musician filled in
    var today = new Date(); today = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
    var opt = function (list) { return '<option value="">Select an option</option>' + list.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join(''); };
    // Who the enquiry is for: this musician (their photo in a ringed circle with a tick) or any available musician
    // avatar: optional per-musician "avatar": {"pos": "x% y%", "zoom": 1.8} to frame the face when the photo is full-length
    var av = m.avatar || {}, whoPic = av.photo || m.cardPhoto || m.photo, whoPos = av.pos || m.cardPosition || m.photoPosition || 'center';
    var whoZoom = av.zoom ? ';transform:scale(' + (+av.zoom) + ');transform-origin:' + esc(whoPos) : '';
    var whoOn = !m.packages && !m.builder && m.hideName && whoPic;
    var TICK = '<i aria-hidden="true"><svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>';
    var who = whoOn ? '<div class="vp-who" role="radiogroup" aria-label="Who is this enquiry for?">'
      + '<button type="button" class="vp-who-o vp-who-on" role="radio" aria-checked="true" data-v="this"><span class="vp-who-av"><span class="vp-who-clip"><img src="' + img(whoPic, 300) + '" alt="" style="object-position:' + esc(whoPos) + whoZoom + '"></span>' + TICK + '</span>'
      + '<span class="vp-who-t"><small>This</small><b>Musician</b></span></button>'
      + '<button type="button" class="vp-who-o" role="radio" aria-checked="false" data-v="any"><span class="vp-who-av vp-who-any"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/></svg>' + TICK + '</span>'
      + '<span class="vp-who-t"><small>Open to</small><b>Anyone</b></span></button></div>' : '';
    var whoMini = whoOn ? '<span class="vp-who-mini"><img src="' + img(whoPic, 200) + '" alt="" style="object-position:' + esc(whoPos) + whoZoom + '"></span>' : '';
    h += '<aside class="vp-aside"><div class="vp-sheet">'
      + '<button type="button" class="vp-sheet-bar" aria-expanded="false" aria-controls="vp-enquire">' + whoMini + '<span>' + esc(m.formTitle || ('Book ' + m.name)) + '</span>'
      + '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M6 15l6-6 6 6"/></svg></button>'
      + '<form class="vp-form" id="vp-enquire" novalidate>'
      + '<h2>' + esc(m.formTitle || ('Book ' + m.name)) + '</h2>' + who
      + '<div class="vp-elist" hidden><span class="vp-elist-t">Also in your enquiry</span><div class="vp-el-bubbles"></div><ul></ul></div>'
      + '<div class="vp-row"><div class="vp-field"><label for="vp-fname">First name</label><input id="vp-fname" name="First name" autocomplete="given-name" required></div>'
      + '<div class="vp-field"><label for="vp-lname">Last name</label><input id="vp-lname" name="Last name" autocomplete="family-name" required></div></div>'
      + '<div class="vp-field"><label for="vp-email">Email</label><input id="vp-email" name="email" type="email" autocomplete="email" required></div>'
      + '<div class="vp-row"><div class="vp-field"><label for="vp-date">Event date</label><input id="vp-date" name="Event date" type="date" min="' + today + '" required></div>'
      + '<div class="vp-field"><label for="vp-time">Start time</label><input id="vp-time" name="Time" type="time" required></div></div>'
      + (m.packages
        ? '<div class="vp-field"><label for="vp-package">Package</label><input id="vp-package" name="Package" placeholder="Choose above"></div>'
          + '<div class="vp-field vp-pk-linefield" hidden><label for="vp-lineup">Band</label><select id="vp-lineup" name="Band">' + opt((m.packages.bands || []).map(function (x) { return x.title; })) + '</select></div>'
          + '<div class="vp-field"><label for="vp-addons">Extras</label><input id="vp-addons" name="Extras" placeholder="None"></div>'
          + '<input type="hidden" id="vp-estimate" name="Estimated price"><input type="hidden" id="vp-summary" name="Included"><input type="hidden" id="vp-when" name="Part of the day"><input type="hidden" id="vp-budget" name="Maximum budget for solo musician">'
        : m.builder
        ? '<div class="vp-field"><label for="vp-lineup">Line-up</label><select id="vp-lineup" name="Line-up">' + opt(m.builder.lineups.map(function (x) { return x.title; }).concat(m.addon ? m.builder.lineups.map(function (x) { return x.title + ' + ' + (m.addon.options || ['Add-on'])[0]; }) : [])) + '</select></div>'
          + (m.addon ? '<input type="hidden" id="vp-addon" name="Add-on">' : '')

        : m.hideName
        ? '<input type="hidden" id="vp-musician" name="Musician" value="' + esc(m.name) + '">'
        : '<div class="vp-field"><label for="vp-musician">' + esc(m.fieldLabel || 'Musician') + '</label><input id="vp-musician" name="Musician" value="' + esc(m.name) + '"></div>'
          + (m.addon ? '<input type="hidden" id="vp-addon" name="Add-on">' : ''))
      + '<div class="vp-field"><label for="vp-type">Event type</label><select id="vp-type" name="Event type">' + opt(['Corporate event', 'Private party', 'Birthday', 'Christmas party', 'Awards or gala dinner', 'Other']) + '</select></div>'
      + '<div class="vp-field"><label for="vp-venue">Venue <i>(if chosen)</i></label><input id="vp-venue" name="Venue"></div>'
      + '<div class="vp-field"><label for="vp-heard">How did you hear about us?</label><select id="vp-heard" name="How they heard about us">' + opt(['Instagram', 'Google Search', 'Musician referral', 'Venue recommendation', 'Friends or family', 'Other']) + '</select></div>'
      + '<div class="vp-field"><label for="vp-msg">Let us know how we can help <i>(optional)</i></label><textarea id="vp-msg" name="Message" placeholder="Guest numbers, add-ons like trad band, DJ or karaoke, questions"></textarea></div>'
      + '<input type="checkbox" name="botcheck" class="vp-hp" tabindex="-1" autocomplete="off" aria-hidden="true">'
      + '<button class="vp-btn" type="submit">Send enquiry</button>' + (m.packages ? '<button type="button" class="vp-btn vp-btn-ghost vp-add" hidden>+ Add to my enquiry and keep browsing</button>' : heartBtn('vp-heart-form', true)) + '<p class="vp-add-note" hidden></p>' + '<p class="vp-status" role="status" aria-live="polite"></p>'
      + '</form></div></aside>';
    h += '</div>';  // end of body

    if (onstage.length) h += '<div class="vp-oslb" hidden><button type="button" class="vp-os-x" aria-label="Close">&times;</button><button type="button" class="vp-os-p" aria-label="Previous clip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="vp-os-fr vp-vwrap"><video playsinline></video></div><button type="button" class="vp-os-f" aria-label="Next clip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="vp-os-n"></div></div>';
    h += '<div class="vp-lb" hidden><img alt=""><div class="vp-lb-bar"><button type="button" data-a="prev">Previous</button><span class="vp-count"></span><button type="button" data-a="next">Next</button><button type="button" data-a="close">Close</button></div></div>';

    // The site's photo-link script turns a whole block into a link when it spots a known photo in it.
    // Mark this block as already handled so clicks inside it work normally.
    for (var blk = root; blk && blk !== document.body; blk = blk.parentElement) {
      if (blk.classList && blk.classList.contains('sqs-block')) { blk.wd2Wired = true; break; }
    }
    root.classList.toggle('vp-theme-dj', m.theme === 'dj');
    root.classList.toggle('vp-pk-page', !!m.packages);
    root.classList.toggle('vp-anon', !!m.hideName);  // hidden-name profiles: shorter banner so the bio sits higher
    root.innerHTML = h;

    // Movement: the top photo settles in and the heading rises, then each part of the page rises in as it is scrolled to.
    // Skipped for people who have asked their device for less motion.
    (function () {
      if ((window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches) || !('IntersectionObserver' in window)) return;
      if (!document.getElementById('vp-motion-css')) {
        var ms = document.createElement('style');
        ms.id = 'vp-motion-css';
        ms.textContent = '#musician-page.vp-anim .vp-hero>img{animation:vpSettle 1.8s cubic-bezier(.2,.7,.2,1) both}'
          + '#musician-page.vp-anim .vp-hero-in>*{animation:vpRise .75s cubic-bezier(.2,.7,.2,1) both}'
          + '#musician-page.vp-anim .vp-hero-in>:nth-child(2){animation-delay:.12s}#musician-page.vp-anim .vp-hero-in>:nth-child(3){animation-delay:.26s}#musician-page.vp-anim .vp-hero-in>:nth-child(4){animation-delay:.38s}'
          + '@keyframes vpSettle{from{transform:scale(1.1);opacity:0}to{transform:none;opacity:1}}'
          + '@keyframes vpRise{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}'
          + '#musician-page .vp-rv{opacity:0;transform:translateY(28px)}'
          + '#musician-page .vp-rv.vp-rv-z{transform:translateY(24px) scale(.95)}'
          + '#musician-page .vp-rv.vp-rv-in{opacity:1;transform:none;transition:opacity .6s ease var(--vd,0ms),transform .75s cubic-bezier(.2,.7,.2,1) var(--vd,0ms)}';
        document.head.appendChild(ms);
      }
      root.classList.add('vp-anim');
      var mio = new IntersectionObserver(function (es) {
        var hit = es.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
        hit.forEach(function (el, i) {
          mio.unobserve(el);
          var d = Math.min(i, 5) * 90;
          el.style.setProperty('--vd', d + 'ms');
          el.classList.add('vp-rv-in');
          // once it has arrived, hand the element back so its own hover effects work as before
          setTimeout(function () { el.classList.remove('vp-rv', 'vp-rv-z', 'vp-rv-in'); el.style.removeProperty('--vd'); }, d + 900);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
      var add = function (sel, zoom) {
        Array.prototype.forEach.call(root.querySelectorAll(sel), function (el) {
          if (el.classList.contains('vp-rv') || el.closest('.vp-hero,.vp-aside,.vp-oslb,.vp-lb,[hidden]')) return;
          el.classList.add('vp-rv');
          if (zoom) el.classList.add('vp-rv-z');
          mio.observe(el);
        });
      };
      add('.vp-about>*');
      add('.vp-tags');
      add('.vp-h2row');
      add('.vp-vwrap', true);
      add('.vp-os-t', true);
      add('.vp-card', true);
    })();
    // Gentle glow on the enquiry form (and its phone bar) when a choice fills something in
    var pulseTimer = null;
    var pulseForm = function (msg) {
      ['.vp-form', '.vp-sheet-bar'].forEach(function (q) {
        var el = root.querySelector(q); if (!el) return;
        el.classList.remove('vp-pulse'); void el.offsetWidth; el.classList.add('vp-pulse');
      });
      // On phones the form is tucked in the bottom bar, so say what was just added
      var bar = root.querySelector('.vp-sheet-bar span');
      if (bar && msg) {
        if (!bar.getAttribute('data-label')) bar.setAttribute('data-label', bar.textContent);
        bar.textContent = '✓ ' + msg; bar.parentNode.classList.add('vp-bar-msg');
        clearTimeout(pulseTimer);
        pulseTimer = setTimeout(function () { bar.textContent = bar.getAttribute('data-label'); bar.parentNode.classList.remove('vp-bar-msg'); }, 2200);
      }
    };

    // "This musician" / "Any musician": sets what the enquiry says in its Musician field
    if (whoOn) (function () {
      var opts = Array.prototype.slice.call(root.querySelectorAll('.vp-who-o')), field = root.querySelector('#vp-musician');
      opts.forEach(function (o) {
        o.addEventListener('click', function () {
          var any = o.getAttribute('data-v') === 'any';
          opts.forEach(function (x) { var on = x === o; x.classList.toggle('vp-who-on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
          if (field) field.value = any ? 'Any available musician (enquired from ' + m.name + ')' : m.name;
          var mini = root.querySelector('.vp-who-mini'); if (mini) mini.style.display = any ? 'none' : '';
        });
      });
    })();

    // Packages page behaviour
    if (m.addon) {
      if (!document.getElementById('vp-addon-css')) { var aoCss = document.createElement('style'); aoCss.id = 'vp-addon-css';
        aoCss.textContent = '#musician-page .vp-addon{position:relative;padding:14px 16px;border-radius:var(--vp-radius);border:1px dashed rgba(235,252,114,.5);background:rgba(235,252,114,.05)}'
          + '#musician-page .vp-addon-tag{display:inline-block;margin-bottom:6px;padding:2px 9px;border-radius:999px;background:rgba(235,252,114,.16);color:var(--vp-brass);font-size:11px;letter-spacing:.12em;text-transform:uppercase}'
          + '#musician-page .vp-addon h2{font-size:19px!important;line-height:1.25!important;margin:0 0 4px!important}#musician-page .vp-addon p{margin:0 0 10px;font-size:14.5px;line-height:1.4;color:var(--vp-muted);max-width:60ch}'
          + '#musician-page .vp-addon-opts{display:flex;flex-wrap:wrap;gap:8px}'
          + '#musician-page .vp-lu-addon{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px;padding:10px 12px 10px 14px;border-radius:12px;border:1px dashed rgba(235,252,114,.5);background:rgba(235,252,114,.06);animation:vpLuPop .28s ease both}'
          + '#musician-page .vp-lu-addon[hidden]{display:none!important}#musician-page .vp-lu-addon-t{display:flex;flex-direction:column;gap:1px;min-width:0}#musician-page .vp-lu-addon-t strong{font-size:15px;line-height:1.25}#musician-page .vp-lu-addon-t span{font-size:13px;line-height:1.35;color:var(--vp-muted)}'
          + '#musician-page .vp-lu-addon .vp-addon-opt{flex:none;font-size:13.5px;padding:7px 13px;white-space:nowrap}#musician-page .vp-lu-addon-t{flex:1}'
          + '#musician-page .vp-lu-vid{position:relative;flex:none;width:58px;aspect-ratio:9/16;padding:0;border:0;border-radius:8px;overflow:hidden;background:#212e21;cursor:pointer;transition:width .3s ease}'
          + '#musician-page .vp-lu-vid video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}'
          + '#musician-page .vp-lu-vp{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(33,46,33,.65);border:1px solid rgba(244,243,232,.7);color:#f4f3e8;display:grid;place-items:center;transition:opacity .2s}#musician-page .vp-lu-vp svg{width:11px;height:11px;margin-left:2px}'
          + '#musician-page .vp-lu-vid.vp-on{width:180px}#musician-page .vp-lu-vid.vp-on .vp-lu-vp{opacity:0}#musician-page .vp-lu-vid:hover .vp-lu-vp{background:#ebfc72;color:#212e21}'
          + '@keyframes vpLuPop{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}'
          + '@media (max-width:520px){#musician-page .vp-lu-addon{flex-wrap:wrap}#musician-page .vp-lu-addon .vp-addon-opt{width:100%}#musician-page .vp-lu-vid.vp-on{width:150px}}'
          + '#musician-page .vp-addon-opt{font:inherit;font-size:14px;font-weight:600;padding:8px 14px;border-radius:999px;border:1.5px solid #ebfc72;background:none;color:#eef9a6;cursor:pointer;transition:background .2s,color .2s}'
          + '#musician-page .vp-addon-opt:before{content:"+ "}#musician-page .vp-addon-opt[aria-pressed=true]{background:#ebfc72;color:#212e21}#musician-page .vp-addon-opt[aria-pressed=true]:before{content:"\\2713  "}';
        document.head.appendChild(aoCss); }
      Array.prototype.forEach.call(root.querySelectorAll('.vp-addon-opt'), function (b) { b.addEventListener('click', function () {
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        var on = Array.prototype.filter.call(root.querySelectorAll('.vp-addon-opt'), function (x) { return x.getAttribute('aria-pressed') === 'true'; }).map(function (x) { return x.getAttribute('data-addon'); });
        var f = root.querySelector('#vp-addon'); if (f) f.value = on.join(' + ');
      }); });
    }
    if (m.instagram && !document.getElementById('vp-ig-css')) { var igCss = document.createElement('style'); igCss.id = 'vp-ig-css';
      igCss.textContent = '#musician-page .vp-ig-card{display:block;max-width:none;padding:16px;border-radius:var(--vp-radius);border:1px solid rgba(235,252,114,.4);background:rgba(235,252,114,.07);text-decoration:none!important;color:inherit;transition:border-color .2s,box-shadow .2s}'
        + '#musician-page .vp-ig-head{text-decoration:none!important;color:inherit}#musician-page .vp-ig-head:hover .vp-ig-go{background:#f3ffa3}'
        + '#musician-page .vp-ig-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}'
        + '#musician-page .vp-ig-av{width:52px;height:52px;border-radius:50%;object-fit:cover;border:2px solid #ebfc72;flex:none}'
        + '#musician-page .vp-ig-id{min-width:0}#musician-page .vp-ig-id strong{display:block;font-size:17px;line-height:1.2;color:var(--vp-on-dark)}#musician-page .vp-ig-id em{font-style:normal;font-size:14px;color:var(--vp-muted)}'
        + '#musician-page .vp-ig-go{margin-left:auto;display:inline-flex;align-items:center;gap:7px;padding:9px 14px;border-radius:999px;background:#ebfc72;color:#212e21;font-size:14px;font-weight:600;white-space:nowrap}#musician-page .vp-ig-go svg{width:17px;height:17px}'
        + '#musician-page .vp-ig-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:14px}#musician-page .vp-ig-grid>.vp-ig-t:nth-child(n+4){display:none}@media (min-width:1001px){#musician-page .vp-ig-grid{grid-template-columns:none;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column}#musician-page .vp-ig-grid>.vp-ig-t:nth-child(n+4){display:block}#musician-page .vp-ig-t{aspect-ratio:4/5}}#musician-page .vp-ig-t{display:block;position:relative;aspect-ratio:3/2;overflow:hidden;border-radius:8px;background:#212e21}#musician-page .vp-ig-t img,#musician-page .vp-ig-t video{width:100%!important;height:100%!important;max-height:none!important;object-fit:cover;display:block;border-radius:0!important}#musician-page .vp-ig-t .vp-vwrap{position:absolute;inset:0;display:block;border-radius:0}#musician-page .vp-ig-t .vp-play{width:48px;height:48px}#musician-page .vp-ig-t .vp-play svg{width:20px;height:20px}'
        + '#musician-page .vp-ig-reel{aspect-ratio:4/5!important}#musician-page .vp-ig-reel img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .4s ease,filter .3s}#musician-page .vp-ig-reel:hover img{transform:scale(1.04);filter:brightness(.9)}#musician-page .vp-ig-rp{position:absolute;right:8px;top:8px;width:22px;height:22px;color:#fff;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6));opacity:.9}#musician-page .vp-ig-rp svg{width:100%;height:100%;display:block}#musician-page .vp-ig-note{display:block;margin-top:10px;font-size:14px;color:var(--vp-muted);text-decoration:none!important}#musician-page .vp-ig-note:hover{color:var(--vp-on-dark)}';
      document.head.appendChild(igCss); }
    if (m.packages) (function () {
      var P = m.packages, euro = function (n) { return '€' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
      var $ = function (q) { return root.querySelector(q); }, $$ = function (q) { return Array.prototype.slice.call(root.querySelectorAll(q)); };
      var step = function (n) { return $('.vp-pk-step[data-step="' + n + '"]'); };
      var go = function (el) { if (el) setTimeout(function () { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); };
      var BANDS = P.bands || [], band = function () { return BANDS.filter(function (b) { return b.title === line; })[0] || BANDS[0] || {}; };
      var LINE0 = (BANDS[0] || {}).title || '', bandMin = BANDS.filter(function (b) { return b.from; }).map(function (b) { return b.from; }).sort(function (a, b) { return a - b; })[0];
      var fromTxt = function (n) { return n == null ? 'Price on request' : 'From ' + euro(n); };
      var main = '', adds = [], soloN = '1', line = LINE0, dx = '', ceili = '', when = [], lastSnap = null, lastName = '', budget = 650, budgetOk = false;
      var partIdx = 0, saved = {};  // music for more than one part of the day: one package per part, built in order
      var has = function (id) { return main === id || adds.indexOf(id) !== -1; };
      // Phones: one thing per screen, with dots, Next, a back button and swipe.
      // 1 the three acts side by side - tap one to start; 2 that act's options; 3 and 4 the other two acts, one each (add or skip); 5 your package.
      var mq = window.matchMedia('(max-width:760px)'), ws = 1, wsPart = -1, wbar = $('.vp-pk-wbar');
      var wiz = function () { return mq.matches; };
      var WN = { solo: 'Solo musician', trad: 'Band', dj: 'DJ' }, wzFirst = '';
      var wzSeq = function () { var f = wzFirst || main || 'solo'; return [f].concat(['solo', 'trad', 'dj'].filter(function (x) { return x !== f; })); };
      var wzAct = function () { return ws >= 2 && ws <= 4 ? wzSeq()[ws - 2] : ''; };
      var wzCss = document.createElement('style'); wzCss.id = 'vp-pk-wz2-css';
      wzCss.textContent = '#musician-page .vp-pk-wnav{display:none}'
        // the Add button on each card (bigger screens; phones have their own)
        + '#musician-page .vp-pk-addcta{justify-self:start;margin:10px 20px 0;padding:9px 16px;border-radius:999px;border:1.5px solid #ebfc72;background:#ebfc72;color:#212e21;font-size:14.5px;font-weight:600;line-height:1.2;white-space:nowrap;transition:background .2s,color .2s}'
        + '#musician-page .vp-pk-card:hover .vp-pk-addcta{background:#f3ffa3;border-color:#f3ffa3}'
        + '#musician-page .vp-pk-card.vp-picked .vp-pk-addcta,#musician-page .vp-pk-card.vp-picked:hover .vp-pk-addcta{background:none;border-color:rgba(235,252,114,.6);color:#eef9a6;font-weight:500}'
        + '#musician-page.vp-pk-wz .vp-pk-addcta{display:none}'
        // phones: the "How it works" block is cut right down - a small heading, one short line and smaller buttons
        + '#musician-page.vp-pk-wz .vp-about{padding-top:14px!important;padding-bottom:0!important;margin-bottom:0!important}'
        + '#musician-page.vp-pk-wz .vp-about h2{font-size:21px!important;line-height:1.2!important;margin:0 0 6px!important}'
        + '#musician-page.vp-pk-wz .vp-about h2~p:not(.vp-when-hint){display:none!important}'
        + '#musician-page.vp-pk-wz .vp-when-hint{font-size:14px!important;line-height:1.35!important;margin:0 0 10px!important}'
        + '#musician-page.vp-pk-wz .vp-when-tags{gap:6px!important;margin-top:0!important}'
        + '#musician-page.vp-pk-wz .vp-pk-tag{font-size:13px!important;padding:7px 12px!important;border-width:1.5px!important}'
        + '#musician-page.vp-pk-wz .vp-pk-next-when{margin-top:10px!important;padding:8px 8px 8px 14px!important}#musician-page.vp-pk-wz .vp-pk-next-when .vp-btn{padding:8px 14px!important;font-size:13.5px!important}'
        + '#musician-page.vp-pk-wz[data-wzact="solo"] .vp-pk-opt:not([data-o="solo"]),#musician-page.vp-pk-wz[data-wzact="trad"] .vp-pk-opt:not([data-o="trad"]),#musician-page.vp-pk-wz[data-wzact="dj"] .vp-pk-opt:not([data-o="dj"]){display:none!important}'
        // first screen: the three acts side by side, picture on top
        + '#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-mains,#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-mains.vp-pk-started{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}'
        + '#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-card.vp-lineup.vp-has-img{display:flex!important;flex-direction:column;align-items:stretch;gap:1px;padding:0 0 9px!important;min-height:0;height:100%!important}'
        + '#musician-page#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-opt .vp-pk-card .vp-x-img{width:100%!important;height:auto!important;aspect-ratio:1/1!important;border-radius:0;margin:0 0 6px;flex:none}'
        + '#musician-page#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-opt .vp-pk-card>strong{width:auto!important;align-self:stretch}'
        + '#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-card>strong{padding:0 8px!important;font-size:14px;line-height:1.2}#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-card>strong small{font-size:11.5px}'
        + '#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-card>span:not(.vp-x-img):not(.vp-tick){display:none!important}'
        + '#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-card::after{display:none!important}#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-card.vp-lineup.vp-has-img:not(.vp-picked){padding-right:0!important}'
        + '#musician-page.vp-pk-wz[data-wz="1"] .vp-pk-card .vp-tick{top:6px!important;right:6px!important;transform:none!important}'
        + '#musician-page .vp-pk-wnav[hidden]{display:none!important}'
        // "Start again" beside the when buttons
        + '#musician-page .vp-pk-reset2{font:inherit;font-size:13.5px;margin:10px 0 0;padding:6px 12px;border-radius:999px;border:1.5px solid rgba(244,243,232,.3);background:none;color:var(--vp-muted);cursor:pointer}#musician-page .vp-pk-reset2:hover{color:var(--vp-on-dark);border-color:rgba(244,243,232,.6)}#musician-page .vp-pk-reset2[hidden]{display:none}'
        + '#musician-page.vp-pk-wz .vp-pk-addhead,#musician-page.vp-pk-wz .vp-pk-addtag,#musician-page.vp-pk-wz .vp-pk-next[data-next=result]{display:none!important}'
        + '#musician-page.vp-pk-wz .vp-pk-dots i{width:8px!important;border-radius:50%!important}#musician-page.vp-pk-wz .vp-pk-dots i.vp-cur{width:22px!important;border-radius:4px!important}'
        + '#musician-page.vp-pk-wz .vp-pk-step[data-step=pick] h2{margin-bottom:2px!important}#musician-page.vp-pk-wz .vp-pk-picknote{margin:0 0 10px!important;font-size:14px}'
        + '#musician-page.vp-pk-wz:not([data-wz="1"]) .vp-pk-card.vp-lineup.vp-has-img:not(.vp-picked){padding-right:92px}'
        + '#musician-page.vp-pk-wz .vp-pk-card:not(.vp-picked)::after{content:"+ Add";position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:13.5px;font-weight:600;line-height:1;color:#212e21;background:var(--vp-brass);border-radius:999px;padding:8px 13px}'
        + '#musician-page.vp-pk-wz .vp-pk-wnav{display:flex;align-items:center;justify-content:space-between;gap:10px 14px;flex-wrap:wrap;margin-top:14px;padding:10px 10px 10px 16px;border-radius:18px;background:#182218;border:1px solid var(--vp-brass)}'
        + '#musician-page.vp-pk-wz .vp-pk-wnav-t{font-size:13.5px;color:var(--vp-on-dark);min-width:0}#musician-page.vp-pk-wz .vp-pk-wnav .vp-btn{margin:0 0 0 auto;padding:10px 18px;font-size:14.5px;white-space:nowrap}'
        + '#musician-page.vp-pk-wz .vp-pk-wnav .vp-btn[disabled]{opacity:.45;pointer-events:none}';
      document.head.appendChild(wzCss);
      function setWs(n, back) {
        if (n === ws) return;
        ws = n; render();
        var vis = step(n === 5 ? 'result' : 'pick');
        if (vis) { vis.classList.remove('vp-pk-in-r', 'vp-pk-in-l'); void vis.offsetWidth; vis.classList.add(back ? 'vp-pk-in-l' : 'vp-pk-in-r'); }
        if (n === 5) { var pk = $('.vp-pk.vp-picked'); if (pk) setTimeout(function () { var row = $('.vp-pk-row'); row.scrollTo({ left: pk.offsetLeft - row.offsetLeft, behavior: 'smooth' }); }, 250); }
        go(wbar);
      }
      // Solo price depends on the part of the day: ceremony & drinks reception from €650, after dinner and Day 2 from €750
      var pricePart = null;
      var evening = function () { var e = pricePart !== null ? pricePart : (parts()[partIdx] || ''); return e === 'day2' || e === 'afterdinner'; };
      function soloFrom() { return evening() ? P.soloFrom : (P.soloFromCeremony || P.soloFrom); }
      // Trad band: ceremony & drinks reception duo from €1,150 / trio €1,500; after dinner and Day 2 duo €1,350 / trio €1,750
      function duoFrom() { return evening() ? P.duoFrom : (P.duoFromCeremony || P.duoFrom); }
      function trioFrom() { return evening() ? P.trioFrom : (P.trioFromCeremony || P.trioFrom); }
      function match() {
        var solo = has('solo'), trad = has('trad'), dj = has('dj'), two = solo && soloN === '2';
        var B = band(), isTrad = B.kind === 'trad' || B.kind === 'jazz';  // trad and jazz bands both count for the packages
        var base = solo && trad && isTrad && dj ? 'full-experience' : solo && trad && isTrad ? 'party' : solo && dj && !two && !trad ? 'celebration' : solo && two && !dj && !trad ? 'double-trouble' : '';
        var pk = P.list.filter(function (x) { return x.id === base; })[0];
        var tradPrice = B.from == null ? null : B.from;
        var price = 0, name = '', extra = [];
        if (pk) {
          price = pk.from; name = pk.title;
          if (two && trad) { price += soloFrom(); extra.push('second solo musician'); }  // trad packages only include one musician
        } else if (solo && trad) { price = tradPrice == null ? null : (two ? 2 : 1) * soloFrom() + tradPrice + (dj ? P.djFrom : 0); name = (two ? 'Two solo musicians' : 'Solo musician') + ' + ' + B.title + (dj ? ' + DJ' : ''); }
        else if (solo && two && dj) { price = 2 * soloFrom() + P.djFrom; name = 'Two solo musicians + DJ'; }
        else if (solo) { price = soloFrom(); name = 'Solo musician'; }
        else if (trad) { price = tradPrice; name = B.title; if (dj) { if (price != null) price += P.djFrom; extra.push('DJ'); } }
        else if (dj) { price = P.djFrom; name = 'DJ'; }
        var d = P.djExtras.filter(function (x) { return x.title === dx; })[0];
        if (d && dj) { if (price != null) price += d.price; extra.push(d.title); }
        if (trad && ceili) { if (price != null) price += P.ceiliPrice || 0; extra.push('Céilí package'); }
        var hours = (solo ? (two ? 4 : 2) : 0) + (trad ? 2 : 0) + (dj ? 2 : 0);  // each act plays about 2 hours
        return { pk: pk, price: price, hours: hours, name: name + (extra.length ? ' + ' + extra.join(' + ') : '') };
      }
      // Parts of the day in the order they happen, so couples build the drinks reception music first, then after dinner, then Day 2
      var PART_ORDER = ['ceremony', 'afterdinner', 'day2'];
      var PICKS = events.concat(['other']);  // the three times of day, plus "Other" (an event that isn't one of them)
      if (!L.other) L.other = 'Other';
      var parts = function () { return PART_ORDER.concat(['other']).filter(function (e) { return when.indexOf(e) !== -1 && PICKS.indexOf(e) !== -1; }); };
      var snapPart = function () { return { main: main, adds: adds.slice(), soloN: soloN, line: line, dx: dx, ceili: ceili, budget: budget, budgetOk: budgetOk }; };
      var loadPart = function (st) { st = st || {}; main = st.main || ''; adds = (st.adds || []).slice(); soloN = st.soloN || '1'; line = st.line || LINE0; dx = st.dx || ''; ceili = st.ceili || ''; budget = st.budget || 650; budgetOk = !!st.budgetOk; };
      var partName = function (e) { return e === 'day2' ? 'Day 2' : e === 'afterdinner' ? 'after dinner' : e === 'other' ? 'your event' : 'ceremony & drinks reception'; };
      // What the current choices add up to (used for the part being built and for parts already built)
      function describe() {
        var solo = has('solo'), trad = has('trad'), dj = has('dj'), d = dj ? dx : '', r = match(), it = [];
        if (solo) it.push(soloN === '2' ? 'Two solo musicians, back to back (4 hours)' : 'Solo musician (2 hours)');
        if (trad) it.push(band().title + (solo ? (soloN === '2' ? ', after your solo musicians' : ', after your solo musician') : ''));
        if (trad && ceili) it.push('Céilí package with an Irish dancer, before the trad band');
        if (dj) it.push('DJ set' + (d ? (d === 'Saxophone' ? ' with live saxophone' : ' with karaoke') : ''));
        if (solo && budgetOk) it.push((soloN === '2' ? 'Maximum budget for each solo musician: ' : 'Maximum budget for solo musician: ') + euro(budget));
        return { r: r, items: it, started: !!main, line: trad ? line : '', dx: [d, trad && ceili ? 'Céilí package' : ''].filter(Boolean).join(' + '), budget: solo && budgetOk ? euro(budget) + (soloN === '2' ? ' each' : '') : '' };
      }
      function describePart(st, e) { var keep = snapPart(); pricePart = e || null; loadPart(st); var d = describe(); loadPart(keep); pricePart = null; return d; }
      function render() {
        // the budget slider starts at the solo musician's starting price for this part of the day (€750 for Day 2 and after dinner, €650 for ceremony & drinks reception)
        var budMin = soloFrom() || 650; if (budget < budMin) { budget = budMin; budgetOk = false; }
        var started = !!main, solo = has('solo'), trad = has('trad'), dj = has('dj');
        var PP = parts(); if (partIdx > PP.length - 1) partIdx = Math.max(0, PP.length - 1);
        var multi = PP.length > 1, curPart = multi ? PP[partIdx] : '';
        var nextPart = multi ? PP.filter(function (e, i) { return i !== partIdx && !(saved[e] && saved[e].main); })[0] || '' : '';
        if (!dj) dx = ''; if (!trad || band().kind !== 'trad') ceili = '';
        var ceBox = $('.vp-pk-ceili'); if (ceBox) ceBox.hidden = band().kind !== 'trad';
        if (partIdx !== wsPart) { if (wsPart !== -1) { ws = 1; wzFirst = main || ''; } wsPart = partIdx; }  // a new part of the day starts at its first screen
        if (ws < 1 || ws > 5 || (ws === 5 && !started)) ws = 1;
        root.classList.toggle('vp-pk-wz', wiz());
        root.setAttribute('data-ws', ws === 5 ? '3' : ws === 1 ? '1' : '2');  // what the older phone styles go by: 1 = pick, 2 = options, 3 = your package
        root.setAttribute('data-wz', String(ws));
        root.setAttribute('data-wzact', wzAct());
        var rs2 = $('.vp-pk-reset2'); if (rs2) rs2.hidden = !(main || when.length);
        if (wbar) {
          wbar.querySelector('.vp-pk-back').hidden = ws === 1;
          Array.prototype.forEach.call(wbar.querySelectorAll('.vp-pk-dots i'), function (d, k) { d.classList.toggle('vp-on', k < ws); d.classList.toggle('vp-cur', k === ws - 1); });
          wbar.querySelector('.vp-pk-wlabel').textContent = 'Step ' + ws + ' of 5 · ' + (ws === 1 ? 'Choose' : ws === 5 ? 'Your package' : WN[wzAct()]);
        }
        // one grid: the main act first, then the other two as add-ons (the last one spans the full width on desktop)
        var mains = $('.vp-pk-mains'), others = ['solo', 'trad', 'dj'].filter(function (x) { return x !== main; });
        $$('.vp-pk-opt').forEach(function (o) {
          var id = o.getAttribute('data-o'), on = has(id);
          o.style.order = !main ? ['solo', 'trad', 'dj'].indexOf(id) + 1 : id === main ? 1 : others.indexOf(id) + 3;
          o.classList.toggle('vp-pk-ismain', !!main && id === main);
          o.classList.toggle('vp-pk-isadd', !!main && id !== main);
          o.classList.toggle('vp-pk-wide', !!main && id === others[1]);
          o.classList.toggle('vp-on', on);
          o.querySelector('.vp-pk-card').classList.toggle('vp-picked', on);
          var cta = o.querySelector('.vp-pk-addcta'); if (cta) cta.textContent = on ? '\u2713 Added \u00b7 remove' : '+ Add to package';
          o.querySelector('.vp-pk-sub').hidden = !on;
        });
        mains.classList.toggle('vp-pk-started', !!main);
        $('.vp-pk-addhead').hidden = !main;
        $('.vp-pk-next[data-next="result"]').hidden = !main;
        $('.vp-pk-picknote').textContent = main ? 'Pick the options for what you\'ve added, then use the Add buttons to add either of the others.' : 'Add what you\'d like. You can add one, two or all three.';
        step('result').hidden = !started;
        var pb = $('.vp-pk-parts');
        pb.hidden = !multi;
        if (multi) {
          pb.innerHTML = '<span class="vp-pk-parts-t">Your music, part ' + (partIdx + 1) + ' of ' + PP.length + '</span><div class="vp-pk-parts-row">'
            + PP.map(function (e, i) {
              var done = i === partIdx ? !!main : !!(saved[e] && saved[e].main);
              return '<button type="button" class="vp-pk-part' + (i === partIdx ? ' vp-on' : '') + (done ? ' vp-done' : '') + '" data-i="' + i + '"' + (i === partIdx ? ' aria-current="step"' : '') + '>' + (done ? '✓ ' : '') + esc(L[e]) + '</button>';
            }).join('') + '</div>';
          Array.prototype.forEach.call(pb.querySelectorAll('.vp-pk-part'), function (b) { b.addEventListener('click', function () {
            var i = +b.getAttribute('data-i'); if (i === partIdx) return;
            saved[curPart] = snapPart(); partIdx = i; loadPart(saved[PP[i]]); render(); go(step('pick'));
          }); });
        }
        $('.vp-pk-step[data-step="pick"] h2').textContent = multi ? 'What would you like for ' + partName(curPart) + '?' : 'What would you like?';
        $('.vp-pk-step[data-step="result"] h2').textContent = multi ? 'Your ' + partName(curPart) + ' music' : 'Here\'s what you\'ve built';
        if (wiz() && ws === 1) $('.vp-pk-picknote').textContent = main ? 'Tap one to set it up, or tap Next.' : 'Tap one to start. You can add the others after.';
        if (wiz() && ws > 1 && ws < 5) {
          var curId = wzAct(), curOn = has(curId);
          $('.vp-pk-step[data-step="pick"] h2').textContent = curOn ? { solo: 'Your solo musician', trad: 'Your band', dj: 'Your DJ' }[curId] : { solo: 'Add a solo musician?', trad: 'Add a band?', dj: 'Add a DJ?' }[curId];
          $('.vp-pk-picknote').textContent = curOn ? 'Pick an option below, then tap Next.' : 'Tap to add it, or skip to the next one.';
        }
        var npb = $('.vp-pk-nextpart');
        npb.hidden = !(started && nextPart);
        if (nextPart) npb.textContent = 'Next: build your ' + partName(nextPart) + ' music →';
        $('.vp-pk-go').hidden = !!(started && nextPart);
        var more = $('.vp-pk-more'), left = when.indexOf('other') !== -1 ? [] : PART_ORDER.filter(function (e) { return events.indexOf(e) !== -1 && when.indexOf(e) === -1; });
        more.hidden = !(started && PP.length && left.length);
        if (!more.hidden) {
          more.innerHTML = '<h3>Would you like music for ' + left.map(partName).join(' or ') + ' as well?</h3><p>Build it next and we\'ll send everything in one enquiry.</p><div class="vp-pk-more-btns">'
            + left.map(function (e) { return '<button type="button" class="vp-btn vp-btn-ghost" data-more="' + e + '">+ Add ' + esc(partName(e)) + ' music</button>'; }).join('') + '</div>';
          Array.prototype.forEach.call(more.querySelectorAll('[data-more]'), function (b) { b.addEventListener('click', function () {
            var e = b.getAttribute('data-more'), cur = parts()[partIdx];
            if (cur) saved[cur] = snapPart();
            if (when.indexOf(e) === -1) when.push(e);
            partIdx = parts().indexOf(e); loadPart(saved[e]); render(); go(step('pick'));
          }); });
        }
        $$('.vp-pk-pill[data-solo]').forEach(function (b) { b.classList.toggle('vp-picked', b.getAttribute('data-solo') === soloN); });
        $$('.vp-pk-pill[data-line]').forEach(function (b) { b.classList.toggle('vp-picked', b.getAttribute('data-line') === line); });
        $$('.vp-pk-pill[data-dx]').forEach(function (b) { b.classList.toggle('vp-picked', b.getAttribute('data-dx') === dx); });
        $$('.vp-pk-pill[data-ceili]').forEach(function (b) { b.classList.toggle('vp-picked', b.getAttribute('data-ceili') === ceili); });
        $$('.vp-pk-tag').forEach(function (b) { var on = when.indexOf(b.getAttribute('data-when')) !== -1; b.classList.toggle('vp-picked', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        var wt = $('.vp-when-tags'); if (wt) wt.classList.toggle('vp-none', !when.length);
        var wn = $('.vp-pk-next-when');
        if (wn) { wn.hidden = !(when.length && !main); wn.querySelector('.vp-pk-next-t').textContent = 'Music for: ' + PICKS.filter(function (e) { return when.indexOf(e) !== -1; }).map(function (e) { return L[e]; }).join(', '); }
        var ex = root.querySelector('.vp-explore'); if (ex) ex.hidden = !started;
        // phones: the form appears once they've chosen something (desktop always shows it)
        var asideEl = root.querySelector('.vp-aside');
        if (asideEl) { var off = window.matchMedia('(max-width:1000px)').matches && !started && !window.wd2FormShown; if (asideEl.classList.contains('vp-aside-off') && !off) { asideEl.classList.add('vp-aside-in'); setTimeout(function () { asideEl.classList.remove('vp-aside-in'); }, 700); } asideEl.classList.toggle('vp-aside-off', off); }
        // result
        var scp = $('.vp-pk-card[data-o="solo"] .vp-pk-cprice'); if (scp) scp.textContent = 'From ' + euro(soloFrom());
        var tcp = $('.vp-pk-card[data-o="trad"] .vp-pk-cprice'); if (tcp) tcp.textContent = bandMin ? 'From ' + euro(bandMin) : '';
        
        var r = match();
        $$('.vp-pk').forEach(function (b) { b.classList.toggle('vp-picked', !!r.pk && b.getAttribute('data-id') === r.pk.id); });
        $('.vp-pk-row').classList.toggle('vp-has-pick', !!r.pk);
        $('.vp-pk-tname').innerHTML = started ? esc(r.name) + '<em class="vp-pk-hours' + (r.hours >= 8 ? ' vp-pk-big' : '') + '">' + r.hours + ' hours of music</em>' : '';
        $('.vp-pk-total strong').textContent = started ? fromTxt(r.price) : '';
        var nbtn = $('.vp-pk-next[data-next="result"] button'); if (nbtn) nbtn.textContent = wiz() ? 'See your package →' : 'Next: see your package ↓';
        var wnt = $('.vp-pk-wnav-t'), wnb = $('.vp-pk-wnext');
        if (wnt && wnb && ws < 5) {
          $('.vp-pk-wnav').hidden = ws === 1 && !started;   // first screen: nothing to go on to until one is picked
          wnt.innerHTML = started ? '<b>' + r.hours + ' hours of music</b> · ' + fromTxt(r.price) : (ws === 4 ? 'Add at least one to continue' : 'Nothing added yet');
          var nxId = ws === 1 ? '' : wzSeq()[ws - 1], nxName = nxId ? WN[nxId].toLowerCase().replace('dj', 'DJ') : '';
          wnb.textContent = ws === 1 ? 'Next →' : ws === 4 ? 'See your package →' : (has(wzAct()) ? 'Next: ' : 'Skip to ') + nxName + ' →';
          wnb.disabled = ws === 4 && !started;
        }
        var nb = $('.vp-pk-next[data-next="result"] .vp-pk-next-t'); if (nb) nb.innerHTML = started ? '<b>' + r.hours + ' hours of music</b> · ' + fromTxt(r.price) : 'Happy with your add-ons?';
        var dNow = describe(), items = dNow.items.filter(function (t) { return t.indexOf('Maximum budget') !== 0; });
        if (started) items.push(r.hours + ' hours of music in total');
        if (started) items.push('Professional audio and lighting');
        var wl = PICKS.filter(function (e) { return when.indexOf(e) !== -1; }).map(function (e) { return L[e]; });
        if (wl.length) items.push('For: ' + (multi ? L[curPart] : wl.join(', ')));
        dNow.items.filter(function (t) { return t.indexOf('Maximum budget') === 0; }).forEach(function (t) { items.push(t); });
        // the whole day, part by part
        var day = !multi ? [] : PP.map(function (e) { return { e: e, d: e === curPart ? dNow : (saved[e] ? describePart(saved[e], e) : null) }; }).filter(function (x) { return x.d && x.d.started; });
        var dayTotal = day.reduce(function (t, x) { return t + x.d.r.price; }, 0);
        var sum = $('.vp-pk-sum'); sum.hidden = !started || multi;
        // Several parts of the weekend: one card per part, side by side, with a grand total underneath
        var daysBox = $('.vp-pk-days');
        daysBox.hidden = !(started && multi);
        if (multi) $('.vp-pk-tname').innerHTML = started ? '<span class="vp-pk-tpart">' + esc(L[curPart]) + '</span>' + esc(r.name) + '<em class="vp-pk-hours">' + r.hours + ' hours of music</em>' : '';
        if (started && multi) {
          var totHours = 0;
          daysBox.innerHTML = '<h3>Your music, part by part</h3><div class="vp-pk-days-grid">' + PP.map(function (e, i) {
            var d = e === curPart ? dNow : (saved[e] && saved[e].main ? describePart(saved[e], e) : null), here = e === curPart;
            if (!d) return '<button type="button" class="vp-pk-day vp-pk-day-empty" data-i="' + i + '"><span class="vp-pk-day-t">' + esc(L[e]) + '</span><strong>Not chosen yet</strong><span class="vp-pk-day-go">Choose music →</span></button>';
            totHours += d.r.hours;
            return '<button type="button" class="vp-pk-day' + (here ? ' vp-on' : '') + '" data-i="' + i + '"' + (here ? ' aria-current="true"' : '') + '><span class="vp-pk-day-t">' + esc(L[e]) + (here ? ' <em>Editing</em>' : '') + '</span>'
              + '<strong>' + esc(d.r.name) + '</strong><ul>' + d.items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'
              + '<span class="vp-pk-day-h">' + d.r.hours + ' hours of music</span><span class="vp-pk-day-p">From ' + euro(d.r.price) + '</span>' + (here ? '' : '<span class="vp-pk-day-go">Change →</span>') + '</button>';
          }).join('') + '</div>'
            + '<div class="vp-pk-grand"><div><span>Estimated total</span><small>' + totHours + ' hours of music · Professional audio and lighting included</small></div><strong>From ' + euro(dayTotal) + '</strong></div>';
          Array.prototype.forEach.call(daysBox.querySelectorAll('.vp-pk-day'), function (b) { b.addEventListener('click', function () {
            var i = +b.getAttribute('data-i'); if (i === partIdx) return;
            saved[curPart] = snapPart(); partIdx = i; loadPart(saved[PP[i]]); render(); go(step('pick'));
          }); });
        }
        if (started && r.name !== lastName) { sum.classList.remove('vp-rise'); void sum.offsetWidth; sum.classList.add('vp-rise'); }
        lastName = started ? r.name : '';
        sum.querySelector('ul').innerHTML = items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
        // fill the form
        $('#vp-summary').value = started ? items.join('; ') : '';
        $('#vp-package').value = started ? r.name : '';
        $('.vp-pk-linefield').hidden = !trad; $('#vp-lineup').value = trad ? line : '';
        $('#vp-addons').value = [dj ? dx : '', trad && ceili ? 'Céilí package' : ''].filter(Boolean).join(', ');
        $('#vp-estimate').value = started ? fromTxt(r.price) : '';
        $('#vp-when').value = wl.join(', ');
        $('#vp-budget').value = solo && budgetOk ? euro(budget) + (soloN === '2' ? ' each (two musicians)' : '') : '';
        if (day.length) {
          $('#vp-package').value = day.map(function (x) { return L[x.e] + ': ' + x.d.r.name; }).join(' | ');
          $('#vp-estimate').value = 'From ' + euro(dayTotal);
          $('#vp-summary').value = day.map(function (x) { return L[x.e] + ': ' + x.d.items.concat([x.d.r.hours + ' hours of music']).join(', '); }).join('; ') + '; Professional audio and lighting';
          var dl = day.filter(function (x) { return x.d.line; });
          $('.vp-pk-linefield').hidden = !dl.length; $('#vp-lineup').value = dl.length ? dl[0].d.line : '';
          $('#vp-addons').value = day.filter(function (x) { return x.d.dx; }).map(function (x) { return L[x.e] + ': ' + x.d.dx; }).join(', ');
          $('#vp-budget').value = day.filter(function (x) { return x.d.budget; }).map(function (x) { return L[x.e] + ': ' + x.d.budget; }).join(', ');
        }
        var budH = $('.vp-pk-budget h3'), budT = soloN === '2' ? 'Maximum budget for each solo musician' : 'Maximum budget for your solo musician';
        if (budH && budH.textContent !== budT) { budH.textContent = budT; $('#vp-pk-range').setAttribute('aria-label', budT); }
        $('.vp-pk-bud-val').textContent = euro(budget); $('#vp-pk-range').value = budget;
        var rng = $('#vp-pk-range'), sc0 = $('.vp-pk-bud-scale span');
        if (+rng.min !== budMin) { rng.min = budMin; rng.value = budget; }
        if (sc0) sc0.textContent = euro(budMin);
        rng.style.setProperty('--vp-fill', ((budget - budMin) / (1500 - budMin) * 100) + '%');
        var bb = $('.vp-pk-bud-btn'), bm = $('.vp-pk-bud-msg');
        if (bb) { bb.textContent = budgetOk ? '✓ Budget confirmed' : 'Confirm ' + euro(budget) + (soloN === '2' ? ' each' : ''); bb.classList.toggle('vp-ok', budgetOk); }
        if (bm && budgetOk) { bm.textContent = ''; bm.classList.remove('vp-err'); }
        var et = $('#vp-type'), map = { ceremony: 'Ceremony', day2: 'Orcha Events', afterdinner: 'Wedding Day After Dinner', other: 'Other' };
        if (et && events.length) {
          var picks = PICKS.filter(function (e) { return when.indexOf(e) !== -1; });
          var old = et.querySelector('option.vp-combo'); if (old) old.parentNode.removeChild(old);
          if (picks.length === 1) et.value = map[picks[0]];
          else if (picks.length > 1) { var o = document.createElement('option'); o.className = 'vp-combo'; o.value = o.textContent = picks.map(function (e) { return map[e] === 'Ceremony' ? 'Ceremony & Drinks Reception' : map[e]; }).join(' + '); et.appendChild(o); et.value = o.value; }
          else et.value = '';
        }
        // pulse the form whenever a choice changes what's filled in
        var F = ['#vp-package', '#vp-lineup', '#vp-addons', '#vp-type'], names = ['Package', 'Band', 'Extras', 'Event'];
        var snap = F.map(function (q) { var f = $(q); return f ? f.value : ''; }).join('|');
        if (lastSnap !== null && snap !== lastSnap) {
          var was = lastSnap.split('|'), now = snap.split('|'), msg = '';
          F.forEach(function (q, k) { var f = $(q); if (!f || now[k] === was[k]) return; f.classList.remove('vp-flashfield'); void f.offsetWidth; f.classList.add('vp-flashfield'); if (!msg) msg = now[k] ? names[k] + ': ' + now[k] : names[k] + ' removed'; });
          pulseForm(msg);
        }
        lastSnap = snap;
        if (window.wd2RenderList) window.wd2RenderList();
      }
      // main act / add-on cards
      $$('.vp-pk-card').forEach(function (b) { b.addEventListener('click', function () {
        var id = b.getAttribute('data-o');
        if (wiz() && ws === 1) {   // phones, first screen: tapping one adds it (if it isn't in yet) and opens its options
          if (!has(id)) { if (!main) main = id; else adds.push(id); }
          wzFirst = id; setWs(2); return;
        }
        if (!main) { main = id; render(); if (!wiz()) go(b.parentNode); return; }
        if (id === main) { main = adds.shift() || ''; render(); return; }  // tap the main act again to remove it; the first add-on (if any) becomes the main act
        var i = adds.indexOf(id); if (i === -1) adds.push(id); else adds.splice(i, 1);
        render();
      }); });
      $$('.vp-pk-pill').forEach(function (b) { b.addEventListener('click', function () {
        if (b.hasAttribute('data-solo')) soloN = b.getAttribute('data-solo');
        if (b.hasAttribute('data-line')) line = b.getAttribute('data-line');
        if (b.hasAttribute('data-dx')) dx = b.getAttribute('data-dx');
        if (b.hasAttribute('data-ceili')) ceili = ceili ? '' : '1';
        render();
      }); });
      $$('.vp-pk-tag').forEach(function (b) { b.addEventListener('click', function () {
        var w = b.getAttribute('data-when'), i = when.indexOf(w), before = parts()[partIdx];
        if (before) saved[before] = snapPart();
        if (i !== -1) { when.splice(i, 1); delete saved[w]; }       // tap again to remove that part
        else if (when.length <= 1 || w === 'other' || when.indexOf('other') !== -1) {   // one at a time ("Other" is always on its own): swap, keeping the current choices
          saved = {}; when = [w]; before = w;
        } else when.push(w);                                       // already building several parts of the day: add this one too
        // stay on the same part of the day if it's still picked; otherwise go back to the first part
        var now = parts(), k = now.indexOf(before); partIdx = k === -1 ? 0 : k;
        if (now.length > 1 && now[partIdx] !== before) loadPart(saved[now[partIdx]]);
        render();
      }); });
      $('.vp-pk-nextpart').addEventListener('click', function () {
        var PP = parts(), nx = PP.filter(function (e, i) { return i !== partIdx && !(saved[e] && saved[e].main); })[0]; if (!nx) return;
        saved[PP[partIdx]] = snapPart(); partIdx = PP.indexOf(nx); loadPart(saved[nx]); render(); go(step('pick'));
      });
      $$('.vp-pk-next').forEach(function (n) { var b = n.querySelector('button'); if (b) b.addEventListener('click', function () {
        if (wiz() && n.getAttribute('data-next') === 'result') { if (main) setWs(5); return; }
        go(step(n.getAttribute('data-next')));
      }); });
      wbar.querySelector('.vp-pk-back').addEventListener('click', function () { if (ws > 1) setWs(ws - 1, true); });
      var wzNext = function () { if (ws === 1) { if (main) { if (!wzFirst) wzFirst = main; setWs(2); } } else if (ws < 4) setWs(ws + 1); else if (ws === 4 && main) setWs(5); };
      var rs2b = $('.vp-pk-reset2'); if (rs2b) rs2b.addEventListener('click', function () { $('.vp-pk-reset').click(); });
      $('.vp-pk-wnext').addEventListener('click', wzNext);
      // swipe left / right between steps on phones
      var sx = 0, sy = 0, sOk = false;
      [step('pick'), step('result')].forEach(function (sec) {
        sec.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; sOk = wiz() && !(e.target.closest && e.target.closest('.vp-pk-row, .vp-pk-range, .vp-pk-parts, input, select, textarea')); }, { passive: true });
        sec.addEventListener('touchend', function (e) {
          if (!sOk) return; sOk = false;
          var t = e.changedTouches[0], dx2 = t.clientX - sx, dy = t.clientY - sy;
          if (Math.abs(dx2) < 70 || Math.abs(dx2) < Math.abs(dy) * 1.5) return;
          if (dx2 < 0 && ws < 5) wzNext();
          else if (dx2 > 0 && ws > 1) setWs(ws - 1, true);
        }, { passive: true });
      });
      var mqc = function () { render(); }; if (mq.addEventListener) mq.addEventListener('change', mqc); else if (mq.addListener) mq.addListener(mqc);
      // tapping a package card picks the matching combination
      var PK = { 'double-trouble': ['solo', [], '2'], celebration: ['solo', ['dj'], '1'], party: ['solo', ['trad'], '1'], 'full-experience': ['solo', ['trad', 'dj'], '1'] };
      $$('.vp-pk').forEach(function (b) { b.addEventListener('click', function () { var c = PK[b.getAttribute('data-id')]; if (!c) return; main = c[0]; adds = c[1].slice(); soloN = c[2]; render(); }); });
      $('#vp-pk-range').addEventListener('input', function () { budget = +this.value || 650; budgetOk = false; render(); });
      $('.vp-pk-bud-btn').addEventListener('click', function () { budgetOk = true; render(); });
      // Before sending: every part with a solo musician needs a confirmed budget
      // 22 Nov 2026: the budget slider is switched off (the solo card just says "From EUR 750" / "From EUR 650"), so nothing has to be confirmed.
      // To bring it back: set BUDGET_ON to true and take the hidden + style off the vp-pk-budget box above.
      var BUDGET_ON = false;
      window.wd2PkCheck = function () {
        if (!BUDGET_ON) return true;
        var PP = parts(), cur = PP[partIdx] || '', bad = '';
        if (has('solo') && !budgetOk) bad = cur || 'here';
        else PP.forEach(function (e) { var st = saved[e]; if (!bad && e !== cur && st && st.main && (st.main === 'solo' || (st.adds || []).indexOf('solo') !== -1) && !st.budgetOk) bad = e; });
        if (!bad) return true;
        if (bad !== 'here' && bad !== cur) { saved[cur] = snapPart(); partIdx = PP.indexOf(bad); loadPart(saved[bad]); render(); }
        var bx = $('.vp-pk-budget'), msg = $('.vp-pk-bud-msg');
        if (msg) { msg.textContent = 'Please confirm your budget for your solo musician' + (PP.length > 1 ? ' (' + partName(bad === 'here' ? cur : bad) + ')' : '') + '.'; msg.classList.add('vp-err'); }
        if (bx) { bx.scrollIntoView({ behavior: 'smooth', block: 'center' }); bx.classList.remove('vp-flashfield'); void bx.offsetWidth; bx.classList.add('vp-flashfield'); }
        return false;
      };
      $('.vp-pk-reset').addEventListener('click', function () { main = ''; adds = []; soloN = '1'; line = LINE0; dx = ''; ceili = ''; when = []; budget = 650; budgetOk = false; partIdx = 0; saved = {}; ws = 1; wzFirst = ''; render(); go(wiz() ? wbar : step('pick')); });
      $('.vp-pk-go').addEventListener('click', function (e) { e.preventDefault(); if (!window.wd2PkCheck()) return; window.wd2OpenForm && window.wd2OpenForm(); });
      var want = (location.search.match(/[?&]package=([^&]+)/) || [])[1], wc = want && PK[decodeURIComponent(want)];
      if (wc) { main = wc[0]; adds = wc[1].slice(); soloN = wc[2]; ws = 5; }
      var djSlug = decodeURIComponent((location.search.match(/[?&]dj=([^&]+)/) || [])[1] || '');
      if (djSlug && /^(djs|saxdj|karaoke)$/.test(djSlug)) {
        if (!main) main = 'dj'; else if (adds.indexOf('dj') === -1 && main !== 'dj') adds.push('dj');
        dx = djSlug === 'saxdj' ? 'Saxophone' : djSlug === 'karaoke' ? 'Karaoke' : '';
        var djNote = document.createElement('p'), djS = step('pick');
        djNote.className = 'vp-pk-with';
        djNote.innerHTML = '<strong>' + (djSlug === 'saxdj' ? 'DJ &amp; Sax' : djSlug === 'karaoke' ? 'DJ &amp; Karaoke' : 'The DJ') + '</strong> is in your package. Now add a solo musician or a band.';
        djS.insertBefore(djNote, djS.querySelector('h2'));
      }
      // arriving from a House of Trad page (/packages?trad=duo or trio): the trad band is already in the package
      var tradWant = ((location.search.match(/[?&]trad=(duo|trio)\b/i) || [])[1] || '').toLowerCase();
      if (tradWant) {
        if (!main) main = 'trad'; else if (adds.indexOf('trad') === -1 && main !== 'trad') adds.push('trad');
        line = (BANDS.filter(function (b) { return b.kind === 'trad' && b.title.toLowerCase().indexOf(tradWant) !== -1; })[0] || BANDS[0] || {}).title || LINE0;
        var trNote = document.createElement('p'), trS = step('pick');
        trNote.className = 'vp-pk-with';
        trNote.innerHTML = '<strong>' + esc(line) + '</strong> is in your package. Now add a solo musician or a DJ.';
        trS.insertBefore(trNote, trS.querySelector('h2'));
      }
      var bandWant = decodeURIComponent((location.search.match(/[?&]band=([^&]+)/) || [])[1] || '').toLowerCase();
      var bandB = bandWant && BANDS.filter(function (b) { return b.kind === bandWant || b.title.toLowerCase() === bandWant; })[0];
      if (bandB && !tradWant) {
        if (!main) main = 'trad'; else if (adds.indexOf('trad') === -1 && main !== 'trad') adds.push('trad');
        line = bandB.title;
        var bdNote = document.createElement('p'), bdS = step('pick');
        bdNote.className = 'vp-pk-with';
        bdNote.innerHTML = '<strong>' + esc({ trad: 'The trad band', jazz: 'The jazz band', show: 'The show band' }[bandB.kind] || bandB.title) + '</strong> is in your package. Pick the line-up below, then add a solo musician or a DJ.';
        bdS.insertBefore(bdNote, bdS.querySelector('h2'));
      }
      var withSlug = (location.search.match(/[?&]with=([^&]+)/) || [])[1], withM = null;
      if (withSlug) DATA.musicians.forEach(function (x) { if (x.slug === decodeURIComponent(withSlug) && !x.packages && !x.builder && !x.related) withM = x; });
      if (withM) {
        if (!main) main = 'solo';
        var s1 = step('pick'), note = document.createElement('p');
        note.className = 'vp-pk-with';
        note.innerHTML = '<strong>' + (withM.hideName ? 'Your chosen musician' : esc(withM.name)) + '</strong> is in your enquiry. Now choose what to add: a second musician, a band or a DJ.';
        s1.insertBefore(note, s1.querySelector('h2'));
      }
      // Start the package with whatever is already in their enquiry (musicians, trad band, DJ), unless they arrived with a set package
      if (!wc) (function () {
        var el = []; try { el = JSON.parse(localStorage.getItem('orchaEnquiryList') || '[]') || []; } catch (e) {}
        var DJ = /^m:(djs|saxdj|karaoke)$/;
        var BK = /^m:(jazz|showband)$/;
        var mus = el.filter(function (x) { return /^m:/.test(x.key || '') && !DJ.test(x.key) && !BK.test(x.key); });
        var bk = el.filter(function (x) { return BK.test(x.key || ''); })[0];
        var tr = el.filter(function (x) { return x.key === 'trad'; })[0];
        var djs = el.filter(function (x) { return DJ.test(x.key || ''); });
        var added = [];
        var take = function (id) { if (!main) { main = id; added.push(id); } else if (main !== id && adds.indexOf(id) === -1) { adds.push(id); added.push(id); } };
        if (mus.length) { if (!has('solo')) soloN = mus.length > 1 ? '2' : '1'; else if (mus.length > 1) soloN = '2'; take('solo'); }
        if (tr) { take('trad'); var trB = BANDS.filter(function (b) { return b.kind === 'trad' && (/Trio/i.test(tr.label || '') ? /trio/i : /duo/i).test(b.title); })[0]; if (trB) line = trB.title; }
        if (bk && !tr) { var bkB = BANDS.filter(function (b) { return b.kind === (bk.key === 'm:jazz' ? 'jazz' : 'show'); })[0]; if (bkB) { take('trad'); line = bkB.title; } }
        if (djs.length) { take('dj'); if (!dx) { var k = djs[djs.length - 1].key; dx = k === 'm:saxdj' ? 'Saxophone' : k === 'm:karaoke' ? 'Karaoke' : ''; } }
        if (!added.length || withM || djSlug || bandB) return;  // those pages already show their own note
        var s2 = step('pick'), n2 = document.createElement('p');
        n2.className = 'vp-pk-with';
        n2.innerHTML = '<strong>We\'ve started your package</strong> with what\'s already in your enquiry. Change anything you like below.';
        s2.insertBefore(n2, s2.querySelector('h2'));
      })();
      render();
    })();
    // Build-your-band: picking a line-up or performer highlights it and fills in the form
    if (m.builder) {
      var pickIn = function (sel, attr, field) {
        root.querySelectorAll(sel).forEach(function (btn) {
          btn.addEventListener('click', function () {
            root.querySelectorAll(sel).forEach(function (x) { x.classList.remove('vp-picked'); x.setAttribute('aria-pressed', 'false'); });
            btn.classList.add('vp-picked'); btn.setAttribute('aria-pressed', 'true');
            var f = root.querySelector(field); if (f) { f.value = btn.getAttribute(attr); f.classList.remove('vp-flashfield'); void f.offsetWidth; f.classList.add('vp-flashfield'); pulseForm('Added to your form: ' + btn.getAttribute(attr)); }
          });
        });
      };
      pickIn('.vp-lineup', 'data-lineup', '#vp-lineup');
      root.querySelectorAll('.vp-lineup').forEach(function (b) { b.addEventListener('click', function () { if (window.wd2RenderList) window.wd2RenderList(); }); });
      // Only show performers who play with the chosen line-up
      var showFor = function (need) {
        root.querySelectorAll('.vp-performer').forEach(function (card) {
          var ok = !need || (' ' + card.getAttribute('data-can') + ' ').indexOf(' ' + need + ' ') !== -1;
          card.hidden = !ok;
          var btn = card.querySelector('.vp-pick');
          if (!ok && btn.classList.contains('vp-picked')) { btn.classList.remove('vp-picked'); var f = root.querySelector('#vp-musician'); if (f) f.value = ''; }
          var o = root.querySelector('#vp-musician option[value="' + btn.getAttribute('data-name').replace(/"/g, '\\"') + '"]');
          if (o) { o.hidden = !ok; o.disabled = !ok; }
        });
      };
      root.querySelectorAll('.vp-lineup').forEach(function (btn) { btn.addEventListener('click', function () { showFor(btn.getAttribute('data-needs')); }); });
      var lineSel = root.querySelector('#vp-lineup');
      if (lineSel) lineSel.addEventListener('change', function () { if (window.wd2RenderList) setTimeout(window.wd2RenderList, 0); });
      if (lineSel) lineSel.addEventListener('change', function () {
        var hit = null;
        root.querySelectorAll('.vp-lineup').forEach(function (x) { var on = x.getAttribute('data-lineup') === lineSel.value.split(' + ')[0]; x.classList.toggle('vp-picked', on); if (on) hit = x; });
        showFor(hit ? hit.getAttribute('data-needs') : '');
      });
      // The céilí add-on under the line-up: shows once Duo or Trio is picked, and adds " + Céilí package" to the form's line-up
      var luAdd = root.querySelector('.vp-lu-addon'), luBtn = root.querySelector('.vp-lu-ceili');
      if (luAdd && luBtn && lineSel) {
        var luName = luBtn.getAttribute('data-addon'), luSuffix = ' + ' + luName;
        var luSync = function () {
          var base = (lineSel.value || '').split(' + ')[0], on = luBtn.getAttribute('aria-pressed') === 'true';
          luAdd.hidden = !base;
          if (base) lineSel.value = base + (on ? luSuffix : '');
          var f = root.querySelector('#vp-addon'); if (f) f.value = base && on ? luName : '';
        };
        root.querySelectorAll('.vp-lineup').forEach(function (b) { b.addEventListener('click', luSync); });
        luBtn.addEventListener('click', function () {
          luSync();
          var on = luBtn.getAttribute('aria-pressed') === 'true';
          lineSel.classList.remove('vp-flashfield'); void lineSel.offsetWidth; lineSel.classList.add('vp-flashfield');
          pulseForm(on ? 'Added to your form: ' + lineSel.value : 'Removed: ' + luName);
          if (window.wd2RenderList) setTimeout(window.wd2RenderList, 0);
        });
        // the little céilí clip beside the add-on: tap to grow it and play with sound, tap again to pause and shrink
        var luVid = luAdd.querySelector('.vp-lu-vid');
        if (luVid) luVid.addEventListener('click', function () {
          var ve = luVid.querySelector('video'), on = !luVid.classList.contains('vp-on');
          luVid.classList.toggle('vp-on', on);
          if (on) { ve.muted = false; var pr = ve.play(); if (pr && pr.catch) pr.catch(function () {}); } else ve.pause();
        });
        lineSel.addEventListener('change', function () { luBtn.setAttribute('aria-pressed', lineSel.value.indexOf(luSuffix) !== -1 ? 'true' : 'false'); luSync(); });
      }
      var perfSel = root.querySelector('#vp-musician');
      if (perfSel) perfSel.addEventListener('change', function () {
        root.querySelectorAll('.vp-pick').forEach(function (x) { x.classList.toggle('vp-picked', x.getAttribute('data-name') === perfSel.value); });
      });
      pickIn('.vp-pick', 'data-name', '#vp-musician');
    }

    // DJ card opens the site's "DJ Packages" popup, like the home page (falls back to the DJs page)
    var djCard = root.querySelector('.vp-dj-card');
    if (djCard) djCard.addEventListener('click', function (e) {
      var ov = document.querySelector('.wd2-overlay');
      if (!ov || e.metaKey || e.ctrlKey) return;
      e.preventDefault(); e.stopPropagation();
      ov.classList.add('wd2-open'); document.body.style.overflow = 'hidden';
    });

    // Pick one venue to show under "Explore more"
    fetch(VENUES_URL, { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (vd) {
      var vs = (vd.venues || []).filter(function (v) { return v.live && v.url && (v.cardImg || v.heroImg); });
      if (!vs.length) return;
      // skip venues this visitor has already looked at, unless they've seen them all
      var seenV = [];
      try { seenV = JSON.parse(localStorage.getItem('orchaSeenVenues') || '[]'); } catch (e) {}
      var fresh = vs.filter(function (x) { return seenV.indexOf(x.slug) === -1; });
      if (fresh.length) vs = fresh;
      var v = vs[Math.floor(Math.random() * vs.length)], card = root.querySelector('.vp-venue-card');
      if (!card) return;
      card.href = v.url;
      var vp = v.cardImg || v.heroImg; card.querySelector('img').src = /^https?:/.test(vp) ? vp : vd.imageBase + vp + '?format=750w';
      card.querySelector('img').alt = v.name;
      card.querySelector('h3').textContent = 'Venue: ' + v.name;
      card.querySelector('p').textContent = [v.area, v.county].filter(Boolean).join(', ') + ' · Check out this venue';
      card.hidden = false;
    }).catch(function () {});

    // Upright photos get a narrower panel on wide screens, so more of the photo shows.
    var heroPic = root.querySelector('.vp-hero img');
    function checkShape() {
      if (!heroPic.naturalWidth) return;
      var tall = heroPic.naturalHeight > heroPic.naturalWidth * 1.05;
      root.querySelector('.vp-hero').classList.toggle('vp-portrait', tall);
      // Wide photos: make the banner as tall as the photo needs, so none of it is cut off.
      root.querySelector('.vp-hero').style.setProperty('--vp-ar', (heroPic.naturalHeight / heroPic.naturalWidth).toFixed(4));
      if (tall && !m.photoPosition) heroPic.style.objectPosition = 'center 20%';
    }
    if (heroPic.complete) checkShape(); else heroPic.addEventListener('load', checkShape);

    // Slide the main photo up to the very top of the page, underneath the site's see-through header.
    var hero = root.querySelector('.vp-hero');
    function pullUp() {
      // Squarespace code blocks hide anything outside them; let the banner show above the block.
      for (var el = root.parentElement; el && el !== document.body && !(el.matches && el.matches('section')); el = el.parentElement) {
        var ov = getComputedStyle(el).overflowY;
        if (el.classList) el.classList.remove('wd2-hover');  // the site's photo hover-ring script also clips and rounds blocks
        if (ov === 'hidden' || ov === 'clip') el.style.setProperty('overflow', 'visible', 'important');
      }
      hero.style.marginTop = ''; hero.style.paddingTop = '';
      var gap = Math.round(hero.getBoundingClientRect().top + window.pageYOffset);
      if (gap > 0 && gap < 400) { hero.style.marginTop = -gap + 'px'; hero.style.paddingTop = gap + 'px'; }
    }
    pullUp();
    setTimeout(pullUp, 600); setTimeout(pullUp, 2000);
    window.__mpPull = pullUp;
    if (!window.__mpPullBound) { window.__mpPullBound = true; window.addEventListener('load', function () { if (window.__mpPull) window.__mpPull(); }); window.addEventListener('resize', function () {
      // the phone keyboard opening fires "resize": don't shuffle the page around while someone is typing in the form
      if (document.querySelector('.vp-aside.vp-open') || (document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) return;
      if (window.__mpPull) window.__mpPull();
    }); }

    // Lightbox
    var lb = root.querySelector('.vp-lb'), lbImg = lb.querySelector('img'), count = lb.querySelector('.vp-count'), idx = 0, cur = [];
    function open(i) { if (!cur.length) return; idx = (i + cur.length) % cur.length; lbImg.src = img(cur[idx], 2500); count.textContent = (idx + 1) + ' / ' + cur.length; lb.hidden = false; }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-set]');
      if (b && root.contains(b)) { cur = sets[+b.getAttribute('data-set')] || []; open(+b.getAttribute('data-i')); }
    });
    lb.addEventListener('click', function (e) {
      var a = e.target.getAttribute('data-a');
      if (a === 'prev') open(idx - 1); else if (a === 'next') open(idx + 1); else if (a === 'close' || e.target === lb) lb.hidden = true;
    });
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = function (e) {
      if (e.key === 'Escape' && lb.hidden) { var a = root.querySelector('.vp-aside.vp-open'); if (a) a.querySelector('.vp-sheet-bar').click(); return; }
      if (lb.hidden) return;
      if (e.key === 'Escape') lb.hidden = true; else if (e.key === 'ArrowRight') open(idx + 1); else if (e.key === 'ArrowLeft') open(idx - 1);
    };
    document.addEventListener('keydown', keyHandler);

    // "On stage" player: one full-screen video that switches between the clips
    if (onstage.length) (function () {
      var box = root.querySelector('.vp-oslb'), v = box.querySelector('video'), n = box.querySelector('.vp-os-n'), at = 0, hls = null;
      try { v.disableRemotePlayback = true; } catch (e) {}
      vpCtl(v.parentNode, v, { noFull: true });
      var fr0 = box.querySelector('.vp-os-fr'), cur = null, nextT = 0;
      v.addEventListener('playing', function () { fr0.classList.remove('vp-wait'); });
      v.addEventListener('waiting', function () { fr0.classList.add('vp-wait'); });
      // Fetch the start of a clip ahead of time (the first two as the strip comes into view, others when hovered or
      // pressed, and the next one while the current one plays), so it starts almost straight away when opened.
      var warmed = {}, saver = (navigator.connection || {}).saveData;
      function warm(x) {
        if (!x || x.mp4 || saver || !window.fetch) return Promise.resolve();
        if (warmed[x.id]) return warmed[x.id];
        return (warmed[x.id] = warm1(x));
      }
      function warm1(x) {
        var top = (x.base || DATA.videoBase) + x.id + '/playlist.m3u8', nop = function () {};
        var abs = function (u, from) { try { return new URL(u, from).href; } catch (e) { return u; } };
        return fetch(top).then(function (r) { return r.text(); }).then(function (m) {
          var ls = m.split('\n'), best = null, bh = 1e9, audio = null;
          ls.forEach(function (l, i) {
            var mm = l.match(/^#EXT-X-STREAM-INF:.*RESOLUTION=(\d+)x(\d+)/), a = l.match(/^#EXT-X-MEDIA:.*TYPE=AUDIO.*URI="([^"]+)"/);
            if (mm) { var sh = Math.min(+mm[1], +mm[2]), u = (ls[i + 1] || '').trim(); if (u && sh < bh) { bh = sh; best = u; } }
            if (a && !audio) audio = a[1];
          });
          return Promise.all([best, audio].map(function (u) {
            if (!u) return null;
            var pu = abs(u, top);
            return fetch(pu).then(function (r) { return r.text(); }).then(function (pl) {
              var k = pl.match(/#EXT-X-KEY:.*URI="([^"]+)"/), seg = pl.split('\n').filter(function (l) { l = l.trim(); return l && l.charAt(0) !== '#'; })[0];
              if (k) fetch(abs(k[1], pu)).catch(nop);
              if (!seg || !br0(pl)) return null;
              var b0 = br0(pl), o = +(b0[2] || 0);
              var su = abs(seg.trim(), pu);
              // keep the piece in memory and hand it straight to the player when that clip is opened
              return (segCache[su.split('?')[0] + '|' + o + '-' + (o + +b0[1])] = fetch(su, { headers: { Range: 'bytes=' + o + '-' + (o + +b0[1] - 1) } }).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).catch(function () { return null; }));
            }).catch(nop);
          }));
        }).catch(nop);
      }
      var segCache = {}, LoaderC = null;
      function cachedLoader() {
        if (LoaderC) return LoaderC;
        var Base = window.Hls.DefaultConfig.loader;
        LoaderC = class extends Base {
          load(context, config, callbacks) {
            var self = this, hit = segCache[String(context.url).split('?')[0] + '|' + context.rangeStart + '-' + context.rangeEnd];
            if (!hit) return super.load(context, config, callbacks);
            self._off = false;
            hit.then(function (buf) {
              if (self._off) return;
              if (!buf) return Base.prototype.load.call(self, context, config, callbacks);
              var st = self.stats, now = performance.now(), ms = buf.byteLength * 8 / 6000;
              st.loading.start = now - ms; st.loading.first = now - ms * 0.75; st.loading.end = now; st.loaded = st.total = buf.byteLength;
              callbacks.onSuccess({ url: context.url, data: buf.slice(0) }, st, context, null);
            });
          }
          abort() { this._off = true; super.abort(); }
          destroy() { this._off = true; super.destroy(); }
        };
        return LoaderC;
      }
      // each clip is one file read in pieces, so only the first piece is asked for (the same request the player makes)
      function br0(pl) { return pl.match(/#EXT-X-BYTERANGE:(\d+)(?:@(\d+))?/); }
      function load(i) {
        at = (i + onstage.length) % onstage.length;
        var x = onstage[at], src = x.mp4 || (x.base || DATA.videoBase) + x.id + '/playlist.m3u8';
        n.textContent = (at + 1) + ' / ' + onstage.length;
        if (hls) { hls.destroy(); hls = null; }
        // Always start the new clip from the beginning (not where the last one was) and show a spinner until it plays
        try { v.pause(); v.removeAttribute('src'); v.load(); v.currentTime = 0; } catch (e) {}
        fr0.classList.add('vp-wait');
        var mine = x.id; cur = mine;
        v.addEventListener('loadedmetadata', function once() { v.removeEventListener('loadedmetadata', once); if (cur === mine && v.currentTime > 0.3) { try { v.currentTime = 0; } catch (e) {} } });
        // once this clip is under way, quietly fetch the start of the next one
        clearTimeout(nextT);
        v.addEventListener('playing', function once2() { v.removeEventListener('playing', once2); if (cur !== mine) return; nextT = setTimeout(function () { if (cur === mine) warm(onstage[(at + 1) % onstage.length]); }, 2500); });
        v.poster = x.posterUrl ? x.posterUrl : x.poster ? img(x.poster, 1500) : (x.base || DATA.videoBase) + x.id + '/thumbnail';
        var go = function () { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); };
        if (!x.mp4 && window.Hls && window.Hls.isSupported()) {
          var hcfg = { autoStartLoad: false, startPosition: 0, abrEwmaDefaultEstimate: 6000000, capLevelToPlayerSize: false, maxBufferLength: 10, testBandwidth: false };
          try { hcfg.fLoader = cachedLoader(); } catch (e) {}
          hls = new window.Hls(hcfg);
          (function (hls) {
            hls.on(window.Hls.Events.MANIFEST_PARSED, function (ev, d) { hls.startLevel = vpStartLevel(d.levels || hls.levels); hls.startLoad(0); });
            hls.on(window.Hls.Events.ERROR, function (ev, d) { if (!d.fatal) return; if (d.type === window.Hls.ErrorTypes.MEDIA_ERROR && !hls._rec) { hls._rec = 1; hls.recoverMediaError(); } else if (d.type === window.Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad(); });
          })(hls);
          hls.loadSource(src); hls.attachMedia(v); go();
        } else { v.src = src; go(); }
      }
      function show(i) {
        box.hidden = false; document.documentElement.style.overflow = 'hidden';
        if (window.Hls) load(i);
        else { var s = document.createElement('script'); s.src = HLS_URL; s.onload = s.onerror = function () { load(i); }; document.head.appendChild(s); }
      }
      function hide() { box.hidden = true; cur = null; clearTimeout(nextT); fr0.classList.remove('vp-wait'); v.pause(); if (hls) { hls.destroy(); hls = null; } v.removeAttribute('src'); v.load(); document.documentElement.style.overflow = ''; }
      var row = root.querySelector('.vp-os'), al = root.querySelector('.vp-os-l'), ar = root.querySelector('.vp-os-r');
      function arrows() { var max = row.scrollWidth - row.clientWidth - 2; al.disabled = row.scrollLeft <= 2; ar.disabled = row.scrollLeft >= max; }
      function step(d) { var t = row.querySelector('.vp-os-t'), w = t ? t.getBoundingClientRect().width + 10 : row.clientWidth / 2; row.scrollBy({ left: d * Math.max(w, Math.floor(row.clientWidth / w) * w), behavior: 'smooth' }); }
      al.addEventListener('click', function () { step(-1); });
      ar.addEventListener('click', function () { step(1); });
      row.addEventListener('scroll', arrows, { passive: true });
      window.addEventListener('resize', arrows);
      arrows(); setTimeout(arrows, 400);
      // Fetch the video player script early, as the clips come near the screen, so the first tap starts straight away
      var getHls = function () { if (window.Hls || getHls.on) return; getHls.on = 1; var s = document.createElement('script'); s.src = HLS_URL; document.head.appendChild(s); };
      if ('IntersectionObserver' in window) { var hio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { getHls(); hio.disconnect(); }  /* clips are fetched when hovered or touched, not just for being on screen */ }, { rootMargin: '600px 0px' }); hio.observe(row); } else getHls();
      root.addEventListener('mouseover', function (e) { var t = e.target.closest && e.target.closest('.vp-os-t'); if (t) warm(onstage[+t.getAttribute('data-os')]); }, { passive: true });
      root.addEventListener('pointerdown', function (e) { var t = e.target.closest('.vp-os-t'); if (t) { getHls(); warm(onstage[+t.getAttribute('data-os')]); } }, { passive: true });
      root.addEventListener('click', function (e) { var t = e.target.closest('.vp-os-t'); if (t && root.contains(t)) show(+t.getAttribute('data-os')); });
      box.addEventListener('click', function (e) {
        if (e.target.closest('.vp-os-x') || e.target === box) hide();
        else if (e.target.closest('.vp-os-p')) load(at - 1);
        else if (e.target.closest('.vp-os-f')) load(at + 1);
      });
      v.addEventListener('ended', function () { if (!box.hidden) load(at + 1); });
      // Phones: swipe down to close, swipe left/right for the next/previous clip
      var fr = box.querySelector('.vp-os-fr'), ts = null;
      box.addEventListener('touchstart', function (e) { if (e.touches.length !== 1 || e.target.closest('.vp-ctl,button')) { ts = null; return; } ts = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, dy: 0 }; fr.style.transition = 'none'; }, { passive: true });
      box.addEventListener('touchmove', function (e) {
        if (!ts) return; ts.dx = e.touches[0].clientX - ts.x; ts.dy = e.touches[0].clientY - ts.y;
        if (ts.dy > 0 && ts.dy > Math.abs(ts.dx)) { fr.style.transform = 'translateY(' + ts.dy + 'px) scale(' + Math.max(.8, 1 - ts.dy / 1200) + ')'; box.style.backgroundColor = 'rgba(0,0,0,' + Math.max(.3, 1 - ts.dy / 400) + ')'; }
      }, { passive: true });
      box.addEventListener('touchend', function () {
        if (!ts) return; var t = ts; ts = null;
        fr.style.transition = 'transform .2s'; fr.style.transform = ''; box.style.backgroundColor = '';
        if (t.dy > 90 && t.dy > Math.abs(t.dx)) hide();
        else if (Math.abs(t.dx) > 60 && Math.abs(t.dx) > Math.abs(t.dy) * 1.5) load(at + (t.dx < 0 ? 1 : -1));
      });
      document.addEventListener('keydown', function (e) {
        if (box.hidden) return;
        if (e.key === 'Escape') hide(); else if (e.key === 'ArrowRight') load(at + 1); else if (e.key === 'ArrowLeft') load(at - 1);
      });
    })();

    // Keep the whole form visible: if it is taller than the window, let it stick by its bottom edge.
    var aside = root.querySelector('.vp-aside');
    var mobileQ = window.matchMedia('(max-width:1000px)');
    // Desktop: the form stays pinned near the top and fits the screen; if it's taller than the screen it scrolls inside itself, so nothing gets cut off
    function fitSticky() { if (mobileQ.matches) return; root.style.setProperty('--vp-sticky-top', '24px'); }

    if (cer) { var cty = root.querySelector('#vp-type'); if (cty) cty.value = 'Ceremony'; }
    // Phones: a bar pinned to the bottom opens and closes the form.
    var sheetBar = aside.querySelector('.vp-sheet-bar'), sheetLabel = sheetBar.querySelector('span'), openLabel = sheetLabel.textContent;
    var goMini = function () { aside.classList.add('vp-mini'); window.removeEventListener('scroll', onMiniScroll); };
    var miniY = window.scrollY, onMiniScroll = function () { if (Math.abs(window.scrollY - miniY) > 160) goMini(); };
    window.addEventListener('scroll', onMiniScroll, { passive: true });
    setTimeout(goMini, 4500);
    function setSheet(open) {
      if (open) {
        // Keep the open form below the site's logo and menu button.
        var hd = document.querySelector('#header') || document.querySelector('header:not(.vp-hero)'), top = 24;
        if (hd) {
          var r = hd.getBoundingClientRect();
          if (r.bottom > 0) top = Math.max(top, Math.round(r.bottom) + 8);
          var logo = hd.querySelector('.header-title, .header-burger, .header-display-mobile');
          if (logo) { var lr = logo.getBoundingClientRect(); if (lr.bottom > 0 && lr.height) top = Math.max(top, Math.round(lr.bottom) + 8); }
        }
        root.style.setProperty('--vp-sheet-top', Math.min(top, Math.round(window.innerHeight * 0.4)) + 'px');
      }
      aside.classList.toggle('vp-open', open);
      if (window.__vpKbFit) window.__vpKbFit();
      // stop the page behind from scrolling while the form is open on a phone
      document.documentElement.classList.toggle('vp-lock', open && mobileQ.matches);
      sheetBar.setAttribute('aria-expanded', open ? 'true' : 'false');
      sheetBar.setAttribute('aria-label', open ? 'Close the enquiry form' : openLabel);
    }
    sheetBar.addEventListener('click', function () { setSheet(!aside.classList.contains('vp-open')); });
    // Phones: keep the open form sitting above the keyboard, and keep the box being typed in visible
    (function () {
      var vv = window.visualViewport;
      var fit = function () {
        if (!vv || !aside.classList.contains('vp-open')) { aside.style.removeProperty('bottom'); aside.style.removeProperty('top'); return; }
        var kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        aside.style.bottom = kb + 'px';
        aside.style.top = (vv.offsetTop + (kb > 80 ? 8 : parseInt(getComputedStyle(root).getPropertyValue('--vp-sheet-top')) || 12)) + 'px';
      };
      if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
      aside.addEventListener('focusin', function (e) {
        if (!mobileQ.matches || !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
        setTimeout(function () { fit(); try { e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { e.target.scrollIntoView(); } }, 320);
      });
      aside.addEventListener('focusout', function () { setTimeout(fit, 200); });
      window.__vpKbFit = fit;
    })();
    // Open the enquiry form and make it obvious: on phones the sheet slides up; on desktop it scrolls into view, glows and the first box is ready to type in
    window.wd2OpenForm = function () {
      window.wd2FormShown = true; aside.classList.remove('vp-aside-off');
      var form = root.querySelector('.vp-form'), first = root.querySelector('#vp-fname');
      if (mobileQ.matches) setSheet(true);
      else if (window.wd2FormModal) window.wd2FormModal(true);  // computers: the form comes to the middle of the screen, bigger, with the page dimmed behind
      else {
        // pin the top of the form in view so the first boxes show; it goes back to normal once they move further down the form
        root.style.setProperty('--vp-sticky-top', '24px'); window.__vpPinned = true;
        var top = form.getBoundingClientRect().top; if (top < 0 || top > window.innerHeight * 0.4) window.scrollBy({ top: top - 24, behavior: 'smooth' });
        var undo = function (ev) {
          var r = ev.target.getBoundingClientRect();
          if (r.bottom > window.innerHeight - 20) { window.__vpPinned = false; form.removeEventListener('focusin', undo); if (window.__mpFit) window.__mpFit(); setTimeout(function () { ev.target.scrollIntoView({ block: 'nearest' }); }, 50); }
        };
        form.addEventListener('focusin', undo);
        // as soon as they scroll the page themselves, go back to normal so the bottom of the form (Send) can be reached
        setTimeout(function () {
          var back = function () { window.__vpPinned = false; window.removeEventListener('scroll', back); form.removeEventListener('focusin', undo); if (window.__mpFit) window.__mpFit(); };
          window.addEventListener('scroll', back, { passive: true });
        }, 900);
      }
      form.classList.remove('vp-flash'); void form.offsetWidth; form.classList.add('vp-flash');
      // on phones don't pop the keyboard up straight away (it shoves the form around); they tap a box when ready
      if (!mobileQ.matches) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (x) { first.focus(); } }, 500);
    };
    root.querySelector('.vp-facts .vp-btn').addEventListener('click', function (e) { e.preventDefault();
      if (m.packages && root.querySelector('.vp-aside.vp-aside-off')) { var s1 = root.querySelector('.vp-pk-step[data-step="pick"]'); if (s1) s1.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      window.wd2OpenForm(); return; if (mobileQ.matches) { e.preventDefault(); setSheet(true); } });
    fitSticky();
    if (/[?&]enquire=1/.test(location.search)) setTimeout(function () { window.wd2OpenForm(); }, 700);
    // re-fit whenever the form changes height (enquiry list, notes, messages), so the bottom never gets cut off
    if ('ResizeObserver' in window) new ResizeObserver(function () { if (!window.__vpPinned) fitSticky(); }).observe(aside);
    if (!window.__mpFitBound) { window.__mpFitBound = true; window.addEventListener('resize', function () { if (window.__mpFit) window.__mpFit(); }); }
    window.__mpFit = fitSticky;

    // Enquiry form
    // Visitors arriving from an Instagram link get "How did you hear about us?" filled in for them
    (function () {
      var src = (location.search.match(/[?&]utm_source=([^&]+)/) || [])[1] || '';
      var heard = root.querySelector('#vp-heard');
      if (heard && /instagram|^ig$/i.test(decodeURIComponent(src)) && !heard.value) heard.value = 'Instagram';
    })();
    // Remember the couple's details on this device, so the form is already filled in on the next musician or venue page
    (function () {
      var KEY = 'orchaEnquiryDetails', ids = ['vp-fname', 'vp-lname', 'vp-email', 'vp-date', 'vp-time', 'vp-heard', 'vp-msg', 'vp-venue'], saved = {};
      try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
      ids.forEach(function (id) {
        var f = root.querySelector('#' + id); if (!f) return;
        if (saved[id] && !f.value) {
          if (f.tagName === 'SELECT') { if (Array.prototype.some.call(f.options, function (o) { return o.value === saved[id]; })) f.value = saved[id]; }
          else if (!(f.type === 'date' && f.min && saved[id] < f.min)) f.value = saved[id];
        }
        var keep = function () {
          try { var d = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; d[id] = f.value; localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
        };
        f.addEventListener('input', keep); f.addEventListener('change', keep);
      });
    })();

    // ===== Enquiry list: couples add several musicians / packages / venues and send ONE enquiry =====
    var ELIST = 'orchaEnquiryList';
    var getList = function () { try { return JSON.parse(localStorage.getItem(ELIST) || '[]') || []; } catch (e) { return []; } };
    var setList = function (l) { try { localStorage.setItem(ELIST, JSON.stringify(l)); } catch (e) {} if (window.wd2FloatRefresh) window.wd2FloatRefresh(); };
    var curItem = function () {
      var v = function (q) { var f = root.querySelector(q); return f ? f.value.trim() : ''; };
      if (m.packages) {
        var pk = v('#vp-package'); if (!pk) return null;
        var who = v('#vp-musician');
        return { key: 'pkg', label: 'Package: ' + pk + (who ? ' (musicians: ' + who + ')' : '') + (v('#vp-summary') ? '. Includes: ' + v('#vp-summary') : ''), url: location.pathname };
      }
      if (m.builder) {
        var ln = v('#vp-lineup'), pf = v('#vp-musician');
        return { key: 'trad', label: 'Modern Trad Band' + (ln ? ' (' + ln + ')' : '') + (pf ? ' with ' + pf : ''), url: location.pathname, img: img(m.photo, 150), pos: m.cardPosition || m.photoPosition || '' };
      }
      return { key: 'm:' + m.slug, label: m.related ? (m.subjectName || m.name) : 'Musician: ' + m.name, url: location.pathname, img: img(m.photo, 150), pos: m.cardPosition || m.photoPosition || '' };
    };
    var elistBox = root.querySelector('.vp-elist'), addBtns = Array.prototype.slice.call(root.querySelectorAll('.vp-add')), addNotes = Array.prototype.slice.call(root.querySelectorAll('.vp-add-note'));
    var renderList = function () {
      var me = curItem(), meKey = me && me.key, isMusicianPage = meKey && (meKey.indexOf('m:') === 0 || meKey === 'trad');
      // Trad band already in the enquiry: keep its saved line-up (Duo / Trio) in step with the form
      if (meKey === 'trad') {
        var tl = getList(), ti = -1; tl.forEach(function (x, i) { if (x.key === 'trad') ti = i; });
        if (ti !== -1) {
          // Coming back to the trad page: fill the form with their saved Duo / Trio instead of losing it
          var savedLine = ((tl[ti].label || '').match(/\(((?:Duo|Trio)[^)]*)\)/) || [])[1], ls = root.querySelector('#vp-lineup');
          if (savedLine && ls && !ls.value) {
            ls.value = savedLine;
            root.querySelectorAll('.vp-lineup').forEach(function (b) { b.classList.toggle('vp-picked', b.getAttribute('data-lineup') === savedLine.split(' + ')[0]); });
            var lb = root.querySelector('.vp-lu-ceili'); if (lb) { lb.setAttribute('aria-pressed', / \+ /.test(savedLine) ? 'true' : 'false'); var la = root.querySelector('.vp-lu-addon'); if (la) la.hidden = false; }
            me = curItem();
          }
          if (tl[ti].label !== me.label) { tl[ti] = me; setList(tl); }
        }
      }
      // On a musician's own page, show them in the box once they've been picked, so the couple can see their choice
      var others = getList().filter(function (x) { return !me || x.key !== me.key || isMusicianPage; });
      elistBox.hidden = !others.length;
      var elT = elistBox.querySelector('.vp-elist-t'); if (elT) elT.textContent = isMusicianPage && others.length === 1 && others[0].key === meKey ? 'Your choice' : 'In your enquiry';
      // Musicians whose names are hidden show as "Your musician preference" (numbered if there are several)
      var anon = others.filter(function (x) { return /^Musician: Musician [A-Z]$/.test(x.label); }), anonN = 0;
      var shown = function (x) {
        if (!/^Musician: Musician [A-Z]$/.test(x.label)) return x.label;
        anonN++; return 'Your chosen musician';
      };
      var thumb = function (x) {
        if (x.img) return { src: x.img, pos: x.pos || '' };
        if (!x.key || x.key.indexOf('m:') !== 0) return null;
        var o = DATA.musicians.filter(function (y) { return 'm:' + y.slug === x.key; })[0];  // items saved before photos were stored
        return o && o.photo ? { src: img(o.photo, 150), pos: o.cardPosition || o.photoPosition || '' } : null;
      };
      // Hidden-name musicians show as photo bubbles only; packages, DJ, trad and venues keep their names
      var isAnonM = function (x) { return /^Musician: Musician [A-Z]$/.test(x.label) && !!thumb(x); };
      elistBox.querySelector('.vp-el-bubbles').innerHTML = others.filter(isAnonM).map(function (x) {
        var t = shown(x), th = thumb(x);
        return '<span class="vp-el-bub"><img src="' + esc(th.src) + '" alt="' + esc(t) + '"' + (th.pos ? ' style="object-position:' + esc(th.pos) + '"' : '') + '><button type="button" data-key="' + esc(x.key) + '" aria-label="Remove ' + esc(t) + '">✕</button></span>';
      }).join('');
      elistBox.querySelector('ul').innerHTML = others.filter(function (x) { return !isAnonM(x); }).map(function (x) {
        var t = shown(x), th = thumb(x);
        return '<li' + (th ? ' class="vp-el-m"' : '') + '><span class="vp-el-who">' + (th ? '<img src="' + esc(th.src) + '" alt=""' + (th.pos ? ' style="object-position:' + esc(th.pos) + '"' : '') + '>' : '') + '<span>' + esc(t) + '</span></span><button type="button" data-key="' + esc(x.key) + '" aria-label="Remove ' + esc(t) + '">✕</button></li>';
      }).join('');
      Array.prototype.forEach.call(elistBox.querySelectorAll('button'), function (b) { b.addEventListener('click', function () { setList(getList().filter(function (x) { return x.key !== b.getAttribute('data-key'); })); renderList(); }); });
      var inList = me && getList().some(function (x) { return x.key === me.key; });
      addBtns.forEach(function (b) { b.disabled = !me; });
      addBtns.forEach(function (b) {
        if (!b.classList.contains('vp-heart')) { b.textContent = inList ? '✓ In your enquiry. Keep browsing' : '+ Add to my enquiry and keep browsing'; return; }
        b.classList.toggle('vp-on', !!inList); b.setAttribute('aria-pressed', inList ? 'true' : 'false');
        b.setAttribute('aria-label', inList ? 'Saved to your enquiry. Tap to remove' : 'Save to my enquiry');
        var ht = b.querySelector('.vp-heart-t'); if (ht) ht.textContent = inList ? 'Saved to your enquiry' : 'Save to my enquiry';
      });
      var bar = root.querySelector('.vp-sheet-bar span');
      if (bar && !bar.parentNode.classList.contains('vp-bar-msg')) {
        var base = bar.getAttribute('data-base') || bar.textContent; bar.setAttribute('data-base', base);
        var moreN = others.filter(function (x) { return x.key !== meKey; }).length; bar.textContent = base; bar.setAttribute('data-label', base); if (moreN) bar.setAttribute('data-n', '+' + moreN); else bar.removeAttribute('data-n');
      }
    };
    addBtns.forEach(function (ab) { ab.addEventListener('click', function () {
      var me = curItem(); if (!me) return;
      var was = getList().some(function (x) { return x.key === me.key; });
      var l = getList().filter(function (x) { return x.key !== me.key; });
      // the heart is a switch: tap again to take them back out
      if (was && ab.classList.contains('vp-heart')) { setList(l); renderList(); addNotes.forEach(function (n) { n.hidden = true; }); return; }
      l.push(me); setList(l);
      renderList();
      if (ab.classList.contains('vp-heart')) { ab.classList.remove('vp-pop'); void ab.offsetWidth; ab.classList.add('vp-pop'); }
      var noteHtml = 'Added. Have a look at our other <a href="/musicians">musicians</a>, our <a href="/trad">bands</a> or <a href="/packages">packages</a>, then send everything in one enquiry. Your details are saved.';
      addNotes.forEach(function (n) { n.hidden = false; n.innerHTML = noteHtml; });
    }); });
    var addPk = root.querySelector('.vp-addpk-btn');
    if (addPk && soloPage) addPk.addEventListener('click', function (e) {
      e.preventDefault();
      var me = curItem();
      if (me) { var l = getList().filter(function (x) { return x.key !== me.key; }); l.push(me); setList(l); }
      location.href = '/packages?with=' + encodeURIComponent(m.slug);
    });
    window.addEventListener('pageshow', renderList); window.wd2RenderList = renderList;
    renderList();
    var form = root.querySelector('.vp-form'), status = form.querySelector('.vp-status'), sendBtn = form.querySelector('button[type=submit]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.className = 'vp-status'; status.textContent = '';
      if (m.packages && window.wd2PkCheck && !window.wd2PkCheck()) {
        status.className = 'vp-status vp-err'; status.textContent = 'Please confirm your budget for your solo musician first.';
        if (mobileQ.matches && aside.classList.contains('vp-open')) setSheet(false);
        return;
      }
      var missing = [];
      ['vp-fname', 'vp-lname', 'vp-email', 'vp-date', 'vp-time'].forEach(function (id) { var f = form.querySelector('#' + id); if (!f.value.trim()) missing.push(f); });
      var em = form.querySelector('#vp-email');
      if (missing.length) { status.className = 'vp-status vp-err'; status.textContent = 'Please fill in your name, email, event date and start time.'; missing[0].focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em.value.trim())) { status.className = 'vp-status vp-err'; status.textContent = 'Please check your email address.'; em.focus(); return; }
      if (!DATA.formAccessKey) { status.className = 'vp-status vp-err'; status.innerHTML = 'Online enquiries are not switched on yet. Please use our <a href="' + FALLBACK_ENQUIRY + '">enquiry form</a>.'; return; }
      var payload = { access_key: DATA.formAccessKey, page: location.href };
      Array.prototype.forEach.call(form.elements, function (f) { if (f.name && f.type !== 'checkbox') payload[f.name] = f.value.trim(); });
      // Email subject reads like "Aoife Byrne - J.R. Mahon's Enquiry"; the sender shows as the person's name.
      var fullName = payload['First name'] + ' ' + payload['Last name'];
      // Same subject for every enquiry from the same couple, so their emails land in one thread;
      // what they asked about goes in the body instead.
      var tidy = fullName.replace(/\s+/g, ' ').trim().toLowerCase().replace(/(^|[\s'-])([a-z])/g, function (a, b, c) { return b + c.toUpperCase(); });
      payload.subject = tidy + ' - Orcha Events Enquiry';
      // everything they added on other pages, plus this page
      var me = curItem(), all = getList().filter(function (x) { return !me || x.key !== me.key; });
      if (me) all.push(me);
      payload['Enquiry about'] = all.length ? all.map(function (x, i) { return (all.length > 1 ? (i + 1) + '. ' : '') + x.label; }).join('\n') : (m.subjectName || m.name);
      payload.from_name = fullName;
      payload.botcheck = form.querySelector('[name=botcheck]').checked;
      sendBtn.disabled = true; sendBtn.textContent = 'Sending…';
      fetch(FORM_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res.success) throw new Error(res.message || 'failed');
          setTimeout(fitSticky, 0);
          setList([]);
          // tell the Meta pixel a lead came in (for Instagram/Facebook ads)
          try { if (window.fbq) window.fbq('track', 'Lead', { content_name: m.subjectName || m.name, content_category: 'Music' }); } catch (x) {}
          form.innerHTML = '<div class="vp-done"><h2>Thanks, ' + esc(payload['First name']) + '</h2><p>We have your enquiry' + (all.length > 1 ? ' about ' + all.length + ' options' : ' about ' + (m.hideName ? 'your chosen musician' : esc(m.name))) + ' and will be in touch soon by email.</p>' + doneCheck(payload['Event date'], payload['email'] || payload['Email']) + '</div>';
        })
        .catch(function () {
          sendBtn.disabled = false; sendBtn.textContent = 'Send enquiry';
          status.className = 'vp-status vp-err';
          status.innerHTML = 'Your enquiry did not send. Please try again, or use our <a href="' + FALLBACK_ENQUIRY + '">enquiry form</a>.';
        });
    });

    // Videos: stream with hls.js where needed; the video only downloads once someone presses play.
    if (allVideos.length) {
      var setup = function () {
        allVideos.forEach(function (x, i) {
          var el = root.querySelector('video[data-v="' + i + '"]'), src = x.mp4 || (x.base || DATA.videoBase) + x.id + '/playlist.m3u8';
          if (!el || el.getAttribute('data-ready')) return;  // page re-drawn or already set up
          el.setAttribute('data-ready', '1');
          var wrap = el.parentNode, btn = wrap.querySelector('.vp-play');
          var crop = wrap.closest('.vp-crop');
          btn.addEventListener('click', function () {
            var pr = el.play(); if (pr && pr.catch) pr.catch(function () {});
            if (crop && (window.innerWidth || 1000) <= 760) vpFull(wrap, el, true);
          });
          if (crop) {
            el.addEventListener('play', function () { crop.classList.add('vp-open'); });
            var shut = function () { if (!document.fullscreenElement && !document.webkitFullscreenElement) { crop.classList.remove('vp-open'); el.pause(); } };
            document.addEventListener('fullscreenchange', shut); document.addEventListener('webkitfullscreenchange', shut);
            el.addEventListener('webkitendfullscreen', function () { crop.classList.remove('vp-open'); el.pause(); });
          }
          vpCtl(wrap, el);
          el.addEventListener('ended', function () { wrap.classList.remove('vp-playing'); });
          if (!x.mp4 && window.Hls && window.Hls.isSupported()) {
            var hls = new window.Hls({ autoStartLoad: false, abrEwmaDefaultEstimate: 6000000, capLevelToPlayerSize: false, maxBufferLength: 10, startFragPrefetch: true, testBandwidth: false });
            // Always start in the top quality (1080p), on phones too, instead of letting the phone pick the low 360p version first
            // Loading must only begin once the video's list of qualities has arrived and the starting quality is set;
            // starting earlier (e.g. a video already on screen when the page opens) left the player stuck.
            var parsed = false, wanted = false;
            hls.on(window.Hls.Events.MANIFEST_PARSED, function (ev, d) { hls.startLevel = vpStartLevel(d.levels || hls.levels); parsed = true; if (wanted) hls.startLoad(-1); });
            hls.on(window.Hls.Events.ERROR, function (ev, d) { if (!d.fatal) return; if (d.type === window.Hls.ErrorTypes.MEDIA_ERROR && !hls._rec) { hls._rec = 1; hls.recoverMediaError(); } else if (d.type === window.Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad(); });
            try { el.disableRemotePlayback = true; } catch (e) {}  // lets iPhones (iOS 17.1+) use this player rather than their own
            hls.loadSource(src); hls.attachMedia(el);
            // Start buffering the first few seconds as the video scrolls near the screen, so it plays straight away when tapped
            var started = false, kick = function () { if (!started) { started = true; wanted = true; if (parsed) hls.startLoad(-1); } };
            el.addEventListener('play', kick, { once: true });
            // Only start downloading the video when someone shows they want it (mouse moves over it, or a finger touches it),
            // not just because it is on screen: an HD video is several MB, and most visitors never press play on every one.
            ['pointerenter', 'pointerdown', 'touchstart', 'focusin'].forEach(function (ev) { (el.parentNode || el).addEventListener(ev, kick, { once: true, passive: true }); });
          } else { el.src = src; }
        });
      };
      if (window.Hls) setup();
      else { var s = document.createElement('script'); s.src = HLS_URL; s.onload = setup; s.onerror = setup; document.head.appendChild(s); }
    }
  }
})();

;(function(){if(document.getElementById('wd2-glass-musician-page'))return;var g=document.createElement('style');g.id='wd2-glass-musician-page';g.textContent='#musician-page:not([data-theme="light"]) .vp-btn:not(.vp-btn-ghost),#musician-page:not([data-theme="light"]) .vp-btn.vp-btn-ghost:hover,#musician-page:not([data-theme="light"]) .vp-play,#musician-page:not([data-theme="light"]) .vp-sheet-bar,#musician-page:not([data-theme="light"]) .vp-sheet-bar.vp-bar-msg,#musician-page:not([data-theme="light"]) .vp-pk-tag.vp-picked,#musician-page:not([data-theme="light"]) .vp-pk-pill.vp-picked,#musician-page:not([data-theme="light"]) .vp-pk-chip,#musician-page:not([data-theme="light"]) .vp-car-btn:hover,#musician-page:not([data-theme="light"]) .vp-here-tag,#musician-page:not([data-theme="light"]) .vp-pk-part.vp-on,#musician-page:not([data-theme="light"]) .vp-pk-day-t em,#musician-page:not([data-theme="light"]) .vp-pk-grand,#musician-page:not([data-theme="light"]) .vp-el-bub button:hover,#musician-page:not([data-theme="light"]) .vp-ctl .vp-c-pp{background:linear-gradient(135deg,rgba(240,253,160,.13),rgba(235,252,114,.04)),rgba(33,46,33,.35)!important;-webkit-backdrop-filter:blur(14px) saturate(160%);backdrop-filter:blur(14px) saturate(160%);border:1px solid rgba(240,253,160,.26)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),inset 0 -1px 0 rgba(0,0,0,.15),0 4px 14px rgba(0,0,0,.18)!important;color:#eef3dc!important}#musician-page:not([data-theme="light"]) .vp-btn:not(.vp-btn-ghost):hover,#musician-page:not([data-theme="light"]) .vp-play:hover,#musician-page:not([data-theme="light"]) .vp-sheet-bar:hover,#musician-page:not([data-theme="light"]) .vp-pk-chip:hover{background:linear-gradient(135deg,rgba(240,253,160,.22),rgba(235,252,114,.08)),rgba(33,46,33,.35)!important;border-color:rgba(240,253,160,.42)!important}#musician-page:not([data-theme="light"]) .vp-btn:not(.vp-btn-ghost) svg,#musician-page:not([data-theme="light"]) .vp-btn.vp-btn-ghost:hover svg,#musician-page:not([data-theme="light"]) .vp-play svg,#musician-page:not([data-theme="light"]) .vp-sheet-bar svg,#musician-page:not([data-theme="light"]) .vp-sheet-bar.vp-bar-msg svg,#musician-page:not([data-theme="light"]) .vp-pk-tag.vp-picked svg,#musician-page:not([data-theme="light"]) .vp-pk-pill.vp-picked svg,#musician-page:not([data-theme="light"]) .vp-pk-chip svg,#musician-page:not([data-theme="light"]) .vp-car-btn:hover svg,#musician-page:not([data-theme="light"]) .vp-here-tag svg,#musician-page:not([data-theme="light"]) .vp-pk-part.vp-on svg,#musician-page:not([data-theme="light"]) .vp-pk-day-t em svg,#musician-page:not([data-theme="light"]) .vp-pk-grand svg,#musician-page:not([data-theme="light"]) .vp-el-bub button:hover svg,#musician-page:not([data-theme="light"]) .vp-ctl .vp-c-pp svg{color:inherit!important}#musician-page:not([data-theme="light"]) .vp-pk-grand *{color:inherit}';document.head.appendChild(g);})();

;(function(){var add=function(r){(r||document).querySelectorAll('#musician-page .vp-vwrap,#musician-page .vp-os-t,#musician-page .vp-pm-vid').forEach(function(w){for(var i=0;i<w.children.length;i++)if(w.children[i].className==='vp-wm')return;var e=document.createElement('i');e.className='vp-wm';e.setAttribute('aria-hidden','true');e.style.animationDelay='0s';e.style.setProperty('--d',(Math.random()*8).toFixed(2)+'s');w.appendChild(e);});};var st=document.createElement('style');st.id='vp-wm-css';st.textContent='#musician-page{--vp-wm:url(data:image/png;base64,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)}#musician-page .vp-wm{position:absolute;right:10px;bottom:10px;width:30px;height:31px;z-index:4;pointer-events:none;background:var(--vp-wm) center/contain no-repeat;opacity:.9;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6));transition:bottom .3s ease}#musician-page .vp-wm:after{content:"";position:absolute;inset:0;-webkit-mask:var(--vp-wm) center/contain no-repeat;mask:var(--vp-wm) center/contain no-repeat;background:linear-gradient(115deg,transparent 34%,#ebfc72 50%,transparent 66%) 0 0/300% 100% no-repeat;filter:drop-shadow(0 0 3px rgba(235,252,114,.55));animation:vpWmShine 10s ease-in-out infinite}#musician-page .vp-os-t .vp-wm{width:20px;height:21px;right:7px;bottom:7px;z-index:2}#musician-page .vp-playing>.vp-wm{bottom:62px}#musician-page .vp-vwrap:fullscreen>.vp-wm{width:44px;height:46px;right:24px}@keyframes vpWmShine{0%{background-position:100% 0}25%,100%{background-position:0 0}}@media (prefers-reduced-motion:reduce){#musician-page .vp-wm:after{animation:none;opacity:0}}'+'#musician-page .vp-wm:after{animation-delay:var(--d,0s)}';document.head.appendChild(st);var t=0,go=function(){clearTimeout(t);t=setTimeout(add,60);};var mo=new MutationObserver(go);var hook=function(){var r=document.getElementById('musician-page');if(!r)return setTimeout(hook,300);add();mo.observe(r,{childList:true,subtree:true});};hook();})();
;(function(){var g=document.createElement('style');g.id='vp-mob-fix';g.textContent='#musician-page .vp-who-mini:empty{display:none!important}@media (max-width:640px){#musician-page .vp-video.vp-tall,#musician-page .vp-split.vp-split-tall .vp-video.vp-tall{max-width:min(230px,calc(58vh * 9 / 16))!important;margin-left:auto;margin-right:auto;justify-self:center}}';document.head.appendChild(g);})();
;(function(){var g=document.createElement('style');g.id='vp-pair-scroll-css';g.textContent='#musician-page .vp-pair-w{position:relative;min-width:0}#musician-page .vp-pair.vp-pair-scroll{display:grid;grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:calc((100% - 14px) / 2);overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}#musician-page .vp-pair.vp-pair-scroll::-webkit-scrollbar{display:none}#musician-page .vp-pair.vp-pair-scroll>.vp-video{scroll-snap-align:start;min-width:0}#musician-page .vp-pa{position:absolute;top:calc(50% - 30px);z-index:5;width:38px;height:38px;border-radius:50%;border:1px solid rgba(240,253,160,.26);background:linear-gradient(135deg,rgba(240,253,160,.13),rgba(235,252,114,.04)),rgba(33,46,33,.6);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#eef3dc;font-size:24px;line-height:1;cursor:pointer;display:grid;place-items:center;padding:0 0 3px;box-shadow:0 4px 14px rgba(0,0,0,.25);transition:opacity .2s}#musician-page .vp-pa-l{left:-12px}#musician-page .vp-pa-r{right:-12px}#musician-page .vp-pa:disabled{opacity:0;pointer-events:none}@media (max-width:760px){#musician-page .vp-pa-l{left:4px}#musician-page .vp-pa-r{right:4px}#musician-page .vp-pair.vp-pair-scroll{grid-auto-columns:calc((100% - 10px) / 2)}}';document.head.appendChild(g);var wire=function(){document.querySelectorAll('#musician-page .vp-pair-w').forEach(function(w){if(w.getAttribute('data-on'))return;w.setAttribute('data-on','1');var row=w.querySelector('.vp-pair-scroll'),l=w.querySelector('.vp-pa-l'),r=w.querySelector('.vp-pa-r');var upd=function(){var max=row.scrollWidth-row.clientWidth-2;l.disabled=row.scrollLeft<=2;r.disabled=row.scrollLeft>=max;};var step=function(d){var c=row.firstElementChild,wd=c?c.getBoundingClientRect().width+14:row.clientWidth/2;row.scrollBy({left:d*wd,behavior:'smooth'});};l.addEventListener('click',function(){step(-1);});r.addEventListener('click',function(){step(1);});row.addEventListener('scroll',upd,{passive:true});window.addEventListener('resize',upd);upd();});};var t=0,mo=new MutationObserver(function(){clearTimeout(t);t=setTimeout(wire,80);});var hook=function(){var r=document.getElementById('musician-page');if(!r)return setTimeout(hook,300);wire();mo.observe(r,{childList:true,subtree:true});};hook();})();
;(function(){var g=document.createElement('style');g.id='vp-glass-text-fix';g.textContent='#musician-page:not([data-theme="light"]) .vp-pk-pill.vp-picked span,#musician-page:not([data-theme="light"]) .vp-pk-pill.vp-picked small,#musician-page:not([data-theme="light"]) .vp-pk-part.vp-on span,#musician-page:not([data-theme="light"]) .vp-pk-part.vp-on small,#musician-page:not([data-theme="light"]) .vp-pk-chip b,#musician-page:not([data-theme="light"]) .vp-pk-chip span,#musician-page:not([data-theme="light"]) .vp-pk-tag.vp-picked span,#musician-page:not([data-theme="light"]) .vp-here-tag span,#musician-page:not([data-theme="light"]) .vp-pk-day-t em{color:rgba(238,243,220,.78)!important}#musician-page:not([data-theme="light"]) .vp-pk-pill.vp-picked,#musician-page:not([data-theme="light"]) .vp-pk-part.vp-on{border-color:rgba(235,252,114,.85)!important;background:linear-gradient(135deg,rgba(240,253,160,.24),rgba(235,252,114,.10)),rgba(33,46,33,.35)!important}';document.head.appendChild(g);})();
;(function(){var g=document.createElement('style');g.id='vp-heart-css';g.textContent='#musician-page .vp-add.vp-heart{display:inline-flex!important;align-items:center;gap:11px;margin:0!important;padding:0!important;width:auto!important;background:none!important;border:0!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border-radius:0!important;color:var(--vp-on-dark,#f4f3e8)!important;font:inherit;font-weight:600;font-size:15px;cursor:pointer;-webkit-tap-highlight-color:transparent}#musician-page .vp-add.vp-heart[disabled]{opacity:.5}#musician-page .vp-heart i{flex:none;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,rgba(240,253,160,.13),rgba(235,252,114,.04)),rgba(33,46,33,.45);-webkit-backdrop-filter:blur(14px) saturate(160%);backdrop-filter:blur(14px) saturate(160%);border:1px solid rgba(240,253,160,.3);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 4px 14px rgba(0,0,0,.2);transition:border-color .25s,background .25s,transform .2s}#musician-page .vp-heart svg{width:22px;height:22px;fill:none;stroke:#eef3dc;stroke-width:1.9;stroke-linejoin:round;transition:fill .25s,stroke .25s}#musician-page .vp-heart:hover i{border-color:rgba(240,253,160,.6);transform:scale(1.06)}#musician-page .vp-heart.vp-on i{border-color:#ebfc72;background:linear-gradient(135deg,rgba(240,253,160,.28),rgba(235,252,114,.12)),rgba(33,46,33,.45)}#musician-page .vp-heart.vp-on svg{fill:#ebfc72;stroke:#ebfc72}#musician-page .vp-heart.vp-pop svg{animation:vpHeartPop .5s cubic-bezier(.3,1.6,.5,1)}@keyframes vpHeartPop{0%{transform:scale(.6)}55%{transform:scale(1.3)}100%{transform:scale(1)}}#musician-page .vp-heart-hero{margin-left:-24px!important}#musician-page .vp-heart-form{margin-top:12px!important}#musician-page .vp-heart-form i{width:42px;height:42px}#musician-page[data-theme="light"] .vp-heart svg{stroke:#212e21}@media (prefers-reduced-motion:reduce){#musician-page .vp-heart.vp-pop svg{animation:none}}';document.head.appendChild(g);})();
;(function(){var g=document.createElement('style');g.id='vp-pk-total-css';g.textContent='#musician-page .vp-pk-total{display:grid!important;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px 28px;margin-top:10px;padding:20px 24px;border:1px solid var(--vp-line);border-radius:var(--vp-radius);background:var(--vp-surface)}#musician-page .vp-pk-total[hidden]{display:none!important}#musician-page .vp-pk-total .vp-pk-tname{font-family:var(--vp-body);font-size:17px;line-height:1.45;font-weight:600;letter-spacing:0;text-transform:none;color:var(--vp-on-dark)}#musician-page .vp-pk-total .vp-pk-tpart{font-weight:500}#musician-page .vp-pk-total .vp-pk-hours,#musician-page .vp-pk-total .vp-pk-hours.vp-pk-big{display:block;margin-top:6px;padding:0;border:0;border-radius:0;background:none;font-family:var(--vp-body);font-size:14px;font-weight:500;letter-spacing:.02em;text-transform:none;color:var(--vp-brass)}#musician-page .vp-pk-total strong{font-size:30px;white-space:nowrap;line-height:1}@media (max-width:640px){#musician-page .vp-pk-total{grid-template-columns:1fr;padding:16px 18px;gap:10px}#musician-page .vp-pk-total .vp-pk-tname{font-size:16px}#musician-page .vp-pk-total strong{font-size:26px}}';document.head.appendChild(g);})();

/* Computers: "Check availability" brings the booking form to the middle of the screen, a bit bigger, with the
   page dimmed behind it. Close with the X, the Escape key, or a click on the dimmed page. Phones keep their slide-up sheet. */
;(function () {
  var st = document.createElement('style'); st.id = 'vp-modal-css'; st.textContent = '@media (min-width:1001px){#musician-page .vp-aside.vp-modal{position:fixed!important;inset:0!important;top:0!important;z-index:99990;display:grid;place-items:center;padding:24px;opacity:1!important;visibility:visible!important;pointer-events:auto!important}#musician-page .vp-aside.vp-modal:before{content:"";position:fixed;inset:0;background:rgba(6,12,6,.74);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);animation:vpDimIn .3s ease}#musician-page .vp-aside.vp-modal .vp-sheet{position:relative;width:min(620px,100%);animation:vpModalIn .38s cubic-bezier(.2,.8,.2,1)}#musician-page .vp-aside.vp-modal .vp-form{max-height:calc((100vh - 48px) / 1.08);overflow-y:auto;padding:30px 32px 28px;gap:12px;zoom:1.08;box-shadow:0 30px 80px rgba(0,0,0,.55);border-color:rgba(240,253,160,.3)}#musician-page .vp-aside.vp-modal .vp-form h2{font-size:30px;padding-right:44px}#musician-page .vp-modal-x{display:none}#musician-page .vp-aside.vp-modal .vp-modal-x{display:grid;place-items:center;position:absolute;top:14px;right:14px;z-index:3;width:40px;height:40px;padding:0;border-radius:50%;border:1px solid rgba(240,253,160,.3);background:rgba(33,46,33,.6);color:#f4f3e8;font-size:22px;line-height:1;cursor:pointer;transition:border-color .2s,transform .2s}#musician-page .vp-aside.vp-modal .vp-modal-x:hover{border-color:#ebfc72;transform:scale(1.06)}}@media (max-width:1000px){#musician-page .vp-modal-x{display:none!important}}html.vp-modal-on #header,html.vp-modal-on header#header,html.vp-modal-on .grb,html.vp-modal-on #wd2-float{opacity:0!important;pointer-events:none!important;transition:opacity .2s}@keyframes vpDimIn{from{opacity:0}to{opacity:1}}@keyframes vpModalIn{from{opacity:0;transform:translateY(18px) scale(.94)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){#musician-page .vp-aside.vp-modal .vp-sheet,#musician-page .vp-aside.vp-modal:before{animation:none}}'; document.head.appendChild(st);
  var wide = function () { return window.matchMedia('(min-width:1001px)').matches; };
  var get = function () { return document.querySelector('#musician-page .vp-aside'); };
  var prevOverflow = null;
  window.wd2FormModal = function (open) {
    var a = get(); if (!a) return;
    if (open && !wide()) return;
    var sheet = a.querySelector('.vp-sheet');
    if (open && sheet && !sheet.querySelector('.vp-modal-x')) {
      var x = document.createElement('button'); x.type = 'button'; x.className = 'vp-modal-x'; x.setAttribute('aria-label', 'Close the form'); x.textContent = '×';
      x.addEventListener('click', function () { window.wd2FormModal(false); });
      sheet.appendChild(x);
    }
    var was = a.classList.contains('vp-modal');
    a.classList.toggle('vp-modal', !!open);
    document.documentElement.classList.toggle('vp-modal-on', !!open);
    if (open && !was) { prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; var f = a.querySelector('.vp-form'); if (f) f.scrollTop = 0; }
    if (!open && was) { document.documentElement.style.overflow = prevOverflow || ''; }
  };
  document.addEventListener('click', function (e) {
    var a = get(); if (!a || !a.classList.contains('vp-modal')) return;
    if (e.target === a) window.wd2FormModal(false);  // a click on the dimmed page, not on the form
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var a = get(); if (a && a.classList.contains('vp-modal')) window.wd2FormModal(false); } });
  window.addEventListener('resize', function () { var a = get(); if (a && a.classList.contains('vp-modal') && !wide()) window.wd2FormModal(false); });
})();
;(function(){var g=document.createElement('style');g.id='vp-lineup-mob-css';g.textContent='@media (max-width:640px){#musician-page .vp-build>.vp-lineups:not(.vp-whens):not(.vp-extras){display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:10px!important}#musician-page .vp-build>.vp-lineups:not(.vp-whens):not(.vp-extras)>.vp-lineup:not(.vp-has-img){padding:12px 14px!important;gap:3px!important;min-height:0!important;border-radius:14px}#musician-page .vp-build>.vp-lineups:not(.vp-whens):not(.vp-extras)>.vp-lineup:not(.vp-has-img) strong{font-size:19px!important;line-height:1.15}#musician-page .vp-build>.vp-lineups:not(.vp-whens):not(.vp-extras)>.vp-lineup:not(.vp-has-img) span{font-size:12.5px!important;line-height:1.35}#musician-page .vp-build h2{margin-bottom:12px!important}}';document.head.appendChild(g);})();
