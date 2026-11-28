import React, { useState, useEffect, useRef } from "react";
import { useLogin } from "./hooks/useLogin";
import { isAuthenticated, getSession, clearSession } from "@/lib/auth";
import { IS_DEMO, DEMO_LOGIN_REDIRECT } from "@/lib/demo";
import { ChevronDown, ArrowDown } from "lucide-react";
import { BookOpen, LayoutDashboard, MessageSquare, Users } from "@/components/ui/glass-icons";
import { UserMenu } from "@/components/brand/UserMenu";
import { ChatShowcase } from "@/components/brand/ChatShowcase";
import { RoseTrail } from "@/components/brand/RoseTrail";
import { CurvedGallery } from "@/components/brand/CurvedGallery";
import { SiteFooter } from "@/components/brand/SiteFooter";
import { FeaturesSection } from "@/components/ui/interactive-feature-section-1";
import droxBrandLogo from "@/pages/drox.png";
import "./orbit.css";

/* ─────────────────────────────────────────────────────────────────────────
 * Page d'accueil DROX — la ROSE interactive historique est de retour,
 * dans une landing défilante entièrement en française :
 *   1. Hero : rose + wordmark DROX + texte de présentation
 *   2. Agent : la vitrine de conversation (ChatShowcase, ImageGeneration réel)
 *   3. Galerie : images générées, courbées façon Apple (CurvedGallery)
 *   4. Capacités : section interactive au roulement (FeaturesSection)
 *   5. Footer professionnel — Hani Labboune, aidé de Tariq Ben Suleiman
 * Le site présente l'agent et son seul univers : répondre aux messages et
 * générer des images dans le chat du tableau de bord. Palette rose sobre,
 * aucun orange, aucune référence Discord / gestion de serveur.
 * ───────────────────────────────────────────────────────────────────────── */

