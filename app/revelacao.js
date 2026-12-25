// Revelação em 3D: a bola dourada estoura na letra, depois os algarismos batem na tela um a um.
import * as THREE from 'three';
import { Font } from './lib/FontLoader.js';

const Z = 3.2, CENTRO = new THREE.Vector3(0, 2.42, Z);
const { lerp, smoothstep } = THREE.MathUtils;
const passaVolta = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; // passa um pouco e volta

function textura(px, pinta) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  pinta(c.getContext('2d'), px / 2);
  return new THREE.CanvasTexture(c);
}

export function criarRevelacao({ canvas, scene, camera, anima, envMap, glifos, cores }) {
  const fonte = new Font(glifos);
  const lateral = new THREE.MeshStandardMaterial({ color: '#e2ab45', metalness: 1, roughness: 0.22, envMap, envMapIntensity: 1.1 });
  const face = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, envMap, envMapIntensity: 0.55 });
  const palco = new THREE.Group();
  palco.position.copy(CENTRO);
  scene.add(palco);

  // Peças prontas desde a abertura, para o primeiro sorteio não engasgar.
  function peca(txt, material) {
    const g = new THREE.ExtrudeGeometry(fonte.generateShapes(txt, 1), { depth: 0.24, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.022, bevelSegments: 4 });
    g.center();
    const m = new THREE.Mesh(g, [material, lateral]);
    m.visible = false;
    g.computeBoundingBox();
    m.userData.larg = g.boundingBox.max.x - g.boundingBox.min.x;
    palco.add(m);
    return m;
  }
  const letras = Object.fromEntries(Object.entries(cores).map(([l, c]) => [l, peca(l, face(c))]));
  const marfim = face('#fff6e4');
  // três jogos de algarismos por causa de 11, 22, 33... e da pedra 100
  const digitos = [0, 1, 2].map(() => Array.from({ length: 10 }, (_, d) => peca(String(d), marfim)));

  // Escurece tudo que está atrás da revelação
  const noite = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: '#050d18', transparent: true, opacity: 0, depthWrite: false, fog: false }));
  noite.position.set(0, 2.4, 2.25);
  noite.visible = false;
  const noiteChao = new THREE.Mesh(new THREE.PlaneGeometry(60, 9).rotateX(-Math.PI / 2), noite.material); // a neve à frente do véu
  noiteChao.position.set(0, -2.398, 6.75 - 2.25);
  noite.add(noiteChao);
  scene.add(noite);
  const escurecer = (v) => { noite.material.opacity = v * 0.8; noite.visible = v > 0; };

  const luz = new THREE.PointLight('#fff1d6', 0, 14, 1.4);
  luz.position.set(-2.4, 5, 7.5);
  scene.add(luz);

  const brilho = (tex, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    m.position.set(0, 0, z);
    m.renderOrder = 2;
    palco.add(m);
    return m;
  };
  const raios = brilho(textura(512, (g, m) => {
    g.translate(m, m);
    const gr = g.createRadialGradient(0, 0, 20, 0, 0, m);
    gr.addColorStop(0, '#ffffffd0'); gr.addColorStop(0.45, '#ffffff40'); gr.addColorStop(1, '#ffffff00');
    g.fillStyle = gr;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, w = 0.05 + (i % 3) * 0.035;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, m, a - w, a + w); g.fill();
    }
  }), -0.7);
  raios.scale.setScalar(9);
  const clarao = brilho(textura(256, (g, m) => {
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, '#fff2cfcc'); gr.addColorStop(1, '#ffd98000');
    g.fillStyle = gr; g.fillRect(0, 0, 2 * m, 2 * m);
  }), 0.9);
  const onda = brilho(textura(512, (g, m) => {
    const gr = g.createRadialGradient(m, m, m * 0.72, m, m, m);
    gr.addColorStop(0, '#ffffff00'); gr.addColorStop(0.8, '#fff'); gr.addColorStop(1, '#ffffff00');
    g.fillStyle = gr; g.fillRect(0, 0, 2 * m, 2 * m);
  }), -0.4);

  // Estilhaços dourados
  const N = 150, faiscas = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.055), lateral, N), o = new THREE.Object3D();
  const cacos = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0 }));
  faiscas.frustumCulled = false;
  faiscas.visible = false;
  palco.add(faiscas);

  let tremor = 0, vidaCacos = 0;
  function impacto(cor, forca) {
    tremor = 0.13 * forca;
    vidaCacos = 1.3;
    for (const c of cacos) {
      c.p.set(0, 0, 0);
      c.v.randomDirection().multiplyScalar((2.5 + Math.random() * 6) * forca);
      c.s = 0.5 + Math.random() * 1.3;
    }
    onda.material.color.set(cor);
    raios.material.color.set(cor).lerp(new THREE.Color('#ffd98a'), 0.45);
    anima(0.65, (t) => { onda.scale.setScalar(lerp(1.5, 11, 1 - (1 - t) ** 3)); onda.material.opacity = (1 - t) * 0.8; });
    anima(0.4, (t) => { clarao.scale.setScalar(lerp(3, 8, t)); clarao.material.opacity = (1 - t) ** 2 * 0.95; });
    anima(0.5, (t) => { raios.material.opacity = 0.75 - 0.35 * t; });
  }

  const algarismos = (n) => [...String(n)].map((d, i) => digitos[i][+d]);

  // Cada algarismo vem de perto da câmera e bate no lugar
  async function bater(algs, cor, ev) {
    const larg = algs.reduce((s, a) => s + a.userData.larg * 2.75, 0) + (algs.length - 1) * 0.12;
    let x = -larg / 2;
    for (const [i, a] of algs.entries()) {
      const w = a.userData.larg * 2.75, destino = x + w / 2;
      x += w + 0.12;
      a.visible = true;
      a.scale.setScalar(2.75);
      await anima(i ? 0.42 : 0.5, (t) => {
        const k = t * t * t;
        a.position.set(destino * k, lerp(1.2, -0.42, k), lerp(6, 0, k));
        a.rotation.set((1 - k) * 1.1, (1 - k) * (i ? -2.4 : 2.4), 0);
      });
      const ultimo = i === algs.length - 1;
      impacto(cor, ultimo ? 1.35 : 0.6);
      if (ultimo) ev.numero(); else ev.batida();
    }
  }
  const balancar = (algs, L) => anima(1.25, (t) => {
    const s = 1 + 0.07 * Math.exp(-t * 9) * Math.cos(t * 34);
    algs.forEach((a) => { a.scale.setScalar(2.75 * s); a.rotation.y = Math.sin(t * Math.PI * 2) * 0.13; });
    if (L) L.rotation.y = Math.sin(t * Math.PI * 2) * 0.13;
  });

  // Desempate: uma esfera dourada treme cada vez mais e estoura no número, que fica na tela até a próxima.
  const esfera = new THREE.Mesh(new THREE.SphereGeometry(0.95, 64, 40), lateral);
  esfera.visible = false;
  palco.add(esfera);
  let naMesa = [];
  function limparPedra() {
    for (const a of naMesa) a.visible = false;
    naMesa = [];
    raios.material.opacity = 0;
  }
  async function pedra(n, ev, suspense) {
    limparPedra();
    if (suspense) {
      esfera.visible = true;
      ev.tambor();
      await anima(2.2, (t) => {
        const cai = 1 - (1 - Math.min(1, t * 5)) ** 3, f = smoothstep(t, 0.2, 1);
        esfera.position.set(Math.sin(t * 130) * 0.09 * f, lerp(4, -0.42, cai) + Math.cos(t * 97) * 0.05 * f, 0);
        esfera.scale.setScalar(1 + 0.3 * f);
      });
      esfera.visible = false;
    }
    naMesa = algarismos(n);
    await bater(naMesa, cores.I, ev);
    await balancar(naMesa);
  }

  async function mostrar(n, l, bola, ev, fundir) {
    const cor = cores[l], L = letras[l];
    const algs = algarismos(n);

    // 1. a bola dourada treme e estoura na letra
    const casa = bola.position.clone(), tam = bola.scale.x;
    await anima(0.4, (t) => {
      bola.position.x = casa.x + Math.sin(t * 60) * 0.05 * t;
      bola.scale.setScalar(tam * (1 + 0.14 * t));
    });
    bola.visible = false;
    ev.letra();
    impacto(cor, 1);
    L.visible = true;
    L.position.set(0, 0, 0);
    await anima(0.7, (t) => {
      L.scale.setScalar(lerp(0.4, 3.5, passaVolta(t)));
      L.rotation.y = (1 - (1 - (1 - t) ** 3)) * -Math.PI * 2;
    });
    ev.tambor();
    await anima(1.15, (t) => { L.rotation.y = Math.sin(t * Math.PI) * 0.3; L.scale.setScalar(3.5 + t * 0.12); });

    // 2. a letra abre espaço para os algarismos
    anima(0.35, (t) => {
      const k = smoothstep(t, 0, 1);
      L.scale.setScalar(lerp(3.62, 1.25, k));
      L.position.y = lerp(0, 1.42, k);
    });
    await bater(algs, cor, ev);
    await balancar(algs, L);

    // 3. tudo entra na bola, que fica na tela até o próximo sorteio
    const pecas = [L, ...algs], de = pecas.map((m) => [m.position.clone(), m.scale.x]);
    bola.visible = true;
    fundir();
    return anima(0.45, (t) => {
      const k = t * t;
      pecas.forEach((m, i) => {
        m.position.lerpVectors(de[i][0], new THREE.Vector3(0, 0, -0.2), k);
        m.scale.setScalar(de[i][1] * (1 - k * 0.95));
        m.visible = t < 1;
      });
      raios.material.opacity = 0.4 * (1 - t);
      escurecer(1 - t);
      luz.intensity = 16 * (1 - t);
    });
  }

  function preparar(t) { escurecer(t); luz.intensity = 16 * t; } // o palco escurece enquanto a bola voa

  function quadro(dt, s) {
    raios.rotation.z = s * 0.25;
    if (tremor > 0.001) {
      const { clientWidth: w, clientHeight: h } = canvas, px = tremor * h * 0.35;
      camera.setViewOffset(w, h, (Math.random() - 0.5) * px, (Math.random() - 0.5) * px, w, h);
      tremor *= Math.exp(-dt * 9);
    } else if (tremor) { tremor = 0; camera.clearViewOffset(); }
    faiscas.visible = vidaCacos > 0;
    if (vidaCacos > 0) {
      vidaCacos -= dt;
      cacos.forEach((c, i) => {
        c.v.y -= 6 * dt;
        c.v.multiplyScalar(1 - dt * 1.2);
        c.p.addScaledVector(c.v, dt);
        o.position.copy(c.p);
        o.rotation.set(s * 7 + i, s * 5 + i, 0);
        o.scale.setScalar(Math.max(0, c.s * Math.min(1, vidaCacos * 1.6)));
        o.updateMatrix();
        faiscas.setMatrixAt(i, o.matrix);
      });
      faiscas.instanceMatrix.needsUpdate = true;
    }
  }
  return { mostrar, pedra, limparPedra, preparar, quadro, CENTRO };
}
