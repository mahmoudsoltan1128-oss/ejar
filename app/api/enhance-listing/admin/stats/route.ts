import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const ADMIN_EMAIL = "mahmoudsoltan1128@gmail.com";
const PHONE_EMAIL_DOMAIN = "phone.ejar.app";

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return NextResponse.json(
        { error: "إعدادات السيرفر غير مكتملة" },
        { status: 500 }
      );
    }

    const userClient = createClient(supabaseUrl, anonKey);
    const { data: userData, error: userError } =
      await userClient.auth.getUser(token);

    const callerEmail = (userData?.user?.email || "").trim().toLowerCase();
    if (userError || !callerEmail || callerEmail !== ADMIN_EMAIL.toLowerCase()) {
      return NextResponse.json({ error: "صلاحية الأدمن فقط" }, { status: 403 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: listData, error: listError } =
      await adminClient.auth.admin.listUsers({ page: 1, perPage: 200 });

    if (listError) {
      return NextResponse.json(
        { error: "تعذر قراءة بيانات المستخدمين: " + listError.message },
        { status: 500 }
      );
    }

    const users = listData?.users ?? [];
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();
    const sevenDaysMs = now - 7 * 24 * 60 * 60 * 1000;

    let todayCount = 0;
    let last7DaysCount = 0;
    let phoneUsersCount = 0;
    let emailUsersCount = 0;

    for (const u of users) {
      const createdMs = u.created_at ? new Date(u.created_at).getTime() : 0;
      if (createdMs >= todayMs) todayCount += 1;
      if (createdMs >= sevenDaysMs) last7DaysCount += 1;

      const em = (u.email || "").toLowerCase();
      if (em.endsWith(`@${PHONE_EMAIL_DOMAIN}`)) {
        phoneUsersCount += 1;
      } else if (em) {
        emailUsersCount += 1;
      }
    }

    const recentUsers = [...users]
      .sort(
        (a, b) =>
          new Date(b.created_at || 0).getTime() -
          new Date(a.created_at || 0).getTime()
      )
      .slice(0, 10)
      .map((u) => {
        const rawEmail = u.email || "";
        const isPhone = rawEmail
          .toLowerCase()
          .endsWith(`@${PHONE_EMAIL_DOMAIN}`);
        const account = isPhone
          ? rawEmail.slice(0, -(PHONE_EMAIL_DOMAIN.length + 1))
          : rawEmail;
        return {
          id: u.id,
          account,
          isPhone,
          createdAt: u.created_at || null,
          lastSignInAt: u.last_sign_in_at || null,
        };
      });

    return NextResponse.json({
      totalUsers: users.length,
      todayCount,
      last7DaysCount,
      phoneUsersCount,
      emailUsersCount,
      recentUsers,
    });
  } catch {
    return NextResponse.json(
      { error: "حدث خطأ غير متوقع" },
      { status: 500 }
    );
  }
}