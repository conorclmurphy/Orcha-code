/* Orcha Events musicians grid (Solo Musicians page and Ceremony & Reception page)
   Usage in a Squarespace Code block:
     <div id="musicians-list"></div>                          (Solo Musicians, /musicians)
     <div id="musicians-list" data-event="ceremony"></div>    (Ceremony & Reception, /ceremony-musicians)
     <script>
     fetch('https://raw.githubusercontent.com/conorclmurphy/Orcha-code/main/musicians-list.js', {cache: 'no-cache'})
       .then(function (r) { return r.text(); })
       .then(function (t) { var s = document.createElement('script'); s.textContent = t; document.body.appendChild(s); });
     </script>
   Musicians come from musicians.json, so new musicians appear here automatically.
   Photos are loaded at card size (not the full original), so the page stays fast. */
(function () {
  var DATA_URL = 'https://raw.githubusercontent.com/conorclmurphy/Orcha-code/main/musicians-orcha.json';
  var root = document.getElementById('musicians-list');
  if (!root) return;
  var only = root.getAttribute('data-event') || '';  // "ceremony" on the Ceremony & Reception page
  var BG = '#212e21', SURFACE = '#2c3b2c';        // same dark grey-green as the musician profile pages

  // Keep the site's photo-link script from turning this whole block into one link
  for (var blk = root; blk && blk !== document.body; blk = blk.parentElement) {
    if (blk.classList && blk.classList.contains('sqs-block')) { blk.wd2Wired = true; break; }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  if (!document.getElementById('vp-fonts')) {
    var f = document.createElement('link');
    f.id = 'vp-fonts'; f.rel = 'stylesheet';
    f.href = 'https://fonts.googleapis.com/css2?family=Sansita:wght@400;700&family=Nunito+Sans:wght@400;600;700&display=swap';
    document.head.appendChild(f);
  }
  var st = document.createElement('style');
  st.textContent = [
    '#musicians-list{--c-bg:#212e21;--c-surface:#2c3b2c;--c-line:#3d503d;--c-ink:#f4f3e8;--c-muted:#c4c3b2;--c-cyan:#ff7d66;background:var(--c-bg);color:var(--c-ink);font-family:"Nunito Sans",Arial,sans-serif;padding:4px clamp(12px,2.5vw,32px) 56px}',
    '#musicians-list *{box-sizing:border-box}',
    '#musicians-list .ml-wrap{max-width:1600px;margin:0 auto}',
    '#musicians-list .ml-eye{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--c-cyan);margin:0 0 8px}',
    '#musicians-list h1{font-family:"Sansita",Georgia,serif;font-weight:400;font-size:clamp(30px,4.4vw,48px);line-height:1.08;margin:0;color:var(--c-cyan)}',
    '#musicians-list .ml-from{display:inline-flex;align-items:baseline;gap:8px;margin:0;padding:0;color:var(--c-cyan)}',
    '#musicians-list .ml-from span{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--c-cyan);opacity:.8}',
    '#musicians-list .ml-from strong{font-family:"Sansita",Georgia,serif;font-weight:400;font-size:28px;line-height:1}',
    '#musicians-list .ml-hero{position:relative;z-index:0;display:flex;align-items:flex-end;min-height:min(62vh,540px);margin:-4px 0 18px;overflow:hidden;background:#212e21;border-bottom:1px solid rgba(244,243,232,.22)}',
    '#musicians-list .ml-hero>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;max-width:none}',
    '#musicians-list .ml-hero:before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,.82) 0%,rgba(0,0,0,.6) 45%,rgba(0,0,0,.35) 100%),linear-gradient(180deg,rgba(0,0,0,.6) 0%,rgba(0,0,0,.25) 35%,rgba(0,0,0,.75) 100%)}',
    '#musicians-list .ml-hero-in{position:relative;z-index:2;width:100%;padding:48px max(16px,4vw) 40px}',
    '#musicians-list .ml-hero .ml-eye{font-size:12px;letter-spacing:.18em;font-weight:500;color:var(--c-ink);margin:0}',
    '#musicians-list .ml-hero h1{font-size:clamp(40px,7vw,76px);line-height:1.02;margin:10px 0 14px;color:var(--c-ink)}',
    '#musicians-list .ml-hero p.ml-lead{margin:0;max-width:560px;font-size:17px;line-height:1.55;color:rgba(244,243,232,.88);text-shadow:0 1px 8px rgba(0,0,0,.55)}',
    '#musicians-list .ml-tabs{display:flex;gap:10px;max-width:1600px;margin:0 auto 26px}',
    '#musicians-list .ml-tab{flex:1 1 0;min-width:0;display:grid;gap:2px;text-decoration:none!important;padding:14px 20px;border-radius:14px;border:1.5px solid rgba(244,243,232,.18);background:rgba(244,243,232,.04);color:var(--c-ink)!important;transition:border-color .2s,background .2s,transform .2s}',
    '#musicians-list .ml-tab strong{font-family:"Sansita",Georgia,serif;font-weight:400;font-size:21px;line-height:1.2}',
    '#musicians-list .ml-tab span{font-size:13.5px;color:var(--c-muted)}',
    '#musicians-list .ml-tab:hover{border-color:var(--c-cyan);transform:translateY(-2px)}',
    '#musicians-list .ml-tab.ml-tab-on{border-color:var(--c-cyan);background:rgba(255,125,102,.12)}',
    '#musicians-list .ml-tab.ml-tab-on span{color:var(--c-cyan)}',
    '#musicians-list.ml-anim .ml-tabs{animation:mlRise .7s cubic-bezier(.2,.7,.2,1) .2s both}',
    '@media (max-width:700px){#musicians-list .ml-tabs{gap:8px;margin-bottom:18px}#musicians-list .ml-tab{padding:10px 12px}#musicians-list .ml-tab strong{font-size:15.5px}#musicians-list .ml-tab span{font-size:11.5px;line-height:1.3}}',
    '#musicians-list .ml-top h2{font-family:"Sansita",Georgia,serif;font-weight:400;font-size:clamp(22px,2.6vw,30px);line-height:1.1;margin:0;color:var(--c-cyan)}',
    '@media (max-width:700px){#musicians-list .ml-hero{min-height:330px;margin-bottom:12px}#musicians-list .ml-hero-in{padding-top:24px;padding-bottom:22px}#musicians-list .ml-hero h1{font-size:40px;margin-bottom:10px}#musicians-list .ml-hero p.ml-lead{font-size:14.5px}}',
    // Movement: cards rise in one after another as they scroll into view, lift on hover, and the banner settles in
    '#musicians-list.ml-anim .ml-card .ml-img{opacity:0;transform:translateY(26px) scale(.96)}',
    '#musicians-list.ml-anim .ml-card.ml-in .ml-img{opacity:1;transform:none;transition:opacity .6s ease var(--d,0ms),transform .7s cubic-bezier(.2,.7,.2,1) var(--d,0ms),box-shadow .25s}',
    '#musicians-list.ml-anim .ml-card .ml-tags{opacity:0;transform:translateY(-6px)}',
    '#musicians-list.ml-anim .ml-card.ml-in .ml-tags{opacity:1;transform:none;transition:opacity .45s ease calc(var(--d,0ms) + 280ms),transform .45s ease calc(var(--d,0ms) + 280ms)}',
    '@media (hover:hover){#musicians-list.ml-anim .ml-card.ml-in:hover .ml-img{transform:translateY(-7px);transition:transform .3s cubic-bezier(.2,.7,.2,1),box-shadow .25s}#musicians-list.ml-anim .ml-card:hover .ml-img img:not(.ml-wm){transform:scale(1.07)}#musicians-list .ml-card:hover .ml-more{transform:translateX(5px)}#musicians-list.ml-anim .ml-card:hover img.ml-wm{transform:scale(1.12) rotate(-4deg)!important}}',
    '#musicians-list .ml-more{transition:transform .3s ease,color .2s}',
    '#musicians-list img.ml-wm{transition:transform .35s ease}',
    '#musicians-list .ml-card:active .ml-img{transform:scale(.98)!important;transition:transform .12s!important}',
    '#musicians-list.ml-anim .ml-hero>img{animation:mlSettle 1.8s cubic-bezier(.2,.7,.2,1) both}',
    '#musicians-list.ml-anim .ml-hero-in>*{animation:mlRise .7s cubic-bezier(.2,.7,.2,1) both}',
    '#musicians-list.ml-anim .ml-hero-in>:nth-child(2){animation-delay:.12s}#musicians-list.ml-anim .ml-hero-in>:nth-child(3){animation-delay:.24s}',
    '#musicians-list.ml-anim .ml-top{animation:mlRise .7s cubic-bezier(.2,.7,.2,1) .3s both}',
    '#musicians-list .ml-chip{transition:background .2s,border-color .2s,color .2s,transform .15s}#musicians-list .ml-chip:active{transform:scale(.94)}',
    '@keyframes mlSettle{from{transform:scale(1.12);opacity:0}to{transform:none;opacity:1}}',
    '@keyframes mlRise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}',
    '#musicians-list .ml-top{display:flex;flex-wrap:wrap;align-items:center;gap:12px 22px;margin:0 0 22px}',
    '#musicians-list .ml-head{flex:1 1 420px;min-width:0}',
    '#musicians-list .ml-intro{margin:8px 0 0;max-width:720px;font-size:15px;line-height:1.55;color:var(--c-muted)}',
    '#musicians-list .ml-top{align-items:flex-end}',
    '#musicians-list .ml-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 0 auto;justify-content:flex-end}',
    '#musicians-list .ml-chip{font:inherit;font-size:13px;cursor:pointer;padding:6px 13px;border-radius:999px;color:#f4f3e8;background:rgba(244,243,232,.08);-webkit-backdrop-filter:blur(12px) saturate(140%);backdrop-filter:blur(12px) saturate(140%);border:1px solid rgba(244,243,232,.28);box-shadow:inset 0 1px 0 rgba(255,255,255,.12);transition:background .2s,border-color .2s,color .2s}',
    '#musicians-list .ml-chip:hover{background:rgba(244,243,232,.16)}',
    '#musicians-list .ml-chip.on{background:#ff7d66;border-color:#ff7d66;color:#212e21;font-weight:600;box-shadow:0 0 0 3px rgba(255,125,102,.25)}',
    '#musicians-list .ml-chip.on:before{content:"\\2713";margin-right:7px;font-weight:700}',
    '#musicians-list .ml-chip{font-size:15px;padding:9px 17px}',
    '#musicians-list .ml-pick{display:flex;flex-direction:column;align-items:flex-end;gap:8px;margin-left:auto}',
    '#musicians-list .ml-ask{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--c-muted)}',
    '#musicians-list .ml-count{margin:8px 0 0;font-size:15px;color:var(--c-muted)}#musicians-list .ml-count strong{color:var(--c-ink);font-weight:600}',
    '#musicians-list .ml-tag{transition:background .25s,color .25s,border-color .25s}',
    '#musicians-list .ml-tag.ml-hit{background:#ff7d66;border-color:#ff7d66;color:#212e21;font-weight:600;-webkit-backdrop-filter:none;backdrop-filter:none}',
    '@media (max-width:700px){#musicians-list .ml-pick{align-items:flex-start;margin-left:0;width:100%}#musicians-list .ml-chip{font-size:14px;padding:8px 14px}#musicians-list .ml-count{font-size:13.5px;margin-top:4px}}',
    '#musicians-list .ml-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:26px 18px}',
    '#musicians-list .ml-card,#musicians-list .ml-card.wd2-hover,#musicians-list .ml-card.wd2-hover:hover{display:grid;gap:8px;text-decoration:none!important;color:var(--c-ink)!important;box-shadow:none!important;transform:none!important;border-radius:0!important;overflow:visible!important}',
    '#musicians-list .ml-card[hidden]{display:none}',
    '#musicians-list .ml-img{position:relative;aspect-ratio:3/4;border-radius:16px;overflow:hidden;background:var(--c-line);transition:box-shadow .25s}',
    '#musicians-list .ml-img img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s}',
    '#musicians-list .ml-img:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 55%,rgba(0,0,0,.75) 100%)}',
    '#musicians-list .ml-card:hover .ml-img{box-shadow:0 0 0 3px var(--c-cyan),0 12px 30px rgba(0,0,0,.35)}',
    '#musicians-list .ml-card:hover .ml-img img{transform:scale(1.04)}',
    '#musicians-list .ml-name{position:absolute;left:14px;bottom:11px;z-index:1;font-family:"Sansita",Georgia,serif;font-size:24px;color:#f4f3e8}',
    '#musicians-list img.ml-wm{position:absolute;inset:auto 12px 12px auto;width:30px;height:auto;object-fit:contain;z-index:2;opacity:.85;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6));pointer-events:none;transform:none!important}',
    '#musicians-list .ml-xc img.ml-wm{inset:auto 14px 14px auto;width:30px;height:auto}',
    '#musicians-list .ml-tags{position:absolute;top:9px;left:9px;right:9px;z-index:1;display:flex;flex-wrap:wrap;gap:4px}',
    '#musicians-list .ml-tag{font-size:10.5px;line-height:1;padding:4px 7px;border-radius:999px;color:#f4f3e8;background:rgba(0,0,0,.35);-webkit-backdrop-filter:blur(8px) saturate(140%);backdrop-filter:blur(8px) saturate(140%);border:1px solid rgba(244,243,232,.3)}',
    '#musicians-list .ml-more{position:absolute;right:50px;bottom:12px;z-index:1;font-size:10px;letter-spacing:.04em;color:rgba(244,243,232,.8)}',
    '#musicians-list .ml-card:hover .ml-more{color:#ff7d66}',
    '#musicians-list .ml-about{margin-top:28px;border:1px solid var(--c-line);border-radius:14px;background:rgba(244,243,232,.04)}',
    '#musicians-list .ml-about summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;font-size:15px;font-weight:600;color:var(--c-ink)}',
    '#musicians-list .ml-about summary::-webkit-details-marker{display:none}',
    '#musicians-list .ml-about summary:after{content:"+";font-size:20px;line-height:1;color:var(--c-cyan);transition:transform .25s}',
    '#musicians-list .ml-about[open] summary:after{transform:rotate(45deg)}',
    '#musicians-list .ml-about p{margin:0;padding:0 16px 14px;font-size:14.5px;line-height:1.6;color:var(--c-muted)}',
    '#musicians-list .ml-more3{margin-top:44px}',
    '#musicians-list .ml-more3 h2{font-family:"Sansita",Georgia,serif;font-weight:400;font-size:clamp(22px,2.6vw,30px);margin:0 0 16px;color:var(--c-ink)}',
    '#musicians-list .ml-x{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}#musicians-list .ml-more3>.ml-x{grid-template-columns:repeat(4,minmax(0,1fr))}@media (max-width:1100px){#musicians-list .ml-more3>.ml-x{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:760px){#musicians-list .ml-more3>.ml-x{grid-template-columns:1fr}}',
    '#musicians-list .ml-xc{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:260px;padding:20px;border-radius:18px;overflow:hidden;text-decoration:none!important;color:#f4f3e8!important;font:inherit;text-align:left;cursor:pointer;border:1px solid rgba(244,243,232,.14);background:#212e21;transition:box-shadow .25s,transform .25s}',
    '#musicians-list .ml-xc:hover{box-shadow:0 0 0 3px #ff7d66,0 12px 30px rgba(0,0,0,.35);transform:translateY(-2px)}',
    '#musicians-list .ml-xc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .5s}',
    '#musicians-list .ml-xc:hover img{transform:scale(1.04)}',
    '#musicians-list .ml-xc:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(0,0,0,.85) 100%)}',
    '#musicians-list .ml-xc>span{position:relative;z-index:1;display:block}',
    '#musicians-list .ml-xe{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#ff7d66;margin-bottom:4px}',
    '#musicians-list .ml-xt{font-family:"Sansita",Georgia,serif;font-size:26px;line-height:1.1}',
    '#musicians-list .ml-xs{font-size:13.5px;color:rgba(244,243,232,.8);margin-top:4px}',
    '#musicians-list .ml-xk{display:grid;gap:6px;align-content:start;text-align:left;font:inherit;color:#f4f3e8!important;background:none;border:0;padding:0;cursor:pointer;text-decoration:none!important}',
    '#musicians-list .ml-xi{position:relative;display:block;aspect-ratio:4/3;border-radius:16px;overflow:hidden;background:#212e21;transition:box-shadow .25s}',
    '#musicians-list .ml-xi img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s}',
    '#musicians-list .ml-xk:hover .ml-xi{box-shadow:0 0 0 3px #ff7d66,0 8px 24px rgba(0,0,0,.35)}',
    '#musicians-list .ml-xk:hover .ml-xi img:not(.ml-wm){transform:scale(1.04)}',
    '#musicians-list .ml-xk strong{font-family:"Sansita",Georgia,serif;font-weight:400;font-size:24px;line-height:1.2;margin-top:8px}',
    '#musicians-list .ml-xp{font-size:15px;color:var(--c-muted)}',
    '#musicians-list .ml-xi img.ml-wm{inset:auto 12px 12px auto;width:30px;height:auto}',
    '#musicians-list .ml-more3 .ml-xg{min-height:0;aspect-ratio:4/3;align-self:start}',
    '#musicians-list .ml-xg{background:rgba(244,243,232,.08);-webkit-backdrop-filter:blur(14px) saturate(140%);backdrop-filter:blur(14px) saturate(140%);border-color:rgba(244,243,232,.28);justify-content:center}',
    '#musicians-list .ml-xg:after{display:none}',
    '#musicians-list .ml-xb{align-self:flex-start;display:inline-flex;gap:6px;align-items:center;margin-top:14px;padding:9px 20px;border-radius:999px;background:#ff7d66;color:#212e21;font-weight:600;font-size:14px;animation:mlBounce 2.6s ease-in-out infinite}',
    '@keyframes mlBounce{0%,60%,100%{transform:translateY(0)}70%{transform:translateY(-5px)}80%{transform:translateY(0)}88%{transform:translateY(-2px)}}',
    '@media (prefers-reduced-motion:reduce){#musicians-list .ml-xb{animation:none}}',
    '#musicians-list .ml-pop{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.82);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:20px}',
    '#musicians-list .ml-pop[hidden]{display:none}',
    '#musicians-list .ml-pop-in{width:100%;max-width:980px;text-align:center}',
    '#musicians-list .ml-pop h3{font-family:"Sansita",Georgia,serif;font-weight:400;font-size:clamp(26px,3.4vw,38px);margin:0 0 6px;color:#f4f3e8}',
    '#musicians-list .ml-pop p{margin:0 0 20px;color:rgba(244,243,232,.8)}',
    '#musicians-list .ml-pop .ml-x{text-align:left}',
    '#musicians-list .ml-pop-x{position:absolute;top:16px;right:18px;width:42px;height:42px;border-radius:50%;border:0;background:rgba(244,243,232,.12);color:#f4f3e8;font-size:24px;cursor:pointer}',
    '@media (max-width:760px){#musicians-list .ml-x{grid-template-columns:1fr;gap:12px}#musicians-list .ml-xc{min-height:170px}#musicians-list .ml-xg{min-height:0}#musicians-list .ml-pop .ml-xc{min-height:120px}#musicians-list .ml-xt{font-size:22px}}',
    '@media (max-width:1000px){#musicians-list .ml-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}',
    '@media (max-width:700px){#musicians-list{padding-top:0}#musicians-list .ml-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 12px}#musicians-list .ml-name{font-size:19px;bottom:9px;left:11px}#musicians-list .ml-img img.ml-wm{width:24px;inset:auto 9px 9px auto}#musicians-list .ml-more{display:none}#musicians-list .ml-tag{font-size:9.5px;padding:3px 6px}#musicians-list .ml-tags{top:7px;left:7px;right:7px;gap:3px}#musicians-list .ml-top{gap:10px 14px;margin-bottom:14px}#musicians-list .ml-from strong{font-size:23px}#musicians-list .ml-from span{font-size:11.5px}#musicians-list .ml-chips{margin:0;justify-content:flex-start;width:100%}#musicians-list .ml-intro{font-size:13.5px;margin-top:6px}}'
  ].join('');
  document.head.appendChild(st);

  // Same photos, crop points and order as the original /musicians grid.
  // Musicians not listed here still appear (after these), using their profile photo.
  var LIST_PHOTOS = {
    lee: ['b1d790f4-10b1-49e6-8a3f-d0954b2f1279/0311.jpg', '56% 34%'],
    mathew: ['7f6fbbd3-9308-4647-9a18-d1527e8013a7/2539bfd9-d4db-4962-b79d-9dd152ae4956.jpg', '50% 50%'],
    conorc: ['fed5839c-74d5-4278-951e-aa553f73d566/75d322ea-b351-4ce0-92ed-a0d32b85adfa.jpeg', '57% 32%'],
    josh: ['4e446b89-d89b-4969-85d7-4aa409a8fd4f/%F0%9F%93%B8+%40classytrebor+%23music+%23explorepage+%23foryou+%23jqmusic.jpg', '50% 50%'],
    conort: ['f31ae8b7-63ec-4fd3-aed6-a5e726ad9a41/IMG_0023.jpeg', '50% 50%'],
    cathal: ['bf3659bf-44dc-46c9-be99-e1f9363c15c0/image00002.jpg', '30% 46%'],
    craig: ['8039f4a9-6f54-45a8-82a0-acfdc307e41d/e62b1481-6b94-4eec-9d3b-fe878f830d69.png', '0% 67%'],
    karl: ['fc1cc265-3a0e-4cd8-a1a1-bb0402957f35/copy_E566B8C9-484D-45D3-BE09-3864F0978D28.JPEG', '50% 50%'],
    emmett: ['054bee54-e90c-4a94-af76-a20731daa6c4/c8d73e3d-736f-455c-9022-a15527a6d0dd.jpg', '50% 50%'],
    pauric: ['3979008e-db26-424d-8d96-cf31dd9a98ac/WhatsApp+Image+2026-06-02+at+21.59.01.jpg', '31% 68%'],
    phil: ['2135872b-f92c-431c-8435-81225d5fb05c/A66F302B-E872-4BA5-94C3-7CA3ED1B7BA6.JPG', '9% 14%'],
    cian: ['fafe5387-96fe-4348-b492-b14472244729/Cian+Morrin+Photo.jpeg', '50% 50%'],
    james: ['3ece3c6f-4934-4054-8f70-b7eed1dfe7c2/1c21f9d0-4dfe-42c6-979a-a7682324140b.png', '50% 50%'],
    paddy: ['027205ec-38d3-4b68-87b2-8af1fc1b2bfe/IMG_5893.png', '50% 50%'],
    andrew: ['5a74b1f4-88b4-4ac1-b385-dc9f339e8bc5/The+Waterfront+Hall+on+Friday+night+supporting+Bonnie+Tyler.+Surreal+experience+to+say+the+least.jpg', '50% 50%']
  };
  var ORDER_SLUGS = Object.keys(LIST_PHOTOS);
  var H1 = only === 'ceremony' ? 'Ceremony & Drinks Reception' : 'Solo Musicians';
  var EYE = 'Orcha Events \u00B7 Live musicians across Ireland';
  var LEAD = 'Hand-picked singer-guitarists for corporate events, private parties and celebrations. Watch their videos, then check who\u2019s free on your date.';
  // Wide photo behind the heading, darkened so the text reads
  var HERO = only === 'ceremony'
    ? ['0a59b978-2181-4711-b4a2-2fc6cb3515cf/musician-t-orlaith-2.jpg', '80% 40%']
    : ['f31ae8b7-63ec-4fd3-aed6-a5e726ad9a41/IMG_0023.jpeg', '58% 6%'];
  var ABOUT = only === 'ceremony' ? 'About our ceremony musicians' : 'About our musicians';
  var INTRO = 'Find live musicians for corporate events, private parties and celebrations, in Dublin and across Ireland. Browse performer profiles, then tell Orcha Events your date, venue and what you have in mind. We’ll check availability and help you find suitable options.';
  var WM = '<img class="ml-wm" src="data:image/png;base64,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" alt="" aria-hidden="true">';  // small Orcha Events logo
  var IMG = 'https://images.squarespace-cdn.com/content/v1/68e3e2b74d7ab5214f499b88/';
  var IMG = 'https://images.squarespace-cdn.com/content/v1/68e3e2b74d7ab5214f499b88/';
  var VENUES_URL = 'https://raw.githubusercontent.com/conorclmurphy/Orcha-code/main/venues-orcha.json';
  var DJ_IMG = '94137cf3-c61b-4326-9a8a-4cd0fc2344de/3.jpg'; // same photo as the DJ card on the home page
  var DJS = [ // the same three options as the home page DJ pop-up
    ["DJ's", '/djs', IMG + '1790699637462-NX43EIAYBZJ73ZH5245J/unsplash-image-ttv1pX6tk7o.jpg?format=750w'],
    ['DJ & Sax', '/djsax', IMG + 'cca93cb1-94fe-4860-a650-152bf3cd2039/sax+dj%281%29.jpg?format=750w'],
    ['Karaoke', '/karaoke', IMG + '1790699848604-H16VA8BSP7PD0RD8C0KQ/unsplash-image-6_1tYvLLZqo.jpg?format=750w']
  ];

  var OIMG = 'https://images.squarespace-cdn.com/content/v1/6a731d922765f009f402b3fd/';  // photos stored on the Orcha site
  var BANDS_IMG = IMG + '0f16f2b1-d018-4881-9200-3d4fccb2bbd9/780dba9a-26a9-4f8b-9bbd-9b30d045d6d2.JPG?format=750w';
  var BANDS = [
    ['Modern Trad Band', '/trad', BANDS_IMG],
    ['Jazz Band', '/jazz', OIMG + '1790357190913-GUWDC1C99LY0HFU40NJD/unsplash-image-dBWvUqBoOU8.jpg?format=750w'],
    ['Show Band', '/showband', OIMG + '1789614005659-BZNJFI0ZP9S01FK68GO6/unsplash-image-Cknyec2RnrE.jpg?format=750w']
  ];

  function render(D) {
    window.wd2MlData = D;  // the card hearts read names and photos from this
    var L = D.eventLabels || {}, ORDER = ['ceremony', 'day2', 'afterdinner'];
    var list = D.musicians.filter(function (o) { return o.live && o.url && o.listed !== false && o.photo && o.events; });
    var rank = function (o) { var i = ORDER_SLUGS.indexOf(o.slug); return i === -1 ? 999 : i; };
    list.sort(function (a, b) { return rank(a) - rank(b); });
    if (only === 'ceremony' && D.ceremonyList) {
      // Ceremony & Reception page: only the hand-picked musicians, in the hand-picked order
      var CL = D.ceremonyList;
      list = list.filter(function (o) { return CL.indexOf(o.slug) !== -1; });
      list.sort(function (a, b) { return CL.indexOf(a.slug) - CL.indexOf(b.slug); });
    } else if (only) {
      list = list.filter(function (o) { return o.events.indexOf(only) !== -1; });
    }
    // The two big tabs under the banner (same idea as DJ / DJ & Sax / Karaoke): each is its own page
    var TABS = [['After Dinner | Day 2', 'Lively sets to get the party going', '/musicians', !only], ['Ceremony | Reception', 'Music for the aisle and the drinks reception', '/ceremony-musicians', only === 'ceremony']];
    var SHARPER = { cathal: 1500, alan: 1500 }; // wide photos cropped into tall cards, so they need the bigger version
    var size = 500; // card-sized photos (about 1.4MB for the whole page, instead of 8MB+)
    var DJC = D.djCard || {}; // same DJ card as on the musician pages
    var filters = [['all', 'Either'], ['day2', L.day2 || 'Day 2'], ['afterdinner', L.afterdinner || 'After dinner']];
    if (only) filters = [['all', 'All'], ['later', 'Also plays Day 2 & after dinner'], ['duo', 'Duo']];
    var h = '<header class="ml-hero"><img src="' + IMG + HERO[0] + '?format=2500w" alt="Solo musician performing live at an event in Ireland" style="object-position:' + HERO[1] + '" fetchpriority="high">'
      + '<div class="ml-hero-in"><p class="ml-eye">' + esc(EYE) + '</p><h1>' + esc(H1) + '</h1><p class="ml-lead">' + esc(LEAD) + '</p></div></header>'
      + ''
      + '<div class="ml-wrap"><div class="ml-top"><div class="ml-head"><h2>Pick your musician</h2><p class="ml-count" aria-live="polite"></p></div>'
      + (only ? '<div class="ml-pick"><span class="ml-ask">Show</span>'
      + '<div class="ml-chips">' + filters.map(function (f, i) { return '<button type="button" class="ml-chip' + (i ? '' : ' on') + '" data-f="' + f[0] + '" aria-pressed="' + (i ? 'false' : 'true') + '">' + esc(f[1]) + '</button>'; }).join('') + '</div></div>' : '') + '</div><div class="ml-grid">';
    list.forEach(function (o, i) {
      var lp = LIST_PHOTOS[o.slug];
      var ev = ORDER.filter(function (e) { return o.events.indexOf(e) !== -1; });
      // Day 2 and after dinner are one offer now: everyone who plays one plays both
      var tags = only && (ev.indexOf('day2') !== -1 || ev.indexOf('afterdinner') !== -1) ? [['later', 'Day 2 & after dinner']] : [];
      if (only && o.duo) tags.push(['duo', 'Duo']);
      if (only === 'ceremony') tags.unshift(['ceremony', 'Ceremony & reception']);  // every card on this tab says what it is for
      var p = lp ? lp[0] : (o.cardPhoto || o.photo);
      h += '<a class="ml-card" data-slug="' + esc(o.slug) + '" href="' + esc(o.url + (only ? '?for=' + only : '')) + '" data-tags="' + esc(ev.concat(ev.indexOf('day2') !== -1 || ev.indexOf('afterdinner') !== -1 ? ['later'] : []).concat(o.duo ? ['duo'] : []).concat(o.tradBand ? ['tradBand'] : []).join(' ')) + '">'
        + '<div class="ml-img"><img src="' + esc(/^https?:/.test(p) ? p : D.imageBase + p + '?format=' + (SHARPER[o.slug] || size) + 'w') + '" alt="' + esc('Live musician for events in Ireland, ' + o.name) + '" loading="' + (i < 4 ? 'eager' : 'lazy') + '" decoding="async"'
        + ' style="object-position:' + esc(lp ? lp[1] : (o.cardPosition || o.photoPosition || 'center')) + '"><span class="ml-tags">' + tags.map(function (t) { return '<span class="ml-tag" data-e="' + t[0] + '">' + esc(t[1]) + '</span>'; }).join('') + '</span>' + WM + (o.hideName ? '' : '<span class="ml-name">' + esc(o.name) + '</span>') + '<span class="ml-more">View profile →</span>'
        + '<button type="button" class="ml-heart" data-key="m:' + esc(o.slug) + '" aria-pressed="false" aria-label="Save to my enquiry"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></button></div></a>';
    });
    h += '</div><details class="ml-about"><summary>' + esc(ABOUT) + '</summary><p>' + esc(INTRO) + '</p></details><div class="ml-more3"><h2>Explore more</h2><div class="ml-x">'
      + '<a class="ml-xk ml-venue" href="/venues"><span class="ml-xi"></span><strong>Our venues</strong><span class="ml-xp">Find the perfect place for your event</span></a>'
      + '<button type="button" class="ml-xk ml-dj"><span class="ml-xi"><img src="' + IMG + (DJC.image || DJ_IMG) + '?format=750w" alt="Event DJ in Ireland" loading="lazy">' + WM + '</span><strong>' + esc(DJC.title || 'Our DJ options') + '</strong><span class="ml-xp">' + esc(DJC.text || 'DJs, DJ & Sax and Karaoke') + '</span></button>'
      + '<button type="button" class="ml-xk ml-bands"><span class="ml-xi"><img src="' + esc(BANDS_IMG) + '" alt="" loading="lazy">' + WM + '</span><strong>Our bands</strong><span class="ml-xp">Modern trad, jazz band and show band</span></button>'
      + '<a class="ml-xc ml-xg" href="/packages"><span class="ml-xt">Build your own package</span><span class="ml-xs">Pick your musician, add a band or DJ, and get an estimated price.</span><span class="ml-xb">Start building <span aria-hidden="true">→</span></span></a>'
      + '</div></div></div>'
      + '<div class="ml-pop" hidden><button type="button" class="ml-pop-x" aria-label="Close">&times;</button><div class="ml-pop-in"><h3></h3><p>Pick an option to see what\'s available.</p><div class="ml-x"></div></div></div>';
    root.innerHTML = h;
    bleed();
    window.addEventListener('resize', bleed);

    // Cards rise in one after another as they come into view (skipped for people who've asked for less motion)
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    var cards = Array.prototype.slice.call(root.querySelectorAll('.ml-card'));
    var showCards = function (els) {
      els.forEach(function (c, n) { c.style.setProperty('--d', Math.min(n, 7) * 80 + 'ms'); c.classList.add('ml-in'); });
    };
    if (!calm && 'IntersectionObserver' in window) {
      root.classList.add('ml-anim');
      var io = new IntersectionObserver(function (es) {
        var hit = es.filter(function (e) { return e.isIntersecting; }).map(function (e) { io.unobserve(e.target); return e.target; });
        hit.sort(function (a, b) { return cards.indexOf(a) - cards.indexOf(b); });
        showCards(hit);
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
      cards.forEach(function (c) { io.observe(c); });
    }
    var replay = function () {
      if (!root.classList.contains('ml-anim')) return;
      var vis = cards.filter(function (c) { return !c.hidden; });
      vis.forEach(function (c) { if (io) io.unobserve(c); c.classList.remove('ml-in'); });
      void root.offsetWidth;
      requestAnimationFrame(function () { showCards(vis); });
    };

    // Stop the site's photo-link script from taking over these links and photos
    var claim = function () { Array.prototype.forEach.call(root.querySelectorAll('a, img, button'), function (el) { el.wd2Wired = true; }); };
    claim();

    // DJ card opens the three DJ options
    var pop = root.querySelector('.ml-pop');
    var closePop = function () { pop.hidden = true; document.body.style.overflow = ''; };
    var openPop = function (title, list) {
      pop.querySelector('h3').textContent = title;
      pop.querySelector('.ml-x').innerHTML = list.map(function (d) { return '<a class="ml-xc" href="' + d[1] + '"><img src="' + d[2] + '" alt="" loading="lazy">' + WM + '<span class="ml-xt">' + d[0] + '</span></a>'; }).join('');
      claim(); pop.hidden = false; document.body.style.overflow = 'hidden';
    };
    root.querySelector('.ml-dj').addEventListener('click', function () { openPop('DJ Packages', DJS); });
    root.querySelector('.ml-bands').addEventListener('click', function () { openPop('Our Bands', BANDS); });
    pop.querySelector('.ml-pop-x').addEventListener('click', closePop);
    pop.addEventListener('click', function (e) { if (e.target === pop) closePop(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) closePop(); });

    // Venue card shows a different random venue each visit
    fetch(VENUES_URL, { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (V) {
      var vs = (V.venues || []).filter(function (v) { return String(v.live) !== 'false' && v.listed !== false && v.url && (v.cardImg || v.heroImg); });
      if (!vs.length) return;
      var seenV = []; // skip venues this visitor has already looked at, unless they've seen them all
      try { seenV = JSON.parse(localStorage.getItem('orchaSeenVenues') || '[]'); } catch (e) {}
      var fresh = vs.filter(function (x) { return seenV.indexOf(x.slug) === -1; });
      if (fresh.length) vs = fresh;
      var v = vs[Math.floor(Math.random() * vs.length)], card = root.querySelector('.ml-venue');
      card.href = v.url;
      card.innerHTML = '<span class="ml-xi"><img src="' + esc(/^https?:/.test(v.cardImg || v.heroImg) ? (v.cardImg || v.heroImg) + (/squarespace/.test(v.cardImg || v.heroImg) ? '?format=750w' : '') : (V.imageBase || IMG) + (v.cardImg || v.heroImg) + '?format=750w') + '" alt="' + esc(v.name + ' event venue' + (v.county ? ', ' + v.county : '')) + '" loading="lazy">' + WM + '</span><strong>' + esc(v.name) + '</strong><span class="ml-xp">' + esc(v.area || v.county || '') + '</span>';
      claim();
    }).catch(function () {});

    // Say plainly what is being shown, and light up the matching tag on each card
    var FL = {}; filters.forEach(function (f) { FL[f[0]] = f[1]; });
    var tell = function () {
      var on = root.querySelector('.ml-chip.on'), f = on ? on.getAttribute('data-f') : 'all';
      var n = root.querySelectorAll('.ml-card:not([hidden])').length, who = n + ' musician' + (n === 1 ? '' : 's');
      var txt = f === 'all' ? 'Showing all ' + who + (only ? ' for ceremony & drinks reception' : '') : only ? who + ': ' + FL[f].charAt(0).toLowerCase() + FL[f].slice(1) : who + ' for <strong>' + esc(FL[f]) + '</strong>';
      root.querySelector('.ml-count').innerHTML = txt;
      Array.prototype.forEach.call(root.querySelectorAll('.ml-tag'), function (t) { var e = t.getAttribute('data-e'); t.classList.toggle('ml-hit', f !== 'all' && (e === f || (f === 'later' && (e === 'day2' || e === 'afterdinner')))); });
    };
    tell();
    Array.prototype.forEach.call(root.querySelectorAll('.ml-chip'), function (c) {
      c.addEventListener('click', function () {
        var f = c.getAttribute('data-f');
        Array.prototype.forEach.call(root.querySelectorAll('.ml-chip'), function (x) { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
        setTimeout(tell, 0);
        // Smooth shuffle: note where every card is, apply the filter, then slide each card from its old spot to its new one
        var smooth = root.classList.contains('ml-anim') && !!root.animate, was = [];
        if (smooth) cards.forEach(function (card) { was.push(card.hidden ? null : card.getBoundingClientRect()); });
        Array.prototype.forEach.call(root.querySelectorAll('.ml-card'), function (card) {
          card.hidden = f !== 'all' && (' ' + card.getAttribute('data-tags') + ' ').indexOf(' ' + f + ' ') === -1;
        });
        if (!smooth) return replay();
        var ease = 'cubic-bezier(.2,.7,.2,1)', fresh = 0;
        cards.forEach(function (card, n) {
          if (card.hidden) return;
          var im = card.querySelector('.ml-img'), old = was[n], now = card.getBoundingClientRect();
          if (io) io.unobserve(card);
          card.style.setProperty('--d', '0ms');
          card.classList.add('ml-in');
          if (!im) return;
          if (old) {
            var dx = old.left - now.left, dy = old.top - now.top;
            if (Math.abs(dx) > 1 || Math.abs(dy) > 1) im.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 560, easing: ease });
          } else {
            // cards that weren't showing before fade and grow in, just after the others start moving
            im.animate([{ opacity: 0, transform: 'scale(.88)' }, { opacity: 1, transform: 'none' }], { duration: 440, easing: ease, delay: 140 + Math.min(fresh++, 6) * 50, fill: 'backwards' });
          }
        });
      });
    });
  }

  // Stretch the photo banner edge to edge and up behind the site menu, like the other pages
  function bleed() {
    var hero = root.querySelector('.ml-hero');
    if (!hero) return;
    hero.style.marginLeft = hero.style.marginRight = hero.style.marginTop = hero.style.paddingTop = '';
    var r = root.getBoundingClientRect(), cs = getComputedStyle(root);
    var top = r.top + (window.pageYOffset || 0), vw = document.documentElement.clientWidth;
    var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
    hero.style.marginLeft = -(r.left + pl) + 'px';
    hero.style.marginRight = -(vw - r.right + pr) + 'px';
    hero.style.marginTop = -(top + (parseFloat(cs.paddingTop) || 0)) + 'px';
    hero.style.paddingTop = top + 'px';
  }

  // Paint the whole Squarespace section dark too, so there's no lighter band around the grid
  var sec = root.closest('section');
  if (sec) {
    sec.style.backgroundColor = BG;
    var sb = sec.querySelector('.section-background');
    if (sb) { sb.style.backgroundColor = BG; Array.prototype.forEach.call(sb.children, function (c) { c.style.opacity = '0'; }); }
  }

  // Shimmering placeholder cards while the musician list loads
  root.innerHTML = '<style>@keyframes wd2Shim{0%{background-position:-400px 0}100%{background-position:400px 0}}.wd2-sk{background:' + SURFACE + ' linear-gradient(90deg,rgba(244,243,232,0) 0,rgba(244,243,232,.07) 50%,rgba(244,243,232,0) 100%) no-repeat;background-size:400px 100%;animation:wd2Shim 1.3s ease-in-out infinite;border-radius:14px}@media (prefers-reduced-motion:reduce){.wd2-sk{animation:none}}</style><div class="ml-wrap"><div class="wd2-sk" style="height:44px;width:min(300px,70%);margin-bottom:22px"></div><div class="ml-grid">' + new Array(9).join('<div class="wd2-sk" style="aspect-ratio:3/4;border-radius:16px"></div>') + '</div></div>';

  (window.WD2_MUSICIANS ? Promise.resolve(window.WD2_MUSICIANS) : fetch(DATA_URL, { cache: 'no-cache' }).then(function (r) { return r.json(); }))
    .then(render)
    .catch(function () { root.innerHTML = '<p style="padding:30px">Musicians could not be loaded. Please refresh the page.</p>'; });
})();

;(function(){if(document.getElementById('wd2-glass-musicians-list'))return;var g=document.createElement('style');g.id='wd2-glass-musicians-list';g.textContent='#musicians-list .ml-chip.on,#musicians-list .ml-tag.ml-hit,#musicians-list .ml-xb{background:linear-gradient(135deg,rgba(240,253,160,.13),rgba(255,125,102,.04)),rgba(33,46,33,.35)!important;-webkit-backdrop-filter:blur(14px) saturate(160%);backdrop-filter:blur(14px) saturate(160%);border:1px solid rgba(240,253,160,.26)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),inset 0 -1px 0 rgba(0,0,0,.15),0 4px 14px rgba(0,0,0,.18)!important;color:#eef3dc!important}#musicians-list .ml-xb:hover{background:linear-gradient(135deg,rgba(240,253,160,.22),rgba(255,125,102,.08)),rgba(33,46,33,.35)!important;border-color:rgba(240,253,160,.42)!important}#musicians-list .ml-chip.on svg,#musicians-list .ml-tag.ml-hit svg,#musicians-list .ml-xb svg{color:inherit!important}';document.head.appendChild(g);})();
;(function(){var g=document.createElement('style');g.id='ml-chip-row';g.textContent='@media (max-width:520px){#musicians-list .ml-chips{flex-wrap:nowrap!important;gap:6px}#musicians-list .ml-chip{white-space:nowrap;font-size:13px!important;padding:8px 11px!important}#musicians-list .ml-chip.on:before{margin-right:5px}}';document.head.appendChild(g);})();

/* Hearts on the musician cards: tapping one saves that musician to the couple's enquiry (the same list the
   musician pages and the "Your music" bubble use), so their photo shows in the forms. Tap again to remove. */
;(function () {
  var KEY = 'orchaEnquiryList';
  var get = function () { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } };
  var set = function (l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} if (window.wd2FloatRefresh) window.wd2FloatRefresh(); };
  var st = document.createElement('style');
  st.id = 'ml-heart-css';
  st.textContent = '#musicians-list .ml-tags{right:50px}'
    + '#musicians-list .ml-heart{position:absolute;top:8px;right:8px;z-index:3;width:36px;height:36px;padding:0;border-radius:50%;display:grid;place-items:center;cursor:pointer;background:rgba(33,46,33,.5);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(244,243,232,.35);box-shadow:0 2px 8px rgba(0,0,0,.3);transition:transform .2s,border-color .25s,background .25s;-webkit-tap-highlight-color:transparent}'
    + '#musicians-list .ml-heart svg{width:18px;height:18px;fill:none;stroke:#f4f3e8;stroke-width:2;stroke-linejoin:round;transition:fill .25s,stroke .25s}'
    + '#musicians-list .ml-heart:hover{transform:scale(1.1);border-color:rgba(240,253,160,.7)}'
    + '#musicians-list .ml-heart.on{border-color:#ff7d66;background:rgba(33,46,33,.7)}'
    + '#musicians-list .ml-heart.on svg{fill:#ff7d66;stroke:#ff7d66}'
    + '#musicians-list .ml-heart.pop svg{animation:mlHeartPop .5s cubic-bezier(.3,1.6,.5,1)}'
    + '@keyframes mlHeartPop{0%{transform:scale(.6)}55%{transform:scale(1.35)}100%{transform:scale(1)}}';
  document.head.appendChild(st);
  var data = null;
  var sync = function () {
    var l = get();
    Array.prototype.forEach.call(document.querySelectorAll('#musicians-list .ml-heart'), function (b) {
      var on = l.some(function (x) { return x.key === b.getAttribute('data-key'); });
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? 'Saved to your enquiry. Tap to remove' : 'Save to my enquiry');
    });
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#musicians-list .ml-heart');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var key = b.getAttribute('data-key'), l = get(), was = l.some(function (x) { return x.key === key; });
    l = l.filter(function (x) { return x.key !== key; });
    if (!was) {
      var card = b.closest('.ml-card'), im = card && card.querySelector('.ml-img img'), o = null;
      data = data || window.wd2MlData;
      if (data) o = (data.musicians || []).filter(function (y) { return 'm:' + y.slug === key; })[0];
      var path = card ? card.getAttribute('href').split('?')[0].replace(/^https?:\/\/[^/]+/, '') : '';
      var src = o && o.photo ? (/^https?:/.test(o.photo) ? o.photo : data.imageBase + o.photo + '?format=150w') : (im ? im.src : '');
      l.push({ key: key, label: 'Musician: ' + (o ? o.name : (im && im.alt) || 'Musician'), url: path, img: src, pos: o ? (o.cardPosition || o.photoPosition || '') : '' });
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    }
    set(l); sync();
  }, true);
  window.wd2MlHeartData = function (d) { data = d; sync(); };
  var n = 0, t = setInterval(function () { sync(); if (++n > 12) clearInterval(t); }, 500);
  window.addEventListener('pageshow', sync);
  window.addEventListener('storage', sync);
})();
