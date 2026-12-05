/* ===================================================================
   Moteur de la page
   - hero : diaporama du lac + nom de destination qui change
   - chiffres : compteur à rouleaux (odomètre) + listes qui défilent
   - carte sticky : la caméra suit l'expérience en cours de lecture,
     le tracé part de Goma ou Bukavu vers chaque destination
   Une seule boucle requestAnimationFrame pour la carte et la parallaxe.
   =================================================================== */
(() => {
  const {SITE, NEXT, STOPS, STATS, CREATOR, FORMULAS, FAQ, ORIGINS, MAP_LABELS, MAP_DATA: MAP} = window;
  const PTS = Object.assign({}, MAP.pts, window.MAP_PTS);
  // villes de départ d'une expérience (toutes par défaut, ou la liste « origins » de content.js)
  const originsOf = s => s.origins ? ORIGINS.filter(o => s.origins.includes(o.key)) : ORIGINS;
  const $ = (s, el = document) => el.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const pad = n => String(n).padStart(2, '0');
  const wa = msg => `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(msg)}`;
  const DEFAULT_MSG = t('msg.default', {brand: SITE.brand});
  const fmt = (v, d) => (LANG === 'en' ? v.toFixed(d) : v.toFixed(d).replace('.', ','));

  /* ---------------- contenu statique ---------------- */
  I18N.applyStatic('meta.title', 'meta.desc');
  I18N.switchers();
  document.querySelectorAll('[data-brand]').forEach(el => el.textContent = SITE.brand);
  document.querySelectorAll('[data-whatsapp]').forEach(el => { el.href = wa(DEFAULT_MSG); el.target = '_blank'; el.rel = 'noopener'; });
  document.querySelectorAll('[data-tiktok]').forEach(el => { el.href = CREATOR.url; el.target = '_blank'; el.rel = 'noopener'; });
  // logo TikTok (note de musique, avec ses deux reflets cyan et rose)
  const TT_PATH = 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z';
  const ttLogo = (cls = 'tt-logo') => `<svg class="${cls}" viewBox="-1.5 -1.5 27 27" aria-hidden="true"><path d="${TT_PATH}" fill="#25f4ee" transform="translate(-.9 -.9)"/><path d="${TT_PATH}" fill="#fe2c55" transform="translate(.9 .9)"/><path d="${TT_PATH}" fill="currentColor"/></svg>`;
  $('.foot-link').innerHTML = `${ttLogo()}<span>${t('foot.tiktok', {h: esc(CREATOR.handle)})}</span>`;
  $('.toplink[data-tiktok]').innerHTML = `${ttLogo()}<span>TikTok</span>`;
  $('#heroLead').textContent = SITE.heroLead;
  $('#heroSr').textContent = STOPS.map(s => s.title).join(', ');
  $('#heroIntro').textContent = SITE.intro;
  // Coordonnées affichées en clair (à recopier ou à appeler si le lien ne s'ouvre pas)
  const mailto = SITE.email && `mailto:${SITE.email}?subject=${encodeURIComponent(SITE.brand)}`;
  const contact = [SITE.whatsappDisplay && esc(`WhatsApp ${SITE.whatsappDisplay}`), SITE.email && `<a href="${mailto}">${esc(SITE.email)}</a>`].filter(Boolean);
  $('#ctaMail').innerHTML = contact.join(' · ');
  // liens e-mail (pied de page, encadré de la FAQ) : le texte vide reçoit l'adresse
  document.querySelectorAll('[data-email]').forEach(el => {
    if (!SITE.email) return;
    el.href = mailto; el.hidden = false;
    if (!el.textContent.trim()) el.textContent = SITE.email;
  });
  document.querySelectorAll('[data-email-addr]').forEach(el => { el.textContent = SITE.email || ''; });
  $('#hudTotal').textContent = pad(STOPS.length);
  document.documentElement.style.setProperty('--bg', SITE.overviewColor);

  /* ---------------- hero : diaporama ---------------- */
  const heroBg = $('#heroBg'), bars = $('#slideBars');
  const wideScreen = matchMedia('(min-width: 900px)').matches;
  const slides = SITE.heroSlides.map((s, i) => {
    const img = new Image();
    img.alt = ''; img.decoding = 'async';
    // grand écran : variante paysage si elle existe ; téléphone : version légère (-sm)
    const src = wideScreen ? (s.srcWide || s.src) : s.src.replace('.jpg', '-sm.jpg');
    const pos = (wideScreen && s.posWide) || s.pos || 'center';
    img.dataset.src = src;
    img.style.objectPosition = pos;
    img.className = 'slide' + (i === 0 ? ' on' : '');
    img.onerror = () => { img.remove(); };
    heroBg.appendChild(img);
    return img;
  });
  // 1re photo tout de suite (préchargée dans le <head>) ; ensuite on ne charge que la photo suivante,
  // pendant que l'actuelle est affichée : économise les données mobiles
  const want = img => { if (img && !img.getAttribute('src')) img.src = img.dataset.src; };
  slides[0].fetchPriority = 'high';
  want(slides[0]);
  const loadNext = () => want(slides[1]);
  if (slides[0].complete) loadNext(); else { slides[0].addEventListener('load', loadNext, {once: true}); slides[0].addEventListener('error', loadNext, {once: true}); }
  const ready = img => img.isConnected && img.complete && img.naturalWidth > 0;
  bars.innerHTML = slides.map((_, i) => `<span class="bar${i === 0 ? ' on' : ''}"><i></i></span>`).join('');
  const barEls = [...bars.children];
  let slideIdx = 0;
  const SLIDE_MS = 3800;
  bars.style.setProperty('--slide-ms', SLIDE_MS + 'ms');
  function nextSlide() {
    let nxt = (slideIdx + 1) % slides.length;
    while (nxt !== slideIdx && !slides[nxt].isConnected) nxt = (nxt + 1) % slides.length;   // photo en erreur : on saute
    if (nxt === slideIdx || !ready(slides[nxt])) return;   // photo pas encore arrivée : on garde l'actuelle
    slides[slideIdx].classList.remove('on'); barEls[slideIdx].classList.remove('on');
    barEls.forEach((b, i) => b.classList.toggle('done', i < nxt));
    slideIdx = nxt;
    slides[slideIdx].classList.add('on');
    void barEls[slideIdx].offsetWidth;            // relance l'animation de la barre
    barEls[slideIdx].classList.add('on');
    want(slides[(slideIdx + 1) % slides.length]);  // prépare la suivante
  }
  const heroVisible = () => !document.hidden && scrollY < innerHeight;   // pas d'animation hors écran
  if (!reduced && slides.length > 1) setInterval(() => { if (heroVisible()) nextSlide(); }, SLIDE_MS);

  /* ---------------- hero : destination qui change ---------------- */
  const wordEl = $('#heroWord');
  const words = STOPS.map(s => s.title);
  function showWord(w) {
    wordEl.innerHTML = [...w].map((c, i) => `<span class="ch" style="animation-delay:${i * 45}ms">${esc(c)}</span>`).join('');
  }
  let wordIdx = 0;
  showWord(words[0]);
  if (!reduced) setInterval(() => {
    if (!heroVisible()) return;
    wordEl.classList.add('out');
    setTimeout(() => { wordIdx = (wordIdx + 1) % words.length; wordEl.classList.remove('out'); showWord(words[wordIdx]); }, 380);
  }, 2600);

  /* ---------------- prochaine sortie : bouton du hero, bouton flottant, rappel en bas ---------------- */
  const nextTrip = NEXT && NEXT.trips[0];
  if (nextTrip) {
    // bouton du hero : « Prochaine sortie · 29 nov. »
    $('#heroNext').textContent = t('hero.nextOn', {d: NEXT.shortDate(nextTrip)});
    // bouton flottant : même destination que le bouton jaune du hero
    const fc = $('#floatCta');
    fc.href = NEXT.page; fc.removeAttribute('target'); fc.removeAttribute('rel');
    fc.textContent = t('hero.nextOn', {d: NEXT.shortDate(nextTrip)});   // ex. Prochaine sortie · 29 nov.
    // rappel en bas de page, dans la section « On part quand ? »
    const ctaNext = $('#ctaNext');
    ctaNext.innerHTML = `<span class="cta-next-date"><b class="display">${nextTrip.day.getDate()}</b><span>${esc(NEXT.monthShort(nextTrip))}</span></span>
      <span class="cta-next-txt"><small>${t('next.label')}</small><b>${esc(nextTrip.title)} · ${esc(nextTrip.price)} ${esc(nextTrip.priceNote)}</b></span>
      <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>`;
    ctaNext.hidden = false;
  } else {
    // aucune sortie annoncée : le bouton jaune du hero devient « Réserver sur WhatsApp »
    const hn = $('#heroNext'); hn.href = wa(DEFAULT_MSG); hn.target = '_blank'; hn.rel = 'noopener'; hn.textContent = t('book.whatsapp');
  }

  /* ---------------- chiffres ---------------- */
  // Odomètre : chaque chiffre est une colonne qui roule jusqu'à sa valeur
  const odo = $('#odo');
  const T = STATS.travelers;
  odo.setAttribute('aria-label', `${T.n}${T.suffix}`);
  const digits = String(T.n).split('');
  odo.innerHTML = digits.map((d, i) => {
    const turns = 2 + i;                                        // les colonnes de droite roulent plus longtemps
    const seq = Array.from({length: turns * 10 + +d + 1}, (_, k) => k % 10);
    return `<span class="odo-col" data-steps="${seq.length - 1}" style="--i:${i}"><span class="odo-strip">${seq.map(n => `<span>${n}</span>`).join('')}</span></span>`;
  }).join('') + `<span class="odo-suf">${esc(T.suffix)}</span>`;
  $('#statTravelersL').textContent = T.label;
  function rollOdo() {
    odo.querySelectorAll('.odo-col').forEach(col => {
      const strip = col.firstElementChild, steps = +col.dataset.steps;
      strip.style.transform = `translateY(${-steps}em)`;
    });
  }
  // État de repos lisible (vignette, sans animation) : chiffres finaux visibles
  odo.querySelectorAll('.odo-col').forEach(col => {
    col.firstElementChild.style.transition = 'none';
    col.firstElementChild.style.transform = `translateY(${-col.dataset.steps}em)`;
  });

  $('#statDestN').textContent = STOPS.length;
  $('#statDestL').textContent = STATS.destinations.label;
  $('#destTicker').innerHTML = STOPS.map((s, i) => `<li class="${i === 0 ? 'on' : ''}">${esc(s.title)}</li>`).join('');
  $('#statOriginN').textContent = STATS.origins.names.length;
  $('#statOriginL').textContent = STATS.origins.label;
  $('#originTicker').innerHTML = STATS.origins.names.map((n, i) => `<li class="${i === 0 ? 'on' : ''}">${esc(n)}</li>`).join('');
  function cycleTicker(ul, ms) {
    const items = [...ul.children]; let i = 0;
    // animations réduites : les noms changent quand même, sans mouvement (le CSS coupe la transition) ;
    // les afficher tous en même temps les empilait les uns sur les autres
    if (items.length < 2) return;
    setInterval(() => {
      if (document.hidden) return;
      items[i].classList.remove('on'); i = (i + 1) % items.length; items[i].classList.add('on');
    }, ms);
  }
  cycleTicker($('#destTicker'), 1500);
  cycleTicker($('#originTicker'), 2100);

  function countUp(el, n, suf, decimals = 0, dur = 1400) {
    const t0 = performance.now(); dur = reduced ? 0 : dur;
    const step = now => {
      const p = dur ? Math.min((now - t0) / dur, 1) : 1;
      el.textContent = fmt(n * (1 - Math.pow(1 - p, 3)), decimals) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------------- expériences ---------------- */
  $('#stops').innerHTML = STOPS.map(s => `
    <article class="stop reveal" data-key="${s.key}" style="--stop-c:${s.color}">
      <div class="stop-title">
        <span class="display num">${s.num}</span>
        <h3 class="display name">${esc(s.title)}</h3>
        <span class="caps meta">${esc(s.meta)}</span>
      </div>
      <div class="strip" tabindex="0" aria-label="${t('stop.photosOf', {x: esc(s.title)})}">
        ${s.photos.map((p, i) => `<figure class="shot"><img src="${p.src}" srcset="${srcsetOf(p.src)}" sizes="(min-width: 700px) 370px, 82vw"${p.pos ? ` style="object-position:${p.pos}"` : ''} alt="${esc(p.alt)}" loading="lazy" decoding="async"></figure>`).join('')}
      </div>
      <div class="strip-bar">
        <span class="caps strip-count"><b>01</b> / ${pad(s.photos.length)}</span>
        <span class="strip-nav">
          <button class="nav-btn" data-dir="-1" aria-label="${t('stop.prev')}"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 3L5 8l5 5"/></svg></button>
          <button class="nav-btn" data-dir="1" aria-label="${t('stop.next')}"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3l5 5-5 5"/></svg></button>
        </span>
      </div>
      <p>${esc(s.text)}</p>
      <div class="tags">${s.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      <div class="actions">
        <a class="btn btn-solid" href="${wa(t('stop.msg', {brand: SITE.brand, x: s.title}))}" target="_blank" rel="noopener">${t('stop.book', {x: esc(s.title)})}</a>
      </div>
    </article>`).join('');
  // fiche de l'expérience qui a une sortie prévue : petit lien vers la page de la sortie
  if (NEXT) NEXT.trips.forEach(trip => {
    const actions = document.querySelector(`.stop[data-key="${trip.key}"] .actions`);
    if (!actions || actions.querySelector('.stop-next')) return;
    actions.insertAdjacentHTML('beforeend', `<a class="stop-next" href="${NEXT.page}"><span class="ann-dot" aria-hidden="true"></span>${t('stop.nextOn', {d: esc(NEXT.shortDate(trip)), p: esc(trip.price)})}</a>`);
  });
  // une seule photo : pas de compteur ni de flèches
  document.querySelectorAll('.stop').forEach(st => { if (st.querySelectorAll('.shot').length < 2) st.querySelector('.strip-bar').hidden = true; });
  document.querySelectorAll('.shot img').forEach(img => {
    img.addEventListener('error', () => { img.parentNode.classList.add('missing'); img.remove(); });
  });

  // galerie : on charge toutes ses photos (même celles hors écran à droite) un peu avant qu'elle arrive à l'écran
  const warm = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.querySelectorAll('img[loading="lazy"]').forEach(img => { img.loading = 'eager'; });
    warm.unobserve(e.target);
  }), {rootMargin: '150% 0px'});
  document.querySelectorAll('.stop').forEach(s => warm.observe(s));

  /* carrousels photo */
  document.querySelectorAll('.stop').forEach(stop => {
    const strip = $('.strip', stop), count = $('.strip-count b', stop), shots = [...strip.children];
    const current = () => {
      const x = strip.scrollLeft; let best = 0, d = Infinity;
      shots.forEach((s, i) => { const dd = Math.abs(s.offsetLeft - shots[0].offsetLeft - x); if (dd < d) { d = dd; best = i; } });
      return best;
    };
    const [prev, next] = stop.querySelectorAll('.nav-btn');
    const sync = () => {
      const i = current();
      count.textContent = pad(i + 1);
      prev.disabled = i === 0;
      next.disabled = i === shots.length - 1 || strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4;
    };
    sync();
    let t; strip.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(sync, 60); }, {passive: true});
    stop.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => {
      const i = Math.min(Math.max(current() + +b.dataset.dir, 0), shots.length - 1);
      strip.scrollTo({left: shots[i].offsetLeft - shots[0].offsetLeft, behavior: reduced ? 'auto' : 'smooth'});
    }));
  });

  /* choix final : groupe ou privé, chacun ouvre WhatsApp avec son message */
  $('#ctaChoices').innerHTML = FORMULAS.map((f, i) => `
    <a class="choice ${i === 0 ? 'choice-main' : ''}" href="${wa(f.message)}" target="_blank" rel="noopener">
      <span class="display choice-title">${esc(f.title)}</span>
      <span class="choice-text">${esc(f.text)}</span>
      <svg class="choice-arrow" viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>
    </a>`).join('');

  /* bouton flottant : après le hero, jamais en même temps que la section finale */
  const floatCta = $('#floatCta'), ctaSection = $('#cta');
  let ctaInView = false;
  new IntersectionObserver(([e]) => { ctaInView = e.isIntersecting; updateFloat(); }).observe(ctaSection);
  let floatY = scrollY, readingDown = false, floatTimer = 0;
  function updateFloat() {
    const y = scrollY;
    if (Math.abs(y - floatY) > 8) { readingDown = y > floatY; floatY = y; }
    clearTimeout(floatTimer);
    if (readingDown) floatTimer = setTimeout(() => { readingDown = false; updateFloat(); }, 1200);   // réapparaît à l'arrêt
    const mobile = innerWidth < 900;
    floatCta.classList.toggle('show', y > innerHeight * 0.8 && !ctaInView && !(mobile && readingDown));
  }

  $('#creatorQuote').textContent = `« ${CREATOR.quote} »`;
  $('#creatorText').textContent = CREATOR.text;
  $('#creatorBtn').innerHTML = `<span class="tt-badge">${ttLogo()}</span>
    <span class="tt-txt"><b>${t('tt.follow')}</b><small>${esc(CREATOR.handle)}</small></span>
    <svg class="tt-arrow" viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>`;
  $('#creatorStats').innerHTML = CREATOR.stats.map(s => `
    <div class="cstat"><span class="display cstat-n" data-n="${s.n}" data-d="${s.decimals}" data-suffix="${esc(s.suffix)}">${fmt(s.n, s.decimals)}${esc(s.suffix)}</span>
    <span class="caps stat-l">${esc(s.label)}</span></div>`).join('');

  // questions fréquentes : <details> natif (clavier et lecteurs d'écran inclus), la 1re ouverte
  $('#faqList').innerHTML = FAQ.map((f, i) => `
    <details class="faq-item reveal" name="faq"${i === 0 ? ' open' : ''}>
      <summary><span class="display faq-n" aria-hidden="true">${pad(i + 1)}</span><span class="faq-q">${esc(f.q)}</span><span class="faq-ico" aria-hidden="true"></span></summary>
      <div class="faq-a"><p>${esc(f.a)}</p></div>
    </details>`).join('');
  const ask = $('#faqAsk');
  ask.href = wa(t('faq.moreMsg', {brand: SITE.brand})); ask.target = '_blank'; ask.rel = 'noopener';
  // données structurées FAQ (résultats Google)
  const ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({'@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: FAQ.map(f => ({'@type': 'Question', name: f.q, acceptedAnswer: {'@type': 'Answer', text: f.a}}))});
  document.head.appendChild(ld);

  /* ---------------- carte ---------------- */
  const cam = $('#cam');
  // le fond (pays voisins, lacs) s'arrête à un rectangle (-600..1600) : on le fond vers ses bords avec un
  // dégradé de remplissage (léger), pas un <mask> (recalculé à chaque image pendant le défilement : saccades)
  const fadeGrad = (id, rgb, a) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="500" cy="450" r="1050">
      <stop offset=".55" stop-color="rgb(${rgb})" stop-opacity="${a}"/><stop offset="1" stop-color="rgb(${rgb})" stop-opacity="0"/></radialGradient>`;
  cam.innerHTML = `
    <defs>${fadeGrad('fadeNeighFill', '247,243,236', .05)}${fadeGrad('fadeNeighLine', '247,243,236', .18)}
      ${fadeGrad('fadeLakeFill', '120,190,215', .22)}${fadeGrad('fadeLakeLine', '247,243,236', .45)}</defs>
    <path class="m-neigh" d="${MAP.neighbours}" style="fill:url(#fadeNeighFill);stroke:url(#fadeNeighLine)"/>
    <g class="m-prov">${Object.values(MAP.provinces).map(d => `<path d="${d}"/>`).join('')}</g>
    <path class="m-lakes" d="${MAP.lakes}" style="fill:url(#fadeLakeFill);stroke:url(#fadeLakeLine)"/>
    <path class="m-border" d="${MAP.rwanda}"/>
    <g id="routeBase"></g><g class="m-route" id="route"></g>
    <g id="labels"></g><g id="pins"></g>`;

  // Un tracé par expérience : de la ville de départ vers la destination (courbe douce)
  const {curve} = window.MAPDRAW;
  // Chaque expérience part de Goma ET de Bukavu : deux tracés par destination
  const legs = [];
  const routeBase = $('#routeBase'), route = $('#route');
  STOPS.forEach((s, stopIdx) => originsOf(s).forEach(o => {
    const d = curve(PTS[o.key], PTS[s.key]);
    const b = document.createElementNS(NS, 'path'); b.setAttribute('d', d); b.setAttribute('class', 'm-route-base');
    routeBase.appendChild(b);
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); route.appendChild(p);
    const len = p.getTotalLength();
    p.style.strokeDasharray = `${len} ${len}`;
    legs.push({el: p, len, stopIdx});
  }));

  // Noms discrets (taille constante à l'écran)
  const labelsEl = $('#labels'), labels = [];
  MAP_LABELS.forEach(l => {
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('class', 'm-label' + (l.cls ? ' ' + l.cls : '')); t.setAttribute('text-anchor', 'middle');
    t.textContent = l.t.toUpperCase();
    labelsEl.appendChild(t); labels.push({el: t, x: l.x, y: l.y});
  });

  // Repères : expériences (épingle) + villes de départ (cercle qui pulse)
  const pinsEl = $('#pins'), pins = {};
  const addPin = (key, title, side, origin) => {
    const [x, y] = PTS[key];
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', origin ? 'pin origin' : 'pin');
    g.innerHTML = origin ? window.MAPDRAW.originPin(title, side) : window.MAPDRAW.destPin(title, side);
    pinsEl.appendChild(g);
    pins[key] = {g, x, y};
  };
  ORIGINS.forEach(o => addPin(o.key, o.title, o.label, true));
  STOPS.forEach(s => addPin(s.key, s.title, s.label, false));

  /* ---------------- caméra ---------------- */
  const svg = $('#mapSvg'), stage = $('#stage');
  const CAMS = {all: {x: 470, y: 500, z: 1.0}};
  STOPS.forEach(s => {
    // cadre la destination et les deux villes de départ, centre légèrement tiré vers la destination
    const pts = [PTS[s.key], ...originsOf(s).map(o => PTS[o.key])];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const [dx, dy] = PTS[s.key];
    CAMS[s.key] = {x: ((x0 + x1) + dx) / 3, y: ((y0 + y1) + dy) / 3 - 10, z: s.zoom, box: [x0, x1, y0, y1], zoom: s.zoom};
  });
  // Zone sûre de la carte : sous le compteur et le nom (HUD) en haut, et au-dessus du fondu du bas
  // (les 16 % inférieurs de la carte deviennent transparents et laissent voir les photos qui défilent dessous).
  // Les repères cadrés (destination + villes de départ) et leurs noms restent toujours dans cette zone.
  const HUD_H = 46, FADE_BOTTOM = .2;   // voile du bas : 78 % → 88 % (style.css, .stage::after)
  let vw = 0, vh = 0, base = 1, camY = 0;
  function resize() {
    vw = stage.clientWidth; vh = stage.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    base = Math.min(vw / (MAP.W - 260), (vh - 40) / (MAP.H - 240));
    // haut : HUD + hauteur d'une épingle (~36 px) ; bas : début du fondu − nom de ville sous le point (~30 px)
    const safeTop = HUD_H + 36, safeBottom = vh * (1 - FADE_BOTTOM) - 30;
    camY = (safeTop + safeBottom) / 2;               // centre vertical de la caméra à l'écran
    const halfH = (safeBottom - safeTop) / 2, halfW = vw / 2 - 16;
    // zoom de chaque expérience : le plus fort possible tant que tout tient dans la zone sûre
    STOPS.forEach(st => {
      const c = CAMS[st.key], [x0, x1, y0, y1] = c.box;
      // marges : noms (~110 px) à gauche/droite
      const sc = Math.min(
        (halfW - 110) / Math.max(c.x - x0, x1 - c.x, 1),
        halfH / Math.max(c.y - y0, 1),
        halfH / Math.max(y1 - c.y, 1));
      c.z = Math.max(.5, Math.min(c.zoom, sc / base));
    });
    // vue d'ensemble : tous les repères visibles, du nom de Tchibati (à gauche) à l'épingle d'Akagera (à droite) ;
    // sur téléphone la carte recule un peu plutôt que de couper un lieu
    const xs = Object.values(pins).map(p => p.x), ys = Object.values(pins).map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    CAMS.all.y = (minY + maxY) / 2;
    // écrans étroits (< 380 px) : en vue d'ensemble, les noms des lieux sont masqués (épingles + villes de départ),
    // la carte reste grande ; chaque nom apparaît quand son étape devient active
    const compact = vw < 380;
    stage.classList.toggle('compact', compact);
    const leftPad = 16 + (compact ? 14 : vw < 420 ? 82 : 104), rightPad = 16 + 14;
    CAMS.all.z = Math.min(1, (vw - leftPad - rightPad) / ((maxX - minX) * base), halfH / ((maxY - minY) / 2 * base));
    CAMS.all.x = Math.min(470, minX + (vw / 2 - leftPad) / (base * CAMS.all.z));
  }
  const cur = {x: CAMS.all.x, y: CAMS.all.y, lz: 0, prog: 0};
  let target = CAMS.all, targetProg = 0, stateKey = '';

  function applyCam() {
    const s = base * Math.exp(cur.lz);
    cam.setAttribute('transform', `translate(${vw / 2} ${camY}) scale(${s}) translate(${-cur.x} ${-cur.y})`);
    for (const k in pins) { const p = pins[k]; p.g.setAttribute('transform', `translate(${p.x} ${p.y}) scale(${1 / s})`); }
    labels.forEach(l => l.el.setAttribute('transform', `translate(${l.x} ${l.y}) scale(${1 / s})`));
    routeBase.style.strokeWidth = 1.4 / s; routeBase.style.strokeDasharray = `${1 / s} ${6 / s}`;
    route.style.strokeWidth = 2.6 / s;
    legs.forEach(l => {
      const f = Math.min(Math.max(cur.prog - l.stopIdx, 0), 1);
      l.el.style.strokeDashoffset = l.len * (1 - f);
    });
  }

  /* ---------------- état selon le défilement ---------------- */
  const journey = $('#journey');
  const stopEls = [...document.querySelectorAll('.stop')];
  const endEl = $('#creator');
  const hudNum = $('#hudNum'), hudName = $('#hudName');
  const OVERVIEW_NAME = t('hud.overview', {o: STATS.origins.names.join(' . '), n: STOPS.length});
  hudName.textContent = OVERVIEW_NAME;

  function pickState() {
    const h = innerHeight, ref = h * 0.66;
    if (endEl.getBoundingClientRect().top < h * 0.7) return 'end';
    let pick = 'all';
    for (const el of stopEls) if (el.getBoundingClientRect().top < ref) pick = el.dataset.key;
    return pick;
  }
  /* barre du navigateur (Safari, Chrome Android) : même couleur que la section en haut de l'écran */
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const BOTTOM_BG = getComputedStyle(document.documentElement).getPropertyValue('--surface-2').trim() || '#0e1f23';
  const bottomStart = document.getElementById('know');
  let barBg = SITE.overviewColor;
  function updateBar() {
    const c = bottomStart.getBoundingClientRect().top <= 0 ? BOTTOM_BG : barBg;
    if (themeMeta.content !== c) { themeMeta.content = c; document.documentElement.style.backgroundColor = c; }
  }
  function setState(key) {
    if (key === stateKey) return;
    stateKey = key;
    const idx = STOPS.findIndex(s => s.key === key);
    const overview = idx < 0;
    target = overview ? CAMS.all : CAMS[key];
    targetProg = key === 'end' ? STOPS.length : overview ? 0 : idx + 1;
    dirty = true;   // animations réduites : la caméra saute d'un coup et ne « bouge » jamais, il faut quand même redessiner
    journey.classList.toggle('overview', overview);
    stopEls.forEach(el => el.classList.toggle('active', el.dataset.key === key));
    const active = STOPS[idx];
    for (const k in pins) pins[k].g.classList.toggle('active', k === key || (!!active && originsOf(active).some(o => o.key === k)));
    const bgc = active ? active.color : SITE.overviewColor;
    document.documentElement.style.setProperty('--bg', bgc);
    barBg = bgc;
    hudNum.textContent = overview ? (key === 'end' ? pad(STOPS.length) : '00') : active.num;
    hudName.classList.add('swap');
    setTimeout(() => {
      hudName.textContent = active ? active.title :(key === 'end' ? t('hud.all') : OVERVIEW_NAME);
      hudName.classList.remove('swap');
    }, 200);
  }

  /* ---------------- parallaxe du hero ---------------- */
  const heroC = $('#heroContent'), heroDim = $('#heroDim');
  function parallax(y) {
    const h = innerHeight;
    if (y > h * 1.2) return;
    const p = Math.min(Math.max(y / h, 0), 1);
    heroBg.style.transform = `translate3d(0,${y * 0.35}px,0)`;
    heroC.style.transform = `translate3d(0,${y * -0.12}px,0)`;
    heroC.style.opacity = 1 - Math.max(0, p - 0.3) * 1.5;
    heroDim.style.opacity = p * 0.75;
  }

  /* ---------------- boucle principale ---------------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 4.2);
    cur.x += (target.x - cur.x) * k;
    cur.y += (target.y - cur.y) * k;
    cur.lz += (Math.log(target.z) - cur.lz) * k;
    cur.prog += (targetProg - cur.prog) * (reduced ? 1 : 1 - Math.exp(-dt * 2.6));
    // ne recalcule que si la page a défilé ou si la carte bouge encore (économise la batterie)
    const y = scrollY;
    if (y !== lastY) { setState(pickState()); updateBar(); updateFloat(); if (!reduced) parallax(y); lastY = y; }
    const moving = Math.abs(target.x - cur.x) > .05 || Math.abs(target.y - cur.y) > .05
      || Math.abs(Math.log(target.z) - cur.lz) > .001 || Math.abs(targetProg - cur.prog) > .001;
    if (moving || dirty) { applyCam(); dirty = false; }
    requestAnimationFrame(frame);
  }
  let lastY = -1, dirty = true;

  /* ---------------- apparition au défilement ---------------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
    if (e.target.contains(odo) && !reduced) {
      // remet les rouleaux à zéro puis les fait tourner
      odo.querySelectorAll('.odo-strip').forEach(s => { s.style.transition = 'none'; s.style.transform = 'translateY(0)'; });
      void odo.offsetWidth;
      odo.querySelectorAll('.odo-strip').forEach(s => s.style.transition = '');
      requestAnimationFrame(rollOdo);
    }
    if (e.target.classList.contains('creator-card')) e.target.querySelectorAll('.cstat-n').forEach(n => countUp(n, +n.dataset.n, n.dataset.suffix, +n.dataset.d));
  }), {rootMargin: '0px 0px -8% 0px'});
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  /* ---------------- typographie française : espaces insécables ---------------- */
  const fr = s => s.replace(/ ([:;?!»])/g, ' $1').replace(/« /g, '« ').replace(/(\d) (\d{3})\b/g, '$1 $2');
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  if (LANG === 'fr') for (let n; (n = tw.nextNode());) {
    if (/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue;
    const v = fr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v;
  }

  I18N.localizeLinks();   // liens internes : gardent la langue choisie
  addEventListener('resize', () => { resize(); dirty = true; lastY = -1; });
  resize(); cur.x = CAMS.all.x; cur.y = CAMS.all.y; cur.lz = Math.log(CAMS.all.z); applyCam(); requestAnimationFrame(frame);
})();
