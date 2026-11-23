import React, { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { api } from "@/lib/api";
import { PageShell, PageHeader } from "@/components/dashboard";
import { ImageUploader } from "@/components/ui/image-uploader";
import { Trash2 } from "@/components/ui/glass-icons";
import { Calendar, Copy, ExternalLink, ImageIcon, Tag } from "@/components/ui/glass-icons";
import { TextureButton as Button } from "@/components/ui/texture-button";
export default function ImageLibrary() {
  const { colors, isDark } = useAppTheme();
  const { lang, t } = useTranslation();
  const { toast } = useToast();
  const { guildId } = useParams<{ guildId: string }>();
  const [images, setImages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  // Only the FIRST load may route through the shared PageShell skeleton.
  // Refetches (after upload/delete) swap data silently — a full-page
  // skeleton there would flash "the page loads again" right after an action.
  const loadedOnceRef = useRef(false);
  const initialLoading = loading && !loadedOnceRef.current;
  const fetchLibrary = async () => {
    if (!guildId) return;
    setLoading(true);
    try {
      const res = await api.get(`/upload/guild/${guildId}`);
      setImages(res.data?.images || []);
    } catch (err) {
      console.error("Failed to load image library:", err);
      toast({
        variant: "destructive",
        title: t("failed_to_load"),
        description: t("could_not_fetch_image"),
      });
    } finally {
      loadedOnceRef.current = true;
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchLibrary();
  }, [guildId]);
  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast({ title: t("link_copied"), description: t("image_url_copied_to") });
  };
  const handleDelete = async (urlToDelete: string) => {
    if (!guildId) return;
    if (!window.confirm(t("are_you_sure_you"))) return;
    try {
      await api.delete(`/upload/guild/${guildId}`, {
        data: { url: urlToDelete },
      });
      toast({ title: t("deleted_successfully") });
      fetchLibrary();
    } catch (err) {
      console.error("Failed to delete image:", err);
      toast({ variant: "destructive", title: t("delete_failed") });
    }
  };
  // Split images into 4 columns for a masonry effect (same as the shadcn block design)
  const columns: any[][] = [[], [], [], []]; images.forEach((img, index) => { columns[index % 4].push(img); }); const cardStyle = { background: colors.card, borderColor: colors.border, };
  // Initial load routes through the shared PageShell skeleton (the ONE loading
  // component) — the page no longer appears and then loads the gallery again
  // with an in-page skeleton grid.
  if (initialLoading) {
    return <PageShell loading />;
  }
  return ( <PageShell> <PageHeader title={t("image_library")} description={t("manage_and_reuse_all")} /> <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-2"> {/* Upload widget */} <div className="md:col-span-1 p-5 rounded-2xl border flex flex-col gap-4 self-start" style={cardStyle}> <h3 className="text-sm font-bold" style={{ color: colors.text }}> {t("upload_new_image_to")} </h3> <p className="text-xs" style={{ color: colors.sub }}> {t("upload_an_image_here")} </p> <ImageUploader value="" onChange={() => { fetchLibrary(); }} category="gallery" placeholder={t("select_image_to_upload")} guildId={guildId} /> </div> {/* Gallery container */} <div className="md:col-span-2"> {images.length === 0 ? ( <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-2xl p-6" style={{ borderColor: colors.border, background: isDark ? "rgba(0,0,0,0.1)" : "#F9FAFB" }}> <ImageIcon className="w-12 h-12 text-muted-foreground opacity-40 mb-3" /> <h4 className="text-base font-semibold" style={{ color: colors.text }}>{t("no_images_yet")}</h4> <p className="text-xs max-w-sm mt-1 mb-4" style={{ color: colors.sub }}> {t("no_images_have_been")} </p> </div> ) : ( <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4"> {columns.map((colImages, colIdx) => ( <div className="flex flex-col gap-4" key={colIdx}> {colImages.map((img: any, idx: number) => { const dateStr = img.uploadedAt ? new Date(img.uploadedAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { month: "short", day: "numeric", year: "2-digit" }) : ""; return ( <div key={idx} className="group relative rounded-2xl border overflow-hidden transition-all duration-300 hover:shadow-lg flex flex-col justify-between" style={cardStyle} > <div className="relative overflow-hidden aspect-square bg-black/5 dark:bg-white/5 flex items-center justify-center"> <img src={img.url} alt={img.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" /> {/* Hover action overlay */} <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2"> <Button type="button" variant="outline" size="icon" className="h-8 w-8 rounded-[10px] bg-background border-none hover:bg-zinc-200 dark:hover:bg-zinc-800" onClick={() => handleCopyUrl(img.url)} title={t("copy_url")} > <Copy className="w-3.5 h-3.5" /> </Button> <a href={img.url} target="_blank" rel="noreferrer" className="h-8 w-8 rounded-lg bg-background hover:bg-zinc-200 dark:hover:bg-zinc-800 flex items-center justify-center text-foreground transition-all" title={t("open_in_new_window")} > <ExternalLink className="w-3.5 h-3.5" /> </a> <Button type="button" variant="destructive" size="icon" className="h-8 w-8 rounded-[10px] bg-red-600 hover:bg-red-700 text-white border-none" onClick={() => handleDelete(img.url)} title={t("delete")} > <Trash2 className="w-3.5 h-3.5" /> </Button> </div> </div> {/* Image Metadata card footer */} <div className="p-3 flex flex-col gap-1 min-w-0"> <p className="text-xs font-semibold truncate" style={{ color: colors.text }} title={img.name}> {img.name} </p> <div className="flex items-center justify-between text-[9px] mt-1" style={{ color: colors.sub }}> <span className="flex items-center gap-1"> <Calendar className="w-3 h-3 text-orange-500 shrink-0" /> {dateStr} </span> <span className="flex items-center gap-1 uppercase bg-orange-500/10 px-1.5 py-0.5 rounded text-[8px] font-bold text-orange-500 shrink-0"> <Tag className="w-2.5 h-2.5 shrink-0" /> {img.category || "general"} </span> </div> </div> </div> ); })} </div> ))} </div> )} </div> </div> </PageShell> );
}

