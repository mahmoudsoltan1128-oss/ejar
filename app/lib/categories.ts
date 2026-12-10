export type CategoryGroup = "rent" | "service";

export type SeoCategory = {
  key: string;
  label: string;
  group: CategoryGroup;
  icon: string;
};

export const SEO_CATEGORIES: SeoCategory[] = [
  { key: "realestate", label: "عقارات وشقق", group: "rent", icon: "🏠" },
  { key: "events", label: "قاعات ومناسبات", group: "rent", icon: "🏛️" },
  { key: "fashion", label: "بدل وفساتين", group: "rent", icon: "👗" },
  { key: "photography", label: "خدمات تصوير (مصورين)", group: "service", icon: "📸" },
  { key: "vehicles", label: "سيارات ومركبات", group: "rent", icon: "🚗" },
  { key: "trades", label: "فنيون وحرفيون", group: "service", icon: "🔧" },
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

export function getCategory(key: string): SeoCategory | undefined {
  return SEO_CATEGORIES.find((c) => c.key === key);
}

export function categoryTitle(c: SeoCategory): string {
  return c.group === "rent"
    ? `${c.label} للإيجار في مصر | إيجار`
    : `${c.label} في مصر | إيجار`;
}

export function categoryDescription(c: SeoCategory): string {
  return c.group === "rent"
    ? `تصفح إعلانات ${c.label} للإيجار في أسيوط وكل محافظات مصر، وتواصل مباشرة مع صاحب الإعلان من غير وسيط على منصة إيجار.`
    : `دوّر على ${c.label} قريب منك في أسيوط وكل محافظات مصر، وتواصل مباشرة مع مقدم الخدمة على منصة إيجار.`;
}