"use client";
/* ─────────────────────────────────────────────────────────────────────────
 * DroxBloomScreen — l'écran de chargement du login.
 *
 * Un plein écran noir dans lequel, lettre après lettre, « DROX » s'allume
 * en rose (D doré, R rose vif, O pâle, X framboise), pendant qu'une rose
 * éclate en dessous : elle démarre en tout petit bouton fermé puis s'ouvre
 * en grand — pétales SVG animés, halo rose qui respire, particules qui
 * montent. La scène reste affichée tant que le navigateur traverse la
 * redirection d'authentification (le drapeau est en sessionStorage).
 * ───────────────────────────────────────────────────────────────────────── */

import { useEffect, useState } from "react";

const LETTERS = [
  { ch: "D", color: "#e8b4a6", delay: 0.15 },
  { ch: "R", color: "#f4a8c8", delay: 0.75 },
  { ch: "O", color: "#e05a9a", delay: 1.35 },
  { ch: "X", color: "#c23e7c", delay: 1.95 },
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
              animationDelay: `${0.9 + (i % 4) * 0.12}s`,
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
              animationDelay: `${1.25 + (i % 3) * 0.15}s`,
            }}
          />
        ))}
      </div>
      {/* cœur */}
      <span className="drox-bloom__core" />
    </div>
  );
}

export function DroxBloomScreen() {
  const [sub, setSub] = useState(0);
  const [gone, setGone] = useState(false);

  // La phrase de statut tourne : préparation → connexion → agent.
  useEffect(() => {
    const phrases = [
      "Connexion en cours…",
      "Réveil de l'agent…",
      "Ouverture de la rose…",
    ];
    const t = window.setInterval(() => {
      setSub((s) => (s + 1) % phrases.length);
    }, 1900);
    return () => window.clearInterval(t);
  }, []);

  // Filet de sécurité : si la redirection n'aboutit pas (retour au
  // landing sans ticket), l'écran s'efface tout seul au bout de 12 s.
  useEffect(() => {
    const failsafe = window.setTimeout(() => setGone(true), 12000);
    const onSession = () => setGone(true);
    window.addEventListener("login_success", onSession);
    window.addEventListener("session_ready", onSession);
    return () => {
      window.clearTimeout(failsafe);
      window.removeEventListener("login_success", onSession);
      window.removeEventListener("session_ready", onSession);
    };
  }, []);

  if (gone) return null;

  return (
    <div className="drox-bloom" role="status" aria-label="Connexion à DROX">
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
          {["Connexion en cours…", "Réveil de l'agent…", "Ouverture de la rose…"][sub]}
        </p>
      </div>
    </div>
  );
}

export default DroxBloomScreen;
