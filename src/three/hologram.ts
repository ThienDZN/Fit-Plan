/**
 * Cảnh Three.js cho mô hình hologram.
 *
 * Tách khỏi React: nhận một phần tử DOM, tự dựng/dọn toàn bộ tài nguyên
 * GPU. Nhờ vậy React chỉ cần gọi create() và destroy().
 *
 * Chỉ import đúng những gì dùng để bundler tree-shake được.
 */

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  LatheGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  WireframeGeometry,
} from 'three';
import { HEAD, SEGMENT_LABEL } from '../core/bodyMesh';
import type { BodyModel, Segment, SegmentName } from '../core/bodyMesh';

export const CYAN = 0x22e5ff;
export const PURPLE = 0x6c2bd9;
const AMBER = 0xff8a2b;

export type Layer = 'solid' | 'fat' | 'muscle';
export type Quality = 'high' | 'low';

export interface Hotspot {
  name: SegmentName;
  label: string;
  /** Toạ độ đã chiếu ra pixel trong khung vẽ. */
  x: number;
  y: number;
  visible: boolean;
}

export interface HologramHandle {
  setBody(next: BodyModel, instant?: boolean): void;
  /** Bóng mục tiêu dạng wireframe tím mờ; null để tắt. */
  setGoal(next: BodyModel | null): void;
  setLayer(layer: Layer): void;
  setAutoRotate(on: boolean): void;
  rotateTo(angle: number): void;
  nudge(delta: number): void;
  resize(): void;
  hotspots(): Hotspot[];
  setQuality(q: Quality): void;
  fps(): number;
  destroy(): void;
}

export interface CreateOptions {
  host: HTMLElement;
  reducedMotion?: boolean;
}

