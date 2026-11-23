import React, { useState, useEffect } from "react";
import {
  PenTool,
  Plus,
  Search,
  ExternalLink,
  Edit2,
  Trash2,
  Sparkles,
  Image as ImageIcon,
  BookOpen,
  Calendar,
  User,
  Clock,
  Check,
  AlertCircle,
  Loader2,
  X,
  Layers,
} from "lucide-react";
import { TextureButton as Button } from "@/components/ui/texture-button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { BannerStudioModal, type BannerStudioMode } from "./BannerStudioModal";
import { AdminBanner } from "@/components/ui/AdminBanner";
import { apiFetch } from "../hooks/core";

export interface BlogPostItem {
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
}

export function BlogTab() {
  const { toast } = useToast();
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Editor Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<BlogPostItem | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formExcerpt, setFormExcerpt] = useState("");
  const [formAuthor, setFormAuthor] = useState("فريق دروكس");
  const [formDate, setFormDate] = useState("");
  const [formRead, setFormRead] = useState("٥ دقائق");
  const [formFeatured, setFormFeatured] = useState(false);
  const [formImage, setFormImage] = useState("");
  const [formBackground, setFormBackground] = useState("");
  const [formContent, setFormContent] = useState("");

  // Banner Studio Modal state
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTargetField, setStudioTargetField] = useState<"image" | "background">("image");
  const [studioInitialMode, setStudioInitialMode] = useState<BannerStudioMode>("blog_cover");

  const loadPosts = async () => {
    setLoading(true);
    try {
      let data: any;
      try {
        data = await apiFetch("/api/admin/blog/posts");
      } catch {
        const res = await fetch("/api/blog/posts");
        data = await res.json();
      }
      setPosts(Array.isArray(data?.posts) ? data.posts : []);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "فشل تحميل مقالات المدونة",
        description: err?.message,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const openCreateModal = () => {
    setEditingPost(null);
    setFormTitle("");
    setFormSlug("");
    setFormExcerpt("");
    setFormAuthor("فريق دروكس");
    setFormDate(new Date().toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" }));
    setFormRead("٥ دقائق");
    setFormFeatured(false);
    setFormImage("");
    setFormBackground("");
    setFormContent("");
    setEditorOpen(true);
  };

  const openEditModal = (post: BlogPostItem) => {
    setEditingPost(post);
    setFormTitle(post.title || "");
    setFormSlug(post.slug || "");
    setFormExcerpt(post.excerpt || "");
    setFormAuthor(post.author || "فريق دروكس");
    setFormDate(post.date || "");
    setFormRead(post.read || "٥ دقائق");
    setFormFeatured(Boolean(post.featured));
    setFormImage(post.image || "");
    setFormBackground(post.background || "");
    setFormContent(post.content || "");
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast({ variant: "destructive", title: "العنوان مطلوب" });
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<BlogPostItem> = {
        title: formTitle.trim(),
        slug: formSlug.trim() || undefined,
        excerpt: formExcerpt.trim(),
        author: formAuthor.trim() || "فريق دروكس",
        date: formDate.trim() || undefined,
        read: formRead.trim() || "٥ دقائق",
        featured: formFeatured,
        image: formImage.trim() || undefined,
        background: formBackground.trim() || undefined,
        content: formContent.trim() || undefined,
      };

      const isEdit = Boolean(editingPost);
      const url = isEdit
        ? `/api/admin/blog/posts/${editingPost!.id}`
        : `/api/admin/blog/posts`;
      const method = isEdit ? "PUT" : "POST";

      await apiFetch(url, {
        method,
        body: JSON.stringify(payload),
      });

      toast({
        title: isEdit ? "تم تحديث المقال بنجاح" : "تم نشر المقال في المدونة بنجاح",
      });
      setEditorOpen(false);
      await loadPosts();
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "خطأ في الحفظ",
        description: err?.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`هل أنت متأكد من حذف مقال "${title}"؟`)) return;

    try {
      await apiFetch(`/api/admin/blog/posts/${id}`, { method: "DELETE" });
      toast({ title: "تم حذف المقال بنجاح" });
      setPosts((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "فشل حذف المقال",
        description: err?.message,
      });
    }
  };

  const openStudioForCover = () => {
    setStudioTargetField("image");
    setStudioInitialMode("blog_cover");
    setStudioOpen(true);
  };

  const openStudioForBackground = () => {
    setStudioTargetField("background");
    setStudioInitialMode("blog_bg");
    setStudioOpen(true);
  };

  const filteredPosts = posts.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.excerpt.toLowerCase().includes(q) ||
      p.author.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 text-zinc-100" style={{ direction: "rtl" }}>
      {/* Tab Header Banner powered by official ShaderGradient */}
      <AdminBanner
        title="إدارة مقالات وتدوينات دوركس"
        subtitle="اكتب مقالات تفاعلية، وقم بتوليد أغلفة شفقية ثلاثية الأبعاد بضغطة زر واحدة مدعومة بـ @shadergradient/react."
        badge="Blog Studio v2"
        badgeIcon={<PenTool className="w-3.5 h-3.5 text-orange-300" />}
        initialPreset="cosmic"
        defaultSpeed={0.05}
        actions={
          <>
            <Button
              onClick={openCreateModal}
              type="button"
              className="h-10 px-5 rounded-2xl font-bold text-white bg-orange-600 hover:bg-orange-500 border border-orange-400/30 shadow-lg shadow-orange-500/20 flex items-center gap-2 text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>مقال جديد</span>
            </Button>

            <a
              href="/blog"
              target="_blank"
              rel="noreferrer"
              className="h-10 px-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-zinc-200 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-semibold backdrop-blur-md"
            >
              <ExternalLink className="w-4 h-4" />
              <span className="hidden sm:inline">زيارة المدونة</span>
            </a>
          </>
        }
      />

      {/* Stats Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
          <p className="text-[11px] text-zinc-400 font-medium">إجمالي المقالات</p>
          <p className="text-2xl font-extrabold text-white mt-1">{posts.length}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
          <p className="text-[11px] text-zinc-400 font-medium">المقالات المميزة</p>
          <p className="text-2xl font-extrabold text-amber-400 mt-1">
            {posts.filter((p) => p.featured).length}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
          <p className="text-[11px] text-zinc-400 font-medium">أغلفة شفقية مولدة</p>
          <p className="text-2xl font-extrabold text-orange-400 mt-1">
            {posts.filter((p) => Boolean(p.image)).length}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
          <p className="text-[11px] text-zinc-400 font-medium">خلفيات قراءة مخصصة</p>
          <p className="text-2xl font-extrabold text-purple-400 mt-1">
            {posts.filter((p) => Boolean(p.background)).length}
          </p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في المقالات بالعنوان، المحتوى، أو الكاتب..."
            className="w-full pr-10 pl-4 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-orange-400 transition-all"
          />
        </div>
      </div>

      {/* Posts List */}
      {loading ? (
        <div className="p-16 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-orange-400 mx-auto" />
          <p className="text-xs text-zinc-400">جاري تحميل مقالات المدونة من قاعدة البيانات...</p>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="p-16 text-center rounded-3xl bg-white/[0.02] border border-white/5 space-y-3">
          <PenTool className="w-10 h-10 text-zinc-600 mx-auto" />
          <p className="text-sm font-bold text-zinc-300">لم يتم العثور على مقالات</p>
          <p className="text-xs text-zinc-500">ابدأ بإنشاء أول مقال في المدونة عبر زر "مقال جديد".</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPosts.map((post) => (
            <div
              key={post.id}
              className="p-5 rounded-3xl bg-white/[0.02] border border-white/[0.08] hover:border-orange-500/30 transition-all flex flex-col justify-between space-y-4 group"
            >
              {/* Cover Preview */}
              <div className="aspect-[21/9] w-full rounded-2xl overflow-hidden border border-white/10 bg-zinc-950 relative shadow-inner">
                {post.image ? (
                  <img
                    src={post.image}
                    alt={post.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-900/20 to-purple-900/20 text-zinc-600">
                    <ImageIcon className="w-6 h-6 opacity-40" />
                  </div>
                )}

                {post.featured && (
                  <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/90 text-black shadow">
                    ★ مميز
                  </span>
                )}

                {post.background && (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[9px] font-bold bg-purple-500/70 text-white shadow backdrop-blur-sm">
                    خلفية مخصصة
                  </span>
                )}
              </div>

              {/* Post Details */}
              <div className="space-y-2 flex-1 min-w-0">
                <h4 className="font-bold text-sm text-white line-clamp-2 leading-relaxed">
                  {post.title}
                </h4>
                <p className="text-xs text-zinc-400 line-clamp-2 leading-normal">
                  {post.excerpt}
                </p>
              </div>

              {/* Meta & Actions */}
              <div className="pt-3 border-t border-white/5 space-y-3">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span className="flex items-center gap-1">
                    <User className="w-3 h-3" />
                    <span>{post.author}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{post.read}</span>
                  </span>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <Button
                    onClick={() => openEditModal(post)}
                    type="button"
                    variant="outline"
                    className="flex-1 h-9 rounded-xl text-xs font-bold border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-zinc-200 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5 ml-1" />
                    <span>تعديل</span>
                  </Button>

                  <a
                    href={`/blog/${post.slug || post.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-9 w-9 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    title="معاينة في صفحة القارئ"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    onClick={() => handleDelete(post.id, post.title)}
                    type="button"
                    className="h-9 w-9 rounded-xl border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center transition-colors cursor-pointer"
                    title="حذف المقال"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Article Create / Edit Modal */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent
          className="w-[96vw] max-w-[850px] p-0 overflow-hidden border border-white/10 bg-[#0c0e15]/98 backdrop-blur-3xl shadow-2xl rounded-3xl z-[120] text-zinc-100"
          style={{ direction: "rtl" }}
        >
          <DialogTitle className="sr-only">
            {editingPost ? "تعديل مقال المدونة" : "إنشاء مقال جديد في المدونة"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            قم بكتابة عنوان المقال والمحتوى والغلاف الشفقي
          </DialogDescription>

          <form onSubmit={handleSave}>
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-white/[0.02]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center text-orange-400">
                  <PenTool className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">
                    {editingPost ? "تعديل مقال المدونة" : "إنشاء مقال جديد في المدونة"}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    اكتب محتوى المقال وقم بتوليد غلاف شفقي جذاب بنقرة واحدة.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto">
              {/* Real-time ShaderGradient Live Banner Preview */}
              <AdminBanner
                title={formTitle || "عنوان المقال الجديد"}
                subtitle={formExcerpt || "مقتطف المقال ومعاينته المباشرة بالخلفية الشفقية"}
                badge={formFeatured ? "★ مقال مميز" : "مسودة مقال"}
                initialPreset="sunset"
                heightClassName="min-h-[160px] sm:min-h-[180px]"
                showControls={true}
              />

              {/* Title & Slug */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-zinc-300">عنوان المقال *</label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="مثال: هندسة التذاكر الذكية في ديسكورد..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-orange-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-300">الرابط اللطيف (Slug)</label>
                  <input
                    type="text"
                    value={formSlug}
                    onChange={(e) => setFormSlug(e.target.value)}
                    placeholder="smart-tickets-guide"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-orange-400 font-mono text-left"
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Author, Date, Read Time, Featured */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-300">الكاتب</label>
                  <input
                    type="text"
                    value={formAuthor}
                    onChange={(e) => setFormAuthor(e.target.value)}
                    placeholder="فريق دروكس"
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white outline-none focus:border-orange-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-300">التاريخ</label>
                  <input
                    type="text"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    placeholder="١٢ شوال ٢٠٢٦"
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white outline-none focus:border-orange-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-300">وقت القراءة</label>
                  <input
                    type="text"
                    value={formRead}
                    onChange={(e) => setFormRead(e.target.value)}
                    placeholder="٥ دقائق"
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white outline-none focus:border-orange-400"
                  />
                </div>

                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 p-2 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-zinc-300 cursor-pointer w-full">
                    <input
                      type="checkbox"
                      checked={formFeatured}
                      onChange={(e) => setFormFeatured(e.target.checked)}
                      className="rounded accent-orange-500"
                    />
                    <span>مقال رئيسي مميز</span>
                  </label>
                </div>
              </div>

              {/* Cover Image + Shader Studio Button */}
              <div className="space-y-1.5 p-4 rounded-2xl bg-white/[0.02] border border-white/10">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-orange-400" />
                    <span>صورة غلاف المقال (Cover Image)</span>
                  </label>

                  <Button
                    type="button"
                    onClick={openStudioForCover}
                    className="h-8 px-3 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shadow-md shadow-orange-500/20"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>توليد بالأستوديو الشفقي (Shader Studio)</span>
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={formImage}
                    onChange={(e) => setFormImage(e.target.value)}
                    placeholder="رابط صورة الغلاف أو اضغط على توليد بالأستوديو أعلاه..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-orange-400"
                    dir="ltr"
                  />
                  {formImage && (
                    <div className="w-12 h-8 rounded-lg overflow-hidden border border-white/10 shrink-0 bg-zinc-950">
                      <img src={formImage} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>

              {/* Page Background + Shader Studio Button */}
              <div className="space-y-1.5 p-4 rounded-2xl bg-white/[0.02] border border-white/10">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-purple-400" />
                    <span>خلفية صفحة القراءة (Reader Ambient Background - اختياري)</span>
                  </label>

                  <Button
                    type="button"
                    onClick={openStudioForBackground}
                    className="h-8 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-purple-300 border border-purple-400/20 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>توليد خلفية شفقية هادئة</span>
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={formBackground}
                    onChange={(e) => setFormBackground(e.target.value)}
                    placeholder="رابط خلفية صفحة القراءة الشفافة..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-purple-400"
                    dir="ltr"
                  />
                  {formBackground && (
                    <div className="w-12 h-8 rounded-lg overflow-hidden border border-white/10 shrink-0 bg-zinc-950">
                      <img src={formBackground} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>

              {/* Excerpt */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-300">مقتطف المقال (Excerpt)</label>
                <textarea
                  rows={2}
                  value={formExcerpt}
                  onChange={(e) => setFormExcerpt(e.target.value)}
                  placeholder="مقتطف موجز يظهر في بطاقة المقال في قائمة المدونة..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-orange-400 leading-relaxed"
                />
              </div>

              {/* Full Article Content */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-300">
                  محتوى المقال الكامل (Markdown-lite)
                </label>
                <textarea
                  rows={8}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="اكتب المقال الكامل هنا بصيغة ماركداون (عناوين # و ##، نقاط -، صور ![وصف](رابط))..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-orange-400 font-mono leading-relaxed"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-white/5 bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="h-10 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-bold transition-colors cursor-pointer"
              >
                إلغاء
              </button>

              <Button
                type="submit"
                disabled={saving}
                className="h-10 px-6 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shadow-lg shadow-orange-500/20 cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin ml-1.5" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 ml-1.5" />
                    <span>{editingPost ? "تحديث المقال" : "نشر المقال"}</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Banner Studio Modal Integration */}
      <BannerStudioModal
        open={studioOpen}
        onOpenChange={setStudioOpen}
        initialTitle={formTitle || "عنوان المقال الجديد"}
        initialBadge={formFeatured ? "مميز" : "مقال"}
        initialBrand="مدونة دروكس"
        initialMode={studioInitialMode}
        onApply={(imageUrl) => {
          if (studioTargetField === "image") {
            setFormImage(imageUrl);
          } else {
            setFormBackground(imageUrl);
          }
        }}
      />
    </div>
  );
}
