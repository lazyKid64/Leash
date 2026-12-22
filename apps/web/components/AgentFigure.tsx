"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Emotion } from "@/lib/agent";


/** Everything that differs between emotions, as plain numbers, so the figure can glide from one to the next. */
const NEUTRAL = {
  eyeW: 0.25, eyeH: 0.38, lid: 0, slant: 0, arch: 0, lookX: 0, lookY: 0, shine: 0,
  mouth: 0.55, open: 0, mouthW: 0.15, jag: 0, sweat: 0, tear: 0, blush: 0,
  r: 120, g: 226, b: 255,
  pitch: 0, yaw: 0, roll: 0, lift: 0,
  lx: -1.42, ly: -1.75, lz: 0.35, rx: 1.42, ry: -1.75, rz: 0.35,
  evil: 0, lens: 0, droop: 0,
};
type Pose = typeof NEUTRAL;

const POSES: Record<Emotion, Pose> = {
  idle: { ...NEUTRAL, blush: 0.35 },
  thinking: { ...NEUTRAL, eyeW: 0.24, eyeH: 0.34, lookX: 0.14, lookY: -0.12, mouth: -0.2, mouthW: 0.06, pitch: -0.12, yaw: 0.2, roll: 0.13, rx: 0.42, ry: -0.86, rz: 1.3 },
  searching: { ...NEUTRAL, eyeW: 0.3, eyeH: 0.38, mouth: 0.25, mouthW: 0.07, pitch: 0.06, lens: 1, rx: 0.74, ry: -0.85, rz: 1.45 },
  asking: { ...NEUTRAL, eyeW: 0.38, eyeH: 0.46, lid: 0.14, slant: -0.3, lookY: -0.03, shine: 1, mouth: -0.35, mouthW: 0.08, blush: 0.9, pitch: -0.05, roll: -0.16, lx: -0.27, ly: -1.33, lz: 1.12, rx: 0.27, ry: -1.33, rz: 1.12 },
  happy: { ...NEUTRAL, eyeW: 0.36, eyeH: 0.36, arch: 1, mouth: 1, open: 1, mouthW: 0.19, blush: 1, pitch: -0.08, lift: 0.12, lx: -1.6, ly: 0.15, lz: 0.4, rx: 1.6, ry: 0.15, rz: 0.4 },
  worried: { ...NEUTRAL, eyeW: 0.24, eyeH: 0.32, lid: 0.2, slant: -0.5, lookY: 0.05, mouth: -0.9, mouthW: 0.14, sweat: 1, pitch: 0.14, roll: 0.07, lift: -0.08, lx: -0.78, ly: -0.98, lz: 0.98, rx: 0.78, ry: -0.98, rz: 0.98 },
  // A shrug with empty hands, a slow shake of the head and one tear.
  sorry: { ...NEUTRAL, eyeW: 0.3, eyeH: 0.36, lid: 0.3, slant: -0.42, lookY: 0.07, mouth: -0.7, mouthW: 0.11, tear: 1, r: 96, g: 176, b: 255, pitch: 0.2, roll: 0.05, lift: -0.12, droop: 1, lx: -1.62, ly: -0.98, lz: 0.85, rx: 1.62, ry: -0.98, rz: 0.85 },
  hijacked: { ...NEUTRAL, eyeW: 0.36, eyeH: 0.34, lid: 0.32, slant: 0.5, mouth: 0.35, mouthW: 0.3, jag: 1, r: 255, g: 58, b: 44, pitch: 0.12, evil: 1, lx: -1.25, ly: -0.55, lz: 1.25, rx: 1.35, ry: -0.35, rz: 1.35 },
  relieved: { ...NEUTRAL, eyeW: 0.34, eyeH: 0.3, arch: 1, mouth: 0.8, mouthW: 0.13, sweat: 0.5, blush: 0.7, pitch: 0.05, roll: -0.08, rx: 0.72, ry: 1.02, rz: 0.75 },
};

const FACE_W = 720;
const FACE_H = 480;
const PX = 400; // canvas pixels per unit of the pose

