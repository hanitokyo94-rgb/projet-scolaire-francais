import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useLocation } from 'wouter';
import { cn } from '@/lib/utils';
import { isAuthenticated } from '@/lib/auth';
import { UserMenu } from '@/components/brand/UserMenu';
import droxBrandLogo from '@/pages/drox.png';

/* ────────────────────────────────────────────────────────────────────
   DROX /blog — deliberately plain, Cloudflare-blog style.
   A text list on a flat surface: no colours, no effects, no shapes,
   no animations. Theme tokens only (achromatic in dark & light).
   ──────────────────────────────────────────────────────────────────── */

type Post = {
  id: string;
  title: string;
  excerpt: string;
  date: string;
  read: string;
  author: string;
  featured?: boolean;
  image?: string;
};

const POSTS: Post[] = [
  {
    id: '1',
    featured: true,
    title: 'درع دروكس: كيف يُصدّ الرايد والنوك قبل أن يطرقوا بابك',
    excerpt:
      'حللنا مئات الهجمات الحقيقية على سيرفرات ديسكورد لبناء طبقة حماية تستشعر الخطر قبل وقوعه. في هذا التقرير نفتح لك الصندوق الأسود: كيف يعمل كشف الرايد في أجزاء من الثانية، ولماذا نجمع بين التوقيع السلوكي وسرعة ردّ الفعل، وما الذي يجب أن تفعله أنت كمالك للسيرفر قبل أي شيء آخر.',
    date: '١٢ شوال ٢٠٢٦',
    read: '٨ دقائق',
    author: 'فريق الحماية',
  },
  {
    id: '2',
    title: 'Lite أم Ultra؟ كيف تختار النموذج المناسب لسيرفرك',
    excerpt:
      'أربعة نماذج، أربع شخصيات مختلفة. دليل عملي قصير يشرح متى تكفي Lite السريعة، ومتى تستحق Ultra استهلاكها الأعلى — بمقارنات واقعية من سيرفرات فعلية.',
    date: '٤ شوال ٢٠٢٦',
    read: '٦ دقائق',
    author: 'ليان',
  },
  {
    id: '3',
    title: 'اقتصاد الرصيد: خطة شهرية بأقل استهلاك ممكن',
    excerpt:
      'الرصيد الذكي فنٌّ لا رفاهية. نجمع قواعد الاستهلاك الحقيقية، وحيل التوجيه التي تخفض التكلفة، وكيف تجعل كل دولار من رصيدك يعمل أضعاف ما يعمله الآن.',
    date: '٢٨ رمضان ٢٠٢٦',
    read: '٥ دقائق',
    author: 'عمر',
  },
  {
    id: '4',
    title: 'جديد: لوحة تذاكر أسرع بثلاثة أضعاف',
    excerpt:
      'أعدنا بناء لوحة التذاكر من الصفر: زمن استجابة أقل، تنظيم أذكى للأزرار، وتحكم أدق في الصلاحيات. جولة مصوّرة في كل ما تغيّر في هذا الإصدار.',
    date: '٢٠ رمضان ٢٠٢٦',
    read: '٤ دقائق',
    author: 'فريق المنتج',
  },
  {
    id: '5',
    title: 'أول ٣٠ ثانية: هندسة رسالة الترحيب المثالية',
    excerpt:
      'الانطباع الأول لا يُعوَّض. قوالب جاهزة، أمثلة من مجتمعات مزدهرة، والأخطاء السبعة التي تطرد العضو الجديد قبل أن يتكلّم.',
    date: '١٢ رمضان ٢٠٢٦',
    read: '٧ دقائق',
    author: 'سارة',
  },
  {
    id: '6',
    title: 'من النشاط إلى الولاء: نظام المستويات بعينٍ ذكية',
    excerpt:
      'المستويات ليست أرقاماً؛ إنها قصة عضو داخل مجتمعك. كيف تضبط المكافآت بحيث يصعد النشاط تلقائياً والولاء يتحوّل إلى عادة يومية.',
    date: '٣ رمضان ٢٠٢٦',
    read: '٦ دقائق',
    author: 'عمر',
  },
  {
    id: '7',
    title: 'خلف الكواليس: كيف تدرّبنا الوكلاء على سيرفرك',
    excerpt:
      'من خامات البيانات إلى حدود الأمان: رحلة بناء وكيل دروكس الذي يفهم سياق مجتمعك دون أن يطالبه بخبرة تقنية.',
    date: '٢٥ شعبان ٢٠٢٦',
    read: '٩ دقائق',
    author: 'فريق دروكس',
  },
];

