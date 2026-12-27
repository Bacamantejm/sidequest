"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type ThemePalette = {
  card: THREE.Color;
  primary: THREE.Color;
  secondary: THREE.Color;
  muted: THREE.Color;
  border: THREE.Color;
  success: THREE.Color;
  foreground: THREE.Color;
  isLight: boolean;
};

function readHslToken(styles: CSSStyleDeclaration, name: string, fallback: string): THREE.Color {
  const raw = styles.getPropertyValue(name).trim() || fallback;
  const [hStr, sStr, lStr] = raw.split(/\s+/);
  const [fhStr, fsStr, flStr] = fallback.split(/\s+/);
  const h = Number.parseFloat(hStr ?? fhStr ?? "0") / 360;
  const s = Number.parseFloat(sStr ?? fsStr ?? "0") / 100;
  const l = Number.parseFloat(lStr ?? flStr ?? "0") / 100;
  const color = new THREE.Color();
  color.setHSL(h, s, l);
  return color;
}

function getThemePalette(): ThemePalette {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const isLight = root.dataset.theme === "light";
  return {
    card: readHslToken(styles, "--card", "231 33% 16%"),
    primary: readHslToken(styles, "--primary", "42 89% 64%"),
    secondary: readHslToken(styles, "--secondary", "242 29% 23%"),
    muted: readHslToken(styles, "--muted", "231 31% 20%"),
    border: readHslToken(styles, "--border", "231 28% 25%"),
    success: readHslToken(styles, "--success", "158 64% 52%"),
    foreground: readHslToken(styles, "--foreground", "231 50% 97%"),
    isLight,
  };
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);

  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function extrudeRoundedPanel(
  width: number,
  height: number,
  radius: number,
  depth: number,
  bevelSize = 0.03,
): THREE.ExtrudeGeometry {
  const shape = createRoundedRectShape(width, height, radius);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geometry.center();
  return geometry;
}

function createStarShape(outerRadius: number, innerRadius: number, points = 4): THREE.Shape {
  const shape = new THREE.Shape();
  const step = Math.PI / points;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = i * step - Math.PI / 2;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  return shape;
}

