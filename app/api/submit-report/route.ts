import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHmac } from "crypto";

// أقصى عدد بلاغات لنفس الشخص في الساعة (عدّل الرقم لو احتجت)
const HOURLY_LIMIT = 5;
// أقصى عدد بلاغات لنفس الشخص على نفس الإعلان خلال 24 ساعة
const PER_LISTING_LIMIT = 1;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const KEEP_LOG_MS = 7 * DAY_MS;

// قص أي نص طويل عشان محدش يبعت حجم ضخم
const clip = (value: unknown, max: number) => String(value ?? "").slice(0, max);

// بصمة مشفّرة للـ IP (مانخزنش الـ IP نفسه)
function clientKey(request: Request, secret: string) {
  const ip =
    request.headers.get("x-real-ip") ||
    (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "unknown";
  return createHmac("sha256", secret).update(ip).digest("hex");
}

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "إعدادات السيرفر غير مكتملة" },
        { status: 500 }
      );
    }

    // 1) قراءة البيانات والتحقق منها
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
    }

    const listingId = Number(body.listing_id);
    const reason = clip(body.reason, 100).trim();
    const details = clip(body.details, 1000).trim();
    const reporterPhone = clip(body.reporter_phone, 20).replace(/\D/g, "");

    if (!Number.isInteger(listingId) || listingId <= 0) {
      return NextResponse.json({ error: "الإعلان غير صالح" }, { status: 400 });
    }
    if (!reason) {
      return NextResponse.json(
        { error: "اختار سبب البلاغ" },
        { status: 400 }
      );
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 2) الإعلان لازم يكون موجود
    const { data: listing, error: listingError } = await admin
      .from("listings")
      .select("id")
      .eq("id", listingId)
      .maybeSingle();

    if (listingError) {
      console.error("submit-report listing lookup error:", listingError.message);
      return NextResponse.json(
        { error: "تعذر إرسال البلاغ حالياً" },
        { status: 500 }
      );
    }
    if (!listing) {
      return NextResponse.json(
        { error: "الإعلان مش موجود" },
        { status: 404 }
      );
    }

    // 3) حد المحاولات: نسجّل المحاولة الأول وبعدين نعدّ
    const key = clientKey(request, serviceKey);
    const now = Date.now();
    const hourAgo = new Date(now - HOUR_MS).toISOString();
    const dayAgo = new Date(now - DAY_MS).toISOString();

    const { error: logError } = await admin
      .from("rate_limit_log")
      .insert({ kind: "report", key, listing_id: listingId });

    if (logError) {
      console.error("submit-report log error:", logError.message);
      return NextResponse.json(
        { error: "تعذر إرسال البلاغ حالياً" },
        { status: 500 }
      );
    }

    const { count: hourCount, error: hourError } = await admin
      .from("rate_limit_log")
      .select("id", { count: "exact", head: true })
      .eq("kind", "report")
      .eq("key", key)
      .gte("created_at", hourAgo);

    const { count: listingCount, error: listingCountError } = await admin
      .from("rate_limit_log")
      .select("id", { count: "exact", head: true })
      .eq("kind", "report")
      .eq("key", key)
      .eq("listing_id", listingId)
      .gte("created_at", dayAgo);

    if (hourError || listingCountError) {
      console.error(
        "submit-report count error:",
        hourError?.message || listingCountError?.message
      );
      return NextResponse.json(
        { error: "تعذر إرسال البلاغ حالياً" },
        { status: 500 }
      );
    }

    // العدّ هنا بيشمل المحاولة الحالية، فالحد بيتخطى لما العدد يزيد عنه
    if ((listingCount ?? 0) > PER_LISTING_LIMIT) {
      return NextResponse.json(
        { error: "انت بلّغت عن الإعلان ده قبل كده" },
        { status: 429 }
      );
    }
    if ((hourCount ?? 0) > HOURLY_LIMIT) {
      return NextResponse.json(
        { error: "بعتّ بلاغات كتير في وقت قصير. جرّب تاني بعد شوية" },
        { status: 429 }
      );
    }

    // تنضيف دوري للسجلات القديمة
    if (Math.random() < 0.02) {
      await admin
        .from("rate_limit_log")
        .delete()
        .lt("created_at", new Date(now - KEEP_LOG_MS).toISOString());
    }

    // 4) إضافة البلاغ (الحالة دايماً open من السيرفر)
    const { error: insertError } = await admin.from("reports").insert({
      listing_id: listingId,
      reason,
      details: details || null,
      reporter_phone: reporterPhone || null,
      status: "open",
    });

    if (insertError) {
      console.error("submit-report insert error:", insertError.message);
      return NextResponse.json(
        { error: "تعذر إرسال البلاغ حالياً" },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("submit-report error:", err);
    return NextResponse.json(
      { error: "حدث خطأ غير متوقع" },
      { status: 500 }
    );
  }
}