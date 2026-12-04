import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "مفتاح الذكاء الاصطناعي غير مضبوط على السيرفر" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const {
      categoryLabel,
      governorate,
      area,
      provider,
      specialty,
      experience,
      modes,
      price,
      unit,
      title,
      notes,
      isPerson,
    } = body;

    const prompt = `أنت خبير تسويق وكتابة إعلانات عقارية وخدمية في مصر لمنصة اسمها «إيجار».
المعلن كتب بيانات أولية بالعامية أو باختصار، ومطلوب منك صياغة:
1. عنوان إعلان احترافي وجذاب ومختصر (أقل من 70 حرف، بدون علامات تنصيص أو نجوم).
2. وصف إعلاني مقنع ومنظم باللهجة المصرية الراقية المفهومة يوضح المميزات ويشجع العميل على التواصل عبر واتساب (من 3 إلى 4 أسطر واضحة بدون رموز Markdown مثل ** أو #).

بيانات المعلن:
- القسم: ${categoryLabel || "عام"}
- نوع الإعلان: ${isPerson ? "مقدم خدمة / شخص" : "تأجير غرض / مكان"}
- المحافظة والمنطقة: ${governorate || ""} - ${area || ""}
- اسم المعلن: ${provider || "غير محدد"}
- التخصص: ${specialty || "غير محدد"}
- الخبرة: ${experience || "غير محدد"}
- المميزات المختارة: ${Array.isArray(modes) && modes.length > 0 ? modes.join("، ") : "لا يوجد"}
- السعر: ${price ? `${price} ${unit || ""}` : "السعر عند التواصل"}
- العنوان المبدئي: ${title || "لا يوجد"}
- ملاحظات المعلن: ${notes || "لا يوجد"}

أعد الرد بصيغة JSON فقط بهذا الشكل الدقيق:
{"title": "العنوان المقترح هنا", "description": "الوصف الإعلاني المقترح هنا"}`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini error:", response.status, errText);
      return NextResponse.json(
        { error: "تعذر الاتصال بـ Gemini API", details: errText },
        { status: 502 }
      );
    }

    const data = await response.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    const parsed = JSON.parse(rawText);

    return NextResponse.json({
      title: String(parsed.title || "").trim(),
      description: String(parsed.description || "").trim(),
    });
  } catch {
    return NextResponse.json(
      { error: "حدث خطأ أثناء تحسين الإعلان بالذكاء الاصطناعي" },
      { status: 500 }
    );
  }
}