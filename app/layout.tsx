import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://www.ejar-eg.com/#website",
      name: "إيجار",
      alternateName: "Ejar",
      url: "https://www.ejar-eg.com",
      inLanguage: "ar",
      description:
        "منصة مصرية لإيجار الشقق والقاعات والسيارات وطلب الخدمات المنزلية، وتواصل مباشر مع المعلن.",
    },
    {
      "@type": "Organization",
      "@id": "https://www.ejar-eg.com/#organization",
      name: "إيجار",
      url: "https://www.ejar-eg.com",
      logo: "https://www.ejar-eg.com/icon-512.png",
            areaServed: { "@type": "Country", name: "مصر" },
      sameAs: [
        "https://www.facebook.com/profile.php?id=61597319258034",
        "https://www.instagram.com/ejarsultan3/",
        "https://x.com/ejar28eg",
      ],
      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+201554446945",
        contactType: "customer support",
        availableLanguage: ["Arabic"],
        areaServed: "EG",
      },
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.ejar-eg.com"),
  title: "إيجار | كل اللي تحتاجه للإيجار والخدمات",
  description:
    "أجر من شقة لعطلة، لقاعة لفرحك، لفني قريب منك. دوّر على اللي تحتاجه وتواصل مع المعلن مباشرة.",
  applicationName: "إيجار",
  keywords: [
    "إيجار",
    "تأجير",
    "شقق للإيجار",
    "تأجير سيارات",
    "فساتين وبدل زفاف للإيجار",
    "خدمات منزلية",
    "فني تكييف",
    "سباك",
    "أسيوط",
    "مصر",
  ],
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    siteName: "إيجار",
    locale: "ar_EG",
    title: "إيجار | كل اللي تحتاجه للإيجار والخدمات",
    description:
      "أجر من شقة لعطلة، لقاعة لفرحك، لفني قريب منك. دوّر على اللي تحتاجه وتواصل مع المعلن مباشرة.",
  },
  twitter: {
    card: "summary",
    title: "إيجار | كل اللي تحتاجه للإيجار والخدمات",
    description:
      "أجر من شقة لعطلة، لقاعة لفرحك، لفني قريب منك. دوّر على اللي تحتاجه وتواصل مع المعلن مباشرة.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body
        className={`${cairo.className} bg-[#FBF9F6] text-[#18221D] antialiased`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
        <Analytics />
      </body>
    </html>
  );
}