import { useEffect, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";
import { useLocation, useParams } from "wouter";
import { ArrowRight, Clock, User } from "lucide-react";
import { AgentRichContent } from "@/components/agent-rich-content";
import { BlogHeader, BlogFooter } from "./shell";

/* ── DROX /blog/<slug-or-id> — the full post reader page ──────────────────
   Renders the complete agent-written article: cover, background image,
   meta, and the rich body (headings, images, stats cards, SVG charts,
   agent-crafted SVG art, callouts, cards, steps, FAQ selects). ────────── */

export type ReaderPost = {
  id: string;
  title: string;
  excerpt: string;
  date: string;
  read: string;
  author: string;
  featured?: boolean;
  image?: string;
  slug?: string;
  content?: string;
  background?: string;
};

function Meta({ post }: { post: ReaderPost }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <User className="h-3.5 w-3.5" />
        {post.author}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Clock className="h-3.5 w-3.5" />
        {post.date}
        {post.read ? ` · قراءة ${post.read}` : ""}
      </span>
    </div>
  );
}

export default function BlogPostPage() {
  const params = useParams<{ slug: string }>();
  const key = params.slug ?? "";
  const [, navigate] = useLocation();
  const [post, setPost] = useState<ReaderPost | null>(null);
  const [others, setOthers] = useState<ReaderPost[]>([]);
  const [status, setStatus] = useState<"loading" | "found" | "missing">("loading");

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [key]);

  useEffect(() => {
    let alive = true;
    setStatus("loading");
    setPost(null);
    setOthers([]);

    /* Dedicated endpoint first; list fallback keeps deep links resilient. */
    fetch(`/api/blog/posts/${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => {
        if (!alive) return;
        if (data?.post?.id) {
          setPost(data.post);
          setStatus("found");
          return fetch("/api/blog/posts")
            .then((r) => (r.ok ? r.json() : null))
            .then((all) => {
              if (alive && Array.isArray(all?.posts)) {
                setOthers(all.posts.filter((p: ReaderPost) => p.id !== data.post.id).slice(0, 4));
              }
            })
            .catch(() => {});
        }
        setStatus("missing");
      })
      .catch(() =>
        fetch("/api/blog/posts")
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
          .then((data) => {
            if (!alive) return;
            const hit = (Array.isArray(data?.posts) ? data.posts : []).find(
              (p: ReaderPost) => p.slug === key || p.id === key,
            );
            if (hit) {
              setPost(hit);
              setOthers((Array.isArray(data.posts) ? data.posts : []).filter((p: ReaderPost) => p.id !== hit.id).slice(0, 4));
              setStatus("found");
            } else {
              setStatus("missing");
            }
          })
          .catch(() => {
            if (alive) setStatus("missing");
          }),
      );
    return () => {
      alive = false;
    };
  }, [key]);

  const go = (path: string) => (e: ReactMouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <div dir="rtl" className="relative min-h-screen bg-background text-foreground">
      {/* Soft background image behind the whole article (agent-set) */}
      {post?.background && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <img src={post.background} alt="" className="h-full w-full object-cover opacity-[0.13]" />
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(120% 90% at 50% 0%, transparent 0%, var(--background, #000) 78%), linear-gradient(to bottom, color-mix(in srgb, var(--background, #000) 30%, transparent), var(--background, #000))",
            }}
          />
        </div>
      )}

      <div className="relative">
        <BlogHeader active="blog" />

        <main className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6 md:pt-14">
          {/* Back link */}
          <a
            href="/blog"
            onClick={go("/blog")}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowRight className="h-4 w-4" />
            العودة إلى المدونة
          </a>

          {status === "loading" && (
            <div className="mt-10 space-y-4" aria-hidden>
              <div className="h-9 w-3/4 animate-pulse rounded-lg bg-muted/60" />
              <div className="h-4 w-1/3 animate-pulse rounded bg-muted/50" />
              <div className="mt-6 h-56 w-full animate-pulse rounded-xl bg-muted/40" />
              <div className="h-4 w-full animate-pulse rounded bg-muted/40" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-muted/40" />
            </div>
          )}

          {status === "missing" && (
            <div className="mt-16 rounded-xl border border-border bg-muted/30 px-6 py-12 text-center">
              <p className="text-lg font-bold">هذا المقال غير متاح</p>
              <p className="mt-2 text-sm text-muted-foreground">
                قد يكون المقال لا يزال قيد الكتابة أو تم حذفه — تصفّح بقية مقالات المدونة.
              </p>
              <a
                href="/blog"
                onClick={go("/blog")}
                className="mt-5 inline-block rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
              >
                كل المقالات
              </a>
            </div>
          )}

          {status === "found" && post && (
            <article className="mt-8">
              {post.image && (
                <img
                  src={post.image}
                  alt={post.title}
                  className="mb-7 aspect-[21/9] w-full rounded-xl border border-border object-cover"
                  loading="eager"
                />
              )}

              <h1 className="text-3xl font-bold leading-snug tracking-tight md:text-4xl" dir="auto">
                {post.title}
              </h1>
              <div className="mt-4">
                <Meta post={post} />
              </div>

              <hr className="my-8 border-border" />

              {post.content ? (
                <div
                  style={
                    {
                      "--docs-border": "var(--border)",
                      "--docs-text": "var(--foreground)",
                      "--docs-card": "color-mix(in srgb, var(--muted) 55%, transparent)",
                    } as CSSProperties
                  }
                >
                  <AgentRichContent content={post.content} fontSize={15} />
                </div>
              ) : (
                <p className="text-[15px] leading-[1.9] text-muted-foreground" dir="auto">
                  {post.excerpt}
                </p>
              )}
            </article>
          )}

          {/* More posts */}
          {others.length > 0 && (
            <section className="mt-16">
              <h2 className="text-lg font-bold tracking-tight">مقالات أخرى</h2>
              <ul className="mt-4">
                {others.map((p) => (
                  <li key={p.id} className="border-t border-border py-5 first:border-t-0">
                    <a
                      href={`/blog/${p.slug || p.id}`}
                      onClick={go(`/blog/${p.slug || p.id}`)}
                      className="group block"
                    >
                      <h3 className="text-[15px] font-semibold leading-snug transition-colors group-hover:underline" dir="auto">
                        {p.title}
                      </h3>
                      <p className="mt-1 line-clamp-1 text-[13px] text-muted-foreground" dir="auto">
                        {p.excerpt}
                      </p>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>

        <BlogFooter active="blog" />
      </div>
    </div>
  );
}
