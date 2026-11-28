"use client";
/* ─────────────────────────────────────────────────────────────────────────
 * CurvedGallery — galerie d'images générées par DROX, à la Apple :
 * les images « entrent » courbées depuis un bord, s'aplatissent au centre
 * puis repartent en s'incurvant vers l'autre bord (cover-flow maison).
 * D'après la maquette fournie par l'utilisateur : titre centré, rangée
 * d'images aux coins très arrondis, légende discrète, fond très sombre.
 * Thèmes : nature & aléatoire — cliquer sur une vignette la met au centre.
 * ───────────────────────────────────────────────────────────────────────── */

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

interface GalleryItem {
  src: string;
  label: string;
  prompt: string;
}

const ITEMS: GalleryItem[] = [
  {
    src: "/images/gallery/nature-1.png",
    label: "Jardin de roses",
    prompt: "« un jardin de roses à l'heure dorée »",
  },
  {
    src: "/images/gallery/nature-2.png",
    label: "Aurore boréale",
    prompt: "« une aurore boréale rose sur un lac gelé »",
  },
  {
    src: "/images/gallery/nature-3.png",
    label: "Vallée luisante",
    prompt: "« une vallée bioluminescente la nuit »",
  },
  {
    src: "/images/gallery/random-1.png",
    label: "Vagues de chrome",
    prompt: "« du chrome liquide or-rose sur fond noir »",
  },
  {
    src: "/images/gallery/random-2.png",
    label: "Papillon néon",
    prompt: "« un papillon-rose aux ailes néon »",
  },
  {
    src: "/images/gallery/random-3.png",
    label: "Nature morte",
    prompt: "« une rose dans un vase, clair-obscur »",
  },
];

export function CurvedGallery() {
  const [center, setCenter] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mounted, setMounted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-rotation douce de la galerie (s'arrête au survol / au focus).
  useEffect(() => {
    setMounted(true);
    const t = window.setInterval(() => {
      if (!paused) setCenter((c) => (c + 1) % ITEMS.length);
    }, 3600);
    return () => window.clearInterval(t);
  }, [paused]);

  const offsetFor = useCallback(
    (index: number) => {
      // Distance « circulaire » par rapport à l'élément central (-3..+3).
      const half = Math.floor(ITEMS.length / 2);
      let d = index - center;
      if (d > half) d -= ITEMS.length;
      if (d < -half) d += ITEMS.length;
      return d;
    },
    [center],
  );

  return (
    <section className="relative w-full bg-[#0e0b10] py-[clamp(48px,7dvh,96px)]">
      {/* Titre façon Apple : centré, deux lignes, une touche de rose */}
      <div className="mx-auto mb-3 max-w-3xl px-6 text-center">
        <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.22em] text-[#f4a8c8]">
          Génération d'images
        </p>
        <h2 className="text-[clamp(30px,5.2vw,58px)] font-bold leading-[1.05] tracking-[-0.02em] text-white">
          Chaque image,
          <br />
          née d'une phrase.
        </h2>
      </div>

      {/* Piste : images courbées sur les bords, plane au centre */}
      <div
        className="gallery-track relative mt-10 flex h-[clamp(220px,32dvh,330px)] w-full items-center justify-center"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {ITEMS.map((item, i) => {
          const d = offsetFor(i);
          const abs = Math.abs(d);
          const isCenter = d === 0;
          const visible = abs <= 3;
          if (!visible && !mounted) return null;

          // courbure : 0 au centre, ±max sur les bords
          const curve = d * -8;
          const rotateY = d * -34;
          const x = d * (d === 0 ? 0 : d > 0 ? 1 : -1) * Math.min(abs, 3) * 0; // base
          const translateX = d * (window ? 0 : 0); // placeholder neutralisé
          const shiftX = d * 168;

          return (
            <motion.button
              key={item.src}
              type="button"
              aria-label={`Voir ${item.label}`}
              onClick={() => setCenter(i)}
              className="absolute focus:outline-none"
              style={{
                zIndex: 10 - abs,
                perspective: 900,
              }}
              animate={{
                x: shiftX,
                scale: isCenter ? 1 : Math.max(0.62, 1 - abs * 0.13),
                rotateY,
                rotateZ: curve * 0.35,
                opacity: abs > 2 ? 0 : 1,
                filter: isCenter ? "brightness(1)" : "brightness(0.55)",
              }}
              transition={{
                type: "spring",
                stiffness: 210,
                damping: 26,
                opacity: { duration: 0.4 },
              }}
              whileHover={isCenter ? { scale: 1.02 } : undefined}
            >
              <div
                className="overflow-hidden rounded-[clamp(14px,2vw,26px)] border border-white/10"
                style={{
                  width: "clamp(190px, 26vw, 340px)",
                  height: "clamp(110px, 15vw, 196px)",
                }}
              >
                <img
                  src={item.src}
                  alt={`${item.label} — image générée par DROX`}
                  loading="lazy"
                  draggable={false}
                  className="h-full w-full object-cover select-none"
                />
              </div>
            </motion.button>
          );
        })}

        {/* Halo rose discret derrière l'élément central */}
        <div
          className="pointer-events-none absolute inset-y-6 left-1/2 -z-0 h-auto w-[52vw] -translate-x-1/2 rounded-full opacity-25 blur-[90px]"
          style={{
            background:
              "radial-gradient(ellipse at center, #e05a9a 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Légende façon Apple — la phrase qui a généré l'image centrale */}
      <div className="mx-auto mt-8 max-w-xl px-6 text-center">
        <p className="text-[13px] leading-relaxed text-white/45">
          {mounted ? ITEMS[center].prompt : ""}
        </p>
        <p className="mt-1 text-[11px] text-white/30">
          Demandez, DROX dessine — nature, art ou thèmes aléatoires.
        </p>
      </div>

      {/* Pastilles de navigation */}
      <div className="mt-6 flex items-center justify-center gap-2">
        {ITEMS.map((item, i) => (
          <button
            key={`dot-${item.src}`}
            type="button"
            aria-label={`Aller à ${item.label}`}
            onClick={() => setCenter(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === center
                ? "w-6 bg-[#e05a9a]"
                : "w-1.5 bg-white/25 hover:bg-white/45"
            }`}
          />
        ))}
      </div>
    </section>
  );
}

export default CurvedGallery;
