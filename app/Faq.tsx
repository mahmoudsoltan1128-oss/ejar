const faqs = [
  {
    q: "ما هي منصة إيجار؟",
    a: "إيجار منصة مصرية لإيجار الأشياء وطلب الخدمات، تبدأ من أسيوط. تقدر تدوّر على اللي تحتاجه وتتواصل مع المعلن مباشرة.",
  },
  {
    q: "إيه اللي أقدر أدوّر عليه في إيجار؟",
    a: "شقق وقاعات وسيارات وفساتين وبدل زفاف، وكمان فنيين وخدمات منزلية زي فني التكييف والسباك.",
  },
  {
    q: "هتواصل مع صاحب الإعلان إزاي؟",
    a: "التواصل بيتم مباشرة مع المعلن من غير وسيط، وتتفقوا على التفاصيل والسعر بينكم.",
  },
  {
    q: "إيجار بيغطي أنهي مناطق؟",
    a: "المنصة بتبدأ من أسيوط وبتتوسع في باقي محافظات مصر.",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function Faq() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <h2 className="mb-6 text-2xl font-bold text-[#18221D]">
        أسئلة شائعة عن إيجار
      </h2>
      <div className="space-y-3">
        {faqs.map((f) => (
          <details
            key={f.q}
            className="rounded-xl border border-[#18221D]/10 bg-white p-4"
          >
            <summary className="cursor-pointer font-semibold text-[#18221D]">
              {f.q}
            </summary>
            <p className="mt-3 leading-7 text-[#18221D]/80">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}