import { useState, useEffect, useRef } from "react";
import { useLocation, useParams, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu,
  X,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  ArrowLeft,
  Search,
} from "lucide-react";
import droxLogo from "../drox.png";
import { ORANGE, DARK, BG, GRAY_CARD, NAV, ALL_SECTIONS } from "./constants";
import { CONTENT } from "./content";
import { Para } from "./components/UI";
export default function DocsPage() {
  const params = useParams<{ docId?: string }>();
  const [, navigate] = useLocation();
  const [activeId, setActiveId] = useState(params.docId || "intro");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [search, setSearch] = useState("");
  const contentRef = useRef<HTMLDivElement>(null);
  const [lang, setLang] = useState(
    () => localStorage.getItem("ui-lang") || "en",
  );
  const isAr = lang === "ar";
  const ForwardIcon = isAr ? ArrowLeft : ArrowRight;
  const ChevronFwd = isAr ? ChevronLeft : ChevronRight;
  const ChevronBack = isAr ? ChevronRight : ChevronLeft;
  useEffect(() => {
    const handler = () => {
      const currentLang = localStorage.getItem("ui-lang") || "en";
      setLang(currentLang);
    };
    window.addEventListener("lang-change", handler);
    return () => window.removeEventListener("lang-change", handler);
  }, []);
  useEffect(() => {
    if (params.docId) setActiveId(params.docId);
  }, [params.docId]);
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);
  const activeSection = ALL_SECTIONS.find((s) => s.id === activeId);
  const activeCategory = NAV.find((c) =>
    c.sections.some((s) => s.id === activeId),
  );
  const filteredNav = search
    ? NAV.map((cat) => ({
        ...cat,
        sections: cat.sections.filter((s) => s.title.includes(search)),
      })).filter((cat) => cat.sections.length > 0)
    : NAV;
  function goTo(id: string) {
    setActiveId(id);
    navigate(`/docs/${id}`);
    setMobileMenuOpen(false);
    contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }
  const currentContent = CONTENT[activeId];
  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      style={{
        background: BG,
        color: DARK,
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
      className="min-h-screen flex flex-col"
    >
      {" "}
      {/* ── Navbar ── */}{" "}
      <header
        className="sticky top-0 z-50 transition-all duration-300"
        style={{
          background: scrolled ? "rgba(240,235,227,0.95)" : BG,
          backdropFilter: scrolled ? "blur(16px)" : "none",
          borderBottom: `1px solid ${scrolled ? "rgba(0,0,0,0.07)" : "rgba(0,0,0,0.05)"}`,
        }}
      >
        {" "}
        <div className="max-w-7xl mx-auto px-5 h-14 flex items-center gap-4">
          {" "}
          <Link href="/">
            {" "}
            <div className="flex items-center gap-2.5 cursor-pointer">
              {" "}
              <img src={droxLogo} className="w-7 h-7" alt="Drox" />{" "}
              <span
                className="font-bold text-base tracking-tight hidden sm:block"
                style={{ color: DARK }}
              >
                drox
              </span>{" "}
            </div>{" "}
          </Link>{" "}
          <div
            className="w-px h-4 mx-1"
            style={{ background: "rgba(0,0,0,0.12)" }}
          />{" "}
          <span
            className="font-semibold text-sm"
            style={{ color: `${DARK}60` }}
          >
            Docs
          </span>{" "}
          <div className="flex-1" />{" "}
          <div
            className="hidden md:flex items-center gap-2 rounded-full px-3 py-2"
            style={{
              background: "rgba(0,0,0,0.06)",
              border: "1px solid rgba(0,0,0,0.08)",
            }}
          >
            {" "}
            <Search
              className="w-3.5 h-3.5"
              style={{ color: `${DARK}50` }}
            />{" "}
            <input
              placeholder={isAr ? "ابحث في المستندات..." : "Search docs..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-sm outline-none w-44"
              style={{ color: DARK }}
            />{" "}
          </div>{" "}
          <Link href="/">
            {" "}
            <button
              className="hidden sm:flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-all hover:opacity-90"
              style={{ background: ORANGE, color: "white" }}
            >
              {" "}
              ابدأ مجاناً <ForwardIcon className="w-3.5 h-3.5" />{" "}
            </button>{" "}
          </Link>{" "}
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center"
            style={{
              background: mobileMenuOpen ? DARK : "rgba(0,0,0,0.07)",
              color: mobileMenuOpen ? "white" : DARK,
            }}
          >
            {" "}
            {mobileMenuOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <Menu className="w-4 h-4" />
            )}{" "}
          </button>{" "}
        </div>{" "}
      </header>{" "}
      <div className="flex flex-1 max-w-7xl mx-auto w-full">
        {" "}
        {/* ── Sidebar Desktop ── */}{" "}
        <aside
          className="hidden lg:block w-64 flex-shrink-0 sticky top-14 h-[calc(100vh-56px)] overflow-y-auto py-8 px-4"
          style={{ borderRight: "1px solid rgba(0,0,0,0.06)" }}
        >
          {" "}
          <div className="space-y-6">
            {" "}
            {filteredNav.map((cat) => (
              <div key={cat.label}>
                {" "}
                <p
                  className="text-[10px] font-bold uppercase tracking-widest mb-2 px-2"
                  style={{ color: `${DARK}40` }}
                >
                  {" "}
                  {cat.label}{" "}
                </p>{" "}
                <div className="space-y-0.5">
                  {" "}
                  {cat.sections.map((section) => {
                    const Icon = section.icon;
                    const isActive = activeId === section.id;
                    return (
                      <button
                        key={section.id}
                        onClick={() => goTo(section.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-all ${isAr ? "text-right" : "text-left"}`}
                        style={{
                          background: isActive ? ORANGE : "transparent",
                          color: isActive ? "white" : `${DARK}80`,
                          fontWeight: isActive ? 600 : 400,
                        }}
                      >
                        {" "}
                        <Icon
                          className="w-3.5 h-3.5 flex-shrink-0"
                          style={{
                            color: isActive
                              ? "white"
                              : section.color || `${DARK}50`,
                          }}
                        />{" "}
                        {section.title}{" "}
                      </button>
                    );
                  })}{" "}
                </div>{" "}
              </div>
            ))}{" "}
          </div>{" "}
        </aside>{" "}
        {/* ── Mobile Menu ── */}{" "}
        <AnimatePresence>
          {" "}
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 top-14 z-40 lg:hidden overflow-y-auto py-6 px-4"
              style={{ background: BG }}
            >
              {" "}
              <div
                className="mb-4 flex items-center gap-2 rounded-full px-3 py-2"
                style={{
                  background: "rgba(0,0,0,0.06)",
                  border: "1px solid rgba(0,0,0,0.08)",
                }}
              >
                {" "}
                <Search
                  className="w-3.5 h-3.5"
                  style={{ color: `${DARK}50` }}
                />{" "}
                <input
                  placeholder={isAr ? "ابحث..." : "Search..."}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="bg-transparent text-sm outline-none flex-1"
                  style={{ color: DARK }}
                />{" "}
              </div>{" "}
              {filteredNav.map((cat) => (
                <div key={cat.label} className="mb-5">
                  {" "}
                  <p
                    className="text-[10px] font-bold uppercase tracking-widest mb-2 px-2"
                    style={{ color: `${DARK}40` }}
                  >
                    {" "}
                    {cat.label}{" "}
                  </p>{" "}
                  {cat.sections.map((section) => {
                    const Icon = section.icon;
                    const isActive = activeId === section.id;
                    return (
                      <button
                        key={section.id}
                        onClick={() => goTo(section.id)}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm mb-1 transition-all"
                        style={{
                          background: isActive ? ORANGE : "rgba(0,0,0,0.04)",
                          color: isActive ? "white" : DARK,
                          fontWeight: isActive ? 600 : 400,
                        }}
                      >
                        {" "}
                        <Icon
                          className="w-4 h-4 flex-shrink-0"
                          style={{
                            color: isActive
                              ? "white"
                              : section.color || `${DARK}60`,
                          }}
                        />{" "}
                        {section.title}{" "}
                      </button>
                    );
                  })}{" "}
                </div>
              ))}{" "}
            </motion.div>
          )}{" "}
        </AnimatePresence>{" "}
        {/* ── Content ── */}{" "}
        <main
          ref={contentRef}
          className="flex-1 min-w-0 py-10 px-6 lg:px-12 max-w-3xl"
        >
          {" "}
          {/* Breadcrumb */}{" "}
          <div
            className="flex items-center gap-1.5 text-xs mb-8"
            style={{ color: `${DARK}50` }}
          >
            {" "}
            <Link href="/docs" onClick={() => goTo("intro")}>
              {" "}
              <span className="hover:opacity-100 cursor-pointer transition-opacity">
                Docs
              </span>{" "}
            </Link>{" "}
            <ChevronFwd className="w-3 h-3" />{" "}
            <span style={{ color: `${DARK}60` }}>{activeCategory?.label}</span>{" "}
            <ChevronFwd className="w-3 h-3" />{" "}
            <span style={{ color: DARK, fontWeight: 600 }}>
              {activeSection?.title}
            </span>{" "}
          </div>{" "}
          {/* Page header */}{" "}
          <div
            className="mb-10 pb-8"
            style={{ borderBottom: "1px solid rgba(0,0,0,0.07)" }}
          >
            {" "}
            <div className="flex items-center gap-3 mb-3">
              {" "}
              {activeSection && (
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: `${activeSection.color || ORANGE}15` }}
                >
                  {" "}
                  <activeSection.icon
                    className="w-5 h-5"
                    style={{ color: activeSection.color || ORANGE }}
                  />{" "}
                </div>
              )}{" "}
              <h1
                className="text-3xl font-bold"
                style={{ letterSpacing: "-1px", color: DARK }}
              >
                {" "}
                {activeSection?.title}{" "}
              </h1>{" "}
            </div>{" "}
          </div>{" "}
          {/* Content */}{" "}
          <AnimatePresence mode="wait">
            {" "}
            <motion.div
              key={activeId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              {" "}
              {currentContent || (
                <Para>هذا المستند قيد الإعداد. تحقق مرة أخرى قريباً.</Para>
              )}{" "}
            </motion.div>{" "}
          </AnimatePresence>{" "}
          {/* Navigation between sections */}{" "}
          <div
            className="flex justify-between gap-4 mt-16 pt-8"
            style={{ borderTop: "1px solid rgba(0,0,0,0.07)" }}
          >
            {" "}
            {(() => {
              const idx = ALL_SECTIONS.findIndex((s) => s.id === activeId);
              const prev = ALL_SECTIONS[idx - 1];
              const next = ALL_SECTIONS[idx + 1];
              return (
                <>
                  {" "}
                  {prev ? (
                    <button
                      onClick={() => goTo(prev.id)}
                      className="flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-medium transition-all hover:opacity-90"
                      style={{ background: GRAY_CARD, color: DARK }}
                    >
                      {" "}
                      <ChevronBack className="w-4 h-4" /> {prev.title}{" "}
                    </button>
                  ) : (
                    <div />
                  )}{" "}
                  {next && (
                    <button
                      onClick={() => goTo(next.id)}
                      className="flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-medium transition-all hover:opacity-90"
                      style={{ background: ORANGE, color: "white" }}
                    >
                      {" "}
                      {next.title} <ChevronFwd className="w-4 h-4" />{" "}
                    </button>
                  )}{" "}
                </>
              );
            })()}{" "}
          </div>{" "}
        </main>{" "}
      </div>{" "}
    </div>
  );
}
