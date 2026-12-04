import { useEffect, useRef } from 'react';
import type { WeatherEffect } from '../types/bio';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  windVx: number;
  windVy: number;
  size: number;
  alpha: number;
  phase: number;
  depth: number;
  rotation: number;
  rotSpeed: number;
  isCrystal: boolean;
  glyph?: string;
}

const MATRIX_GLYPHS = '01アイウエオカキクケコサシスセソタチツテト';

function drawIceCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
  ctx.lineWidth = Math.max(0.9, radius * 0.12);
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    // Crystalline dendritic side branches
    const branchBase = -radius * 0.56;
    const branchLen = radius * 0.3;
    ctx.moveTo(0, branchBase);
    ctx.lineTo(-branchLen * 0.65, branchBase - branchLen * 0.65);
    ctx.moveTo(0, branchBase);
    ctx.lineTo(branchLen * 0.65, branchBase - branchLen * 0.65);
    ctx.stroke();
  }

  // Soft icy core glow
  ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15)})`;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, radius * 0.16), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

let cachedBokehSprite: HTMLCanvasElement | null = null;

function getBokehSprite(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedBokehSprite) return cachedBokehSprite;
  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;
  const half = size / 2;
  const grad = octx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.52, 'rgba(224, 242, 254, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  octx.fillStyle = grad;
  octx.fillRect(0, 0, size, size);
  cachedBokehSprite = off;
  return off;
}

function drawBokehSnowflake(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement | null,
  x: number,
  y: number,
  radius: number,
  alpha: number,
) {
  if (sprite && radius >= 2.1) {
    ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = 1;
    return;
  }
  ctx.fillStyle = `rgba(224, 242, 254, ${alpha})`;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.72, 0, Math.PI * 2);
  ctx.fill();
}

export function EffectsCanvas({
  weather,
  accentColor,
}: {
  weather: WeatherEffect;
  accentColor: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || weather === 'none') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let flashAlpha = 0;
    let nextLightningTick = 120;

    let pointerX = -9999;
    let pointerY = -9999;
    let pointerVx = 0;
    let pointerVy = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if (pointerX > -5000) {
        pointerVx = Math.max(-18, Math.min(18, (e.clientX - pointerX) * 0.35));
        pointerVy = Math.max(-18, Math.min(18, (e.clientY - pointerY) * 0.35));
      }
      pointerX = e.clientX;
      pointerY = e.clientY;
    };

    const onPointerLeave = () => {
      pointerX = -9999;
      pointerY = -9999;
      pointerVx = 0;
      pointerVy = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    const bokehSprite = getBokehSprite();
    let frostBottomGrad: CanvasGradient | null = null;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      frostBottomGrad = ctx.createLinearGradient(0, height - 110, 0, height);
      frostBottomGrad.addColorStop(0, 'rgba(224, 242, 254, 0)');
      frostBottomGrad.addColorStop(1, 'rgba(224, 242, 254, 0.06)');
    };

    resize();
    window.addEventListener('resize', resize);

    const count =
      weather === 'rain' || weather === 'lightning'
        ? 115
        : weather === 'frost'
          ? 110
          : weather === 'snow'
            ? 85
            : weather === 'starfield'
              ? 100
              : weather === 'matrix'
                ? Math.max(24, Math.floor(width / 28))
                : weather === 'fireflies'
                  ? 38
                  : weather === 'embers'
                    ? 58
                    : weather === 'aurora'
                      ? 3
                      : 75;

    const particles: Particle[] = Array.from({ length: count }, (_, idx) => {
      if (weather === 'matrix') {
        const colX = (idx / count) * width + Math.random() * 14;
        return {
          x: colX,
          y: Math.random() * height,
          vx: 0,
          vy: 2.2 + Math.random() * 2.8,
          windVx: 0,
          windVy: 0,
          size: 13,
          alpha: 0.25 + Math.random() * 0.55,
          phase: Math.random() * 100,
          depth: 1,
          rotation: 0,
          rotSpeed: 0,
          isCrystal: false,
          glyph: MATRIX_GLYPHS[Math.floor(Math.random() * MATRIX_GLYPHS.length)],
        };
      }
      if (weather === 'aurora') {
        return {
          x: 0,
          y: height * (0.14 + idx * 0.11),
          vx: 0.004 + idx * 0.002,
          vy: 0,
          windVx: 0,
          windVy: 0,
          size: 110 + idx * 35,
          alpha: 0.14 - idx * 0.025,
          phase: idx * 2.1,
          depth: 1,
          rotation: 0,
          rotSpeed: 0,
          isCrystal: false,
        };
      }
      if (weather === 'frost' || weather === 'snow') {
        // 0 = distant mist, 1 = mid crisp flake, 2 = near foreground bokeh / ice crystal
        const depth = idx % 5 === 0 ? 2 : idx % 2 === 0 ? 1 : 0;
        const isCrystal = weather === 'frost' && depth === 2 && idx % 10 === 0;
        const baseSize =
          weather === 'frost'
            ? depth === 2
              ? isCrystal
                ? 7 + Math.random() * 5
                : 5.5 + Math.random() * 5.5
              : depth === 1
                ? 2.6 + Math.random() * 2.4
                : 1.4 + Math.random() * 1.4
            : depth === 2
              ? 3.8 + Math.random() * 3.2
              : depth === 1
                ? 2.0 + Math.random() * 1.8
                : 1.2 + Math.random() * 1.1;

        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.35) * (0.25 + depth * 0.25),
          vy: (0.45 + Math.random() * 0.75) * (0.65 + depth * 0.55),
          windVx: 0,
          windVy: 0,
          size: baseSize,
          alpha:
            depth === 2
              ? 0.45 + Math.random() * 0.38
              : depth === 1
                ? 0.4 + Math.random() * 0.45
                : 0.18 + Math.random() * 0.25,
          phase: Math.random() * Math.PI * 2,
          depth,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.022,
          isCrystal,
        };
      }
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx:
          weather === 'rain' || weather === 'lightning'
            ? -1.4 - Math.random() * 0.8
            : weather === 'fireflies'
              ? (Math.random() - 0.5) * 0.65
              : weather === 'embers'
                ? (Math.random() - 0.5) * 0.7
                : (Math.random() - 0.5) * 0.15,
        vy:
          weather === 'rain' || weather === 'lightning'
            ? 9 + Math.random() * 6
            : weather === 'fireflies'
              ? (Math.random() - 0.5) * 0.5
              : weather === 'embers'
                ? -(0.6 + Math.random() * 1.3)
                : (Math.random() - 0.5) * 0.15,
        windVx: 0,
        windVy: 0,
        size:
          weather === 'rain' || weather === 'lightning'
            ? 12 + Math.random() * 14
            : weather === 'fireflies'
              ? 2 + Math.random() * 2.4
              : weather === 'embers'
                ? 1.5 + Math.random() * 2.2
                : 0.8 + Math.random() * 1.6,
        alpha: 0.2 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        depth: 1,
        rotation: 0,
        rotSpeed: 0,
        isCrystal: false,
      };
    });

    const drawFrame = (tick: number) => {
      ctx.clearRect(0, 0, width, height);

      if (weather === 'lightning' && !reducedMotion) {
        if (tick >= nextLightningTick) {
          flashAlpha = 0.28 + Math.random() * 0.25;
          nextLightningTick = tick + 180 + Math.floor(Math.random() * 260);
        }
        if (flashAlpha > 0.01) {
          ctx.fillStyle = `rgba(226, 232, 240, ${flashAlpha})`;
          ctx.fillRect(0, 0, width, height);
          flashAlpha *= 0.86;
        }
      }

      if (weather === 'aurora') {
        for (const band of particles) {
          const offset = reducedMotion ? 0 : tick * band.vx + band.phase;
          const grad = ctx.createLinearGradient(0, band.y - band.size, 0, band.y + band.size);
          grad.addColorStop(0, 'transparent');
          grad.addColorStop(0.5, accentColor);
          grad.addColorStop(1, 'transparent');

          ctx.save();
          ctx.globalAlpha = band.alpha;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, band.y + band.size);
          for (let x = 0; x <= width; x += 48) {
            const wave = Math.sin(x * 0.004 + offset) * 34 + Math.cos(x * 0.009 - offset) * 18;
            ctx.lineTo(x, band.y + wave);
          }
          ctx.lineTo(width, band.y + band.size * 1.6);
          ctx.lineTo(0, band.y + band.size * 1.6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        return;
      }

      if (weather === 'matrix') {
        ctx.font = '13px "JetBrains Mono", monospace';
        for (const col of particles) {
          if (!reducedMotion) {
            col.y += col.vy;
            if (col.y > height + 40) {
              col.y = -30;
            }
            if (tick % 8 === 0 && Math.random() > 0.5) {
              col.glyph = MATRIX_GLYPHS[Math.floor(Math.random() * MATRIX_GLYPHS.length)];
            }
          }
          for (let trail = 0; trail < 5; trail++) {
            const ty = col.y - trail * 16;
            if (ty < -20 || ty > height + 20) continue;
            ctx.fillStyle = trail === 0 ? '#ffffff' : accentColor;
            ctx.globalAlpha = Math.max(0.05, col.alpha * (1 - trail * 0.2));
            const char =
              MATRIX_GLYPHS[
                (Math.floor(col.phase) + trail) % MATRIX_GLYPHS.length
              ];
            ctx.fillText(trail === 0 ? col.glyph ?? char : char, col.x, ty);
          }
        }
        ctx.globalAlpha = 1;
        return;
      }

      const globalGust =
        weather === 'frost'
          ? Math.sin(tick * 0.007) * 0.55 + Math.cos(tick * 0.017) * 0.25
          : weather === 'snow'
            ? Math.sin(tick * 0.008) * 0.3
            : 0;

      // Subtle atmospheric frost mist along bottom edge for Crystal Snow
      if (weather === 'frost' && frostBottomGrad) {
        ctx.fillStyle = frostBottomGrad;
        ctx.fillRect(0, height - 110, width, 110);
      }

      for (const p of particles) {
        if (!reducedMotion) {
          if (weather === 'frost' || weather === 'snow') {
            // Pointer breeze repulsion & wake
            if (pointerX > -5000) {
              const dx = p.x - pointerX;
              const dy = p.y - pointerY;
              const distSq = dx * dx + dy * dy;
              const influence = weather === 'frost' ? 145 : 100;
              if (distSq < influence * influence && distSq > 4) {
                const dist = Math.sqrt(distSq);
                const strength = (1 - dist / influence) * (0.28 + p.depth * 0.22);
                p.windVx += (dx / dist) * strength + pointerVx * 0.045;
                p.windVy += (dy / dist) * strength * 0.5 + pointerVy * 0.035;
              }
            }
            p.windVx *= 0.94;
            p.windVy *= 0.94;

            const flutter = Math.sin(tick * 0.018 + p.phase) * (0.28 + p.depth * 0.18);
            p.x += p.vx + globalGust * (0.5 + p.depth * 0.35) + flutter + p.windVx;
            p.y += p.vy + p.windVy;
            p.rotation += p.rotSpeed + p.windVx * 0.015;
          } else if (weather === 'embers') {
            p.x += p.vx + Math.sin(tick * 0.015 + p.phase) * 0.38;
            p.y += p.vy;
          } else if (weather === 'fireflies') {
            p.x += p.vx + Math.sin(tick * 0.02 + p.phase) * 0.45;
            p.y += p.vy + Math.cos(tick * 0.018 + p.phase) * 0.35;
          } else {
            p.x += p.vx;
            p.y += p.vy;
          }

          if (p.y > height + 24) {
            p.y = -20;
            p.x = Math.random() * width;
            p.windVx = 0;
            p.windVy = 0;
          } else if (p.y < -24) {
            p.y = height + 20;
            p.x = Math.random() * width;
          }
          if (p.x > width + 24) p.x = -20;
          if (p.x < -24) p.x = width + 20;
        }

        if (weather === 'rain' || weather === 'lightning') {
          ctx.strokeStyle = `rgba(228, 228, 231, ${p.alpha * 0.45})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.8, p.y + p.size);
          ctx.stroke();
        } else if (weather === 'frost') {
          const shimmer = reducedMotion
            ? 1
            : 0.72 + 0.28 * Math.sin(tick * 0.04 + p.phase);
          const alpha = p.alpha * shimmer;
          if (p.isCrystal) {
            drawIceCrystal(ctx, p.x, p.y, p.size, p.rotation, alpha);
          } else if (p.depth === 2) {
            drawBokehSnowflake(ctx, bokehSprite, p.x, p.y, p.size * 1.45, alpha * 0.68);
          } else {
            drawBokehSnowflake(ctx, bokehSprite, p.x, p.y, p.size, alpha * 0.85);
          }
        } else if (weather === 'snow') {
          drawBokehSnowflake(ctx, bokehSprite, p.x, p.y, p.size * 1.15, p.alpha * 0.82);
        } else if (weather === 'embers') {
          ctx.fillStyle = accentColor;
          ctx.globalAlpha = p.alpha * 0.75;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (weather === 'fireflies') {
          const pulse = reducedMotion
            ? 0.8
            : 0.4 + 0.6 * Math.sin(tick * 0.04 + p.phase);
          ctx.save();
          ctx.globalAlpha = p.alpha * pulse;
          ctx.fillStyle = accentColor;
          ctx.shadowColor = accentColor;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (weather === 'starfield') {
          const twinkle = reducedMotion
            ? 1
            : 0.55 + 0.45 * Math.sin(tick * 0.03 + p.phase);
          ctx.fillStyle = `rgba(244, 244, 245, ${p.alpha * twinkle})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      pointerVx *= 0.85;
      pointerVy *= 0.85;
    };

    if (reducedMotion) {
      drawFrame(0);
    } else {
      let tick = 0;
      const loop = () => {
        tick += 1;
        drawFrame(tick);
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [weather, accentColor]);

  if (weather === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="effects-canvas"
      data-effect={weather}
      className="pointer-events-none fixed inset-0 z-10"
      aria-hidden="true"
    />
  );
}

export function CursorTrailCanvas({
  enabled,
  accentColor,
}: {
  enabled: boolean;
  accentColor: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
    if (reducedMotion || coarsePointer) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const points: { x: number; y: number; life: number; size: number }[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (e: PointerEvent) => {
      points.push({
        x: e.clientX,
        y: e.clientY,
        life: 1,
        size: 1.5 + Math.random() * 1.6,
      });
      if (points.length > 30) points.shift();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const loop = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = points.length - 1; i >= 0; i--) {
        const pt = points[i];
        pt.life -= 0.045;
        pt.y += 0.35;
        if (pt.life <= 0) {
          points.splice(i, 1);
          continue;
        }
        ctx.fillStyle = accentColor;
        ctx.globalAlpha = pt.life * 0.55;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [enabled, accentColor]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="cursor-trail-canvas"
      className="pointer-events-none fixed inset-0 z-30"
      aria-hidden="true"
    />
  );
}
