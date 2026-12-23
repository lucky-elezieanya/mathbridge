
"use client";

import { useEffect, useRef } from "react";
import DOMPurify from "dompurify";
import katex from "katex";
import "katex/dist/katex.min.css";

interface RichContentProps {
  content: string | null | undefined;
  className?: string;
}

export default function RichContent({
  content,
  className = "",
}: RichContentProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    if (!content) {
      container.replaceChildren();
      return;
    }

    const sanitizedHtml = DOMPurify.sanitize(content, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ["data-type", "data-latex"],
    });

    container.innerHTML = sanitizedHtml;

    const mathNodes = container.querySelectorAll<HTMLElement>(
      [
        '[data-type="inline-math"]',
        '[data-type="block-math"]',
        '[data-type="inlineMath"]',
        '[data-type="blockMath"]',
      ].join(","),
    );

    mathNodes.forEach((node) => {
      const latex = node.getAttribute("data-latex");

      if (!latex) return;

      const type = node.getAttribute("data-type") ?? "";
      const displayMode = type.toLowerCase().includes("block");

      try {
        katex.render(latex, node, {
          displayMode,
          throwOnError: false,
          strict: "ignore",
          output: "html",
        });
      } catch {
        node.textContent = latex;
      }
    });

    return () => {
      container.replaceChildren();
    };
  }, [content]);

  return (
    <div
      ref={containerRef}
      className={`rich-content min-w-0 max-w-full break-words [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_h1]:my-3 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:my-3 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:my-2 [&_h3]:text-lg [&_h3]:font-semibold [&_strong]:font-bold [&_em]:italic [&_s]:line-through [&_sub]:align-sub [&_sub]:text-xs [&_sup]:align-super [&_sup]:text-xs [&_.katex-display]:my-4 [&_.katex-display]:overflow-x-auto ${className}`}
    />
  );
}
