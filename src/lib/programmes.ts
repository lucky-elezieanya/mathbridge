
export type Programme = {
  slug: string;
  name: string;
  shortName: string;
  category: string;
  classLevel: string;
  examination: string[];
  description: string;
  introduction: string;
  objectives: string[];
  learningFeatures: string[];
  assessmentFeatures: string[];
};

export const programmes: Programme[] = [
  {
    slug: "common-entrance",
    name: "Common Entrance Mathematics",
    shortName: "Common Entrance",
    category: "Primary School",
    classLevel: "Basic 5 & Basic 6",
    examination: ["Common Entrance"],
    description:
      "Build a strong mathematical foundation and prepare confidently for Common Entrance examinations.",
    introduction:
      "Our Common Entrance Mathematics programme helps Basic 5 and Basic 6 learners develop the mathematical knowledge, accuracy and problem-solving skills needed for their transition to secondary education.",
    objectives: [
      "Strengthen understanding of essential mathematical concepts.",
      "Improve accuracy and speed when solving mathematical problems.",
      "Develop logical thinking and problem-solving skills.",
      "Build confidence through structured examination practice.",
    ],
    learningFeatures: [
      "Structured lessons covering important examination topics.",
      "Clear explanations and guided examples.",
      "Progressive exercises from foundational to challenging questions.",
      "Regular opportunities to practise independently.",
    ],
    assessmentFeatures: [
      "Weekly assessments.",
      "Corrections and explanations of challenging questions.",
      "Topic-based examination practice.",
      "Feedback to identify areas requiring improvement.",
    ],
  },
  {
    slug: "jss3",
    name: "Junior WAEC Mathematics",
    shortName: "Junior WAEC",
    category: "Junior Secondary",
    classLevel: "JSS 3",
    examination: ["NECO BECE", "Anambra State BECE"],
    description:
      "Focused mathematics preparation for learners sitting NECO BECE and Anambra State BECE.",
    introduction:
      "Our JSS3 Mathematics programme is designed to help learners consolidate their junior secondary mathematics knowledge and prepare effectively for their Basic Education Certificate Examinations.",
    objectives: [
      "Master important junior secondary mathematics concepts.",
      "Improve mathematical reasoning and accuracy.",
      "Develop confidence in solving examination-standard questions.",
      "Identify and strengthen weak areas before the examinations.",
    ],
    learningFeatures: [
      "Structured coverage of relevant BECE mathematics topics.",
      "Simplified explanations of difficult concepts.",
      "Guided examples and progressively challenging exercises.",
      "Practice with questions reflecting examination expectations.",
    ],
    assessmentFeatures: [
      "Weekly assessments.",
      "Topic-by-topic progress checks.",
      "Corrections and explanations.",
      "NECO BECE and Anambra State BECE examination practice.",
    ],
  },
  {
    slug: "ss3",
    name: "SS3 Mathematics",
    shortName: "SS3 Mathematics",
    category: "Senior Secondary",
    classLevel: "SS3",
    examination: ["WAEC", "NECO"],
    description:
      "Strengthen mathematical understanding and develop the confidence required for WAEC and NECO.",
    introduction:
      "Our SS3 Mathematics programme focuses on helping senior secondary learners consolidate their knowledge, improve problem-solving ability and prepare for external mathematics examinations.",
    objectives: [
      "Consolidate knowledge of senior secondary mathematics.",
      "Improve accuracy, speed and examination technique.",
      "Develop confidence in handling multi-step problems.",
      "Recognise and address individual learning gaps.",
    ],
    learningFeatures: [
      "Structured revision of important mathematics topics.",
      "Detailed explanations of challenging concepts.",
      "Guided examination-style problem solving.",
      "Timed practice to develop examination readiness.",
    ],
    assessmentFeatures: [
      "Regular topic assessments.",
      "WAEC and NECO past-question practice.",
      "Corrections and worked solutions.",
      "Feedback on performance and areas for improvement.",
    ],
  },
];

export function getProgrammeBySlug(slug: string) {
  return programmes.find((programme) => programme.slug === slug);
}
