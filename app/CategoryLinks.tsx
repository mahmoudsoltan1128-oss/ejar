import Link from "next/link";
import { SEO_CATEGORIES } from "./lib/categories";

export default function CategoryLinks() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h2 className="mb-4 text-xl font-bold text-[#18221D]">
        تصفح كل الأقسام
      </h2>
      <div className="flex flex-wrap gap-2">
        {SEO_CATEGORIES.map((c) => (
          <Link
            key={c.key}
            href={`/category/${c.key}`}
            className="rounded-full border border-[#E6E0D6] bg-white px-3 py-1.5 text-sm text-[#18221D] hover:bg-[#FBF9F6]"
          >
            {c.icon} {c.label}
          </Link>
        ))}
      </div>
    </section>
  );
}