function Meta({ post, className }: { post: Post; className?: string }) {
  return (
    <p className={cn('text-xs text-muted-foreground', className)}>
      {post.author}
      <span className="mx-2">·</span>
      {post.date}
      <span className="mx-2">·</span>
      قراءة {post.read}
    </p>
  );
}

function noop(e: ReactMouseEvent) {
  e.preventDefault();
}

export default function BlogPage() {
  const [, navigate] = useLocation();
  const [posts, setPosts] = useState<Post[]>(POSTS);

  /* Live posts from the agent-managed store; static list stays as fallback. */
  useEffect(() => {
    let alive = true;
    fetch('/api/blog/posts')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => {
        if (alive && Array.isArray(data?.posts) && data.posts.length > 0) {
          setPosts(data.posts);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const go = (path: string) => (e: ReactMouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  const featured = posts.find((p) => p.featured) ?? posts[0];
  const rest = posts.filter((p) => p !== featured);

  const navLink =
    'text-sm text-muted-foreground transition-colors hover:text-foreground';

  return (
    <div dir="rtl" className="min-h-screen bg-background text-foreground">
      {/* ── Header: plain, no divider line, logo only ── */}
      <header className="sticky top-0 z-50 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a
            href="/"
            onClick={go('/')}
            className="flex items-center transition-opacity hover:opacity-85"
          >
            <img
              src={droxBrandLogo}
              alt="Drox"
              className="h-11 w-11 translate-y-[9px] object-contain"
            />
          </a>

          <nav className="hidden items-center gap-8 md:flex">
            <a href="/" onClick={go('/')} className={navLink}>
              الرئيسية
            </a>
            <a href="/pricing" onClick={go('/pricing')} className={navLink}>
              الأسعار
            </a>
            <a href="/docs" className={navLink}>
              Docs
            </a>
            <a href="/blog" onClick={go('/blog')} className="text-sm font-semibold text-foreground">
              المدونة
            </a>
          </nav>

          <div>
            {isAuthenticated() ? (
              <UserMenu navigate={(p) => navigate(p)} />
            ) : (
              <a
                href="https://discord.com/oauth2/authorize?client_id=1268503538523181101&permissions=8&integration_type=0&scope=bot"
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
              >
                ابدأ مجاناً
              </a>
            )}
          </div>
        </div>
      </header>

      {/* ── Content: a quiet list of posts ── */}
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-14 sm:px-6 md:pt-20">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">المدونة</h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          تقارير وأدلة في الأتمتة، الذكاء الاصطناعي، وهندسة المجتمعات — نكتبها فرق دروكس ممّن يبنون المنصّة كل يوم.
        </p>

        {/* featured (latest) post */}
        <article className="mt-14">
          {featured.image && (
            <img
              src={featured.image}
              alt={featured.title}
              className="mb-6 aspect-[21/9] w-full rounded-lg border border-border object-cover"
              loading="lazy"
            />
          )}
          <h2 className="text-2xl font-bold leading-snug tracking-tight md:text-3xl">
            <a href="#" onClick={noop} className="hover:underline">
              {featured.title}
            </a>
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">{featured.excerpt}</p>
          <Meta post={featured} className="mt-4" />
        </article>

        {/* the rest of the list */}
        <ul className="mt-12">
          {rest.map((post) => (
            <li key={post.id} className="border-t border-border py-8">
              {post.image && (
                <img
                  src={post.image}
                  alt={post.title}
                  className="mb-5 aspect-[21/9] w-full rounded-lg border border-border object-cover"
                  loading="lazy"
                />
              )}
              <h3 className="text-lg font-semibold leading-snug">
                <a href="#" onClick={noop} className="hover:underline">
                  {post.title}
                </a>
              </h3>
              <Meta post={post} className="mt-3" />
            </li>
          ))}
        </ul>
      </main>

      {/* ── Footer: plain text ── */}
      <footer>
        <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 pb-12 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <nav className="flex items-center gap-5">
            <a href="/" onClick={go('/')} className="hover:text-foreground">
              الرئيسية
            </a>
            <a href="/pricing" onClick={go('/pricing')} className="hover:text-foreground">
              الأسعار
            </a>
            <a href="/docs" className="hover:text-foreground">
              الدليل
            </a>
            <a href="/blog" onClick={go('/blog')} className="text-foreground">
              المدونة
            </a>
          </nav>
          <p>© ٢٠٢٦ Drox — جميع الحقوق محفوظة</p>
        </div>
      </footer>
    </div>
  );
}
