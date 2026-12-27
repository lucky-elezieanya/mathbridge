"use client";

import Image from "next/image";

type AttemptMedia = {
  id: string;
  url: string;
  originalFileName: string | null;
  mimeType: string;
  width: number | null;
  height: number | null;
  position: number;
  altText: string | null;
  caption: string | null;
};

export function QuestionMedia({
  media,
  content,
}: {
  media: AttemptMedia[];
  content?: string;
}) {
  if (!media.length) return null;

  // Extract media asset IDs already displayed by RichContent.
  const inlineMediaIds = new Set(
    Array.from(
      content?.matchAll(
        /data-media-asset-id=["']([^"']+)["']/g,
      ) ?? [],
    ).map((match) => match[1]),
  );

  // Avoid displaying an attachment again if it is already inline.
  const uniqueMedia = media.filter(
    (item) => !inlineMediaIds.has(item.id),
  );

  if (!uniqueMedia.length) return null;

  return (
    <div className="mt-5 space-y-4">
      {uniqueMedia.map((item) => (
        <figure
          key={item.id}
          className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
        >
          <div className="flex justify-center p-3 sm:p-4">
            <Image
              src={item.url}
              alt={
                item.altText ||
                item.originalFileName ||
                "Question illustration"
              }
              loading="lazy"
              unoptimized
              className="h-auto max-h-[280px] max-w-full rounded-lg object-contain"
            />
          </div>

          {item.caption && (
            <figcaption className="border-t border-slate-200 px-4 py-2 text-center text-sm text-slate-500">
              {item.caption}
            </figcaption>
          )}
        </figure>
      ))}
    </div>
  );
}
