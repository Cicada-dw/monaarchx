"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

const SEGMENTS = 140;

function makeLine(color: number, opacity: number) {
  const positions = new Float32Array(SEGMENTS * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
  });

  return {
    line: new THREE.Line(geometry, material),
    geometry,
    material,
    positions,
  };
}

export default function ThreeBackdrop() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      return; // No WebGL: the page still works with its normal background.
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const small = window.innerWidth < 768;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
    camera.position.set(0, 0.5, 10);

    // ── Particle field ─────────────────────────
    const count = small ? 300 : 800;
    const particlePositions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 28;
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 16;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }

    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(particlePositions, 3),
    );

    const particleMaterial = new THREE.PointsMaterial({
      color: 0x60a5fa,
      size: 0.07,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);

    // ── Moving "equity curve" lines ────────────
    const chart = new THREE.Group();
    chart.rotation.y = -0.25;

    const main = makeLine(0x60a5fa, 0.95);
    const ghost = makeLine(0x2563eb, 0.4);
    ghost.line.position.set(0, -1.2, -2);

    chart.add(main.line, ghost.line);
    scene.add(chart);

    function updateLines(t: number) {
      for (let i = 0; i < SEGMENTS; i++) {
        const x = -11 + (i / (SEGMENTS - 1)) * 22;
        const trend = x * 0.16;

        main.positions[i * 3] = x;
        main.positions[i * 3 + 1] =
          trend +
          Math.sin(x * 1.1 + t * 1.4) * 0.55 +
          Math.sin(x * 0.45 - t * 0.8) * 0.9;

        ghost.positions[i * 3] = x;
        ghost.positions[i * 3 + 1] =
          trend * 0.8 + Math.sin(x * 0.9 - t * 0.7) * 0.5;
      }

      main.geometry.attributes.position.needsUpdate = true;
      ghost.geometry.attributes.position.needsUpdate = true;
    }

    // ── Floor grid ─────────────────────────────
    const grid = new THREE.GridHelper(40, 40, 0x1e3a8a, 0x1e293b);
    grid.position.y = -4;
    const gridMaterial = grid.material as THREE.Material;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.35;
    scene.add(grid);

    // ── Pointer parallax ───────────────────────
    const pointer = { x: 0, y: 0 };

    function onPointerMove(event: PointerEvent) {
      pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = -(event.clientY / window.innerHeight - 0.5) * 2;
    }

    if (!reduceMotion) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    // ── Rendering ──────────────────────────────
    const startTime = performance.now();
    let frame = 0;
    let running = false;
    let visible = true;

    function drawStill() {
      updateLines(0);
      renderer.render(scene, camera);
    }

    function render(now: number) {
      const t = (now - startTime) / 1000;

      updateLines(t);

      particles.rotation.y = t * 0.09;
      particles.rotation.x = Math.sin(t * 0.15) * 0.08;

      camera.position.x += (pointer.x * 2.2 - camera.position.x) * 0.06;
      camera.position.y += (0.5 + pointer.y * 1.4 - camera.position.y) * 0.06;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
      frame = requestAnimationFrame(render);
    }

    function sync() {
      if (reduceMotion) return;

      const shouldRun = visible && !document.hidden;

      if (shouldRun && !running) {
        running = true;
        frame = requestAnimationFrame(render);
      } else if (!shouldRun && running) {
        running = false;
        cancelAnimationFrame(frame);
      }
    }

    function resize() {
      const width = host!.clientWidth || 1;
      const height = host!.clientHeight || 1;

      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      if (reduceMotion) drawStill();
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    visibilityObserver.observe(host);

    document.addEventListener("visibilitychange", sync);

    resize();

    if (reduceMotion) {
      drawStill();
    } else {
      sync();
    }

    return () => {
      running = false;
      cancelAnimationFrame(frame);

      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onPointerMove);

      particleGeometry.dispose();
      particleMaterial.dispose();
      main.geometry.dispose();
      main.material.dispose();
      ghost.geometry.dispose();
      ghost.material.dispose();
      grid.geometry.dispose();
      gridMaterial.dispose();

      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 opacity-[0.16]"
    />
  );
}
