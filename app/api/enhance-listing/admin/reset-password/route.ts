import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// نفس إيميل الأدمن المستخدم في app/page.tsx
const ADMIN_EMAIL = "mahmoudsoltan1128@gmail.com";

export async function POST(req: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: "إعدادات السيرفر ناقصة (SUPABASE_SERVICE_ROLE_KEY)" },
      { status: 500 }
    );
  }

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // التأكد إن اللي بيطلب هو الأدمن فعلاً
  const { data: caller, error: callerError } = await admin.auth.getUser(token);
  if (
    callerError ||
    caller.user?.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()
  ) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
  }

  let body: { email?: unknown; newPassword?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const newPassword =
    typeof body.newPassword === "string" ? body.newPassword : "";

  if (!email.includes("@")) {
    return NextResponse.json({ error: "الحساب غير صالح" }, { status: 400 });
  }
  if (newPassword.length < 6) {
    return NextResponse.json(
      { error: "كلمة المرور يجب ألا تقل عن 6 أحرف" },
      { status: 400 }
    );
  }

  // البحث عن المستخدم بالإيميل (الرقم بيتحوّل لإيميل داخلي قبل ما يوصل هنا)
  let userId: string | null = null;
  for (let page = 1; page <= 50 && !userId; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const found = data.users.find((u) => u.email?.toLowerCase() === email);
    if (found) userId = found.id;
    if (data.users.length < 200) break;
  }

  if (!userId) {
    return NextResponse.json(
      { error: "مفيش حساب بالرقم أو الإيميل ده" },
      { status: 404 }
    );
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
    password: newPassword,
  });
  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}