export default function LoginPage() {
  const { navigate, loading, handleLogin } = useLogin();
  const session = getSession();
  const user = session?.user;
  const mobileAvatarUrl = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.discordId || user.id}/${user.avatar}.png`
    : `https://cdn.discordapp.com/embed/avatars/${parseInt(user?.discordId || user?.id || "0", 10) % 5}.png`;

  const [isAnim, setIsAnim] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resourcesDropdownOpen, setResourcesDropdownOpen] = useState(false);
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);

  const resourcesDropdownRef = useRef<HTMLDivElement>(null);
  const moreDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        resourcesDropdownRef.current &&
        !resourcesDropdownRef.current.contains(e.target as Node)
      ) {
        setResourcesDropdownOpen(false);
      }
      if (
        moreDropdownRef.current &&
        !moreDropdownRef.current.contains(e.target as Node)
      ) {
        setMoreDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Demo build: jump straight into the agent chat — the ONLY page the demo
  // shows after login.
  useEffect(() => {
    if (!IS_DEMO) return;
    const goAgent = () => navigate(DEMO_LOGIN_REDIRECT);
    if (isAuthenticated()) {
      goAgent();
      return;
    }
    window.addEventListener("login_success", goAgent);
    window.addEventListener("session_ready", goAgent);
    return () => {
      window.removeEventListener("login_success", goAgent);
      window.removeEventListener("session_ready", goAgent);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stop entrance animation after choreography completes
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsAnim(false);
    }, 2200);
    return () => clearTimeout(timer);
  }, []);

  // Dark body — la page défile maintenant, pas de verrouillage.
  useEffect(() => {
    document.body.style.background = "#0e0b10";
    document.body.style.overflow = "";
    return () => {
      document.body.style.background = "";
      document.body.style.overflow = "";
    };
  }, []);

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className={`landing-root ${isAnim ? "orbit-anim" : ""}`}>
      {/* ═════════ En-tête flottant (nav + logo + connexion) ═════════ */}
      <header className="landing-header">
        <div
          className="orbit-brand-mark"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          title="Drox — accueil"
        >
          <img
            src={droxBrandLogo}
            alt="Logo Drox"
            className="orbit-brand-img"
          />
        </div>

        <ul className="orbit-nav">
          <li className="nav-home">
            <button
              className="nav-btn"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              ACCUEIL
            </button>
          </li>
          <li className="nav-resources">
            <div className="orbit-nav-dropdown-wrapper" ref={resourcesDropdownRef}>
              <button
                className="nav-btn"
                onClick={() => {
                  setResourcesDropdownOpen(!resourcesDropdownOpen);
                  setMoreDropdownOpen(false);
                }}
                aria-haspopup="true"
                aria-expanded={resourcesDropdownOpen}
              >
                RESSOURCES
                <ChevronDown
                  size={14}
                  style={{
                    transform: resourcesDropdownOpen
                      ? "rotate(180deg)"
                      : "rotate(0deg)",
                    transition: "transform 0.2s ease",
                  }}
                />
              </button>

              {resourcesDropdownOpen && (
                <div className="orbit-more-dropdown">
                  <a
                    href="#agent"
                    className="orbit-dropdown-item"
                    onClick={(e) => {
                      e.preventDefault();
                      setResourcesDropdownOpen(false);
                      scrollToId("agent");
                    }}
                  >
                    <span>Démo de l'agent</span>
                    <MessageSquare size={13} opacity={0.6} />
                  </a>
                  <a
                    href="#galerie"
                    className="orbit-dropdown-item"
                    onClick={(e) => {
                      e.preventDefault();
                      setResourcesDropdownOpen(false);
                      scrollToId("galerie");
                    }}
                  >
                    <span>Galerie d'images</span>
                    <BookOpen size={13} opacity={0.6} />
                  </a>
                  <button
                    className="orbit-dropdown-item"
                    onClick={() => {
                      setResourcesDropdownOpen(false);
                      if (isAuthenticated()) {
                        navigate(DEMO_LOGIN_REDIRECT);
                      } else {
                        handleLogin();
                      }
                    }}
                  >
                    <span>Ouvrir l'agent</span>
                    <LayoutDashboard size={13} opacity={0.6} />
                  </button>
                </div>
              )}
            </div>
          </li>
          <li className="nav-pricing">
            <button
              className="nav-btn"
              onClick={() => navigate("/pricing")}
            >
              TARIFS
            </button>
          </li>
          <li className="nav-more">
            <div className="orbit-more-wrapper" ref={moreDropdownRef}>
              <button
                className="nav-btn"
                onClick={() => {
                  setMoreDropdownOpen(!moreDropdownOpen);
                  setResourcesDropdownOpen(false);
                }}
                aria-haspopup="true"
                aria-expanded={moreDropdownOpen}
              >
                PLUS
                <ChevronDown
                  size={14}
                  style={{
                    transform: moreDropdownOpen
                      ? "rotate(180deg)"
                      : "rotate(0deg)",
                    transition: "transform 0.2s ease",
                  }}
                />
              </button>

              {moreDropdownOpen && (
                <div className="orbit-more-dropdown">
                  <button
                    className="orbit-dropdown-item"
                    onClick={() => {
                      setMoreDropdownOpen(false);
                      scrollToId("capacites");
                    }}
                  >
                    <span>Capacités</span>
                    <MessageSquare size={13} opacity={0.6} />
                  </button>
                  <button
                    className="orbit-dropdown-item"
                    onClick={() => {
                      setMoreDropdownOpen(false);
                      if (isAuthenticated()) {
                        navigate(DEMO_LOGIN_REDIRECT);
                      } else {
                        handleLogin();
                      }
                    }}
                  >
                    <span>Essayer l'agent</span>
                    <Users size={13} opacity={0.6} />
                  </button>
                </div>
              )}
            </div>
          </li>
        </ul>

        <div className="orbit-user-wrapper">
          {isAuthenticated() && user ? (
            <UserMenu navigate={navigate} />
          ) : (
            <button
              className="orbit-pill"
              onClick={handleLogin}
              disabled={loading}
              title="Se connecter"
            >
              {loading ? "Connexion…" : "Connexion"}
            </button>
          )}
        </div>
      </header>

      {/* ══════════════════════ SECTION 1 : HERO ══════════════════════ */}
      <section className="hero-stage" id="accueil">
        {/* — La rose interactive historique (piste de révélation) — */}
        <div className="hero-trail-zone" aria-hidden="true">
          <RoseTrail />
        </div>

        {/* — Wordmark + texte de présentation sous la rose — */}
        <div className="hero-copy">
          <h1 className="orbit-word" aria-label="Drox">
            <span className="orbit-word__mask">
              <span className="orbit-word__inner">
                <span className="orbit-word__white">
                  <span className="orbit-word__d">D</span>R
                </span>
                <span className="orbit-word__pink">OX</span>
              </span>
            </span>
          </h1>

          <p className="hero-intro">
            <strong>DROX</strong> est un agent IA entraîné à{" "}
            <em>répondre à vos messages</em> et à{" "}
            <em>générer des images</em> — directement dans le tableau de
            bord, en français.
          </p>

          <div className="rose-ctas">
            <button
              className="orbit-pill orbit-pill--hero"
              onClick={handleLogin}
              disabled={loading}
            >
              {loading ? "Connexion…" : "Essayer l'agent"}
            </button>
            <a
              className="rose-ghost"
              href="#agent"
              onClick={(e) => {
                e.preventDefault();
                scrollToId("agent");
              }}
            >
              Voir la démonstration →
            </a>
          </div>

          <button
            className="hero-scroll-hint"
            onClick={() => scrollToId("agent")}
            aria-label="Découvrir l'agent"
          >
            <span>Découvrir l'agent</span>
            <ArrowDown size={14} className="hero-scroll-hint__icon" />
          </button>
        </div>

        {/* — Corner copy français — */}
        <div className="orbit-support-copy orbit-support-copy--left">
          <span className="orbit-support-copy__inner">
            Un agent, une conversation.
            <br />
            Réponses et images à la demande.
          </span>
        </div>

        <div className="orbit-support-copy orbit-support-copy--right">
          <span className="orbit-support-copy__inner">
            Décrivez, il réalise.
            <br />
            En français.
          </span>
        </div>
      </section>

      {/* ════════════════════ SECTION 2 : L'AGENT ════════════════════ */}
      <section className="landing-section" id="agent">
        <div className="landing-section__head">
          <p className="landing-section__eyebrow">Conversation en direct</p>
          <h2 className="landing-section__title">
            Un agent qui répond,
            <br />
            et qui dessine.
          </h2>
          <p className="landing-section__sub">
            DROX réfléchit, rédige la réponse et, quand vous lui demandez une
            image, la génère sous vos yeux — le vrai composant de génération
            est utilisé ici, en direct.
          </p>
        </div>
        <div className="landing-section__body landing-section__body--agent">
          <ChatShowcase />
        </div>
      </section>

      {/* ════════════════════ SECTION 3 : GALERIE ════════════════════ */}
      <div id="galerie">
        <CurvedGallery />
      </div>

      {/* ══════════════════ SECTION 4 : CAPACITÉS ══════════════════ */}
      <div id="capacites" className="landing-features-anchor">
        <FeaturesSection
          onCta={() => scrollToId("galerie")}
        />
      </div>

      {/* ══════════════════════ SECTION 5 : FOOTER ══════════════════════ */}
      <SiteFooter />

      {/* ── Mobile chrome ── */}
      <button
        className={`orbit-mobile-burger ${mobileMenuOpen ? "open" : ""}`}
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Ouvrir le menu de navigation"
      >
        <span />
        <span />
        <span />
      </button>

      <div
        className={`orbit-mobile-scrim ${mobileMenuOpen ? "open" : ""}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      <div className={`orbit-mobile-sheet ${mobileMenuOpen ? "open" : ""}`}>
        <div className="orbit-mobile-links">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            Accueil
          </a>
          <a
            href="#agent"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              scrollToId("agent");
            }}
          >
            L'agent
          </a>
          <a
            href="#galerie"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              scrollToId("galerie");
            }}
          >
            Galerie
          </a>
          <a
            href="/pricing"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              navigate("/pricing");
            }}
          >
            Tarifs
          </a>
          {isAuthenticated() ? (
            <a
              href="/agent"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigate(DEMO_LOGIN_REDIRECT);
              }}
            >
              Ouvrir l'agent
            </a>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {isAuthenticated() && user ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 12px", background: "rgba(255,255,255,0.06)", borderRadius: "12px" }}>
                <img
                  src={mobileAvatarUrl}
                  alt={user.username}
                  style={{ width: "32px", height: "32px", borderRadius: "50%", objectFit: "cover" }}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src =
                      "https://cdn.discordapp.com/embed/avatars/0.png";
                  }}
                />
                <span style={{ fontSize: "14px", fontWeight: "600", color: "#fff" }}>{user.username}</span>
              </div>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(DEMO_LOGIN_REDIRECT);
                }}
                className="orbit-pill"
                style={{
                  position: "static",
                  width: "100%",
                  height: "44px",
                  justifyContent: "center",
                }}
              >
                Tableau de bord →
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  clearSession();
                  window.location.reload();
                }}                style={{
                  background: "rgba(239, 68, 68, 0.12)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  color: "#f87171",
                  height: "40px",
                  borderRadius: "999px",
                  fontWeight: "600",
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                Déconnexion
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                handleLogin();
              }}
              disabled={loading}
              className="orbit-pill"
              style={{
                position: "static",
                width: "100%",
                height: "46px",
                justifyContent: "center",
              }}
            >
              {loading ? "Connexion…" : "Se connecter"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
