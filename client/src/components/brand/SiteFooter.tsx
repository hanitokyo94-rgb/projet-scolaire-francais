"use client";
/* ─────────────────────────────────────────────────────────────────────────
 * SiteFooter — pied de page professionnel de la landing DROX.
 * Design & intégration : Hani Labboune (projet scolaire).
 * Avec l'aide de Tariq Ben Suleiman.
 * Le site présente uniquement l'agent : chat + génération d'images.
 * ───────────────────────────────────────────────────────────────────────── */

import droxBrandLogo from "@/pages/drox.png";

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Produit",
    links: [
      { label: "L'agent", href: "#agent" },
      { label: "Galerie d'images", href: "#galerie" },
      { label: "Capacités", href: "#capacites" },
    ],
  },
  {
    title: "Ressources",
    links: [
      { label: "Tarifs", href: "/pricing" },
      { label: "Documentation", href: "#capacites" },
      { label: "Nouvelle conversation", href: "/agent" },
    ],
  },
  {
    title: "À propos",
    links: [
      { label: "Le projet", href: "#accueil" },
      { label: "L'équipe", href: "#agent" },
      { label: "Contact", href: "#agent" },
    ],
  },
];

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative border-t border-white/10 bg-[#0b080c]">
      {/* fine ligne rose en haut du footer */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#e05a9a]/60 to-transparent" />

      <div className="mx-auto w-full max-w-[1200px] px-6 py-[clamp(40px,6dvh,72px)]">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          {/* Bloc marque */}
          <div className="max-w-xs">
            <div className="flex items-center gap-3">
              <img
                src={droxBrandLogo}
                alt="Logo Drox"
                className="h-9 w-9 object-contain"
                style={{ transform: "translateY(3px)" }}
              />
              <span className="text-[17px] font-semibold tracking-wide text-white">
                DROX
              </span>
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-white/45">
              L'agent IA entraîné à répondre à vos messages et à générer des
              images — directement dans le chat du tableau de bord, en
              français.
            </p>
            <button
              onClick={() => {
                const el = document.getElementById("agent");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
              className="orbit-pill mt-6 !h-9 !text-[13px]"
            >
              Découvrir l'agent
            </button>
          </div>

          {/* Colonnes de liens */}
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/35">
                {col.title}
              </h3>
              <ul className="mt-4 space-y-3">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      target={link.href.startsWith("http") ? "_blank" : undefined}
                      rel={link.href.startsWith("http") ? "noreferrer" : undefined}
                      className="text-[13.5px] text-white/65 transition-colors hover:text-[#f4a8c8]"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Barre du bas : crédits du projet scolaire */}
        <div className="mt-[clamp(32px,5dvh,56px)] flex flex-col gap-4 border-t border-white/8 pt-6 md:flex-row md:items-center md:justify-between">
          <p className="text-[12.5px] leading-relaxed text-white/40">
            © {year} DROX — Site conçu et réalisé par{" "}
            <span className="font-medium text-white/70">Hani Labboune</span>
            {" "}· avec l'aide de{" "}
            <span className="font-medium text-white/70">Tariq Ben Suleiman</span>
            {" "}— projet scolaire.
          </p>
          <div className="flex items-center gap-5 text-[12px] text-white/35">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Tous les systèmes opérationnels
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
