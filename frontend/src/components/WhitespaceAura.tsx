"use client";

import React, { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: string;
  alpha: number;
}

interface Burst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  color: string;
}

/**
 * Interactive white-space silk aura, swirling gold/wine dust canvas,
 * delicate gold sparkle trail (no cursor circles), and card hover spotlight.
 * Respects both `html.motion` (footer Pause/Play toggle) and prefers-reduced-motion.
 */
export default function WhitespaceAura() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const auraRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const aura = auraRef.current;
    if (!canvas) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const mouse = { x: -999, y: -999, active: false };
    let ax = -999;
    let ay = -999;

    const count = Math.min(48, Math.max(24, Math.floor((w * h) / 30000)));
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35 - 0.08,
      r: 1.5 + Math.random() * 2.8,
      hue: Math.random() > 0.35 ? "rgba(199,154,82," : "rgba(121,21,42,",
      alpha: 0.16 + Math.random() * 0.32,
    }));

    const bursts: Burst[] = [];
    let lastBurst = 0;
    let lastSpark = 0;
    const isFinePointer = window.matchMedia?.("(pointer: fine)").matches;

    const onMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      if (aura) aura.classList.add("visible");

      const motionOn = document.documentElement.classList.contains("motion");
      const now = performance.now();

      if (motionOn && now - lastBurst > 28) {
        lastBurst = now;
        bursts.push({
          x: e.clientX + (Math.random() - 0.5) * 18,
          y: e.clientY + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 0.9,
          vy: -0.4 - Math.random() * 0.8,
          r: 2 + Math.random() * 3.2,
          life: 1,
          color: Math.random() > 0.3 ? "199,154,82" : "168,90,99",
        });
        if (bursts.length > 70) bursts.shift();
      }

      if (isFinePointer && motionOn && now - lastSpark > 46) {
        lastSpark = now;
        const spark = document.createElement("span");
        spark.className = "hom-cursor-spark";
        spark.style.left = `${e.clientX + (Math.random() - 0.5) * 14}px`;
        spark.style.top = `${e.clientY + (Math.random() - 0.5) * 14}px`;
        document.body.appendChild(spark);
        window.setTimeout(() => spark.remove(), 760);
      }

      const target = e.target as HTMLElement | null;
      const card = target?.closest?.(
        ".hom-spotlight, article.group, .category-card, .logo-frame"
      ) as HTMLElement | null;
      if (card) {
        const rect = card.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          card.style.setProperty("--mx", `${((e.clientX - rect.left) / rect.width) * 100}%`);
          card.style.setProperty("--my", `${((e.clientY - rect.top) / rect.height) * 100}%`);
        }
      }
    };

    const onMouseLeave = () => {
      mouse.active = false;
      if (aura) aura.classList.remove("visible");
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave);

    let rafId = 0;
    const frame = () => {
      ctx.clearRect(0, 0, w, h);
      const motionOn = document.documentElement.classList.contains("motion");

      if (motionOn) {
        if (aura && mouse.active) {
          ax += (mouse.x - ax) * 0.1;
          ay += (mouse.y - ay) * 0.1;
          aura.style.left = `${ax}px`;
          aura.style.top = `${ay}px`;
        }

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -10) p.x = w + 10;
          if (p.x > w + 10) p.x = -10;
          if (p.y < -10) p.y = h + 10;
          if (p.y > h + 10) p.y = -10;

          if (mouse.active) {
            const dx = mouse.x - p.x;
            const dy = mouse.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 170 && dist > 1) {
              const pull = (1 - dist / 170) * 0.45;
              p.x += (-dy / dist) * pull * 1.1;
              p.y += (dx / dist) * pull * 1.1;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(mouse.x, mouse.y);
              ctx.strokeStyle = `rgba(199,154,82,${(1 - dist / 170) * 0.18})`;
              ctx.lineWidth = 0.9;
              ctx.stroke();
            }
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `${p.hue}${p.alpha})`;
          ctx.fill();
        }

        for (let i = bursts.length - 1; i >= 0; i--) {
          const b = bursts[i];
          b.x += b.vx;
          b.y += b.vy;
          b.life -= 0.022;
          if (b.life <= 0) {
            bursts.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r * b.life, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${b.color},${b.life * 0.62})`;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseleave", onMouseLeave);
      document.querySelectorAll(".hom-cursor-spark").forEach((el) => el.remove());
    };
  }, []);

  return (
    <>
      <canvas id="hom-aura-canvas" ref={canvasRef} aria-hidden="true" />
      <div className="hom-cursor-aura" ref={auraRef} aria-hidden="true" />
    </>
  );
}
