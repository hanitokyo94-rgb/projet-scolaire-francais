import React, { useState, useEffect, useRef } from "react";
import { useLogin } from "./hooks/useLogin";
import { isAuthenticated, getSession, clearSession } from "@/lib/auth";
import { ChevronDown, ChevronRight } from "lucide-react";
import { BookOpen, ExternalLink, LayoutDashboard, LogOut, MessageSquare, Users } from "@/components/ui/glass-icons";
import "./orbit.css";

const FRONT_LILY = "/images/lily-front.png";
const FALLBACK_FRONT_LILY =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260808_192942_e1086505-d7da-433b-a59b-8220f4e6c808.png";

const REVEAL_LILY = "/images/lily-reveal.png";
const FALLBACK_REVEAL_LILY =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260808_151324_bf318a5f-5525-4fc7-aab5-e9a341018828.png";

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

export default function LoginPage() {
  const { navigate, loading, handleLogin } = useLogin();
  const session = getSession();
  const user = session?.user;
  const userAvatarUrl = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.discordId || user.id}/${user.avatar}.png`
    : `https://cdn.discordapp.com/embed/avatars/${parseInt(user?.discordId || user?.id || "0", 10) % 5}.png`;

  const [isAnim, setIsAnim] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [resourcesDropdownOpen, setResourcesDropdownOpen] = useState(false);
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);

  const stageRef = useRef<HTMLElement>(null);
  const flowerRef = useRef<HTMLDivElement>(null);
  const bgLayerRef = useRef<HTMLDivElement>(null);
  const topLayerRef = useRef<HTMLDivElement>(null);
  const userDropdownRef = useRef<HTMLDivElement>(null);
  const resourcesDropdownRef = useRef<HTMLDivElement>(null);
  const moreDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        userDropdownRef.current &&
        !userDropdownRef.current.contains(e.target as Node)
      ) {
        setUserDropdownOpen(false);
      }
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

  // Stop entrance animation after choreography completes
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsAnim(false);
    }, 2200);
    return () => clearTimeout(timer);
  }, []);

  // Set dark body and disable scroll restoration
  useEffect(() => {
    document.body.style.background = "#161616";
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.background = "";
      document.body.style.overflow = "";
    };
  }, []);

  // Interactive mouse morph-reveal trail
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

    // Mathematical 24-point smooth organic blob from temp.md
    const drawMorphBlob = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      t: number,
      seed: number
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

        // 1. FRONT/BG Canvas: White background, cut holes with destination-out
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

        // 2. REVEAL/TOP Canvas: Clear background, paint white blobs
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
    <main className={`orbit-viewport ${isAnim ? "orbit-anim" : ""}`}>
      <section className="orbit-stage" ref={stageRef}>
        {/* ── Official Drox Brand Logo ── */}
        <div
          className="orbit-brand-mark"
          onClick={() => navigate("/")}
          title="Drox"
        >
          <img
            src="/drox.png"
            alt="Drox Logo"
            className="orbit-brand-img"
          />
        </div>

        {/* ── Primary nav: Home / Resources / Pricing / More ── */}
        <ul className="orbit-nav">
          <li className="nav-home">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate("/");
              }}
            >
              HOME
            </a>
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
                RESOURCES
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
                    href="https://discord.gg"
                    target="_blank"
                    rel="noreferrer"
                    className="orbit-dropdown-item"
                    onClick={() => setResourcesDropdownOpen(false)}
                  >
                    <span>Docs</span>
                    <BookOpen size={13} opacity={0.6} />
                  </a>
                  <a
                    href="https://discord.com/oauth2/authorize?client_id=1268503538523181101&permissions=8&integration_type=0&scope=bot"
                    target="_blank"
                    rel="noreferrer"
                    className="orbit-dropdown-item"
                    onClick={() => setResourcesDropdownOpen(false)}
                  >
                    <span>Add Bot</span>
                    <ExternalLink size={13} opacity={0.6} />
                  </a>
                  <a
                    href="https://discord.gg"
                    target="_blank"
                    rel="noreferrer"
                    className="orbit-dropdown-item"
                    onClick={() => setResourcesDropdownOpen(false)}
                  >
                    <span>Team</span>
                    <Users size={13} opacity={0.6} />
                  </a>
                  <button
                    className="orbit-dropdown-item"
                    onClick={() => {
                      setResourcesDropdownOpen(false);
                      if (isAuthenticated()) {
                        navigate("/dashboard");
                      } else {
                        handleLogin();
                      }
                    }}
                  >
                    <span>Dashboard</span>
                    <LayoutDashboard size={13} opacity={0.6} />
                  </button>
                </div>
              )}
            </div>
          </li>
          <li className="nav-pricing">
            <a
              href="/pricing"
              onClick={(e) => {
                e.preventDefault();
                navigate("/pricing");
              }}
            >
              PRICING
            </a>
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
                MORE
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
                  <a
                    href="https://discord.gg"
                    target="_blank"
                    rel="noreferrer"
                    className="orbit-dropdown-item"
                    onClick={() => setMoreDropdownOpen(false)}
                  >
                    <span>Contact</span>
                    <MessageSquare size={13} opacity={0.6} />
                  </a>
                  <a
                    href="https://discord.com/oauth2/authorize?client_id=1268503538523181101&permissions=8&integration_type=0&scope=bot"
                    target="_blank"
                    rel="noreferrer"
                    className="orbit-dropdown-item"
                    onClick={() => setMoreDropdownOpen(false)}
                  >
                    <span>Add Bot</span>
                    <ExternalLink size={13} opacity={0.6} />
                  </a>
                  <button
                    className="orbit-dropdown-item"
                    onClick={() => {
                      setMoreDropdownOpen(false);
                      window.open("https://discord.gg", "_blank");
                    }}
                  >
                    <span>Team</span>
                    <Users size={13} opacity={0.6} />
                  </button>
                </div>
              )}
            </div>
          </li>
        </ul>

        {/* ── User Profile Pill (Image 2 style) or Login Pill ── */}
        <div className="orbit-user-wrapper" ref={userDropdownRef}>
          {isAuthenticated() && user ? (
            <>
              <button
                className="orbit-user-pill"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                aria-haspopup="true"
                aria-expanded={userDropdownOpen}
              >
                <img
                  src={userAvatarUrl}
                  alt={user.username}
                  className="orbit-user-avatar"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src =
                      "https://cdn.discordapp.com/embed/avatars/0.png";
                  }}
                />
                <span className="orbit-user-name">{user.username}</span>
                <ChevronDown
                  size={13}
                  style={{
                    transform: userDropdownOpen
                      ? "rotate(180deg)"
                      : "rotate(0deg)",
                    transition: "transform 0.2s ease",
                    opacity: 0.7,
                  }}
                />
              </button>

              {userDropdownOpen && (
                <div className="orbit-user-dropdown">
                  <button
                    className="orbit-user-item"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      navigate("/dashboard");
                    }}
                  >
                    <span>Dashboard</span>
                    <LayoutDashboard size={13} opacity={0.6} />
                  </button>

                  <button
                    className="orbit-user-item"
                    onClick={() => {
                      setUserDropdownOpen(false);
                    }}
                  >
                    <span>Language</span>
                    <ChevronRight size={13} opacity={0.6} />
                  </button>

                  <div
                    style={{
                      height: "1px",
                      background: "rgba(255, 255, 255, 0.08)",
                      margin: "4px 0",
                    }}
                  />

                  <button
                    className="orbit-user-item orbit-user-item--logout"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      clearSession();
                      window.location.reload();
                    }}
                  >
                    <span>Logout</span>
                    <LogOut size={13} />
                  </button>
                </div>
              )}
            </>
          ) : (
            <button
              className="orbit-pill"
              onClick={handleLogin}
              disabled={loading}
              title="Login with Discord"
            >
              {loading ? "Connecting..." : "Login"}
            </button>
          )}
        </div>

        {/* ── Wordmark DROX ── */}
        <h1 className="orbit-word" id="orbit-title" aria-label="Drox">
          <span className="orbit-word__mask">
            <span className="orbit-word__inner">
              <span className="orbit-word__white">
                <span className="orbit-word__d">D</span>R
              </span>
              <span className="orbit-word__pink">OX</span>
            </span>
          </span>
        </h1>

        {/* ── Flower stack ── */}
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
            <img
              src={FRONT_LILY}
              alt="Pixel-art pink and violet lily"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = FALLBACK_FRONT_LILY;
              }}
            />
          </div>
          <div
            className="orbit-flower__layer orbit-flower__layer--top"
            aria-hidden="true"
            ref={topLayerRef}
          >
            <img
              src={REVEAL_LILY}
              alt=""
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = FALLBACK_REVEAL_LILY;
              }}
            />
          </div>
        </div>

        {/* ── Corner copy (Minimal text only) ── */}
        <div className="orbit-support-copy orbit-support-copy--left">
          <span className="orbit-support-copy__inner">
            Next-gen Discord AI agent.
            <br />
            Intelligently connected.
          </span>
        </div>

        <div className="orbit-support-copy orbit-support-copy--right">
          <span className="orbit-support-copy__inner">
            Less manual work.
            <br />
            More meaningful output.
          </span>
        </div>

        {/* ── Mobile chrome ── */}
        <button
          className={`orbit-mobile-burger ${mobileMenuOpen ? "open" : ""}`}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle navigation menu"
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
                navigate("/");
              }}
            >
              Home
            </a>
            <a
              href="#resources"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
              }}
            >
              Resources
            </a>
            <a
              href="/pricing"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigate("/pricing");
              }}
            >
              Pricing
            </a>
            <a
              href="https://discord.com/oauth2/authorize?client_id=1268503538523181101&permissions=8&integration_type=0&scope=bot"
              target="_blank"
              rel="noreferrer"
            >
              Add to Discord
            </a>
            <a
              href="https://discord.gg"
              target="_blank"
              rel="noreferrer"
            >
              Contact Support
            </a>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {isAuthenticated() && user ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 12px", background: "rgba(255,255,255,0.06)", borderRadius: "12px" }}>
                  <img
                    src={userAvatarUrl}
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
                    navigate("/dashboard");
                  }}
                  className="orbit-pill"
                  style={{
                    position: "static",
                    width: "100%",
                    height: "44px",
                    justifyContent: "center",
                  }}
                >
                  Dashboard →
                </button>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    clearSession();
                    window.location.reload();
                  }}
                  style={{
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
                  Logout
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
                {loading ? "Connecting..." : "Login with Discord"}
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}