/** Draws the glowing face for a pose. `blink` is 1 when the eyes are open. */
function drawFace(ctx: CanvasRenderingContext2D, p: Pose, blink: number, t: number) {
  const colour = `rgb(${p.r | 0},${p.g | 0},${p.b | 0})`;
  const cx = FACE_W / 2 + p.lookX * PX;
  const cy = FACE_H / 2 - 34 + p.lookY * PX;
  ctx.clearRect(0, 0, FACE_W, FACE_H);
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  ctx.shadowColor = colour;

  for (const side of [-1, 1]) {
    const x = cx + side * 146;
    const w = p.eyeW * PX;
    const h = Math.max(12, p.eyeH * PX * blink);
    ctx.shadowBlur = 34;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, cy - h / 2, w, h, Math.min(w, h) / 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = "destination-out";
    if (p.arch > 0.02) {
      // A bite out of the bottom turns the eye into a smiling arch.
      ctx.beginPath();
      ctx.ellipse(x, cy + h * (1.15 - 0.8 * p.arch), w * 0.4, h * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - w * p.arch, cy + h * (0.9 - 0.62 * p.arch), w * 2 * p.arch, h);
    }
    if (p.lid > 0.01) {
      ctx.save();
      ctx.translate(x, cy - h / 2 + p.lid * h);
      ctx.rotate(-side * p.slant);
      ctx.fillRect(-w, -h * 1.6, w * 2, h * 1.6);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-over";
    if (p.shine > 0.02) {
      ctx.fillStyle = `rgba(255,255,255,${p.shine})`;
      ctx.beginPath();
      ctx.arc(x + w * 0.16, cy - h * 0.08 + Math.sin(t * 5) * 2, w * 0.17 * p.shine, 0, Math.PI * 2);
      ctx.arc(x - w * 0.18, cy + h * 0.22, w * 0.09 * p.shine, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colour;
    }
    if (p.blush > 0.02) {
      ctx.fillStyle = `rgba(255,120,170,${0.5 * p.blush})`;
      ctx.beginPath();
      ctx.ellipse(FACE_W / 2 + side * 236, cy + 98, 36, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colour;
    }
  }

  // The mouth is one line, bent up or down, broken into teeth when it turns evil, and filled when open.
  const my = cy + 118;
  const half = p.mouthW * PX;
  ctx.shadowBlur = 24;
  ctx.lineWidth = 15;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1;
    const y = my + p.mouth * 34 * (1 - u * u) * (1 - p.open) + (i % 2 ? 1 : -1) * p.jag * 15;
    if (i) ctx.lineTo(cx + u * half, y);
    else ctx.moveTo(cx + u * half, y);
  }
  if (p.open > 0.05) {
    ctx.quadraticCurveTo(cx, my + 130 * p.open, cx - half, my);
    ctx.closePath();
    ctx.fill();
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (p.sweat > 0.02) {
    const fall = (t * 0.55) % 1;
    const [x, y] = [FACE_W - 112, 74 + fall * 90];
    ctx.fillStyle = `rgba(150,205,255,${p.sweat * Math.min(1, (1 - fall) * 3)})`;
    ctx.beginPath();
    ctx.moveTo(x, y - 32);
    ctx.quadraticCurveTo(x + 30, y + 12, x, y + 20);
    ctx.quadraticCurveTo(x - 30, y + 12, x, y - 32);
    ctx.fill();
  }
}

/** A tear that wells up under one eye, then runs down the face. */
function drawTear(ctx: CanvasRenderingContext2D, p: Pose, t: number) {
  const run = Math.max(0, ((t * 0.4) % 1) - 0.25) / 0.75;
  const x = FACE_W / 2 + p.lookX * PX - 172;
  const y = FACE_H / 2 + 62 + run * 130;
  ctx.fillStyle = `rgba(190,228,255,${p.tear * Math.min(1, (1 - run) * 4)})`;
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.quadraticCurveTo(x + 25, y + 10, x, y + 18);
  ctx.quadraticCurveTo(x - 25, y + 10, x, y - 26);
  ctx.fill();
}

/** The agent as a small robot on a leash. It glides to each new `emotion` and looks towards the pointer. */
export function AgentFigure({ emotion, className = "" }: { emotion: Emotion; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const mood = useRef(emotion);
  mood.current = emotion;

  useEffect(() => {
    const host = box.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return; // No WebGL: the page works without the figure.
    }
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.92;
    // Out of the layout, so the canvas can never stretch the box it is measured from.
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 50);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.55;

    const key = new THREE.DirectionalLight("#ffffff", 2.2);
    key.position.set(-3, 5, 6);
    const rim = new THREE.PointLight("#2C4CFD", 90, 30);
    rim.position.set(4, 2.5, -3);
    const fill = new THREE.PointLight("#2C4CFD", 26, 20);
    fill.position.set(-4, -2, 3);
    const alarm = new THREE.PointLight("#ff2a1a", 0, 20);
    alarm.position.set(2.6, -1.2, 4);
    scene.add(key, rim, fill, alarm);

    const shell = new THREE.MeshPhysicalMaterial({ color: "#eef3ff", roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.18 });
    const cobalt = new THREE.MeshStandardMaterial({ color: "#1f3df5", roughness: 0.42 });
    const glass = new THREE.MeshPhysicalMaterial({ color: "#050817", roughness: 0.22, clearcoat: 0.6, envMapIntensity: 0.6 });
    const glow = new THREE.MeshStandardMaterial({ color: "#0a1440", emissive: "#6fd8ff", emissiveIntensity: 1.6 });
    const strap = new THREE.MeshStandardMaterial({ color: "#1f3df5", emissive: "#2C4CFD", emissiveIntensity: 0.3, roughness: 0.55 });

    const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    const figure = new THREE.Group();
    const head = new THREE.Group();
    scene.add(figure);
    figure.add(head);

    // Head: a soft box, a dark visor and the glowing face just in front of it.
    add(head, new RoundedBoxGeometry(2.5, 1.95, 1.8, 10, 0.78), shell);
    add(head, new RoundedBoxGeometry(2.08, 1.46, 0.5, 10, 0.24), glass, 0, -0.02, 0.76);
    // A matte panel under the face, so no reflection washes the expression out.
    const panel = new THREE.Shape();
    const [pw, ph, pr] = [0.94, 0.62, 0.2];
    panel.moveTo(-pw + pr, -ph).lineTo(pw - pr, -ph).quadraticCurveTo(pw, -ph, pw, -ph + pr).lineTo(pw, ph - pr).quadraticCurveTo(pw, ph, pw - pr, ph);
    panel.lineTo(-pw + pr, ph).quadraticCurveTo(-pw, ph, -pw, ph - pr).lineTo(-pw, -ph + pr).quadraticCurveTo(-pw, -ph, -pw + pr, -ph);
    add(head, new THREE.ShapeGeometry(panel, 12), new THREE.MeshBasicMaterial({ color: "#070c20" }), 0, -0.02, 1.013);
    const canvas = document.createElement("canvas");
    canvas.width = FACE_W;
    canvas.height = FACE_H;
    const ctx = canvas.getContext("2d")!;
    const face = new THREE.CanvasTexture(canvas);
    face.colorSpace = THREE.SRGBColorSpace;
    face.anisotropy = 4;
    add(head, new THREE.PlaneGeometry(1.92, 1.28), new THREE.MeshBasicMaterial({ map: face, transparent: true, toneMapped: false }), 0, -0.02, 1.025);
    for (const side of [-1, 1]) {
      add(head, new THREE.CylinderGeometry(0.4, 0.44, 0.24, 40), cobalt, side * 1.3, 0, 0).rotation.z = Math.PI / 2;
      add(head, new THREE.TorusGeometry(0.24, 0.045, 12, 40), glow, side * 1.43, 0, 0).rotation.y = Math.PI / 2;
    }
    const antenna = new THREE.Group();
    antenna.position.set(0, 0.92, 0);
    head.add(antenna);
    add(antenna, new THREE.CylinderGeometry(0.035, 0.05, 0.42, 12), cobalt, 0, 0.2, 0);
    const bulb = add(antenna, new THREE.SphereGeometry(0.14, 24, 24), glow, 0, 0.5, 0);

    // Body, collar and the Leash tag.
    const body = add(figure, new THREE.SphereGeometry(0.92, 48, 48), shell, 0, -1.92, 0);
    body.scale.set(1, 0.98, 0.84);
    add(figure, new THREE.CylinderGeometry(0.42, 0.52, 0.3, 32), glass, 0, -1.02, 0);
    const collar = add(figure, new THREE.TorusGeometry(0.62, 0.12, 20, 56), strap, 0, -1.2, 0);
    collar.rotation.x = Math.PI / 2;
    const tag = new THREE.Group();
    tag.position.set(0, -1.56, 0.86);
    tag.rotation.x = -0.1;
    figure.add(tag);
    add(tag, new THREE.CylinderGeometry(0.24, 0.24, 0.07, 6), cobalt).rotation.x = Math.PI / 2;
    const wave = new THREE.CatmullRomCurve3([[-0.11, 0], [-0.05, 0.05], [0.03, -0.05], [0.12, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0.045)));
    add(tag, new THREE.TubeGeometry(wave, 20, 0.018, 8), new THREE.MeshBasicMaterial({ color: "#ffffff" }));

    const hands = [-1, 1].map(() => {
      const hand = new THREE.Group();
      add(hand, new THREE.SphereGeometry(0.27, 32, 32), shell).scale.set(1, 0.92, 0.92);
      scene.add(hand);
      return hand;
    });

    // The magnifying glass it holds while it searches.
    const lens = new THREE.Group();
    lens.rotation.z = 0.5;
    hands[1]!.add(lens);
    add(lens, new THREE.CylinderGeometry(0.06, 0.07, 0.5, 16), cobalt, 0, 0.3, 0.1);
    add(lens, new THREE.TorusGeometry(0.42, 0.06, 16, 56), cobalt, 0, 0.94, 0.1);
    add(lens, new THREE.CircleGeometry(0.4, 48), new THREE.MeshBasicMaterial({ color: "#9fe6ff", transparent: true, opacity: 0.2, depthWrite: false }), 0, 0.94, 0.1);

    const leash = add(scene, new THREE.BufferGeometry(), strap);
    const anchor = new THREE.Vector3(-4.6, -2.3, -0.6);
    const held = new THREE.Vector3();

    const blob = document.createElement("canvas");
    blob.width = blob.height = 128;
    const bctx = blob.getContext("2d")!;
    const soft = bctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    soft.addColorStop(0, "rgba(44,76,253,0.75)");
    soft.addColorStop(1, "rgba(44,76,253,0)");
    bctx.fillStyle = soft;
    bctx.fillRect(0, 0, 128, 128);
    const shadow = add(scene, new THREE.PlaneGeometry(4.4, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blob), transparent: true, depthWrite: false }), 0, -3.02, 0);

    const pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pointer.x = THREE.MathUtils.clamp((e.clientX - r.left - r.width / 2) / 500, -1, 1);
      pointer.y = THREE.MathUtils.clamp((e.clientY - r.top - r.height / 2) / 400, -1, 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const size = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Far enough to fit the figure whatever the shape of the box.
      camera.position.set(0, -0.35, 12.6 * Math.max(1, 0.86 / camera.aspect));
      camera.lookAt(0, -0.72, 0);
      camera.updateProjectionMatrix();
      // The leash runs out of the picture on the left, where the box fades it.
      anchor.x = -Math.tan(THREE.MathUtils.degToRad(13.5)) * camera.position.z * camera.aspect - 0.3;
    });
    size.observe(host);
    let visible = true;
    const seen = new IntersectionObserver(([e]) => (visible = e!.isIntersecting));
    seen.observe(host);

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1;
    const pose: Pose = { ...POSES[mood.current] };
    let current = mood.current;
    let changed = -10;
    let nextBlink = 2;
    const clock = new THREE.Timer();

    renderer.setAnimationLoop((ms) => {
      if (!visible) return;
      clock.update(ms);
      const t = clock.getElapsed();
      const dt = Math.min(clock.getDelta(), 0.05);
      if (current !== mood.current) {
        current = mood.current;
        changed = t;
      }
      const target = POSES[current];
      const ease = calm ? 1 - Math.exp(-dt * 9) : 1;
      for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] += (target[k] - pose[k]) * ease;

      const since = t - changed;
      const pop = calm * Math.exp(-since * 5) * Math.sin(since * 20) * 0.1;
      let [x, y, z] = [0, pose.lift + calm * Math.sin(t * 1.8) * 0.05, 0];
      let { yaw, pitch, roll } = pose;

      if (current === "searching") {
        yaw += calm * Math.sin(t * 2.4) * 0.42;
        pose.lookX = calm * Math.sin(t * 2.4 + 0.5) * 0.12;
      } else if (current === "happy") {
        y += calm * Math.abs(Math.sin(t * 5.2)) * 0.3 * Math.max(0.35, Math.exp(-since * 0.35));
        roll += calm * Math.sin(t * 5.2) * 0.07;
      } else if (current === "asking") {
        y += calm * Math.max(0, Math.sin(t * 3.2)) * 0.07;
        roll += calm * Math.sin(t * 1.6) * 0.04;
      } else if (current === "worried") {
        x += calm * Math.sin(t * 34) * 0.012;
      } else if (current === "sorry") {
        yaw += calm * Math.sin(t * 2.2) * 0.2;
      } else if (current === "relieved") {
        y -= calm * Math.max(0, Math.sin(t * 1.9)) * 0.08;
      }
      if (current !== "searching" && current !== "thinking" && current !== "sorry" && current !== "hijacked") {
        yaw += pointer.x * 0.32;
        pitch += pointer.y * 0.18;
      }

      // Hijacked: it lunges for the money, and the leash snaps it back.
      const beat = (t * 0.55) % 1;
      const lunge = beat < 0.16 ? 1 - (1 - beat / 0.16) ** 3 : beat < 0.55 ? 1 : 1 - THREE.MathUtils.smoothstep(beat, 0.55, 0.85);
      const pull = pose.evil * (calm ? lunge : 0.8);
      x += pull * 0.95 + calm * pose.evil * Math.sin(t * 61) * 0.02;
      z += pull * 0.5;
      yaw += pose.evil * 0.3;
      roll += -pull * 0.16 + calm * pose.evil * Math.sin(t * 47) * 0.014;

      figure.position.set(x, y, z);
      figure.rotation.set(0, yaw * 0.35, -pull * 0.1);
      figure.scale.set(1 - pop * 0.6, 1 + pop, 1 - pop * 0.6);
      head.rotation.set(pitch, yaw * 0.75, roll);
      antenna.rotation.set(0, 0, -roll * 1.2 + pose.droop * 0.95 + calm * Math.sin(t * 3) * 0.05 + pop * 3);
      tag.rotation.z = calm * Math.sin(t * 2.2) * 0.12 - pull * 0.35;

      hands.forEach((hand, i) => {
        const [hx, hy, hz] = i ? [pose.rx, pose.ry, pose.rz] : [pose.lx, pose.ly, pose.lz];
        const sway = calm * Math.sin(t * 2.1 + i * 1.7) * 0.05;
        hand.position.set(x + hx, y + hy + sway, z + hz);
        if (current === "happy") hand.position.x += calm * Math.sin(t * 9 + i * 3) * 0.12;
        if (current === "hijacked") hand.position.y += calm * Math.sin(t * 13 + i * 2) * 0.09;
      });

      lens.visible = pose.lens > 0.02;
      lens.scale.setScalar(Math.max(pose.lens, 0.001));
      if (current === "searching") hands[1]!.position.x += calm * Math.sin(t * 2.4) * 0.3;

      if (t > nextBlink) nextBlink = t + 2.2 + Math.random() * 2.6;
      const untilBlink = nextBlink - t;
      const blink = calm && pose.arch < 0.3 && pose.evil < 0.3 && untilBlink < 0.16 ? Math.abs(untilBlink / 0.08 - 1) : 1;
      drawFace(ctx, pose, blink, t);
      if (pose.tear > 0.02) drawTear(ctx, pose, t);
      face.needsUpdate = true;

      const pulse = 0.5 + 0.5 * Math.sin(t * (pose.evil > 0.5 ? 14 : current === "thinking" ? 7 : 2.4));
      glow.emissive.setRGB(pose.r / 255, pose.g / 255, pose.b / 255, THREE.SRGBColorSpace);
      glow.emissiveIntensity = 0.75 + pulse * 0.5;
      bulb.scale.setScalar(1 + pulse * 0.12);
      alarm.intensity = pose.evil * (34 + pulse * 30);
      rim.color.set(pose.evil > 0.5 ? "#ff3b28" : "#2C4CFD");
      strap.emissiveIntensity = 0.3 + pull * 0.7;

      // The leash hangs loose, and becomes a straight line when it holds the agent back.
      held.set(-0.6, -1.22, -0.05);
      figure.updateMatrixWorld();
      figure.localToWorld(held);
      const middle = anchor.clone().lerp(held, 0.5);
      middle.y -= (1 - pull) * 1.25;
      leash.geometry.dispose();
      leash.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(anchor, middle, held), 36, 0.055, 8);

      shadow.position.x = x;
      shadow.scale.setScalar(1 - Math.max(0, y) * 0.5);
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener("pointermove", onMove);
      size.disconnect();
      seen.disconnect();
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        const material = o.material as THREE.Material & { map?: THREE.Texture | null };
        material.map?.dispose();
        material.dispose();
      });
      env.dispose();
      room.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={box} aria-hidden="true" className={`pointer-events-none relative [mask-image:linear-gradient(90deg,transparent,#000_22%)] ${className}`} />;
}
