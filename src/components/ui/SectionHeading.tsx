
type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "left" | "center";
};

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
}: SectionHeadingProps) {
  return (
    <div className={`${align === "center" ? "mx-auto text-center" : ""} max-w-2xl`}>
      <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#bd8a31]">
        {eyebrow}
      </p>

      <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
        {title}
      </h2>

      {description && (
        <p className="mt-5 leading-7 text-slate-600">
          {description}
        </p>
      )}
    </div>
  );
}
