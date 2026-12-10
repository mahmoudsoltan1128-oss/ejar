import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  SEO_CATEGORIES,
  getCategory,
  categoryTitle,
  categoryDescription,
} from "../../lib/categories";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return SEO_CATEGORIES.map((c) => ({ slug: c.key }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = getCategory(slug);
  if (!c) return {};
  return {
    title: categoryTitle(c),
    description: categoryDescription(c),
    alternates: { canonical: `/category/${c.key}` },
    openGraph: {
      title: categoryTitle(c),
      description: categoryDescription(c),
      url: `/category/${c.key}`,
    },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const c = getCategory(slug);
  if (!c) notFound();

  const isRent = c.group === "rent";
  const others = SEO_CATEGORIES.filter((x) => x.key !== c.key);

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "إيجار",
        item: "https://www.ejar-eg.com/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: c.label,
        item: `https://www.ejar-eg.com/category/${c.key}`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#FBF9F6]">
    <main className="mx-auto max-w-4xl px-4 py-10 text-[#18221D]">      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
      />

      <nav className="mb-6 text-sm text-[#5A6660]">
        <Link href="/" className="hover:underline">
          إيجار
        </Link>
        <span className="mx-2">/</span>
        <span>{c.label}</span>
      </nav>

      <h1 className="text-3xl font-extrabold leading-tight">
        {c.icon} {c.label} {isRent ? "للإيجار في مصر" : "في مصر"}
      </h1>

      <p className="mt-4 leading-8 text-[#384740]">
        {categoryDescription(c)}
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/"
          className="rounded-full bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white"
        >
          تصفح الإعلانات
        </Link>
        <Link
          href="/"
          className="rounded-full border border-[#1B4332] px-5 py-2.5 text-sm font-bold text-[#1B4332]"
        >
          أضف إعلانك مجاناً
        </Link>
      </div>

      <section className="mt-12">
        <h2 className="mb-4 text-xl font-bold">أقسام أخرى في إيجار</h2>
        <div className="flex flex-wrap gap-2">
          {others.map((o) => (
            <Link
              key={o.key}
              href={`/category/${o.key}`}
              className="rounded-full border border-[#E6E0D6] bg-white px-3 py-1.5 text-sm hover:bg-[#FBF9F6]"
            >
              {o.icon} {o.label}
            </Link>
          ))}
        </div>
      </section>
        </main>
    </div>
  );
}