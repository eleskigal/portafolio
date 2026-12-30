// Escena WebGL2 sin librerías. Cada una de las 1.109 piezas es un sector catastral de Bogotá
// que se reorganiza según el momento del relato.
window.crearEscena = lienzo => {
  const gl = lienzo.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' }), movil = matchMedia('(pointer:coarse),(max-width:1000px)').matches;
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
    vec3 q=l.xyz*.5+.5; float s=0.; float abre=(suelo>.5?.0044:.0018)/float(${movil ? 1 : 2}); for(int i=-${movil ? 1 : 2};i<=${movil ? 1 : 2};i++) for(int j=-${movil ? 1 : 2};j<=${movil ? 1 : 2};j++) s+=texture(Z,vec3(q.xy+vec2(i,j)*abre,q.z-.0028)); s/=${movil ? '9.' : '25.'};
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
  const act = new Float32Array(N * 12), SM = movil ? 1024 : 2048;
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

  /* ---------- Figuras: cada entidad se arma con la historia que cuenta ----------
     pon coloca una columna (casilla x, z; alto y base en ladrillos); cubo, un ladrillo de un volumen macizo.
     Lo que queda encerrado no se dibuja y las piezas que sobran esperan bajo el piso. */
  const fijo = h => Object.assign(hex(h), { fijo: 1 });
  const K = { agua: fijo('#3b8dc6'), claro: fijo('#6bb3de'), arena: fijo('#e3cf9f'), hoja: fijo('#3f9a5c'), hoja2: fijo('#2f7f4b'), tronco: fijo('#8a6647'), vela: fijo('#fffaf0'), vidrio: fijo('#5b7894'), pista: fijo('#5a6270') };
  const PLACA = 1 / 3, listas = {};
  const figura = (t, f) => {
    const q = [], v = new Map(), pon = (x, z, n, c, y = 0, m = 0, g = 1) => q.push([x, z, n, c, y, m, g]), cubo = (x, y, z, c) => v.set([x, y, z].join(), [x, y, z, c]);
    f(pon, cubo);
    v.forEach(([x, y, z, c]) => { if (![[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(d => v.has([x + d[0], y + d[1], z + d[2]].join()))) pon(x, z, 1, c, y + PLACA); });
    if (q.length > N) console.warn('Figura con piezas de más:', q.length); return { t, q };
  };
  const arbol = (pon, x, z, y, grande) => { const h = azar(x * 7 + z, 5) > .5 ? K.hoja : K.hoja2; pon(x, z, 1, K.tronco, y); if (grande) { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) pon(x + a, z + b, 1, h, y + 1); pon(x, z, 1, h, y + 2); } else pon(x, z, 1.67, h, y + 1, 0, 1.15); };
  const FIG = {
    // Ambiente: el agua baja de la montaña, llena el lago y sigue su curso
    agua: () => figura(.1, pon => {
      const arboles = [];
      for (let x = -15; x < 15; x++) for (let z = -15; z < 15; z++) {
        const a = Math.atan2(z - 3, x - 1), d = Math.hypot((x - 1) * .86, z - 3) / (8 + 1.3 * Math.sin(2 * a + .6) + .8 * Math.sin(3 * a));
        const m = 8 * Math.exp(-((x + 9) ** 2 + (z + 12) ** 2) / 34) + 5.5 * Math.exp(-((x - 8) ** 2 + (z + 14) ** 2) / 26);
        const baja = z < -2 && Math.abs(x - (-6 + (z + 15) * .42 + Math.sin(z * .7))) < 1.1, sale = z > 7 && Math.abs(x - (6 + (z - 8) * .5)) < 1.2;
        if (d < 1 || baja || sale) { pon(x, z, baja && d >= 1 ? Math.max(.67, Math.round(m * .7)) : .67, d < .55 ? K.agua : azar(x * 31 + z, 9) > .35 ? K.agua : K.claro, 0, 1); continue; }
        const h = 1 + Math.round(m), costa = d < 1.16 && m < 1;
        pon(x, z, costa ? .67 : h, costa ? K.arena : m > 5 ? K.vela : m > 2.6 ? gris : azar(x * 17 + z, 4) > .45 ? 'a' : K.hoja);
        if (!costa && m < 1.6 && d > 1.32 && Math.max(Math.abs(x + .5), Math.abs(z + .5)) < 14 && arboles.length < 24 && azar(x * 13 + z * 5, 6) > .5 && arboles.every(o => Math.hypot(o[0] - x, o[1] - z) > 3)) { arboles.push([x, z]); arbol(pon, x, z, h, true); }
      }
      for (let x = 0; x < 5; x++) for (let z = 3; z < 5; z++) if (x || z === 3) pon(x, z, .67, K.tronco, .9, 2);
      pon(2, 3, 4, K.tronco, 1.57, 2, .5); pon(3, 3, 2.67, K.vela, 2, 2); pon(4, 3, 1.33, K.vela, 2, 2);
    }),
    // Víctimas: un barrio en ladera, porque detrás de cada registro hay un hogar
    barrio: () => figura(.105, pon => {
      for (let x = -14; x < 14; x++) for (let z = -13; z < 11; z++) {
        const hx = (x + 14) % 6, hz = (z + 13) % 5, fila = Math.floor((z + 13) / 5), nivel = (4 - fila) * .67 + PLACA, casa = hx < 4 && hz < 3, cual = Math.floor((x + 14) / 6) + fila * 5;
        if (!casa) { pon(x, z, nivel, hz > 2 ? tonos[5] : tonos[7]); if (hx === 4 && hz === 2 && cual % 2) arbol(pon, x, z, nivel); continue; }
        const muro = hz === 1 ? 3 : 2, hueco = hz === 2 && (hx === 1 || hx === 3);
        if (hueco) { pon(x, z, nivel, tonos[7]); pon(x, z, 1, hx === 1 ? K.tronco : K.vidrio, nivel); pon(x, z, 1, K.vela, nivel + 1); } else pon(x, z, nivel + muro, K.vela);
        pon(x, z, PLACA, cual % 3 ? 'a' : fijo('#d98f1f'), nivel + muro);
      }
    }),
    // DANE: un calendario de 41 casillas, una por reporte del visor
    calendario: () => figura(.092, (pon, cubo) => {
      for (let x = -17; x < 18; x++) for (let z = -5; z < 7; z++) pon(x, z, PLACA, tonos[6]);
      for (let x = 0; x < 29; x++) for (let y = 0; y < 23; y++) {
        const c = Math.floor((x - 1) / 4), f = Math.floor((y - 1) / 3), k = (5 - f) * 7 + c, dia = x > 0 && x < 28 && y > 0 && y < 18 && (x - 1) % 4 < 3 && (y - 1) % 3 < 2 && k < 41;
        cubo(x - 14, y, 0, y > 18 ? 'a' : dia ? [3, 10, 18, 25, 33].includes(k) ? 'a' : tonos[4] : K.vela);
      }
      for (const x of [-10, -4, 4, 10]) pon(x, 0, 2, azul, 23 + PLACA);
    }),
    // Igualdad: personas, y entre ellas las que un programa debe reconocer
    personas: () => figura(.112, pon => {
      for (let x = -15; x < 15; x++) for (let z = -10; z < 10; z++) pon(x, z, PLACA, tonos[7]);
      for (let c = 0; c < 10; c++) for (let f = 0; f < 9; f++) {
        const si = [4, 12, 17, 25, 31, 38, 43, 46, 54, 59, 65, 70, 78, 82, 87].includes(f * 10 + c), x = -15 + c * 3 + (f % 2), z = -9 + f * 2, h = azar(f * 10 + c, 3) > .75 ? .67 : 1, t = si ? 'a' : tonos[3 + Math.floor(azar(f * 10 + c, 8) * 3)];
        for (const k of [0, 1]) { pon(x + k, z, h, si ? marino : azul, PLACA); pon(x + k, z, 1.33, t, PLACA + h); }
        pon(x + .5, z, .67, si ? K.arena : tonos[7], PLACA + h + 1.33, 0, 1.1);
      }
    }),
    // Aeronáutica: un avión que despega y los demás en la pista
    avion: () => figura(.105, (pon, cubo) => {
      for (let x = -20; x < 20; x++) for (let z = -8; z < 8; z++) pon(x, z, PLACA, Math.abs(z + .5) < 1 && (x + 20) % 6 < 3 ? K.vela : Math.abs(z + .5) > 7 ? K.vela : K.pista);
      const Y = 6;
      for (let x = -12; x < 13; x++) for (let z = -1; z < 2; z++) for (let y = 0; y < 3; y++) { const punta = x > 11 || x < -10; if (punta && (z || y === (x > 0 ? 2 : 0))) continue; cubo(x, Y + y, z, y === 1 && z && x > -9 && x < 10 && x % 2 === 0 ? K.vidrio : x > 9 && y === 2 ? K.vidrio : y ? 'a' : K.vela); }
      for (const l of [-1, 1]) {
        for (let k = 2; k < 12; k++) { const x0 = Math.round(4 - k * .75), c = k < 5 ? 5 : k < 9 ? 4 : 3; for (let j = 0; j < c; j++) cubo(x0 - j, Y, l * k, k > 10 ? 'a' : gris); }
        for (let k = 2; k < 6; k++) for (let j = 0; j < 2; j++) cubo(-9 - Math.floor(k / 2) - j + 1, Y + 1, l * k, gris);
        for (let j = 0; j < 3; j++) cubo(2 - j, Y - 1, l * 5, azul);
      }
      for (let y = 3; y < 7; y++) for (let j = 0; j < 3; j++) cubo(-8 - Math.floor(y / 1.6) - j + 2, Y + y, 0, 'a');
      // Torre de control: la supervisión que alcanza a ver la señal
      for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) { const eje = x > 0 && x < 4 && z > 0 && z < 4; for (let y = 0; y < 14; y++) if (y > 9 || eje) cubo(x + 13, y, z - 8, y === 11 || y === 12 ? K.vidrio : y === 13 ? 'a' : y === 10 ? gris : K.vela); }
    }),
    // Educación: libros que sostienen un birrete
    libros: () => figura(.112, (pon, cubo) => {
      const libro = (y, w, d, dx, dz, col) => { for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) for (let k = 0; k < 4; k++) { const tapa = k === 0 || k === 3, lomo = z === d - 1; if (!tapa && !lomo && (x === 0 || x === w - 1 || z === 0)) continue; cubo(x - (w >> 1) + dx, y + k, z - (d >> 1) + dz, tapa || lomo ? col : K.vela); } };
      libro(0, 18, 13, 0, 0, 'a'); libro(4, 16, 11, 1, 0, azul);
      for (let x = -4; x < 5; x++) for (let z = -4; z < 5; z++) for (let y = 8; y < 10; y++) if (Math.hypot(x, z) < 4.7) cubo(x + 1, y, z, marino);
      for (let x = -7; x < 8; x++) for (let z = -7; z < 8; z++) if (Math.abs(x) < 7 && Math.abs(z) < 7) cubo(x + 1, 10, z, marino);
      pon(1, 0, .67, 'a', 11 + PLACA); for (let k = 1; k < 7; k++) pon(1 + k, k, PLACA, 'a', 11 + PLACA); pon(8, 6, 3.33, 'a', 8.33, 0, .8); pon(8, 6, 1, K.arena, 7.33, 0, 1.1);
    }),
    // Paquirri: un negocio en marcha, visto por dentro de sus cuentas
    tienda: () => figura(.115, (pon, cubo) => {
      for (let x = -12; x < 12; x++) for (let z = -7; z < 9; z++) pon(x, z, PLACA, z > 5 ? tonos[4] : tonos[7]);
      for (let x = -8; x < 9; x++) for (let z = -5; z < 5; z++) for (let y = 0; y < 8; y++) {
        const muro = x === -8 || x === 8 || z === -5 || z === 4; if (!muro && y !== 7) continue;
        const frente = z === 4, puerta = frente && x > -2 && x < 2 && y < 5, vitrina = frente && !puerta && Math.abs(x) > 2 && Math.abs(x) < 7 && y > 0 && y < 4, lado = Math.abs(x) === 8 && y > 2 && y < 5 && (z === -2 || z === 1);
        cubo(x, y, z, puerta ? (x === 1 && y === 2 ? K.arena : K.tronco) : vitrina || lado ? K.vidrio : y === 7 ? tonos[4] : K.vela);
      }
      for (let x = -8; x < 9; x++) for (let k = 0; k < 3; k++) pon(x, 5 + k, .67, (x + 8) % 4 < 2 ? 'a' : K.vela, 5.67 - k * .5);
      for (let x = -5; x < 6; x++) for (let y = 8; y < 10; y++) cubo(x, y, 4, Math.abs(x) < 5 && y === 9 && x % 2 === 0 ? K.vela : 'a');
      for (const [x, z] of [[-11, 5], [10, 5], [-11, -5], [10, -5]]) arbol(pon, x, z, PLACA, true);
    })
  };
  const lista = n => listas[n] ||= FIG[n]();
  const dibujar = n => i => { const { t, q } = lista(n), o = q[pos[i]], b = 2.4 * t; if (!o) return P((azar(i, 1) - .5) * 4, (azar(i, 2) - .5) * 4, .1, t * .9, piedra, -2);
    const [x, z, h, c, y, , g] = o, r = P((x + .5) * 2 * t, (z + .5) * 2 * t, .1, t * .985 * g, c === 'a' ? ambar : c, y * b); r[2] = h * b; return r; };

  const F = {
    ...Object.fromEntries(Object.keys(FIG).map(n => [n, dibujar(n)])),
    portada: i => { const f = Math.max(0, -piezas[i].z / 5 + .02 + piezas[i].x * .1), y = f > 0 ? Math.pow(f, 1.5) * (1 + 3.6 * azar(i, 1)) : 0; return P(piezas[i].x, piezas[i].z, alto(i, 0), LM, dec(i, 0) < 4 ? (paleta.length ? paleta[Math.floor(azar(i, 21) * paleta.length)] : ambar) : tonos[dec(i, 0) - 1], y); },
    pregunta: mapa(i => i === UNO ? 1.1 : .05, i => i === UNO ? ambar : piedra),
    datos: i => P((azar(i, 1) - .5) * 7.4, (azar(i, 2) - .5) * 7.4, .1 + azar(i, 5) * .22, .1, i % 14 ? [piedra, gris, tonos[1], azul][Math.floor(azar(i, 6) * 4)] : ambar, .1 + azar(i, 3) * 4.2, (azar(i, 7) - .5) * 5),
    depurar: i => { const p = reja(pos[i], 37, N, .19); return P(p[0], p[1], .09, .0935, [tonos[1], tonos[5], piedra][Math.floor(pos[i] / 370)] || piedra); },
    medir: mapa(i => alto(i, etapa) * 1.25, i => { const v = Math.max(0, Math.min(1, (nota(i, etapa) - 15) / 60)); return piedra.map((c, k) => c + (azul[k] - c) * v); }),
    hallazgo: i => { const k = pos[i], a = k < CAMBIO, p = a ? reja(k, 20, CAMBIO, .17, -1.95) : reja(k - CAMBIO, 20, N - CAMBIO, .17, 1.95); return P(p[0], p[1], a ? .6 : .07, .0835, a ? ambar : piedra); },
    decidir: mapa(i => alto(i, etapa), i => tono(dec(i, etapa))),
    noche: mapa(i => alto(i, 0), i => dec(i, 0) === 1 ? ambar : marino)
  };
  // Cámara: acimut, elevación, distancia, altura del objetivo, noche, bruma
  const C = {
    portada: [-.5, .62, 19, .6], pregunta: [-.25, .85, 16, 0], datos: [.35, .32, 14.5, 1.7], depurar: [.55, .62, 16, 0], medir: [.75, .6, 17, .2], hallazgo: [.1, .74, 18.5, 0], decidir: [0, 1.12, 17.5, 0],
    barrio: [.55, .6, 15.5, .3], calendario: [.5, .3, 15.5, 2.3], agua: [.45, .72, 16, .1], personas: [.5, .55, 15.5, .2], avion: [.6, .42, 17, 1.6], libros: [.55, .42, 13.5, 1.3], tienda: [.5, .42, 14, 1],
    fondo: [.3, 1.05, 21, 0, 0, .95], noche: [-.9, .4, 13.5, .3, 1, .93]
  };
  F.fondo = F.decidir;

  /* ---------- Animación ---------- */
  const de = new Float32Array(N * 12), a = new Float32Array(N * 12), ret = Float32Array.from({ length: N }, (_, i) => azar(i, 11));
  let actual = '', t0 = 0, DUR = quieto ? 1 : 1700, bote = .35, giro = 0, giroS = 0, ola = null, vivo = false, W, H, dpr, V, ojo = [0, 0, 0], desX = 0, desY = 0;
  const cam = [...C.portada, 0, 0], punt = [0, 0], pd = [0, 0]; let avance = 0; const velo = [0, 0, 0, 0];
  const calcular = () => { for (let i = 0; i < N; i++) a.set(F[actual](i), i * 12); };
  const cubica = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  let calidad = 1, nitido = false, reposo = false, solo = false, lentos = 0, vistos = 0;
  const medir = () => {
    dpr = Math.min(devicePixelRatio || 1, movil ? 1.6 : 1.75) * (nitido ? 1 : calidad); W = lienzo.clientWidth; H = lienzo.clientHeight;
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; } pedir();
  };
  const cuadro = ahora => {
    vivo = false; let sigue = false;
    // En teléfono, el giro de fondo va a 30 cuadros por segundo para no gastar batería.
    if (movil && solo && ahora - cuadro.u < 30) { pedir(); return; }
    // Si el equipo no alcanza, baja la resolución de la escena y no la fluidez.
    if (!solo && cuadro.u && calidad > .75) { const d = ahora - cuadro.u; if (d < 200) { vistos++; if (d > 27) lentos++; } if (vistos >= 40) { if (lentos > 26) { calidad -= .15; vivo = true; medir(); vivo = false; } vistos = lentos = 0; } }
    const g = Math.min(1, (ahora - t0) / DUR), dt = Math.min(.25, (ahora - (cuadro.u || ahora - 16)) / 1000); cuadro.u = ahora;
    const mov = actual === 'agua' ? lista('agua').q : null;
    for (let i = 0; i < N; i++) {
      const e = cubica(Math.max(0, Math.min(1, g * 1.45 - ret[i] * .45))), j = i * 12;
      for (let k = 0; k < 12; k++) act[j + k] = de[j + k] + (a[j + k] - de[j + k]) * e;
      act[j + 8] += Math.sin(Math.PI * e) * bote * ret[i] * (g < 1 ? 1 : 0);
      if (ola) { const r = Math.hypot(act[j] - ola.x, act[j + 1] - ola.z), q = (ahora - ola.t) / 1000 * 4.2 - r; if (q > 0 && q < 1.5) act[j + 8] += Math.sin(Math.PI * q / 1.5) * .8 * Math.exp(-r * .3); }
      if (mov?.[pos[i]]?.[5]) { const barca = mov[pos[i]][5] > 1, x = barca ? .45 : a[j], z = barca ? .8 : a[j + 1], o = Math.sin(Math.hypot(x + 1.6, z - .8) * 2.5 - (quieto ? 0 : ahora * .0011)); act[j + 8] += e * (o * .022 - .022); if (!barca) { const m = e * Math.max(0, (o - .7) / .3) * .5; for (let k = 0; k < 3; k++) act[j + 4 + k] += (K.claro[k] - act[j + 4 + k]) * m; } }
    }
    if (ola) { if (ahora - ola.t > 2600) ola = null; sigue = true; }
    const fondo = !quieto && !reposo && (actual === 'portada' || actual === 'agua'); if (g < 1) sigue = true;
    const c = [...C[actual], 0, 0].slice(0, 6), v = quieto ? 1 : 1 - Math.exp(-dt * 3.6);
    if (oscuro) c[4] = 1; else if (C[actual].length < 5) c[4] = 0; if (C[actual].length < 6) c[5] = 0;
    c[0] += (avance - .5) * .3; for (let k = 0; k < 6; k++) { const d = c[k] - cam[k]; cam[k] += d * v; if (Math.abs(d) > .002) sigue = true; }
    for (let k = 0; k < 4; k++) { const d = (k < 3 ? ambar[k] : actual === 'noche' ? 0 : tinte) - velo[k]; velo[k] += d * v; if (Math.abs(d) > .002) sigue = true; }
    for (let k = 0; k < 2; k++) { const d = punt[k] - pd[k]; pd[k] += d * (1 - Math.exp(-dt * 4)); if (Math.abs(d) > .004) sigue = true; }
    // En escritorio la escena se corre a la derecha; en teléfono, hacia arriba.
    const ancho = W > 1000, centro = actual === 'fondo' || actual === 'noche', mx = ancho && !centro ? (actual === 'portada' ? .46 : .36) : 0, my = ancho ? (actual === 'portada' ? .3 : 0) : centro ? 0 : actual === 'portada' ? .17 : FIG[actual] ? .37 : .43;
    if (!cuadro.ya) { desX = mx; desY = my; cuadro.ya = 1; } desX += (mx - desX) * v; desY += (my - desY) * v; if (Math.abs(mx - desX) + Math.abs(my - desY) > .002) sigue = true;
    giroS += (giro - giroS) * (quieto ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(giro - giroS) > .002) sigue = true;
    const az = cam[0] + giroS + (actual === 'portada' && !quieto ? Math.sin(ahora * .00025) * .28 : 0) + pd[0] * .07, el = cam[1] + pd[1] * .04, R = cam[2] * (ancho ? 1 : actual === 'portada' ? (W / H < .7 ? 1.42 : 1.2) : FIG[actual] ? (W / H < .7 ? 1.85 : 1.3) : W / H < .7 ? 1.72 : 1.25), T = [0, cam[3], 0];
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
    solo = fondo && !sigue; if (sigue || fondo) { if (nitido) { nitido = false; if (calidad < 1) { vivo = true; medir(); vivo = false; } } pedir(); }
    else if (!nitido) { nitido = true; if (calidad < 1) medir(); }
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
    reposo: v => { if (v !== reposo) { reposo = v; if (!v) pedir(); } },
    girar: d => { giro += d; pedir(); },
    saltar: (px, py) => { const i = cerca(px, py, 90); if (i === null || quieto) return false; ola = { x: act[i * 12], z: act[i * 12 + 1], t: performance.now() }; pedir(); return true; },
    avance: v => { avance = v; pedir(); },
    puntero: (x, y) => { punt[0] = x; punt[1] = y; if (!quieto) pedir(); },
    marcar: i => { if (actual !== 'decidir') return; calcular(); if (i !== null) a.set(oscuro ? [1, 1, 1] : [.17, .16, .15], i * 12 + 4); for (let k = 0; k < N; k++) for (let c = 4; c < 7; c++) { de[k * 12 + c] = a[k * 12 + c]; } pedir(); },
    buscar: (px, py) => cerca(px, py, 34)
  };
};
