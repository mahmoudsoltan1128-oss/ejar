import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// الحد الأقصى لاستخدام الذكاء الاصطناعي لكل معلن في اليوم
const DAILY_LIMIT = 10;

// قص أي نص طويل عشان محدش يبعت حجم ضخم
const clip = (value: unknown, max: number) => String(value ?? "").slice(0, max);

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "مفتاح الذكاء الاصطناعي غير مضبوط على السيرفر" },
        { status: 500 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json(
        { error: "إعدادات الاتصال بقاعدة البيانات غير مكتملة" },
        { status: 500 }
      );
    }

    // 1) لازم المستخدم يكون مسجّل دخول
    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";

    if (!token) {
      return NextResponse.json(
        { error: "سجّل دخولك الأول عشان تستخدم الذكاء الاصطناعي" },
        { status: 401 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } =
      await supabase.auth.getUser(token);

    if (userError || !userData?.user) {
      return NextResponse.json(
        { error: "انتهت الجلسة، سجّل دخولك تاني" },
        { status: 401 }
      );
    }

    const userId = userData.user.id;

    // 2) الحد اليومي لكل مستخدم
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { count, error: countError } = await supabase
      .from("ai_usage")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since);

    if (countError) {
      console.error("ai_usage count error:", countError.message);
      return NextResponse.json(
        { error: "تعذر التحقق من الحد اليومي، حاول بعد شوية" },
        { status: 500 }
      );
    }

    if ((count ?? 0) >= DAILY_LIMIT) {
      return NextResponse.json(
        {
          error: `وصلت للحد اليومي (${DAILY_LIMIT} مرات). جرّب تاني بكرة`,
        },
        { status: 429 }
      );
    }

    const { error: insertError } = await supabase
      .from("ai_usage")
      .insert({ user_id: userId });

    if (insertError) {
      console.error("ai_usage insert error:", insertError.message);
      return NextResponse.json(
        { error: "تعذر تسجيل الاستخدام، حاول بعد شوية" },
        { status: 500 }
      );
    }

    // 3) قراءة البيانات مع تحديد أقصى طول لكل حقل
    const body = await request.json();

    const categoryLabel = clip(body.categoryLabel, 100);
    const governorate = clip(body.governorate, 100);
    const area = clip(body.area, 150);
    const provider = clip(body.provider, 150);
    const specialty = clip(body.specialty, 150);
    const experience = clip(body.experience, 100);
    const price = clip(body.price, 50);
    const unit = clip(body.unit, 50);
    const title = clip(body.title, 200);
    const notes = clip(body.notes, 1500);
    const isPerson = Boolean(body.isPerson);
    const modes: string[] = Array.isArray(body.modes)
      ? body.modes.slice(0, 20).map((m: unknown) => clip(m, 60))
      : [];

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
- المميزات المختارة: ${modes.length > 0 ? modes.join("، ") : "لا يوجد"}
- السعر: ${price ? `${price} ${unit || ""}` : "السعر عند التواصل"}
- العنوان المبدئي: ${title || "لا يوجد"}
- ملاحظات المعلن: ${notes || "لا يوجد"}

أعد الرد بصيغة JSON فقط بهذا الشكل الدقيق:
{"title": "العنوان المقترح هنا", "description": "الوصف الإعلاني المقترح هنا"}`;

    // 4) استدعاء Gemini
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
      // التفاصيل في Vercel Logs بس، مش بتتبعت للمتصفح
      console.error("Gemini error:", response.status, errText);
      return NextResponse.json(
        { error: "تعذر الاتصال بـ Gemini API" },
        { status: 502 }
      );
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    const parsed = JSON.parse(rawText);

    return NextResponse.json({
      title: String(parsed.title || "").trim(),
      description: String(parsed.description || "").trim(),
    });
  } catch (err) {
    console.error("enhance-listing error:", err);
    return NextResponse.json(
      { error: "حدث خطأ أثناء تحسين الإعلان بالذكاء الاصطناعي" },
      { status: 500 }
    );
  }
}