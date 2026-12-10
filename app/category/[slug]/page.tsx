import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  SEO_CATEGORIES,
  getCategory,
  categoryTitle,
  categoryDescription,
} from "../../lib/categories";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export const revalidate = 300;
export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

type Listing = {
  id: number;
  title: string | null;
  highlight: string | null;
  price: string | number | null;
  unit: string | null;
  governorate: string | null;
  area: string | null;
  image_url: string | null;
  image_urls: unknown;
};

function firstImage(l: Listing): string {
  const arr = Array.isArray(l.image_urls)
    ? l.image_urls.map((u: unknown) => String(u)).filter(Boolean)
    : [];
  return arr[0] || (l.image_url ? String(l.image_url) : "");
}

function priceText(l: Listing): string {
  return l.price && l.price !== "حسب الاتفاق"
    ? `${l.price} ${l.unit || ""}`.trim()
    : "السعر عند التواصل";
}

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

  const { data } = await supabase
    .from("listings")
    .select(
      "id, title, highlight, price, unit, governorate, area, image_url, image_urls"
    )
    .eq("category", c.key)
    .order("id", { ascending: false })
    .limit(24);

  const listings: Listing[] = (data as Listing[] | null) ?? [];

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
      <main className="mx-auto max-w-4xl px-4 py-10 text-[#18221D]">
        <script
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
            تصفح كل الإعلانات
          </Link>
          <Link
            href="/"
            className="rounded-full border border-[#1B4332] px-5 py-2.5 text-sm font-bold text-[#1B4332]"
          >
            أضف إعلانك مجاناً
          </Link>
        </div>

        <section className="mt-10">
          <h2 className="mb-4 text-xl font-bold">
            أحدث إعلانات {c.label}
          </h2>

          {listings.length === 0 ? (
            <div className="rounded-2xl border border-[#E6E0D6] bg-white p-6 text-center text-sm leading-7 text-[#384740]">
              لسه مفيش إعلانات في هذا القسم. كن أول من يضيف إعلان هنا.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {listings.map((l) => {
                const img = firstImage(l);
                const place = [l.governorate, l.area]
                  .filter(Boolean)
                  .join(" • ");
                return (
                  <Link
                    key={l.id}
                    href={`/?ad=${l.id}`}
                    className="overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white hover:shadow-md"
                  >
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img}
                        alt={l.title || c.label}
                        loading="lazy"
                        className="h-44 w-full object-cover"
                      />
                    ) : null}
                    <div className="p-4">
                      <h3 className="font-bold">{l.title || c.label}</h3>
                      {place ? (
                        <p className="mt-1 text-xs text-[#5A6660]">
                          📍 {place}
                        </p>
                      ) : null}
                      {l.highlight ? (
                        <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#384740]">
                          {l.highlight}
                        </p>
                      ) : null}
                      <p className="mt-3 text-sm font-bold text-[#1B4332]">
                        💰 {priceText(l)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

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