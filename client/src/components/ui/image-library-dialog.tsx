import React from "react";
import { Loader2 } from "lucide-react";
import { Trash2 } from "@/components/ui/glass-icons";
import { ImageIcon } from "@/components/ui/glass-icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./dialog";
export function ImageLibraryDialog({
  isLibraryOpen,
  setIsLibraryOpen,
  loadingLibrary,
  libraryImages,
  handleSelectFromLibrary,
  handleDeleteFromLibrary,
  t,
}: any) {
  return (
    <Dialog open={isLibraryOpen} onOpenChange={setIsLibraryOpen}>
      {" "}
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        {" "}
        <DialogHeader>
          {" "}
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            {" "}
            <ImageIcon className="w-5 h-5 text-orange-500" />{" "}
            {t("server_image_library")}{" "}
          </DialogTitle>{" "}
        </DialogHeader>{" "}
        {loadingLibrary ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            {" "}
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />{" "}
            <p className="text-xs text-muted-foreground">
              {t("loading_images")}
            </p>{" "}
          </div>
        ) : libraryImages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
            {" "}
            <ImageIcon className="w-12 h-12 text-muted-foreground opacity-50" />{" "}
            <p className="text-sm font-semibold">
              {t("image_library_is_empty")}
            </p>{" "}
            <p className="text-xs text-muted-foreground max-w-sm">
              {" "}
              {t("upload_images_in_this")}{" "}
            </p>{" "}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 p-1">
            {" "}
            {libraryImages.map((img: any, idx: number) => (
              <div
                key={idx}
                className="group relative rounded-xl border overflow-hidden cursor-pointer bg-muted/30 aspect-square flex flex-col justify-between hover:border-orange-500/50 hover:shadow-md transition-all duration-200"
                onClick={() => handleSelectFromLibrary(img.url)}
              >
                {" "}
                <div className="w-full h-full relative overflow-hidden bg-black/5 dark:bg-white/5 flex items-center justify-center">
                  {" "}
                  <img
                    src={img.url}
                    alt={img.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />{" "}
                </div>{" "}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-between p-2">
                  {" "}
                  <div className="flex justify-end">
                    {" "}
                    <button
                      type="button"
                      onClick={(e) => handleDeleteFromLibrary(e, img.url)}
                      className="p-1.5 rounded-lg bg-red-500 hover:bg-red-600 text-white transition-all shadow-md"
                      title={t("delete_from_library")}
                    >
                      {" "}
                      <Trash2 className="w-3.5 h-3.5" />{" "}
                    </button>{" "}
                  </div>{" "}
                  <div className="min-w-0">
                    {" "}
                    <p
                      className="text-[10px] text-white font-medium truncate"
                      title={img.name}
                    >
                      {" "}
                      {img.name}{" "}
                    </p>{" "}
                    <p className="text-[8px] text-zinc-300 truncate">
                      {" "}
                      {img.category}{" "}
                    </p>{" "}
                  </div>{" "}
                </div>{" "}
              </div>
            ))}{" "}
          </div>
        )}{" "}
      </DialogContent>{" "}
    </Dialog>
  );
}
