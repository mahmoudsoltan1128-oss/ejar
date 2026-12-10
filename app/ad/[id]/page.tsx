import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { getCategory } from "../../lib/categories";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export const revalidate = 300;

type Props = { params: Promise<{ id: string }> };

type Ad = {
  id: number;
  title: string | null;
  category: string | null;
  category_label: string | null;
  governorate: string | null;
  area: string | null;
  price: string | null;
  unit: string | null;
  highlight: string | null;
  image_url: string | null;
  image_urls: unknown;
  expires_at: string | null;
};

const COLUMNS =
  "id, title, category, category_label, governorate, area, price, unit, highlight, image_url, image_urls, expires_at";

async function getAd(idStr: string): Promise<Ad | null> {
  const id = Number(idStr);
  if (!Number.isInteger(id) || id <= 0) return null;
  const { data } = await supabase
    .from("listings")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  return (data as Ad | null) ?? null;
}

function images(a: Ad): string[] {
  const arr = Array.isArray(a.image_urls)
    ? a.image_urls.map((u: unknown) => String(u)).filter(Boolean)
    : [];
  if (arr.length > 0) return arr;
  return a.image_url ? [String(a.image_url)] : [];
}

function isExpired(a: Ad): boolean {
  return !!a.expires_at && new Date(a.expires_at).getTime() < Date.now();
}

function priceLabel(a: Ad): string {
  return a.price && a.price !== "حسب الاتفاق"
    ? `${a.price} ${a.unit || ""}`.trim()
    : "السعر عند التواصل";
}

function placeLabel(a: Ad): string {
  return [a.governorate, a.area].filter(Boolean).join(" • ");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const a = await getAd(id);
  if (!a) return { title: "إعلان غير متاح | إيجار", robots: { index: false } };

  const title = `${a.title || "إعلان"} | إيجار`;
  const description = [
    placeLabel(a) ? `📍 ${placeLabel(a)}` : "",
    `💰 ${priceLabel(a)}`,
    a.highlight ? String(a.highlight).slice(0, 110) : "",
  ]
    .filter(Boolean)
    .join(" | ");
  const img = images(a)[0];

  return {
    title,
    description,
    alternates: { canonical: `/ad/${a.id}` },
    robots: isExpired(a) ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      url: `/ad/${a.id}`,
      type: "website",
      locale: "ar_EG",
      siteName: "إيجار",
      images: img ? [{ url: img, alt: title }] : [],
    },
  };
}

export default async function AdPage({ params }: Props) {
  const { id } = await params;
  const a = await getAd(id);
  if (!a) notFound();

  const expired = isExpired(a);
  const imgs = images(a);
  const cat = a.category ? getCategory(a.category) : undefined;
  const catLabel = cat?.label || a.category_label || "";

  const priceNum = Number(String(a.price ?? "").replace(/[^\d.]/g, ""));
  const hasNumericPrice =
    !!a.price && a.price !== "حسب الاتفاق" && Number.isFinite(priceNum) && priceNum > 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "إيجار", item: "https://www.ejar-eg.com/" },
          ...(cat
            ? [
                {
                  "@type": "ListItem",
                  position: 2,
                  name: cat.label,
                  item: `https://www.ejar-eg.com/category/${cat.key}`,
                },
              ]
            : []),
          {
            "@type": "ListItem",
            position: cat ? 3 : 2,
            name: a.title || "إعلان",
            item: `https://www.ejar-eg.com/ad/${a.id}`,
          },
        ],
      },
      {
        "@type": "Product",
        name: a.title || "إعلان",
        description: a.highlight || undefined,
        image: imgs.length ? imgs : undefined,
        category: catLabel || undefined,
        ...(hasNumericPrice && !expired
          ? {
              offers: {
                "@type": "Offer",
                price: priceNum,
                priceCurrency: "EGP",
                url: `https://www.ejar-eg.com/ad/${a.id}`,
              },
            }
          : {}),
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#FBF9F6]">
      <main className="mx-auto max-w-3xl px-4 py-10 text-[#18221D]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <nav className="mb-6 text-sm text-[#5A6660]">
          <Link href="/" className="hover:underline">
            إيجار
          </Link>
          {cat ? (
            <>
              <span className="mx-2">/</span>
              <Link href={`/category/${cat.key}`} className="hover:underline">
                {cat.label}
              </Link>
            </>
          ) : null}
        </nav>

        {expired ? (
          <div className="mb-4 rounded-xl border border-[#E6E0D6] bg-white p-3 text-sm font-bold text-[#8A3B12]">
            هذا الإعلان انتهت مدته.
          </div>
        ) : null}

        <h1 className="text-3xl font-extrabold leading-tight">
          {a.title || "إعلان"}
        </h1>

        {placeLabel(a) ? (
          <p className="mt-2 text-sm text-[#5A6660]">📍 {placeLabel(a)}</p>
        ) : null}

        <p className="mt-3 text-lg font-bold text-[#1B4332]">
          💰 {priceLabel(a)}
        </p>

        {imgs.length > 0 ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {imgs.slice(0, 4).map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={src + i}
                src={src}
                alt={`${a.title || "إعلان"} - صورة ${i + 1}`}
                loading={i === 0 ? "eager" : "lazy"}
                className="h-56 w-full rounded-2xl border border-[#E6E0D6] object-cover"
              />
            ))}
          </div>
        ) : null}

        {a.highlight ? (
          <p className="mt-6 leading-8 text-[#384740]">{a.highlight}</p>
        ) : null}

        <div className="mt-8 flex flex-wrap gap-3">
          {!expired ? (
            <Link
              href={`/?ad=${a.id}`}
              className="rounded-full bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white"
            >
              عرض الإعلان والتواصل مع المعلن
            </Link>
          ) : null}
          {cat ? (
            <Link
              href={`/category/${cat.key}`}
              className="rounded-full border border-[#1B4332] px-5 py-2.5 text-sm font-bold text-[#1B4332]"
            >
              المزيد من {cat.label}
            </Link>
          ) : (
            <Link
              href="/"
              className="rounded-full border border-[#1B4332] px-5 py-2.5 text-sm font-bold text-[#1B4332]"
            >
              تصفح كل الإعلانات
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}