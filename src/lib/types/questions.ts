export type MediaLinkInput = {
  id: string;
  position: number;
  altText: string | null;
  caption: string | null;
  mediaAsset: {
    id: string;
    originalFileName: string | null;
    mimeType: string;
    width: number | null;
    height: number | null;
  } | null;
};