/** Vòng tròn lưới + vòng năng lượng dưới chân, và hạt sáng bay lên. */
function pedestal(reduced: boolean) {
  const group = new Group();

  const flat = (r0: number, r1: number, color: number, opacity: number, arc = Math.PI * 2, start = 0) => {
    const m = new Mesh(
      new RingGeometry(r0, r1, 64, 1, start, arc),
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: DoubleSide,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    group.add(m);
    return m;
  };

  flat(0.42, 0.442, CYAN, 0.35);
  const energyRing = flat(0.5, 0.56, PURPLE, 0.55, Math.PI * 1.4);
  const innerRing = flat(0.2, 0.215, CYAN, 0.4, Math.PI * 1.1, Math.PI * 0.4);

  if (reduced) {
    return { group, energyRing, innerRing, points: null, speeds: new Float32Array(0) };
  }

  const COUNT = 90;
  const pos = new Float32Array(COUNT * 3);
  const speeds = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 0.12 + Math.random() * 0.5;
    pos[i * 3] = Math.cos(a) * rad;
    pos[i * 3 + 1] = Math.random() * 1.1;
    pos[i * 3 + 2] = Math.sin(a) * rad;
    speeds[i] = 0.06 + Math.random() * 0.12;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const points = new Points(
    geo,
    new PointsMaterial({
      color: CYAN,
      size: 0.012,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: AdditiveBlending,
      sizeAttenuation: true,
    }),
  );
  group.add(points);

  return { group, energyRing, innerRing, points, speeds };
}

/**
 * Vật liệu hologram: viền Fresnel sáng, giữa trong suốt, cộng màu,
 * kèm dải quét chạy dọc thân và scanline rất mờ.
 */
function hologramMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uRim: { value: new Color(CYAN) },
      uCore: { value: new Color(PURPLE) },
      uAccent: { value: new Color(AMBER) },
      uFat: { value: 0 },
      uMuscle: { value: 0 },
      uLayer: { value: 0 },
      uIntensity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aLevel;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vPos;
      varying float vLevel;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPos = position;
        vLevel = aLevel;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uRim;
      uniform vec3 uCore;
      uniform vec3 uAccent;
      uniform float uFat;
      uniform float uMuscle;
      uniform float uLayer;
      uniform float uIntensity;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vPos;
      varying float vLevel;

      void main() {
        // Fresnel: càng sát rìa càng sáng, giữa gần như trong suốt.
        float facing = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float rim = pow(1.0 - facing, 2.2);
        // Dải quét sáng chạy dọc thân.
        float sweep = smoothstep(0.06, 0.0, abs(fract(vPos.y * 1.1 - uTime * 0.12) - 0.5));
        // Scanline ngang rất mờ.
        float scan = 0.045 * sin(vPos.y * 420.0 + uTime * 3.0);

        vec3 base = mix(uCore, uRim, rim);
        float alpha = (rim * 0.85 + sweep * 0.35 + scan + 0.05) * uIntensity;

        if (uLayer > 0.5 && uLayer < 1.5) {
          // Lớp Mỡ: vùng nhiều mỡ ánh cam, phần còn lại xanh.
          // vLevel đến từ TỪNG ĐOẠN nên mỗi vùng một màu, không
          // phải cả người cùng màu như khi dùng uniform.
          float t = clamp(vLevel, 0.0, 1.0);
          base = mix(uRim, uAccent, t);
          alpha = (rim * 0.8 + sweep * 0.3 + t * 0.22 + 0.05) * uIntensity;
        }
        if (uLayer > 1.5) {
          // Lớp Cơ: vùng cơ sáng xanh.
          float t = clamp(vLevel, 0.0, 1.0);
          base = mix(uCore, uRim, 0.3 + t * 0.7);
          alpha = (rim * 0.7 + sweep * 0.3 + t * 0.3 + 0.05) * uIntensity;
        }

        gl_FragColor = vec4(base, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Một đoạn thành hình tròn xoay: phình ở giữa, thon hai đầu, nên các
 * đoạn nối vào nhau trông liền lạc chứ không lộ khớp gãy.
 */
function segmentGeometry(seg: Segment, radialSegments: number): LatheGeometry {
  const pts: Vector2[] = [];
  const STEPS = 16;
  // Hai đầu KHÔNG được co về 0: nếu co nhiều thì các đoạn rời nhau và
  // thân người trông như chuỗi hạt đứt khúc. Giữ 0,86 bán kính ở hai
  // đầu, các đoạn chồng lên nhau một chút là thành khối liền lạc.
  const END = 0.86;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const bulge = Math.sin(t * Math.PI) ** 0.35;
    // Kéo dài thêm 6% mỗi đầu để chắc chắn chồng vào đoạn kề.
    const y = (t - 0.5) * seg.len * 1.12;
    pts.push(new Vector2(Math.max(seg.r * (END + (1 - END) * bulge), 0.0008), y));
  }
  return new LatheGeometry(pts, radialSegments);
}

export function createHologram(opts: CreateOptions): HologramHandle {
  const { host } = opts;
  const reduced = opts.reducedMotion ?? false;

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.05, 100);

  const renderer = new WebGLRenderer({
    antialias: false, // tắt cho nhẹ máy; viền Fresnel đã đủ mượt
    alpha: true, // nền trong suốt để hoà vào thẻ HUD
    powerPreference: 'high-performance',
  });
  renderer.setClearAlpha(0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  const el = renderer.domElement;
  el.style.display = 'block';
  el.style.width = '100%';
  el.style.height = '100%';
  el.style.touchAction = 'none';
  el.style.cursor = 'grab';

  const pivot = new Group();
  scene.add(pivot);

  /** Đầu: khối cầu dẹt, dựng bằng lathe cho đồng bộ với thân. */
  function headGeometry(radialSegments: number): LatheGeometry {
    const pts: Vector2[] = [];
    const STEPS = 16;
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS;
      // Elip: rộng nhất ở giữa, thu về hai cực.
      const rr = Math.sin(t * Math.PI) ** 0.75;
      pts.push(new Vector2(Math.max(HEAD.r * rr, 0.0008), (t - 0.5) * HEAD.len));
    }
    return new LatheGeometry(pts, radialSegments);
  }

  const shapeMat = hologramMaterial();
  const wireMat = new LineBasicMaterial({
    color: CYAN,
    transparent: true,
    opacity: 0.22,
    blending: AdditiveBlending,
    depthWrite: false,
  });

  const ped = pedestal(reduced);
  scene.add(ped.group);

  // ---- Bóng mục tiêu: nhóm riêng, chỉ wireframe tím mờ ----
  const goalGroup = new Group();
  goalGroup.visible = false;
  pivot.add(goalGroup);
  const goalMat = new LineBasicMaterial({
    color: PURPLE,
    transparent: true,
    opacity: 0.42,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  let goalMeshes: { seg: Segment; wire: LineSegments }[] = [];

  function setGoal(next: BodyModel | null) {
    for (const g of goalMeshes) {
      g.wire.geometry.dispose();
      goalGroup.remove(g.wire);
    }
    goalMeshes = [];
    if (!next || !next.ok) {
      goalGroup.visible = false;
      return;
    }
    goalGroup.visible = true;
    for (const seg of next.segments) {
      const geo = segmentGeometry(seg, 16);
      const wire = new LineSegments(new WireframeGeometry(geo), goalMat);
      wire.position.set(seg.cx, seg.y, seg.cz);
      goalGroup.add(wire);
      goalMeshes.push({ seg, wire });
      geo.dispose(); // chỉ cần phần wireframe đã dựng từ geo
    }
    goalGroup.scale.setScalar(next.scale);
  }

  let headMesh: Mesh | null = null;
  let headWire: LineSegments | null = null;
  let radialSegments = 24;
  let quality: Quality = 'high';
  // Khai báo sớm: resize() và các hàm khác đọc tới trước khi khối vòng
  // lặp bên dưới chạy tới, nên không được để sau.
  let disposed = false;
  let running = true;
  const meshes = new Map<SegmentName, { mesh: Mesh; wire: LineSegments; base: Segment }>();
  /** Bản lật sang trái của tay/chân. */
  const mirrors = new Map<SegmentName, { mesh: Mesh; wire: LineSegments; base: Segment }>();

  /** Ghi bán kính/tỉ lệ vào mesh. Mesh dựng theo bán kính gốc nên chỉ cần scale. */
  function paint(segs: Segment[]) {
    if (shapeMat.uniforms.uLayer.value > 0.5) paintLevels(segs);
    for (const seg of segs) {
      const e = meshes.get(seg.name);
      if (e) {
        e.mesh.scale.set(seg.r / e.base.r, 1, seg.rz / e.base.rz);
        e.mesh.position.set(seg.cx, seg.y, seg.cz);
      }
      const m = mirrors.get(seg.name);
      if (m) {
        // scale.x âm để lật; vị trí lấy theo trục đã lật nên phải đổi dấu.
        m.mesh.scale.set(-(seg.r / m.base.r), 1, seg.rz / m.base.rz);
        m.mesh.position.set(-seg.cx, seg.y, seg.cz);
      }
    }
  }

  /**
   * Ghi mức mỡ hoặc mức cơ của từng đoạn vào thuộc tính đỉnh.
   * Chỉ chạy khi đang xem lớp Mỡ/Cơ, vì mỗi lần ghi là một lần
   * đẩy dữ liệu lên GPU.
   */
  function paintLevels(segs: Segment[]) {
    const layer = shapeMat.uniforms.uLayer.value;
    const write = (mesh: Mesh, level: number) => {
      const attr = mesh.geometry.getAttribute('aLevel') as BufferAttribute | undefined;
      if (!attr) return;
      const arr = attr.array as Float32Array;
      arr.fill(level);
      attr.needsUpdate = true;
    };
    // Chuẩn hoá về 0..1 để màu tách bạch giữa các vùng.
    const fats = segs.map((s) => s.fatLayer);
    const maxF = Math.max(0.0001, ...fats.map(Math.abs));
    for (const seg of segs) {
      const level = layer === 1
        ? Math.min(1, Math.abs(seg.fatLayer) / maxF)
        : seg.muscle;
      const e = meshes.get(seg.name);
      if (e) write(e.mesh, level);
      const m = mirrors.get(seg.name);
      if (m) write(m.mesh, level);
    }
    if (headMesh) write(headMesh, layer === 1 ? 0.05 : 0.1);
  }

  function rebuild(segs: Segment[]) {
    for (const [, e] of meshes) {
      e.mesh.geometry.dispose();
      e.wire.geometry.dispose();
      pivot.remove(e.mesh);
    }
    // Bản lật dùng CHUNG geometry với bản gốc nên không dispose lại.
    for (const [, m] of mirrors) {
      m.wire.geometry.dispose();
      pivot.remove(m.mesh);
    }
    meshes.clear();
    mirrors.clear();
    if (headMesh) {
      headMesh.geometry.dispose();
      headWire?.geometry.dispose();
      pivot.remove(headMesh);
    }
    {
      const geo = headGeometry(radialSegments);
      const hc = geo.getAttribute('position').count;
      geo.setAttribute('aLevel', new BufferAttribute(new Float32Array(hc), 1));
      headMesh = new Mesh(geo, shapeMat);
      headWire = new LineSegments(new WireframeGeometry(geo), wireMat);
      headMesh.add(headWire);
      headMesh.position.set(0, HEAD.y, 0);
      pivot.add(headMesh);
    }
    for (const seg of segs) {
      const geo = segmentGeometry(seg, radialSegments);
      // Mỗi đỉnh mang mức mỡ/cơ của đoạn, để shader tô màu theo vùng.
      const count = geo.getAttribute('position').count;
      geo.setAttribute('aLevel', new BufferAttribute(new Float32Array(count), 1));
      const mesh = new Mesh(geo, shapeMat);
      const wire = new LineSegments(new WireframeGeometry(geo), wireMat);
      mesh.add(wire);
      pivot.add(mesh);
      meshes.set(seg.name, { mesh, wire, base: { ...seg } });

      // Tay và chân có hai bên; thân và đầu chỉ một.
      if (seg.cx !== 0) {
        const mirror = new Mesh(geo, shapeMat);
        const mirrorWire = new LineSegments(new WireframeGeometry(geo), wireMat);
        mirror.add(mirrorWire);
        mirror.scale.x = -1; // lật sang bên trái
        pivot.add(mirror);
        mirrors.set(seg.name, { mesh: mirror, wire: mirrorWire, base: { ...seg } });
      }
    }
  }

  // ---- Nội suy hình dáng ----
  let from: Segment[] = [];
  let to: Segment[] = [];
  let t01 = 1;
  const LERP_MS = 400;
  const ease = (t: number) => (t >= 1 ? 1 : t * t * (3 - 2 * t));

  function snapshot(): Segment[] {
    const e = ease(t01);
    return to.map((b) => {
      const a = from.find((s) => s.name === b.name) ?? b;
      return {
        ...b,
        r: a.r + (b.r - a.r) * e,
        rz: a.rz + (b.rz - a.rz) * e,
        y: a.y + (b.y - a.y) * e,
        cx: a.cx + (b.cx - a.cx) * e,
        fatLayer: a.fatLayer + (b.fatLayer - a.fatLayer) * e,
        muscle: a.muscle + (b.muscle - a.muscle) * e,
      };
    });
  }

  function setBody(next: BodyModel, instant = false) {
    const wanted = quality === 'high' ? 24 : 14;
    const needRebuild = wanted !== radialSegments || meshes.size !== next.segments.length;
    if (needRebuild) {
      radialSegments = wanted;
      rebuild(next.segments);
      from = next.segments.map((s) => ({ ...s }));
      to = next.segments.map((s) => ({ ...s }));
      t01 = 1;
    } else if (instant || from.length === 0) {
      from = next.segments.map((s) => ({ ...s }));
      to = next.segments.map((s) => ({ ...s }));
      t01 = 1;
    } else {
      from = snapshot(); // bắt đầu từ hình đang thấy để không bị nhảy
      to = next.segments.map((s) => ({ ...s }));
      t01 = 0;
    }
    pivot.scale.setScalar(next.scale);
    paint(t01 >= 1 ? to : snapshot());
  }

  // ---- Trạng thái xoay / zoom ----
  let angle = 0;
  let target = 0;
  let spin = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let tilt = 0;
  let targetTilt = 0;
  let zoom = 1;
  let targetZoom = 1;
  let autoRotate = !reduced;

  let pinchStart = 0;
  let zoomStart = 1;
  let lastTapAt = 0;

  function onDown(e: PointerEvent) {
    dragging = true;
    spin = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    el.style.cursor = 'grabbing';
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* trình duyệt cũ, bỏ qua */
    }
  }

  function onMove(e: PointerEvent) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    target += dx * 0.008;
    spin = dx * 0.008;
    targetTilt = Math.max(-0.35, Math.min(0.35, targetTilt + dy * 0.004));
  }

  function onUp(e: PointerEvent) {
    dragging = false;
    el.style.cursor = 'grab';
    try {
      el.releasePointerCapture(e.pointerId);
    } catch {
      /* con trỏ đã mất, bỏ qua */
    }
    const now = performance.now();
    if (now - lastTapAt < 300) {
      target = 0;
      targetTilt = 0;
      targetZoom = 1;
      spin = 0;
    }
    lastTapAt = now;
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    targetZoom = Math.max(0.65, Math.min(1.8, targetZoom - e.deltaY * 0.0012));
  }

  function onTouchStart(e: TouchEvent) {
    if (e.touches.length === 2) {
      pinchStart = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      zoomStart = targetZoom;
    }
  }

  function onTouchMove(e: TouchEvent) {
    if (e.touches.length === 2 && pinchStart > 0) {
      e.preventDefault();
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY,
      );
      targetZoom = Math.max(0.65, Math.min(1.8, (zoomStart * d) / pinchStart));
    }
  }

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('touchstart', onTouchStart, { passive: true });
  el.addEventListener('touchmove', onTouchMove, { passive: false });

  function resize() {
    if (disposed) return;
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // ---- Vòng lặp ----
  let raf = 0;
  const start = performance.now();
  let frames = 0;
  let fpsValue = 60;
  let lastFpsAt = start;
  let slowStreak = 0;

  function frame(now: number) {
    if (disposed || !running) return;
    const dt = Math.min(0.05, (now - start) / 1000);

    frames++;
    if (now - lastFpsAt > 1000) {
      fpsValue = (frames * 1000) / (now - lastFpsAt);
      frames = 0;
      lastFpsAt = now;
      // Dưới 30 fps liên tục 3 giây thì tự hạ chất lượng.
      slowStreak = fpsValue < 30 ? slowStreak + 1 : 0;
      if (slowStreak >= 3 && quality === 'high') {
        quality = 'low';
        if (ped.points) ped.points.visible = false;
        shapeMat.uniforms.uIntensity.value = 0.9;
        slowStreak = 0;
      }
    }

    if (t01 < 1) {
      t01 = Math.min(1, t01 + dt * (1000 / LERP_MS));
      paint(snapshot());
    }

    if (!dragging) {
      target += spin;
      spin *= 0.94;
      if (Math.abs(spin) < 0.0002) spin = 0;
      if (autoRotate && spin === 0) target += dt * 0.18;
    }
    const k = Math.min(1, dt * 12);
    angle += (target - angle) * k;
    tilt += (targetTilt - tilt) * Math.min(1, dt * 10);
    zoom += (targetZoom - zoom) * Math.min(1, dt * 10);

    pivot.rotation.y = angle;
    pivot.rotation.x = tilt;
    camera.position.set(0, 0.62, 2.15 / zoom);
    camera.lookAt(0, 0.55, 0);

    shapeMat.uniforms.uTime.value = (now - start) / 1000;
    ped.energyRing.rotation.z += dt * 0.35;
    ped.innerRing.rotation.z -= dt * 0.22;

    if (ped.points && ped.points.visible) {
      const attr = ped.points.geometry.getAttribute('position') as BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length / 3; i++) {
        arr[i * 3 + 1] += ped.speeds[i] * dt;
        if (arr[i * 3 + 1] > 1.15) arr[i * 3 + 1] = 0;
      }
      attr.needsUpdate = true;
    }

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  // Tạm dừng vòng lặp khi tab bị ẩn.
  function onVisibility() {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    } else if (!disposed && !running) {
      running = true;
      lastFpsAt = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  document.addEventListener('visibilitychange', onVisibility);

  raf = requestAnimationFrame(frame);

  // ---- Hotspot ----
  const HOTSPOTS: SegmentName[] = ['neck', 'chest', 'upperArm', 'waist', 'hip', 'thigh'];
  const v = new Vector3();

  function hotspots(): Hotspot[] {
    const w = host.clientWidth;
    const h = host.clientHeight;
    const out: Hotspot[] = [];
    for (const name of HOTSPOTS) {
      const e = meshes.get(name);
      if (!e) continue;
      e.mesh.updateWorldMatrix(true, false);
      v.set(e.base.cx + e.base.r * 1.15, e.base.y, e.base.cz)
        .applyMatrix4(e.mesh.matrixWorld)
        .project(camera);
      out.push({
        name,
        label: SEGMENT_LABEL[name],
        x: ((v.x + 1) / 2) * w,
        y: ((1 - v.y) / 2) * h,
        visible: v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15,
      });
    }
    return out;
  }

  return {
    setBody,
    setGoal,
    setLayer(next: Layer) {
      shapeMat.uniforms.uLayer.value = next === 'fat' ? 1 : next === 'muscle' ? 2 : 0;
      wireMat.opacity = next === 'solid' ? 0.22 : 0.1;
      // Mỗi lớp một độ sáng khác nhau để nhìn là thấy đổi ngay.
      shapeMat.uniforms.uIntensity.value = next === 'solid' ? 1 : 1.35;
      // Đổi lớp là phải ghi lại mức màu cho từng đoạn.
      paintLevels(to.length ? to : from);
    },
    setAutoRotate(on: boolean) {
      autoRotate = on;
    },
    rotateTo(a: number) {
      // Phải tắt tự xoay: nếu không, mỗi khung hình nó lại cộng
      // thêm góc nên mô hình trôi đi và không bao giờ đứng đúng góc.
      autoRotate = false;
      target = a;
      angle = a; // đặt ngay, không nội suy, để góc xem nhanh chính xác
      spin = 0;
    },
    nudge(d: number) {
      autoRotate = false;
      target += d;
      spin = 0;
    },
    resize,
    hotspots,
    setQuality(q: Quality) {
      quality = q;
      if (q === 'low' && ped.points) ped.points.visible = false;
    },
    fps: () => fpsValue,
    destroy() {
      if (disposed) return;
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);

      // Dọn tài nguyên GPU: gỡ khỏi scene KHÔNG tự giải phóng.
      for (const [, e] of meshes) {
        e.mesh.geometry.dispose();
        e.wire.geometry.dispose();
      }
      meshes.clear();
      for (const [, m] of mirrors) m.wire.geometry.dispose();
      mirrors.clear();
      headMesh?.geometry.dispose();
      headWire?.geometry.dispose();
      for (const g of goalMeshes) g.wire.geometry.dispose();
      goalMeshes = [];
      shapeMat.dispose();
      wireMat.dispose();
      goalMat.dispose();
      ped.group.traverse((o) => {
        const m = o as Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as MeshBasicMaterial | PointsMaterial | undefined;
        if (mat) mat.dispose();
      });
      renderer.dispose();
      el.remove();
    },
  };
}

/** Có WebGL dùng được không. */
export function hasWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
