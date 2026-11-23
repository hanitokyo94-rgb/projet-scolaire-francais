import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useLocation } from 'wouter';
import { cn } from '@/lib/utils';
import { BlogHeader, BlogFooter } from './shell';
import { AdminBanner } from '@/components/ui/AdminBanner';
import { Sparkles } from 'lucide-react';

/* ────────────────────────────────────────────────────────────────────
   DROX /blog — deliberately plain, Cloudflare-blog style.
   A text list on a flat surface: no colours, no effects, no shapes,
   no animations. Theme tokens only (achromatic in dark & light).
   Each post opens its full reader page at /blog/<slug-or-id>.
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
  slug?: string;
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

  const postHref = (p: Post) => `/blog/${p.slug || p.id}`;

  const featured = posts.find((p) => p.featured) ?? posts[0];
  const rest = posts.filter((p) => p !== featured);

  return (
    <div dir="rtl" className="min-h-screen bg-background text-foreground">
      <BlogHeader active="blog" />

      {/* ── Content: a quiet list of posts with ShaderGradient Hero ── */}
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6 md:pt-14">
        <AdminBanner
          title="مدونة دروكس الهندسية"
          subtitle="تقارير وأدلة في الأتمتة، الذكاء الاصطناعي، وهندسة المجتمعات — نكتبها فرق دروكس ممّن يبنون المنصّة كل يوم."
          badge="Dorx Engineering"
          badgeIcon={<Sparkles className="w-3.5 h-3.5 text-orange-300" />}
          initialPreset="midnight"
          defaultSpeed={0.05}
          showControls={false}
          className="mb-10"
        />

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
            <a href={postHref(featured)} onClick={go(postHref(featured))} className="hover:underline">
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
                <a href={postHref(post)} onClick={go(postHref(post))} className="hover:underline">
                  {post.title}
                </a>
              </h3>
              <Meta post={post} className="mt-3" />
            </li>
          ))}
        </ul>
      </main>

      <BlogFooter active="blog" />
    </div>
  );
}
