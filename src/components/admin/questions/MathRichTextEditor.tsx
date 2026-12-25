
"use client";

import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Mathematics } from "@tiptap/extension-mathematics";
import Image from "@tiptap/extension-image";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import {
  Bold,
  Italic,
  Strikethrough,
  List,
  ListOrdered,
  Heading2,
  Sigma,
  Undo2,
  Redo2,
  X,
  Check,
  RotateCcw,
  Keyboard,
  Image as ImageIcon,
} from "lucide-react";

import "katex/dist/katex.min.css";
import "mathlive";

interface PendingImageSelection {
  id: string;
  previewUrl: string;
}

interface MathRichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: number;
  disabled?: boolean;
  onImageSelected?: (file: File) => PendingImageSelection;
}

interface MathFieldElement extends HTMLElement {
  value: string;
  mathVirtualKeyboardLayouts: (
    | "numeric"
    | "symbols"
    | "functions"
    | "greek"
    | "alphabetic"
  )[];
  executeCommand: (
    command: string | [string, ...unknown[]],
  ) => boolean;
}

type EquationMode = "inline" | "block";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const QuestionImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),

      mediaAssetId: {
        default: null,
        parseHTML: (element) =>
          element.getAttribute("data-media-asset-id"),
        renderHTML: (attributes) =>
          attributes.mediaAssetId
            ? {
                "data-media-asset-id": attributes.mediaAssetId,
              }
            : {},
      },

      pendingImageId: {
        default: null,
        parseHTML: (element) =>
          element.getAttribute("data-pending-image-id"),
        renderHTML: (attributes) =>
          attributes.pendingImageId
            ? {
                "data-pending-image-id": attributes.pendingImageId,
              }
            : {},
      },
    };
  },
});

