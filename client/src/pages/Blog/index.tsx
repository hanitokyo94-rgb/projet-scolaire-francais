import { useMemo, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftIcon, ArrowUpRightIcon, CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isAuthenticated } from '@/lib/auth';
import { UserMenu } from '@/components/brand/UserMenu';
import droxBrandLogo from '@/pages/drox.png';

/* ────────────────────────────────────────────────────────────────────
   DROX /blog — an achromatic editorial masterpiece.
   Black · white · gray only. No colour anywhere: every panel, chip,
   glow and artwork is built from pure neutral opacity steps so the
   page reads like ink on charcoal paper. Typography carries the drama;
   the butterfly appears only as a grayscale watermark.
   ──────────────────────────────────────────────────────────────────── */

const EASE = [0.23, 1, 0.32, 1] as const;
const CANVAS = '#0D0D0F';
const FONT = { fontFamily: "'IBM Plex Sans Arabic', system-ui, sans-serif" } as const;

const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")";

type ArtKind = 'rings' | 'hatch' | 'dots' | 'bars' | 'mesh' | 'ghost';

type Post = {
  id: number;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  read: string;
  author: string;
  art: ArtKind;
  ghost?: string;
  featured?: boolean;
};

const POSTS: Post[] = [
  {
    id: 1,
    featured: true,
    title: 'درع دروكس: كيف يُصدّ الرايد والنوك قبل أن يطرقوا بابك',
    excerpt:
      'حللنا مئات الهجمات الحقيقية على سيرفرات ديسكورد لبناء طبقة حماية تستشعر الخطر قبل وقوعه. في هذا التقرير نفتح لك الصندوق الأسود: كيف يعمل كشف الرايد في أجزاء من الثانية، ولماذا نجمع بين التوقيع السلوكي وسرعة ردّ الفعل، وما الذي يجب أن تفعله أنت كمالك للسيرفر قبل أي شيء آخر.',
    category: 'أمان',
    date: '١٢ شوال ٢٠٢٦',
    read: '٨ دقائق',
    author: 'فريق الحماية',
    art: 'rings',
  },
  {
    id: 2,
    title: 'Lite أم Ultra؟ كيف تختار النموذج المناسب لسيرفرك',
    excerpt:
      'أربعة نماذج، أربع شخصيات مختلفة. دليل عملي قصير يشرح متى تكفي Lite السريعة، ومتى تستحق Ultra استهلاكها الأعلى — بمقارنات واقعية من سيرفرات فعلية.',
    category: 'ذكاء اصطناعي',
    date: '٤ شوال ٢٠٢٦',
    read: '٦ دقائق',
    author: 'ليان',
    art: 'hatch',
  },
  {
    id: 3,
    title: 'اقتصاد الرصيد: خطة شهرية بأقل استهلاك ممكن',
    excerpt:
      'الرصيد الذكي فنٌّ لا رفاهية. نجمع قواعد الاستهلاك الحقيقية، وحيل التوجيه التي تخفض التكلفة، وكيف تجعل كل دولار من رصيدك يعمل أضعاف ما يعمله الآن.',
    category: 'أدلة',
    date: '٢٨ رمضان ٢٠٢٦',
    read: '٥ دقائق',
    author: 'عمر',
    art: 'dots',
  },
  {
    id: 4,
    title: 'جديد: لوحة تذاكر أسرع بثلاثة أضعاف',
    excerpt:
      'أعدنا بناء لوحة التذاكر من الصفر: زمن استجابة أقل، تنظيم أذكى للأزرار، وتحكم أدق في الصلاحيات. جولة مصوّرة في كل ما تغيّر في هذا الإصدار.',
    category: 'تحديثات',
    date: '٢٠ رمضان ٢٠٢٦',
    read: '٤ دقائق',
    author: 'فريق المنتج',
    art: 'bars',
  },
  {
    id: 5,
    title: 'أول ٣٠ ثانية: هندسة رسالة الترحيب المثالية',
    excerpt:
      'الانطباع الأول لا يُعوَّض. قوالب جاهزة، أمثلة من مجتمعات مزدهرة، والأخطاء السبعة التي تطرد العضو الجديد قبل أن يتكلّم.',
    category: 'أدلة',
    date: '١٢ رمضان ٢٠٢٦',
    read: '٧ دقائق',
    author: 'سارة',
    art: 'mesh',
  },
  {
    id: 6,
    title: 'من النشاط إلى الولاء: نظام المستويات بعينٍ ذكية',
    excerpt:
      'المستويات ليست أرقاماً؛ إنها قصة عضو داخل مجتمعك. كيف تضبط المكافآت بحيث يصعد النشاط تلقائياً والولاء يتحوّل إلى عادة يومية.',
    category: 'أدلة',
    date: '٣ رمضان ٢٠٢٦',
    read: '٦ دقائق',
    author: 'عمر',
    art: 'ghost',
    ghost: '٠٦',
  },
  {
    id: 7,
    title: 'خلف الكواليس: كيف تدرّبنا الوكلاء على سيرفرك',
    excerpt:
      'من خامات البيانات إلى حدود الأمان: رحلة بناء وكيل دروكس الذي يفهم سياق مجتمعك دون أن يطالبه بخبرة تقنية.',
    category: 'تحديثات',
    date: '٢٥ شعبان ٢٠٢٦',
    read: '٩ دقائق',
    author: 'فريق دروكس',
    art: 'rings',
  },
];

