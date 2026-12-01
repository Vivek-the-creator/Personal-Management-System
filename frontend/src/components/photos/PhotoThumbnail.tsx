import { ImageOff } from "lucide-react";
import { usePhotoUrl } from "@/hooks/usePhotos";
import { cn } from "@/lib/utils";

interface PhotoThumbnailProps {
  photoId: string;
  alt: string;
  srcOverride?: string;
  className?: string;
  imgClassName?: string;
}

export function PhotoThumbnail({
  photoId,
  alt,
  srcOverride,
  className,
  imgClassName,
}: PhotoThumbnailProps) {
  const { url, isLoading, hasError } = usePhotoUrl(
    srcOverride ? undefined : photoId,
    "thumbnail"
  );
  const src = srcOverride ?? url;

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-muted/60",
        className
      )}
    >
      {!src && isLoading && (
        <div className="h-full w-full animate-pulse bg-muted" aria-hidden="true" />
      )}
      {!src && !isLoading && hasError && (
        <div className="grid h-full w-full place-items-center text-muted-foreground">
          <ImageOff className="h-3.5 w-3.5" />
        </div>
      )}
      {src && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={cn("h-full w-full object-cover", imgClassName)}
        />
      )}
    </div>
  );
}