const MATH_TEMPLATES = [
  // Basic structures
  { label: "Fraction", symbol: "a/b", template: "\\frac{}{}" },
  { label: "Mixed fraction", symbol: "1¾", template: "1\\frac{}{}" },
  { label: "Square root", symbol: "√x", template: "\\sqrt{}" },
  { label: "Cube root", symbol: "∛x", template: "\\sqrt[3]{}" },
  { label: "Nth root", symbol: "ⁿ√x", template: "\\sqrt[n]{}" },
  { label: "Power", symbol: "x²", template: "^{}" },
  { label: "Subscript", symbol: "x₂", template: "_{}" },
  { label: "Absolute value", symbol: "|x|", template: "\\left|\\right|" },
  { label: "Brackets", symbol: "( )", template: "\\left(\\right)" },
  { label: "Square brackets", symbol: "[ ]", template: "\\left[\\right]" },

  // Arithmetic
  { label: "Plus/minus", symbol: "±", template: "\\pm" },
  { label: "Minus/plus", symbol: "∓", template: "\\mp" },
  { label: "Times", symbol: "×", template: "\\times" },
  { label: "Divide", symbol: "÷", template: "\\div" },
  { label: "Dot product", symbol: "·", template: "\\cdot" },
  { label: "Infinity", symbol: "∞", template: "\\infty" },

  // Comparison and relationships
  { label: "Not equal", symbol: "≠", template: "\\ne" },
  { label: "Less than/equal", symbol: "≤", template: "\\le" },
  { label: "Greater than/equal", symbol: "≥", template: "\\ge" },
  { label: "Approximately", symbol: "≈", template: "\\approx" },
  { label: "Equivalent", symbol: "≡", template: "\\equiv" },
  { label: "Proportional", symbol: "∝", template: "\\propto" },
  { label: "Similar", symbol: "∼", template: "\\sim" },
  { label: "Congruent", symbol: "≅", template: "\\cong" },
  { label: "Much less", symbol: "≪", template: "\\ll" },
  { label: "Much greater", symbol: "≫", template: "\\gg" },

  // Greek letters
  { label: "Pi", symbol: "π", template: "\\pi" },
  { label: "Theta", symbol: "θ", template: "\\theta" },
  { label: "Alpha", symbol: "α", template: "\\alpha" },
  { label: "Beta", symbol: "β", template: "\\beta" },
  { label: "Gamma", symbol: "γ", template: "\\gamma" },
  { label: "Delta", symbol: "Δ", template: "\\Delta" },
  { label: "Lambda", symbol: "λ", template: "\\lambda" },
  { label: "Mu", symbol: "μ", template: "\\mu" },
  { label: "Sigma", symbol: "σ", template: "\\sigma" },
  { label: "Omega", symbol: "ω", template: "\\omega" },
  { label: "Phi", symbol: "φ", template: "\\phi" },

  // Geometry
  { label: "Angle", symbol: "∠", template: "\\angle" },
  { label: "Degree", symbol: "°", template: "^{\\circ}" },
  { label: "Parallel", symbol: "∥", template: "\\parallel" },
  { label: "Perpendicular", symbol: "⊥", template: "\\perp" },
  { label: "Triangle", symbol: "△", template: "\\triangle" },
  { label: "Therefore", symbol: "∴", template: "\\therefore" },
  { label: "Because", symbol: "∵", template: "\\because" },

  // Sets and logic
  { label: "Element of", symbol: "∈", template: "\\in" },
  { label: "Not element", symbol: "∉", template: "\\notin" },
  { label: "Subset", symbol: "⊂", template: "\\subset" },
  { label: "Subset/equal", symbol: "⊆", template: "\\subseteq" },
  { label: "Superset", symbol: "⊃", template: "\\supset" },
  { label: "Union", symbol: "∪", template: "\\cup" },
  { label: "Intersection", symbol: "∩", template: "\\cap" },
  { label: "Empty set", symbol: "∅", template: "\\emptyset" },
  { label: "For all", symbol: "∀", template: "\\forall" },
  { label: "There exists", symbol: "∃", template: "\\exists" },
  { label: "Not", symbol: "¬", template: "\\neg" },
  { label: "Logical and", symbol: "∧", template: "\\land" },
  { label: "Logical or", symbol: "∨", template: "\\lor" },

  // Calculus and advanced mathematics
  { label: "Summation", symbol: "∑", template: "\\sum_{}^{}" },
  { label: "Product", symbol: "∏", template: "\\prod_{}^{}" },
  { label: "Integral", symbol: "∫", template: "\\int_{}^{}" },
  { label: "Double integral", symbol: "∬", template: "\\iint" },
  { label: "Partial derivative", symbol: "∂", template: "\\partial" },
  { label: "Nabla", symbol: "∇", template: "\\nabla" },
  { label: "Limit", symbol: "lim", template: "\\lim_{x\\to 0}" },
  { label: "Prime", symbol: "f′", template: "^{\\prime}" },

  // Other useful symbols
  { label: "Comma", symbol: ",", template: "," },
  { label: "Semicolon", symbol: ";", template: ";" },
  { label: "Percent", symbol: "%", template: "\\%" },
  { label: "Not", symbol: "̸", template: "\\not" },
  { label: "Overline", symbol: "x̅", template: "\\overline{}" },
  { label: "Vector", symbol: "v⃗", template: "\\vec{}" },
  {
    label: "Matrix",
    symbol: "[ ]",
    template: "\\begin{pmatrix} & \\\\ & \\end{pmatrix}",
  },
] as const;

