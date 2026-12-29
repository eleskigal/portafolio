// Escena WebGL2 sin librerías. Cada una de las 1.109 piezas es un sector catastral de Bogotá
// que se reorganiza según el momento del relato.
window.crearEscena = lienzo => {
  const gl = lienzo.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) return null;
  const { caja, s } = window.MAPA, N = s.length;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Geometría: ladrillo de 1×1 con su botón ---------- */
  const E = 232.4, piezas = []; let suma = 0;
  s.forEach(x => {
    let A = 0, cx = 0, cy = 0, mayor = 0;
    x[2].split('z').filter(Boolean).forEach(t => {
      const [m, l] = t.slice(1).split('l'), n = l.trim().split(/ /).map(Number); let [px, py] = m.split(' ').map(Number);
      const r = [[px, py]]; for (let k = 0; k + 1 < n.length; k += 2) r.push([px += n[k], py += n[k + 1]]);
      let a = 0, X = 0, Y = 0; r.forEach((p, k) => { const q = r[(k + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; a += c / 2; X += (p[0] + q[0]) * c; Y += (p[1] + q[1]) * c; });
      A += Math.abs(a); if (Math.abs(a) > mayor) { mayor = Math.abs(a); cx = X / (6 * a); cy = Y / (6 * a); }
    });
    suma += A / E / E; piezas.push({ x: (cx - caja[0] / 2) / E, z: (cy - caja[1] / 2) / E });
  });
  // Cada sector ocupa la casilla libre más cercana a su centro, para que la ciudad quede armada en cuadrícula.
  const PASO = Math.sqrt(suma / N) * .97, ocupada = new Set();
  const mx0 = piezas.reduce((a, q) => a + q.x, 0) / N, mz0 = piezas.reduce((a, q) => a + q.z, 0) / N;
  [...piezas].sort((a, b) => Math.hypot(a.x - mx0, a.z - mz0) - Math.hypot(b.x - mx0, b.z - mz0)).forEach(q => {
    const cx = Math.round(q.x / PASO), cz = Math.round(q.z / PASO); let mejor = null, md = 1e9;
    for (let R = 0; R < 40 && (!mejor || (R - 1) * PASO < md); R++) for (let u = -R; u <= R; u++) for (let v = -R; v <= R; v++) {
      if (Math.max(Math.abs(u), Math.abs(v)) !== R || ocupada.has((cx + u) + ',' + (cz + v))) continue;
      const d = Math.hypot((cx + u) * PASO - q.x, (cz + v) * PASO - q.z); if (d < md) { md = d; mejor = [cx + u, cz + v]; }
    }
    ocupada.add(mejor + ''); q.x = mejor[0] * PASO; q.z = mejor[1] * PASO;
  });
  const vert = [], LADOS = 12;
  const cara = (a, b, c, d, n, i, t = 0) => [a, b, c, a, c, d].forEach(q => vert.push(q[0], q[1], q[2], i, ...n, t));
  for (let i = 0; i < N; i++) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    cara(...q.map(c => [...c, 1]), [0, 1, 0], i); cara(...q.map(c => [...c, 0]), [0, -1, 0], i);
    q.forEach((a, k) => { const b = q[(k + 1) % 4]; cara([...a, 0], [...a, 1], [...b, 1], [...b, 0], [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], i); });
    for (let k = 0; k < LADOS; k++) {
      const [A, B] = [k, k + 1].map(m => [Math.cos(m / LADOS * 2 * Math.PI), Math.sin(m / LADOS * 2 * Math.PI)]);
      [[A, 0], [A, 1], [B, 1], [A, 0], [B, 1], [B, 0]].forEach(([c, t]) => vert.push(c[0], c[1], t, i, c[0], 0, c[1], 1));
      [[0, 0], A, B].forEach(c => vert.push(c[0], c[1], 1, i, 0, 1, 0, 1));
    }
  }
  const base = vert.length / 8;
  [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(p => vert.push(p[0] * 60, p[1] * 60, 0, -1, 0, 1, 0, 0));

  /* ---------- Sombreadores ---------- */
  const VS = `#version 300 es
  precision highp float; precision highp sampler2D;
  layout(location=0) in vec4 a; layout(location=1) in vec4 b;
  uniform sampler2D E; uniform mat4 V, L; uniform float sombra;
  out vec3 w, c, v, n; out vec4 l; flat out float suelo, boton;
  void main(){ vec3 p; suelo=0.; boton=b.w; c=vec3(1); n=b.xyz; v=vec3(a.xy,0.);
    if(a.w<0.){ p=vec3(a.x,0.,a.y); suelo=1.; }
    else { int i=int(a.w+.5); vec4 e=texelFetch(E,ivec2(i,0),0), k=texelFetch(E,ivec2(i,1),0), y=texelFetch(E,ivec2(i,2),0);
      vec3 q=b.w>.5 ? vec3(a.x*e.w*.62, e.z+a.z*e.w*.42, a.y*e.w*.62) : vec3(a.x*e.w, a.z*e.z, a.y*e.w);
      float g=y.z, C=cos(g), S=sin(g); q=vec3(q.x*C-q.y*S, q.x*S+q.y*C, q.z); n=vec3(n.x*C-n.y*S, n.x*S+n.y*C, n.z);
      v.z=(e.z-a.z*e.z)/(2.4*e.w);
      p=q+vec3(e.x,y.x,e.y); c=k.rgb; }
    w=p; l=L*vec4(p,1); gl_Position=(sombra>.5?L:V)*vec4(p,1); }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  in vec3 w, c, v, n; in vec4 l; flat in float suelo, boton; out vec4 o;
  uniform sampler2DShadow Z; uniform vec3 fondo, ojo; uniform float sombra, noche, bruma, escala;
  void main(){ if(sombra>.5){ o=vec4(1); return; }
    vec3 m=normalize(n);
    vec3 q=l.xyz*.5+.5; float s=0.; float abre=suelo>.5?.0022:.0009; for(int i=-2;i<3;i++) for(int j=-2;j<3;j++) s+=texture(Z,vec3(q.xy+vec2(i,j)*abre,q.z-.0028)); s/=25.;
    if(any(greaterThan(abs(l.xy),vec2(1)))) s=1.;
    vec3 L=normalize(vec3(-.55,1.,.42)), ver=normalize(ojo-w); float d=max(dot(m,L),0.);
    vec3 r; if(suelo>.5) r=fondo*mix(mix(.92,.74,noche),1.,s);
    else { float amb=mix(.66,.5,noche), dir=mix(.46,.44,noche); r=c*(amb+dir*d*s);
      vec2 a=abs(v.xy); float lejos=clamp(1.-fwidth(v.z)*2.2,0.,1.);
      if(boton<.5){
        if(abs(n.y)<.5||abs(v.z)>.001){ // costados: junta entre ladrillos y arista vertical
          float f=fract(v.z), jz=min(f,1.-f); r*=1.-.17*lejos*(1.-smoothstep(.0,.07,jz)); r*=1.-.07*lejos*smoothstep(.8,1.,min(a.x,a.y)); }
        else { float e=max(a.x,a.y), h=length(v.xy); r*=1.+.05*smoothstep(.8,1.,e)-.12*(1.-smoothstep(.6,.86,h)); }
      } else if(n.y>.5) r*=1.05;
      float br=pow(max(dot(m,normalize(L+ver)),0.),36.); r+=vec3(.26,.25,.23)*br*s;
      float calor=step(.35,c.r-c.b); r=mix(r,c*1.12,noche*calor*.5); }
    float f=smoothstep(13.,32.,length(ojo-w)*escala); o=vec4(mix(r,fondo,max(f,bruma)),1); }`;
  const comp = (tipo, src) => { const h = gl.createShader(tipo); gl.shaderSource(h, src); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); return h; };
  const pr = gl.createProgram(); gl.attachShader(pr, comp(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, comp(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const U = n => gl.getUniformLocation(pr, n), u = Object.fromEntries(['E', 'V', 'L', 'Z', 'fondo', 'ojo', 'sombra', 'noche', 'bruma', 'escala'].map(n => [n, U(n)]));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vert), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
  const tex = (w, h, i, f, t, d, fil) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, fil); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return x; };
  const act = new Float32Array(N * 12), SM = 2048;
  gl.activeTexture(gl.TEXTURE1); const tz = tex(SM, SM, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.activeTexture(gl.TEXTURE0); const te = tex(N, 3, gl.RGBA32F, gl.RGBA, gl.FLOAT, act, gl.NEAREST);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tz, 0); gl.drawBuffers([gl.NONE]);
  gl.uniform1i(u.E, 0); gl.uniform1i(u.Z, 1); gl.enable(gl.DEPTH_TEST);

  /* ---------- Matrices ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const norm = v => { const m = Math.hypot(...v); return v.map(x => x / m); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mira = (e, t) => { const z = norm(e.map((v, i) => v - t[i])), x = norm(cr([0, 1, 0], z)), y = cr(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -pt(x, e), -pt(y, e), -pt(z, e), 1]); };
  const luz = mul(new Float32Array([1 / 8, 0, 0, 0, 0, 1 / 8, 0, 0, 0, 0, -2 / 30, 0, 0, 0, -1, 1]), mira([-6.6, 12, 5], [0, 0, 0]));

  /* ---------- Formaciones ---------- */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  let ambar = hex('#f59e0b'), oscuro = false, tinte = 0; const piedra = hex('#f1ede6'), gris = hex('#c9c6c0'), azul = hex('#374151'), marino = hex('#1d2a44');
  const tonos = ['#f59e0b', '#79808d', '#8f95a0', '#a3a8b0', '#b5b8be', '#c5c6c9', '#d3d3d2', '#dfddda', '#e9e6e1', '#f1ede6'].map(hex);
  const azar = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const nota = (i, e) => s[i][3 + e][0], dec = (i, e) => s[i][3 + e][2];
  // En modo oscuro los neutros se invierten; en cada entidad toman un poco de su color.
  let paleta = [];
  const PIZARRA = [.2, .23, .31], CLARO = [.88, .89, .92];
  const neutro = c => { let r = c; if (oscuro) { const t = 1 - (c[0] + c[1] + c[2]) / 3; r = PIZARRA.map((p, k) => p + (CLARO[k] - p) * t); } return tinte ? r.map((x, k) => x + (ambar[k] - x) * .16) : r; };
  // Altura en ladrillos completos, o en placas de un tercio cuando la pieza es baja.
  const armar = (h, l) => { const b = 2.4 * l, n = h / b; return n < .9 ? Math.max(1, Math.round(n * 3)) * b / 3 : Math.round(n) * b; };
  // pieza: x, z, alto, medio lado, color, altura desde el suelo, giro
  const P = (x, z, h, lado, col, y = 0, g = 0) => [x, z, armar(h, lado), lado, ...(col === ambar || col === marino || col.fijo ? col : neutro(col)), 1, y, 0, g, 0];
  const LM = PASO * .49, mapa = (h, col) => i => P(piezas[i].x, piezas[i].z, h(i), LM, col(i));
  const alto = (i, e) => .04 + Math.pow(Math.max(nota(i, e) - 12, 0) / 70, 2) * 1.35;
  const reja = (i, c, n, p, x0 = 0, z0 = 0) => [x0 + (i % c - (c - 1) / 2) * p, z0 + (Math.floor(i / c) - (Math.ceil(n / c) - 1) / 2) * p];
  const orden = [...s.keys()].sort((a, b) => azar(a, 3) - azar(b, 3)), pos = []; orden.forEach((v, k) => pos[v] = k);
  const disco = []; for (let u = -24; u <= 24; u++) for (let v = -24; v <= 24; v++) disco.push([u, v]); disco.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const tono = d => d === 1 ? ambar : tonos[d - 1], UNO = s.findIndex(x => x[3][1] === 1);
  const CAMBIO = 499;
  let etapa = 0;
  const F = {
    portada: i => { const f = Math.max(0, -piezas[i].z / 5 + .02 + piezas[i].x * .1), y = f > 0 ? Math.pow(f, 1.5) * (1 + 3.6 * azar(i, 1)) : 0; return P(piezas[i].x + y * .35 * (azar(i, 2) - .3), piezas[i].z, alto(i, 0), LM, dec(i, 0) < 4 ? (paleta.length ? paleta[Math.floor(azar(i, 21) * paleta.length)] : ambar) : tonos[dec(i, 0) - 1], y, y * .3 * (azar(i, 4) - .5)); },
    pregunta: mapa(i => i === UNO ? 1.1 : .05, i => i === UNO ? ambar : piedra),
    datos: i => P((azar(i, 1) - .5) * 7.4, (azar(i, 2) - .5) * 7.4, .1 + azar(i, 5) * .22, .1, i % 14 ? [piedra, gris, tonos[1], azul][Math.floor(azar(i, 6) * 4)] : ambar, .1 + azar(i, 3) * 4.2, (azar(i, 7) - .5) * 5),
    depurar: i => { const p = reja(pos[i], 37, N, .19); return P(p[0], p[1], .09, .0935, [tonos[1], tonos[5], piedra][Math.floor(pos[i] / 370)] || piedra); },
    medir: mapa(i => alto(i, etapa) * 1.25, i => { const v = Math.max(0, Math.min(1, (nota(i, etapa) - 15) / 60)); return piedra.map((c, k) => c + (azul[k] - c) * v); }),
    hallazgo: i => { const k = pos[i], a = k < CAMBIO, p = a ? reja(k, 20, CAMBIO, .17, -1.95) : reja(k - CAMBIO, 20, N - CAMBIO, .17, 1.95); return P(p[0], p[1], a ? .6 : .07, .0835, a ? ambar : piedra); },
    decidir: mapa(i => alto(i, etapa), i => tono(dec(i, etapa))),
    registros: i => { const k = pos[i], c = Math.floor(k / 225), p = reja(k % 225, 15, 225, .27); return P(p[0], p[1], .3, .133, c === 4 ? ambar : c % 2 ? piedra : tonos[2], c * .62); },
    cruce: i => { const k = pos[i], l = k % 2, m = Math.floor(k / 2), p = reja(m, 22, 555, .165, l ? 2.05 : -2.05), h = .12 + azar(m, 9) * .75, no = azar(m, 8) > .9; return P(l ? p[0] : 2 * -2.05 - p[0], p[1], h, .081, no ? ambar : l ? tonos[2] : piedra); },
    agua: i => { const p = reja(pos[i], 34, N, .2); return P(p[0], p[1], .45, .0985, tonos[2]); },
    focal: i => { const k = pos[i], c = k < 110, q = disco[c ? k : k + 96], r = Math.hypot(...q) * .185; return P(q[0] * .185, q[1] * .185, c ? 1.1 : .4 - r * .08, .091, c ? ambar : tonos[2 + Math.min(7, Math.floor(r * 1.7))]); },
    alerta: i => { const k = pos[i], b = k % 6, m = Math.floor(k / 6), q = [m % 14 - 6.5, Math.floor(m / 14) - 6.5], borde = Math.max(Math.abs(q[0]), Math.abs(q[1])) / 7, nivel = [.6, .9, .5, 1.6, .7, .85][b]; return P((b % 3 - 1) * 2.75 + q[0] * .17, (b < 3 ? -1.4 : 1.4) + q[1] * .17, nivel * (1.12 - borde * .85), .0835, b === 3 ? ambar : tonos[b % 2 ? 3 : 7]); },
    avance: i => { const k = pos[i], c = k % 37, p = reja(k, 37, N, .185), n = Math.floor(c / 9.25); return P(p[0], p[1], .2 + n * .5, .091, n === 3 ? ambar : [piedra, tonos[6], tonos[3]][n]); },
    empresa: i => { const k = pos[i], c = k % 37, p = reja(k, 37, N, .185), h = .75 + .4 * Math.sin(c * .42) + c * .02 - .6 * Math.exp(-Math.pow((c - 15) / 4, 2)); return P(p[0], p[1], Math.max(.08, h), .091, Math.abs(c - 15) < 3 ? ambar : c % 2 ? piedra : gris); },
    noche: mapa(i => alto(i, 0), i => dec(i, 0) === 1 ? ambar : marino)
  };
  // Cámara: acimut, elevación, distancia, altura del objetivo, noche, bruma
  const C = {
    portada: [-.5, .62, 19, .6], pregunta: [-.25, .85, 16, 0], datos: [.35, .32, 14.5, 1.7], depurar: [.55, .62, 16, 0], medir: [.75, .6, 17, .2], hallazgo: [.1, .74, 18.5, 0], decidir: [0, 1.12, 17.5, 0],
    registros: [.7, .42, 12, 1.2], cruce: [.08, .62, 18.5, 0], agua: [.7, .5, 15.5, .2], focal: [.5, .62, 13.5, 0], alerta: [.9, .75, 15.5, .2], avance: [-.6, .5, 15.5, .5], empresa: [-.45, .46, 15.5, .4],
    fondo: [.3, 1.05, 21, 0, 0, .95], noche: [-.9, .4, 13.5, .3, 1, .93]
  };
  F.fondo = F.decidir;

  /* ---------- Animación ---------- */
  const de = new Float32Array(N * 12), a = new Float32Array(N * 12), ret = Float32Array.from({ length: N }, (_, i) => azar(i, 11));
  let actual = '', t0 = 0, DUR = quieto ? 1 : 1700, bote = .35, giro = 0, giroS = 0, ola = null, vivo = false, W, H, dpr, V, ojo = [0, 0, 0], desX = 0, desY = 0;
  const cam = [...C.portada, 0, 0], punt = [0, 0], pd = [0, 0]; let avance = 0; const velo = [0, 0, 0, 0];
  const calcular = () => { for (let i = 0; i < N; i++) a.set(F[actual](i), i * 12); };
  const cubica = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const medir = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.75); W = lienzo.clientWidth; H = lienzo.clientHeight;
    lienzo.width = W * dpr; lienzo.height = H * dpr; pedir();
  };
  const cuadro = ahora => {
    vivo = false; let sigue = false;
    const g = Math.min(1, (ahora - t0) / DUR), dt = Math.min(.25, (ahora - (cuadro.u || ahora - 16)) / 1000); cuadro.u = ahora;
    for (let i = 0; i < N; i++) {
      const e = cubica(Math.max(0, Math.min(1, g * 1.45 - ret[i] * .45))), j = i * 12;
      for (let k = 0; k < 12; k++) act[j + k] = de[j + k] + (a[j + k] - de[j + k]) * e;
      act[j + 8] += Math.sin(Math.PI * e) * bote * ret[i] * (g < 1 ? 1 : 0);
      if (ola) { const r = Math.hypot(act[j] - ola.x, act[j + 1] - ola.z), q = (ahora - ola.t) / 1000 * 4.2 - r; if (q > 0 && q < 1.5) act[j + 8] += Math.sin(Math.PI * q / 1.5) * .8 * Math.exp(-r * .3); }
      if (actual === 'agua') { const x = a[j], z = a[j + 1], o = Math.sin(Math.hypot(x + 1.6, z - .8) * 2.5 - (quieto ? 0 : ahora * .0011)); act[j + 2] += e * o * .3; const m = e * Math.max(0, (o - .86) / .14); for (let k = 0; k < 3; k++) act[j + 4 + k] += (ambar[k] - act[j + 4 + k]) * m; }
    }
    if (ola) { if (ahora - ola.t > 2600) ola = null; sigue = true; }
    if (g < 1 || (!quieto && actual === 'portada') || (actual === 'agua' && !quieto)) sigue = true;
    const c = [...C[actual], 0, 0].slice(0, 6), v = quieto ? 1 : 1 - Math.exp(-dt * 3.6);
    if (oscuro) c[4] = 1; else if (C[actual].length < 5) c[4] = 0; if (C[actual].length < 6) c[5] = 0;
    c[0] += (avance - .5) * .3; for (let k = 0; k < 6; k++) { const d = c[k] - cam[k]; cam[k] += d * v; if (Math.abs(d) > .002) sigue = true; }
    for (let k = 0; k < 4; k++) { const d = (k < 3 ? ambar[k] : actual === 'noche' ? 0 : tinte) - velo[k]; velo[k] += d * v; if (Math.abs(d) > .002) sigue = true; }
    for (let k = 0; k < 2; k++) { const d = punt[k] - pd[k]; pd[k] += d * (1 - Math.exp(-dt * 4)); if (Math.abs(d) > .004) sigue = true; }
    // En escritorio la escena se corre a la derecha; en teléfono, hacia arriba.
    const ancho = W > 1000, centro = actual === 'fondo' || actual === 'noche', mx = ancho && !centro ? (actual === 'portada' ? .46 : .36) : 0, my = ancho ? (actual === 'portada' ? .3 : 0) : centro ? 0 : actual === 'portada' ? .17 : .42;
    if (!cuadro.ya) { desX = mx; desY = my; cuadro.ya = 1; } desX += (mx - desX) * v; desY += (my - desY) * v; if (Math.abs(mx - desX) + Math.abs(my - desY) > .002) sigue = true;
    giroS += (giro - giroS) * (quieto ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(giro - giroS) > .002) sigue = true;
    const az = cam[0] + giroS + (actual === 'portada' && !quieto ? Math.sin(ahora * .00025) * .28 : 0) + pd[0] * .07, el = cam[1] + pd[1] * .04, R = cam[2] * (ancho ? 1 : actual === 'portada' ? (W / H < .7 ? 1.42 : 1.2) : W / H < .7 ? 1.4 : 1.15), T = [0, cam[3], 0];
    ojo = [Math.sin(az) * Math.cos(el) * R, T[1] + Math.sin(el) * R, Math.cos(az) * Math.cos(el) * R];
    const f = 1 / Math.tan(.29), n = 1, le = 70;
    V = mul(new Float32Array([f * H / W, 0, 0, 0, 0, f, 0, 0, -desX, -desY, (le + n) / (n - le), -1, 0, 0, 2 * le * n / (n - le), 0]), mira(ojo, T));
    const dia = [.975, .965, .945], no = [.047, .067, .114], fd = dia.map((x, k) => { const y = x + (no[k] - x) * cam[4]; return y + (velo[k] - y) * velo[3]; });
    // Texturas de estado, reordenadas por filas
    const tx = cuadro.t || (cuadro.t = new Float32Array(N * 12));
    for (let i = 0; i < N; i++) for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) tx[(r * N + i) * 4 + k] = act[i * 12 + r * 4 + k];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, te); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 3, gl.RGBA, gl.FLOAT, tx);
    gl.uniformMatrix4fv(u.V, false, V); gl.uniformMatrix4fv(u.L, false, luz);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(u.sombra, 1); gl.drawArrays(gl.TRIANGLES, 0, base);
    gl.bindTexture(gl.TEXTURE_2D, tz);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, lienzo.width, lienzo.height); gl.clearColor(...fd, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(u.sombra, 0); gl.uniform1f(u.noche, cam[4]); gl.uniform1f(u.bruma, cam[5]); gl.uniform1f(u.escala, 15 / R); gl.uniform3fv(u.fondo, fd); gl.uniform3fv(u.ojo, ojo);
    gl.drawArrays(gl.TRIANGLES, 0, vert.length / 8);
    if (sigue) pedir();
  };
  const pedir = () => { if (!vivo) { vivo = true; requestAnimationFrame(cuadro); } };
  let clave = '';
  const ir = (nombre, aspecto, forzar) => {
    if (aspecto) { const n = [aspecto.color, aspecto.tinte, aspecto.oscuro, aspecto.paleta].join(); if (n !== clave) { clave = n; forzar = true; ambar = hex(aspecto.color); tinte = aspecto.tinte; oscuro = aspecto.oscuro; paleta = (aspecto.paleta || []).map(h => Object.assign(hex(h), { fijo: 1 })); } }
    if (nombre === actual && !forzar) return;
    const primera = !actual, igual = nombre === actual && aspecto; DUR = quieto ? 1 : primera ? 2600 : igual ? 650 : 1700; bote = igual ? 0 : .35; if (!igual) giro = 0;
    actual = nombre; de.set(act); calcular();
    // La primera vez las piezas caen y se arman; con movimiento reducido aparecen en su sitio.
    if (primera) { de.set(a); if (!quieto) for (let i = 0; i < N; i++) { const j = i * 12; de[j] += (azar(i, 31) - .5) * 5; de[j + 1] += (azar(i, 32) - .5) * 5; de[j + 8] += 5 + azar(i, 33) * 9; de[j + 10] = (azar(i, 34) - .5) * 5; } act.set(de); }
    t0 = performance.now(); pedir();
  };
  // Sector más cercano al puntero, proyectando el centro de cada pieza
  const cerca = (px, py, radio) => {
      let m = radio * radio, r = null; if (!V) return r;
      for (let i = 0; i < N; i++) { const j = i * 12, x = act[j], y = act[j + 2], z = act[j + 1], q = V[3] * x + V[7] * y + V[11] * z + V[15], X = ((V[0] * x + V[4] * y + V[8] * z + V[12]) / q * .5 + .5) * W, Y = (.5 - (V[1] * x + V[5] * y + V[9] * z + V[13]) / q * .5) * H, d = (X - px) ** 2 + (Y - py) ** 2; if (d < m) { m = d; r = i; } }
      return r;
    };
  new ResizeObserver(medir).observe(lienzo);
  return {
    ir, etapa: e => { etapa = e; if (actual === 'decidir') ir(actual, null, true); },
    girar: d => { giro += d; pedir(); },
    saltar: (px, py) => { const i = cerca(px, py, 90); if (i === null || quieto) return false; ola = { x: act[i * 12], z: act[i * 12 + 1], t: performance.now() }; pedir(); return true; },
    avance: v => { avance = v; pedir(); },
    puntero: (x, y) => { punt[0] = x; punt[1] = y; if (!quieto) pedir(); },
    marcar: i => { if (actual !== 'decidir') return; calcular(); if (i !== null) a.set(oscuro ? [1, 1, 1] : [.17, .16, .15], i * 12 + 4); for (let k = 0; k < N; k++) for (let c = 4; c < 7; c++) { de[k * 12 + c] = a[k * 12 + c]; } pedir(); },
    buscar: (px, py) => cerca(px, py, 34)
  };
};
