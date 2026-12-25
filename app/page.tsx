"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "./lib/supabase";
import Faq from "./Faq";
import CategoryLinks from "./CategoryLinks";
import ContactUs from "./ContactUs";

// البريد الإلكتروني الخاص بصلاحية الأدمن الكاملة من المتصفح
const ADMIN_EMAIL = "mahmoudsoltan1128@gmail.com";

function isAdminEmail(email: string | null | undefined): boolean {
  const adminClean = ADMIN_EMAIL.trim().toLowerCase();
  const currentClean = (email ?? "").trim().toLowerCase();
  if (!adminClean || !currentClean) return false;
  return currentClean === adminClean;
}

// حدث التثبيت الخاص بالمتصفحات المبنية على Chromium (مش موجود في أنواع TypeScript الافتراضية)
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

// علشان بانر التثبيت يظهر مرة واحدة بس لكل جهاز
const INSTALL_BANNER_KEY = "ejar_install_banner_seen";

// رابط مشاركة الإعلان (بيفتح الإعلان مباشرة لما حد يدخل عليه)
function getShareUrl(id: number): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/share/${id}`;
}

// دخول برقم الموبايل: الرقم بيتحوّل في الخلفية لإيميل داخلي ويشتغل على نفس نظام Supabase
const PHONE_EMAIL_DOMAIN = "phone.ejar.app";

type LoginId = { email: string; isPhone: boolean };

// بيقبل إيميل أو رقم موبايل مصري (01xxxxxxxxx أو +20...) ويرجّع الإيميل المناسب
function parseLoginId(raw: string): LoginId | null {
  const value = raw.trim();
  if (!value) return null;

  if (value.includes("@")) {
    return { email: value, isPhone: false };
  }

  // تحويل الأرقام العربية/الهندية لأرقام إنجليزية ثم حذف أي رموز
  let digits = value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, "");

  if (digits.startsWith("0020")) digits = digits.slice(4);
  else if (digits.startsWith("20") && digits.length === 12) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith("1")) digits = "0" + digits;

  if (!/^01[0125]\d{8}$/.test(digits)) return null;
  return { email: `${digits}@${PHONE_EMAIL_DOMAIN}`, isPhone: true };
}

// عرض الحساب للمستخدم: الرقم بدل الإيميل الداخلي
function displayAccount(email: string | null | undefined): string {
  const e = email ?? "";
  return e.endsWith(`@${PHONE_EMAIL_DOMAIN}`)
    ? e.slice(0, -(PHONE_EMAIL_DOMAIN.length + 1))
    : e;
}

type CategoryKey =
  | "all"
  | "realestate"
  | "events"
  | "gifts"
  | "repair"
  | "fashion"
  | "photography"
  | "vehicles"
  | "trades"
  | "education"
  | "legal"
  | "medical"
  | "beauty"
  | "barber"
  | "cleaning"
  | "moving"
  | "carservice"
  | "homefood"
  | "tailor"
  | "care"
  | "fitness"
  | "design"
  | "eventhost"
  | "appliances"
  | "construction"
  | "eventgear"
  | "medequip"
  | "sports"
  | "production"
  | "office"
  | "agri"
  | "kids"
  | "restaurants"
  | "marine"
  | "animals"
  | "industrial"
  | "spaces"
  | "services";

type RealCategory = Exclude<CategoryKey, "all">;
type SortOption = "random" | "newest" | "price_asc" | "price_desc" | "rating";

const REPORT_REASONS = [
  "رقم خاطئ",
  "إعلان وهمي/نصب",
  "محتوى غير لائق",
] as const;

type ReportReason = (typeof REPORT_REASONS)[number];

interface Listing {
  id: number;
  title: string;
  category: RealCategory;
  categoryLabel: string;
  governorate: string;
  area: string;
  price: string;
  unit: string;
  verified: boolean;
  available: boolean;
  provider: string;
  phone: string;
  highlight: string;
  imageUrl?: string;
  imageUrls: string[];
  views: number;
  whatsappClicks: number;
  dealType: DealType;
  userId?: string;
  isMine?: boolean;
  // مدة صلاحية الإعلان: daysLeft = null يعني مفيش تاريخ انتهاء محفوظ
  expiresAt?: string;
  daysLeft: number | null;
  isExpired: boolean;
}

// المفضلة بتتحفظ على نفس الجهاز (من غير ما المستخدم يسجّل دخول)
const FAVORITES_KEY = "ejar_favorites";

// الإعلان بيفضل ظاهر للزوار المدة دي، وبعدها يتخفي لحد ما صاحبه يجدده
const LISTING_LIFETIME_DAYS = 30;
// بنظهر تنبيه «ينتهي قريباً» وزر التجديد قبل الانتهاء بالأيام دي
const RENEW_WARNING_DAYS = 7;

interface Review {
  id: number;
  listing_id: number;
  rating: number;
  comment: string | null;
  reviewer: string | null;
  created_at?: string;
}

interface ListingReport {
  id: number;
  listing_id: number;
  reason: string;
  details: string | null;
  reporter_phone: string | null;
  status: string;
  created_at: string;
}

interface AdvertiserProfile {
  display_name: string;
  governorate: string;
  area: string;
  phone: string;
}

interface AdminUserSummary {
  id: string;
  account: string;
  isPhone: boolean;
  createdAt: string | null;
  lastSignInAt: string | null;
}

interface AdminUserStats {
  totalUsers: number;
  todayCount: number;
  last7DaysCount: number;
  phoneUsersCount: number;
  emailUsersCount: number;
  recentUsers: AdminUserSummary[];
}

const EGYPT_GOVERNORATES = [
  "أسيوط",
  "القاهرة",
  "الجيزة",
  "الإسكندرية",
  "الدقهلية",
  "الشرقية",
  "المنوفية",
  "القليوبية",
  "البحيرة",
  "الغربية",
  "بور سعيد",
  "دمياط",
  "الإسماعيلية",
  "السويس",
  "كفر الشيخ",
  "الفيوم",
  "بني سويف",
  "المنيا",
  "سوهاج",
  "قنا",
  "الأقصر",
  "أسوان",
  "البحر الأحمر",
  "الوادي الجديد",
  "مطروح",
  "شمال سيناء",
  "جنوب سيناء",
];

// أشهر المناطق المقترحة لتوحيد الأسماء عند إضافة الإعلانات
const POPULAR_AREAS: Record<string, string[]> = {
  أسيوط: [
    "شارع سيتي",
    "شارع الجمهورية",
    "شارع الهلالي",
    "فريال",
    "شركة فريال",
    "يسري راغب",
    "الأزهر",
    "الوليدية",
    "الحمراء",
    "النميس",
    "مدخل أسيوط",
    "أسيوط الجديدة",
    "ميدان المحطة",
    "المعلمين",
    "الأربعين",
    "منقباد",
    "ديروط",
    "القوصية",
    "منفلوط",
    "أبوتيج",
    "صدفا",
    "الغنايم",
    "ساحل سليم",
    "البداري",
    "أبنوب",
    "الفتح",
  ],
  القاهرة: [
    "مدينة نصر",
    "مصر الجديدة",
    "المعادي",
    "التجمع الخامس",
    "الرحاب",
    "مدينتي",
    "الشروق",
    "وسط البلد",
    "الزمالك",
    "شبرا",
    "حلوان",
    "المقطم",
    "العباسية",
    "الزيتون",
    "عين شمس",
    "المطرية",
    "السيدة زينب",
  ],
  الجيزة: [
    "الهرم",
    "فيصل",
    "المهندسين",
    "الدقي",
    "العجوزة",
    "6 أكتوبر",
    "الشيخ زايد",
    "إمبابة",
    "بولاق الدكرور",
    "العمرانية",
    "حدائق الأهرام",
  ],
  الإسكندرية: [
    "سموحة",
    "سيدي بشر",
    "المنتزه",
    "العجمي",
    "المندرة",
    "محرم بك",
    "ميامي",
    "الإبراهيمية",
    "كليوباترا",
    "العصافرة",
    "الورديان",
    "برج العرب",
  ],
  المنيا: [
    "ملوي",
    "سمالوط",
    "أبو قرقاص",
    "مغاغة",
    "بني مزار",
    "العدوة",
    "مطاي",
    "دير مواس",
    "المنيا الجديدة",
  ],
  سوهاج: [
    "أخميم",
    "طهطا",
    "جرجا",
    "المراغة",
    "البلينا",
    "دار السلام",
    "طما",
    "المنشأة",
    "جهينة",
    "ساقلتة",
    "سوهاج الجديدة",
  ],
  قنا: [
    "نجع حمادي",
    "قوص",
    "دشنا",
    "فرشوط",
    "أبوتشت",
    "نقادة",
    "الوقف",
    "قفط",
    "قنا الجديدة",
  ],
  الأقصر: [
    "إسنا",
    "أرمنت",
    "الطود",
    "القرنة",
    "البياضية",
    "الزينية",
  ],
  أسوان: [
    "كوم أمبو",
    "إدفو",
    "دراو",
    "نصر النوبة",
    "كلابشة",
    "أسوان الجديدة",
  ],
  "بني سويف": [
    "الواسطى",
    "ناصر",
    "إهناسيا",
    "ببا",
    "الفشن",
    "سمسطا",
    "بني سويف الجديدة",
  ],
  الفيوم: [
    "إطسا",
    "طامية",
    "سنورس",
    "يوسف الصديق",
    "أبشواي",
    "الفيوم الجديدة",
  ],
};

// توحيد شكل اسم المنطقة علشان "الحمراء" و"الحمرا" و"  الحمراء " يتحسبوا منطقة واحدة
function normalizeAreaKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ");
}

// لو المنطقة المكتوبة موجودة بشكل تاني في القايمة، نستخدم الشكل الموحّد
function canonicalArea(raw: string, known: string[]): string {
  const name = raw.trim();
  if (!name) return name;
  const key = normalizeAreaKey(name);
  return known.find((k) => normalizeAreaKey(k) === key) ?? name;
}

// فلاتر المدرسين: المادة والمرحلة (بتدوّر في عنوان الإعلان ووصفه)
const EDU_SUBJECTS: { key: string; label: string; words: string[] }[] = [
  { key: "english", label: "إنجليزي", words: ["انجليز", "english"] },
  { key: "math", label: "رياضيات", words: ["رياضيات", "math", "جبر", "هندسة", "تفاضل"] },
  { key: "arabic", label: "عربي", words: ["عربي", "نحو", "arabic"] },
  { key: "science", label: "علوم", words: ["علوم"] },
  { key: "physics", label: "فيزياء", words: ["فيزياء", "physics"] },
  { key: "chemistry", label: "كيمياء", words: ["كيمياء", "chemistry"] },
  { key: "biology", label: "أحياء", words: ["أحياء", "biology"] },
  { key: "french", label: "فرنساوي", words: ["فرنس", "french"] },
  { key: "german", label: "ألماني", words: ["الماني", "المانية", "german"] },
  { key: "social", label: "دراسات", words: ["دراسات", "تاريخ", "جغرافيا"] },
  { key: "computer", label: "حاسب", words: ["حاسب", "كمبيوتر", "برمج", "computer"] },
  { key: "quran", label: "قرآن", words: ["قرآن", "تجويد", "تحفيظ"] },
];

const EDU_STAGES: { key: string; label: string; words: string[] }[] = [
  { key: "kg", label: "حضانة", words: ["حضان", "kg"] },
  { key: "primary", label: "ابتدائي", words: ["ابتدا"] },
  { key: "prep", label: "إعدادي", words: ["اعداد"] },
  { key: "secondary", label: "ثانوي", words: ["ثانو"] },
  { key: "university", label: "جامعي", words: ["جامعي"] },
];

// هل النص (بعد التوحيد) فيه أي كلمة من القايمة؟
function matchesAnyWord(normalizedText: string, words: string[]): boolean {
  return words.some((w) => normalizedText.includes(normalizeAreaKey(w)));
}

type CategoryGroup = "rent" | "service";

// نوع العملية: إيجار أو بيع (الخدمات ليها نوع تاني بيتحدد من القسم نفسه)
type DealType = "rent" | "sale";

// الأقسام اللي بنسمح فيها بالبيع جنب الإيجار
const SALE_CATEGORIES: RealCategory[] = [
  "realestate",
  "gifts",
  "vehicles",
  "appliances",
  "fashion",
  "construction",
  "production",
  "kids",
  "animals",
  "marine",
  "medequip",
  "sports",
];
const canSellCategory = (cat: RealCategory) => SALE_CATEGORIES.includes(cat);

// تابات الصفحة الرئيسية: تأجير | بيع | خدمات
type ListingMode = "rent" | "sale" | "service";

const CATEGORIES: {
  key: CategoryKey;
  label: string;
  group?: CategoryGroup;
  icon?: string;
}[] = [
  { key: "all", label: "الكل" },
  { key: "realestate", label: "عقارات وشقق", group: "rent", icon: "🏠" },
  { key: "events", label: "قاعات ومناسبات", group: "rent", icon: "🏛️" },
  { key: "gifts", label: "هدايا ومناسبات", group: "rent", icon: "🎁" },
  { key: "fashion", label: "بدل وفساتين", group: "rent", icon: "👗" },
  { key: "photography", label: "خدمات تصوير (مصورين)", group: "service", icon: "📸" },
  { key: "vehicles", label: "سيارات ومركبات", group: "rent", icon: "🚗" },
  { key: "trades", label: "فنيون وحرفيون", group: "service", icon: "🔧" },
  { key: "repair", label: "صيانة أجهزة وتلفزيونات", group: "service", icon: "📺" },
  { key: "education", label: "خدمات تعليمية (مدرسين)", group: "service", icon: "📚" },
  { key: "legal", label: "خدمات قانونية", group: "service", icon: "⚖️" },
  { key: "medical", label: "خدمات طبية منزلية", group: "service", icon: "👩‍⚕️" },
  { key: "beauty", label: "تجميل وميك أب وكوافير", group: "service", icon: "💄" },
  { key: "barber", label: "حلاقة وعناية رجالي", group: "service", icon: "💈" },
  { key: "cleaning", label: "تنظيف ومكافحة حشرات", group: "service", icon: "🧹" },
  { key: "moving", label: "نقل أثاث وتوصيل", group: "service", icon: "🚚" },
  { key: "carservice", label: "خدمات سيارات", group: "service", icon: "🚘" },
  { key: "homefood", label: "أكل منزلي وحلويات وبوفيهات", group: "service", icon: "🍰" },
  { key: "tailor", label: "خياطة وتفصيل", group: "service", icon: "🧵" },
  { key: "care", label: "رعاية أطفال ومسنين", group: "service", icon: "👶" },
  { key: "fitness", label: "مدربين لياقة ورياضة", group: "service", icon: "🏋️" },
  { key: "design", label: "تصميم وبرمجة وتسويق", group: "service", icon: "💻" },
  { key: "eventhost", label: "تنظيم حفلات ودي جي", group: "service", icon: "🎤" },
  { key: "appliances", label: "أجهزة منزلية وأثاث", group: "rent", icon: "🛋️" },
  { key: "construction", label: "معدات بناء ومقاولات", group: "rent", icon: "🏗️" },
  { key: "eventgear", label: "مستلزمات أفراح ومناسبات", group: "rent", icon: "🎉" },
  { key: "medequip", label: "معدات طبية وصحية", group: "rent", icon: "🩺" },
  { key: "sports", label: "رياضة وترفيه ورحلات", group: "rent", icon: "⚽" },
  { key: "production", label: "كاميرات ومعدات إنتاج", group: "rent", icon: "📷" },
  { key: "office", label: "تعليم ومكاتب وأعمال", group: "rent", icon: "🎓" },
  { key: "agri", label: "زراعة وصناعة ولوجستيات", group: "rent", icon: "🚜" },
  { key: "kids", label: "مستلزمات أطفال ورضع", group: "rent", icon: "🍼" },
  { key: "restaurants", label: "مطاعم وكافيهات وفنادق", group: "rent", icon: "🍽️" },
  { key: "marine", label: "مراكب وأنشطة بحرية", group: "rent", icon: "⛵" },
  { key: "animals", label: "حيوانات ومواشي", group: "rent", icon: "🐎" },
  { key: "industrial", label: "طاقة وصناعة متخصصة", group: "rent", icon: "⚙️" },
  { key: "spaces", label: "مساحات ولوحات إعلانية", group: "rent", icon: "📐" },
  { key: "services", label: "خدمات ومعدات", group: "rent", icon: "🧰" },
];

const RENT_QUICK: RealCategory[] = [
  "realestate",
  "vehicles",
  "fashion",
  "events",
  "eventgear",
  "appliances",
  "construction",
];

const groupOf = (k: RealCategory): CategoryGroup =>
  CATEGORIES.find((c) => c.key === k)?.group ?? "rent";

const modeOf = (item: { category: RealCategory; dealType: DealType }): ListingMode =>
  groupOf(item.category) === "service"
    ? "service"
    : item.dealType === "sale"
    ? "sale"
    : "rent";

interface CategoryFormConfig {
  kind: "person" | "item";
  providerLabel: string;
  providerPlaceholder: string;
  specialtyLabel?: string;
  specialtyPlaceholder?: string;
  modesLabel?: string;
  modes?: string[];
  areaLabel: string;
  units: string[];
  titlePlaceholder: string;
  notesPlaceholder: string;
}

const CATEGORY_FORM: Record<RealCategory, CategoryFormConfig> = {
  beauty: {
    kind: "person",
    providerLabel: "اسم الخبيرة / الصالون",
    providerPlaceholder: "مثال: ميك أب بسمة - بسمة أحمد",
    specialtyLabel: "نوع الخدمة",
    specialtyPlaceholder: "مثال: ميك أب عرايس وسهرة وتسريحات",
    modesLabel: "طريقة الخدمة",
    modes: ["زيارة للمنزل", "في الصالون", "تجهيز عروسة", "حجز مسبق"],
    areaLabel: "منطقة العمل",
    units: ["جنيه / جلسة", "جنيه / باقة", "جنيه / ساعة"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الأسعار، الماركات المستخدمة، المواعيد، أعمال سابقة...",
  },
  barber: {
    kind: "person",
    providerLabel: "اسم الحلاق / الصالون",
    providerPlaceholder: "مثال: صالون الأستاذ - محمود",
    specialtyLabel: "نوع الخدمة",
    specialtyPlaceholder: "مثال: حلاقة وذقن وعناية بالبشرة",
    modesLabel: "طريقة الخدمة",
    modes: ["في الصالون", "زيارة للمنزل", "حلاقة عريس", "حجز مسبق"],
    areaLabel: "منطقة الصالون / التغطية",
    units: ["جنيه / حلاقة", "جنيه / جلسة", "جنيه / باقة"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الأسعار، المواعيد، العروض، الخدمات المتاحة...",
  },
  cleaning: {
    kind: "person",
    providerLabel: "اسم الفني / الشركة",
    providerPlaceholder: "مثال: شركة النظافة - أستاذ هاني",
    specialtyLabel: "نوع الخدمة",
    specialtyPlaceholder: "مثال: تنظيف شقق وكنب وسجاد ومكافحة حشرات",
    modesLabel: "طريقة الخدمة",
    modes: ["زيارة للمنزل", "فريق عمل", "ضمان على الشغل", "طوارئ"],
    areaLabel: "نطاق التغطية (المنطقة)",
    units: ["جنيه / زيارة", "جنيه / متر", "جنيه / مقطوعية", "جنيه / ساعة"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "المواد المستخدمة، مدة الشغل، الضمان، المواعيد...",
  },
  moving: {
    kind: "person",
    providerLabel: "اسم السائق / الشركة",
    providerPlaceholder: "مثال: نقل الأمانة - أستاذ سعيد",
    specialtyLabel: "نوع الخدمة",
    specialtyPlaceholder: "مثال: نقل عفش وتوصيل طلبات وونش",
    modesLabel: "طريقة الخدمة",
    modes: ["فك وتركيب", "داخل المدينة", "بين المحافظات", "عمال تحميل"],
    areaLabel: "نطاق التغطية (المنطقة)",
    units: ["جنيه / نقلة", "جنيه / ساعة", "جنيه / كيلو", "جنيه / يوم"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "نوع العربية، الحمولة، الأسعار حسب المسافة...",
  },
  carservice: {
    kind: "person",
    providerLabel: "اسم الفني / الورشة",
    providerPlaceholder: "مثال: ورشة المعلم - أستاذ علي",
    specialtyLabel: "نوع الخدمة",
    specialtyPlaceholder: "مثال: ميكانيكا وكهرباء وغسيل وونش إنقاذ",
    modesLabel: "طريقة الخدمة",
    modes: ["في الورشة", "انتقال للموقع", "ونش إنقاذ", "طوارئ 24 ساعة"],
    areaLabel: "نطاق التغطية (المنطقة)",
    units: ["جنيه / كشف", "جنيه / ساعة", "جنيه / مقطوعية", "جنيه / غسلة"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الماركات اللي بتشتغل عليها، الضمان، المواعيد...",
  },
  homefood: {
    kind: "person",
    providerLabel: "اسم الشيف / المطبخ",
    providerPlaceholder: "مثال: مطبخ أم أحمد",
    specialtyLabel: "نوع الأكل",
    specialtyPlaceholder: "مثال: محشي وحلويات وتورتات وبوفيه عزومات",
    modesLabel: "طريقة الخدمة",
    modes: ["توصيل", "استلام من المكان", "طلب مسبق", "بوفيه مناسبات"],
    areaLabel: "منطقة المطبخ / التوصيل",
    units: ["جنيه / كيلو", "جنيه / طبق", "جنيه / فرد", "جنيه / طلب"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الأصناف، مدة التحضير، الحد الأدنى للطلب، أعمال سابقة...",
  },
  tailor: {
    kind: "person",
    providerLabel: "اسم الخياط / الورشة",
    providerPlaceholder: "مثال: أتيليه الأناقة",
    specialtyLabel: "نوع الشغل",
    specialtyPlaceholder: "مثال: تفصيل فساتين وبدل وتعديلات",
    modesLabel: "طريقة الخدمة",
    modes: ["تفصيل", "تعديل", "زيارة للمنزل", "شغل سريع"],
    areaLabel: "منطقة الورشة",
    units: ["جنيه / قطعة", "جنيه / تعديل", "جنيه / متر"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الخامات، مدة التسليم، أعمال سابقة...",
  },
  care: {
    kind: "person",
    providerLabel: "الاسم",
    providerPlaceholder: "مثال: أستاذة منى - مربية",
    specialtyLabel: "نوع الرعاية",
    specialtyPlaceholder: "مثال: جليسة أطفال ورعاية مسنين",
    modesLabel: "طريقة الخدمة",
    modes: ["إقامة كاملة", "بالساعة", "بالشهر", "زيارة يومية"],
    areaLabel: "نطاق التغطية (المنطقة)",
    units: ["جنيه / ساعة", "جنيه / يوم", "جنيه / شهر"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الخبرة، المواعيد، الشهادات، المراجع...",
  },
  fitness: {
    kind: "person",
    providerLabel: "اسم المدرب",
    providerPlaceholder: "مثال: كابتن أحمد - لياقة بدنية",
    specialtyLabel: "نوع التدريب",
    specialtyPlaceholder: "مثال: لياقة وتخسيس وسباحة وكاراتيه",
    modesLabel: "طريقة التدريب",
    modes: ["جيم", "منزلي", "أونلاين", "مجموعات"],
    areaLabel: "مكان التدريب (المنطقة)",
    units: ["جنيه / حصة", "جنيه / شهر", "جنيه / ساعة"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الشهادات، المواعيد، البرامج، نتائج المتدربين...",
  },
  design: {
    kind: "person",
    providerLabel: "الاسم / الشركة",
    providerPlaceholder: "مثال: أحمد - مصمم جرافيك",
    specialtyLabel: "نوع الخدمة",
    specialtyPlaceholder: "مثال: لوجو وتصميم سوشيال وتصميم مواقع ومونتاج",
    modesLabel: "طريقة العمل",
    modes: ["عن بعد", "حضوري", "باقات شهرية", "مشروع واحد"],
    areaLabel: "مكان العمل (المنطقة)",
    units: ["جنيه / مشروع", "جنيه / ساعة", "جنيه / شهر", "جنيه / باقة"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الأعمال السابقة، مدة التسليم، عدد التعديلات...",
  },
  eventhost: {
    kind: "person",
    providerLabel: "الاسم / الفرقة",
    providerPlaceholder: "مثال: دي جي هاني - تنظيم حفلات",
    specialtyLabel: "نوع الخدمة",
    specialtyPlaceholder: "مثال: دي جي وتنظيم أفراح وفقرات أطفال",
    modesLabel: "نطاق الخدمة",
    modes: ["أفراح", "أعياد ميلاد", "حفلات تخرج", "سفر لمحافظات أخرى"],
    areaLabel: "منطقة العمل",
    units: ["جنيه / حفلة", "جنيه / ساعة", "جنيه / باقة"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الباقات، المعدات، الفقرات، أعمال سابقة...",
  },
  education: {
    kind: "person",
    providerLabel: "اسم المدرس",
    providerPlaceholder: "مثال: مستر أحمد محمود",
    specialtyLabel: "المادة / المرحلة الدراسية",
    specialtyPlaceholder: "مثال: لغة إنجليزية - ثانوية عامة",
    modesLabel: "طريقة التدريس",
    modes: ["حضوري", "أونلاين", "مجموعات", "خاص"],
    areaLabel: "مكان الحصص (المنطقة)",
    units: ["جنيه / حصة", "جنيه / شهر", "جنيه / ساعة"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من المادة والاسم",
    notesPlaceholder: "المناهج، المواعيد، أسلوب الشرح، نتائج الطلاب...",
  },
  photography: {
    kind: "person",
    providerLabel: "اسم المصور / الاستوديو",
    providerPlaceholder: "مثال: ستوديو لقطة - محمد طارق",
    specialtyLabel: "نوع التصوير",
    specialtyPlaceholder: "مثال: أفراح وخطوبة وسيشن خارجي",
    modesLabel: "نطاق الخدمة",
    modes: ["داخل المحافظة", "سفر لمحافظات أخرى", "فيديو ريلز", "طباعة ألبوم"],
    areaLabel: "منطقة العمل",
    units: ["جنيه / باقة", "جنيه / ساعة", "جنيه / جلسة", "جنيه / يوم كامل"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "تفاصيل الباقة، مدة التسليم، المعدات، أعمال سابقة...",
  },
  trades: {
    kind: "person",
    providerLabel: "اسم الفني / الشركة",
    providerPlaceholder: "مثال: أستاذ كريم - صيانة منزلية",
    specialtyLabel: "التخصص",
    specialtyPlaceholder: "مثال: سباكة وكهرباء",
    modesLabel: "طريقة الخدمة",
    modes: ["زيارة للمنزل", "في الورشة", "طوارئ 24 ساعة", "ضمان على الشغل"],
    areaLabel: "نطاق التغطية (المنطقة)",
    units: ["جنيه / معاينة", "جنيه / ساعة", "جنيه / يومية", "جنيه / مقطوعية"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من التخصص والاسم",
    notesPlaceholder: "نوع الأعمال، قطع الغيار، سرعة الوصول، الضمان...",
  },
  legal: {
    kind: "person",
    providerLabel: "اسم المحامي / المكتب",
    providerPlaceholder: "مثال: الأستاذ/ علي حسن - محامٍ بالنقض",
    specialtyLabel: "مجال القضايا",
    specialtyPlaceholder: "مثال: أحوال شخصية، قضايا مدنية، عقود",
    modesLabel: "نوع الخدمة",
    modes: ["استشارة بالمكتب", "استشارة أونلاين", "حضور جلسات", "صياغة عقود"],
    areaLabel: "موقع المكتب (المنطقة)",
    units: ["جنيه / استشارة", "جنيه / جلسة", "جنيه / قضية", "حسب الاتفاق"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من المجال والاسم",
    notesPlaceholder: "الخبرة، المحاكم التي تعمل بها، سرية الاستشارة...",
  },
  medical: {
    kind: "person",
    providerLabel: "اسم مقدم الخدمة / المركز",
    providerPlaceholder: "مثال: الممرض أحمد سمير - رعاية منزلية",
    specialtyLabel: "نوع الخدمة الطبية",
    specialtyPlaceholder: "مثال: تمريض منزلي، علاج طبيعي، سحب عينات",
    modesLabel: "تفاصيل الخدمة",
    modes: [
      "زيارة منزلية",
      "طوارئ 24 ساعة",
      "رعاية مسنين",
      "سحب عينات وتحاليل",
      "علاج طبيعي",
    ],
    areaLabel: "نطاق التغطية (المنطقة)",
    units: ["جنيه / زيارة", "جنيه / ساعة", "جنيه / وردية", "جنيه / يوم"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من نوع الخدمة والاسم",
    notesPlaceholder: "المؤهل، الترخيص، المعدات، أوقات التواجد...",
  },
  realestate: {
    kind: "item",
    providerLabel: "اسم المعلن / المكتب",
    providerPlaceholder: "مثال: مكتب النيل للعقارات",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / ليلة", "جنيه / شهر", "جنيه / يوم"],
    titlePlaceholder: "مثال: شقة مفروشة مكيفة للإيجار - شارع الجمهورية",
    notesPlaceholder: "عدد الغرف، الدور، التشطيب، شروط الحجز...",
  },
  events: {
    kind: "item",
    providerLabel: "اسم القاعة / المعلن",
    providerPlaceholder: "مثال: قاعة الواحة للمناسبات",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / حفل", "جنيه / يوم", "جنيه / ساعة"],
    titlePlaceholder: "مثال: قاعة أفراح مجهزة بالكامل",
    notesPlaceholder: "السعة، التكييف، الصوت والإضاءة، الكوشة...",
  },
  fashion: {
    kind: "item",
    providerLabel: "اسم المحل / المعلن",
    providerPlaceholder: "مثال: بوتيك سما",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / مناسبة", "جنيه / يوم"],
    titlePlaceholder: "مثال: فستان سواريه مقاس M",
    notesPlaceholder: "المقاس، اللون، التعديل، مدة الإيجار...",
  },
  vehicles: {
    kind: "item",
    providerLabel: "اسم المعلن / الشركة",
    providerPlaceholder: "مثال: أوتو هب مصر",
    areaLabel: "مكان الاستلام",
    units: ["جنيه / يوم", "جنيه / ساعة", "جنيه / رحلة"],
    titlePlaceholder: "مثال: سيارة سيدان للإيجار اليومي",
    notesPlaceholder: "الموديل، التأمين، مع سائق أو بدون، شروط الاستلام...",
  },
  appliances: {
    kind: "item",
    providerLabel: "اسم المعلن / المحل",
    providerPlaceholder: "مثال: معرض الأمل للأجهزة",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / يوم", "جنيه / أسبوع", "جنيه / شهر"],
    titlePlaceholder: "مثال: ثلاجة 16 قدم للإيجار الشهري",
    notesPlaceholder: "الماركة، الحالة، التوصيل، مبلغ التأمين، مدة الإيجار...",
  },
  construction: {
    kind: "item",
    providerLabel: "اسم المعلن / الشركة",
    providerPlaceholder: "مثال: شركة الصعيد للمعدات الثقيلة",
    areaLabel: "مكان المعدة / نطاق العمل",
    units: ["جنيه / ساعة", "جنيه / يوم", "جنيه / أسبوع", "جنيه / شهر"],
    titlePlaceholder: "مثال: حفار هيدروليك للإيجار بالساعة",
    notesPlaceholder: "الموديل، مع سائق أو بدون، النقل للموقع، الحد الأدنى للتأجير...",
  },
  eventgear: {
    kind: "item",
    providerLabel: "اسم المعلن / المحل",
    providerPlaceholder: "مثال: النجمة لتجهيز الأفراح",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / مناسبة", "جنيه / يوم", "جنيه / ساعة"],
    titlePlaceholder: "مثال: كوشة كاملة مع طاولات وكراسي",
    notesPlaceholder: "المحتويات، التركيب والفك، التوصيل، العربون...",
  },
  medequip: {
    kind: "item",
    providerLabel: "اسم المعلن / المركز",
    providerPlaceholder: "مثال: مركز الشفاء للمستلزمات الطبية",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / يوم", "جنيه / أسبوع", "جنيه / شهر"],
    titlePlaceholder: "مثال: كرسي متحرك أو جهاز أكسجين للإيجار",
    notesPlaceholder: "الحالة، التعقيم، التوصيل، مبلغ التأمين، الصيانة...",
  },
  sports: {
    kind: "item",
    providerLabel: "اسم المعلن / المحل",
    providerPlaceholder: "مثال: متجر المغامر للرحلات",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / يوم", "جنيه / أسبوع", "جنيه / ساعة"],
    titlePlaceholder: "مثال: معدات تخييم كاملة لـ 4 أفراد",
    notesPlaceholder: "المحتويات، الحالة، مبلغ التأمين، التوصيل...",
  },
  production: {
    kind: "item",
    providerLabel: "اسم المعلن / الاستوديو",
    providerPlaceholder: "مثال: ستوديو لقطة لتأجير المعدات",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / يوم", "جنيه / ساعة", "جنيه / أسبوع"],
    titlePlaceholder: "مثال: كاميرا ميرور ليس مع عدسة 24-70",
    notesPlaceholder: "الموديل، الملحقات، البطاريات، مبلغ التأمين، شروط التسليم...",
  },
  office: {
    kind: "item",
    providerLabel: "اسم المعلن / الشركة",
    providerPlaceholder: "مثال: مركز المستقبل للتدريب",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / ساعة", "جنيه / يوم", "جنيه / شهر"],
    titlePlaceholder: "مثال: قاعة تدريب مجهزة لـ 30 فرد",
    notesPlaceholder: "السعة، التجهيزات، الإنترنت، التكييف، مواعيد الحجز...",
  },
  agri: {
    kind: "item",
    providerLabel: "اسم المعلن / الشركة",
    providerPlaceholder: "مثال: شركة الدلتا للمعدات الزراعية",
    areaLabel: "مكان المعدة / نطاق العمل",
    units: ["جنيه / ساعة", "جنيه / يوم", "جنيه / فدان", "جنيه / رحلة"],
    titlePlaceholder: "مثال: جرار زراعي للإيجار باليوم",
    notesPlaceholder: "الموديل، مع سائق أو بدون، الملحقات، النقل...",
  },
  kids: {
    kind: "item",
    providerLabel: "اسم المعلن / المحل",
    providerPlaceholder: "مثال: بيبي لاند",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / يوم", "جنيه / أسبوع", "جنيه / شهر"],
    titlePlaceholder: "مثال: عربة أطفال بحالة ممتازة",
    notesPlaceholder: "العمر المناسب، الحالة، التعقيم، مبلغ التأمين...",
  },
  restaurants: {
    kind: "item",
    providerLabel: "اسم المعلن / الشركة",
    providerPlaceholder: "مثال: الشيف للمعدات التجارية",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / يوم", "جنيه / أسبوع", "جنيه / شهر", "جنيه / مناسبة"],
    titlePlaceholder: "مثال: ماكينة قهوة احترافية للإيجار",
    notesPlaceholder: "الموديل، التركيب، الصيانة، التوصيل، مدة العقد...",
  },
  gifts: {
    kind: "item",
    providerLabel: "اسم المعلن / المحل",
    providerPlaceholder: "مثال: محل ورد وهدايا النيل",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / قطعة", "جنيه / مناسبة", "جنيه / يوم"],
    titlePlaceholder: "مثال: بوكيه ورد وتغليف هدايا للمناسبات",
    notesPlaceholder: "الأنواع المتاحة، التغليف، التوصيل، الطلب المسبق، العروض...",
  },
  repair: {
    kind: "person",
    providerLabel: "اسم الفني / مركز الصيانة",
    providerPlaceholder: "مثال: مركز النور لصيانة الأجهزة - أستاذ أحمد",
    specialtyLabel: "نوع الصيانة",
    specialtyPlaceholder: "مثال: صيانة تلفزيونات وشاشات وغسالات وثلاجات",
    modesLabel: "طريقة الخدمة",
    modes: ["زيارة للمنزل", "في الورشة", "ضمان على الصيانة", "طوارئ"],
    areaLabel: "نطاق التغطية (المنطقة)",
    units: ["جنيه / زيارة", "جنيه / مقطوعية", "جنيه / ساعة"],
    titlePlaceholder: "اتركه فارغاً وسنكتبه لك من النوع والاسم",
    notesPlaceholder: "الأجهزة والماركات، قطع الغيار، الضمان، المواعيد...",
  },
  marine: {
    kind: "item",
    providerLabel: "اسم المعلن / المالك",
    providerPlaceholder: "مثال: مراكب النيل السياحية",
    areaLabel: "مكان الإبحار / المرسى",
    units: ["جنيه / ساعة", "جنيه / رحلة", "جنيه / يوم"],
    titlePlaceholder: "مثال: مركب نيلي لرحلة عائلية",
    notesPlaceholder: "السعة، مع طاقم أو بدون، المسار، معدات السلامة...",
  },
  animals: {
    kind: "item",
    providerLabel: "اسم المعلن / المالك",
    providerPlaceholder: "مثال: إسطبل الفروسية",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / ساعة", "جنيه / يوم", "جنيه / جلسة"],
    titlePlaceholder: "مثال: خيل لجلسة فروسية مع مدرب",
    notesPlaceholder: "الغرض المشروع من التأجير، الرعاية، التأمين، شروط الاستلام...",
  },
  industrial: {
    kind: "item",
    providerLabel: "اسم المعلن / الشركة",
    providerPlaceholder: "مثال: ورشة الصعيد للحام والتصنيع",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / يوم", "جنيه / أسبوع", "جنيه / شهر"],
    titlePlaceholder: "مثال: ماكينة لحام صناعية للإيجار",
    notesPlaceholder: "الموديل، القدرة، الصيانة، الفني المرافق، التأمين...",
  },
  spaces: {
    kind: "item",
    providerLabel: "اسم المعلن / المالك",
    providerPlaceholder: "مثال: مساحة النيل للأعمال",
    areaLabel: "الموقع / الحي",
    units: ["جنيه / يوم", "جنيه / ساعة", "جنيه / شهر"],
    titlePlaceholder: "مثال: مساحة عمل مشتركة أو لوحة إعلانية على طريق رئيسي",
    notesPlaceholder: "المساحة، الموقع، الإنترنت، مدة التعاقد، التفاصيل الفنية...",
  },
  services: {
    kind: "item",
    providerLabel: "اسم المعلن",
    providerPlaceholder: "مثال: ورشة النور للمعدات",
    areaLabel: "المنطقة / الحي",
    units: ["جنيه / يوم", "جنيه / ساعة", "جنيه / قطعة"],
    titlePlaceholder: "مثال: معدات إضاءة وصوت للإيجار",
    notesPlaceholder: "مواصفات المعدات، التوصيل، شروط الإيجار...",
  },
};

const CATEGORY_HINTS: Partial<Record<RealCategory, string>> = {
  beauty: "ميك اب ميكب ميكاب ماكياج كوافير كوافيرة تسريحة تسريحات شعر حنة تجميل عروسة عروس نيل اظافر بشرة",
  barber: "حلاق حلاقة ذقن شعر صالون رجالي بربر عريس قص",
  gifts: "هدايا هديه بوكيه ورد تغليف توزيعات سبوع خطوبة عيد ميلاد بالونات تورتة مناسبات",
  repair: "صيانة تصليح اصلاح تلفزيون تلفزيونات شاشة شاشات غسالة ثلاجة بوتاجاز سخان مروحة ميكروويف اجهزه كهربائية ريسيفر",
  cleaning: "تنظيف نظافة مكافحة حشرات رش تعقيم سجاد كنب خزانات شغالة تلميع",
  moving: "نقل اثاث أثاث عفش ونش سيارة نقل توصيل شحن ربع نقل عمال",
  carservice: "ميكانيكي ميكانيكا غسيل سيارات سمكري كهرباء سيارات ونش انقاذ بنشر زجاج صيانة سيارات",
  homefood: "طبخ اكل أكل منزلي حلويات تورتة تورته كيك بوفيه كاترينج عزومة محشي مخبوزات",
  tailor: "خياطة ترزي تفصيل تعديل فساتين بدل خياط ستائر",
  care: "مربية جليسة حضانة رعاية اطفال أطفال مسنين مرافق جليسة مسن",
  fitness: "مدرب جيم كابتن لياقة تخسيس تغذية سباحة كاراتيه يوجا كمال اجسام",
  design: "تصميم جرافيك لوجو برمجة موقع تطبيق تسويق سوشيال ميديا مونتاج كتابة اعلانات",
  eventhost: "دي جي dj مذيع حفلات تنظيم حفلات ويدنج بلانر انيميشن مهرج العاب أطفال فقرات فرقة",
  appliances: "ثلاجة تلاجة غسالة تكييف مكيف شاشة تلفزيون لابتوب كمبيوتر اثاث أثاث انتريه فريزر مكنسة",
  construction: "حفار لودر ونش كرين رافعة خلاطة خرسانة سقالة مولد كمبروسر ضاغط معدات بناء",
  eventgear: "كوشة فرح عرس ترابيزة كراسي خيمة صوان دي جي سماعات إضاءة بروجكتور فوتو بوث زينة ديكور",
  medequip: "كرسي متحرك سرير طبي اكسجين أكسجين تنفس صناعي جهاز ضغط علاج طبيعي مرتبة مسنين",
  sports: "جيم لياقة كورة تنس بادل تخييم كامب غطس سباحة العاب ألعاب رحلات",
  production: "كاميرا عدسة لينس درون دورن ميكروفون استوديو تسجيل اضاءة سينما",
  office: "لابتوب بروجكتور مكتب قاعة تدريب اجتماعات معمل",
  agri: "جرار تراكتور ري طلمبة حصاد رافعة شوكية فوركليفت شاحنة تلاجة مبردة نقل",
  kids: "عربة طفل سرير طفل كرسي سيارة كرسي طعام رضيع بيبي",
  restaurants: "مطعم كافيه قهوة ماكينة بوفيه فندق ضيافة ثلاجة تجارية",
  marine: "مركب نيلي لانش يخت قارب فلوكة بحري",
  animals: "مواشي بقر جاموس خيل حصان فروسية علف",
  industrial: "طاقة شمسية سولار طباعة مصنع خط انتاج ورشة لحام تصنيع",
  spaces: "اعلان إعلان لوحة اعلانية تخزين كوورك مساحة عمل استوديو قاعة معارض",
};

const matchesCategoryHints = (cat: RealCategory, q: string) => {
  if (q.length < 2) return false;
  const words = (CATEGORY_HINTS[cat] || "").split(/\s+/).filter(Boolean);
  return words.some((w) => {
    const nw = normalizeSearch(w);
    return q.includes(nw) || (q.length >= 3 && nw.includes(q));
  });
};

// ===================== البحث الذكي =====================
// توحيد الكتابة: ى=ي، ة=ه، أ/إ/آ=ا، ئ=ي، ؤ=و، وشيل التشكيل والرموز
function normalizeSearch(raw: string): string {
  return normalizeAreaKey(
    raw
      .replace(/ک/g, "ك")
      .replace(/ی/g, "ي")
      .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
  )
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// شيل "ال" التعريف وجمع المذكر/المؤنث السالم من الكلمة
function stemWord(w: string): string {
  let s = w;
  if (s.length > 4 && s.startsWith("ال")) s = s.slice(2);
  if (s.length > 5 && (s.endsWith("ين") || s.endsWith("ون"))) s = s.slice(0, -2);
  else if (s.length > 5 && s.endsWith("ات")) s = s.slice(0, -2);
  return s;
}

// الفرق بين كلمتين (عدد الحروف المختلفة)
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// تقارب كلمتين (أخطاء إملائية بسيطة): "محمد" ~ "محمود"، "سباك" ~ "سبّاك"
function fuzzyEq(a: string, b: string): boolean {
  if (a === b) return true;
  const len = Math.min(a.length, b.length);
  if (len < 4) return false;
  if (len === 4 && a[0] !== b[0]) return false;
  const max = len >= 8 ? 2 : 1;
  return editDistance(a, b, max) <= max;
}

// مرادفات: لو الزائر كتب أي كلمة من المجموعة، بندوّر بكل كلماتها
const SEARCH_SYNONYM_GROUPS: string[][] = [
  ["كهربائي", "كهربجي", "كهرباء", "فني كهرباء", "تمديدات", "electrician"],
  ["سباك", "سباكة", "مواسير", "صرف", "plumber"],
  ["نجار", "نجارة", "carpenter"],
  ["نقاش", "نقاشة", "دهان", "دهانات", "بويه", "طلاء"],
  ["مبيض", "محارة", "مبيضي محارة"],
  ["تكييف", "تكيف", "مكيف", "مكيفات", "ac"],
  ["ميكانيكي", "ميكانيكا", "mechanic"],
  ["سمكري", "سمكرة", "دوكو"],
  ["لحام", "حداد", "حدادة", "welder"],
  ["مدرس", "معلم", "استاذ", "دروس", "درس خصوصي", "تدريس", "teacher", "tutor"],
  ["طبيب", "دكتور", "دكتورة", "doctor"],
  ["ممرض", "ممرضة", "تمريض", "nurse"],
  ["محامي", "محام", "محامية", "قانوني", "مستشار قانوني", "قضايا", "lawyer"],
  ["مصور", "مصورة", "تصوير", "فوتوغراف", "فوتوجرافر", "photographer"],
  ["شقة", "عقار", "عقارات", "وحدة سكنية", "سكن", "apartment"],
  ["سيارة", "عربية", "ملاكي", "car"],
  ["فستان", "فساتين", "فستان فرح", "فستان زفاف"],
  ["بدلة", "بدل", "سموكن"],
  ["قاعة", "صالة", "قاعات", "صالات", "hall"],
  ["كوافير", "كوافيرة", "ميك اب", "ميكب", "مكياج", "تجميل", "بيوتي", "makeup"],
  ["حلاق", "حلاقة", "حلاقين", "barber"],
  ["تنظيف", "نظافة", "مكافحة حشرات", "cleaning"],
  ["نقل", "نقل عفش", "نقل اثاث", "توصيل", "شحن", "عفش"],
  ["خياط", "خياطة", "تفصيل", "ترزي"],
  ["دي جي", "dj", "حفلات"],
  ["مدرب", "كوتش", "لياقة", "جيم", "trainer", "coach"],
  ["مبرمج", "برمجة", "developer"],
  ["مصمم", "تصميم", "جرافيك", "designer"],
  ["لابتوب", "laptop", "كمبيوتر", "حاسوب"],
  ["كاميرا", "كاميرات", "camera"],
  ["ثلاجة", "تلاجة", "فريزر", "ديب فريزر"],
  ["صيانة", "تصليح", "اصلاح", "تصليحات", "فني اجهزة"],
  ["تلفزيون", "تلفزيونات", "شاشة", "شاشات", "tv", "سمارت"],
  ["هدية", "هدايا", "بوكيه", "ورد", "تغليف", "توزيعات"],
  ["غسالة", "غسالات"],
];

const SEARCH_SYNONYMS: string[][] = SEARCH_SYNONYM_GROUPS.map((g) =>
  g.map(normalizeSearch)
);

// كلمات مالهاش لازمة في البحث ("عايز سباك في أسيوط")
const SEARCH_STOPWORDS = new Set(
  [
    "في", "من", "عن", "الي", "او", "محتاج", "عايز", "عاوز", "عايزه",
    "عاوزه", "عايزين", "ابحث", "بدور", "ممكن", "لو", "سمحت", "ليا", "اريد", "ابي",
  ].map(normalizeSearch)
);

// كلمات عامة بتدل على قسم الفنيين لو اتكتبت لوحدها
const SEARCH_GENERIC_TRADE = new Set(
  ["فني", "فنيين", "صنايعي", "حرفي", "فنيون"].map(normalizeSearch)
);

function searchTokens(q: string): { tokens: string[]; genericTrade: boolean } {
  const all = normalizeSearch(q).split(" ").filter(Boolean);
  let tokens = all.filter((t) => !SEARCH_STOPWORDS.has(t));
  if (tokens.length === 0) tokens = all;
  const nonGeneric = tokens.filter((t) => !SEARCH_GENERIC_TRADE.has(t));
  const genericTrade = nonGeneric.length === 0 && tokens.length > 0;
  return { tokens: genericTrade ? tokens : nonGeneric, genericTrade };
}

function synonymVariants(token: string): string[] {
  const stem = stemWord(token);
  const out = new Set<string>();
  for (const group of SEARCH_SYNONYMS) {
    const hit = group.some((e) => {
      if (e === token || e === stem || stemWord(e) === stem) return true;
      return stem.length >= 5 && !e.includes(" ") && fuzzyEq(stem, stemWord(e));
    });
    if (hit) group.forEach((e) => out.add(e));
  }
  return Array.from(out);
}

type SearchableListing = {
  title: string;
  provider: string;
  categoryLabel: string;
  highlight: string;
  area: string;
  governorate: string;
};

// درجة تطابق الإعلان مع البحث (0 = مش مطابق). كل كلمة لازم تتلاقي.
function smartSearchScore(
  item: SearchableListing,
  parsed: { tokens: string[] }
): number {
  if (parsed.tokens.length === 0) return 0;
  const fields = [
    { text: normalizeSearch(item.title), w: 3 },
    { text: normalizeSearch(item.provider), w: 3 },
    { text: normalizeSearch(item.categoryLabel), w: 2 },
    { text: normalizeSearch(item.highlight), w: 1.5 },
    { text: normalizeSearch(item.area), w: 1 },
    { text: normalizeSearch(item.governorate), w: 1 },
  ].map((f) => ({ ...f, words: f.text.split(" ").filter(Boolean) }));

  let total = 0;
  for (const token of parsed.tokens) {
    const stem = stemWord(token);
    const variants = synonymVariants(token);
    let best = 0;
    for (const f of fields) {
      if (!f.text) continue;
      let s = 0;
      if (f.text.includes(token) || (stem.length >= 3 && f.text.includes(stem))) {
        s = f.w * 2;
      } else if (
        variants.some((v) =>
          v.length <= 3 ? f.words.includes(v) : f.text.includes(v)
        )
      ) {
        s = f.w * 1.5;
      } else if (
        token.length >= 4 &&
        f.words.some((w) => fuzzyEq(stem, stemWord(w)))
      ) {
        s = f.w;
      }
      if (s > best) best = s;
    }
    if (best === 0) return 0;
    total += best;
  }
  return total;
}

const EXPERIENCE_OPTIONS = [
  "",
  "أقل من سنة",
  "من 1 إلى 3 سنوات",
  "من 3 إلى 5 سنوات",
  "من 5 إلى 10 سنوات",
  "أكثر من 10 سنوات",
];

const SUGGESTIONS = [
  "مصور أفراح في أسيوط",
  "قاعة أفراح",
  "مدرس إنجليزي",
  "محامي أحوال شخصية",
  "ممرض زيارة منزلية",
  "سباك شاطر",
];

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("20")) return digits;
  if (digits.startsWith("0")) return "20" + digits.slice(1);
  return "20" + digits;
}

function parseNumericPrice(price: string): number | null {
  const cleaned = price.replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function mapDbRowToListing(
  row: Record<string, unknown>,
  currentUserId: string | null
): Listing {
  const rowUserId = row.user_id ? String(row.user_id) : undefined;
  const rawUrls = Array.isArray(row.image_urls)
    ? (row.image_urls as unknown[]).map((u) => String(u)).filter(Boolean)
    : [];
  const imageUrls =
    rawUrls.length > 0
      ? rawUrls
      : row.image_url
      ? [String(row.image_url)]
      : [];
  const expiresRaw = row.expires_at ? String(row.expires_at) : "";
  const expiresMs = expiresRaw ? new Date(expiresRaw).getTime() : NaN;
  const daysLeft = Number.isFinite(expiresMs)
    ? Math.ceil((expiresMs - Date.now()) / 86400000)
    : null;
  return {
    id: Number(row.id),
    title: String(row.title ?? ""),
    category: (row.category as RealCategory) || "services",
    categoryLabel: String(row.category_label ?? "خدمات ومعدات"),
    governorate: String(row.governorate ?? "أسيوط"),
    area: String(row.area ?? "وسط البلد"),
    price: String(row.price ?? "حسب الاتفاق"),
    unit: String(row.unit ?? "جنيه"),
    verified: Boolean(row.verified ?? true),
    available: Boolean(row.available ?? true),
    provider: String(row.provider ?? "معلن على إيجار"),
    phone: String(row.phone ?? ""),
    highlight: String(row.highlight ?? ""),
    imageUrl: imageUrls[0],
    imageUrls,
    views: Number(row.views ?? 1),
    whatsappClicks: Number(row.whatsapp_clicks ?? 0),
    dealType: row.deal_type === "sale" ? "sale" : "rent",
    userId: rowUserId,
    isMine: Boolean(currentUserId && rowUserId && rowUserId === currentUserId),
    expiresAt: expiresRaw || undefined,
    daysLeft,
    isExpired: daysLeft !== null && daysLeft <= 0,
  };
}

const hasPrice = (item: Listing) =>
  Boolean(item.price) && item.price !== "حسب الاتفاق";

const stars = (avg: number) => {
  const full = Math.round(avg);
  return "★".repeat(full) + "☆".repeat(5 - full);
};

const MAX_IMAGES = 5;

const storagePathOf = (url: string): string | null =>
  url.includes("/listing-images/") ? url.split("/listing-images/")[1] : null;

async function removeImagesFromStorage(urls: string[]) {
  const paths = urls
    .map(storagePathOf)
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    await supabase.storage.from("listing-images").remove(paths);
  }
}

function ListingGallery({
  images,
  title,
  onClose,
}: {
  images: string[];
  title: string;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const total = images.length;
  const safeIndex = Math.min(index, total - 1);
  const go = (delta: number) =>
    setIndex((i) => (i + delta + total) % total);

  return (
    <div className="bg-[#111815]">
      <div className="relative">
        <img
          src={images[safeIndex]}
          alt={`${title} - صورة ${safeIndex + 1}`}
          className="max-h-[45vh] w-full object-contain sm:max-h-[55vh]"
        />
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 left-3 rounded-xl bg-black/70 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-black"
        >
          ✕ إغلاق
        </button>

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="الصورة السابقة"
              className="absolute top-1/2 right-3 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-lg font-bold text-white transition hover:bg-black"
            >
              ›
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="الصورة التالية"
              className="absolute top-1/2 left-3 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-lg font-bold text-white transition hover:bg-black"
            >
              ‹
            </button>
            <span className="absolute right-3 bottom-3 rounded-lg bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white">
              {safeIndex + 1} / {total}
            </span>
          </>
        )}
      </div>

      {total > 1 && (
        <div className="flex gap-2 overflow-x-auto p-2.5">
          {images.map((url, i) => (
            <button
              key={url + i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`عرض الصورة ${i + 1}`}
              className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                i === safeIndex
                  ? "border-white"
                  : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              <img src={url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
async function compressImage(file: File): Promise<File> {
  try {
    if (file.type === "image/gif" || file.type === "image/svg+xml") return file;

    const MAX_SIDE = 1600;
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8)
    );
    if (!blob || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export default function HomePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const isAdmin = isAdminEmail(userEmail);

  // ===== تثبيت التطبيق (PWA) =====
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installSupported, setInstallSupported] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(false);

  // رسالة صغيرة بتظهر لحظات (مثلاً: تم نسخ رابط الإعلان)
  const [shareToast, setShareToast] = useState("");

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup" | "forgot">(
    "login"
  );
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    "dashboard" | "add" | null
  >(null);

  const [showResetModal, setShowResetModal] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const [profileName, setProfileName] = useState("");
  const [profileGov, setProfileGov] = useState("أسيوط");
  const [profileArea, setProfileArea] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState("");

  const [activeTab, setActiveTab] = useState<"browse" | "dashboard">("browse");
  const [dashboardSection, setDashboardSection] = useState<
    "listings" | "reports" | "users"
  >("listings");

  // إعادة تعيين كلمة مرور مستخدم (للأدمن)
  const [adminResetId, setAdminResetId] = useState("");
  const [adminResetPass, setAdminResetPass] = useState("");
  const [adminResetLoading, setAdminResetLoading] = useState(false);
  const [adminResetMsg, setAdminResetMsg] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // إحصائيات التسجيلات والمستخدمين (للأدمن)
  const [userStats, setUserStats] = useState<AdminUserStats | null>(null);
  const [userStatsLoading, setUserStatsLoading] = useState(false);
  const [userStatsError, setUserStatsError] = useState("");

  const [dashboardFilter, setDashboardFilter] = useState<"mine" | "all">(
    "mine"
  );
  const [adminSearch, setAdminSearch] = useState("");

  const [listings, setListings] = useState<Listing[]>([]);
  const [loadError, setLoadError] = useState("");
  const [addError, setAddError] = useState("");
  const [loadingDb, setLoadingDb] = useState(true);
  const [dbStatus, setDbStatus] = useState<string>(
    "جاري الاتصال بقاعدة البيانات..."
  );
  const [submitting, setSubmitting] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [governorate, setGovernorate] = useState("كل المحافظات");
  const [selectedArea, setSelectedArea] = useState("كل المناطق");
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>("all");
  const [eduSubject, setEduSubject] = useState("all");
  const [eduStage, setEduStage] = useState("all");
  const [mode, setMode] = useState<ListingMode>("rent");
  const [showAllCats, setShowAllCats] = useState(false);
  const [catFilter, setCatFilter] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("random");
  // رقم عشوائي جديد مع كل تحميل للصفحة (ريفرش) علشان ترتيب الإعلانات يتبدّل
  const [shuffleSeed, setShuffleSeed] = useState(0);
  useEffect(() => {
    setShuffleSeed(Math.random());
  }, []);

  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);

  // حالة الإبلاغ عن إعلان مخالف
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportTarget, setReportTarget] = useState<Listing | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>("رقم خاطئ");
  const [reportDetails, setReportDetails] = useState("");
  const [reportPhone, setReportPhone] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportSuccess, setReportSuccess] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);

  // البلاغات الواردة للأدمن
  const [reports, setReports] = useState<ListingReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportActionId, setReportActionId] = useState<number | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<RealCategory>("realestate");
  const [newDealType, setNewDealType] = useState<DealType>("rent");
  const [newGov, setNewGov] = useState("أسيوط");
  const [newArea, setNewArea] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newUnit, setNewUnit] = useState(CATEGORY_FORM.realestate.units[0]);
  const [newPhone, setNewPhone] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [aiDraft, setAiDraft] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<
    { file: File; preview: string }[]
  >([]);

  const [newProvider, setNewProvider] = useState("");
  const [newSpecialty, setNewSpecialty] = useState("");
  const [newExperience, setNewExperience] = useState("");
  const [newModes, setNewModes] = useState<string[]>([]);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewTarget, setReviewTarget] = useState<Listing | null>(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewName, setReviewName] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const formCfg = CATEGORY_FORM[newCategory];
  const isPerson = formCfg.kind === "person";

  const canManageItem = (item: Listing) =>
    Boolean(userId && (item.isMine || isAdmin));

  const loadReports = async () => {
    setReportsLoading(true);
    const { data, error } = await supabase
      .from("reports")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setReports(data as ListingReport[]);
    }
    setReportsLoading(false);
  };

  const loadUserStats = async () => {
    if (!isAdminEmail(userEmail)) return;
    setUserStatsLoading(true);
    setUserStatsError("");
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setUserStatsError("سجّل الدخول من جديد لعرض الإحصائيات");
        return;
      }

      const res = await fetch("/api/enhance-listing/admin/stats", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUserStatsError(data?.error || "تعذر تحميل إحصائيات المستخدمين");
        return;
      }
      setUserStats(data as AdminUserStats);
    } catch {
      setUserStatsError("حدث خطأ في الاتصال أثناء جلب الإحصائيات");
    } finally {
      setUserStatsLoading(false);
    }
  };

  const loadAdvertiserProfile = async (uid: string) => {
    const { data } = await supabase
      .from("advertiser_profiles")
      .select("display_name, governorate, area, phone")
      .eq("user_id", uid)
      .maybeSingle();

    if (data) {
      const p = data as AdvertiserProfile;
      setProfileName(p.display_name || "");
      setProfileGov(p.governorate || "أسيوط");
      setProfileArea(p.area || "");
      setProfilePhone(p.phone || "");
    } else {
      setProfileName("");
      setProfileGov("أسيوط");
      setProfileArea("");
      setProfilePhone("");
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || profileSaving) return;

    setProfileSaving(true);
    setProfileFeedback("");

    const payload = {
      user_id: userId,
      display_name: profileName.trim(),
      governorate: profileGov,
      area: profileArea.trim(),
      phone: profilePhone.replace(/\D/g, ""),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("advertiser_profiles")
      .upsert(payload, { onConflict: "user_id" });

    setProfileSaving(false);
    if (error) {
      setProfileFeedback("تعذر حفظ بيانات الملف: " + error.message);
      return;
    }

    setProfileFeedback(
      "تم حفظ بيانات ملفك وستُعبّأ تلقائياً في إعلاناتك الجديدة."
    );
  };

  const resetListingForm = (prefillFromProfile = false) => {
    setEditingListing(null);
    setNewTitle("");
    setNewCategory("realestate");
    setNewDealType("rent");
    setNewGov(prefillFromProfile && profileGov ? profileGov : "أسيوط");
    setNewArea(prefillFromProfile ? profileArea : "");
    setNewPrice("");
    setNewUnit(CATEGORY_FORM.realestate.units[0]);
    setNewPhone(prefillFromProfile ? profilePhone : "");
    setNewNotes("");
    setAiDraft("");
    setAiLoading(false);
    setNewProvider(prefillFromProfile ? profileName : "");
    setNewSpecialty("");
    setNewExperience("");
    setNewModes([]);
    setExistingImages([]);
    setNewImages([]);
    setAddError("");
  };

  const openAuthForAction = (action: "dashboard" | "add" | null) => {
    setPendingAction(action);
    setAuthMode("login");
    setAuthError("");
    setAuthMessage("");
    setShowAuthModal(true);
  };

  const handleOpenDashboard = () => {
    if (!userId) {
      openAuthForAction("dashboard");
      return;
    }
    setProfileFeedback("");
    setActiveTab("dashboard");
    if (isAdminEmail(userEmail)) {
      loadReports();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenAddModal = () => {
    if (!userId) {
      openAuthForAction("add");
      return;
    }
    resetListingForm(true);
    setShowAddModal(true);
  };

  const handleOpenEditModal = (item: Listing) => {
    if (!canManageItem(item)) return;
    setEditingListing(item);
    setNewCategory(item.category);
    setNewDealType(item.dealType);
    setNewGov(item.governorate);
    setNewArea(item.area);
    setNewPrice(item.price === "حسب الاتفاق" ? "" : item.price);
    const catUnits = CATEGORY_FORM[item.category].units;
    setNewUnit(catUnits.includes(item.unit) ? item.unit : catUnits[0]);
    setNewPhone(item.phone);
    setNewProvider(item.provider);
    setNewTitle(item.title);
    setNewNotes(item.highlight);
    setNewSpecialty("");
    setNewExperience("");
    setNewModes([]);
    setAiDraft("");
    setAiLoading(false);
    setExistingImages(item.imageUrls ?? []);
    setNewImages([]);
    setAddError("");
    setShowAddModal(true);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;

    if (!authEmail.trim()) {
      setAuthError("اكتب رقم الموبايل أو البريد الإلكتروني");
      return;
    }

    const loginId = parseLoginId(authEmail);
    if (!loginId) {
      setAuthError("اكتب رقم موبايل مصري صحيح (مثال: 01012345678) أو بريد إلكتروني صحيح");
      return;
    }
    const cleanEmail = loginId.email;

    if (authMode === "forgot") {
      if (loginId.isPhone) {
        setAuthError(
          "استعادة كلمة المرور متاحة بالبريد الإلكتروني فقط. لو سجلت برقم الموبايل تواصل مع الدعم."
        );
        return;
      }
      setAuthError("");
      setAuthMessage("");
      setAuthLoading(true);

      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo:
          typeof window !== "undefined" ? window.location.origin : undefined,
      });

      setAuthLoading(false);
      if (error) {
        setAuthError("تعذر إرسال الرابط: " + error.message);
        return;
      }

      setAuthMessage(
        "تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني. افتح الرسالة واضغط على الرابط لتعيين كلمة مرور جديدة."
      );
      return;
    }

    if (!authPassword.trim()) {
      setAuthError("اكتب كلمة المرور");
      return;
    }

    if (authPassword.length < 6) {
      setAuthError("كلمة المرور يجب ألا تقل عن 6 أحرف");
      return;
    }

    setAuthError("");
    setAuthMessage("");
    setAuthLoading(true);

    if (authMode === "login") {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: authPassword,
      });

      setAuthLoading(false);
      if (error) {
        setAuthError("بيانات الدخول غير صحيحة أو الحساب غير موجود");
        return;
      }

      const loggedUser = data.user;
      const loggedEmail = loggedUser?.email ?? cleanEmail;
      setUserId(loggedUser?.id ?? null);
      setUserEmail(loggedEmail);
      if (isAdminEmail(loggedEmail)) {
        setDashboardFilter("all");
        await loadReports();
      }
      if (loggedUser?.id) {
        await loadAdvertiserProfile(loggedUser.id);
      }
      setAuthPassword("");
      setShowAuthModal(false);
      showInstallBannerOnce();

      if (pendingAction === "dashboard") {
        setActiveTab("dashboard");
      } else if (pendingAction === "add") {
        resetListingForm(true);
        setShowAddModal(true);
      }
      setPendingAction(null);
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: authPassword,
      });

      setAuthLoading(false);
      if (error) {
        setAuthError("تعذر إنشاء الحساب: " + error.message);
        return;
      }

      setAuthPassword("");
      if (data.session && data.user) {
        setUserId(data.user.id);
        setUserEmail(data.user.email ?? cleanEmail);
        await loadAdvertiserProfile(data.user.id);
        setShowAuthModal(false);
        showInstallBannerOnce();

        if (pendingAction === "dashboard") {
          setActiveTab("dashboard");
        } else if (pendingAction === "add") {
          resetListingForm(true);
          setShowAddModal(true);
        }
        setPendingAction(null);
      } else {
        setAuthMessage(
          "تم إنشاء الحساب بنجاح! يمكنك تسجيل الدخول الآن."
        );
        setAuthMode("login");
      }
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetLoading) return;

    if (newPasswordInput.trim().length < 6) {
      setResetError("كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف");
      return;
    }

    setResetError("");
    setResetLoading(true);

    const { error } = await supabase.auth.updateUser({
      password: newPasswordInput.trim(),
    });

    setResetLoading(false);
    if (error) {
      setResetError("تعذر تحديث كلمة المرور: " + error.message);
      return;
    }

    setNewPasswordInput("");
    setShowResetModal(false);
    setActiveTab("dashboard");
    setDbStatus("تم تحديث كلمة المرور بنجاح وأنت مسجل الدخول الآن");
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUserId(null);
    setUserEmail(null);
    setReports([]);
    setUserStats(null);
    setUserStatsError("");
    setDashboardSection("listings");
    setDashboardFilter("mine");
    setProfileName("");
    setProfileArea("");
    setProfilePhone("");
    setProfileFeedback("");
    setActiveTab("browse");
  };

  const handleCategoryChange = (cat: RealCategory) => {
    setNewCategory(cat);
    if (!canSellCategory(cat)) setNewDealType("rent");
    setNewUnit(CATEGORY_FORM[cat].units[0]);
    setNewModes([]);
    setNewSpecialty("");
    setNewExperience("");
    setAiDraft("");
  };

  const toggleMode = (mode: string) => {
    setNewModes((prev) =>
      prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode]
    );
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const room = MAX_IMAGES - existingImages.length - newImages.length;
    if (room <= 0) {
      setAddError(`الحد الأقصى ${MAX_IMAGES} صور للإعلان`);
      return;
    }

    const accepted: { file: File; preview: string }[] = [];
    let errorMsg = "";

    for (const file of files.slice(0, room)) {
      if (!file.type.startsWith("image/")) {
        errorMsg = "اختر ملفات صور فقط";
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        errorMsg = "في صورة حجمها أكبر من 5 ميجابايت وتم تجاهلها";
        continue;
      }
      accepted.push({ file, preview: URL.createObjectURL(file) });
    }

    if (files.length > room) {
      errorMsg = `الحد الأقصى ${MAX_IMAGES} صور، تم تجاهل الباقي`;
    }

    setAddError(errorMsg);
    if (accepted.length > 0) {
      setNewImages((prev) => [...prev, ...accepted]);
    }
  };

  const removeExistingAt = (i: number) =>
    setExistingImages((prev) => prev.filter((_, idx) => idx !== i));

  const removeNewAt = (i: number) =>
    setNewImages((prev) => {
      URL.revokeObjectURL(prev[i].preview);
      return prev.filter((_, idx) => idx !== i);
    });

    async function uploadListingImage(
    originalFile: File
  ): Promise<{ url?: string; error?: string }> {
    const file = await compressImage(originalFile);
    const fileExt = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const fileName = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${fileExt}`;
    if (!userId) {
      return { error: "لازم تسجل دخول قبل رفع الصور" };
    }
    // كل مستخدم يرفع داخل فولدر باسم الـ user_id بتاعه (مطلوب لسياسات Storage)
    const filePath = `${userId}/${fileName}`;

    const { error } = await supabase.storage
      .from("listing-images")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      return { error: error.message };
    }

    const { data } = supabase.storage
      .from("listing-images")
      .getPublicUrl(filePath);

    return { url: data?.publicUrl };
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        setFavoriteIds(parsed.map(Number).filter((n) => Number.isFinite(n)));
      }
    } catch {
      // التخزين مش متاح: المفضلة هتشتغل في الجلسة دي بس
    }
  }, []);

  useEffect(() => {
    // Service Worker بسيط: مطلوب علشان المتصفح يعتبر الموقع قابل للتثبيت
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    // لو التطبيق مفتوح كتطبيق مثبّت بالفعل، منعرضش أي حاجة
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const ios =
      /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIsIOS(ios);

    // حدث التثبيت بنخزّنه بس، والبانر بيظهر بعد تسجيل الدخول/الحساب الجديد (showInstallBannerOnce)
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
      setInstallSupported(true);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setShowInstallBanner(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    // أيقونة «تثبيت» ثابتة: بتظهر دايماً طول ما التطبيق مش مثبّت (حتى لو حدث التثبيت لسه ما جاش)
    setInstallSupported(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // البانر يظهر مرة واحدة بس في العمر: أول ما المستخدم يسجّل دخول أو يعمل حساب جديد
  function showInstallBannerOnce() {
    if (isInstalled) return;
    // من غير نافذة تثبيت جاهزة (وهو مش iPhone) مفيش حاجة مفيدة نعرضها
    if (!installPrompt && !isIOS) return;
    try {
      if (localStorage.getItem(INSTALL_BANNER_KEY) === "1") return;
      localStorage.setItem(INSTALL_BANNER_KEY, "1");
    } catch {
      // لو التخزين مش متاح هنظهر البانر في الجلسة دي بس
    }
    setShowInstallBanner(true);
  }

  async function handleInstallClick() {
    if (!installPrompt) {
      if (isIOS) {
        // iPhone مفيهوش نافذة تثبيت: نعرض سطر الشرح القصير
        setShowInstallBanner(true);
      } else {
        showToast("التثبيت مش متاح دلوقتي، افتح الموقع من متصفح Chrome");
      }
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setIsInstalled(true);
    } catch {
      // تجاهل: المستخدم قفل النافذة أو المتصفح رفض
    }
    // نافذة التثبيت تتستخدم مرة واحدة بس
    setInstallPrompt(null);
    setShowInstallBanner(false);
  }

  const canShowInstall = installSupported && !isInstalled;

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      setLoadingDb(true);

      const { data: sessionData } = await supabase.auth.getSession();
      const currentUid = sessionData.session?.user?.id ?? null;
      const currentEmail = sessionData.session?.user?.email ?? null;
      const currentIsAdmin = isAdminEmail(currentEmail);

      if (active) {
        setUserId(currentUid);
        setUserEmail(currentEmail);
        if (currentIsAdmin) setDashboardFilter("all");
      }

      if (currentUid && active) {
        await loadAdvertiserProfile(currentUid);
      }

      if (currentIsAdmin && active) {
        await loadReports();
      }

      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .order("created_at", { ascending: false });

      if (!active) return;

      if (error) {
        setLoadError(error.message);
        setDbStatus("خطأ Supabase: " + error.message);
        setListings([]);
      } else if (data && data.length > 0) {
        setLoadError("");
        const mapped = data.map((row) =>
          mapDbRowToListing(row as Record<string, unknown>, currentUid)
        );
        setListings(mapped);
        setDbStatus(`متصل بـ Supabase • ${data.length} إعلان محفوظ`);

        // لو الرابط فيه ?ad=رقم_الإعلان نفتح الإعلان مباشرة
        const sharedId = Number(
          new URLSearchParams(window.location.search).get("ad")
        );
        if (sharedId) {
          const sharedListing = mapped.find((item) => item.id === sharedId);
          if (sharedListing && !sharedListing.isExpired) {
            openListingDetails(sharedListing);
          } else {
            setShareToast("هذا الإعلان انتهى أو تم حذفه");
            window.setTimeout(() => setShareToast(""), 3000);
          }
          window.history.replaceState({}, "", window.location.pathname);
        }
      } else {
        setLoadError("");
        setListings([]);
        setDbStatus("متصل بـ Supabase • لا توجد إعلانات بعد");
      }

      const { data: revData } = await supabase
        .from("reviews")
        .select("*")
        .order("created_at", { ascending: false });
      if (active && revData) setReviews(revData as Review[]);

      setLoadingDb(false);
    }

    loadInitialData();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return;
        const nextUid = session?.user?.id ?? null;
        const nextEmail = session?.user?.email ?? null;
        setUserId(nextUid);
        setUserEmail(nextEmail);
        if (nextUid) {
          loadAdvertiserProfile(nextUid);
        }
        if (isAdminEmail(nextEmail)) {
          loadReports();
        }
        setListings((prev) =>
          prev.map((item) => ({
            ...item,
            isMine: Boolean(
              nextUid && item.userId && item.userId === nextUid
            ),
          }))
        );

        if (event === "PASSWORD_RECOVERY") {
          setShowAuthModal(false);
          setResetError("");
          setNewPasswordInput("");
          setShowResetModal(true);
        }
      }
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const buildTitle = () => {
    if (newTitle.trim()) return newTitle.trim();
    const place = newArea.trim() || newGov;
    const clip = (t: string) =>
      t.length > 60 ? `${t.slice(0, 60).trim()}…` : t;
    if (isPerson) {
      const base = newSpecialty.trim() || newProvider.trim();
      return base
        ? `${base} - ${place}`
        : `${clip(newNotes.trim())} - ${place}`;
    }
    return `${clip(newNotes.trim()) || newProvider.trim()} - ${place}`;
  };

  const buildHighlight = () => {
    const parts = [
      newSpecialty.trim(),
      newExperience ? `خبرة ${newExperience}` : "",
      newModes.join(" • "),
      newNotes.trim(),
    ].filter(Boolean);
    return parts.join(" • ");
  };

  const handleAiEnhance = async () => {
    if (aiLoading) return;

    const hasInput =
      newTitle.trim() ||
      newNotes.trim() ||
      newSpecialty.trim() ||
      newProvider.trim();

    if (!hasInput) {
      setAddError("اكتب أي تفاصيل بسيطة أو عنوان مبدئي الأول عشان الذكاء الاصطناعي يصيغهم لك");
      return;
    }

    setAddError("");
    setAiLoading(true);

    const catObj =
      CATEGORIES.find((c) => c.key === newCategory) || CATEGORIES[1];

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setAddError("سجّل دخولك الأول عشان تستخدم الذكاء الاصطناعي");
        return;
      }

      const res = await fetch("/api/enhance-listing", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          categoryLabel: catObj.label,
          governorate: newGov,
          area: newArea.trim(),
          provider: newProvider.trim(),
          specialty: newSpecialty.trim(),
          experience: newExperience,
          modes: newModes,
          price: newPrice.trim(),
          unit: newUnit,
          title: newTitle.trim(),
          notes: newNotes.trim(),
          isPerson,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setAddError(data?.error || "تعذر الاتصال بالذكاء الاصطناعي حالياً");
        setAiLoading(false);
        return;
      }

      if (data.title) {
        setNewTitle(data.title);
      }
      if (data.description) {
        setNewNotes(data.description);
        setAiDraft(data.description);
      }
    } catch {
      setAddError("تعذر الاتصال بالسيرفر، تأكد من اتصال الإنترنت وحاول تاني");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      openAuthForAction("add");
      return;
    }

    const hasContent =
      newTitle.trim() ||
      newNotes.trim() ||
      newSpecialty.trim() ||
      newProvider.trim();
    if (!hasContent || submitting) return;

    const cleanDigits = newPhone.replace(/\D/g, "");
    if (cleanDigits.length < 10) {
      setAddError("اكتب رقم موبايل صحيح، مثل 01012345678");
      return;
    }

    setAddError("");
    setSubmitting(true);

    const uploadedUrls: string[] = [];
    for (const img of newImages) {
      const uploadRes = await uploadListingImage(img.file);
      if (uploadRes.error || !uploadRes.url) {
        await removeImagesFromStorage(uploadedUrls);
        setAddError("تعذر رفع الصورة: " + (uploadRes.error ?? "خطأ غير معروف"));
        setSubmitting(false);
        return;
      }
      uploadedUrls.push(uploadRes.url);
    }

    const finalImageUrls = [...existingImages, ...uploadedUrls];
    const finalImageUrl = finalImageUrls[0] ?? null;
    const removedUrls = (editingListing?.imageUrls ?? []).filter(
      (u) => !finalImageUrls.includes(u)
    );

    const catObj =
      CATEGORIES.find((c) => c.key === newCategory) || CATEGORIES[1];
    const finalTitle = buildTitle();
    const finalArea =
      canonicalArea(newArea, suggestedFormAreas) || "وسط البلد";
    const finalPrice = newPrice.trim() || "حسب الاتفاق";
    const finalDealType: DealType =
      canSellCategory(newCategory) && newDealType === "sale" ? "sale" : "rent";
    const finalUnit = newPrice.trim()
      ? finalDealType === "sale"
        ? "جنيه"
        : newUnit
      : "";
    const finalPhone = cleanDigits;
    const finalProvider =
      newProvider.trim() || profileName.trim() || "حسابك على إيجار";
    const finalHighlight =
      aiDraft || buildHighlight() || "إعلان جديد مضاف حديثاً • تواصل مباشر";

    if (editingListing) {
      if (!canManageItem(editingListing)) {
        setAddError("غير مسموح بتعديل هذا الإعلان");
        setSubmitting(false);
        return;
      }

      const updatePayload = {
        title: finalTitle,
        category: newCategory,
        category_label: catObj.label,
        governorate: newGov,
        area: finalArea,
        price: finalPrice,
        unit: finalUnit,
        provider: finalProvider,
        phone: finalPhone,
        highlight: finalHighlight,
        image_url: finalImageUrl,
        image_urls: finalImageUrls,
        deal_type: finalDealType,
      };

      let updateQuery = supabase
        .from("listings")
        .update(updatePayload)
        .eq("id", editingListing.id);

      if (!isAdmin) {
        updateQuery = updateQuery.eq("user_id", userId);
      }

      const { data, error } = await updateQuery.select().single();

      if (error || !data) {
        setAddError(
          "ما قدرناش نحفظ التعديلات. راجع صلاحيات Supabase أو النت" +
            (error ? ` (${error.message})` : "")
        );
        setSubmitting(false);
        return;
      }

      const updated = mapDbRowToListing(
        data as Record<string, unknown>,
        userId
      );
      setListings((prev) =>
        prev.map((item) => (item.id === editingListing.id ? updated : item))
      );
      await removeImagesFromStorage(removedUrls);
      setDbStatus("تم تحديث الإعلان بنجاح");
    } else {
      const insertPayload = {
        title: finalTitle,
        category: newCategory,
        category_label: catObj.label,
        governorate: newGov,
        area: finalArea,
        price: finalPrice,
        unit: finalUnit,
        verified: true,
        available: true,
        provider: finalProvider,
        phone: finalPhone,
        highlight: finalHighlight,
        image_url: finalImageUrl,
        image_urls: finalImageUrls,
        views: 1,
        whatsapp_clicks: 0,
        deal_type: finalDealType,
        user_id: userId,
      };

      const { data, error } = await supabase
        .from("listings")
        .insert(insertPayload)
        .select()
        .single();

      if (error || !data) {
        setAddError(
          error?.message?.includes("الحد الأقصى")
            ? error.message
            : "ما قدرناش نحفظ إعلانك. راجع النت وحاول تاني" +
                (error ? ` (${error.message})` : "")
        );
        setSubmitting(false);
        return;
      }

      const saved = mapDbRowToListing(
        data as Record<string, unknown>,
        userId
      );
      setListings((prev) => [saved, ...prev]);
      setLoadError("");
      setDbStatus("تم حفظ الإعلان في Supabase بنجاح");
    }

    setMode(groupOf(newCategory) === "service" ? "service" : finalDealType);
    setSelectedCategory("all");
    resetListingForm(false);
    setSubmitting(false);
    setShowAddModal(false);
    setActiveTab("dashboard");
  };

  const handleAdminResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || adminResetLoading) return;

    const loginId = parseLoginId(adminResetId);
    if (!loginId) {
      setAdminResetMsg({
        type: "error",
        text: "اكتب رقم موبايل مصري صحيح أو بريد إلكتروني صحيح",
      });
      return;
    }
    if (adminResetPass.length < 6) {
      setAdminResetMsg({
        type: "error",
        text: "كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف",
      });
      return;
    }

    setAdminResetLoading(true);
    setAdminResetMsg(null);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setAdminResetMsg({ type: "error", text: "سجّل الدخول من جديد" });
        return;
      }

      const res = await fetch("/api/enhance-listing/admin/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: loginId.email,
          newPassword: adminResetPass,
        }),
      });
      const result = (await res.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!res.ok) {
        setAdminResetMsg({
          type: "error",
          text: result.error || "تعذر تغيير كلمة المرور",
        });
        return;
      }

      setAdminResetMsg({
        type: "ok",
        text: "تم تغيير كلمة المرور. ابعتها للمستخدم وخليه يدخل بيها.",
      });
      setAdminResetPass("");
    } catch {
      setAdminResetMsg({ type: "error", text: "حدث خطأ في الاتصال" });
    } finally {
      setAdminResetLoading(false);
    }
  };

  const showToast = (message: string) => {
    setShareToast(message);
    window.setTimeout(() => setShareToast(""), 2500);
  };

  const handleShareListing = async (item: Listing) => {
    const url = getShareUrl(item.id);
    const priceText = hasPrice(item)
      ? `${item.price} ${item.unit}`.trim()
      : "السعر عند التواصل";
    const text = `${item.title}\n📍 ${item.governorate} • ${item.area}\n💰 ${priceText}\nشوف الإعلان على منصة إيجار:`;

    // على الموبايل بتفتح قائمة المشاركة (واتساب وغيره)
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: item.title, text, url });
        return;
      } catch (err) {
        // المستخدم قفل القائمة: مفيش حاجة نعملها
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    // على الكمبيوتر (أو لو المشاركة مش متاحة) ننسخ النص مع الرابط
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      showToast("تم نسخ رابط الإعلان ✓");
    } catch {
      showToast("تعذر نسخ الرابط");
    }
  };

  const openListingDetails = async (item: Listing) => {
    const nextViews = item.views + 1;
    const updatedItem = { ...item, views: nextViews };
    setSelectedListing(updatedItem);

    setListings((prev) =>
      prev.map((x) => (x.id === item.id ? updatedItem : x))
    );

    await supabase.rpc("increment_listing_views", {
      listing_id_input: item.id,
    });
  };

  const openReportModalForListing = (item: Listing) => {
    setReportTarget(item);
    setReportReason("رقم خاطئ");
    setReportDetails("");
    setReportPhone("");
    setReportError("");
    setReportSuccess("");
    setShowReportModal(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || reportSubmitting) return;

    setReportError("");
    setReportSuccess("");
    setReportSubmitting(true);

    const payload = {
      listing_id: reportTarget.id,
      reason: reportReason,
      details: reportDetails.trim() || null,
      reporter_phone: reportPhone.replace(/\D/g, "") || null,
      status: "open",
    };

    let errorMessage = "";
    try {
      const res = await fetch("/api/submit-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const result = await res.json().catch(() => null);
        errorMessage = result?.error || "حدث خطأ غير متوقع";
      }
    } catch {
      errorMessage = "تعذر الاتصال بالسيرفر";
    }

    setReportSubmitting(false);

    if (errorMessage) {
      setReportError("تعذر إرسال البلاغ حالياً: " + errorMessage);
      return;
    }

    if (isAdmin) {
  loadReports();
}

    setReportSuccess("تم استلام بلاغك بنجاح وسيتم مراجعته من الإدارة.");
    setTimeout(() => {
      setShowReportModal(false);
      setReportTarget(null);
      setReportSuccess("");
    }, 1100);
  };

  const handleOpenListingFromReport = (listingId: number) => {
    const found = listings.find((item) => item.id === listingId);
    if (!found) {
      setDbStatus("هذا الإعلان غير متاح أو تم حذفه مسبقاً");
      return;
    }
    setSelectedListing(found);
  };

  const handleDeleteListingFromReport = async (
    reportItem: ListingReport
  ) => {
    if (!isAdmin || !userId || reportActionId !== null) return;
    setReportActionId(reportItem.id);

    const targetListing = listings.find(
      (item) => item.id === reportItem.listing_id
    );

    if (targetListing) {
      setListings((prev) => prev.filter((item) => item.id !== targetListing.id));

      await removeImagesFromStorage(targetListing.imageUrls);

      const { error } = await supabase
        .from("listings")
        .delete()
        .eq("id", targetListing.id);

      if (error) {
        setDbStatus("تعذر حذف الإعلان: " + error.message);
        setReportActionId(null);
        return;
      }
    }

    await supabase.from("reports").delete().eq("listing_id", reportItem.listing_id);
    setReports((prev) =>
      prev.filter((r) => r.listing_id !== reportItem.listing_id)
    );
    if (selectedListing?.id === reportItem.listing_id) {
      setSelectedListing(null);
    }
    setDbStatus("تم حذف الإعلان المخالف وبلاغه بنجاح");
    setReportActionId(null);
  };

  const handleDismissReport = async (reportId: number) => {
    if (!isAdmin || reportActionId !== null) return;
    setReportActionId(reportId);

    const { error } = await supabase.from("reports").delete().eq("id", reportId);
    if (error) {
      console.error("Error deleting report:", error);
      setDbStatus("تعذر حذف البلاغ: " + error.message);
    } else {
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      setDbStatus("تم حذف البلاغ بنجاح");
    }
    setReportActionId(null);
  };

  const toggleAvailability = async (id: number) => {
    const target = listings.find((item) => item.id === id);
    if (!target || !canManageItem(target) || !userId) return;
    const nextAvailable = !target.available;

    setListings((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, available: nextAvailable } : item
      )
    );

    let query = supabase
      .from("listings")
      .update({ available: nextAvailable })
      .eq("id", id);

    if (!isAdmin) {
      query = query.eq("user_id", userId);
    }

    await query;
  };

  const toggleFavorite = (id: number) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [id, ...prev];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // تجاهل: التخزين مش متاح
      }
      return next;
    });
  };

  const renewListing = async (id: number) => {
    const target = listings.find((item) => item.id === id);
    if (!target || !canManageItem(target) || !userId) return;

    const newExpiry = new Date(
      Date.now() + LISTING_LIFETIME_DAYS * 86400000
    ).toISOString();

    setListings((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              expiresAt: newExpiry,
              daysLeft: LISTING_LIFETIME_DAYS,
              isExpired: false,
            }
          : item
      )
    );

    let query = supabase
      .from("listings")
      .update({ expires_at: newExpiry })
      .eq("id", id);

    if (!isAdmin) {
      query = query.eq("user_id", userId);
    }

    const { error } = await query;
    if (error) {
      // رجّع الحالة القديمة لو التجديد فشل
      setListings((prev) => prev.map((item) => (item.id === id ? target : item)));
      setDbStatus("تعذر تجديد الإعلان: " + error.message);
    } else {
      showToast(`تم تجديد الإعلان ${LISTING_LIFETIME_DAYS} يوم ✓`);
    }
  };

  const deleteListing = async (id: number) => {
    const target = listings.find((item) => item.id === id);
    if (!target || !canManageItem(target) || !userId) return;

    setListings((prev) => prev.filter((item) => item.id !== id));
    setReports((prev) => prev.filter((r) => r.listing_id !== id));
    if (selectedListing?.id === id) {
      setSelectedListing(null);
    }

    await removeImagesFromStorage(target.imageUrls);

    let query = supabase.from("listings").delete().eq("id", id);

    if (!isAdmin) {
      query = query.eq("user_id", userId);
    }

    const { error } = await query;
    if (error) {
      setDbStatus("تعذر الحذف من قاعدة البيانات: " + error.message);
    } else {
      setDbStatus("تم حذف الإعلان وصورته بنجاح");
    }
  };

  const handleWhatsappClick = async (id: number) => {
    const target = listings.find((item) => item.id === id);
    if (!target) return;
    const nextClicks = target.whatsappClicks + 1;

    setListings((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, whatsappClicks: nextClicks } : item
      )
    );

    logContactClick(id, "whatsapp");

    await supabase.rpc("increment_whatsapp_clicks", {
      listing_id_input: id,
    });
  };

  // تسجيل نقرة تواصل (واتساب/اتصال) في جدول contact_clicks.
  // لو فشل التسجيل مابنوقفش الزائر ولا بنظهرله خطأ.
  const logContactClick = (id: number, channel: "whatsapp" | "call") => {
    void (async () => {
      try {
        await supabase
          .from("contact_clicks")
          .insert({ listing_id: id, channel });
      } catch {
        // تجاهل
      }
    })();
  };

  const statsFor = (id: number) => {
    const r = reviews.filter((x) => x.listing_id === id);
    const count = r.length;
    const avg = count ? r.reduce((sum, x) => sum + x.rating, 0) / count : 0;
    return { count, avg };
  };

  const openReview = (item: Listing) => {
    setReviewTarget(item);
    setReviewRating(0);
    setReviewComment("");
    setReviewName("");
    setReviewMsg("");
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || reviewSubmitting) return;
    if (reviewRating < 1) {
      setReviewMsg("اختر عدد النجوم أولاً");
      return;
    }

    try {
      const done: number[] = JSON.parse(
        localStorage.getItem("ejar_reviewed") || "[]"
      );
      if (done.includes(reviewTarget.id)) {
        setReviewMsg("لقد قمت بتقييم هذا الإعلان من قبل");
        return;
      }
    } catch {}

    setReviewSubmitting(true);
    const payload = {
      listing_id: reviewTarget.id,
      rating: reviewRating,
      comment: reviewComment.trim(),
      reviewer: reviewName.trim() || "زائر",
    };

    let errorMessage = "";
    try {
      const res = await fetch("/api/submit-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const result = await res.json().catch(() => null);
        errorMessage = result?.error || "حدث خطأ غير متوقع";
      }
    } catch {
      errorMessage = "تعذر الاتصال بالسيرفر";
    }

    if (errorMessage) {
      setReviewSubmitting(false);
      setReviewMsg(errorMessage);
      return;
    }

    const saved: Review = { id: Date.now(), ...payload };
    setReviews((prev) => [saved, ...prev]);

    try {
      const done: number[] = JSON.parse(
        localStorage.getItem("ejar_reviewed") || "[]"
      );
      localStorage.setItem(
        "ejar_reviewed",
        JSON.stringify([...done, reviewTarget.id])
      );
    } catch {}

    setReviewSubmitting(false);
    setReviewTarget(null);
    setDbStatus("تم حفظ التقييم، شكراً لك");
  };

  const rentCount = listings.filter((i) => modeOf(i) === "rent").length;
  const saleCount = listings.filter((i) => modeOf(i) === "sale").length;
  const serviceCount = listings.filter((i) => modeOf(i) === "service").length;
  const countByCat = (k: RealCategory) =>
    listings.filter((i) => i.category === k).length;

  const chipCls = (active: boolean) =>
    `shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition active:scale-95 sm:text-sm ${
      active
        ? "bg-[#1B4332] text-white shadow-xs"
        : "border border-[#E4DEC9] bg-white text-[#23332B] hover:bg-[#F3EFE8]"
    }`;

  const pickCategory = (k: CategoryKey) => {
    setSelectedCategory(k);
    setEduSubject("all");
    setEduStage("all");
    setShowAllCats(false);
    setCatFilter("");
  };

  const rentCats = CATEGORIES.filter((c) => c.group === "rent");
  const serviceCats = CATEGORIES.filter((c) => c.group === "service");
  // في تاب البيع بنعرض الأقسام اللي بتقبل البيع بس
  const saleCats = rentCats.filter((c) =>
    canSellCategory(c.key as RealCategory)
  );
  const quickCats =
    mode === "sale"
      ? saleCats
      : rentCats.filter((c) => RENT_QUICK.includes(c.key as RealCategory));
  const pickedExtra =
    mode !== "sale" &&
    selectedCategory !== "all" &&
    groupOf(selectedCategory as RealCategory) === "rent" &&
    !RENT_QUICK.includes(selectedCategory as RealCategory)
      ? rentCats.find((c) => c.key === selectedCategory)
      : undefined;
  const modalCats = (mode === "sale" ? saleCats : rentCats).filter((c) => {
    const f = catFilter.trim();
    if (!f) return true;
    return (
      c.label.includes(f) ||
      (CATEGORY_HINTS[c.key as RealCategory] || "").includes(f)
    );
  });

  // المناطق المتاحة للمحافظة المختارة: القايمة الثابتة + أي منطقة الناس كتبتها
  // وقدام كل منطقة عدد الإعلانات (المناطق اللي فيها إعلانات بتظهر الأول)
  const areaOptions: { name: string; count: number }[] = (() => {
    if (governorate === "كل المحافظات") return [];
    const map = new Map<string, { name: string; count: number }>();
    const add = (raw: string, counted: boolean) => {
      const name = raw.trim();
      if (!name) return;
      const key = normalizeAreaKey(name);
      const current = map.get(key);
      if (current) {
        if (counted) current.count += 1;
      } else {
        map.set(key, { name, count: counted ? 1 : 0 });
      }
    };
    (POPULAR_AREAS[governorate] ?? []).forEach((n) => add(n, false));
    listings
      .filter((i) => !i.isExpired && i.governorate === governorate)
      .forEach((i) => add(i.area, true));
    return Array.from(map.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, "ar")
    );
  })();

  // اقتراحات المناطق عند إضافة أو تعديل إعلان (من غير تكرار)
  const suggestedFormAreas: string[] = (() => {
    const seen = new Map<string, string>();
    [
      ...(POPULAR_AREAS[newGov] ?? []),
      ...listings.filter((i) => i.governorate === newGov).map((i) => i.area),
    ].forEach((raw) => {
      const name = raw.trim();
      if (!name) return;
      const key = normalizeAreaKey(name);
      if (!seen.has(key)) seen.set(key, name);
    });
    return Array.from(seen.values());
  })();

  const eduSubjectWords = EDU_SUBJECTS.find((s) => s.key === eduSubject)?.words;
  const eduStageWords = EDU_STAGES.find((s) => s.key === eduStage)?.words;
  const eduBase = listings.filter(
    (i) =>
      !i.isExpired &&
      i.category === "education" &&
      (governorate === "كل المحافظات" || i.governorate === governorate)
  );
  const eduSubjectCount = (words?: string[]) =>
    eduBase.filter((i) => {
      const t = normalizeAreaKey(`${i.title} ${i.highlight}`);
      return (
        (!words || matchesAnyWord(t, words)) &&
        (!eduStageWords || matchesAnyWord(t, eduStageWords))
      );
    }).length;
  const eduStageCount = (words?: string[]) =>
    eduBase.filter((i) => {
      const t = normalizeAreaKey(`${i.title} ${i.highlight}`);
      return (
        (!words || matchesAnyWord(t, words)) &&
        (!eduSubjectWords || matchesAnyWord(t, eduSubjectWords))
      );
    }).length;

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    governorate !== "كل المحافظات" ||
    selectedArea !== "كل المناطق" ||
    selectedCategory !== "all" ||
    onlyAvailable ||
    onlyFavorites;

  const clearAllFilters = () => {
    setSearchQuery("");
    setGovernorate("كل المحافظات");
    setSelectedArea("كل المناطق");
    setSelectedCategory("all");
    setEduSubject("all");
    setEduStage("all");
    setOnlyAvailable(false);
    setOnlyFavorites(false);
    setSortBy("random");
  };

  const parsedSearch = searchTokens(searchQuery);

  const shuffleKey = (id: number, seed: number) => {
    const x = Math.sin(id * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  const filteredListings = listings
    .filter((item) => {
      // الإعلانات المنتهية مبتظهرش للزوار (صاحبها بيشوفها في لوحته ويجددها)
      if (item.isExpired) return false;
      const hasQuery = searchQuery.trim().length > 0;
      const matchesCategory =
        selectedCategory === "all"
          ? hasQuery || onlyFavorites || modeOf(item) === mode
          : item.category === selectedCategory && modeOf(item) === mode;
      const matchesGov =
        governorate === "كل المحافظات" || item.governorate === governorate;
      const matchesArea =
        governorate === "كل المحافظات" ||
        selectedArea === "كل المناطق" ||
        normalizeAreaKey(item.area) === normalizeAreaKey(selectedArea);
      const matchesAvailable = !onlyAvailable || item.available;
      const matchesFavorite = !onlyFavorites || favoriteIds.includes(item.id);

      const itemNorm =
        item.category === "education"
          ? normalizeAreaKey(`${item.title} ${item.highlight}`)
          : "";
      const matchesEduFilters =
        selectedCategory !== "education" ||
        ((!eduSubjectWords || matchesAnyWord(itemNorm, eduSubjectWords)) &&
          (!eduStageWords || matchesAnyWord(itemNorm, eduStageWords)));

      const q = normalizeSearch(searchQuery);
      const has = (w: string) => q.includes(normalizeSearch(w));
      // لو الزائر كتب مادة في البحث (مثلاً "مدرس إنجليزي") نعرض مدرسين المادة دي بس
      const qSubject = q
        ? EDU_SUBJECTS.find((s) => matchesAnyWord(q, s.words))
        : undefined;
      const matchesQuery =
        !q ||
        smartSearchScore(item, parsedSearch) > 0 ||
        (parsedSearch.genericTrade && item.category === "trades") ||
        (has("مدرس") &&
          item.category === "education" &&
          (!qSubject || matchesAnyWord(itemNorm, qSubject.words))) ||
        (has("دروس") &&
          item.category === "education" &&
          (!qSubject || matchesAnyWord(itemNorm, qSubject.words))) ||
        (has("مصور") && item.category === "photography") ||
        (has("تصوير") && item.category === "photography") ||
        (has("فوتوغراف") && item.category === "photography") ||
        (has("محامي") && item.category === "legal") ||
        (has("محام") && item.category === "legal") ||
        (has("قانون") && item.category === "legal") ||
        (has("قضية") && item.category === "legal") ||
        (has("ممرض") && item.category === "medical") ||
        (has("تمريض") && item.category === "medical") ||
        (has("دكتور") && item.category === "medical") ||
        (has("طبيب") && item.category === "medical") ||
        (has("علاج طبيعي") && item.category === "medical") ||
        (has("تحاليل") && item.category === "medical") ||
        (has("قاعة") && item.category === "events") ||
        (has("شقة") && item.category === "realestate") ||
        matchesCategoryHints(item.category, q);

      return (
        matchesCategory &&
        matchesGov &&
        matchesArea &&
        matchesAvailable &&
        matchesFavorite &&
        matchesEduFilters &&
        matchesQuery
      );
    })
    .sort((a, b) => {
      if (sortBy === "price_asc") {
        const pa = parseNumericPrice(a.price);
        const pb = parseNumericPrice(b.price);
        if (pa === null && pb === null) return 0;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return pa - pb;
      }
      if (sortBy === "price_desc") {
        const pa = parseNumericPrice(a.price);
        const pb = parseNumericPrice(b.price);
        if (pa === null && pb === null) return 0;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return pb - pa;
      }
      if (sortBy === "rating") {
        return statsFor(b.id).avg - statsFor(a.id).avg;
      }
      // بحث نصي: الأقرب للكلمة المكتوبة يطلع الأول
      if (parsedSearch.tokens.length > 0) {
        const diff =
          smartSearchScore(b, parsedSearch) - smartSearchScore(a, parsedSearch);
        if (diff !== 0) return diff;
      }
      // ترتيب متنوع: بيتبدّل مع كل ريفرش، وثابت طول ما الزائر على نفس الصفحة
      if (sortBy === "random") {
        return shuffleKey(a.id, shuffleSeed) - shuffleKey(b.id, shuffleSeed);
      }
      return 0;
    });

  const myListings = listings.filter((item) => item.isMine);
  const dashboardListings = (
    isAdmin && dashboardFilter === "all" ? listings : myListings
  ).filter((item) => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.provider.toLowerCase().includes(q) ||
      item.phone.toLowerCase().includes(q) ||
      item.governorate.toLowerCase().includes(q) ||
      item.area.toLowerCase().includes(q)
    );
  });

  const statsSource =
    isAdmin && dashboardFilter === "all" ? listings : myListings;
  const totalViews = statsSource.reduce((sum, item) => sum + item.views, 0);
  const totalLeads = statsSource.reduce(
    (sum, item) => sum + item.whatsappClicks,
    0
  );

  const inputCls =
    "w-full rounded-xl border border-[#DFD9CE] bg-[#FBF9F6] px-3 py-2.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none";

  return (
    <div className="min-h-screen bg-[#FBF9F6] pb-20 text-[#18221D] sm:pb-0">
      <header className="sticky top-0 z-30 border-b border-[#E6E0D6] bg-[#FBF9F6]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-3.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab("browse");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex items-center gap-2.5 text-right"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-base font-extrabold text-[#FBF9F6] sm:h-10 sm:w-10 sm:text-lg">
              إ
            </div>
            <div>
              <span className="text-lg font-extrabold text-[#1B4332] sm:text-xl">
                إيجار
              </span>
              <span className="mr-2 hidden rounded-full bg-[#E8F3E2] px-2.5 py-0.5 text-xs font-semibold text-[#1B4332] sm:inline-block">
                سوق التأجير والخدمات في مصر
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:hidden">
            {canShowInstall && (
              <button
                type="button"
                onClick={handleInstallClick}
                aria-label="تثبيت التطبيق"
                title="تثبيت التطبيق"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#1B4332] bg-white text-[#1B4332] transition hover:bg-[#EEF5EB]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M12 3v12" />
                  <path d="m7 10 5 5 5-5" />
                  <path d="M5 21h14" />
                </svg>
              </button>
            )}
            {userId ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-xl border border-[#D8D1C5] bg-white px-2.5 py-1.5 text-xs font-bold text-[#8A3B2B]"
              >
                خروج
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthForAction(null)}
                className="rounded-xl border border-[#1B4332] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1B4332]"
              >
                دخول
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="rounded-xl bg-[#1B4332] px-3 py-1.5 text-xs font-bold text-white"
            >
              + إعلان
            </button>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            {canShowInstall && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="flex items-center gap-1.5 rounded-xl border border-[#1B4332] bg-white px-3 py-2 text-sm font-bold text-[#1B4332] transition hover:bg-[#EEF5EB]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M12 3v12" />
                  <path d="m7 10 5 5 5-5" />
                  <path d="M5 21h14" />
                </svg>
                تثبيت
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab("browse")}
              className={`rounded-xl px-3 py-2 text-sm font-bold transition ${
                activeTab === "browse"
                  ? "bg-[#E8F3E2] text-[#1B4332]"
                  : "text-[#47554E] hover:bg-[#F3EFE8]"
              }`}
            >
              تصفح الإعلانات
            </button>
            <button
              type="button"
              onClick={handleOpenDashboard}
              className={`rounded-xl px-3 py-2 text-sm font-bold transition ${
                activeTab === "dashboard"
                  ? "bg-[#E8F3E2] text-[#1B4332]"
                  : "text-[#47554E] hover:bg-[#F3EFE8]"
              }`}
            >
              {isAdmin
                ? `لوحة الأدمن (${listings.length})`
                : `لوحة المُعلِن (${myListings.length})`}
            </button>

            {userId ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={displayAccount(userEmail) || "تسجيل الخروج"}
                className="rounded-xl border border-[#D8D1C5] bg-white px-3 py-2 text-sm font-bold text-[#8A3B2B] transition hover:bg-[#FDF6F4]"
              >
                خروج
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthForAction(null)}
                className="rounded-xl border border-[#1B4332] bg-white px-3 py-2 text-sm font-bold text-[#1B4332] transition hover:bg-[#EEF5EB]"
              >
                دخول المعلنين
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#143326]"
            >
              + أضف إعلانك
            </button>
          </div>
        </div>
      </header>

      {shareToast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-[#18221D] px-4 py-2 text-xs font-bold text-white shadow-lg"
        >
          {shareToast}
        </div>
      )}

      {showInstallBanner && !isInstalled && (
        <div
          role="dialog"
          aria-label="تثبيت تطبيق إيجار"
          className="fixed right-3 bottom-20 left-3 z-40 rounded-2xl border border-[#DCE3DA] bg-white p-3.5 shadow-xl sm:right-6 sm:bottom-6 sm:left-auto sm:w-96"
        >
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon-192.png"
              alt=""
              className="h-11 w-11 shrink-0 rounded-xl"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#1B4332]">
                تحب تنزّل تطبيق إيجار؟
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#5A6660]">
                {installPrompt
                  ? "هيتحط على شاشة موبايلك وتفتحه بضغطة."
                  : "اضغط زر المشاركة، وبعدين «إضافة إلى الشاشة الرئيسية»."}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            {installPrompt ? (
              <>
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="flex-1 rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#143326]"
                >
                  موافق
                </button>
                <button
                  type="button"
                  onClick={() => setShowInstallBanner(false)}
                  className="flex-1 rounded-xl border border-[#D8D1C5] px-4 py-2.5 text-sm font-bold text-[#47554E] transition hover:bg-[#F3EFE8]"
                >
                  مش دلوقتي
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowInstallBanner(false)}
                className="flex-1 rounded-xl border border-[#D8D1C5] px-4 py-2.5 text-sm font-bold text-[#47554E] transition hover:bg-[#F3EFE8]"
              >
                تمام
              </button>
            )}
          </div>
        </div>
      )}

      {activeTab === "browse" ? (
        <>
          <section className="mx-auto max-w-6xl px-4 pt-4 pb-6 sm:px-6 sm:pt-6 sm:pb-10">
            <div className="relative overflow-hidden rounded-2xl border border-[#DCE3DA] bg-[#1B4332] shadow-sm sm:rounded-3xl">
              <div
                className="absolute inset-0 bg-cover bg-left opacity-80"
                style={{
                  backgroundImage:
                    "url('https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1400&q=80')",
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-l from-[#1B4332] via-[#1B4332]/92 to-[#1B4332]/25" />

              <div className="relative z-10 px-5 py-7 text-white sm:px-12 sm:py-16">
                <div className="max-w-xl space-y-2.5 sm:space-y-4">
                  <span className="inline-block rounded-full border border-[#C8E6B8]/40 bg-[#153427]/80 px-3 py-0.5 text-[11px] font-bold text-[#C8E6B8] sm:px-3.5 sm:py-1 sm:text-xs">
                    من منطقتك، وفي متناولك
                  </span>
                  <h1 className="text-2xl font-extrabold leading-tight sm:text-5xl">
                    كل اللي تحتاجه، للإيجار.
                  </h1>
                  <p className="text-xs leading-relaxed text-[#E9F2E6] sm:text-base">
                    أجر من شقة لعطلة، لقاعة ومصور لفرحك، لفني أو مدرس أو محامي
                    أو تمريض منزلي قريب منك. دوّر وتواصل مع المعلن مباشرة.
                  </p>
                </div>
              </div>
            </div>

            <div className="relative z-20 mx-auto -mt-4 max-w-5xl rounded-2xl border border-[#E5DFD5] bg-white p-3 shadow-md sm:-mt-7 sm:p-4">
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:items-center md:gap-3">
                <div
                  className={
                    governorate !== "كل المحافظات"
                      ? "md:col-span-5"
                      : "md:col-span-6"
                  }
                >
                  <label className="mb-1 hidden text-[11px] font-bold text-[#5A6660] sm:block">
                    البحث الذكي
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث عن شقة، مصور، سباك، فستان..."
                      className="w-full rounded-xl border border-[#DFD9CE] bg-[#FBF9F6] py-2.5 pr-3.5 pl-9 text-sm text-[#18221D] placeholder:text-[#8A948E] focus:border-[#1B4332] focus:bg-white focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="مسح البحث"
                        className="absolute top-1/2 left-2.5 -translate-y-1/2 rounded-full bg-[#E6E0D6] px-1.5 py-0.5 text-[11px] font-bold text-[#384740] hover:bg-[#D5CEC2]"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                <div
                  className={`grid grid-cols-12 gap-2 md:items-end ${
                    governorate !== "كل المحافظات"
                      ? "md:col-span-7"
                      : "md:col-span-6"
                  }`}
                >
                  <div
                    className={
                      governorate !== "كل المحافظات"
                        ? hasActiveFilters
                          ? "col-span-5"
                          : "col-span-6"
                        : hasActiveFilters
                        ? "col-span-8"
                        : "col-span-12"
                    }
                  >
                    <label className="mb-1 hidden text-[11px] font-bold text-[#5A6660] sm:block">
                      المحافظة
                    </label>
                    <select
                      value={governorate}
                      onChange={(e) => {
                        setGovernorate(e.target.value);
                        setSelectedArea("كل المناطق");
                      }}
                      className="w-full rounded-xl border border-[#DFD9CE] bg-[#FBF9F6] px-3 py-2.5 text-sm font-semibold text-[#18221D] focus:border-[#1B4332] focus:bg-white focus:outline-none"
                    >
                      <option value="كل المحافظات">كل محافظات مصر</option>
                      {EGYPT_GOVERNORATES.map((gov) => (
                        <option key={gov} value={gov}>
                          {gov}
                        </option>
                      ))}
                    </select>
                  </div>

                  {governorate !== "كل المحافظات" && (
                    <div
                      className={
                        hasActiveFilters ? "col-span-4" : "col-span-6"
                      }
                    >
                      <label className="mb-1 hidden text-[11px] font-bold text-[#5A6660] sm:block">
                        الحي / المنطقة
                      </label>
                      <select
                        value={selectedArea}
                        onChange={(e) => setSelectedArea(e.target.value)}
                        aria-label="الحي أو المنطقة"
                        className="w-full rounded-xl border border-[#DFD9CE] bg-[#FBF9F6] px-3 py-2.5 text-sm font-semibold text-[#18221D] focus:border-[#1B4332] focus:bg-white focus:outline-none"
                      >
                        <option value="كل المناطق">
                          كل مناطق {governorate}
                        </option>
                        {areaOptions.map((opt) => (
                          <option key={opt.name} value={opt.name}>
                            {opt.name}
                            {opt.count > 0 ? ` (${opt.count})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {hasActiveFilters && (
                    <div
                      className={
                        governorate !== "كل المحافظات"
                          ? "col-span-3"
                          : "col-span-4"
                      }
                    >
                      <button
                        type="button"
                        onClick={clearAllFilters}
                        className="w-full rounded-xl border border-[#1B4332] bg-[#EEF5EB] px-2 py-2.5 text-xs font-extrabold text-[#1B4332] transition hover:bg-[#DFEDE0] sm:text-sm"
                      >
                        مسح الكل
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-2 overflow-x-auto border-t border-[#F0ECE4] pt-2.5 [scrollbar-width:none] sm:mt-3 sm:flex-wrap sm:pt-3">
                <span className="shrink-0 text-[11px] font-semibold text-[#68736D] sm:text-xs">
                  بحث سريع:
                </span>
                {SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setSearchQuery(item)}
                    className="shrink-0 whitespace-nowrap rounded-full bg-[#F4F1EA] px-3 py-1 text-xs font-semibold text-[#23382E] transition hover:bg-[#E4EFE0] active:scale-95"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <main className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16">
            <div className="mb-5 space-y-3 sm:mb-6">
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#E4DEC9] bg-white p-1.5 sm:max-w-lg">
                {(
                  [
                    { k: "rent", label: "تأجير", icon: "🏷️", count: rentCount },
                    { k: "sale", label: "بيع", icon: "💰", count: saleCount },
                    {
                      k: "service",
                      label: "خدمات",
                      icon: "🛠️",
                      count: serviceCount,
                    },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.k}
                    type="button"
                    onClick={() => {
                      setMode(m.k);
                      setSelectedCategory("all");
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition ${
                      mode === m.k
                        ? "bg-[#1B4332] text-white shadow-sm"
                        : "text-[#23332B] hover:bg-[#F3EFE8]"
                    }`}
                  >
                    <span aria-hidden>{m.icon}</span>
                    {m.label}
                    {m.count > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] ${
                          mode === m.k ? "bg-white/20" : "bg-[#F0ECE4]"
                        }`}
                      >
                        {m.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                {mode !== "service" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => pickCategory("all")}
                      className={chipCls(selectedCategory === "all")}
                    >
                      {mode === "sale" ? "كل البيع" : "كل التأجير"}
                    </button>
                    {pickedExtra && (
                      <button type="button" className={chipCls(true)}>
                        {pickedExtra.icon} {pickedExtra.label}
                      </button>
                    )}
                    {quickCats.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => pickCategory(c.key)}
                        className={chipCls(selectedCategory === c.key)}
                      >
                        <span aria-hidden>{c.icon}</span> {c.label}
                      </button>
                    ))}
                    {mode !== "sale" && (
                      <button
                        type="button"
                        onClick={() => setShowAllCats(true)}
                        className="shrink-0 whitespace-nowrap rounded-xl border-2 border-[#1B4332] bg-[#EEF5EB] px-3.5 py-2 text-xs font-extrabold text-[#1B4332] transition hover:bg-[#DFEDE0] sm:text-sm"
                      >
                        كل الأقسام ({rentCats.length}) ▾
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => pickCategory("all")}
                      className={chipCls(selectedCategory === "all")}
                    >
                      كل الخدمات
                    </button>
                    {serviceCats.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => pickCategory(c.key)}
                        className={chipCls(selectedCategory === c.key)}
                      >
                        <span aria-hidden>{c.icon}</span> {c.label}
                      </button>
                    ))}
                  </>
                )}
              </div>

              {selectedCategory === "education" && (
                <div className="space-y-2 rounded-2xl border border-[#EAE4D7] bg-white px-3.5 py-3">
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap">
                    <span className="shrink-0 text-[11px] font-semibold text-[#68736D] sm:text-xs">
                      المادة:
                    </span>
                    <button
                      type="button"
                      onClick={() => setEduSubject("all")}
                      className={chipCls(eduSubject === "all")}
                    >
                      كل المواد
                    </button>
                    {EDU_SUBJECTS.map((s) => {
                      const count = eduSubjectCount(s.words);
                      return (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => setEduSubject(s.key)}
                          className={`${chipCls(eduSubject === s.key)} ${
                            count === 0 && eduSubject !== s.key
                              ? "opacity-50"
                              : ""
                          }`}
                        >
                          {s.label}
                          <span className="mr-1 opacity-70">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap">
                    <span className="shrink-0 text-[11px] font-semibold text-[#68736D] sm:text-xs">
                      المرحلة:
                    </span>
                    <button
                      type="button"
                      onClick={() => setEduStage("all")}
                      className={chipCls(eduStage === "all")}
                    >
                      كل المراحل
                    </button>
                    {EDU_STAGES.map((s) => {
                      const count = eduStageCount(s.words);
                      return (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => setEduStage(s.key)}
                          className={`${chipCls(eduStage === s.key)} ${
                            count === 0 && eduStage !== s.key
                              ? "opacity-50"
                              : ""
                          }`}
                        >
                          {s.label}
                          <span className="mr-1 opacity-70">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EAE4D7] bg-white px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#1B4332]">
                  <span>النتائج: {filteredListings.length}</span>
                  {selectedArea !== "كل المناطق" && (
                    <span className="rounded-full bg-[#EEF5EB] px-2.5 py-0.5 text-[11px] font-bold text-[#1B4332]">
                      📍 {selectedArea}
                    </span>
                  )}
                  {searchQuery.trim() && selectedCategory === "all" && (
                    <span className="hidden font-semibold text-[#5A6660] sm:inline">
                      • بحث شامل في التأجير والخدمات
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E4DEC9] bg-[#FBF9F6] px-2.5 py-1.5 text-xs font-bold text-[#23332B]">
                    <input
                      type="checkbox"
                      checked={onlyAvailable}
                      onChange={(e) => setOnlyAvailable(e.target.checked)}
                      className="accent-[#1B4332]"
                    />
                    المتاح فقط
                  </label>

                  <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E4DEC9] bg-[#FBF9F6] px-2.5 py-1.5 text-xs font-bold text-[#23332B]">
                    <input
                      type="checkbox"
                      checked={onlyFavorites}
                      onChange={(e) => setOnlyFavorites(e.target.checked)}
                      className="accent-[#1B4332]"
                    />
                    ♥ المفضلة ({favoriteIds.length})
                  </label>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label="ترتيب النتائج"
                    className="rounded-xl border border-[#E4DEC9] bg-[#FBF9F6] px-2.5 py-1.5 text-xs font-bold text-[#23332B] focus:border-[#1B4332] focus:outline-none"
                  >
                    <option value="random">ترتيب متنوع</option>
                    <option value="newest">الأحدث</option>
                    <option value="price_asc">الأقل سعراً</option>
                    <option value="price_desc">الأعلى سعراً</option>
                    <option value="rating">الأعلى تقييماً</option>
                  </select>
                </div>
              </div>
            </div>

            {loadingDb ? (
              <div className="rounded-2xl border border-[#E6E0D6] bg-white p-10 text-center text-sm font-bold text-[#1B4332]">
                جاري تحميل الإعلانات...
              </div>
            ) : loadError ? (
              <div className="rounded-2xl border border-[#E6D5D0] bg-white p-10 text-center">
                <p className="text-base font-bold text-[#8A3B2B]">
                  ما قدرناش نحمّل الإعلانات دلوقتي
                </p>
                <p className="mt-1 text-xs text-[#5A6660]">
                  راجع الاتصال بالنت وجرّب تاني.
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-3 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-bold text-white"
                >
                  حاول تاني
                </button>
              </div>
            ) : listings.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E0D6] bg-white p-10 text-center">
                <p className="text-lg font-extrabold text-[#1B4332]">
                  إيجار لسه في بدايته
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#5A6660]">
                  لسه مفيش إعلانات منشورة. انشر أول إعلان لشقة أو قاعة أو
                  فستان أو خدمة، وهيظهر لكل الزوار فورًا.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="mt-4 rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#143326]"
                >
                  + أضف أول إعلان
                </button>
              </div>
            ) : filteredListings.length === 0 &&
              mode === "sale" &&
              !searchQuery.trim() &&
              selectedCategory === "all" ? (
              <div className="rounded-2xl border border-[#E6E0D6] bg-white p-10 text-center">
                <p className="text-lg font-extrabold text-[#1B4332]">
                  كن أول من ينشر إعلان بيع في أسيوط
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#5A6660]">
                  عندك شقة أو عربية أو جهاز أو فستان للبيع؟ انشر إعلانك
                  مجانًا وهيظهر لكل الزوار فورًا.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="mt-4 rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#143326]"
                >
                  + أضف إعلان بيع
                </button>
              </div>
            ) : filteredListings.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E0D6] bg-white p-10 text-center">
                <p className="text-base font-bold text-[#1B4332]">
                  مفيش إعلانات مطابقة للبحث الحالي
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-3 rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-bold text-white"
                >
                  إعادة ضبط الفلاتر
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
                {filteredListings.map((item) => {
                  const personCard =
                    CATEGORY_FORM[item.category]?.kind === "person";
                  const waPhone = normalizePhone(item.phone);

                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white transition hover:border-[#BFD4C5] hover:shadow-sm"
                    >
                      <div>
                        {item.imageUrl && (
                          <button
                            type="button"
                            onClick={() => openListingDetails(item)}
                            className="group relative block h-44 w-full overflow-hidden border-b border-[#EFEAE0] bg-[#F4F1EA] text-right"
                          >
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              loading="lazy"
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                            <span className="absolute bottom-2 left-2 rounded-lg bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                              {item.imageUrls.length > 1
                                ? `📷 ${item.imageUrls.length} صور • اضغط للتفاصيل`
                                : "اضغط للتفاصيل والصورة"}
                            </span>
                          </button>
                        )}

                        <div className="p-4 pb-0 sm:p-5 sm:pb-0">
                          <div className="mb-2.5 flex items-center justify-between gap-2">
                            <span className="rounded-lg bg-[#EEF5EB] px-2.5 py-1 text-xs font-bold text-[#1B4332]">
                              {item.categoryLabel}
                              {item.dealType === "sale" ? " • للبيع" : ""}
                            </span>
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  item.available
                                    ? "bg-[#E6F4EA] text-[#1B4332]"
                                    : "bg-[#F7ECE8] text-[#8A3B2B]"
                                }`}
                              >
                                {item.available
                                  ? personCard
                                    ? "متاح للحجز"
                                    : "متاح الآن"
                                  : personCard
                                  ? "غير متاح حالياً"
                                  : "مؤجر حالياً"}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleFavorite(item.id)}
                                aria-label={
                                  favoriteIds.includes(item.id)
                                    ? "إزالة من المفضلة"
                                    : "إضافة للمفضلة"
                                }
                                aria-pressed={favoriteIds.includes(item.id)}
                                className={`flex h-7 w-7 items-center justify-center rounded-full border text-sm transition ${
                                  favoriteIds.includes(item.id)
                                    ? "border-[#C8453A] bg-[#FDF0EE] text-[#C8453A]"
                                    : "border-[#E4DEC9] bg-white text-[#8A948E] hover:text-[#C8453A]"
                                }`}
                              >
                                {favoriteIds.includes(item.id) ? "♥" : "♡"}
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openListingDetails(item)}
                            className="text-right text-base font-extrabold leading-snug text-[#18221D] transition hover:text-[#1B4332] hover:underline"
                          >
                            {item.title}
                          </button>

                          <p className="mt-1.5 text-xs font-medium text-[#5A6660]">
                            📍 {item.governorate} • {item.area}
                          </p>

                          {(() => {
                            const st = statsFor(item.id);
                            return (
                              <div className="mt-2 flex items-center gap-2 text-xs">
                                <span className="tracking-wide text-[#C9A227]">
                                  {stars(st.avg)}
                                </span>
                                <span className="font-bold text-[#384740]">
                                  {st.count > 0
                                    ? `${st.avg.toFixed(1)} (${st.count})`
                                    : "بدون تقييم"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openReview(item)}
                                  className="mr-auto rounded-lg border border-[#D8D1C5] px-2.5 py-1 font-bold text-[#1B4332] hover:bg-[#EEF5EB]"
                                >
                                  قيّم
                                </button>
                              </div>
                            );
                          })()}

                          <div
                            onClick={() => openListingDetails(item)}
                            className="mt-3 cursor-pointer rounded-xl bg-[#FBF9F6] p-2.5 text-xs leading-relaxed text-[#384740] transition hover:bg-[#F3EFE8]"
                          >
                            <p className="line-clamp-2">{item.highlight}</p>
                            <span className="mt-1 inline-block font-bold text-[#1B4332]">
                              عرض التفاصيل كاملة ←
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 border-t border-[#F0ECE4] p-4 pt-3.5 sm:mt-5 sm:p-5 sm:pt-4">
                        <div className="mb-3 flex items-baseline justify-between">
                          <div>
                            {hasPrice(item) ? (
                              <>
                                <span className="text-lg font-extrabold text-[#1B4332]">
                                  {item.price}
                                </span>{" "}
                                <span className="text-xs font-semibold text-[#5A6660]">
                                  {item.unit}
                                </span>
                              </>
                            ) : (
                              <span className="text-sm font-extrabold text-[#1B4332]">
                                السعر عند التواصل
                              </span>
                            )}
                          </div>
                          <span className="max-w-[45%] truncate text-xs font-semibold text-[#47554E]">
                            {item.provider} {item.verified ? "✓" : ""}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openListingDetails(item)}
                            className="rounded-xl border border-[#1B4332] bg-[#EEF5EB] px-3 py-2.5 text-xs font-bold text-[#1B4332] transition hover:bg-[#DFEDE0]"
                          >
                            التفاصيل
                          </button>

                          {waPhone && (
                            <>
                              <a
                                href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                                  `مرحباً، أستفسر عن إعلان: ${item.title} على منصة إيجار`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => handleWhatsappClick(item.id)}
                                className="flex-1 rounded-xl bg-[#1B4332] px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-[#143326]"
                              >
                                واتساب
                              </a>
                              <a
                                href={`tel:+${waPhone}`}
                                onClick={() => logContactClick(item.id, "call")}
                                className="rounded-xl border border-[#D8D1C5] bg-[#FBF9F6] px-3 py-2.5 text-xs font-bold text-[#18221D] transition hover:bg-[#F0ECE4]"
                              >
                                اتصال
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        </>
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-6 pb-16 sm:px-6 sm:py-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-[#1B4332] sm:text-2xl">
                  {isAdmin ? "لوحة تحكم الأدمن" : "لوحة تحكم المُعلِن"}
                </h1>
                <span className="rounded-full bg-[#E8F3E2] px-3 py-0.5 text-xs font-bold text-[#1B4332]">
                  {isAdmin ? "صلاحية إدارة كاملة" : "فترة إطلاق مجانية"}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-[#47554E]">
                الحساب: {displayAccount(userEmail)}
              </p>
              <p className="mt-0.5 text-xs text-[#5A6660] sm:text-sm">
                {dbStatus}
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#143326]"
            >
              + إضافة إعلان جديد
            </button>
          </div>

          <div className="mb-6 grid grid-cols-3 gap-2.5 sm:mb-8 sm:gap-4">
            <div className="rounded-2xl border border-[#E6E0D6] bg-white p-3.5 sm:p-5">
              <p className="text-[11px] font-bold text-[#5A6660] sm:text-xs">
                {isAdmin && dashboardFilter === "all"
                  ? "إعلانات المنصة"
                  : "إعلاناتك"}
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-[#1B4332] sm:mt-2 sm:text-3xl">
                {statsSource.length}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E6E0D6] bg-white p-3.5 sm:p-5">
              <p className="text-[11px] font-bold text-[#5A6660] sm:text-xs">
                المشاهدات
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-[#1B4332] sm:mt-2 sm:text-3xl">
                {totalViews}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E6E0D6] bg-white p-3.5 sm:p-5">
              <p className="text-[11px] font-bold text-[#5A6660] sm:text-xs">
                واتساب
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-[#1B4332] sm:mt-2 sm:text-3xl">
                {totalLeads}
              </p>
            </div>
          </div>

          {isAdmin && (
            <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-[#E4DEC9] bg-white p-1.5">
              <button
                type="button"
                onClick={() => setDashboardSection("listings")}
                className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                  dashboardSection === "listings"
                    ? "bg-[#1B4332] text-white shadow-xs"
                    : "text-[#23332B] hover:bg-[#F3EFE8]"
                }`}
              >
                إدارة الإعلانات ({listings.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setDashboardSection("reports");
                  loadReports();
                }}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                  dashboardSection === "reports"
                    ? "bg-[#8A3B2B] text-white shadow-xs"
                    : "text-[#23332B] hover:bg-[#F3EFE8]"
                }`}
              >
                <span>البلاغات الواردة</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] ${
                    dashboardSection === "reports"
                      ? "bg-white/20 text-white"
                      : "bg-[#F7ECE8] text-[#8A3B2B]"
                  }`}
                >
                  {reports.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDashboardSection("users");
                  loadUserStats();
                }}
                className={`rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                  dashboardSection === "users"
                    ? "bg-[#1B4332] text-white shadow-xs"
                    : "text-[#23332B] hover:bg-[#F3EFE8]"
                }`}
              >
                المستخدمون
              </button>
            </div>
          )}

          {isAdmin && dashboardSection === "users" ? (
            <div className="space-y-5">
              <section className="rounded-2xl border border-[#E6E0D6] bg-white p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                      إحصائيات التسجيلات والزوار
                    </h2>
                    <p className="mt-0.5 text-xs text-[#5A6660]">
                      أرقام الحسابات المسجلة فعلياً على المنصة.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={loadUserStats}
                      disabled={userStatsLoading}
                      className="rounded-xl border border-[#D8D1C5] bg-[#FBF9F6] px-3 py-1.5 text-xs font-bold text-[#1B4332] hover:bg-[#F0ECE4] disabled:opacity-60"
                    >
                      {userStatsLoading ? "جاري التحديث..." : "تحديث الأرقام"}
                    </button>
                    <a
                      href="https://vercel.com/dashboard"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-[#1B4332] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#143326]"
                    >
                      زوار الموقع (Vercel) ↗
                    </a>
                  </div>
                </div>

                {userStatsError && (
                  <p className="mb-3 rounded-xl bg-[#FDF6F4] p-2.5 text-xs font-bold text-[#8A3B2B]">
                    {userStatsError}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                  <div className="rounded-xl border border-[#EFEAE0] bg-[#FBF9F6] p-3.5">
                    <p className="text-[11px] font-bold text-[#5A6660]">
                      إجمالي المسجلين
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-[#1B4332]">
                      {userStats ? userStats.totalUsers : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFEAE0] bg-[#FBF9F6] p-3.5">
                    <p className="text-[11px] font-bold text-[#5A6660]">
                      مسجلين اليوم
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-[#1B4332]">
                      {userStats ? userStats.todayCount : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFEAE0] bg-[#FBF9F6] p-3.5">
                    <p className="text-[11px] font-bold text-[#5A6660]">
                      آخر 7 أيام
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-[#1B4332]">
                      {userStats ? userStats.last7DaysCount : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFEAE0] bg-[#FBF9F6] p-3.5">
                    <p className="text-[11px] font-bold text-[#5A6660]">
                      موبايل / إيميل
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-[#1B4332]">
                      {userStats
                        ? `${userStats.phoneUsersCount} / ${userStats.emailUsersCount}`
                        : "—"}
                    </p>
                  </div>
                </div>

                {userStats && userStats.recentUsers.length > 0 && (
                  <div className="mt-4 overflow-x-auto">
                    <p className="mb-2 text-xs font-extrabold text-[#384740]">
                      آخر الحسابات المسجلة:
                    </p>
                    <table className="w-full text-right text-xs">
                      <thead>
                        <tr className="border-b border-[#EFEAE0] text-[#5A6660]">
                          <th className="py-2 pl-3 font-bold">الحساب</th>
                          <th className="py-2 pl-3 font-bold">النوع</th>
                          <th className="py-2 pl-3 font-bold">تاريخ التسجيل</th>
                          <th className="py-2 font-bold">آخر دخول</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4F1EA]">
                        {userStats.recentUsers.map((u) => (
                          <tr key={u.id}>
                            <td
                              dir="ltr"
                              className="py-2 pl-3 text-right font-bold text-[#18221D]"
                            >
                              {u.account}
                            </td>
                            <td className="py-2 pl-3">
                              <span className="rounded-full bg-[#EEF5EB] px-2 py-0.5 text-[11px] font-bold text-[#1B4332]">
                                {u.isPhone ? "موبايل" : "إيميل"}
                              </span>
                            </td>
                            <td className="py-2 pl-3 text-[#47554E]">
                              {u.createdAt
                                ? new Date(u.createdAt).toLocaleDateString(
                                    "ar-EG",
                                    {
                                      year: "numeric",
                                      month: "short",
                                      day: "numeric",
                                    }
                                  )
                                : "—"}
                            </td>
                            <td className="py-2 text-[#47554E]">
                              {u.lastSignInAt
                                ? new Date(u.lastSignInAt).toLocaleDateString(
                                    "ar-EG",
                                    {
                                      year: "numeric",
                                      month: "short",
                                      day: "numeric",
                                    }
                                  )
                                : "لم يدخل بعد"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-[#E6E0D6] bg-white p-4 sm:p-5">
                <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                  إعادة تعيين كلمة مرور مستخدم
                </h2>
                <p className="mt-0.5 text-xs text-[#5A6660]">
                  لو مستخدم نسي كلمة المرور (خصوصاً حسابات رقم الموبايل)، اكتب
                  رقمه أو إيميله وكلمة مرور جديدة، وابعتها له.
                </p>

                <form
                  onSubmit={handleAdminResetPassword}
                  className="mt-4 grid gap-3 sm:max-w-md"
                >
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#384740]">
                      رقم الموبايل أو البريد الإلكتروني للمستخدم
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={adminResetId}
                      onChange={(e) => setAdminResetId(e.target.value)}
                      placeholder="01012345678"
                      className={`${inputCls} text-left`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#384740]">
                      كلمة المرور الجديدة
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={adminResetPass}
                      onChange={(e) => setAdminResetPass(e.target.value)}
                      placeholder="6 أحرف على الأقل"
                      className={`${inputCls} text-left`}
                    />
                  </div>

                  {adminResetMsg && (
                    <p
                      className={`rounded-lg px-3 py-2 text-xs font-bold ${
                        adminResetMsg.type === "ok"
                          ? "bg-[#E8F3E2] text-[#1B4332]"
                          : "bg-[#FDF6F4] text-[#8A3B2B]"
                      }`}
                    >
                      {adminResetMsg.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={adminResetLoading}
                    className="rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#143326] disabled:opacity-60"
                  >
                    {adminResetLoading
                      ? "جاري التغيير..."
                      : "تغيير كلمة المرور"}
                  </button>
                </form>
              </section>
            </div>
          ) : isAdmin && dashboardSection === "reports" ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6E0D6] bg-white p-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#8A3B2B] sm:text-lg">
                    البلاغات الواردة على الإعلانات
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5A6660]">
                    راجع البلاغات وافتح الإعلان للتحقق أو احذفه مباشرة بضغطة
                    واحدة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadReports}
                  className="rounded-xl border border-[#D8D1C5] bg-[#FBF9F6] px-3 py-1.5 text-xs font-bold text-[#1B4332] hover:bg-[#F0ECE4]"
                >
                  تحديث البلاغات
                </button>
              </div>

              {reportsLoading ? (
                <div className="rounded-2xl border border-[#E6E0D6] bg-white p-10 text-center text-sm font-bold text-[#1B4332]">
                  جاري تحميل البلاغات...
                </div>
              ) : reports.length === 0 ? (
                <div className="rounded-2xl border border-[#E6E0D6] bg-white p-10 text-center">
                  <p className="text-base font-bold text-[#1B4332]">
                    لا توجد بلاغات واردة حالياً
                  </p>
                  <p className="mt-1 text-xs text-[#5A6660]">
                    أي بلاغ يرسله الزوار من تفاصيل الإعلانات سيظهر هنا فوراً.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {reports.map((rep) => {
                    const relatedListing = listings.find(
                      (l) => l.id === rep.listing_id
                    );
                    const isBusy = reportActionId === rep.id;

                    return (
                      <div
                        key={rep.id}
                        className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E6D5D0] bg-white p-4 sm:flex-row sm:items-center sm:p-5"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-[#F7ECE8] px-2.5 py-1 text-xs font-extrabold text-[#8A3B2B]">
                              🚩 {rep.reason}
                            </span>
                            <span className="text-xs font-semibold text-[#5A6660]">
                              رقم الإعلان: #{rep.listing_id}
                            </span>
                            {rep.reporter_phone && (
                              <span className="rounded-full bg-[#F4F1EA] px-2.5 py-0.5 text-[11px] font-bold text-[#23382E]">
                                رقم المُبلِغ: {rep.reporter_phone}
                              </span>
                            )}
                          </div>

                          <h3 className="text-base font-extrabold text-[#18221D]">
                            {relatedListing
                              ? relatedListing.title
                              : "إعلان غير متاح أو تم حذفه"}
                          </h3>

                          {relatedListing && (
                            <p className="text-xs font-semibold text-[#47554E]">
                              المعلن: {relatedListing.provider} •{" "}
                              {relatedListing.governorate} •{" "}
                              {relatedListing.phone || "بدون رقم"}
                            </p>
                          )}

                          {rep.details && (
                            <p className="rounded-xl bg-[#FBF9F6] p-2.5 text-xs leading-relaxed text-[#384740]">
                              {rep.details}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {relatedListing && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleOpenListingFromReport(rep.listing_id)
                              }
                              className="rounded-xl border border-[#1B4332] bg-[#EEF5EB] px-3.5 py-2 text-xs font-bold text-[#1B4332] transition hover:bg-[#DFEDE0] disabled:opacity-60"
                            >
                              فتح الإعلان
                            </button>
                          )}

                          {relatedListing && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleDeleteListingFromReport(rep)
                              }
                              className="rounded-xl bg-[#8A3B2B] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#6F2E21] disabled:opacity-60"
                            >
                              {isBusy ? "جاري الحذف..." : "حذف الإعلان"}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDismissReport(rep.id)}
                            className="rounded-xl border border-[#D8D1C5] px-3 py-2 text-xs font-bold text-[#5A6660] transition hover:bg-[#F3EFE8] disabled:opacity-60"
                          >
                            حذف البلاغ
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : (
            <>
              <section className="mb-8 rounded-2xl border border-[#E6E0D6] bg-white p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-[#1B4332] sm:text-lg">
                      ملف المُعلِن وبيانات التواصل الافتراضية
                    </h2>
                    <p className="mt-0.5 text-xs text-[#5A6660]">
                      احفظ بياناتك الأساسية مرة واحدة لتُملأ تلقائياً عند إضافة
                      إعلان جديد.
                    </p>
                  </div>
                  <span className="rounded-xl bg-[#FBF9F6] px-3 py-1 text-xs font-bold text-[#384740]">
                    النشر مجاني بالكامل حالياً
                  </span>
                </div>

                <form
                  onSubmit={handleSaveProfile}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#384740]">
                      اسم المعلن / النشاط
                    </label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="مثال: مكتب النيل أو محمود"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#384740]">
                      المحافظة الافتراضية
                    </label>
                    <select
                      value={profileGov}
                      onChange={(e) => setProfileGov(e.target.value)}
                      className={`${inputCls} font-semibold`}
                    >
                      {EGYPT_GOVERNORATES.map((gov) => (
                        <option key={gov} value={gov}>
                          {gov}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#384740]">
                      المنطقة / الحي
                    </label>
                    <input
                      type="text"
                      value={profileArea}
                      onChange={(e) => setProfileArea(e.target.value)}
                      placeholder="مثال: شارع سيتي"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#384740]">
                      رقم واتساب / موبايل
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="مثال: 01012345678"
                      className={inputCls}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#143326] disabled:opacity-60 sm:text-sm"
                    >
                      {profileSaving ? "جاري الحفظ..." : "حفظ بيانات الملف"}
                    </button>
                    {profileFeedback && (
                      <p className="text-xs font-bold text-[#1B4332]">
                        {profileFeedback}
                      </p>
                    )}
                  </div>
                </form>
              </section>

              {isAdmin && (
                <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#DFD9CE] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDashboardFilter("all")}
                      className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                        dashboardFilter === "all"
                          ? "bg-[#1B4332] text-white"
                          : "bg-[#F4F1EA] text-[#23332B]"
                      }`}
                    >
                      كل إعلانات المنصة ({listings.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDashboardFilter("mine")}
                      className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                        dashboardFilter === "mine"
                          ? "bg-[#1B4332] text-white"
                          : "bg-[#F4F1EA] text-[#23332B]"
                      }`}
                    >
                      إعلاناتي فقط ({myListings.length})
                    </button>
                  </div>

                  <input
                    type="text"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                    placeholder="ابحث باسم المعلن أو العنوان أو رقم الموبايل..."
                    className={`${inputCls} sm:max-w-xs`}
                  />
                </div>
              )}

              {dashboardListings.length === 0 && (
                <div className="rounded-2xl border border-[#E6E0D6] bg-white p-10 text-center">
                  <p className="text-base font-bold text-[#1B4332]">
                    مفيش إعلانات مطابقة هنا
                  </p>
                  <p className="mt-1 text-xs text-[#5A6660]">
                    {isAdmin && dashboardFilter === "all"
                      ? "لا توجد إعلانات مطابقة للبحث في المنصة حالياً."
                      : "أضف إعلانك الأول وهتتابع هنا المشاهدات ونقرات الواتساب الخاصة بحسابك."}
                  </p>
                </div>
              )}

              <div className="space-y-4">
                {dashboardListings.map((item) => {
                  const personCard =
                    CATEGORY_FORM[item.category]?.kind === "person";
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E6E0D6] bg-white p-4 sm:flex-row sm:items-center sm:p-5"
                    >
                      <div className="flex items-start gap-3.5">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            loading="lazy"
                            className="h-16 w-20 shrink-0 rounded-xl border border-[#E6E0D6] object-cover"
                          />
                        )}
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-[#EEF5EB] px-2.5 py-0.5 text-xs font-bold text-[#1B4332]">
                              {item.categoryLabel}
                            </span>
                            <span className="text-xs text-[#5A6660]">
                              {item.governorate} • {item.area}
                            </span>
                            {item.isExpired ? (
                              <span className="rounded-full bg-[#F7ECE8] px-2.5 py-0.5 text-[11px] font-bold text-[#8A3B2B]">
                                منتهي • مخفي عن الزوار
                              </span>
                            ) : item.daysLeft !== null &&
                              item.daysLeft <= RENEW_WARNING_DAYS ? (
                              <span className="rounded-full bg-[#FFF4DB] px-2.5 py-0.5 text-[11px] font-bold text-[#8A6A12]">
                                ينتهي بعد {item.daysLeft} يوم
                              </span>
                            ) : null}
                            {isAdmin && (
                              <span className="rounded-full bg-[#F4F1EA] px-2.5 py-0.5 text-[11px] font-bold text-[#23382E]">
                                المعلن: {item.provider} •{" "}
                                {item.phone || "بدون رقم"}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-extrabold text-[#18221D]">
                            {item.title}
                          </h3>
                          <p className="text-xs font-semibold text-[#47554E]">
                            السعر:{" "}
                            {hasPrice(item)
                              ? `${item.price} ${item.unit}`
                              : "عند التواصل"}{" "}
                            • التقييم:{" "}
                            {statsFor(item.id).count > 0
                              ? `${statsFor(item.id).avg.toFixed(1)} (${
                                  statsFor(item.id).count
                                })`
                              : "-"}{" "}
                            • المشاهدات: {item.views} • طلبات واتساب:{" "}
                            {item.whatsappClicks}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.daysLeft !== null &&
                          item.daysLeft <= RENEW_WARNING_DAYS && (
                            <button
                              type="button"
                              onClick={() => renewListing(item.id)}
                              className="rounded-xl bg-[#1B4332] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#143326]"
                            >
                              تجديد {LISTING_LIFETIME_DAYS} يوم
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          className="rounded-xl border border-[#1B4332] bg-[#EEF5EB] px-3.5 py-2 text-xs font-bold text-[#1B4332] transition hover:bg-[#DFEDE0]"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleAvailability(item.id)}
                          className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                            item.available
                              ? "bg-[#E6F4EA] text-[#1B4332] hover:bg-[#D5ECDC]"
                              : "bg-[#F7ECE8] text-[#8A3B2B] hover:bg-[#EFE0DA]"
                          }`}
                        >
                          {item.available
                            ? personCard
                              ? "متاح (إخفاء/إيقاف)"
                              : "متاح (تحويل لمؤجر)"
                            : personCard
                            ? "غير متاح (إتاحة)"
                            : "مؤجر (إتاحة)"}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteListing(item.id)}
                          className="rounded-xl border border-[#E6D5D0] px-3 py-2 text-xs font-bold text-[#8A3B2B] hover:bg-[#FDF6F4]"
                        >
                          حذف نهائي
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </main>
      )}

      <nav
        aria-label="التنقل السريع"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#E6E0D6] bg-white/95 px-3 py-1.5 backdrop-blur sm:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab("browse");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-extrabold transition ${
              activeTab === "browse"
                ? "bg-[#E8F3E2] text-[#1B4332]"
                : "text-[#5A6660]"
            }`}
          >
            <span className="text-base leading-none">🔍</span>
            <span className="mt-1">تصفح</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex flex-col items-center justify-center rounded-xl bg-[#1B4332] py-1.5 text-[11px] font-extrabold text-white shadow-xs active:scale-95"
          >
            <span className="text-base leading-none">＋</span>
            <span className="mt-1">أضف إعلان</span>
          </button>

          <button
            type="button"
            onClick={handleOpenDashboard}
            className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-extrabold transition ${
              activeTab === "dashboard"
                ? "bg-[#E8F3E2] text-[#1B4332]"
                : "text-[#5A6660]"
            }`}
          >
            <span className="text-base leading-none">📋</span>
            <span className="mt-1">
              {userId
                ? isAdmin
                  ? `أدمن (${listings.length})`
                  : `لوحتي (${myListings.length})`
                : "حسابي"}
            </span>
          </button>
        </div>
      </nav>

      {showAuthModal && (
        <div
          onClick={() => {
            setShowAuthModal(false);
            setPendingAction(null);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-[#1B4332]">
                  {authMode === "login"
                    ? "تسجيل دخول المُعلِن"
                    : authMode === "signup"
                    ? "إنشاء حساب مُعلِن جديد"
                    : "استعادة كلمة المرور"}
                </h3>
                <p className="mt-0.5 text-xs text-[#5A6660]">
                  {authMode === "forgot"
                    ? "اكتب بريدك الإلكتروني وهنبعتلك رابط لتعيين كلمة مرور جديدة."
                    : "ادخل برقم الموبايل أو الإيميل مع كلمة المرور، وأدِر إعلاناتك بأمان."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAuthModal(false);
                  setPendingAction(null);
                }}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-[#5A6660] hover:bg-[#F3EFE8]"
              >
                إغلاق
              </button>
            </div>

            {authMode !== "forgot" && (
              <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-[#F4F1EA] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError("");
                    setAuthMessage("");
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    authMode === "login"
                      ? "bg-white text-[#1B4332] shadow-xs"
                      : "text-[#5A6660]"
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthError("");
                    setAuthMessage("");
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    authMode === "signup"
                      ? "bg-white text-[#1B4332] shadow-xs"
                      : "text-[#5A6660]"
                  }`}
                >
                  حساب جديد
                </button>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#384740]">
                  {authMode === "forgot"
                    ? "البريد الإلكتروني"
                    : "رقم الموبايل أو البريد الإلكتروني"}
                </label>
                <input
                  type={authMode === "forgot" ? "email" : "text"}
                  inputMode={authMode === "forgot" ? "email" : "text"}
                  autoComplete="username"
                  dir="ltr"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder={
                    authMode === "forgot"
                      ? "name@example.com"
                      : "01012345678 أو name@example.com"
                  }
                  className={`${inputCls} text-left`}
                />
              </div>

              {authMode !== "forgot" && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-bold text-[#384740]">
                      كلمة المرور
                    </label>
                    {authMode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode("forgot");
                          setAuthError("");
                          setAuthMessage("");
                        }}
                        className="text-xs font-bold text-[#1B4332] hover:underline"
                      >
                        هل نسيت كلمة السر؟
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="6 أحرف أو أكثر"
                    className={inputCls}
                  />
                </div>
              )}

              {authMessage && (
                <p className="rounded-xl bg-[#E6F4EA] p-2.5 text-xs font-bold text-[#1B4332]">
                  {authMessage}
                </p>
              )}

              {authError && (
                <p className="rounded-xl bg-[#F7ECE8] p-2.5 text-xs font-bold text-[#8A3B2B]">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#143326] disabled:opacity-60"
              >
                {authLoading
                  ? "جاري التنفيذ..."
                  : authMode === "login"
                  ? "دخول"
                  : authMode === "signup"
                  ? "إنشاء الحساب"
                  : "إرسال رابط الاستعادة"}
              </button>

              {authMode === "forgot" && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError("");
                    setAuthMessage("");
                  }}
                  className="w-full text-center text-xs font-bold text-[#5A6660] hover:text-[#1B4332]"
                >
                  ← الرجوع لتسجيل الدخول
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl">
            <h3 className="text-lg font-extrabold text-[#1B4332]">
              تعيين كلمة مرور جديدة
            </h3>
            <p className="mt-1 text-xs text-[#5A6660]">
              اكتب كلمة المرور الجديدة لحسابك على منصة إيجار.
            </p>

            <form onSubmit={handleUpdatePassword} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#384740]">
                  كلمة المرور الجديدة
                </label>
                <input
                  type="password"
                  required
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="6 أحرف أو أكثر"
                  className={inputCls}
                />
              </div>

              {resetError && (
                <p className="rounded-xl bg-[#F7ECE8] p-2.5 text-xs font-bold text-[#8A3B2B]">
                  {resetError}
                </p>
              )}

              <button
                type="submit"
                disabled={resetLoading}
                className="w-full rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#143326] disabled:opacity-60"
              >
                {resetLoading ? "جاري الحفظ..." : "حفظ كلمة المرور والدخول"}
              </button>
            </form>
          </div>
        </div>
      )}

      {selectedListing && (
        <div
          onClick={() => setSelectedListing(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="overflow-y-auto">
              {selectedListing.imageUrls.length > 0 && (
                <ListingGallery
                  key={selectedListing.id}
                  images={selectedListing.imageUrls}
                  title={selectedListing.title}
                  onClose={() => setSelectedListing(null)}
                />
              )}

              <div className="p-5 sm:p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-[#EEF5EB] px-3 py-1 text-xs font-bold text-[#1B4332]">
                      {selectedListing.categoryLabel}
                      {selectedListing.dealType === "sale" ? " • للبيع" : ""}
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        selectedListing.available
                          ? "bg-[#E6F4EA] text-[#1B4332]"
                          : "bg-[#F7ECE8] text-[#8A3B2B]"
                      }`}
                    >
                      {selectedListing.available
                        ? CATEGORY_FORM[selectedListing.category]?.kind ===
                          "person"
                          ? "متاح للحجز"
                          : "متاح الآن"
                        : CATEGORY_FORM[selectedListing.category]?.kind ===
                          "person"
                        ? "غير متاح حالياً"
                        : "مؤجر حالياً"}
                    </span>
                  </div>

                  {selectedListing.imageUrls.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedListing(null)}
                      className="rounded-lg px-2.5 py-1 text-sm font-bold text-[#5A6660] hover:bg-[#F3EFE8]"
                    >
                      ✕ إغلاق
                    </button>
                  )}
                </div>

                <h2 className="text-lg font-extrabold leading-snug text-[#18221D] sm:text-2xl">
                  {selectedListing.title}
                </h2>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[#5A6660]">
                  <span>
                    📍 {selectedListing.governorate} • {selectedListing.area}
                  </span>
                  <span>
                    👤 {selectedListing.provider}{" "}
                    {selectedListing.verified ? "✓" : ""}
                  </span>
                </div>

                {(() => {
                  const st = statsFor(selectedListing.id);
                  return (
                    <div className="mt-3 flex items-center gap-2 text-xs">
                      <span className="text-sm tracking-wide text-[#C9A227]">
                        {stars(st.avg)}
                      </span>
                      <span className="font-bold text-[#384740]">
                        {st.count > 0
                          ? `${st.avg.toFixed(1)} (${st.count} تقييم)`
                          : "لا توجد تقييمات بعد"}
                      </span>
                      <button
                        type="button"
                        onClick={() => openReview(selectedListing)}
                        className="mr-auto rounded-lg border border-[#D8D1C5] px-3 py-1 font-bold text-[#1B4332] hover:bg-[#EEF5EB]"
                      >
                        أضف تقييمك
                      </button>
                    </div>
                  );
                })()}

                <div className="mt-4 rounded-2xl border border-[#EFEAE0] bg-[#FBF9F6] p-4">
                  <p className="mb-1.5 text-xs font-extrabold text-[#1B4332]">
                    التفاصيل والنبذة الكاملة:
                  </p>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[#23382E]">
                    {selectedListing.highlight}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleShareListing(selectedListing)}
                      className="flex items-center gap-1.5 rounded-xl border border-[#1B4332] bg-white px-3 py-1.5 text-xs font-bold text-[#1B4332] transition hover:bg-[#EEF5EB]"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                      >
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
                      </svg>
                      مشاركة الإعلان
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(selectedListing.id)}
                      aria-pressed={favoriteIds.includes(selectedListing.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        favoriteIds.includes(selectedListing.id)
                          ? "border-[#C8453A] bg-[#FDF0EE] text-[#C8453A]"
                          : "border-[#E4DEC9] bg-white text-[#47554E] hover:text-[#C8453A]"
                      }`}
                    >
                      {favoriteIds.includes(selectedListing.id)
                        ? "♥ في المفضلة"
                        : "♡ حفظ في المفضلة"}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openReportModalForListing(selectedListing)}
                    className="rounded-xl border border-[#E6D5D0] bg-[#FDF6F4] px-3 py-1.5 text-xs font-bold text-[#8A3B2B] transition hover:bg-[#F7ECE8]"
                  >
                    🚩 إبلاغ عن إعلان مخالف
                  </button>
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-[#E6E0D6] bg-white px-5 py-3.5 sm:px-6 sm:py-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="block text-[11px] font-bold text-[#5A6660]">
                    السعر
                  </span>
                  {hasPrice(selectedListing) ? (
                    <>
                      <span className="text-xl font-extrabold text-[#1B4332] sm:text-2xl">
                        {selectedListing.price}
                      </span>{" "}
                      <span className="text-xs font-semibold text-[#5A6660]">
                        {selectedListing.unit}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm font-extrabold text-[#1B4332] sm:text-base">
                      عند التواصل
                    </span>
                  )}
                </div>

                {normalizePhone(selectedListing.phone) && (
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://wa.me/${normalizePhone(
                        selectedListing.phone
                      )}?text=${encodeURIComponent(
                        `مرحباً، أستفسر عن إعلان: ${selectedListing.title} على منصة إيجار`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleWhatsappClick(selectedListing.id)}
                      className="rounded-xl bg-[#1B4332] px-4 py-2.5 text-center text-xs font-bold text-white transition hover:bg-[#143326] sm:px-5 sm:text-sm"
                    >
                      تواصل واتساب
                    </a>
                    <a
                      href={`tel:+${normalizePhone(selectedListing.phone)}`}
                      onClick={() => logContactClick(selectedListing.id, "call")}
                      className="rounded-xl border border-[#D8D1C5] bg-[#FBF9F6] px-3.5 py-2.5 text-xs font-bold text-[#18221D] transition hover:bg-[#F0ECE4] sm:px-4 sm:text-sm"
                    >
                      اتصال
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showReportModal && reportTarget && (
        <div
          onClick={() => {
            setShowReportModal(false);
            setReportTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#8A3B2B]">
                  🚩 إبلاغ عن إعلان مخالف
                </h3>
                <p className="mt-1 line-clamp-1 text-xs text-[#5A6660]">
                  {reportTarget.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowReportModal(false);
                  setReportTarget(null);
                }}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-[#5A6660] hover:bg-[#F3EFE8]"
              >
                إغلاق
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#384740]">
                  سبب البلاغ
                </label>
                <div className="space-y-2">
                  {REPORT_REASONS.map((reason) => {
                    const active = reportReason === reason;
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => setReportReason(reason)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-right text-xs font-extrabold transition sm:text-sm ${
                          active
                            ? "border-[#8A3B2B] bg-[#FDF6F4] text-[#8A3B2B]"
                            : "border-[#DFD9CE] bg-[#FBF9F6] text-[#23332B] hover:bg-[#F3EFE8]"
                        }`}
                      >
                        <span>{reason}</span>
                        <span>{active ? "●" : "○"}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#384740]">
                  تفاصيل إضافية (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="اكتب أي توضيح يساعد الإدارة..."
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#384740]">
                  رقم موبايلك للتواصل عند الحاجة (اختياري)
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={reportPhone}
                  onChange={(e) => setReportPhone(e.target.value)}
                  placeholder="مثال: 01012345678"
                  className={inputCls}
                />
              </div>

              {reportSuccess && (
                <p className="rounded-xl bg-[#E6F4EA] p-2.5 text-xs font-bold text-[#1B4332]">
                  {reportSuccess}
                </p>
              )}

              {reportError && (
                <p className="rounded-xl bg-[#F7ECE8] p-2.5 text-xs font-bold text-[#8A3B2B]">
                  {reportError}
                </p>
              )}

              <button
                type="submit"
                disabled={reportSubmitting}
                className="w-full rounded-xl bg-[#8A3B2B] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#6F2E21] disabled:opacity-60"
              >
                {reportSubmitting ? "جاري الإرسال..." : "إرسال البلاغ"}
              </button>
            </form>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#1B4332]">
                {editingListing
                  ? "تعديل بيانات الإعلان"
                  : isPerson
                  ? "أضف خدمتك على إيجار"
                  : "أضف إعلانك على إيجار"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  resetListingForm(false);
                }}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-[#5A6660] hover:bg-[#F3EFE8]"
              >
                إغلاق
              </button>
            </div>

            <form onSubmit={handleSaveListing} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#384740]">
                    القسم
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) =>
                      handleCategoryChange(e.target.value as RealCategory)
                    }
                    className={`${inputCls} font-semibold`}
                  >
                    <optgroup label="🏷️ تأجير">
                      {CATEGORIES.filter((c) => c.group === "rent").map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="🛠️ خدمات">
                      {CATEGORIES.filter((c) => c.group === "service").map(
                        (c) => (
                          <option key={c.key} value={c.key}>
                            {c.label}
                          </option>
                        )
                      )}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#384740]">
                    المحافظة
                  </label>
                  <select
                    value={newGov}
                    onChange={(e) => setNewGov(e.target.value)}
                    className={`${inputCls} font-semibold`}
                  >
                    {EGYPT_GOVERNORATES.map((gov) => (
                      <option key={gov} value={gov}>
                        {gov}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#384740]">
                  {formCfg.providerLabel}
                </label>
                <input
                  type="text"
                  value={newProvider}
                  onChange={(e) => setNewProvider(e.target.value)}
                  placeholder={formCfg.providerPlaceholder}
                  className={inputCls}
                />
              </div>

              {isPerson && !editingListing && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#384740]">
                        {formCfg.specialtyLabel}
                      </label>
                      <input
                        type="text"
                        value={newSpecialty}
                        onChange={(e) => setNewSpecialty(e.target.value)}
                        placeholder={formCfg.specialtyPlaceholder}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#384740]">
                        سنوات الخبرة
                      </label>
                      <select
                        value={newExperience}
                        onChange={(e) => setNewExperience(e.target.value)}
                        className={`${inputCls} font-semibold`}
                      >
                        {EXPERIENCE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt || "اختر..."}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#384740]">
                      {formCfg.modesLabel}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {formCfg.modes?.map((mode) => {
                        const on = newModes.includes(mode);
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => toggleMode(mode)}
                            className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                              on
                                ? "border-[#1B4332] bg-[#1B4332] text-white"
                                : "border-[#DFD9CE] bg-[#FBF9F6] text-[#384740] hover:bg-[#F0ECE4]"
                            }`}
                          >
                            {mode}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {canSellCategory(newCategory) && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#384740]">
                    نوع الإعلان
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { key: "rent", label: "للإيجار" },
                        { key: "sale", label: "للبيع" },
                      ] as { key: DealType; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setNewDealType(opt.key)}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition ${
                          newDealType === opt.key
                            ? "border-[#1B4332] bg-[#1B4332] text-white"
                            : "border-[#DFD9CE] bg-[#FBF9F6] text-[#384740] hover:bg-[#F0ECE4]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#384740]">
                    {formCfg.areaLabel}
                  </label>
                  <input
                    type="text"
                    list="ejar-area-suggestions"
                    value={newArea}
                    onChange={(e) => setNewArea(e.target.value)}
                    placeholder="مثال: شارع سيتي"
                    className={inputCls}
                  />
                  <p className="mt-1 text-[11px] text-[#5A6660]">
                    اختار من المقترحات، ولو منطقتك مش موجودة اكتبها بنفسك وهتظهر
                    للناس.
                  </p>
                  {suggestedFormAreas.length > 0 && (
                    <datalist id="ejar-area-suggestions">
                      {suggestedFormAreas.map((areaItem) => (
                        <option key={areaItem} value={areaItem} />
                      ))}
                    </datalist>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#384740]">
                    السعر (جنيه) — اختياري
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="اتركه فارغاً لو تفضل الاتفاق"
                    className={inputCls}
                  />
                </div>
              </div>

              {newPrice.trim() && canSellCategory(newCategory) && newDealType === "sale" ? (
                <p className="rounded-xl bg-[#FBF9F6] p-2.5 text-xs text-[#5A6660]">
                  السعر هيظهر كسعر بيع نهائي بالجنيه.
                </p>
              ) : newPrice.trim() ? (
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#384740]">
                    وحدة السعر
                  </label>
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className={`${inputCls} font-semibold`}
                  >
                    {formCfg.units.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="rounded-xl bg-[#FBF9F6] p-2.5 text-xs text-[#5A6660]">
                  السعر اختياري: لو سبته فاضي هيظهر في إعلانك «السعر عند
                  التواصل».
                </p>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-[#384740]">
                  رقم الواتساب / الموبايل
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="مثال: 01012345678"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#384740]">
                  صور الإعلان (اختياري — حتى {MAX_IMAGES} صور، كل صورة حتى 5
                  ميجابايت)
                </label>

                {(existingImages.length > 0 || newImages.length > 0) && (
                  <div className="mb-2 grid grid-cols-3 gap-2">
                    {existingImages.map((url, i) => (
                      <div
                        key={url}
                        className="relative h-24 overflow-hidden rounded-xl border border-[#DFD9CE]"
                      >
                        <img
                          src={url}
                          alt={`صورة ${i + 1}`}
                          className="h-full w-full object-cover"
                        />
                        {i === 0 && (
                          <span className="absolute bottom-1 right-1 rounded-md bg-[#1B4332]/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            الغلاف
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeExistingAt(i)}
                          aria-label="إزالة الصورة"
                          className="absolute top-1 left-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs font-bold text-white"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    {newImages.map((img, i) => (
                      <div
                        key={img.preview}
                        className="relative h-24 overflow-hidden rounded-xl border border-[#DFD9CE]"
                      >
                        <img
                          src={img.preview}
                          alt={`صورة جديدة ${i + 1}`}
                          className="h-full w-full object-cover"
                        />
                        {existingImages.length === 0 && i === 0 && (
                          <span className="absolute bottom-1 right-1 rounded-md bg-[#1B4332]/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            الغلاف
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeNewAt(i)}
                          aria-label="إزالة الصورة"
                          className="absolute top-1 left-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs font-bold text-white"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {existingImages.length + newImages.length < MAX_IMAGES && (
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#BFD4C5] bg-[#F4F9F5] px-4 py-5 text-center transition hover:border-[#1B4332] hover:bg-[#E8F3E2]">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1B4332] text-white">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-[#1B4332]">
                        {existingImages.length + newImages.length === 0
                          ? "اضغط هنا لاختيار صور من جهازك أو التليفون"
                          : "إضافة صور أخرى"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#5A6660]">
                        JPG, PNG, WEBP — الأولى هي صورة الغلاف (
                        {existingImages.length + newImages.length}/{MAX_IMAGES})
                      </p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageSelect}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#384740]">
                  عنوان الإعلان {isPerson && "(اختياري)"}
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={formCfg.titlePlaceholder}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#384740]">
                  {isPerson
                    ? "نبذة عنك وعن خدمتك"
                    : "اكتب تفاصيل إعلانك بالعامية"}
                </label>
                <textarea
                  rows={3}
                  value={newNotes}
                  onChange={(e) => {
                    setNewNotes(e.target.value);
                    if (aiDraft) setAiDraft("");
                  }}
                  placeholder={formCfg.notesPlaceholder}
                  className={inputCls}
                />
              </div>

              <button
                type="button"
                onClick={handleAiEnhance}
                disabled={aiLoading}
                className="w-full rounded-xl border border-[#1B4332] bg-[#EEF5EB] px-4 py-2.5 text-xs font-extrabold text-[#1B4332] transition hover:bg-[#DFEDE0] disabled:opacity-60"
              >
                {aiLoading
                  ? "✨ جاري صياغة الإعلان بالذكاء الاصطناعي..."
                  : "✨ صياغة وتحسين الإعلان بالذكاء الاصطناعي"}
              </button>

              {aiDraft && (
                <div className="rounded-xl border border-[#C8E6B8] bg-[#F4F9F5] p-3 text-xs leading-relaxed text-[#1B4332]">
                  <span className="mb-1 block font-extrabold">
                    تمت صياغة العنوان والوصف وتعبئتهما في الخانات فوق ✓
                  </span>
                  {aiDraft}
                </div>
              )}

              {addError && (
                <p className="rounded-xl bg-[#F7ECE8] p-2.5 text-xs font-bold text-[#8A3B2B]">
                  {addError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#143326] disabled:opacity-60"
              >
                {submitting
                  ? "جاري الحفظ..."
                  : editingListing
                  ? "حفظ التعديلات"
                  : "نشر الإعلان الآن"}
              </button>
            </form>
          </div>
        </div>
      )}

      {showAllCats && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
          onClick={() => setShowAllCats(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-[#FBF9F6] p-5 shadow-xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-lg font-extrabold text-[#1B4332]">
                كل أقسام التأجير
              </h3>
              <button
                type="button"
                onClick={() => setShowAllCats(false)}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-[#5A6660] hover:bg-[#F3EFE8]"
              >
                إغلاق
              </button>
            </div>

            <input
              type="text"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              placeholder="ابحث عن قسم… مثال: حفار، فستان، كاميرا"
              className="mb-4 w-full rounded-xl border border-[#E4DEC9] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#1B4332]"
            />

            {modalCats.length === 0 ? (
              <p className="py-6 text-center text-sm font-bold text-[#5A6660]">
                مفيش قسم بالاسم ده
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {modalCats.map((c) => {
                  const n = countByCat(c.key as RealCategory);
                  const active = selectedCategory === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => pickCategory(c.key)}
                      className={`flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-start transition ${
                        active
                          ? "border-[#1B4332] bg-[#EEF5EB]"
                          : "border-[#E4DEC9] bg-white hover:-translate-y-0.5 hover:border-[#1B4332] hover:shadow-sm"
                      }`}
                    >
                      <span className="text-2xl" aria-hidden>
                        {c.icon}
                      </span>
                      <span className="text-sm font-extrabold leading-snug text-[#18221D]">
                        {c.label}
                      </span>
                      {n > 0 && (
                        <span className="rounded-full bg-[#F0ECE4] px-2 py-0.5 text-[11px] font-bold text-[#384740]">
                          {n} إعلان
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-2xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#1B4332]">
                  قيّم الخدمة
                </h3>
                <p className="mt-1 text-xs text-[#5A6660]">
                  {reviewTarget.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-[#5A6660] hover:bg-[#F3EFE8]"
              >
                إغلاق
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-3">
              <div className="flex items-center justify-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className={`text-3xl transition ${
                      n <= reviewRating ? "text-[#C9A227]" : "text-[#D8D1C5]"
                    }`}
                    aria-label={`${n} نجوم`}
                  >
                    ★
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={reviewName}
                onChange={(e) => setReviewName(e.target.value)}
                placeholder="اسمك (اختياري)"
                className={inputCls}
              />
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب رأيك في الخدمة (اختياري)"
                className={inputCls}
              />

              {reviewMsg && (
                <p className="text-xs font-bold text-[#8A3B2B]">{reviewMsg}</p>
              )}

              <button
                type="submit"
                disabled={reviewSubmitting}
                className="w-full rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#143326] disabled:opacity-60"
              >
                {reviewSubmitting ? "جاري الحفظ..." : "إرسال التقييم"}
              </button>
            </form>

            {reviews.filter((r) => r.listing_id === reviewTarget.id).length >
              0 && (
              <div className="mt-5 border-t border-[#F0ECE4] pt-4">
                <p className="mb-2 text-xs font-bold text-[#384740]">
                  آراء سابقة
                </p>
                <div className="space-y-2">
                  {reviews
                    .filter((r) => r.listing_id === reviewTarget.id)
                    .slice(0, 5)
                    .map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl bg-[#FBF9F6] p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#18221D]">
                            {r.reviewer || "زائر"}
                          </span>
                          <span className="text-[#C9A227]">
                            {stars(r.rating)}
                          </span>
                        </div>
                        {r.comment && (
                          <p className="mt-1 leading-relaxed text-[#384740]">
                            {r.comment}
                          </p>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
                  <CategoryLinks />

      <Faq />

      <ContactUs />
      <footer className="border-t border-[#E6E0D6] bg-white px-4 py-5 text-xs text-[#5A6660] sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 sm:flex-row">
          <p className="font-semibold text-[#384740]">
            إيجار — سوق التأجير والخدمات في مصر
          </p>
          <div className="flex items-center gap-4 font-bold text-[#1B4332]">
            <Link href="/legal" className="hover:underline">
              شروط الاستخدام وسياسة الخصوصية
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}