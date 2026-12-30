(() => {
  const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
  const S = window.MAPA.s, nf = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  let escena = null;
  try { escena = window.crearEscena($('#escena')); } catch (e) { console.warn('Sin escena 3D:', e.message); }
  if (!escena) $('#escena').hidden = true;

  /* Paso a paso de la decisión */
  const pasos = $$('[data-paso]'), nombres = ['Pregunta', 'Datos', 'Depuración', 'Análisis', 'Hallazgo', 'Decisión'];
  pasos.forEach((p, i) => {
    p.id = p.id || 'paso-' + (i + 1);
  });
  pasos.forEach((p, i) => {
    const n = document.createElement('nav'); n.className = 'pasos'; n.setAttribute('aria-label', 'Pasos de la decisión');
    n.innerHTML = pasos.map((q, k) => `<a href="#${q.id}" aria-label="Paso ${k + 1}: ${nombres[k]}" title="${nombres[k]}"${k === i ? ' aria-current="step"' : k < i ? ' class="hecho"' : ''}></a>`).join('');
    $('.tarjeta', p).prepend(n);
  });

  /* Lectura de un sector */
  let etapa = 0, sector = S.findIndex(x => x[3][1] === 1);
  const ETAPAS = ['inmediatez', 'emergencia', 'integración local'];
  const leer = i => {
    sector = i; const x = S[i], [nota, puesto] = x[3 + etapa];
    $('#s-nombre').textContent = x[0]; $('#s-local').textContent = x[1];
    $('#s-nota').textContent = nf.format(nota);
    $('#s-puesto').textContent = `Puesto ${puesto.toLocaleString('es-CO', { useGrouping: 'always' })} de 1.109 en ${ETAPAS[etapa]}`;
  };
  leer(sector);
  $$('[data-etapa]').forEach(b => b.onclick = () => {
    etapa = +b.dataset.etapa; $$('[data-etapa]').forEach(o => o.setAttribute('aria-pressed', o === b));
    escena?.etapa(etapa); leer(sector);
  });
  const et = x => `${x[0]} (${x[1]})`, indice = new Map();
  const llano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  S.forEach((x, i) => { indice.set(llano(et(x)), i); if (!indice.has(llano(x[0]))) indice.set(llano(x[0]), i); });
  const campo = $('#buscar');
  campo.addEventListener('focus', () => { const d = $('#sectores'); if (!d.children.length) d.append(...S.map(x => new Option(et(x))).map(o => { o.value = o.text; return o; })); }, { once: true });
  const buscar = () => {
    const q = llano(campo.value); if (!q) return;
    const i = indice.get(q) ?? S.findIndex(x => llano(x[0]).startsWith(q));
    if (i >= 0) { leer(i); escena?.marcar(i); }
    else $('#s-puesto').textContent = 'No encontré ese nombre; pruebe con otro barrio.';
  };
  campo.addEventListener('change', buscar); campo.addEventListener('keydown', e => { if (e.key === 'Enter') buscar(); });
  const enMapa = e => $('#mapa').classList.contains('activo') && !e.target.closest?.('.tarjeta,.nav,dialog');
  let ultimo = -1;
  const tocar = e => { if (!enMapa(e)) return; const i = escena?.buscar(e.clientX, e.clientY); if (i != null && i !== ultimo) { ultimo = i; leer(i); escena.marcar(i); } };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    escena?.puntero(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); tocar(e);
    const v = e.target.closest?.('.vidrio'); if (v) { const r = v.getBoundingClientRect(); v.style.setProperty('--lx', e.clientX - r.left + 'px'); v.style.setProperty('--ly', e.clientY - r.top + 'px'); }
  }, { passive: true });
  addEventListener('click', tocar);

  /* Escena según la lectura */
  const actos = $$('.acto'), menu = $$('.nav nav a'), leyenda = $('#leyenda');
  const grupo = a => a.id === 'inicio' ? null : a.dataset.paso ? '#decision' : a.id === 'aporte' || a.id === 'contacto' ? '#' + a.id : '#trayectoria';
  let vigente;
  const raiz = document.documentElement, oscuro = () => raiz.dataset.tema === 'oscuro';
