
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  Save,
  Trash2,
  X,
} from "lucide-react";

import MathRichTextEditor from "@/components/admin/questions/MathRichTextEditor";
import Image from "next/image";

type Difficulty = "beginner" | "intermediate" | "advanced";

interface Subject {
  id: string;
  name: string;
  code: string;
}

interface Topic {
  id: string;
  name: string;
  slug: string;
  subjectId: string;
  parentTopicId: string | null;
  sortOrder: number;
}

interface ClassLevel {
  id: string;
  name: string;
  code: string;
  sortOrder: number;
}

interface ExamBody {
  id: string;
  name: string;
  code: string;
}

interface CurriculumTopic {
  id: string;
  topicId: string;
  topicName: string;
  classLevelId: string;
  classLevelName: string;
  examBodyId: string;
  examBodyName: string;
  sequence: number;
  isCore: boolean;
}

interface FormOptions {
  subjects: Subject[];
  topics: Topic[];
  classLevels: ClassLevel[];
  examBodies: ExamBody[];
  curriculumTopics: CurriculumTopic[];
}

interface FormOptionsResponse extends Partial<FormOptions> {
  message?: string;
}

interface ExistingMedia {
  id: string;
  mediaAssetId: string;
  position: number;
  altText: string | null;
  caption: string | null;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  width: number | null;
  height: number | null;
}

interface QuestionOption {
  id?: string;
  label: string;
  isCorrect: boolean;
  position?: number;
  media?: ExistingMedia[];
}

interface ExistingQuestion {
  id: string;
  prompt: string;
  explanation: string | null;
  difficulty: Difficulty;
  status: string;
  marks: number;
  topicId: string;
  topicName: string;
  sourceLabel: string | null;
  sourceYear: number | null;
  sourceReference: string | null;
  options: QuestionOption[];
  media: ExistingMedia[];
  curriculumTopicIds: string[];
}

interface ExistingQuestionResponse {
  question?: ExistingQuestion;
  message?: string;
}

interface PendingImage {
  id: string;
  file: File;
  previewUrl: string;
  category: "prompt" | "explanation" | "option" | "attachment";
  optionIndex?: number;
}

interface CreatedQuestionOption {
  id: string;
  position: number;
}

interface SaveQuestionResponse {
  message?: string;
  id?: string;
  question?: {
    id: string;
    prompt?: string;
    status?: string;
    options?: CreatedQuestionOption[];
  };
}

interface UploadedMedia {
  id: string;
  mediaRelationId: string;
  target: "question" | "option";
  optionId?: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  position: number;
}

interface UploadResponse {
  message?: string;
  media?: UploadedMedia[];
}

const initialOptions: QuestionOption[] = [
  { label: "", isCorrect: true },
  { label: "", isCorrect: false },
  { label: "", isCorrect: false },
  { label: "", isCorrect: false },
];

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

