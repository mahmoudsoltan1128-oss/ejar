const WHATSAPP = "201554446945";
const WHATSAPP_DISPLAY = "01554446945";
const MESSAGE = "السلام عليكم، عندي استفسار عن منصة إيجار";

const WHATSAPP_URL = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
  MESSAGE
)}`;

const SOCIALS = [
  {
    label: "فيسبوك",
    href: "https://www.facebook.com/profile.php?id=61597319258034",
  },
  {
    label: "إنستجرام",
    href: "https://www.instagram.com/ejarsultan3/",
  },
  {
    label: "إكس (تويتر)",
    href: "https://x.com/ejar28eg",
  },
];

export default function ContactUs() {
  return (
    <>
      <section className="mx-auto max-w-3xl px-4 py-10">
        <h2 className="mb-2 text-xl font-bold text-[#18221D]">تواصل معنا</h2>
        <p className="mb-5 text-sm leading-7 text-[#384740]">
          عندك استفسار أو محتاج مساعدة في إضافة إعلانك؟ كلمنا على واتساب أو
          تابعنا على مواقع التواصل.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white"
          >
            💬 واتساب:{" "}
            <span dir="ltr" className="inline-block">
              {WHATSAPP_DISPLAY}
            </span>
          </a>

          {SOCIALS.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-[#1B4332] bg-white px-5 py-2.5 text-sm font-bold text-[#1B4332] hover:bg-[#FBF9F6]"
            >
              {s.label}
            </a>
          ))}
        </div>
      </section>

      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="تواصل معنا على واتساب"
        className="fixed bottom-24 left-4 z-40 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-lg sm:bottom-6"
      >
        <span aria-hidden="true">💬</span>
        <span>تواصل معنا</span>
      </a>
    </>
  );
}