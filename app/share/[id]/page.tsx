import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export const dynamic = "force-dynamic";

type ShareIdPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: ShareIdPageProps): Promise<Metadata> {
  const { id } = await params;
  const adId = Number(id);

  if (!id || !Number.isFinite(adId)) {
    return {
      title: "إيجار | سوق التأجير والخدمات في مصر",
      description: "احجز واستأجر بسهولة وسرعة عبر منصة إيجار.",
    };
  }

  const { data: listing } = await supabase
    .from("listings")
    .select(
      "title, highlight, price, unit, governorate, area, image_url, image_urls"
    )
    .eq("id", adId)
    .single();

  if (!listing) {
    return {
      title: "إعلان غير متاح | إيجار",
      description: "تصفح أحدث عروض الحجز والتأجير على منصة إيجار.",
    };
  }

  const title = listing.title
    ? `${listing.title} | إيجار`
    : `إعلان رقم ${adId} | إيجار`;

  const priceText =
    listing.price && listing.price !== "حسب الاتفاق"
      ? `${listing.price} ${listing.unit || ""}`.trim()
      : "السعر عند التواصل";

  const locationText = [listing.governorate, listing.area]
    .filter(Boolean)
    .join(" • ");

  const description =
    [
      locationText ? `📍 ${locationText}` : "",
      `💰 ${priceText}`,
      listing.highlight ? String(listing.highlight).slice(0, 110) : "",
    ]
      .filter(Boolean)
      .join(" | ") || "تصفح تفاصيل الإعلان على منصة إيجار.";

  const rawUrls = Array.isArray(listing.image_urls)
    ? listing.image_urls.map((u: unknown) => String(u)).filter(Boolean)
    : [];
  const imageUrl =
    rawUrls[0] || (listing.image_url ? String(listing.image_url) : "");

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "ar_EG",
      siteName: "إيجار",
      images: imageUrl
        ? [{ url: imageUrl, width: 1200, height: 630, alt: title }]
        : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: imageUrl ? [imageUrl] : [],
    },
  };
}

export default async function ShareAdByIdPage({ params }: ShareIdPageProps) {
  const { id } = await params;

  if (id) {
    redirect(`/?ad=${encodeURIComponent(id)}`);
  }

  redirect("/");
}