const CATS = ['الكل', 'أمان', 'أدلة', 'ذكاء اصطناعي', 'تحديثات'] as const;

/* ── achromatic artwork generator ─────────────────────────────────── */
function Art({ kind, ghost, big = false }: { kind: ArtKind; ghost?: string; big?: boolean }) {
  const base: CSSProperties = {
    position: 'absolute',
    inset: 0,
    transition: 'transform .8s cubic-bezier(.23,1,.32,1)',
  };
  const glow: CSSProperties = {
    position: 'absolute',
    inset: 0,
    background:
      'radial-gradient(120% 90% at 50% 110%, rgba(255,255,255,0.05), transparent 60%)',
  };
  switch (kind) {
    case 'rings':
      return (
        <>
          <div
            style={{
              ...base,
              background:
                'repeating-radial-gradient(circle at 72% 30%, transparent 0px, transparent 42px, rgba(255,255,255,0.08) 43px, transparent 45px)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '18%',
              insetInlineEnd: '22%',
              width: 10,
              height: 10,
              borderRadius: 9999,
              background: '#fff',
              boxShadow: '0 0 24px 6px rgba(255,255,255,0.35)',
            }}
          />
          <div style={glow} />
        </>
      );
    case 'hatch':
      return (
        <>
          <div
            style={{
              ...base,
              background:
                'repeating-linear-gradient(45deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 14px)',
            }}
          />
          <div
            style={{
              ...base,
              background:
                'repeating-linear-gradient(-45deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 14px)',
            }}
          />
          <div style={glow} />
        </>
      );
    case 'dots':
      return (
        <>
          <div
            style={{
              ...base,
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1.4px)',
              backgroundSize: '22px 22px',
            }}
          />
          <div
            style={{
              ...base,
              background:
                'radial-gradient(60% 55% at 30% 35%, rgba(255,255,255,0.10), transparent 70%)',
            }}
          />
          <div style={glow} />
        </>
      );
    case 'bars':
      return (
        <>
          <div
            style={{
              ...base,
              background:
                'repeating-linear-gradient(90deg, rgba(255,255,255,0.13) 0px, rgba(255,255,255,0.13) 3px, transparent 3px, transparent 26px)',
              maskImage: 'linear-gradient(to top, black 30%, transparent 95%)',
              WebkitMaskImage: 'linear-gradient(to top, black 30%, transparent 95%)',
            }}
          />
          <div style={glow} />
        </>
      );
    case 'mesh':
      return (
        <>
          <div
            style={{
              ...base,
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)',
              backgroundSize: '34px 34px',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '30%',
              insetInlineStart: '34%',
              width: big ? 16 : 12,
              height: big ? 16 : 12,
              borderRadius: 9999,
              background: '#fff',
              boxShadow: '0 0 30px 8px rgba(255,255,255,0.30)',
            }}
          />
          <div style={glow} />
        </>
      );
    case 'ghost':
      return (
        <>
          <span
            dir="ltr"
            style={{
              position: 'absolute',
              insetInlineEnd: '6%',
              bottom: big ? '-14%' : '-22%',
              fontSize: big ? '11rem' : '7.5rem',
              lineHeight: 1,
              fontWeight: 800,
              color: 'transparent',
              WebkitTextStroke: '1.5px rgba(255,255,255,0.10)',
              userSelect: 'none',
            }}
          >
            {ghost ?? '01'}
          </span>
          <div style={glow} />
        </>
      );
  }
}

