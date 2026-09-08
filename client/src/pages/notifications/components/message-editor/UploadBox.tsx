import { X } from "lucide-react";
import { Upload } from "@/components/ui/glass-icons";
export function UploadBox({
  image,
  label,
  onUpload,
  onClear,
  mutedColor,
  borderColor,
  inputBg,
}: {
  image?: string;
  label: string;
  onUpload: () => void;
  onClear: () => void;
  mutedColor: string;
  borderColor: string;
  inputBg: string;
}) {
  return (
    <div
      className="relative rounded-xl overflow-hidden flex items-center justify-center"
      style={{
        aspectRatio: "1",
        background: image ? `url(${image}) center/cover no-repeat` : inputBg,
        border: `1px solid ${borderColor}`,
      }}
    >
      {" "}
      {image ? (
        <>
          {" "}
          <button
            type="button"
            onClick={onClear}
            className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center z-10"
            style={{ background: "rgba(0,0,0,0.6)" }}
          >
            {" "}
            <X className="w-3 h-3 text-white" />{" "}
          </button>{" "}
          <div
            className="absolute bottom-0 left-0 right-0 text-[9px] text-center py-1 font-medium truncate px-1"
            style={{ background: "rgba(0,0,0,0.6)", color: "#fff" }}
          >
            {" "}
            {label}{" "}
          </div>{" "}
        </>
      ) : (
        <button
          type="button"
          onClick={onUpload}
          className="w-full h-full flex flex-col items-center justify-center gap-1"
        >
          {" "}
          <Upload className="w-4 h-4" style={{ color: mutedColor }} />{" "}
          <span
            className="text-[9px] font-medium"
            style={{ color: mutedColor }}
          >
            {label}
          </span>{" "}
        </button>
      )}{" "}
    </div>
  );
}
