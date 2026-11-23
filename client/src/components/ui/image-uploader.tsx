import React, { useState } from "react";
import { useParams } from "wouter";
import { Loader2 } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { ImagePlus, Upload } from "@/components/ui/glass-icons";
import { api, getApiErrorMessage } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Button } from "./button";

interface ImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
  category?: string;
  placeholder?: string;
  className?: string;
  isInline?: boolean;
  asBase64?: boolean;
  /** Optional guild id used to record the upload in the server image library.
   *  When omitted it is auto-derived from the current dashboard route. */
  guildId?: string;
}

const toBase64Resized = (file: File, maxSize = 256): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ratio = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });

/** Resolve the guild id of the current dashboard route, if any.
 *  Covers /dashboard/:guildId/... (and /server/:guildId/... defensively) so
 *  every uploader across the app records its image in the right library
 *  even on pages that forget to pass the guildId prop. */
const deriveGuildIdFromLocation = (): string => {
  const m = window.location.pathname.match(/\/(?:dashboard|server)\/([A-Za-z0-9_-]{5,25})(?:\/|$)/);
  return m?.[1] || "";
};

export function ImageUploader({
  value,
  onChange,
  category = "general",
  placeholder = "Upload Image",
  className = "",
  isInline = false,
  asBase64 = false,
  guildId,
}: ImageUploaderProps) {
  const { isDark, colors } = useAppTheme();
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const routeParams = useParams<{ guildId?: string }>();
  // Prop wins, then the wouter route params, then the raw location.
  const effectiveGuildId = guildId || routeParams?.guildId || deriveGuildIdFromLocation() || "";

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: "Maximum size allowed is 10MB",
      });
      return;
    }

    if (asBase64) {
      setUploading(true);
      try {
        const b64 = await toBase64Resized(file, 256);
        onChange(b64);
        toast({
          title: "Image processed successfully",
        });
      } catch (err) {
        console.error("Base64 processing error:", err);
        toast({
          variant: "destructive",
          title: "Processing failed",
          description: getApiErrorMessage(err) || "Failed to process image",
        });
      } finally {
        setUploading(false);
      }
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", category);
      if (effectiveGuildId) formData.append("guildId", effectiveGuildId);

      // guildId travels in the body AND the query string: the body is only
      // readable after multer parses the multipart request server-side, so
      // the query keeps the guild context visible to the access middleware.
      const qs = effectiveGuildId ? `?guildId=${encodeURIComponent(effectiveGuildId)}` : "";
      const res = await api.post(`/upload${qs}`, formData);
      const url = res.data?.url || res.data?.path;
      if (typeof url !== "string" || !url.trim()) {
        throw new Error("Upload completed without an image URL");
      }
      const finalUrl = /^(https?:|data:|blob:)/i.test(url)
        ? url
        : new URL(url, window.location.origin).toString();

      onChange(finalUrl);
      toast({
        title: "Uploaded successfully",
      });
    } catch (err) {
      console.error("Upload error:", err);
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: getApiErrorMessage(err) || "Failed to upload image",
      });
    } finally {
      setUploading(false);
      // Allow selecting the same file again after a failed or cleared upload.
      input.value = "";
    }
  };

  const handleClear = () => {
    onChange("");
  };

  const ibg = isDark ? "rgba(0,0,0,0.2)" : "#F3F4F6";

  if (isInline) {
    const defaultSize = `${className.includes("h-") ? "" : "h-10"} ${className.includes("w-") ? "" : "w-10"}`;
    return (
      <div className={`relative shrink-0 ${defaultSize} ${className}`}>
        <input
          type="file"
          accept="image/*"
          className="absolute inset-0 opacity-0 cursor-pointer z-10"
          onChange={handleUpload}
          disabled={uploading}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-full w-full rounded-[10px] relative overflow-hidden"
          style={{ borderColor: colors.border }}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
          ) : value ? (
            <img src={value} alt="Preview" className="w-full h-full object-cover" />
          ) : (
            <ImagePlus className="w-4 h-4" />
          )}
        </Button>
      </div>
    );
  }

  if (value) {
    const isDataUri = value.startsWith("data:");
    return (
      <div className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${className}`} style={{ borderColor: colors.border, background: ibg }}>
        <div className="w-12 h-12 rounded-lg overflow-hidden border shrink-0 bg-black/10 flex items-center justify-center" style={{ borderColor: colors.border }}>
          <img src={value} alt="Preview" className="w-full h-full object-cover" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium truncate" style={{ color: colors.text }}>
            {isDataUri ? "Processed Image" : value.split("/").pop()}
          </p>
          <p className="text-[10px] truncate" style={{ color: colors.sub }}>
            {isDataUri ? "base64 encoded data" : value}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClear}
          className="text-red-400 hover:text-red-500 hover:bg-red-500/10 p-2 rounded-[10px] transition-all"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`relative group flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-2xl cursor-pointer transition-all hover:bg-black/5 dark:hover:bg-white/5 active:scale-[0.99] ${className}`}
      style={{ borderColor: colors.border, background: ibg }}
    >
      <input
        type="file"
        accept="image/*"
        className="absolute inset-0 opacity-0 cursor-pointer"
        onChange={handleUpload}
        disabled={uploading}
      />
      {uploading ? (
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      ) : (
        <Upload className="w-8 h-8 transition-transform group-hover:-translate-y-0.5" style={{ color: colors.sub }} />
      )}
      <p className="text-xs font-semibold mt-2" style={{ color: colors.text }}>
        {uploading ? "Uploading..." : placeholder}
      </p>
      <p className="text-[10px] mt-1" style={{ color: colors.sub }}>
        PNG, JPG, GIF (Max 10MB)
      </p>
    </div>
  );
}
