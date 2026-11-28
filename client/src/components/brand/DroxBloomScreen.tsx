"use client";
/* ─────────────────────────────────────────────────────────────────────────
 * DroxBloomScreen — l'écran de chargement du login (GLOBAL).
 *
 * Posé UNE fois à la racine de l'App (App.tsx) : il survit à la navigation
 * (landing → /agent), donc l'utilisateur voit TOUTE la séquence pendant
 * que la session s'échange et que le chat se charge dessous.
 *
 * Séquence (~6 s, voulue longue pour bien voir le chargement) :
 *   · « DROX » s'allume lettre après lettre en rose (D doré, R rose vif,
 *     O pâle, X framboise)
 *   · une rose éclate dessous : bouton fermé → pétales en éventail → cœur
 *   · particules roses qui montent + phrases de statut qui tournent
 *   · fondu de sortie, puis l'écran se retire (drapeau sessionStorage
 *     drox_bloom posé par le bouton « Connexion » avant la redirection).
 * ───────────────────────────────────────────────────────────────────────── */

import { useEffect, useState } from "react";
/* CSS embarqué avec le composant : chargé sur TOUTES les pages (l'écran est
   monté dans App.tsx, y compris /agent où orbit.css du landing n'existe pas). */
import "./droxbloom.css";

const LETTERS = [
  { ch: "D", color: "#e8b4a6", delay: 0.3 },
  { ch: "R", color: "#f4a8c8", delay: 1.1 },
  { ch: "O", color: "#e05a9a", delay: 1.9 },
  { ch: "X", color: "#c23e7c", delay: 2.7 },
];

const PHRASES = [
  "Connexion en cours…",
  "Réveil de l'agent…",
  "Ouverture de la rose…",
  "Préparation de votre espace…",
];

/** Petits points qui montent autour de la rose pendant la floraison. */
function Sparks() {
  const items = Array.from({ length: 14 }, (_, i) => i);
  return (
    <div className="drox-bloom__sparks" aria-hidden="true">
      {items.map((i) => (
        <span
          key={i}
          className="drox-bloom__spark"
          style={{
            left: `${8 + (i * 84) % 84}%`,
            animationDelay: `${(i % 7) * 0.42}s`,
            animationDuration: `${3.2 + (i % 5) * 0.5}s`,
            opacity: i % 3 === 0 ? 0.55 : 0.3,
          }}
        />
      ))}
    </div>
  );
}

/** La rose : un bouton fermé qui s'ouvre — pétales en éventail + cœur. */
function BloomRose() {
  const petals = Array.from({ length: 8 }, (_, i) => i);
  return (
    <div className="drox-bloom__rose" aria-hidden="true">
      {/* halo qui respire */}
      <span className="drox-bloom__halo" />
      {/* pétales extérieurs : éventail rotatif */}
      <div className="drox-bloom__fan">
        {petals.map((i) => (
          <span
            key={i}
            className="drox-bloom__petal drox-bloom__petal--outer"
            style={{
              transform: `rotate(${i * 45}deg) translateY(-34px)`,
              animationDelay: `${1.1 + (i % 4) * 0.18}s`,
            }}
          />
        ))}
      </div>
      {/* pétales intérieurs plus sombres, plus tardifs */}
      <div className="drox-bloom__fan drox-bloom__fan--inner">
        {petals.slice(0, 5).map((i) => (
          <span
            key={i}
            className="drox-bloom__petal drox-bloom__petal--inner"
            style={{
              transform: `rotate(${i * 72 + 36}deg) translateY(-18px)`,
              animationDelay: `${1.7 + (i % 3) * 0.2}s`,
            }}
          />
        ))}
      </div>
      {/* cœur */}
      <span className="drox-bloom__core" />
    </div>
  );
}

/* Chronologie : animation complète 5.6 s → fondu 0.8 s → retrait. */
const HOLD_MS = 5600;
const EXIT_MS = 800;

export function DroxBloomScreen() {
  const [active, setActive] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [sub, setSub] = useState(0);

  /* Montage : l'écran ne s'affiche que si le drapeau est posé. */
  useEffect(() => {
    try {
      if (sessionStorage.getItem("drox_bloom") === "1") setActive(true);
    } catch {}
  }, []);

  /* Cycle de vie une fois actif : phrases qui tournent, puis sortie. */
  useEffect(() => {
    if (!active) return;

    const rotate = window.setInterval(() => {
      setSub((s) => (s + 1) % PHRASES.length);
    }, 1650);

    const exit = window.setTimeout(() => setExiting(true), HOLD_MS);
    const done = window.setTimeout(() => {
      try {
        sessionStorage.removeItem("drox_bloom");
      } catch {}
      setActive(false);
    }, HOLD_MS + EXIT_MS);

    return () => {
      window.clearInterval(rotate);
      window.clearTimeout(exit);
      window.clearTimeout(done);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      className={`drox-bloom ${exiting ? "drox-bloom--exit" : ""}`}
      role="status"
      aria-label="Connexion à DROX"
    >
      <div className="drox-bloom__inner">
        <h1 className="drox-bloom__word" aria-hidden="true">
          {LETTERS.map((l, i) => (
            <span
              key={i}
              className="drox-bloom__letter"
              style={{ color: l.color, animationDelay: `${l.delay}s` }}
            >
              {l.ch}
            </span>
          ))}
        </h1>

        <BloomRose />
        <Sparks />

        <p className="drox-bloom__status" key={sub}>
          {PHRASES[sub]}
        </p>
      </div>
    </div>
  );
}

export default DroxBloomScreen;