export function Hero3DShowcase() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setFallback(true);
      return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.25, 7.1);

    const palette = getThemePalette();

    // Lighting matched to theme
    const hemiLight = new THREE.HemisphereLight(
      palette.isLight ? 0xffffff : 0xdde3ff,
      palette.isLight ? 0xd9deec : 0x181c30,
      palette.isLight ? 1.55 : 1.05,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4dd, palette.isLight ? 1.9 : 2.15);
    keyLight.position.set(3.8, 5.2, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.radius = 4;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      palette.primary,
      palette.isLight ? 0.55 : 0.95,
    );
    rimLight.position.set(-4.2, -1.5, 3.2);
    scene.add(rimLight);

    // Materials (kept as refs for live dark/light theme sync)
    const matCard = new THREE.MeshStandardMaterial({
      color: palette.card,
      roughness: palette.isLight ? 0.42 : 0.36,
      metalness: palette.isLight ? 0.04 : 0.14,
    });
    const matBorder = new THREE.MeshStandardMaterial({
      color: palette.border,
      roughness: 0.45,
      metalness: 0.22,
    });
    const matSecondary = new THREE.MeshStandardMaterial({
      color: palette.secondary,
      roughness: 0.48,
      metalness: 0.1,
    });
    const matMuted = new THREE.MeshStandardMaterial({
      color: palette.muted,
      roughness: 0.58,
      metalness: 0.06,
    });
    const matPrimary = new THREE.MeshStandardMaterial({
      color: palette.primary,
      roughness: 0.28,
      metalness: 0.42,
      emissive: palette.primary,
      emissiveIntensity: palette.isLight ? 0.04 : 0.12,
    });
    const matSuccess = new THREE.MeshStandardMaterial({
      color: palette.success,
      roughness: 0.32,
      metalness: 0.18,
      emissive: palette.success,
      emissiveIntensity: palette.isLight ? 0.03 : 0.1,
    });
    const matForeground = new THREE.MeshStandardMaterial({
      color: palette.foreground,
      roughness: 0.42,
      metalness: 0.05,
    });
    const matRing = new THREE.MeshStandardMaterial({
      color: palette.primary,
      roughness: 0.34,
      metalness: 0.45,
      transparent: true,
      opacity: palette.isLight ? 0.42 : 0.34,
    });
    const matSubtleRing = new THREE.MeshStandardMaterial({
      color: palette.border,
      roughness: 0.5,
      metalness: 0.2,
      transparent: true,
      opacity: palette.isLight ? 0.55 : 0.42,
    });

    // Soft contact shadow plane beneath the floating board
    const shadowMat = new THREE.ShadowMaterial({
      opacity: palette.isLight ? 0.14 : 0.3,
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -2.05;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // Master tilt group controlled by hover cursor
    const tiltGroup = new THREE.Group();
    scene.add(tiltGroup);

    // Floating bob group
    const floatGroup = new THREE.Group();
    tiltGroup.add(floatGroup);

    // 1) Main Isometric Quest Board
    const boardGroup = new THREE.Group();
    boardGroup.rotation.set(-0.08, -0.24, 0.04);
    floatGroup.add(boardGroup);

    const boardFrame = new THREE.Mesh(extrudeRoundedPanel(2.78, 3.22, 0.28, 0.14, 0.035), matBorder);
    boardFrame.castShadow = true;
    boardFrame.receiveShadow = true;
    boardGroup.add(boardFrame);

    const boardFace = new THREE.Mesh(extrudeRoundedPanel(2.64, 3.08, 0.24, 0.12, 0.02), matCard);
    boardFace.position.z = 0.045;
    boardFace.receiveShadow = true;
    boardGroup.add(boardFace);

    // Header pill bar on board
    const headerBar = new THREE.Mesh(extrudeRoundedPanel(1.36, 0.24, 0.12, 0.06, 0.015), matPrimary);
    headerBar.position.set(-0.42, 1.16, 0.145);
    headerBar.castShadow = true;
    boardGroup.add(headerBar);

    // Three minimalist status dots top-right
    for (let i = 0; i < 3; i++) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 16, 16),
        i === 0 ? matSuccess : matMuted,
      );
      dot.position.set(0.68 + i * 0.19, 1.16, 0.145);
      boardGroup.add(dot);
    }

    // 2) Floating Quest Tile 1 (Top card, lifted slightly forward)
    const tile1 = new THREE.Group();
    tile1.position.set(-0.08, 0.44, 0.26);
    boardGroup.add(tile1);

    const tile1Base = new THREE.Mesh(
      extrudeRoundedPanel(2.26, 0.72, 0.16, 0.08, 0.02),
      matSecondary,
    );
    tile1Base.castShadow = true;
    tile1Base.receiveShadow = true;
    tile1.add(tile1Base);

    const tile1Badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.09, 28),
      matPrimary,
    );
    tile1Badge.rotation.x = Math.PI / 2;
    tile1Badge.position.set(-0.76, 0, 0.06);
    tile1Badge.castShadow = true;
    tile1.add(tile1Badge);

    const tile1LineA = new THREE.Mesh(extrudeRoundedPanel(1.06, 0.11, 0.055, 0.05, 0.01), matForeground);
    tile1LineA.position.set(0.08, 0.11, 0.055);
    tile1.add(tile1LineA);

    const tile1LineB = new THREE.Mesh(extrudeRoundedPanel(0.72, 0.09, 0.045, 0.045, 0.01), matMuted);
    tile1LineB.position.set(-0.09, -0.11, 0.052);
    tile1.add(tile1LineB);

    const tile1Pill = new THREE.Mesh(extrudeRoundedPanel(0.36, 0.2, 0.1, 0.06, 0.01), matSuccess);
    tile1Pill.position.set(0.78, -0.1, 0.06);
    tile1.add(tile1Pill);

    // 3) Floating Quest Tile 2 (Middle card, offset right for depth)
    const tile2 = new THREE.Group();
    tile2.position.set(0.14, -0.44, 0.34);
    boardGroup.add(tile2);

    const tile2Base = new THREE.Mesh(
      extrudeRoundedPanel(2.26, 0.72, 0.16, 0.08, 0.02),
      matCard,
    );
    tile2Base.castShadow = true;
    tile2Base.receiveShadow = true;
    tile2.add(tile2Base);

    const tile2Border = new THREE.Mesh(
      extrudeRoundedPanel(2.32, 0.78, 0.18, 0.04, 0.015),
      matBorder,
    );
    tile2Border.position.z = -0.025;
    tile2.add(tile2Border);

    const tile2Square = new THREE.Mesh(
      extrudeRoundedPanel(0.34, 0.34, 0.09, 0.07, 0.015),
      matSuccess,
    );
    tile2Square.position.set(-0.76, 0, 0.06);
    tile2.add(tile2Square);

    const tile2LineA = new THREE.Mesh(extrudeRoundedPanel(1.16, 0.11, 0.055, 0.05, 0.01), matForeground);
    tile2LineA.position.set(0.14, 0.11, 0.055);
    tile2.add(tile2LineA);

    const tile2ProgressTrack = new THREE.Mesh(
      extrudeRoundedPanel(1.16, 0.1, 0.05, 0.04, 0.008),
      matMuted,
    );
    tile2ProgressTrack.position.set(0.14, -0.12, 0.05);
    tile2.add(tile2ProgressTrack);

    const tile2ProgressFill = new THREE.Mesh(
      extrudeRoundedPanel(0.76, 0.1, 0.05, 0.048, 0.008),
      matPrimary,
    );
    tile2ProgressFill.position.set(-0.06, -0.12, 0.055);
    tile2.add(tile2ProgressFill);

    // 4) Bottom mini pill bar inside board
    const bottomChipA = new THREE.Mesh(extrudeRoundedPanel(0.96, 0.3, 0.15, 0.06, 0.012), matMuted);
    bottomChipA.position.set(-0.56, -1.14, 0.14);
    boardGroup.add(bottomChipA);

    const bottomChipB = new THREE.Mesh(extrudeRoundedPanel(0.82, 0.3, 0.15, 0.07, 0.015), matPrimary);
    bottomChipB.position.set(0.62, -1.14, 0.16);
    bottomChipB.castShadow = true;
    boardGroup.add(bottomChipB);

    // 5) Floating 3D Star Coin (top-right corner emblem)
    const starGroup = new THREE.Group();
    starGroup.position.set(1.4, 1.28, 0.68);
    floatGroup.add(starGroup);

    const coinDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.12, 36),
      matPrimary,
    );
    coinDisc.rotation.x = Math.PI / 2;
    coinDisc.castShadow = true;
    starGroup.add(coinDisc);

    const starShape = createStarShape(0.28, 0.11, 4);
    const starGeom = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelSize: 0.018,
      bevelThickness: 0.018,
      bevelSegments: 2,
    });
    starGeom.center();
    const starFront = new THREE.Mesh(starGeom, matCard);
    starFront.position.z = 0.075;
    starGroup.add(starFront);
    const starBack = new THREE.Mesh(starGeom, matCard);
    starBack.position.z = -0.075;
    starGroup.add(starBack);

    // 6) Floating 3D Map Pin (left edge)
    const pinGroup = new THREE.Group();
    pinGroup.position.set(-1.62, 0.16, 0.62);
    pinGroup.rotation.set(0.12, 0.25, -0.18);
    floatGroup.add(pinGroup);

    const pinHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 28, 28), matSuccess);
    pinHead.position.y = 0.2;
    pinHead.castShadow = true;
    pinGroup.add(pinHead);

    const pinCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 24), matSuccess);
    pinCone.rotation.x = Math.PI;
    pinCone.position.y = -0.12;
    pinCone.castShadow = true;
    pinGroup.add(pinCone);

    const pinDot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 18), matCard);
    pinDot.position.set(0, 0.2, 0.2);
    pinGroup.add(pinDot);

    // 7) Subtle floating diamond accent (bottom-right)
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), matPrimary);
    diamond.position.set(1.56, -1.04, 0.56);
    diamond.castShadow = true;
    floatGroup.add(diamond);

    // 8) Clean tilted orbital rings framing the quest board
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.022, 12, 96), matRing);
    outerRing.rotation.set(1.26, 0.32, -0.18);
    outerRing.position.set(0.05, 0.05, -0.2);
    floatGroup.add(outerRing);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.014, 10, 80), matSubtleRing);
    innerRing.rotation.set(1.08, -0.45, 0.22);
    innerRing.position.set(0, -0.05, -0.28);
    floatGroup.add(innerRing);

    // Theme sync observer (reacts instantly to dark/light toggle)
    const applyTheme = () => {
      const p = getThemePalette();
      matCard.color.copy(p.card);
      matCard.roughness = p.isLight ? 0.42 : 0.36;
      matCard.metalness = p.isLight ? 0.04 : 0.14;
      matBorder.color.copy(p.border);
      matSecondary.color.copy(p.secondary);
      matMuted.color.copy(p.muted);
      matPrimary.color.copy(p.primary);
      matPrimary.emissive.copy(p.primary);
      matPrimary.emissiveIntensity = p.isLight ? 0.04 : 0.12;
      matSuccess.color.copy(p.success);
      matSuccess.emissive.copy(p.success);
      matSuccess.emissiveIntensity = p.isLight ? 0.03 : 0.1;
      matForeground.color.copy(p.foreground);
      matRing.color.copy(p.primary);
      matRing.opacity = p.isLight ? 0.42 : 0.34;
      matSubtleRing.color.copy(p.border);
      matSubtleRing.opacity = p.isLight ? 0.55 : 0.42;
      shadowMat.opacity = p.isLight ? 0.14 : 0.3;
      hemiLight.color.setHex(p.isLight ? 0xffffff : 0xdde3ff);
      hemiLight.groundColor.setHex(p.isLight ? 0xd9deec : 0x181c30);
      hemiLight.intensity = p.isLight ? 1.55 : 1.05;
      keyLight.intensity = p.isLight ? 1.9 : 2.15;
      rimLight.color.copy(p.primary);
      rimLight.intensity = p.isLight ? 0.55 : 0.95;
      renderer.render(scene, camera);
    };

    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    // Responsive sizing
    const handleResize = () => {
      const width = container.clientWidth || 320;
      const height = container.clientHeight || 320;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const isNarrow = width < 380;
      camera.position.z = isNarrow ? 9.0 : 8.15;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Smooth pointer-driven tilt
    const targetRot = { x: 0, y: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetRot.y = THREE.MathUtils.clamp(nx * 0.32, -0.32, 0.32);
      targetRot.x = THREE.MathUtils.clamp(ny * 0.22, -0.22, 0.22);
    };
    const handlePointerLeave = () => {
      targetRot.x = 0;
      targetRot.y = 0;
    };

    if (!prefersReducedMotion) {
      container.addEventListener("pointermove", handlePointerMove);
      container.addEventListener("pointerleave", handlePointerLeave);
    }

    // Handle context loss gracefully
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);

    // Animation loop (pauses when offscreen or hidden)
    let rafId = 0;
    let isVisible = true;
    const clock = new THREE.Clock();

    const renderFrame = () => {
      const t = clock.getElapsedTime();

      if (!prefersReducedMotion) {
        // Gentle idle float
        floatGroup.position.y = Math.sin(t * 1.15) * 0.11;
        boardGroup.rotation.y = -0.24 + Math.sin(t * 0.65) * 0.05;
        boardGroup.rotation.x = -0.08 + Math.cos(t * 0.55) * 0.03;

        // Parallax bobbing for quest tiles and orbiting accents
        tile1.position.z = 0.26 + Math.sin(t * 1.3 + 0.4) * 0.035;
        tile2.position.z = 0.34 + Math.cos(t * 1.15 + 1.1) * 0.04;

        starGroup.position.y = 1.28 + Math.sin(t * 1.55 + 0.8) * 0.1;
        starGroup.rotation.y = t * 0.7;

        pinGroup.position.y = 0.16 + Math.cos(t * 1.4) * 0.11;
        pinGroup.rotation.z = -0.18 + Math.sin(t * 1.0) * 0.06;

        diamond.position.y = -1.04 + Math.sin(t * 1.7 + 2.0) * 0.09;
        diamond.rotation.y = -t * 0.85;
        diamond.rotation.x = Math.sin(t * 0.9) * 0.35;

        outerRing.rotation.z = -0.18 + t * 0.06;
        innerRing.rotation.z = 0.22 - t * 0.05;

        // Smooth hover tilt interpolation
        tiltGroup.rotation.x += (targetRot.x - tiltGroup.rotation.x) * 0.08;
        tiltGroup.rotation.y += (targetRot.y - tiltGroup.rotation.y) * 0.08;
      }

      renderer.render(scene, camera);
      if (isVisible && !prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isVisible = entry.isIntersecting;
        if (isVisible && !prefersReducedMotion && !rafId) {
          rafId = window.requestAnimationFrame(renderFrame);
        } else if (!isVisible && rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(container);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (isVisible && !prefersReducedMotion && !rafId) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    renderFrame();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      container.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("webglcontextlost", handleContextLost);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (fallback) {
    return (
      <div className="relative flex h-[280px] w-full items-center justify-center rounded-2xl border bg-card/60 p-6 shadow-soft sm:h-[340px] md:h-[430px]">
        <div className="flex w-full max-w-xs flex-col gap-3 rounded-2xl border bg-card p-5 shadow-elevated">
          <div className="flex items-center justify-between">
            <span className="h-3 w-24 rounded-full bg-primary" />
            <span className="h-2.5 w-2.5 rounded-full bg-success" />
          </div>
          <div className="rounded-xl border bg-secondary/70 p-3">
            <div className="h-2.5 w-3/4 rounded-full bg-foreground/80" />
            <div className="mt-2 h-2 w-1/2 rounded-full bg-muted-foreground/40" />
          </div>
          <div className="rounded-xl border bg-background/60 p-3">
            <div className="h-2.5 w-2/3 rounded-full bg-foreground/75" />
            <div className="mt-2 h-2 w-full rounded-full bg-muted">
              <div className="h-full w-3/5 rounded-full bg-primary" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-[290px] w-full cursor-grab select-none active:cursor-grabbing sm:h-[350px] md:h-[440px]"
      aria-label="Interactive 3D SideQuest quest board preview"
    >
      {/* Subtle theme-matched ambient glow behind canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-10 -z-10 rounded-full bg-primary/10 blur-3xl"
      />
    </div>
  );
}
