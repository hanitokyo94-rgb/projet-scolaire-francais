"use client";
/* ─────────────────────────────────────────────────────────────────────────
 * FeaturesSection — section interactive « capacités de l'agent DROX ».
 * D'après interactive-feature-section-1 (design 21st.dev) adapté pour DROX :
 *  - textes en français, palette rose sobre (aucune teinte orange)
 *  - intégrée à une page défilable : PAS de verrouillage du scroll global,
 *    le roulement de molette pilote la section quand elle est visible
 *  - responsive : mobile en pile, desktop en grille 2×2
 * ───────────────────────────────────────────────────────────────────────── */

import { useEffect, useRef, useState, useCallback } from "react";
import { motion, useSpring, useTransform } from "framer-motion";

interface FeatureItem {
  id: string;
  title: string;
  description: string;
  secondaryText?: string;
  buttonText?: string;
}

export function FeaturesSection({ onCta }: { onCta?: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const [activeSection, setActiveSection] = useState(0);
  const [progressValue, setProgressValue] = useState(0);

  const totalSections = 3;
  const columnsPerSection = 11;
  const progressIncrement = 0.2;

  const features: FeatureItem[] = [
    {
      id: "01",
      title: "Réponses",
      description:
        "DROX est entraîné à comprendre vos messages et à y répondre en français : questions, résumés, règles de serveur, annonces — avec le bon ton, chaque fois.",
    },
    {
      id: "02",
      title: "Génération d'images",
      description:
        "Demandez une bannière, un logo ou une illustration : l'agent conçoit l'image, l'affine avec vous et la livre directement dans la conversation.",
      secondaryText: "Texte en image, retouche, collections entières.",
      buttonText: "Voir la galerie",
    },
    {
      id: "03",
      title: "Un seul dialogue",
      description:
        "Pas de tableaux à remplir ni d'onglets à ouvrir : tout passe par une conversation unique, mémorisée, en français — de la première question à l'image finale.",
    },
  ];

  const [mousePosition, setMousePosition] = useState({ x: 0.5, y: 0.5 });

  const springConfig = { damping: 25, stiffness: 120 };
  const mouseXSpring = useSpring(0.5, springConfig);
  const mouseYSpring = useSpring(0.5, springConfig);

  // Palette rose — les teintes évoluent doucement entre sections.
  const colorSpringConfig = { damping: 12, stiffness: 20, mass: 3.5, restDelta: 0.01 };
  const primaryHue = useSpring(335, colorSpringConfig);
  const secondaryHue = useSpring(315, colorSpringConfig);

  useEffect(() => {
    primaryHue.set(335 - activeSection * 18);
    secondaryHue.set(315 - activeSection * 14);
  }, [activeSection, primaryHue, secondaryHue]);

  const gradientX = useTransform(mouseXSpring, [0, 1], ["0%", "100%"]);
  const gradientY = useTransform(mouseYSpring, [0, 1], ["0%", "100%"]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (contentRef.current) {
        const rect = contentRef.current.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        mouseXSpring.set(x);
        mouseYSpring.set(y);
        setMousePosition({ x, y });
      }
    },
    [mouseXSpring, mouseYSpring],
  );

  useEffect(() => {
    const sectionInfluenceWeight = 0.3;
    const sectionX = 0.5 + (activeSection * 0.2 - 0.2);
    const sectionY = 0.5 + (activeSection * 0.15 - 0.15);
    const blendedX =
      mousePosition.x * (1 - sectionInfluenceWeight) + sectionX * sectionInfluenceWeight;
    const blendedY =
      mousePosition.y * (1 - sectionInfluenceWeight) + sectionY * sectionInfluenceWeight;
    mouseXSpring.set(blendedX);
    mouseYSpring.set(blendedY);
  }, [activeSection, mouseXSpring, mouseYSpring, mousePosition]);

  /* Molette : pilote la section UNIQUEMENT quand elle occupe l'écran.
     Adaptation maison — la version d'origine verrouillait tout le scroll
     de la page (body overflow hidden), ce qui casserait notre landing
     défilante : on garde l'interaction riche sans prison. */
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const fullyVisible =
      rect.top <= window.innerHeight * 0.15 && rect.bottom >= window.innerHeight * 0.85;
    const atStart = progressValue <= 0;
    const atEnd = progressValue >= totalSections;
    // Laisse la page reprendre la main sur les bords de la section.
    if ((atStart && e.deltaY < 0) || (atEnd && e.deltaY > 0)) return;
    if (!fullyVisible) return;
    e.preventDefault();

    const direction = e.deltaY > 0 ? 1 : -1;
    const newProgressValue = Math.max(
      0,
      Math.min(
        totalSections,
        progressValue + (direction * progressIncrement) / columnsPerSection,
      ),
    );
    setProgressValue(newProgressValue);
    const calculatedSection = Math.min(totalSections - 1, Math.floor(newProgressValue));
    if (calculatedSection !== activeSection) {
      setActiveSection(calculatedSection);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== " ") return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const fullyVisible =
      rect.top <= window.innerHeight * 0.15 && rect.bottom >= window.innerHeight * 0.85;
    if (!fullyVisible) return;

    const isDown = e.key === "ArrowDown" || e.key === " ";
    const atStart = progressValue <= 0;
    const atEnd = progressValue >= totalSections;
    if ((atStart && !isDown) || (atEnd && isDown)) return;
    e.preventDefault();

    const step = isDown ? 1 : -1;
    const newProgressValue = Math.max(
      0,
      Math.min(
        totalSections,
        progressValue + (step * progressIncrement) / columnsPerSection,
      ),
    );
    setProgressValue(newProgressValue);
    const calculatedSection = Math.min(totalSections - 1, Math.floor(newProgressValue));
    if (calculatedSection !== activeSection) {
      setActiveSection(calculatedSection);
    }
  };

  const updateProgressValue = (section: number) => {
    setProgressValue(section);
  };

  const renderProgressIndicator = (sectionIndex: number) => {
    const isActive = activeSection === sectionIndex;
    const dotCount = 44;
    const rows = 2;
    const dotsPerRow = Math.ceil(dotCount / rows);

    let sectionProgress = 0;
    if (sectionIndex < Math.floor(progressValue)) {
      sectionProgress = 1;
    } else if (sectionIndex === Math.floor(progressValue)) {
      sectionProgress = progressValue - Math.floor(progressValue);
    }

    const totalFilledDots = Math.round(dotCount * sectionProgress);

    return (
      <div key={`progress-indicator-${sectionIndex}`} className="flex items-center">
        <span
          className={`text-[22px] font-extralight mr-3 ${
            isActive ? "text-white/90" : "text-white/40"
          }`}
        >
          {features[sectionIndex].id}
        </span>
        <div className="flex flex-col gap-[3px]">
          {Array.from({ length: rows }).map((_, rowIndex) => {
            return (
              <div key={`row-${sectionIndex}-${rowIndex}`} className="flex gap-[3px]">
                {Array.from({ length: dotsPerRow }).map((_, dotIndex) => {
                  const dotNumber = rowIndex * dotsPerRow + dotIndex;
                  if (dotNumber >= dotCount) return null;

                  const columnsToFill = Math.ceil(totalFilledDots / rows);
                  const isFilledDot = dotIndex < columnsToFill;

                  return (
                    <div
                      key={`dot-${sectionIndex}-${rowIndex}-${dotIndex}`}
                      className={`w-[3px] h-[3px] ${
                        isFilledDot ? "bg-white/90" : "bg-white/20"
                      }`}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const handleSectionClick = (sectionIndex: number) => {
    if (sectionIndex === 0 || progressValue >= sectionIndex) {
      setActiveSection(sectionIndex);
      setProgressValue(sectionIndex);
      updateProgressValue(sectionIndex);
    }
  };

  return (
    <div className="relative w-full">
      <div className="relative w-full bg-black">
        <div
          ref={containerRef}
          className="w-full focus:outline-none"
          tabIndex={0}
          onWheel={handleWheel}
          onKeyDown={handleKeyDown}
          onMouseMove={handleMouseMove}
        >
          <div ref={contentRef} className="flex flex-col">
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <div className="absolute inset-0 bg-black opacity-95" />

              {/* Halo principal — rose, suit la souris */}
              <motion.div
                className="absolute w-[200%] h-[200%] opacity-60 pointer-events-none"
                style={{
                  left: gradientX,
                  top: gradientY,
                  x: "-50%",
                  y: "-50%",
                  background: useTransform(
                    primaryHue,
                    (hue) => `radial-gradient(circle at center,
                      hsl(${hue}, 72%, 74%) 0%,
                      hsl(${hue + 16}, 80%, 58%) 20%,
                      transparent 70%)`,
                  ),
                  filter: "blur(100px)",
                  mixBlendMode: "screen",
                }}
              />

              {/* Halo secondaire — violet doux, décalé */}
              <motion.div
                className="absolute w-[150%] h-[150%] opacity-45 pointer-events-none"
                style={{
                  left: useTransform(mouseXSpring, [0, 1], ["10%", "90%"]),
                  top: useTransform(mouseYSpring, [0, 1], ["10%", "90%"]),
                  x: "-30%",
                  y: "-30%",
                  background: useTransform(
                    secondaryHue,
                    (hue) => `radial-gradient(circle at center,
                      hsl(${hue}, 60%, 62%) 0%,
                      transparent 60%)`,
                  ),
                  filter: "blur(80px)",
                  mixBlendMode: "screen",
                }}
              />

              {/* Ombre centrale pour garder le texte lisible */}
              <motion.div
                className="absolute rounded-full w-[30%] h-[30%] pointer-events-none"
                style={{
                  left: gradientX,
                  top: gradientY,
                  x: "-50%",
                  y: "-50%",
                  background:
                    "radial-gradient(circle, rgba(0,0,0,0.7) 0%, transparent 70%)",
                  filter: "blur(40px)",
                }}
              />
            </div>

            <div className="h-full w-full relative z-20 flex flex-col md:grid md:grid-cols-2 md:grid-rows-2">
              {/* Cellule haut-gauche : le titre de la capacité active */}
              <div className="relative flex min-h-[46dvh] flex-col p-8 md:p-10 md:h-[46dvh] md:border-r md:border-b border-white/20">
                {features.map((feature, index) => (
                  <div
                    key={`content-mobile-desktop-${feature.id}`}
                    className={`absolute inset-0 flex flex-col p-8 md:p-10 transition-opacity duration-500
                      ${activeSection === index ? "opacity-100" : "opacity-0"}
                      ${activeSection === index ? "visible" : "invisible"}
                      `}
                    style={{
                      pointerEvents: activeSection === index ? "auto" : "none",
                    }}
                  >
                    <div className="w-full flex justify-start md:justify-end md:items-end md:absolute md:bottom-10 md:right-10 md:p-0">
                      <h2 className="text-4xl md:text-6xl font-light text-white">
                        {feature.title}
                      </h2>
                    </div>

                    <div className="md:hidden flex flex-col mt-4">
                      <p className="text-lg text-gray-300 leading-relaxed">
                        {feature.description}
                      </p>
                      {feature.secondaryText && (
                        <p className="text-sm text-white/50 mt-8 mb-4">
                          {feature.secondaryText}
                        </p>
                      )}
                      {feature.buttonText && (
                        <button
                          onClick={onCta}
                          className="px-6 py-3 mt-6 bg-white text-black text-sm font-medium rounded-md hover:bg-opacity-90 transition-all w-fit"
                        >
                          {feature.buttonText}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="md:border-b border-white/20 relative hidden md:block" />

              <div className="md:border-r border-white/20 relative hidden md:block" />

              {/* Cellule bas-droite : la description active */}
              <div className="p-8 relative hidden md:block md:h-[46dvh]">
                {features.map((feature, index) => (
                  <div
                    key={`description-desktop-${feature.id}`}
                    className={`absolute inset-0 p-10 flex flex-col transition-opacity duration-500 ${
                      activeSection === index ? "opacity-100" : "opacity-0"
                    }`}
                    style={{
                      pointerEvents: activeSection === index ? "auto" : "none",
                    }}
                  >
                    <p className="text-lg text-gray-300 max-w-md leading-relaxed">
                      {feature.description}
                    </p>
                    {feature.secondaryText && (
                      <p className="text-sm text-gray-400 mt-8 mb-4">
                        {feature.secondaryText}
                      </p>
                    )}
                    {feature.buttonText && (
                      <button
                        onClick={onCta}
                        className="px-6 py-3 mt-6 bg-white text-black text-sm font-medium rounded-md hover:bg-opacity-90 transition-all w-fit"
                      >
                        {feature.buttonText}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Indicateurs de progression cliquables */}
            <div className="relative z-30 -mt-2 mb-10 flex justify-center gap-8 md:gap-16">
              {features.map((_, index) => (
                <div
                  key={`indicator-wrapper-${index}`}
                  onClick={() => handleSectionClick(index)}
                  className={`cursor-pointer ${
                    index === 0 || progressValue >= index ? "opacity-100" : "opacity-50"
                  }`}
                >
                  {renderProgressIndicator(index)}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FeaturesSection;