const ac = e => getComputedStyle(e).getPropertyValue('--ac').trim(), hitos = $$('.hito'); let elegido = null;
  const pintar = () => { const p = vigente.id === 'inicio';
    escena?.ir(vigente.dataset.escena, { color: ac(p && elegido || vigente), tinte: vigente.dataset.ent ? (oscuro() ? .14 : .1) : p && elegido ? .08 : 0, oscuro: oscuro(), paleta: p && !elegido ? hitos.map(ac) : [] }); };
  /* La ciudad de la portada toma el color del cargo que se señala o se desliza */
  const elegir = x => { if (elegido === x) return; elegido = x; const t = $('.portada h1'); if (x) t.dataset.ent = x.dataset.ent; else delete t.dataset.ent; hitos.forEach(o => o.classList.toggle('actual', o === x)); if (vigente?.id === 'inicio') pintar(); };
  hitos.forEach(x => { x.addEventListener('pointerenter', e => e.pointerType === 'mouse' && elegir(x)); x.addEventListener('pointerleave', e => e.pointerType === 'mouse' && elegir(null)); x.addEventListener('focus', () => x.matches(':focus-visible') && elegir(x)); x.addEventListener('blur', () => innerWidth > 1000 && elegir(null)); });
  const riel = $('.tiempo ol'), angosto = matchMedia('(max-width:1000px)'); let tocado = false;
  const centrar = () => { if (angosto.matches) { riel.scrollLeft = riel.scrollWidth; } else elegir(null); }; centrar(); angosto.addEventListener('change', centrar);
  riel.addEventListener('pointerdown', () => { tocado = true; });
  riel.addEventListener('scroll', () => { if (!angosto.matches || !tocado) return; const r = riel.getBoundingClientRect(), f = riel.scrollLeft / Math.max(1, riel.scrollWidth - riel.clientWidth), m = r.left + r.width * f; elegir(hitos.reduce((o, x) => { const q = x.getBoundingClientRect(), d = Math.abs(q.left + q.width * f - m); return d < o[0] ? [d, x] : o; }, [1e9, null])[1]); }, { passive: true });
  /* En pantallas angostas, el resumen se consulta por pestañas */
  const caras = $$('.vistazo>div'), barra = document.createElement('div'); barra.className = 'segmento pestanas';
  const abrir = k => { caras.forEach((c, n) => c.classList.toggle('abierta', n === k)); [...barra.children].forEach((b, n) => b.setAttribute('aria-pressed', n === k)); };
  caras.forEach((c, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = $('h2', c).textContent; b.onclick = () => abrir(k); barra.append(b); });
  $('.vistazo').prepend(barra); $('.vistazo').classList.add('lista'); abrir(0);
  /* En pantallas angostas la ciudad se atenúa al bajar, para que ningún texto quede sobre las piezas */
  const lienzo = $('canvas'), atenuar = () => { const p = angosto.matches && vigente?.id === 'inicio'; lienzo.style.opacity = p ? Math.max(.08, 1 - scrollY / 200) : ''; escena?.reposo(p && scrollY > 184); };
  addEventListener('scroll', atenuar, { passive: true }); angosto.addEventListener('change', atenuar);
  /* Girar con arrastre horizontal y mover las piezas con un toque */
  let arrastre = null; const libre = t => !t.closest?.('.marco>*,.nav,dialog,a,button');
  addEventListener('pointerdown', e => { if (e.button || !libre(e.target)) return; arrastre = { x: e.clientX, x0: e.clientX, y0: e.clientY }; if (e.pointerType === 'mouse') e.preventDefault(); });
  addEventListener('pointermove', e => { if (!arrastre) return; escena?.girar((e.clientX - arrastre.x) * (innerWidth < 1000 ? .011 : .006)); arrastre.x = e.clientX; }, { passive: true });
  addEventListener('pointerup', e => { if (arrastre && Math.hypot(e.clientX - arrastre.x0, e.clientY - arrastre.y0) < 8 && vigente.id !== 'mapa') escena?.saltar(e.clientX, e.clientY); arrastre = null; });
  addEventListener('pointercancel', () => { arrastre = null; });
  const boton = $('#tema'), rotular = () => { const t = `Cambiar a modo ${oscuro() ? 'claro' : 'oscuro'}`; boton.setAttribute('aria-label', t); boton.title = t; $('meta[name=theme-color]').content = oscuro() ? '#0c111d' : '#fcfbf8'; };
  boton.onclick = () => { raiz.dataset.tema = oscuro() ? 'claro' : 'oscuro'; try { localStorage.setItem('tema', raiz.dataset.tema); } catch (e) { /* sin almacenamiento */ } rotular(); pintar(); };
  rotular();
  const mover = () => {
    const m = innerHeight * .55, a = actos.findLast(x => x.getBoundingClientRect().top <= m) || actos[0], r = a.getBoundingClientRect();
    escena?.avance(Math.max(0, Math.min(1, (m - r.top) / r.height)));
    $('.nav').style.setProperty('--a', scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    if (a === vigente) return; vigente = a; atenuar();
    a.classList.add('activo'); actos.forEach(x => x !== a && x.id === 'mapa' && x.classList.remove('activo'));
    const ent = a.dataset.ent || ''; if (ent) document.body.dataset.ent = ent; else delete document.body.dataset.ent;
    pintar(); document.body.classList.toggle('oscuro', a.dataset.escena === 'noche');
    const n = escena && a.dataset.nota; leyenda.classList.toggle('fuera', !n); if (n) leyenda.textContent = n;
    menu.forEach(x => x.getAttribute('href') === grupo(a) ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'));
  };
  let cola; const pedir = () => { cola ||= requestAnimationFrame(() => { cola = 0; mover(); }); };
  addEventListener('scroll', pedir, { passive: true }); addEventListener('resize', pedir); mover();

  /* Vidrio líquido: el borde refracta lo que hay detrás. Solo Chromium admite filtros SVG en backdrop-filter. */
  if (window.chrome && matchMedia('(min-width:1001px) and (hover:hover)').matches && !matchMedia('(prefers-reduced-transparency: reduce)').matches) {
    const caja = $('#lentes'); let id = 0;
    const lente = el => {
      const w = el.offsetWidth, h = el.offsetHeight; if (!w || el._w === w && el._h === h) return; el._w = w; el._h = h;
      const k = 2, W = Math.ceil(w / k), H = Math.ceil(h / k), r = Math.min(parseFloat(getComputedStyle(el).borderRadius) || 24, h / 2), borde = Math.min(30, h / 2.2);
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const px = (i + .5) * k - w / 2, py = (j + .5) * k - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
        let nx, ny, d; if (qx > 0 && qy > 0) { const m = Math.hypot(qx, qy) || 1; nx = qx / m; ny = qy / m; d = r - m; } else if (qx > qy) { nx = 1; ny = 0; d = r - qx; } else { nx = 0; ny = 1; d = r - qy; }
        const f = Math.pow(Math.max(0, 1 - Math.max(0, d) / borde), 2.6), o = (j * W + i) * 4;
        im.data[o] = 128 - Math.sign(px) * nx * f * 127; im.data[o + 1] = 128 - Math.sign(py) * ny * f * 127; im.data[o + 2] = 128; im.data[o + 3] = 255;
      }
      x.putImageData(im, 0, 0);
      const n = el._f ||= 'lente' + id++; document.getElementById(n)?.closest('svg').remove();
      caja.insertAdjacentHTML('beforeend', `<svg width="0" height="0"><filter id="${n}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="56" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
      el.style.backdropFilter = `blur(3px) url(#${n}) blur(${el.matches('.tarjeta,.ficha,.linea') ? 9 : 5}px) saturate(1.6)`;
    };
    const ro = new ResizeObserver(v => v.forEach(x => lente(x.target))); $$('[data-lente]').forEach(e => ro.observe(e));
  }

  /* Visor de imágenes */
  const PIES = {
    ilsis: 'Visor del ILSIS V2: calificación por sector, ruta a pie y comparación entre lugares. Consejería de Paz, Víctimas y Reconciliación, Bogotá, 2026 (dato preliminar).',
    'pbi-pobreza': 'Visor en Power BI, página de pobreza. Fuente: Encuesta Multipropósito 2025, DANE y SDP; estimaciones de encuesta procesadas en el Observatorio Distrital de Víctimas.',
    'pbi-localidades': 'Visor en Power BI, página de localidades. Fuente: Encuesta Multipropósito 2025, DANE y SDP; en gris, las localidades sin muestra suficiente.',
    'carrusel-1': 'Carrusel sobre mercado laboral de las víctimas. Fuente: Observatorio Distrital de Víctimas con microdatos del DANE, 2024–2025 (estimación con encuesta).',
    'carrusel-2': 'Carrusel sobre mercado laboral de las víctimas. Fuente: Observatorio Distrital de Víctimas con microdatos del DANE, 2025 (estimación con encuesta).',
    'carrusel-3': 'Carrusel sobre mercado laboral de las víctimas. Fuente: Observatorio Distrital de Víctimas con microdatos del DANE, 2025 (estimación con encuesta).',
    pobreza: 'Presentación «La política pública de víctimas a través de las cifras». Incidencia de la pobreza monetaria en Bogotá, 2021–2025. Fuente: Observatorio Distrital de Víctimas.',
    'kobo-1': 'Capacitación para encuestadores de la línea base de apoyo al arriendo, 2026. Las cifras del ejemplo son ilustrativas.',
    'operativo-tiempo': 'Operativo de la línea base del piloto de apoyo al arrendamiento, Observatorio Distrital de Víctimas, 2026. Minutos esperados por módulo: estimación, no medición.',
    'operativo-calendario': 'Operativo de la línea base del piloto de apoyo al arrendamiento, Observatorio Distrital de Víctimas, 2026. Propuesta de calendario.',
    'dane-reportes': 'Visor de Seguimiento de Reportes, Dirección de Censos y Demografía del DANE, corte del 2 de junio de 2026.',
    'censo-piloto': 'Presentación del Censo Nacional de Población y Vivienda 2029, DANE, 2026. Modelo ilustrativo de tiempos de viaje con velocidades supuestas; límites del MGN 2018.',
    'censo-vigencia': 'Presentación del Censo Nacional de Población y Vivienda 2029, DANE, 2026. Estimación en miles de millones de pesos constantes de 2025.',
    'censo-componentes': 'Presentación del Censo Nacional de Población y Vivienda 2029, DANE, 2026. Distribución porcentual de la inversión estimada, 1,33 billones de pesos de 2025.',
    'dane-secop': 'Tablero en Power BI del cierre de contratos en SECOP, Dirección de Censos y Demografía del DANE. Vigencia 2024, 78 contratos; datos de la última actualización del tablero.',
    tua: 'Calculadora de la Tasa por Utilización de Agua, Ministerio de Ambiente y Desarrollo Sostenible, 2026. Ejemplo con datos supuestos; no es una liquidación oficial.'
  };
  const claves = Object.keys(PIES), d = $('#visor'); let n = 0;
  const poner = i => {
    n = (i + claves.length) % claves.length; const c = claves[n], im = $('img', d);
    im.src = `obra/${c}.jpg`; im.alt = $(`[data-ver="${c}"] img`)?.alt || PIES[c]; $('figcaption', d).textContent = PIES[c]; $('.pasar span', d).textContent = `${n + 1} de ${claves.length}`;
  };
  $$('[data-ver]').forEach(b => { if ($('img', b)) b.title = 'Ampliar'; b.addEventListener('click', () => { poner(claves.indexOf(b.dataset.ver)); d.showModal(); }); });
  $$('[data-ir]').forEach(b => b.onclick = () => poner(n + +b.dataset.ir));
  $('.cerrar').onclick = () => d.close();
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') poner(n - 1); if (e.key === 'ArrowRight') poner(n + 1); });
})();