/* ── shared bits ──────────────────────────────────────────────────── */
function CategoryChip({ children, solid = false }: { children: ReactNode; solid?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium tracking-wide',
        solid
          ? 'border-white bg-white text-black'
          : 'border-white/15 bg-white/[0.04] text-white/70'
      )}
    >
      <span className={cn('h-1 w-1 rounded-full', solid ? 'bg-black' : 'bg-white/60')} />
      {children}
    </span>
  );
}

function Meta({ post, light = false }: { post: Post; light?: boolean }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]',
        light ? 'text-white/50' : 'text-white/40'
      )}
    >
      <span className="text-white/70">{post.author}</span>
      <span className="h-0.5 w-0.5 rounded-full bg-current opacity-60" />
      <span>{post.date}</span>
      <span className="h-0.5 w-0.5 rounded-full bg-current opacity-60" />
      <span>قراءة {post.read}</span>
    </div>
  );
}

const fadeUp = {
  initial: { opacity: 0, y: 26 },
  animate: { opacity: 1, y: 0 },
};

/* ── page ─────────────────────────────────────────────────────────── */
export default function BlogPage() {
  const [, navigate] = useLocation();
  const [cat, setCat] = useState<(typeof CATS)[number]>('الكل');
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const featured = POSTS.find((p) => p.featured)!;
  const gridPosts = useMemo(() => {
    if (cat === 'الكل') return POSTS.filter((p) => !p.featured);
    return POSTS.filter((p) => p.category === cat);
  }, [cat]);

  const go = (path: string) => (e: ReactMouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <div
      dir="rtl"
      style={{ ...FONT, background: CANVAS }}
      className="relative min-h-screen overflow-x-clip text-white selection:bg-white selection:text-black"
    >
      {/* atmosphere: top sheen + fine grid + film grain (all neutral) */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(90% 46% at 50% -8%, rgba(255,255,255,0.07), transparent 62%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.35]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.022) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.022) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[1] opacity-[0.05] mix-blend-overlay"
        style={{ backgroundImage: NOISE }}
      />

      {/* ── Header (glass, no divider — follows pricing pattern) ── */}
      <header className="sticky top-0 z-50 bg-[#0D0D0F]/70 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a
            href="/"
            onClick={go('/')}
            className="flex items-center gap-3 transition-opacity hover:opacity-85"
          >
            <img src={droxBrandLogo} alt="Drox" className="h-10 w-10 object-contain" />
            <span className="text-xl font-bold tracking-wider">DROX</span>
          </a>

          <nav className="hidden items-center gap-8 md:flex">
            <a href="/" onClick={go('/')} className="text-sm text-white/60 transition-colors hover:text-white">
              الرئيسية
            </a>
            <a href="/pricing" onClick={go('/pricing')} className="text-sm text-white/60 transition-colors hover:text-white">
              الأسعار
            </a>
            <a href="/docs" className="text-sm text-white/60 transition-colors hover:text-white">
              Docs
            </a>
            <a href="/blog" onClick={go('/blog')} className="relative text-sm font-semibold text-white">
              المدونة
              <span className="absolute inset-x-0 -bottom-1.5 h-px bg-white" />
            </a>
          </nav>

          <div>
            {isAuthenticated() ? (
              <UserMenu navigate={(p) => navigate(p)} align="end" />
            ) : (
              <a
                href="https://discord.com/oauth2/authorize?client_id=1268503538523181101&permissions=8&integration_type=0&scope=bot"
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-black transition-all hover:scale-[1.03] hover:bg-white/90"
              >
                ابدأ مجاناً
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* ── Hero: pure typography + ghost outline ── */}
        <section className="relative mx-auto max-w-6xl px-4 pb-16 pt-20 sm:px-6 md:pb-20 md:pt-28">
          <span
            aria-hidden
            dir="ltr"
            className="pointer-events-none absolute -top-6 left-0 select-none font-extrabold leading-none tracking-tighter text-transparent md:left-6"
            style={{
              fontSize: 'clamp(7rem, 24vw, 19rem)',
              WebkitTextStroke: '1px rgba(255,255,255,0.05)',
            }}
          >
            BLOG
          </span>

          <div className="relative">
            <motion.div {...fadeUp} transition={{ duration: 0.7, ease: EASE }}>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-1.5 text-xs text-white/70">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                مدونة دروكس
              </span>
            </motion.div>

            <motion.h1
              {...fadeUp}
              transition={{ duration: 0.7, delay: 0.08, ease: EASE }}
              className="mt-6 max-w-3xl text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-5xl md:text-6xl"
            >
              أفكارنا،
              <span className="text-white/40"> بلا ضجيج.</span>
              <br />
              حبرٌ أبيض على فحم.
            </motion.h1>

            <motion.p
              {...fadeUp}
              transition={{ duration: 0.7, delay: 0.16, ease: EASE }}
              className="mt-6 max-w-xl text-base leading-relaxed text-white/55 md:text-lg"
            >
              تقارير وأدلة في الأتمتة، الذكاء الاصطناعي، وهندسة المجتمعات —
              نكتبها فريق دروكس ممّن يبنون المنصّة كل يوم.
            </motion.p>

            <motion.div
              {...fadeUp}
              transition={{ duration: 0.7, delay: 0.24, ease: EASE }}
              className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/40"
            >
              <span className="flex items-center gap-2">
                <span className="font-mono text-lg font-bold text-white">٧</span> مقالات
              </span>
              <span className="h-3 w-px bg-white/15" />
              <span>إصدار جديد كل أسبوع</span>
              <span className="h-3 w-px bg-white/15" />
              <span>بخطّ بيدي من يبني المنتج</span>
            </motion.div>
          </div>
        </section>

        {/* ── Featured post ── */}
        {cat === 'الكل' && (
          <section className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.a
              href="#"
              onClick={(e) => e.preventDefault()}
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.75, ease: EASE }}
              className="group relative grid overflow-hidden rounded-3xl border border-white/10 bg-white/[0.025] transition-colors duration-300 hover:border-white/25 md:grid-cols-2"
            >
              {/* art side */}
              <div className="relative min-h-[260px] overflow-hidden border-b border-white/10 bg-[#0A0A0C] md:border-b-0 md:border-l">
                <div className="transition-transform duration-700 ease-out group-hover:scale-[1.05]">
                  <Art kind={featured.art} big />
                </div>
                <img
                  src={droxBrandLogo}
                  alt=""
                  aria-hidden
                  className="pointer-events-none absolute bottom-6 start-6 h-24 w-24 object-contain opacity-20 grayscale"
                />
                <span className="absolute top-5 start-5">
                  <CategoryChip solid>مقال الكشف</CategoryChip>
                </span>
              </div>

              {/* text side */}
              <div className="flex flex-col justify-center gap-5 p-7 md:p-10">
                <CategoryChip>{featured.category}</CategoryChip>
                <h2 className="text-2xl font-extrabold leading-snug tracking-tight md:text-[2rem] md:leading-[1.35]">
                  {featured.title}
                </h2>
                <p className="text-sm leading-relaxed text-white/55 md:text-[15px]">
                  {featured.excerpt}
                </p>
                <Meta post={featured} light />
                <span className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-white">
                  اقرأ التقرير كاملاً
                  <span className="grid h-8 w-8 place-items-center rounded-full border border-white/20 transition-all duration-300 group-hover:-translate-x-1 group-hover:bg-white group-hover:text-black">
                    <ArrowLeftIcon className="h-3.5 w-3.5" />
                  </span>
                </span>
              </div>
            </motion.a>
          </section>
        )}

        {/* ── Filter chips + grid ── */}
        <section className="mx-auto max-w-6xl px-4 pb-24 pt-16 sm:px-6 md:pt-20">
          <div className="mb-10 flex flex-wrap items-center justify-between gap-5">
            <motion.h2
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: EASE }}
              className="text-2xl font-extrabold tracking-tight md:text-3xl"
            >
              {cat === 'الكل' ? 'أحدث المقالات' : `الأرشيف: ${cat}`}
            </motion.h2>

            <div className="flex flex-wrap items-center gap-2">
              {CATS.map((c) => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={cn(
                    'rounded-full border px-4 py-1.5 text-xs font-medium transition-all duration-200',
                    cat === c
                      ? 'border-white bg-white text-black'
                      : 'border-white/12 bg-white/[0.03] text-white/55 hover:border-white/30 hover:text-white'
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <motion.div layout className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {gridPosts.map((post, i) => (
                <motion.article
                  layout
                  key={post.id}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.5, delay: i * 0.05, ease: EASE }}
                >
                  <a
                    href="#"
                    onClick={(e) => e.preventDefault()}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025] transition-all duration-300 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.04]"
                  >
                    <div className="relative h-40 overflow-hidden border-b border-white/10 bg-[#0A0A0C]">
                      <div className="transition-transform duration-700 ease-out group-hover:scale-[1.07]">
                        <Art kind={post.art} ghost={post.ghost} />
                      </div>
                      <span className="absolute top-3.5 start-3.5">
                        <CategoryChip>{post.category}</CategoryChip>
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col gap-3 p-5">
                      <h3 className="text-[15px] font-bold leading-relaxed transition-colors group-hover:text-white">
                        {post.title}
                      </h3>
                      <p className="line-clamp-2 text-[13px] leading-relaxed text-white/45">
                        {post.excerpt}
                      </p>
                      <div className="mt-auto flex items-center justify-between pt-3">
                        <Meta post={post} />
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/15 text-white/60 transition-all duration-300 group-hover:bg-white group-hover:text-black">
                          <ArrowUpRightIcon className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </a>
                </motion.article>
              ))}
            </AnimatePresence>
          </motion.div>

          {gridPosts.length === 0 && (
            <p className="rounded-2xl border border-dashed border-white/12 py-16 text-center text-sm text-white/40">
              لا مقالات في هذا التصنيف بعد — قريباً.
            </p>
          )}
        </section>

        {/* ── Newsletter strip ── */}
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.7, ease: EASE }}
            className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-12 text-center md:py-16"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(70% 100% at 50% 120%, rgba(255,255,255,0.07), transparent 65%)',
              }}
            />
            <h2 className="relative text-2xl font-extrabold tracking-tight md:text-3xl">
              رسالة واحدة كل جمعة.
              <span className="text-white/40"> لا شيء آخر.</span>
            </h2>
            <p className="relative mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/50">
              خلاصة الأسبوع: مقال جديد، تحديثات المنصّة، وحيلة واحدة عملية لسيرفرك.
            </p>

            {subscribed ? (
              <div className="relative mx-auto mt-8 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold">
                <CheckIcon className="h-4 w-4" />
                تم التسجيل — تفقّد بريدك الوارد
              </div>
            ) : (
              <form
                className="relative mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (email.trim()) setSubscribed(true);
                }}
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="بريدك الإلكتروني"
                  className="h-12 flex-1 rounded-full border border-white/15 bg-black/40 px-5 text-sm text-white placeholder:text-white/30 outline-none transition-colors focus:border-white/45"
                />
                <button
                  type="submit"
                  className="h-12 shrink-0 rounded-full bg-white px-7 text-sm font-bold text-black transition-all hover:scale-[1.03] hover:bg-white/90 active:scale-[0.98]"
                >
                  اشترك
                </button>
              </form>
            )}
          </motion.div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="relative z-10 border-t border-white/[0.07]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row">
          <div className="flex items-center gap-3">
            <img src={droxBrandLogo} alt="Drox" className="h-8 w-8 object-contain" />
            <div>
              <p className="text-sm font-bold tracking-wider">DROX</p>
              <p className="text-[11px] text-white/35">درع مجتمعك الذكي</p>
            </div>
          </div>

          <nav className="flex items-center gap-6 text-xs text-white/45">
            <a href="/" onClick={go('/')} className="transition-colors hover:text-white">الرئيسية</a>
            <a href="/pricing" onClick={go('/pricing')} className="transition-colors hover:text-white">الأسعار</a>
            <a href="/docs" className="transition-colors hover:text-white">الدليل</a>
            <a href="/blog" onClick={go('/blog')} className="text-white">المدونة</a>
          </nav>

          <p className="text-[11px] text-white/30">© ٢٠٢٦ Drox — جميع الحقوق محفوظة</p>
        </div>
      </footer>
    </div>
  );
}