export default function MathRichTextEditor({
  value,
  onChange,
  placeholder = "Enter your content...",
  minHeight = 150,
  disabled = false,
  onImageSelected,
}: MathRichTextEditorProps) {
  const onChangeRef = useRef(onChange);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const mathFieldContainerRef = useRef<HTMLDivElement>(null);
  const mathFieldRef = useRef<MathFieldElement | null>(null);

  const [isMathDialogOpen, setIsMathDialogOpen] = useState(false);
  const [equationMode, setEquationMode] =
    useState<EquationMode>("inline");
  const [imageError, setImageError] = useState("");

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor(
    {
      immediatelyRender: false,
      editable: !disabled,
      extensions: [
        StarterKit,
        Subscript,
        Superscript,
        QuestionImage.configure({
          inline: true,
          allowBase64: false,
          HTMLAttributes: {
            class:
              "my-2 inline-block max-w-full rounded-lg object-contain",
          },
        }),
        Mathematics.configure({
          katexOptions: {
            throwOnError: false,
          },
        }),
      ],
      content: value || "",
      onUpdate: ({ editor: currentEditor }) => {
        onChangeRef.current(currentEditor.getHTML());
      },
      editorProps: {
        attributes: {
          class:
            "prose prose-sm max-w-none px-4 py-3 text-slate-800 outline-none focus:outline-none [&_p]:my-2 [&_ul]:my-2 [&_ol]:my-2 [&_li]:my-1 [&_h2]:text-lg [&_h2]:font-semibold [&_blockquote]:border-l-4 [&_blockquote]:border-blue-300 [&_blockquote]:pl-4 [&_.tiptap-mathematics-render]:cursor-pointer",
          "aria-label": placeholder,
        },
      },
    },
    [],
  );

  // Synchronize external form values with the editor.
  useEffect(() => {
    if (!editor) return;

    const normalizedValue = value?.trim() ? value : "<p></p>";

    if (editor.getHTML() !== normalizedValue) {
      editor.commands.setContent(normalizedValue, {
        emitUpdate: false,
      });
    }
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  // Create and configure MathLive while the equation dialog is open.
  useEffect(() => {
    if (!isMathDialogOpen || !mathFieldContainerRef.current) {
      return;
    }

    const mathField = document.createElement(
      "math-field",
    ) as MathFieldElement;

    mathField.setAttribute(
      "aria-label",
      "Enter a mathematical expression",
    );

    mathField.setAttribute(
      "math-virtual-keyboard-policy",
      "manual",
    );

    mathField.mathVirtualKeyboardLayouts = [
      "numeric",
      "symbols",
      "functions",
      "greek",
      "alphabetic",
    ];

    mathField.setAttribute("smart-fence", "");

    mathField.style.display = "block";
    mathField.style.width = "100%";
    mathField.style.minHeight = "76px";
    mathField.style.padding = "16px";
    mathField.style.fontSize = "1.4rem";
    mathField.style.border = "1px solid #cbd5e1";
    mathField.style.borderRadius = "10px";
    mathField.style.background = "#ffffff";

    mathField.value = "";

    mathFieldContainerRef.current.replaceChildren(mathField);
    mathFieldRef.current = mathField;

    mathField.focus();

    return () => {
      mathField.remove();
      mathFieldRef.current = null;
    };
  }, [isMathDialogOpen]);

  if (!editor) {
    return (
      <div
        className="animate-pulse rounded-lg border border-slate-200 bg-slate-50"
        style={{ minHeight }}
      />
    );
  }

  const toolbarButtonClass = (
    active = false,
    disabledButton = false,
  ) =>
    `inline-flex h-9 min-w-9 items-center justify-center rounded-md border px-2 transition ${
      active
        ? "border-blue-300 bg-blue-50 text-blue-700"
        : "border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-100"
    } ${
      disabledButton
        ? "cursor-not-allowed opacity-40"
        : "cursor-pointer"
    }`;

  function openEquationEditor(mode: EquationMode) {
    if (disabled) return;

    setEquationMode(mode);
    setIsMathDialogOpen(true);
  }

  function insertEquation() {
    const latex = mathFieldRef.current?.value.trim();

    if (!latex || !editor) return;

    if (equationMode === "inline") {
      editor.chain().focus().insertInlineMath({ latex }).run();
    } else {
      editor.chain().focus().insertBlockMath({ latex }).run();
    }

    setIsMathDialogOpen(false);
  }

  function insertMathTemplate(template: string) {
    const mathField = mathFieldRef.current;

    if (!mathField) return;

    mathField.focus();
    mathField.executeCommand(["insert", template]);
  }

  function toggleMathKeyboard() {
    const mathField = mathFieldRef.current;

    if (!mathField) return;

    mathField.focus();
    mathField.executeCommand("toggleVirtualKeyboard");
  }

  function closeEquationEditor() {
    setIsMathDialogOpen(false);
  }

  function handleImageSelection(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    // Allow selecting the same file again later.
    event.target.value = "";

    if (!file || !editor || !onImageSelected) return;

    setImageError("");

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setImageError(
        "Choose a JPEG, PNG, WebP or GIF image.",
      );
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setImageError("Images must not exceed 10 MB.");
      return;
    }

    try {
      const pendingImage = onImageSelected(file);

      if (
        !pendingImage.id ||
        !pendingImage.previewUrl
      ) {
        throw new Error("Unable to prepare the selected image.");
      }

      editor
        .chain()
        .focus()
        .insertContent({
          type: "image",
          attrs: {
            src: pendingImage.previewUrl,
            alt: file.name,
            title: file.name,
            pendingImageId: pendingImage.id,
          },
        })
        .run();
    } catch (err) {
      setImageError(
        err instanceof Error
          ? err.message
          : "Unable to insert this image.",
      );
    }
  }

  return (
    <>
      <div
        className={`overflow-hidden rounded-lg border border-slate-200 bg-white transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 ${
          disabled ? "bg-slate-50 opacity-70" : ""
        }`}
      >
        {/* Formatting toolbar */}
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2">
          <button
            type="button"
            title="Bold"
            aria-label="Bold"
            disabled={disabled || !editor.can().toggleBold()}
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={toolbarButtonClass(
              editor.isActive("bold"),
              disabled || !editor.can().toggleBold(),
            )}
          >
            <Bold size={17} />
          </button>

          <button
            type="button"
            title="Italic"
            aria-label="Italic"
            disabled={disabled || !editor.can().toggleItalic()}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={toolbarButtonClass(
              editor.isActive("italic"),
              disabled || !editor.can().toggleItalic(),
            )}
          >
            <Italic size={17} />
          </button>

          <button
            type="button"
            title="Strikethrough"
            aria-label="Strikethrough"
            disabled={disabled || !editor.can().toggleStrike()}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            className={toolbarButtonClass(
              editor.isActive("strike"),
              disabled || !editor.can().toggleStrike(),
            )}
          >
            <Strikethrough size={17} />
          </button>

          <span className="mx-1 h-6 w-px bg-slate-200" />

          <button
            type="button"
            title="Subscript"
            aria-label="Subscript"
            disabled={disabled || !editor.can().toggleSubscript()}
            onClick={() => editor.chain().focus().toggleSubscript().run()}
            className={toolbarButtonClass(
              editor.isActive("subscript"),
              disabled || !editor.can().toggleSubscript(),
            )}
          >
            <span className="text-sm font-semibold">
              x<sub>2</sub>
            </span>
          </button>

          <button
            type="button"
            title="Superscript"
            aria-label="Superscript"
            disabled={disabled || !editor.can().toggleSuperscript()}
            onClick={() => editor.chain().focus().toggleSuperscript().run()}
            className={toolbarButtonClass(
              editor.isActive("superscript"),
              disabled || !editor.can().toggleSuperscript(),
            )}
          >
            <span className="text-sm font-semibold">
              x<sup>2</sup>
            </span>
          </button>

          <span className="mx-1 h-6 w-px bg-slate-200" />

          <button
            type="button"
            title="Heading"
            aria-label="Heading"
            disabled={
              disabled || !editor.can().toggleHeading({ level: 2 })
            }
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
            className={toolbarButtonClass(
              editor.isActive("heading", { level: 2 }),
              disabled || !editor.can().toggleHeading({ level: 2 }),
            )}
          >
            <Heading2 size={17} />
          </button>

          <button
            type="button"
            title="Bullet list"
            aria-label="Bullet list"
            disabled={disabled || !editor.can().toggleBulletList()}
            onClick={() =>
              editor.chain().focus().toggleBulletList().run()
            }
            className={toolbarButtonClass(
              editor.isActive("bulletList"),
              disabled || !editor.can().toggleBulletList(),
            )}
          >
            <List size={17} />
          </button>

          <button
            type="button"
            title="Numbered list"
            aria-label="Numbered list"
            disabled={disabled || !editor.can().toggleOrderedList()}
            onClick={() =>
              editor.chain().focus().toggleOrderedList().run()
            }
            className={toolbarButtonClass(
              editor.isActive("orderedList"),
              disabled || !editor.can().toggleOrderedList(),
            )}
          >
            <ListOrdered size={17} />
          </button>

          <span className="mx-1 h-6 w-px bg-slate-200" />

          <button
            type="button"
            title="Insert inline equation"
            aria-label="Insert inline equation"
            disabled={disabled}
            onClick={() => openEquationEditor("inline")}
            className={toolbarButtonClass(false, disabled)}
          >
            <Sigma size={19} />
            <span className="ml-1 text-xs">Inline</span>
          </button>

          <button
            type="button"
            title="Insert block equation"
            aria-label="Insert block equation"
            disabled={disabled}
            onClick={() => openEquationEditor("block")}
            className={toolbarButtonClass(false, disabled)}
          >
            <Sigma size={19} />
            <span className="ml-1 text-xs">Block</span>
          </button>

          {onImageSelected && (
            <>
              <span className="mx-1 h-6 w-px bg-slate-200" />

              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={disabled}
                onChange={handleImageSelection}
                className="hidden"
                aria-label="Choose an image"
              />

              <button
                type="button"
                title="Insert image"
                aria-label="Insert image"
                disabled={disabled}
                onClick={() => imageInputRef.current?.click()}
                className={toolbarButtonClass(false, disabled)}
              >
                <ImageIcon size={17} />
                <span className="ml-1 text-xs">Image</span>
              </button>
            </>
          )}

          <span className="mx-1 h-6 w-px bg-slate-200" />

          <button
            type="button"
            title="Undo"
            aria-label="Undo"
            disabled={disabled || !editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
            className={toolbarButtonClass(
              false,
              disabled || !editor.can().undo(),
            )}
          >
            <Undo2 size={17} />
          </button>

          <button
            type="button"
            title="Redo"
            aria-label="Redo"
            disabled={disabled || !editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
            className={toolbarButtonClass(
              false,
              disabled || !editor.can().redo(),
            )}
          >
            <Redo2 size={17} />
          </button>
        </div>

        {/* Main editor */}
        <EditorContent
          editor={editor}
          className="math-rich-text-editor"
          style={{ minHeight }}
        />

        {imageError && (
          <p
            role="alert"
            className="border-t border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {imageError}
          </p>
        )}

        <div className="border-t border-slate-100 bg-slate-50 px-3 py-2">
          <p className="text-xs text-slate-500">
            Format your text using the toolbar. Use the equation
            buttons to build mathematical expressions visually.
            {onImageSelected
              ? " Use Image to insert a picture at the cursor."
              : ""}
          </p>
        </div>
      </div>

      {/* MathLive equation dialog */}
      {isMathDialogOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeEquationEditor();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              closeEquationEditor();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="math-equation-title"
            className="my-auto w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5">
              <div>
                <h2
                  id="math-equation-title"
                  className="font-semibold text-slate-900"
                >
                  Insert mathematical expression
                </h2>

                <p className="mt-0.5 text-xs text-slate-500">
                  Build your equation using the visual keyboard and
                  mathematical symbols.
                </p>
              </div>

              <button
                type="button"
                onClick={closeEquationEditor}
                aria-label="Close equation editor"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X size={19} />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-5 overflow-y-auto p-4 sm:p-5">
              {/* MathLive input */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Your equation
                </label>

                <div
                  ref={mathFieldContainerRef}
                  className="min-h-[76px] rounded-lg"
                />
              </div>

              {/* Full mathematical keyboard */}
              <button
                type="button"
                onClick={toggleMathKeyboard}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800 transition hover:bg-blue-100"
              >
                <Keyboard size={18} />
                Open / close full mathematical keyboard
              </button>

              <p className="text-xs text-slate-500">
                The full keyboard contains numeric, mathematical,
                Greek, function and alphabetic layouts.
              </p>

              {/* Quick insertion controls */}
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-700">
                    Quick insert
                  </p>

                  <span className="text-xs text-slate-400">
                    Tap a symbol or structure to insert it
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                  {MATH_TEMPLATES.map((item, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() =>
                        insertMathTemplate(item.template)
                      }
                      className="flex min-h-[66px] flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white p-2 transition hover:border-blue-300 hover:bg-blue-50"
                    >
                      <span className="text-xl font-medium text-slate-800">
                        {item.symbol}
                      </span>

                      <span className="text-center text-xs text-slate-500">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-blue-50 px-3 py-2.5">
                <p className="text-xs leading-relaxed text-blue-800">
                  <strong>Tip:</strong> Tap inside the equation field
                  to edit your expression. Use the full mathematical
                  keyboard for additional symbols and structures.
                  You can also use your device keyboard.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
              <button
                type="button"
                onClick={() => {
                  mathFieldRef.current?.executeCommand("delete-all");
                  mathFieldRef.current?.focus();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw size={15} />
                Clear
              </button>

              <button
                type="button"
                onClick={closeEquationEditor}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={insertEquation}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Check size={16} />
                Insert equation
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
