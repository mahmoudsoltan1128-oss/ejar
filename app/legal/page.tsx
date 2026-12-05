"use client";

import React, { useState } from "react";
import Link from "next/link";

export default function LegalPage() {
  const [section, setSection] = useState<"terms" | "privacy">("terms");

  return (
    <div className="min-h-screen bg-[#FBF9F6] pb-16 text-[#18221D]">
      <header className="sticky top-0 z-30 border-b border-[#E6E0D6] bg-[#FBF9F6]/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-base font-extrabold text-[#FBF9F6]">
              إ
            </div>
            <div>
              <span className="text-lg font-extrabold text-[#1B4332]">
                إيجار
              </span>
              <span className="mr-2 hidden rounded-full bg-[#E8F3E2] px-2.5 py-0.5 text-xs font-semibold text-[#1B4332] sm:inline-block">
                الشروط والخصوصية
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="rounded-xl border border-[#1B4332] bg-white px-3.5 py-2 text-xs font-bold text-[#1B4332] transition hover:bg-[#EEF5EB] sm:text-sm"
          >
            ← العودة للإعلانات
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 sm:pt-8">
        <div className="mb-6 rounded-2xl border border-[#E6E0D6] bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-block rounded-full bg-[#E8F3E2] px-3 py-1 text-xs font-bold text-[#1B4332]">
                سوق التأجير والخدمات في مصر
              </span>
              <h1 className="mt-2 text-2xl font-extrabold text-[#1B4332] sm:text-3xl">
                شروط الاستخدام وسياسة الخصوصية
              </h1>
              <p className="mt-1 text-xs text-[#5A6660] sm:text-sm">
                آخر تحديث: ديسمبر 2026 — باستخدامك لمنصة إيجار فإنك توافق على
                هذه البنود.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-[#E4DEC9] bg-[#FBF9F6] p-1.5 sm:max-w-md">
            <button
              type="button"
              onClick={() => setSection("terms")}
              className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                section === "terms"
                  ? "bg-[#1B4332] text-white shadow-xs"
                  : "text-[#23332B] hover:bg-[#F3EFE8]"
              }`}
            >
              شروط الاستخدام
            </button>
            <button
              type="button"
              onClick={() => setSection("privacy")}
              className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                section === "privacy"
                  ? "bg-[#1B4332] text-white shadow-xs"
                  : "text-[#23332B] hover:bg-[#F3EFE8]"
              }`}
            >
              سياسة الخصوصية
            </button>
          </div>
        </div>

        {section === "terms" ? (
          <div className="space-y-4">
            <section className="rounded-2xl border border-[#E6E0D6] bg-white p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                1. طبيعة عمل منصة إيجار
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#384740]">
                منصة «إيجار» هي مساحة إلكترونية وسيطة لعرض وتصفح إعلانات
                التأجير (مثل العقارات، السيارات، القاعات، الملابس، والمعدات)
                والخدمات (مثل التصوير، التعليم، الصيانة، الاستشارات القانونية،
                والرعاية المنزلية) في مختلف محافظات مصر، وتتيح التواصل
                المباشر بين المعلن والعميل.
              </p>
            </section>

            <section className="rounded-2xl border border-[#E6E0D6] bg-white p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                2. مسؤولية المعلنين والمستخدمين
              </h2>
              <ul className="mt-2.5 list-disc space-y-2 pr-5 text-sm leading-relaxed text-[#384740]">
                <li>
                  يلتزم المعلن بأن تكون كافة البيانات والأسعار والصور وحالة
                  التوافر صحيحة ومحدثة ولا تضلّل الباحثين.
                </li>
                <li>
                  يتحمل طرفا التعامل (المعلن والعميل) كامل المسؤولية عن
                  الاتفاق النهائي، والمعاينة، والاستلام، والتسليم، وسداد
                  المستحقات أو التأمينات المتفق عليها خارج المنصة.
                </li>
                <li>
                  لا تُعد منصة إيجار طرفاً ضامناً أو مسؤولاً عن أي خلاف أو
                  تقصير يحدث بين المعلن والعميل أو عن دقة المعلومات المنشورة
                  من قِبل الغير.
                </li>
              </ul>
            </section>

            <section className="rounded-2xl border border-[#E6E0D6] bg-white p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                3. المحتوى المحظور والمخالفات
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#384740]">
                يُمنع منعاً باتاً نشر أي إعلانات وهمية، أو أرقام هواتف غير
                صحيحة، أو انتحال صفة، أو أي محتوى غير قانوني أو غير لائق أو
                ينتهك حقوق الآخرين.
              </p>
            </section>

            <section className="rounded-2xl border border-[#E6E0D6] bg-white p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                4. البلاغات وحق الإدارة في الحذف أو الإيقاف
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#384740]">
                يمكن لأي زائر الإبلاغ عن إعلان مخالف مباشرة من صفحة تفاصيل
                الإعلان. وتحتفظ إدارة «إيجار» بالحق الكامل في مراجعة البلاغات،
                وتعديل أو إخفاء أو حذف أي إعلان أو تقييم مخالف فوراً دون
                التزام مسبق بإخطار المعلن.
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-4">
            <section className="rounded-2xl border border-[#E6E0D6] bg-white p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                1. البيانات التي نجمعها
              </h2>
              <ul className="mt-2.5 list-disc space-y-2 pr-5 text-sm leading-relaxed text-[#384740]">
                <li>
                  بيانات الحساب والمعلن: مثل البريد الإلكتروني لتسجيل الدخول،
                  واسم المعلن أو النشاط، والمحافظة والمنطقة، ورقم الهاتف/الواتساب
                  الذي يختار المعلن إظهاره في إعلاناته.
                </li>
                <li>
                  بيانات الإعلانات والصور والتقييمات التي يضيفها المستخدمون على
                  المنصة.
                </li>
                <li>
                  بيانات البلاغات: سبب البلاغ، وأي تفاصيل إضافية أو رقم هاتف
                  اختياري يكتبه المُبلِغ للمساعدة في التحقق.
                </li>
              </ul>
            </section>

            <section className="rounded-2xl border border-[#E6E0D6] bg-white p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                2. كيف نستخدم هذه البيانات
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#384740]">
                نستخدم البيانات لتشغيل المنصة وعرض الإعلانات للباحثين، وتمكين
                المعلنين من إدارة إعلاناتهم ومتابعة إحصائيات المشاهدات
                والتواصل، ومراجعة البلاغات والحفاظ على جودة وأمان المحتوى. لا
                نبيع بيانات المستخدمين لأطراف خارجية لأغراض دعائية.
              </p>
            </section>

            <section className="rounded-2xl border border-[#E6E0D6] bg-white p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                3. حماية البيانات وإدارة الإعلانات
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#384740]">
                تعتمد المنصة على بنية قاعدة بيانات آمنة وصلاحيات وصول تحمي
                إدارة حسابات وإعلانات المعلنين. ويمكن للمعلن تعديل بيانات
                إعلاناته أو حذفها في أي وقت من لوحة التحكم.
              </p>
            </section>

            <section className="rounded-2xl border border-[#E6E0D6] bg-white p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                4. التعديلات والتواصل
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#384740]">
                قد نقوم بتحديث شروط الاستخدام وسياسة الخصوصية من وقت لآخر لتتوافق
                مع تطوير المنصة، ويُعد استمرار استخدامك للموقع بعد نشر التحديثات
                قبولاً لها.
              </p>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}