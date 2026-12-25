import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { letra, TOTAL } from './regras.js';
import { criarRevelacao } from './revelacao.js';

const CORES = { B: '#c8202f', I: '#f0b93a', N: '#1b7f4e', G: '#2467a8', O: '#8f3a86' };
const R_GLOBO = 1.5, R_BOLA = 0.215, R_HEROI = 1.42;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, clamp, smoothstep } = THREE.MathUtils;
const suave = (t) => 1 - (1 - t) ** 3;
const vaiVem = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

// Mesma árvore em toda abertura: aleatório com semente fixa.
let semente = 7;
const acaso = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);

export function criarCena(canvas, reduzido, glifos) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  let nitidez = Math.min(devicePixelRatio, 2);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1a2c');
  scene.fog = new THREE.Fog('#0b1a2c', 15, 34);
  // só as peças brilhantes recebem o reflexo de estúdio: neve e árvore ficam na luz da noite
  const envMap = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
  scene.add(new THREE.HemisphereLight('#7fa6d8', '#24384f', 0.75));
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80);

  const lua = new THREE.DirectionalLight('#cfe0ff', 1.25);
  lua.position.set(-7, 10, 6);
  lua.castShadow = true;
  lua.shadow.mapSize.set(2048, 2048);
  Object.assign(lua.shadow.camera, { left: -11, right: 11, top: 8, bottom: -7, near: 1, far: 30 });
  lua.shadow.bias = -0.0005;
  lua.shadow.normalBias = 0.03;
  scene.add(lua);

  const malha = (geo, mat, pai = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  };
  const ouro = new THREE.MeshStandardMaterial({ color: '#e2ab45', metalness: 1, roughness: 0.24, envMap, envMapIntensity: 0.95 });
  const misteriosa = new THREE.MeshStandardMaterial({ color: '#f0b93a', metalness: 1, roughness: 0.16, envMap });
  const laca = new THREE.MeshStandardMaterial({ color: '#8d1420', roughness: 0.32, envMap, envMapIntensity: 0.5 });

  // Neve no chão, com ondulação leve
  const geoChao = new THREE.PlaneGeometry(70, 40, 90, 60).rotateX(-Math.PI / 2);
  const pc = geoChao.attributes.position;
  for (let i = 0; i < pc.count; i++) {
    const x = pc.getX(i), z = pc.getZ(i);
    pc.setY(i, (Math.sin(x * 0.55 + z * 0.3) * 0.12 + Math.sin(x * 0.21 - z * 0.5) * 0.2) * smoothstep(-z, 1, 9) - 0.01);
  }
  geoChao.computeVertexNormals();
  malha(geoChao, new THREE.MeshStandardMaterial({ color: '#b9cde6', roughness: 1 })).castShadow = false;

  // ---------- Globo ----------
  const globo = new THREE.Group();
  const CENTRO = V(0, 2.42, 0);
  const gaiola = new THREE.Group();
  gaiola.position.copy(CENTRO);
  globo.add(gaiola);
  for (let k = 0; k < 7; k++) malha(new THREE.TorusGeometry(R_GLOBO + 0.03, 0.017, 8, 96), ouro, gaiola).rotation.x = (k * Math.PI) / 7;
  for (const x of [-0.8, 0, 0.8]) {
    const aro = malha(new THREE.TorusGeometry(Math.sqrt((R_GLOBO + 0.03) ** 2 - x * x), x ? 0.02 : 0.034, 8, 96), ouro, gaiola);
    aro.rotation.y = Math.PI / 2;
    aro.position.x = x;
  }
  const eixo = (compr, x, pai, y = 0, raio = 0.06) => {
    const m = malha(new THREE.CylinderGeometry(raio, raio, compr, 20), ouro, pai);
    m.rotation.z = Math.PI / 2;
    m.position.set(x, y, 0);
  };
  eixo(0.5, -R_GLOBO - 0.22, gaiola);
  eixo(0.62, R_GLOBO + 0.28, gaiola);
  malha(new THREE.BoxGeometry(0.08, 0.75, 0.13), ouro, gaiola).position.set(R_GLOBO + 0.56, -0.32, 0);
  eixo(0.36, R_GLOBO + 0.74, gaiola, -0.64, 0.035);
  malha(new THREE.SphereGeometry(0.14, 24, 18), laca, gaiola).position.set(R_GLOBO + 0.94, -0.64, 0);
  for (const s of [-1, 1]) {
    const x = s * (R_GLOBO + 0.27);
    malha(new THREE.CylinderGeometry(0.085, 0.13, CENTRO.y - 0.3, 24), laca, globo).position.set(x, (CENTRO.y + 0.3) / 2, 0);
    malha(new THREE.SphereGeometry(0.15, 24, 18), ouro, globo).position.set(x, CENTRO.y, 0);
  }
  malha(new THREE.CylinderGeometry(2.05, 2.15, 0.3, 64), laca, globo).position.y = 0.15;
  malha(new THREE.TorusGeometry(2.07, 0.03, 10, 96).rotateX(Math.PI / 2), ouro, globo).position.y = 0.3;
  const calha = malha(new THREE.CylinderGeometry(0.29, 0.29, 1.5, 28, 1, true, Math.PI / 2, Math.PI), ouro.clone(), globo);
  calha.material.side = THREE.DoubleSide;
  calha.rotation.x = -Math.PI / 2 + 0.28;
  calha.rotation.order = 'YXZ';
  calha.rotation.y = 0;
  calha.position.set(0, 0.62, 0.55);
  scene.add(globo);

  // ---------- Bolas ----------
  function pintarBola(n, px) {
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d'), m = px / 2;
    g.fillStyle = CORES[letra(n)];
    g.fillRect(0, 0, px, px);
    g.fillStyle = '#fffaf0';
    g.beginPath(); g.arc(m, m, px * 0.36, 0, 7); g.fill();
    g.fillStyle = '#14202e';
    g.textAlign = 'center';
    g.font = `${px * 0.19}px Alfa`;
    g.fillText(letra(n), m, px * 0.335);
    g.font = `${px * 0.36}px Alfa`;
    g.fillText(n, m, px * 0.665);
    // traço embaixo do 6 e do 9, como nas bolas de verdade
    if (n === 6 || n === 9) g.fillRect(px * 0.39, px * 0.71, px * 0.22, px * 0.028);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }
  // Projeção plana na frente e atrás: o número não deforma na curva da bola.
  function esferaPlana(seg) {
    const g = new THREE.SphereGeometry(1, seg, seg / 2), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i) <= 0.5 ? (1 + p.getX(i)) / 2 : 1 + (1 - p.getX(i)) / 2, p.getY(i) / 2 + 0.5); // 0 a 1 na frente, 1 a 2 atrás: sem emenda
    return g;
  }
  const geoBola = esferaPlana(32), geoHeroi = esferaPlana(96);
  const geoCapa = new THREE.CylinderGeometry(0.17, 0.19, 0.16, 24);
  const geoArgola = new THREE.TorusGeometry(0.1, 0.025, 10, 28);

  // Esmalte brilhante na cor e fosco no disco branco: reflexo nunca cobre o número.
  const fosco = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(0,42,0)'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgb(0,230,0)'; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    return t;
  })();
  const bolas = [];
  for (let n = 1; n <= TOTAL; n++) {
    const m = malha(geoBola, new THREE.MeshStandardMaterial({ map: pintarBola(n, 256), roughnessMap: fosco, envMap, envMapIntensity: 0.55 }));
    m.scale.setScalar(R_BOLA);
    m.quaternion.random();
    const capa = new THREE.Group();
    malha(geoCapa, ouro, capa).position.y = 1.04;
    malha(geoArgola, ouro, capa).position.y = 1.2;
    capa.visible = false;
    m.add(capa);
    bolas[n] = { n, m, capa, dentro: true, p: V(), ant: V(), v: V() };
    noGlobo(bolas[n]);
  }
  function noGlobo(b) {
    do b.p.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); while (b.p.length() > 0.98);
    b.p.multiplyScalar(R_GLOBO - R_BOLA);
    b.v.set(0, 0, 0);
    b.dentro = true;
    b.capa.visible = false;
    b.m.scale.setScalar(R_BOLA);
  }

  // Física simples por posição, no espaço do globo.
  let giro = 0;
  const d = V(), eixoRot = V(), q = new THREE.Quaternion();
  function passo(dt) {
    const vivas = bolas.filter((b) => b.dentro), lim = R_GLOBO - R_BOLA;
    for (const b of vivas) {
      b.v.y -= 9 * dt;
      if (giro > 0.01) {
        const forca = clamp(b.p.length() / lim, 0, 1) ** 2 * dt * 7 * giro;
        b.v.y += (-b.p.z * 6.2 - b.v.y) * forca;
        b.v.z += (b.p.y * 6.2 - b.v.z) * forca;
        b.v.x += (Math.random() - 0.5) * 60 * dt * giro;
        b.v.y += (Math.random() - 0.3) * 34 * dt * giro;
      }
      b.ant.copy(b.p);
      b.p.addScaledVector(b.v, dt);
    }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < vivas.length; i++) for (let j = i + 1; j < vivas.length; j++) {
        const a = vivas[i].p, b = vivas[j].p;
        d.subVectors(b, a);
        const l2 = d.lengthSq();
        if (l2 < 4 * R_BOLA * R_BOLA && l2 > 1e-9) {
          const l = Math.sqrt(l2);
          d.multiplyScalar((R_BOLA - l / 2) / l);
          a.sub(d); b.add(d);
        }
      }
      for (const b of vivas) if (b.p.length() > lim) b.p.setLength(lim);
    }
    for (const b of vivas) {
      b.v.subVectors(b.p, b.ant).divideScalar(dt).multiplyScalar(giro > 0.01 ? 0.997 : 0.97);
      const vel = b.v.length();
      if (giro <= 0.01 && vel < 0.12) { b.p.copy(b.ant); b.v.multiplyScalar(0.5); continue; } // assenta sem tremer
      eixoRot.set(b.v.z, 0, -b.v.x);
      if (eixoRot.lengthSq() > 1e-8) b.m.quaternion.premultiply(q.setFromAxisAngle(eixoRot.normalize(), (vel * dt) / R_BOLA * 0.6));
    }
  }

  // ---------- Árvore ----------
  const ALT = 4.35, arvore = new THREE.Group();
  const raioEm = (h) => (1 - h) ** 0.85 * 1.72 * (0.8 + 0.2 * (1 - ((h * 7) % 1)));
  const noCone = (h, a, folga = 0) => V(Math.sin(a) * (raioEm(h) + folga), 0.45 + h * (ALT - 0.45), Math.cos(a) * (raioEm(h) + folga));
  {
    const N = 3400, geo = new THREE.ConeGeometry(0.085, 0.62, 5).translate(0, 0.31, 0);
    const galhos = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), N);
    const o = new THREE.Object3D(), cor = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const h = 1 - Math.sqrt(1 - acaso()), a = acaso() * Math.PI * 2, r = raioEm(h), fundo = acaso() * 0.3;
      const compr = 0.62 * (1 - h * 0.45);
      const y = 0.45 + h * (ALT - 0.45);
      o.position.set(Math.sin(a) * Math.max(0, r - compr * 0.85 - fundo), y + 0.2, Math.cos(a) * Math.max(0, r - compr * 0.85 - fundo));
      d.set(Math.sin(a) + (acaso() - 0.5) * 0.7, -0.42 + (acaso() - 0.5) * 0.5 + h * 0.5 + smoothstep(h, 0.86, 1) * 2.5, Math.cos(a) + (acaso() - 0.5) * 0.7).normalize();
      o.quaternion.setFromUnitVectors(V(0, 1, 0), d);
      o.scale.set(1, compr / 0.62, 1);
      o.updateMatrix();
      galhos.setMatrixAt(i, o.matrix);
      const neve = d.y > -0.3 && acaso() < 0.2;
      galhos.setColorAt(i, neve ? cor.set('#dbe8f5') : cor.setHSL(0.39 + acaso() * 0.04, 0.55, 0.1 + acaso() * 0.12));
    }
    galhos.castShadow = galhos.receiveShadow = true;
    arvore.add(galhos);
    malha(new THREE.CylinderGeometry(0.17, 0.22, 0.9, 16), new THREE.MeshStandardMaterial({ color: '#4a2c1a', roughness: 0.9 }), arvore).position.y = 0.4;
    const forma = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.14 : 0.33, a = (i * Math.PI) / 5;
      forma[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
    }
    const estrela = malha(new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 2 }),
      new THREE.MeshStandardMaterial({ color: '#ffd46b', emissive: '#ffab2e', emissiveIntensity: 1.1, metalness: 0.3, roughness: 0.3 }), arvore);
    estrela.position.set(0, ALT + 0.36, 0);
  }
  // 75 lugares bem espalhados na frente: cada um é o ponto mais longe dos já escolhidos.
  const lugares = [];
  {
    const cand = Array.from({ length: 700 }, () => {
      const h = 1 - Math.sqrt(1 - acaso() * 0.95), a = (acaso() - 0.5) * 2.7;
      return { p: noCone(h, a, 0.02), a, longe: Infinity };
    });
    let ult = cand[0];
    while (lugares.length < TOTAL) {
      lugares.push(ult);
      for (const c of cand) c.longe = Math.min(c.longe, c.p.distanceTo(ult.p));
      ult = cand.reduce((m, c) => (c.longe > m.longe ? c : m));
    }
  }
  const texLuz = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.18, '#ffe9b8'); gr.addColorStop(0.4, '#ffb84a55'); gr.addColorStop(1, '#ffb84a00');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const pontos = (lista, op) => {
    const p = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lista), new THREE.PointsMaterial({ transparent: true, depthWrite: false, ...op }));
    p.frustumCulled = false;
    return p;
  };
  const luzes = [0, 1, 2].map((k) => {
    const lista = Array.from({ length: 60 }, (_, i) => { const h = ((i * 3 + k) / 180) ** 1.25 * 0.95; return noCone(h, (i * 3 + k) * 0.47, 0.13); });
    const p = pontos(lista, { map: texLuz, size: 0.46, blending: THREE.AdditiveBlending });
    arvore.add(p);
    return p;
  });
  const brilhoArvore = new THREE.PointLight('#ffb45a', 16, 7);
  brilhoArvore.position.set(0, 1.8, 2.4);
  arvore.add(brilhoArvore);
  scene.add(arvore);

  // Pinheiros ao fundo, já dentro da névoa
  const matFundo = new THREE.MeshStandardMaterial({ color: '#1a3c50', roughness: 1 });
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group(), s = 0.9 + acaso() * 1.1;
    for (let k = 0; k < 4; k++) {
      const m = malha(new THREE.ConeGeometry(1.15 - k * 0.24, 1.35, 9), matFundo, g);
      m.position.y = 0.9 + k * 0.72;
      m.castShadow = false;
    }
    g.position.set((i - 12.5) * 1.35 + acaso(), -0.2, -8 - acaso() * 6);
    g.scale.setScalar(s);
    scene.add(g);
  }

  // Neve caindo
  const flocos = pontos(Array.from({ length: 420 }, () => V((Math.random() - 0.5) * 24, Math.random() * 8, Math.random() * 12 - 9)),
    { map: texLuz.clone(), color: '#dfeeff', size: 0.07, opacity: 0.75 });
  if (!reduzido) scene.add(flocos);

  // Confete do bingo
  const N_CONF = 260, confete = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N_CONF);
  const papeis = Array.from({ length: N_CONF }, (_, i) => {
    confete.setColorAt(i, new THREE.Color(['#c8202f', '#f0b93a', '#fffaf0', '#1b7f4e'][i % 4]));
    return { p: V(), v: V(), r: V() };
  });
  confete.visible = false;
  confete.frustumCulled = false;
  scene.add(confete);
  let tFesta = 0;

  // ---------- Animações ----------
  const tweens = new Set();
  const anima = (dur, fn) => new Promise((ok) => {
    if (reduzido) { fn(1); ok(); return; }
    tweens.add({ t: 0, dur, fn, ok });
  });

  const HEROI = V(0, 2.42, 1.6);
  const revelacao = criarRevelacao({ canvas, scene, camera, anima, envMap, glifos, cores: CORES });
  let atual = null, usados = 0;

  function vestir(b, heroi) {
    if (heroi) {
      b.pequena = b.m.material.map;
      b.m.material.map = pintarBola(b.n, 1024);
      b.m.geometry = geoHeroi;
    } else if (b.pequena) {
      b.m.material.map.dispose();
      b.m.material.map = b.pequena;
      b.pequena = null;
      b.m.geometry = geoBola;
    }
  }
  function pendurar(b) {
    const l = lugares[usados++], de = b.m.position.clone(), s0 = b.m.scale.x;
    const giraAte = l.a * 0.45;
    return anima(0.95, (t) => {
      const k = vaiVem(t), destino = l.p.clone().add(arvore.position);
      b.m.position.lerpVectors(de, destino, k);
      b.m.position.y += Math.sin(k * Math.PI) * 0.7;
      b.m.position.z += Math.sin(k * Math.PI) * 0.9;
      b.m.scale.setScalar(lerp(s0, 0.135, k));
      b.m.rotation.set(0, giraAte * k + Math.PI * 2 * k, 0);
      if (t === 1) vestir(b, false);
    });
  }
  function virarHeroi(b) {
    b.dentro = false;
    b.capa.visible = true;
    b.m.position.copy(HEROI);
    b.m.rotation.set(0, 0, 0);
    b.m.scale.setScalar(R_HEROI);
    atual = b;
  }

  // ev: globo(seg), letra, tambor, batida, numero. É a cena que dita a hora de cada som.
  async function sortearNoGlobo(n, ev) {
    const b = bolas[n];
    if (atual) pendurar(atual);
    atual = null;
    if (reduzido) { vestir(b, true); virarHeroi(b); ev.numero(); return; }

    ev.globo(1.9);
    await anima(1.9, (t) => { giro = smoothstep(t, 0, 0.12) * (1 - smoothstep(t, 0.72, 1)); });
    giro = 0;

    b.dentro = false;
    vestir(b, true);
    renderer.initTexture(b.m.material.map);
    const pintada = b.m.material;
    b.m.material = misteriosa; // dourada e lisa: nem a cor entrega a letra
    const base = globo.position, de = b.p.clone().add(CENTRO).add(base);
    const boca = V(0, CENTRO.y - R_GLOBO - 0.1, 0.05).add(base), ponta = V(0, 0.66, 1.15).add(base);
    await anima(0.3, (t) => b.m.position.lerpVectors(de, boca, t * t));
    await anima(0.38, (t) => { b.m.position.lerpVectors(boca, ponta, t ** 1.4); b.m.rotateX(0.18); });
    const alvo = revelacao.CENTRO, s0 = b.m.scale.x;
    const curva = new THREE.CubicBezierCurve3(ponta, ponta.clone().add(V(0.6, 0.1, 2.6)), alvo.clone().add(V(-1.8, 1.5, 0.6)), alvo);
    await anima(0.95, (t) => {
      const k = suave(t);
      curva.getPoint(k, b.m.position);
      b.m.scale.setScalar(lerp(s0, 0.85, k));
      revelacao.preparar(k);
    });
    const saiu = revelacao.mostrar(n, letra(n), b.m, ev, () => {
      b.m.material = pintada;
      b.capa.visible = true;
      anima(0.6, (t) => {
        const k = suave(t);
        b.m.position.copy(HEROI);
        b.m.rotation.set(0, (1 - k) * -Math.PI * 2, 0);
        b.m.scale.setScalar(lerp(0.3, R_HEROI, k));
      });
    });
    await saiu;
    await anima(0.2, () => {});
    virarHeroi(b);
  }

  // Desempate: a bola do jogo sai de cena e o palco escurece até o fim.
  function abrirDesempate() {
    if (atual) atual.m.visible = false;
    return anima(0.5, revelacao.preparar);
  }
  function fecharDesempate() {
    tFesta = 0;
    revelacao.limparPedra();
    if (atual) atual.m.visible = true;
    return anima(0.6, (t) => revelacao.preparar(1 - t)); // mais longo que abrir: cancelar logo não deixa o palco escuro
  }

  function restaurar(lista) {
    lista.forEach((n, i) => {
      const b = bolas[n];
      if (i === lista.length - 1) { vestir(b, true); virarHeroi(b); return; }
      b.dentro = false;
      b.capa.visible = true;
      const l = lugares[usados++];
      b.lugar = l;
      b.m.scale.setScalar(0.135);
      b.m.rotation.set(0, l.a * 0.45, 0);
    });
    posicionar();
  }
  function posicionar() { for (const b of bolas) if (b?.lugar) b.m.position.copy(b.lugar.p).add(arvore.position); }

  function reiniciar() {
    tFesta = 0;
    usados = 0;
    atual = null;
    for (const t of [...tweens]) { t.fn(1); t.ok(); }
    tweens.clear();
    for (const b of bolas) if (b && !b.dentro) { vestir(b, false); b.lugar = null; noGlobo(b); }
  }
  function festa() {
    if (reduzido) return;
    tFesta = 6;
    for (const c of papeis) {
      const lado = Math.random() < 0.5 ? -1 : 1;
      c.p.set(lado * 3.2, 0.4, 2.5);
      c.v.set((Math.random() - 0.5) * 9, 5.5 + Math.random() * 5, (Math.random() - 0.5) * 3);
      c.r.set(Math.random() * 6, Math.random() * 6, 3 + Math.random() * 7);
    }
  }

  function medir() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(nitidez);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // três peças lado a lado: se a tela for estreita, a câmera recua
    const alto = Math.max(5.9, 13.4 / camera.aspect), tg = Math.tan(THREE.MathUtils.degToRad(13));
    camera.position.set(0, 3.1, alto / 2 / tg);
    camera.lookAt(0, 2.2, 0);
    camera.updateProjectionMatrix();
    const meia = (alto * camera.aspect) / 2;
    globo.position.x = -Math.min(meia - 2.6, 6.1);
    arvore.position.x = Math.min(meia - 2.0, 6);
    posicionar();
  }
  new ResizeObserver(medir).observe(canvas);
  medir();

  renderer.compile(scene, camera);

  // Assenta as bolas antes do primeiro quadro
  for (let i = 0; i < 180; i++) passo(1 / 90);

  const o = new THREE.Object3D(), fl = flocos.geometry.attributes.position;
  let antes = performance.now(), lento = 0, quadros = 0;
  renderer.setAnimationLoop(() => {
    const agora = performance.now(), real = (agora - antes) / 1000, dt = Math.min(real, 0.25), s = agora / 1000;
    antes = agora;

    for (const t of [...tweens]) {
      t.t = Math.min(1, t.t + real / t.dur);
      t.fn(t.t);
      if (t.t === 1) { tweens.delete(t); t.ok(); }
    }
    gaiola.rotation.x += giro * 6.2 * dt;
    const passos = Math.min(4, Math.max(1, Math.round(dt * 120)));
    for (let i = 0; i < passos; i++) passo(1 / 120);
    for (const b of bolas) if (b?.dentro) b.m.position.copy(b.p).add(CENTRO).add(globo.position);

    if (!reduzido) {
      luzes.forEach((l, k) => { l.material.opacity = 0.72 + 0.28 * Math.sin(s * (tFesta > 0 ? 11 : 1.5) + k * 2.1); });
      for (let i = 0; i < fl.count; i++) {
        let y = fl.getY(i) - dt * (0.35 + (i % 7) * 0.05);
        if (y < 0) y += 8;
        fl.setY(i, y);
        fl.setX(i, fl.getX(i) + Math.sin(s * 0.6 + i) * dt * 0.12);
      }
      fl.needsUpdate = true;
    }
    confete.visible = tFesta > 0;
    if (tFesta > 0) {
      tFesta -= dt;
      papeis.forEach((c, i) => {
        c.v.y = Math.max(c.v.y - 9 * dt, -1.7);
        c.v.x *= 1 - dt * 0.7;
        c.p.addScaledVector(c.v, dt);
        o.position.copy(c.p);
        o.rotation.set(c.r.x + s * c.r.z, c.r.y + s * 2, 0);
        o.scale.setScalar(c.p.y > 0 ? Math.min(1, tFesta) : 0);
        o.updateMatrix();
        confete.setMatrixAt(i, o.matrix);
      });
      confete.instanceMatrix.needsUpdate = true;
    }
    revelacao.quadro(dt, s);
    renderer.render(scene, camera);

    // Computador fraco: baixa a nitidez depois de 60 quadros abaixo de ~28 fps
    lento += dt > 0.036 ? 1 : 0;
    if (++quadros === 90) {
      if (lento > 60 && nitidez > 0.6) { nitidez *= 0.75; renderer.shadowMap.enabled = nitidez > 0.7; medir(); }
      lento = quadros = 0;
    }
  });

  return { sortear: sortearNoGlobo, restaurar, reiniciar, festa, abrirDesempate, fecharDesempate, pedra: revelacao.pedra, limparPedra: revelacao.limparPedra };
}
