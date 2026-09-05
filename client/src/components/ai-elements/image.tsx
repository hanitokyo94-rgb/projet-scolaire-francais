"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface ImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  base64?: string;
  mediaType?: string;
  uint8Array?: Uint8Array;
}

export function Image({
  base64,
  mediaType = "image/jpeg",
  src,
  className,
  alt = "AI Generated Image",
  ...props
}: ImageProps) {
  const imageSrc =
    src || (base64 ? `data:${mediaType};base64,${base64}` : "");

  return (
    <img
      src={imageSrc}
      alt={alt}
      className={cn("max-w-full overflow-hidden rounded-md object-contain", className)}
      {...props}
    />
  );
}

export default Image;
