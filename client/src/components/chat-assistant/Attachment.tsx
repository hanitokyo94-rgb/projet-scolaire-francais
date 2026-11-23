import React, { useState, useRef, useCallback } from "react";
import { X, MoreHorizontal } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { Download, ExternalLink, Eye, FileIcon, FileText, ImageIcon, LinkIcon, MusicIcon, Paperclip, Upload, VideoIcon, ZoomIn } from "@/components/ui/glass-icons";

// Utility functions
export function getMediaCategory(data: any): "image" | "video" | "audio" | "document" | "source" | "unknown" {
  if (!data) return "unknown";
  const mimeType = data.mimeType || data.type || "";
  const name = data.name || "";
  
  if (mimeType.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i.test(name)) return "image";
  if (mimeType.startsWith("video/") || /\.(mp4|webm|mov|avi|mkv)$/i.test(name)) return "video";
  if (mimeType.startsWith("audio/") || /\.(mp3|wav|ogg|flac|aac|m4a)$/i.test(name)) return "audio";
  if (mimeType.includes("pdf") || /\.(pdf|doc|docx|txt|xls|xlsx)$/i.test(name)) return "document";
  if (mimeType.includes("source") || data.url) return "source";
  return "unknown";
}

export function getAttachmentLabel(data: any): string {
  if (!data) return "Attachment";
  if (data.name) return data.name;
  if (data.title) return data.title;
  const category = getMediaCategory(data);
  const labels: Record<string, string> = {
    image: "Image",
    video: "Video",
    audio: "Audio",
    document: "Document",
    source: "Source",
    unknown: "File"
  };
  return labels[category] || "Attachment";
}

// Media Category Icons
const CategoryIcon = ({ category, className = "w-5 h-5" }: { category: string; className?: string }) => {
  switch (category) {
    case "image": return <ImageIcon className={className} />;
    case "video": return <VideoIcon className={className} />;
    case "audio": return <MusicIcon className={className} />;
    case "document": return <FileText className={className} />;
    case "source": return <LinkIcon className={className} />;
    default: return <FileIcon className={className} />;
  }
};

// Main Attachments Container
export function Attachments({ 
  variant = "inline", 
  children, 
  className = "" 
}: { 
  variant?: "grid" | "inline" | "list";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap gap-2 ${variant === "grid" ? "grid grid-cols-2 md:grid-cols-3" : ""} ${className}`}>
      {children}
    </div>
  );
}

// Individual Attachment
export function Attachment({ 
  data, 
  onRemove, 
  onPreview,
  variant = "inline",
  className = ""
}: { 
  data: any;
  onRemove?: () => void;
  onPreview?: () => void;
  variant?: "grid" | "inline" | "list";
  className?: string;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const category = getMediaCategory(data);
  const label = getAttachmentLabel(data);
  const isImage = category === "image";
  const previewUrl = data.url || data.previewUrl;
  const fileSize = data.size ? formatFileSize(data.size) : null;

  return (
    <div 
      className={`relative group ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {isImage && previewUrl ? (
        // Image Preview
        <div className={`relative overflow-hidden rounded-xl border border-card-border/50 bg-card ${variant === "grid" ? "aspect-square" : ""}`}>
          <img 
            src={previewUrl} 
            alt={label}
            className={`w-full h-full object-cover ${variant === "inline" ? "w-20 h-20" : "w-full h-full"}`}
          />
          {isHovered && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center gap-2">
              <button 
                onClick={onPreview}
                className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
              >
                <Eye className="w-4 h-4 text-white" />
              </button>
            </div>
          )}
        </div>
      ) : (
        // File Card
        <div className={`flex items-center gap-3 p-3 rounded-xl border border-card-border/50 bg-card hover:bg-muted/60 transition-colors ${variant === "inline" ? "w-auto" : "w-full"}`}>
          <div className="w-10 h-10 flex items-center justify-center text-primary">
            <CategoryIcon category={category} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white truncate">{label}</p>
            {fileSize && <p className="text-xs text-muted-foreground">{fileSize}</p>}
          </div>
        </div>
      )}

      {/* Action Buttons (hover) */}
      {(isHovered || showActions) && (
        <div className="absolute top-2 right-2 flex items-center gap-1 bg-black/80 rounded-lg p-1">
          {onPreview && (
            <button 
              onClick={onPreview}
              className="p-1.5 rounded-[10px] hover:bg-white/20 transition-colors"
              title="Preview"
            >
              <Eye className="w-3.5 h-3.5 text-white" />
            </button>
          )}
          {data.url && (
            <a 
              href={data.url} 
              target="_blank" 
              rel="noopener noreferrer"
              className="p-1.5 rounded hover:bg-white/20 transition-colors"
              title="Open"
            >
              <ExternalLink className="w-3.5 h-3.5 text-white" />
            </a>
          )}
          {onRemove && (
            <button 
              onClick={onRemove}
              className="p-1.5 rounded-[10px] hover:bg-red-500/80 transition-colors"
              title="Remove"
            >
              <Trash2 className="w-3.5 h-3.5 text-white" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Attachment Preview Modal
export function AttachmentPreview({ 
  data, 
  onClose 
}: { 
  data: any;
  onClose: () => void;
}) {
  const category = getMediaCategory(data);
  const label = getAttachmentLabel(data);
  const previewUrl = data.url || data.previewUrl;

  return (
    <div className="fixed inset-0 z-[500] bg-black/90 flex items-center justify-center p-4" onClick={onClose}>
      <button 
        onClick={onClose}
        className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
      >
        <X className="w-6 h-6 text-white" />
      </button>
      
      {category === "image" && previewUrl ? (
        <img 
          src={previewUrl} 
          alt={label}
          className="max-w-full max-h-[90vh] object-contain rounded-lg"
          onClick={(e) => e.stopPropagation()}
        />
      ) : category === "video" && previewUrl ? (
        <video 
          src={previewUrl}
          controls
          autoPlay
          className="max-w-full max-h-[90vh] rounded-lg"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <div className="text-center text-white">
          <CategoryIcon category={category} className="w-16 h-16 mx-auto mb-4" />
          <p className="text-lg font-medium">{label}</p>
        </div>
      )}
    </div>
  );
}

// Attachment Empty State
export function AttachmentEmpty({ 
  className = "" 
}: { 
  className?: string;
}) {
  return null;
}

// File Upload Input (Professional)
export function AttachmentUploader({ 
  onUpload,
  accept = "image/*,video/*,audio/*,.pdf,.doc,.docx,.txt",
  multiple = true,
  className = ""
}: {
  onUpload: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = useCallback((fileList: FileList | null) => {
    if (!fileList) return;
    const files = Array.from(fileList);
    onUpload(files);
  }, [onUpload]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div
      className={`relative ${className}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />
      
      <button
        onClick={() => inputRef.current?.click()}
        className={`p-2 rounded-full transition-all ${
          isDragging 
            ? "bg-primary text-primary-foreground scale-110" 
            : "bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground"
        }`}
      >
        <Paperclip className="w-4 h-4" />
      </button>
    </div>
  );
}

// Format file size
function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}