function isEditorContentEmpty(value: string): boolean {
  if (!value.trim()) {
    return true;
  }

  const withMathPlaceholders = value.replace(
    /<[^>]*data-latex=(["'])(.*?)\1[^>]*>/gi,
    (_match, _quote: string, latex: string) =>
      latex.trim() ? " MATHEMATICAL_CONTENT " : "",
  );

  const visibleText = withMathPlaceholders
    .replace(/<img\b[^>]*>/gi, " IMAGE_CONTENT ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/[\u00a0\u200b\u200c\u200d\uFEFF]/g, " ")
    .trim();

  return visibleText.length === 0;
}

/**
 * Remove temporary browser URLs before the first save.
 * The pending-image ID is retained so it can be replaced
 * with a permanent media URL after uploading.
 */
function stripPendingImageSources(value: string): string {
  if (!value || typeof DOMParser === "undefined") {
    return value;
  }

  const document = new DOMParser().parseFromString(value, "text/html");

  document
    .querySelectorAll("img[data-pending-image-id]")
    .forEach((image) => {
      image.removeAttribute("src");
    });

  return document.body.innerHTML;
}

/**
 * Replace pending image references with permanent authenticated
 * media URLs after successful upload.
 */
function replacePendingImageReferences(
  value: string,
  mediaIds: Map<string, string>,
): string {
  if (!value || mediaIds.size === 0 || typeof DOMParser === "undefined") {
    return value;
  }

  const document = new DOMParser().parseFromString(value, "text/html");

  document
    .querySelectorAll<HTMLImageElement>("img[data-pending-image-id]")
    .forEach((image) => {
      const pendingId = image.getAttribute("data-pending-image-id");

      if (!pendingId) return;

      const mediaAssetId = mediaIds.get(pendingId);

      if (!mediaAssetId) return;

      image.setAttribute(
        "src",
        `/api/admin/questions/media/${encodeURIComponent(mediaAssetId)}`,
      );

      image.setAttribute("data-media-asset-id", mediaAssetId);
      image.removeAttribute("data-pending-image-id");
    });

  return document.body.innerHTML;
}

function createUploadBatches(images: PendingImage[]): PendingImage[][] {
  const batches: PendingImage[][] = [];
  let currentBatch: PendingImage[] = [];
  let currentSize = 0;

  for (const image of images) {
    if (
      currentBatch.length >= 10 ||
      currentSize + image.file.size > 50 * 1024 * 1024
    ) {
      batches.push(currentBatch);
      currentBatch = [];
      currentSize = 0;
    }

    currentBatch.push(image);
    currentSize += image.file.size;
  }

  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }

  return batches;
}

interface QuestionFormProps {
  questionId?: string;
}

export default function QuestionForm({
  questionId,
}: QuestionFormProps) {
  const isEditing = Boolean(questionId);

  const [formData, setFormData] = useState<FormOptions | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loadingQuestion, setLoadingQuestion] = useState(Boolean(questionId));
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [savedQuestionId, setSavedQuestionId] = useState<string | null>(null);

  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [classLevelId, setClassLevelId] = useState("");
  const [examBodyId, setExamBodyId] = useState("");
  const [curriculumTopicIds, setCurriculumTopicIds] = useState<string[]>([]);

  const [prompt, setPrompt] = useState("");
  const [explanation, setExplanation] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("intermediate");
  const [marks, setMarks] = useState("1");

  const [sourceLabel, setSourceLabel] = useState("");
  const [sourceYear, setSourceYear] = useState("");
  const [sourceReference, setSourceReference] = useState("");

  const [options, setOptions] = useState<QuestionOption[]>(initialOptions);

  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [existingMedia, setExistingMedia] = useState<ExistingMedia[]>([]);

  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef(new Set<string>());

  const effectiveQuestionId = questionId ?? savedQuestionId;
  const effectiveIsEditing = Boolean(effectiveQuestionId);

// Revoke local preview URLs when the component unmounts.
useEffect(() => {
  const previewUrls = previewUrlsRef.current;

  return () => {
    for (const url of previewUrls) {
      URL.revokeObjectURL(url);
    }

    previewUrls.clear();
  };
}, []);

  const addPendingImage = useCallback(
    (
      file: File,
      category: PendingImage["category"],
      optionIndex?: number,
    ): { id: string; previewUrl: string } => {
      const id = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);

      previewUrlsRef.current.add(previewUrl);

      setPendingImages((current) => [
        ...current,
        {
          id,
          file,
          previewUrl,
          category,
          optionIndex,
        },
      ]);

      return { id, previewUrl };
    },
    [],
  );

  const removePendingImage = useCallback((id: string) => {
    setPendingImages((current) => {
      const image = current.find((item) => item.id === id);

      if (image) {
        URL.revokeObjectURL(image.previewUrl);
        previewUrlsRef.current.delete(image.previewUrl);
      }

      return current.filter((item) => item.id !== id);
    });
  }, []);

  const validateImageFile = useCallback((file: File): string | null => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return `${file.name}: Only JPEG, PNG, WebP and GIF images are supported.`;
    }

    if (file.size === 0) {
      return `${file.name}: The file is empty.`;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return `${file.name}: Images must not exceed 10 MB each.`;
    }

    return null;
  }, []);

  const handleAttachmentSelection = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files ?? []);

      event.target.value = "";

      for (const file of files) {
        const validationError = validateImageFile(file);

        if (validationError) {
          setError(validationError);
          continue;
        }

        setError("");
        addPendingImage(file, "attachment");
      }
    },
    [addPendingImage, validateImageFile],
  );

  // Load subjects, topics, class levels, examination bodies and mappings.
  const loadOptions = useCallback(async (signal?: AbortSignal) => {
    try {
      setLoadingOptions(true);
      setError("");

      const response = await fetch("/api/admin/questions/options", {
        cache: "no-store",
        signal,
      });

      const result: FormOptionsResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? "Unable to load form data.");
      }

      if (
        !result.subjects ||
        !result.topics ||
        !result.classLevels ||
        !result.examBodies ||
        !result.curriculumTopics
      ) {
        throw new Error("The question form data is incomplete.");
      }

      setFormData({
        subjects: result.subjects,
        topics: result.topics,
        classLevels: result.classLevels,
        examBodies: result.examBodies,
        curriculumTopics: result.curriculumTopics,
      });
    } catch (err) {
      if (signal?.aborted) return;

      setError(
        err instanceof Error ? err.message : "Unable to load form data.",
      );
    } finally {
      if (!signal?.aborted) {
        setLoadingOptions(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchOptions = async () => {
      await loadOptions(controller.signal);
    };

    void fetchOptions();

    return () => {
      controller.abort();
    };
  }, [loadOptions]);

  // Load the existing question after the form options are available.
  const loadQuestion = useCallback(
    async (signal?: AbortSignal) => {
      if (!questionId || !formData) return;

      try {
        setLoadingQuestion(true);
        setError("");

        const response = await fetch(
          `/api/admin/questions/${questionId}`,
          {
            cache: "no-store",
            signal,
          },
        );

        const result: ExistingQuestionResponse = await response.json();

        if (!response.ok || !result.question) {
          throw new Error(result.message ?? "Unable to load question.");
        }

        const question = result.question;

        const matchingTopic = formData.topics.find(
          (topic) => topic.id === question.topicId,
        );

        if (matchingTopic) {
          setSubjectId(matchingTopic.subjectId);
        }

        setTopicId(question.topicId);

        const firstMapping = formData.curriculumTopics.find((mapping) =>
          question.curriculumTopicIds.includes(mapping.id),
        );

        if (firstMapping) {
          setClassLevelId(firstMapping.classLevelId);
          setExamBodyId(firstMapping.examBodyId);
        }

        setPrompt(question.prompt);
        setExplanation(question.explanation ?? "");
        setDifficulty(question.difficulty);
        setMarks(String(question.marks));

        setSourceLabel(question.sourceLabel ?? "");
        setSourceYear(
          question.sourceYear === null
            ? ""
            : String(question.sourceYear),
        );
        setSourceReference(question.sourceReference ?? "");

        setOptions(question.options);
        setExistingMedia(question.media ?? []);
        setCurriculumTopicIds(question.curriculumTopicIds);
      } catch (err) {
        if (signal?.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load question.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoadingQuestion(false);
        }
      }
    },
    [questionId, formData],
  );

  useEffect(() => {
    if (!questionId || !formData) return;

    const controller = new AbortController();

    const fetchQuestion = async () => {
      await loadQuestion(controller.signal);
    };

    void fetchQuestion();

    return () => {
      controller.abort();
    };
  }, [questionId, formData, loadQuestion]);

  const availableTopics = useMemo(() => {
    if (!formData || !subjectId) return [];

    return formData.topics
      .filter((topic) => topic.subjectId === subjectId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [formData, subjectId]);

  const availableMappings = useMemo(() => {
    if (!formData || !topicId || !classLevelId || !examBodyId) {
      return [];
    }

    return formData.curriculumTopics
      .filter(
        (mapping) =>
          mapping.topicId === topicId &&
          mapping.classLevelId === classLevelId &&
          mapping.examBodyId === examBodyId,
      )
      .sort((a, b) => a.sequence - b.sequence);
  }, [formData, topicId, classLevelId, examBodyId]);

  function updateOption(index: number, value: string) {
    setOptions((current) =>
      current.map((option, optionIndex) =>
        optionIndex === index
          ? { ...option, label: value }
          : option,
      ),
    );
  }

  function selectCorrectOption(index: number) {
    setOptions((current) =>
      current.map((option, optionIndex) => ({
        ...option,
        isCorrect: optionIndex === index,
      })),
    );
  }

  function toggleCurriculumMapping(id: string) {
    setCurriculumTopicIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

const uploadImageBatch = useCallback(
  async (
    questionId: string,
    target: "question" | "option",
    images: PendingImage[],
    optionId?: string,
    signal?: AbortSignal,
  ): Promise<UploadedMedia[]> => {
    if (!questionId || questionId === "null") {
      throw new Error(
        "Cannot upload images because the question ID is missing.",
      );
    }

    const formData = new FormData();

    formData.append("target", target);

    if (target === "option" && optionId) {
      formData.append("optionId", optionId);
    }

    for (const image of images) {
      formData.append("files", image.file);
    }

    const response = await fetch(
      `/api/admin/questions/${encodeURIComponent(questionId)}/media`,
      {
        method: "POST",
        body: formData,
        signal,
      },
    );

    const result: UploadResponse = await response.json();

    if (!response.ok || !result.media) {
      throw new Error(result.message ?? "Unable to upload images.");
    }

    if (result.media.length !== images.length) {
      throw new Error(
        "The server returned an unexpected image upload result.",
      );
    }

    return result.media;
  },
  [],
);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (isEditorContentEmpty(prompt)) {
      setError("Please enter the question.");
      return;
    }

    if (!topicId) {
      setError("Please select a topic.");
      return;
    }

    if (curriculumTopicIds.length === 0) {
      setError("Please select at least one curriculum mapping.");
      return;
    }

    if (options.some((option) => isEditorContentEmpty(option.label))) {
      setError("Please fill in all four answer options.");
      return;
    }

    if (options.filter((option) => option.isCorrect).length !== 1) {
      setError("Select exactly one correct answer.");
      return;
    }

    const numericMarks = Number(marks);

    if (!Number.isFinite(numericMarks) || numericMarks <= 0) {
      setError("Enter a valid positive mark value.");
      return;
    }

    const numericYear = sourceYear.trim() ? Number(sourceYear) : null;

    if (
      numericYear !== null &&
      (!Number.isInteger(numericYear) ||
        numericYear < 1900 ||
        numericYear > 2100)
    ) {
      setError("Enter a valid source year between 1900 and 2100.");
      return;
    }

    if (
      pendingImages.some((image) => !image.file || !image.id)
    ) {
      setError("One or more pending images are invalid.");
      return;
    }

    setSubmitting(true);

    try {
      let workingPrompt = stripPendingImageSources(prompt);
      let workingExplanation = stripPendingImageSources(explanation);

      let workingOptions = options.map((option) => ({
        ...option,
        label: stripPendingImageSources(option.label),
      }));

      let workingPendingImages = [...pendingImages];

      const payload = {
        prompt: workingPrompt.trim(),
        explanation: workingExplanation.trim() || null,
        topicId,
        difficulty,
        marks: numericMarks,
        sourceLabel: sourceLabel.trim() || null,
        sourceYear: numericYear,
        sourceReference: sourceReference.trim() || null,
        options: workingOptions.map((option) => ({
          ...(option.id ? { id: option.id } : {}),
          label: option.label.trim(),
          isCorrect: option.isCorrect,
        })),
        curriculumTopicIds,
      };

      // First save: create or update the question before uploading images.
      const saveResponse = await fetch(
        effectiveIsEditing
          ? `/api/admin/questions/${effectiveQuestionId}`
          : "/api/admin/questions",
        {
          method: effectiveIsEditing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const saveResult: SaveQuestionResponse = await saveResponse.json();

      if (!saveResponse.ok) {
        throw new Error(saveResult.message ?? "Unable to save question.");
      }

      // i edited this line
      const persistedQuestionId =
        effectiveQuestionId ?? saveResult.question?.id ?? saveResult.question?.id;

      if (!persistedQuestionId) {
        throw new Error(
          "The question was saved, but its ID was not returned.",
        );
      }

      setSavedQuestionId(questionId ? null : persistedQuestionId);

      // Newly created questions receive their option IDs from the API.
      if (!effectiveIsEditing) {
        const createdOptions = saveResult.question?.options;

        if (!createdOptions || createdOptions.length !== 4) {
          throw new Error(
            "The question was created, but its answer option IDs were not returned.",
          );
        }

        workingOptions = workingOptions.map((option, index) => ({
          ...option,
          id: createdOptions.find(
            (createdOption) => createdOption.position === index + 1,
          )?.id,
          position: index + 1,
        }));

        if (workingOptions.some((option) => !option.id)) {
          throw new Error(
            "Unable to match the created answer options.",
          );
        }

        setOptions(workingOptions);
      }

      // Upload pending images in batches.
      // Each successfully uploaded batch is removed from the pending queue,
      // so a later retry does not upload it again.
      const questionImages = workingPendingImages.filter(
        (image) => image.category !== "option",
      );

      const optionImageGroups = workingOptions.map((option, index) => ({
        option,
        index,
        images: workingPendingImages.filter(
          (image) =>
            image.category === "option" &&
            image.optionIndex === index,
        ),
      }));

      let htmlWasUpdated = false;

      const uploadGroup = async (
        target: "question" | "option",
        images: PendingImage[],
        optionId?: string,
      ) => {
        if (images.length === 0) return;

        for (const batch of createUploadBatches(images)) {
          const uploaded = await uploadImageBatch(
          persistedQuestionId,
          target,
          batch,
          optionId,
        );

          const mediaIds = new Map<string, string>();

          batch.forEach((image, index) => {
            mediaIds.set(image.id, uploaded[index].id);
          });

          const nextPrompt = replacePendingImageReferences(
            workingPrompt,
            mediaIds,
          );

          const nextExplanation = replacePendingImageReferences(
            workingExplanation,
            mediaIds,
          );

          const nextOptions = workingOptions.map((option) => ({
            ...option,
            label: replacePendingImageReferences(
              option.label,
              mediaIds,
            ),
          }));

          if (
            nextPrompt !== workingPrompt ||
            nextExplanation !== workingExplanation ||
            nextOptions.some(
              (option, index) =>
                option.label !== workingOptions[index].label,
            )
          ) {
            htmlWasUpdated = true;
          }

          workingPrompt = nextPrompt;
          workingExplanation = nextExplanation;
          workingOptions = nextOptions;

          const completedIds = new Set(batch.map((image) => image.id));

          workingPendingImages = workingPendingImages.filter(
            (image) => !completedIds.has(image.id),
          );

          for (const image of batch) {
            URL.revokeObjectURL(image.previewUrl);
            previewUrlsRef.current.delete(image.previewUrl);
          }

          setPendingImages(workingPendingImages);
          setPrompt(workingPrompt);
          setExplanation(workingExplanation);
          setOptions(workingOptions);
        }
      };

      // Upload question content images and separate attachments.
      await uploadGroup("question", questionImages);

      // Upload images belonging to each answer option.
      for (const group of optionImageGroups) {
        if (group.images.length === 0) continue;

        if (!group.option.id) {
          throw new Error(
            `Unable to identify option ${group.index + 1} for image upload.`,
          );
        }

        await uploadGroup(
          "option",
          group.images,
          group.option.id,
        );
      }

      // Final save: replace temporary image placeholders with permanent URLs.
      if (htmlWasUpdated) {
        const finalResponse = await fetch(
          `/api/admin/questions/${persistedQuestionId}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt: workingPrompt.trim(),
              explanation: workingExplanation.trim() || null,
              topicId,
              difficulty,
              marks: numericMarks,
              sourceLabel: sourceLabel.trim() || null,
              sourceYear: numericYear,
              sourceReference: sourceReference.trim() || null,
              options: workingOptions.map((option) => ({
                id: option.id,
                label: option.label.trim(),
                isCorrect: option.isCorrect,
              })),
              curriculumTopicIds,
            }),
          },
        );

        const finalResult: { message?: string } =
          await finalResponse.json();

        if (!finalResponse.ok) {
          throw new Error(
            finalResult.message ??
              "Images were uploaded, but the final question content could not be saved. Submit again to finish saving.",
          );
        }
      }

      setSuccess(
        effectiveIsEditing
          ? "Question and images updated successfully."
          : "Question created successfully as a draft.",
      );

      // A new question is reset only after every image has been uploaded
      // and the permanent image references have been saved.
      if (!isEditing) {
        setSavedQuestionId(null);

        setPrompt("");
        setExplanation("");
        setDifficulty("intermediate");
        setMarks("1");

        setSourceLabel("");
        setSourceYear("");
        setSourceReference("");

        setOptions(initialOptions);
        setCurriculumTopicIds([]);
        setPendingImages([]);
        setExistingMedia([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const promptImageHandler = useCallback(
    (file: File) => {
      const validationError = validateImageFile(file);

      if (validationError) {
        setError(validationError);
        throw new Error(validationError);
      }

      setError("");
      return addPendingImage(file, "prompt");
    },
    [addPendingImage, validateImageFile],
  );

  const explanationImageHandler = useCallback(
    (file: File) => {
      const validationError = validateImageFile(file);

      if (validationError) {
        setError(validationError);
        throw new Error(validationError);
      }

      setError("");
      return addPendingImage(file, "explanation");
    },
    [addPendingImage, validateImageFile],
  );

  const optionImageHandlers = options.map((_option, index) => {
    return (file: File) => {
      const validationError = validateImageFile(file);

      if (validationError) {
        setError(validationError);
        throw new Error(validationError);
      }

      setError("");
      return addPendingImage(file, "option", index);
    };
  });

  const attachmentImages = pendingImages.filter(
    (image) => image.category === "attachment",
  );

  const questionContentImages = pendingImages.filter(
    (image) =>
      image.category === "prompt" ||
      image.category === "explanation",
  );

  const optionContentImages = pendingImages.filter(
    (image) => image.category === "option",
  );

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-5 py-5">
          <Link
            href="/admin/questions"
            className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Back to question bank
          </Link>

          <h1 className="text-xl font-semibold text-slate-900">
            {isEditing ? "Edit question" : "Add a question"}
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Create a mathematics question and assign it to the appropriate
            curriculum.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 py-8">
        {loadingOptions || loadingQuestion ? (
          <div className="flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white py-20 text-slate-500">
            <Loader2 size={22} className="animate-spin" />
            Loading subjects, topics and curriculum data...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 p-4 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800"
              >
                <p className="font-medium">{success}</p>

                <Link
                  href="/admin/questions"
                  className="mt-2 inline-block font-semibold underline"
                >
                  Return to question bank
                </Link>
              </div>
            )}

            {/* Question details */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="mb-5 font-semibold text-slate-900">
                1. Question details
              </h2>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="subject" className={labelClass}>
                    Subject
                  </label>

                  <select
                    id="subject"
                    required
                    value={subjectId}
                    disabled={submitting}
                    onChange={(event) => {
                      setSubjectId(event.target.value);
                      setTopicId("");
                      setCurriculumTopicIds([]);
                    }}
                    className={inputClass}
                  >
                    <option value="">Select subject</option>

                    {formData?.subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="topic" className={labelClass}>
                    Topic
                  </label>

                  <select
                    id="topic"
                    required
                    value={topicId}
                    disabled={!subjectId || submitting}
                    onChange={(event) => {
                      setTopicId(event.target.value);
                      setCurriculumTopicIds([]);
                    }}
                    className={inputClass}
                  >
                    <option value="">Select topic</option>

                    {availableTopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.name}
                      </option>
                    ))}
                  </select>

                  {subjectId && availableTopics.length === 0 && (
                    <p className="mt-1 text-xs text-amber-700">
                      No topics are currently available for this subject.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="classLevel" className={labelClass}>
                    Class level
                  </label>

                  <select
                    id="classLevel"
                    required
                    value={classLevelId}
                    disabled={submitting}
                    onChange={(event) => {
                      setClassLevelId(event.target.value);
                      setCurriculumTopicIds([]);
                    }}
                    className={inputClass}
                  >
                    <option value="">Select class level</option>

                    {formData?.classLevels
                      .slice()
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                      .map((level) => (
                        <option key={level.id} value={level.id}>
                          {level.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="examBody" className={labelClass}>
                    Examination body
                  </label>

                  <select
                    id="examBody"
                    required
                    value={examBodyId}
                    disabled={submitting}
                    onChange={(event) => {
                      setExamBodyId(event.target.value);
                      setCurriculumTopicIds([]);
                    }}
                    className={inputClass}
                  >
                    <option value="">Select examination body</option>

                    {formData?.examBodies.map((body) => (
                      <option key={body.id} value={body.id}>
                        {body.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <h3 className="mb-2 text-sm font-semibold text-slate-800">
                  Curriculum mappings
                </h3>

                <p className="mb-4 text-xs leading-5 text-slate-500">
                  Select the curriculum topic or topics this question belongs
                  to. Available mappings depend on your selections above.
                </p>

                {!topicId || !classLevelId || !examBodyId ? (
                  <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                    Select a subject, topic, class level and examination body
                    to view available curriculum mappings.
                  </p>
                ) : availableMappings.length === 0 ? (
                  <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
                    No curriculum mapping exists for this combination.
                    Choose another class level or examination body, or add
                    the curriculum mapping to your database first.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {availableMappings.map((mapping) => (
                      <label
                        key={mapping.id}
                        className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 hover:border-blue-300"
                      >
                        <input
                          type="checkbox"
                          checked={curriculumTopicIds.includes(mapping.id)}
                          disabled={submitting}
                          onChange={() =>
                            toggleCurriculumMapping(mapping.id)
                          }
                          className="mt-1 h-4 w-4 accent-blue-600"
                        />

                        <span className="text-sm text-slate-700">
                          <span className="font-medium">
                            {mapping.topicName}
                          </span>

                          <span className="mt-1 block text-xs text-slate-500">
                            {mapping.classLevelName} · {mapping.examBodyName}
                            {mapping.isCore ? " · Core topic" : ""}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                <p className="mt-3 text-xs text-slate-500">
                  {curriculumTopicIds.length} mapping(s) selected
                </p>
              </div>
            </section>

            {/* Question content */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="mb-5 font-semibold text-slate-900">
                2. Question content
              </h2>

              <div className="space-y-6">
                <div>
                  <label className={labelClass}>Question</label>

                  <MathRichTextEditor
                    value={prompt}
                    onChange={setPrompt}
                    onImageSelected={promptImageHandler}
                    placeholder="Write your mathematics question. Use the equation tools to insert fractions, roots, powers and other symbols."
                    minHeight={190}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Explanation or solution (optional)
                  </label>

                  <MathRichTextEditor
                    value={explanation}
                    onChange={setExplanation}
                    onImageSelected={explanationImageHandler}
                    placeholder="Explain the solution step by step. You can include mathematical expressions and working."
                    minHeight={150}
                    disabled={submitting}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="difficulty" className={labelClass}>
                      Difficulty
                    </label>

                    <select
                      id="difficulty"
                      value={difficulty}
                      disabled={submitting}
                      onChange={(event) =>
                        setDifficulty(event.target.value as Difficulty)
                      }
                      className={inputClass}
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="marks" className={labelClass}>
                      Marks
                    </label>

                    <input
                      id="marks"
                      type="number"
                      min="0.01"
                      max="999999.99"
                      step="0.01"
                      required
                      value={marks}
                      disabled={submitting}
                      onChange={(event) => setMarks(event.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {questionContentImages.length > 0 && (
                <div className="mt-5 rounded-lg bg-blue-50 p-3">
                  <p className="mb-2 text-xs font-semibold text-blue-900">
                    Images waiting to upload
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {questionContentImages.map((image) => (
                      <div
                        key={image.id}
                        className="flex items-center gap-2 rounded-md bg-white px-2 py-1.5 text-xs text-slate-700"
                      >
                        <span className="max-w-40 truncate">
                          {image.file.name}
                        </span>

                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => removePendingImage(image.id)}
                          className="text-slate-400 hover:text-red-600"
                          aria-label={`Remove ${image.file.name}`}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Separate question attachments */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-semibold text-slate-900">
                    3. Question attachments
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Attach additional images that are not inserted directly
                    into the question or explanation.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => attachmentInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                >
                  <ImagePlus size={17} />
                  Add images
                </button>

                <input
                  ref={attachmentInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  disabled={submitting}
                  onChange={handleAttachmentSelection}
                  className="hidden"
                />
              </div>

              {existingMedia.length > 0 && (
                <div className="mt-5">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Existing question images
                  </h3>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {existingMedia.map((media) => (
                      <div
                        key={media.id}
                        className="overflow-hidden rounded-lg border border-slate-200"
                      >
                        <Image
                          src={`/api/admin/questions/media/${encodeURIComponent(media.mediaAssetId)}`}
                          alt={media.altText || media.originalFileName}
                          className="h-32 w-full bg-slate-50 object-contain"
                          loading="lazy"
                          width={50}
                          height={50}
                          unoptimized
                        />

                        <p className="truncate border-t border-slate-100 px-2 py-2 text-xs text-slate-600">
                          {media.originalFileName}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {attachmentImages.length > 0 && (
                <div className="mt-5">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    New attachments
                  </h3>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {attachmentImages.map((image) => (
                      <div
                        key={image.id}
                        className="group relative overflow-hidden rounded-lg border border-slate-200"
                      >
                        <Image
                          src={image.previewUrl}
                          alt={image.file.name}
                          className="h-32 w-full bg-slate-50 object-contain"
                          width={50}
                          height={50}
                          unoptimized
                        />

                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-2 py-2">
                          <span className="truncate text-xs text-slate-600">
                            {image.file.name}
                          </span>

                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => removePendingImage(image.id)}
                            className="shrink-0 text-slate-400 hover:text-red-600"
                            aria-label={`Remove ${image.file.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {existingMedia.length === 0 &&
                attachmentImages.length === 0 && (
                  <div className="mt-5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
                    <ImagePlus
                      size={24}
                      className="mx-auto text-slate-400"
                    />

                    <p className="mt-2 text-sm font-medium text-slate-600">
                      No separate attachments
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      You can add multiple images here.
                    </p>
                  </div>
                )}

              <p className="mt-4 text-xs text-slate-500">
                Supported formats: JPEG, PNG, WebP and GIF. Maximum 10 MB
                per image.
              </p>
            </section>

            {/* Answer options */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="mb-2 font-semibold text-slate-900">
                4. Answer options
              </h2>

              <p className="mb-5 text-sm text-slate-500">
                Enter four options and select the radio button beside the
                correct answer. Each option supports text formatting,
                mathematical expressions and inline images.
              </p>

              <div className="space-y-6">
                {options.map((option, index) => (
                  <div
                    key={option.id ?? index}
                    className="rounded-lg border border-slate-200 p-3 sm:p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <label className="text-sm font-medium text-slate-700">
                        Option {index + 1}
                      </label>

                      {option.isCorrect && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                          Correct answer
                        </span>
                      )}
                    </div>

                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="correctOption"
                        checked={option.isCorrect}
                        disabled={submitting}
                        onChange={() => selectCorrectOption(index)}
                        aria-label={`Mark option ${index + 1} as correct`}
                        className="mt-3 h-4 w-4 shrink-0 accent-emerald-600"
                      />

                      <div className="min-w-0 flex-1">
                        <MathRichTextEditor
                          value={option.label}
                          onChange={(value) => updateOption(index, value)}
                          onImageSelected={optionImageHandlers[index]}
                          placeholder={`Enter answer option ${index + 1}`}
                          minHeight={90}
                          disabled={submitting}
                        />
                      </div>
                    </div>

                    {option.media && option.media.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {option.media.map((media) => (
                          <div
                            key={media.id}
                            className="w-24 overflow-hidden rounded-md border border-slate-200"
                          >
                            <Image
                              src={`/api/admin/questions/media/${encodeURIComponent(media.mediaAssetId)}`}
                              alt={media.altText || media.originalFileName}
                              className="h-20 w-full object-contain"
                              width={50}
                              height={50}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {optionContentImages
                      .filter((image) => image.optionIndex === index)
                      .map((image) => (
                        <div
                          key={image.id}
                          className="mt-2 flex items-center justify-between gap-2 rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-800"
                        >
                          <span className="truncate">
                            {image.file.name}
                          </span>

                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => removePendingImage(image.id)}
                            className="shrink-0 hover:text-red-600"
                            aria-label={`Remove ${image.file.name}`}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            </section>

            {/* Source information */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="mb-5 font-semibold text-slate-900">
                5. Source information (optional)
              </h2>

              <div className="grid gap-5 md:grid-cols-3">
                <div>
                  <label htmlFor="sourceLabel" className={labelClass}>
                    Source name
                  </label>

                  <input
                    id="sourceLabel"
                    type="text"
                    value={sourceLabel}
                    disabled={submitting}
                    onChange={(event) => setSourceLabel(event.target.value)}
                    placeholder="e.g. WAEC"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="sourceYear" className={labelClass}>
                    Source year
                  </label>

                  <input
                    id="sourceYear"
                    type="number"
                    min="1900"
                    max="2100"
                    value={sourceYear}
                    disabled={submitting}
                    onChange={(event) => setSourceYear(event.target.value)}
                    placeholder="e.g. 2024"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="sourceReference" className={labelClass}>
                    Question reference
                  </label>

                  <input
                    id="sourceReference"
                    type="text"
                    value={sourceReference}
                    disabled={submitting}
                    onChange={(event) =>
                      setSourceReference(event.target.value)
                    }
                    placeholder="e.g. Paper 2, Question 5"
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* Form actions */}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href="/admin/questions"
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={
                  submitting ||
                  loadingOptions ||
                  loadingQuestion ||
                  !formData
                }
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}

                {submitting
                  ? effectiveIsEditing
                    ? "Updating question..."
                    : "Saving question..."
                  : effectiveIsEditing
                    ? "Update question"
                    : "Save as draft"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
