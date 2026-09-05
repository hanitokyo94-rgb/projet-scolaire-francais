import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Send, Paperclip, Sparkles, Mic, Globe, ChevronDown, 
  MoreHorizontal, Image, X, FileIcon, ImageIcon, VideoIcon, MusicIcon
} from "lucide-react";

// Types
interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  url?: string;
}

interface AIPromptInputProps {
  onSubmit: (message: string, attachments?: Attachment[]) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

// Media Category
function getMediaCategory(data: { mimeType?: string; name?: string }): "image" | "video" | "audio" | "document" | "unknown" {
  const mimeType = data.mimeType || "";
  const name = data.name || "";
  
  if (mimeType.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp)$/i.test(name)) return "image";
  if (mimeType.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(name)) return "video";
  if (mimeType.startsWith("audio/") || /\.(mp3|wav|ogg)$/i.test(name)) return "audio";
  return "document";
}

// Category Icon
const CategoryIcon = ({ category, size = 16 }: { category: string; size?: number }) => {
  switch (category) {
    case "image": return <ImageIcon size={size} />;
    case "video": return <VideoIcon size={size} />;
    case "audio": return <MusicIcon size={size} />;
    default: return <FileIcon size={size} />;
  }
};

// Format File Size
function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

// Attachment Preview Component
function AttachmentPreviewItem({ attachment, onRemove }: { attachment: Attachment; onRemove: () => void }) {
  const category = getMediaCategory(attachment);
  const isImage = category === "image";

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="relative group"
    >
      {isImage && attachment.url ? (
        <div className="w-20 h-20 rounded-xl overflow-hidden border border-card-border/50 bg-card">
          <img 
            src={attachment.url} 
            alt={attachment.name}
            className="w-full h-full object-cover"
          />
          <button
            onClick={onRemove}
            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <X size={10} className="text-white" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-card-border/50 bg-card hover:bg-muted/60 transition-colors">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <CategoryIcon category={category} size={14} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-foreground truncate max-w-[100px]">{attachment.name}</p>
            <p className="text-[10px] text-muted-foreground">{formatFileSize(attachment.size)}</p>
          </div>
          <button
            onClick={onRemove}
            className="p-1 rounded-full hover:bg-primary/20 transition-colors"
          >
            <X size={12} className="text-muted-foreground" />
          </button>
        </div>
      )}
    </motion.div>
  );
}

// Model Selector Component
function ModelSelector({ 
  value, 
  onChange 
}: { 
  value: string; 
  onChange: (value: string) => void 
}) {
  const [isOpen, setIsOpen] = useState(false);
  const models = [
    { id: "gpt-4o", name: "GPT-4o", provider: "OpenAI" },
    { id: "claude-opus-4", name: "Claude 4 Opus", provider: "Anthropic" },
    { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", provider: "Google" },
  ];

  const selected = models.find(m => m.id === value);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-card border border-card-border/50 hover:bg-muted/60 transition-colors text-xs text-foreground"
      >
        <Sparkles size={12} className="text-primary" />
        <span>{selected?.name || "Select Model"}</span>
        <ChevronDown size={12} className={`text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-[400]" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-full left-0 mb-2 w-64 bg-popover border border-card-border/50 rounded-2xl shadow-2xl overflow-hidden z-[500]"
            >
              <div className="p-2 border-b border-card-border/40">
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-2">
                  Select Model
                </p>
              </div>
              <div className="p-1 max-h-60 overflow-y-auto">
                {models.map(model => (
                  <button
                    key={model.id}
                    onClick={() => {
                      onChange(model.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                      value === model.id 
                        ? "bg-primary/10 text-primary" 
                        : "text-foreground hover:bg-muted/60"
                    }`}
                  >
                    <Sparkles size={14} className={value === model.id ? "text-primary" : "text-muted-foreground"} />
                    <div className="text-left">
                      <p className="text-sm font-medium">{model.name}</p>
                      <p className="text-[10px] text-muted-foreground">{model.provider}</p>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// Action Menu Component
function ActionMenu({ onAddFile, onAddImage }: { onAddFile: () => void; onAddImage: () => void }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-full hover:bg-muted/60 transition-colors text-muted-foreground hover:text-foreground"
      >
        <MoreHorizontal size={18} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-[400]" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-full left-0 mb-2 w-48 bg-popover border border-card-border/50 rounded-2xl shadow-2xl overflow-hidden z-[500]"
            >
              <div className="p-1">
                <button
                  onClick={() => {
                    onAddFile();
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-foreground hover:bg-muted/60 transition-colors"
                >
                  <Paperclip size={14} />
                  <span className="text-sm">Add File</span>
                </button>
                <button
                  onClick={() => {
                    onAddImage();
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-foreground hover:bg-muted/60 transition-colors"
                >
                  <Image size={14} />
                  <span className="text-sm">Add Image</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// Main Component
export function AIPromptInput({
  onSubmit,
  placeholder = "Ask AI anything...",
  disabled = false,
  className = ""
}: AIPromptInputProps) {
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [model, setModel] = useState("gpt-4o");
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = () => {
    if ((value.trim() || attachments.length > 0) && !disabled) {
      onSubmit(value.trim(), attachments.length > 0 ? attachments : undefined);
      setValue("");
      setAttachments([]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const addFile = useCallback((file: File) => {
    const newAttachment: Attachment = {
      id: `file-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: file.name,
      mimeType: file.type,
      size: file.size,
      url: URL.createObjectURL(file),
    };
    setAttachments(prev => [...prev, newAttachment]);
  }, []);

  const removeAttachment = useCallback((id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      Array.from(files).forEach(addFile);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  useEffect(() => {
    if (isFocused) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isFocused]);

  return (
    <div className={`relative ${className}`}>
      {/* Attachments Preview */}
      <AnimatePresence>
        {attachments.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3 flex flex-wrap gap-2"
          >
            {attachments.map(attachment => (
              <AttachmentPreviewItem
                key={attachment.id}
                attachment={attachment}
                onRemove={() => removeAttachment(attachment.id)}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input Container - Minimal */}
      <div className="relative">
        <div className={`flex items-end gap-2 bg-card border rounded-2xl px-3 py-2.5 transition-all duration-200 ${
          isFocused 
            ? "border-card-border" 
            : "border-card-border/50"
        }`}>
          {/* Textarea */}
          <textarea
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={placeholder}
            rows={1}
            disabled={disabled}
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/70 resize-none outline-none min-h-[20px] max-h-[100px] disabled:opacity-50"
            style={{ lineHeight: "1.4" }}
          />

          {/* Actions - Minimal */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 rounded-lg hover:bg-muted/60 transition-colors text-muted-foreground/70 hover:text-muted-foreground"
              disabled={disabled}
            >
              <Paperclip size={16} />
            </button>
            <button
              onClick={handleSubmit}
              disabled={(!value.trim() && attachments.length === 0) || disabled}
              className="p-1.5 rounded-lg bg-muted text-muted-foreground disabled:opacity-30 disabled:cursor-not-allowed hover:bg-primary hover:text-primary-foreground transition-all"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
        multiple
        onChange={handleFileSelect}
        className="hidden"
      />
    </div>
  );
}

export default AIPromptInput;
