# خريطة التنفيذ الحالية

## المعمارية

تطبيق React أحادي الصفحة (SPA) يُبنى عبر Vite، مع خطوة prerender بعد البناء
تكتب ملف HTML ثابتًا لكل مسار قابل للأرشفة. الإصدار الحالي يعتمد بنية SSG بدون متصفح:
42 مسارًا أساسيًا و84 صفحة ثابتة محلية اللغة، مولّدة عبر React renderToString +
StaticRouter في Node.js، مع التحقق بدون متصفح. يُشتق العدد من سجل المسارات.

```
index.html                     غلاف التطبيق (نقطة الدخول)
src/main.tsx                   الإقلاع + استيراد طبقات CSS
src/App.tsx                    جدول المسارات + طبقة التوافق مع الروابط القديمة
src/data/em.js                 المحتوى الأساسي والترجمات وبيانات SEO للصفحات القائمة
src/data/geo-pages.js          المحتوى الثنائي اللغة لصفحات دبي والإمارات والسعودية
src/lib/route-registry.js      سجل المسارات والروابط والعلاقات وتواريخ التعديل المعتمدة
src/context/                   سياق اللغة والاتجاه
src/lib/                       المسارات، i18n، SEO، JSON-LD، أدوات المحتوى
src/components/                الهيكل، الواجهة، SEO، عناصر folio وui
src/pages/                     صفحات العرض — تقرأ من em.js فقط
assets/css/                    طبقات نظام التصميم (site, folio, round2-4, hero-live)
public/                        أصول ثابتة + robots.txt + sitemap.xml
scripts/                       prerender، SSG، تحقق، فحوصات Playwright
```

## الوحدات السلوكية

| الوظيفة | التنفيذ الحالي |
|---|---|
| اللغة والاتجاه | `src/context/LanguageProvider.tsx` — بادئة المسار ثم `?lang=` ثم `localStorage["em-lang"]` ثم `ar` |
| المسارات | `src/lib/route-registry.js` (المصدر المشترك) + `src/App.tsx` (React Router 7) |
| التوافق مع الروابط القديمة | `mapHref()` في `src/lib/routes.ts` يحوّل `case.html?id=` إلى `/en/cases/:id` (الافتراضي) |
| المحتوى | `src/data/em.js` و`src/data/geo-pages.js` — النصوص والبيانات الثنائية اللغة |
| عناوين ووسوم الصفحات | `src/lib/seo.ts` + `src/components/seo/SeoHead.tsx` |
| البيانات المنظمة | `src/lib/schema.ts` (JSON-LD) |
| prerender | `scripts/prerender.mjs` + `scripts/lib/` (loader يفهم alias `@/`) |
| بوابة النشر | `scripts/check-release.mjs` (`npm run check:release`) |
| فهرس الخدمات/القطاعات | `src/hooks/useHashSelect.ts` — فهرس ثابت على سطح المكتب، accordion على الهاتف |
| التمرير عند التنقل | `src/hooks/useRouteScroll.ts` |
| حركة الـhero | `src/hooks/useHeroLive.ts` + `src/components/Skyfield.tsx` |
| كشف العناصر عند الظهور | `observeReveals()` في `src/components/layout/Layout.tsx` |
| النموذج | `src/pages/ContactPage.tsx` + `src/components/folio/FormField.tsx` |
| التحليلات والخصوصية | `src/lib/analytics.ts` — GA4 اختياري، لا يُحمّل قبل الموافقة، والأحداث لا تحمل بيانات نموذج الاستفسار |
| الوصول | skip link، `aria-current`، `dialog` أصلي، `aria-invalid`/`aria-describedby`، `prefers-reduced-motion` |

## أوامر التحقق

| الأمر | ماذا يفحص |
|---|---|
| `npm run typecheck` | `tsc --noEmit` على `src/` وعلى `vite.config.ts` |
| `npm run build` | `vite build` ثم prerender لكل مسار في السجل باللغتين (84 صفحة حاليًا) |
| `npm run preview` | يخدم `dist/` مع احترام الملفات المولّدة |
| `npm run check:release` | بوابة نشر الأسماء والأرقام |
| `npm run qa:copy` | يطابق النص المعتمد مع المصدر الحالي |
| `npm run qa:inquiry` | يختبر التحقق والإرسال والمهل والأخطاء لنموذج FormSubmit |
| `npm run qa:publication` | يتحقق من استبعاد دراسات الحالة غير المعتمدة من الفهرسة وSSG وخادم Node، بما في ذلك مسارات `index.html` المباشرة |
| `npm run qa:publication-artifacts` | يبني ويفحص مخرجات الموافقة والإلغاء وإخفاء الهوية، ثم يعيد بناء النسخة المعتمدة |
| `npm run qa:seo` | يفحص المسارات المسجلة، metadata، JSON-LD، sitemap وXML، روابط الصفحات وإمكانية الوصول إليها، 404 وrobots |
| `npm run qa` | جولة Playwright لكل المسارات واللغات مع axe؛ يفحص overflow لكل صفحة على أحجام مختارة وصفحات ممثلة عبر بقية نقاط التوقف؛ يعترض FormSubmit وطلبات Analytics الاختبارية محليًا |
| `npm run qa:hosting` | يشغّل `server.mjs` الحقيقي ويفحص الصفحات الـ84، sitemap و`llms.txt` وHTTP والتحويلات و404 والأصول وأمن المسارات |
| `npm run qa:http` | اسم توافق لنفس فحص Node hosting، ويدعم `--host=https://...` لفحص preview خارجي |
| `npm run qa:nojs` | جولة Playwright بدون JavaScript للتحقق من التقدم التدريجي |


## ملاحظات

- طبقة CSS الأصلية `assets/js/site.js` و`assets/js/content.js` وملفات `legacy/*.html`
  حُذفت — كانت تنفيذ ما قبل React ولا يستهلكها التطبيق.
- `assets/css/rebuild.css` حُذف كذلك؛ لم يكن مُشارًا إليه من أي ملف.
- الصور المكرّرة في `assets/images/` حُذفت؛ النسخة المعتمدة في `public/assets/images/`.
- البنية الحالية تعتمد SSG بدون متصفح: React renderToString + StaticRouter؛ أعداد الصفحات تُشتق من سجل المسارات، لا من رقم ثابت.
- الخطوط مُستضافة ذاتيًا عبر Fontsource ولا توجد طلبات إلى Google Fonts.
