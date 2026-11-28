"use client";
/* ─────────────────────────────────────────────────────────────────────────
 * RoseTrail — LA rose interactive historique de la page d'accueil DROX.
 * Restaurée telle quelle depuis l'ancien design : deux calques d'image
 * (lily-front + lily-reveal) masqués par des canvas hors écran ; le passage
 * de la souris « brûle » le calque de devant (destination-out) et révèle le
 * calque du dessous via des blobs organiques 24 points qui s'estompent.
 * ───────────────────────────────────────────────────────────────────────── */

import { useEffect, useRef } from "react";

const FRONT_LILY = "/images/lily-front.png";
const REVEAL_LILY = "/images/lily-reveal.png";

const TRAIL_MAX_POINTS = 60;
const TRAIL_HEAD_R = 140;
const TRAIL_FADE_SPEED = 0.92;
const TRAIL_SAMPLE_DIST = 8;

interface TrailPoint {
  x: number;
  y: number;
  r: number;
  alpha: number;
  seed: number;
}

export function RoseTrail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const flowerRef = useRef<HTMLDivElement>(null);
  const bgLayerRef = useRef<HTMLDivElement>(null);
  const topLayerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const flower = flowerRef.current;
    const bgLayer = bgLayerRef.current;
    const topLayer = topLayerRef.current;
    if (!stage || !flower || !bgLayer || !topLayer) return;

    // Offscreen canvases (display:none) sized to .flower
    const bgCanvas = document.createElement("canvas");
    const topCanvas = document.createElement("canvas");
    bgCanvas.style.display = "none";
    topCanvas.style.display = "none";
    const bgCtx = bgCanvas.getContext("2d", { willReadFrequently: false });
    const topCtx = topCanvas.getContext("2d", { willReadFrequently: false });

    let canvasW = 500;
    let canvasH = 750;

    const updateDimensions = () => {
      const rect = flower.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        canvasW = Math.round(rect.width);
        canvasH = Math.round(rect.height);
        bgCanvas.width = canvasW;
        bgCanvas.height = canvasH;
        topCanvas.width = canvasW;
        topCanvas.height = canvasH;
      }
    };

    updateDimensions();
    window.addEventListener("resize", updateDimensions);

    const ro = new ResizeObserver(() => {
      updateDimensions();
    });
    ro.observe(flower);

    let isHovering = false;
    let headRadius = 0;
    let time = 0;
    let currentX = 0;
    let currentY = 0;
    let lastSampleX = -999;
    let lastSampleY = -999;
    let trail: TrailPoint[] = [];
    let rafId: number;
    let wasActive = false;

    const onMouseMove = (e: MouseEvent) => {
      const stageRect = stage.getBoundingClientRect();
      if (
        e.clientX < stageRect.left ||
        e.clientX > stageRect.right ||
        e.clientY < stageRect.top ||
        e.clientY > stageRect.bottom
      ) {
        isHovering = false;
        return;
      }
      isHovering = true;
      const rect = flower.getBoundingClientRect();
      if (canvasW !== Math.round(rect.width) && rect.width > 0) {
        updateDimensions();
      }
      currentX = e.clientX - rect.left;
      currentY = e.clientY - rect.top;
    };

    const onMouseEnter = () => {
      isHovering = true;
    };

    const onMouseLeave = () => {
      isHovering = false;
    };

    stage.addEventListener("mousemove", onMouseMove);
    stage.addEventListener("mouseenter", onMouseEnter);
    stage.addEventListener("mouseleave", onMouseLeave);
    window.addEventListener("mousemove", onMouseMove);

    // Blob organique lissé à 24 points (morph mathématique)
    const drawMorphBlob = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      t: number,
      seed: number,
    ) => {
      if (r < 2) return;
      const pts: { x: number; y: number }[] = [];

      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2;
        const n1 = Math.sin(angle * 3 + t * 1.4 + seed) * 0.45;
        const n2 = Math.sin(angle * 5 - t * 0.9 + seed * 2.3) * 0.3;
        const n3 = Math.cos(angle * 2 + t * 1.8 + seed * 0.7) * 0.25;
        const noise = (n1 + n2 + n3) * 44 * (r / 140);
        const ptR = Math.max(0, r + noise);
        pts.push({
          x: cx + Math.cos(angle) * ptR,
          y: cy + Math.sin(angle) * ptR,
        });
      }

      ctx.beginPath();
      const midX0 = (pts[0].x + pts[pts.length - 1].x) / 2;
      const midY0 = (pts[0].y + pts[pts.length - 1].y) / 2;
      ctx.moveTo(midX0, midY0);
      for (let i = 0; i < pts.length; i++) {
        const nextPt = pts[(i + 1) % pts.length];
        const midX = (pts[i].x + nextPt.x) / 2;
        const midY = (pts[i].y + nextPt.y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      ctx.closePath();
      ctx.fill();
    };

    const loop = () => {
      time += 0.016;
      const targetR = isHovering ? TRAIL_HEAD_R : 0;
      headRadius += (targetR - headRadius) * (isHovering ? 0.14 : 0.04);

      if (isHovering && headRadius > 5) {
        const dx = currentX - lastSampleX;
        const dy = currentY - lastSampleY;
        const dist = Math.hypot(dx, dy);
        if (dist > TRAIL_SAMPLE_DIST) {
          trail.push({
            x: currentX,
            y: currentY,
            r: headRadius,
            alpha: 1,
            seed: Math.random() * 100,
          });
          if (trail.length > TRAIL_MAX_POINTS) {
            trail.shift();
          }
          lastSampleX = currentX;
          lastSampleY = currentY;
        }
      }

      // Decay trail points (alpha *= 0.92, r *= 0.995)
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].alpha *= TRAIL_FADE_SPEED;
        trail[i].r *= 0.995;
        if (trail[i].alpha < 0.01) {
          trail.splice(i, 1);
        }
      }

      const isActive = trail.length > 0 || (isHovering && headRadius > 2);

      if (isActive && bgCtx && topCtx) {
        wasActive = true;

        // 1. FRONT/BG Canvas: fond blanc, trous découpés en destination-out
        bgCtx.clearRect(0, 0, canvasW, canvasH);
        bgCtx.fillStyle = "#ffffff";
        bgCtx.fillRect(0, 0, canvasW, canvasH);

        bgCtx.globalCompositeOperation = "destination-out";
        for (const p of trail) {
          bgCtx.fillStyle = `rgba(0, 0, 0, ${p.alpha})`;
          drawMorphBlob(bgCtx, p.x, p.y, p.r, time, p.seed);
        }
        if (isHovering && headRadius > 2) {
          bgCtx.fillStyle = "#000000";
          drawMorphBlob(bgCtx, currentX, currentY, headRadius, time, 0);
        }
        bgCtx.globalCompositeOperation = "source-over";

        // 2. REVEAL/TOP Canvas : fond transparent, blobs blancs
        topCtx.clearRect(0, 0, canvasW, canvasH);
        topCtx.globalCompositeOperation = "source-over";
        for (const p of trail) {
          topCtx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
          drawMorphBlob(topCtx, p.x, p.y, p.r, time, p.seed);
        }
        if (isHovering && headRadius > 2) {
          topCtx.fillStyle = "#ffffff";
          drawMorphBlob(topCtx, currentX, currentY, headRadius, time, 0);
        }

        const bgUrl = bgCanvas.toDataURL("image/png");
        const topUrl = topCanvas.toDataURL("image/png");

        bgLayer.style.maskImage = `url(${bgUrl})`;
        bgLayer.style.webkitMaskImage = `url(${bgUrl})`;
        topLayer.style.maskImage = `url(${topUrl})`;
        topLayer.style.webkitMaskImage = `url(${topUrl})`;
      } else if (wasActive) {
        wasActive = false;
        bgLayer.style.maskImage = "";
        bgLayer.style.webkitMaskImage = "";
        topLayer.style.maskImage = "linear-gradient(#0000, #0000)";
        topLayer.style.webkitMaskImage = "linear-gradient(#0000, #0000)";
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateDimensions);
      window.removeEventListener("mousemove", onMouseMove);
      ro.disconnect();
      stage.removeEventListener("mousemove", onMouseMove);
      stage.removeEventListener("mouseenter", onMouseEnter);
      stage.removeEventListener("mouseleave", onMouseLeave);
    };
  }, []);

  return (
    <div className="orbit-flower" ref={flowerRef}>
      <img
        className="orbit-flower__sizer"
        src={FRONT_LILY}
        alt=""
        aria-hidden="true"
      />
      <div
        className="orbit-flower__layer orbit-flower__layer--bg"
        ref={bgLayerRef}
      >
        <img src={FRONT_LILY} alt="Rose interactive DROX" />
      </div>
      <div
        className="orbit-flower__layer orbit-flower__layer--top"
        aria-hidden="true"
        ref={topLayerRef}
      >
        <img src={REVEAL_LILY} alt="" />
      </div>
    </div>
  );
}

export default RoseTrail;
