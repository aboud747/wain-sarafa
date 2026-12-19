// إعدادات Firebase
// بعد ما تسوي مشروع في https://console.firebase.google.com
// انسخ الإعدادات من (Project settings > Your apps > Web app) وحطها بدل null.
// إذا بقت null، التطبيق يشتغل بوضع تجريبي والبيانات تنحفظ بنفس الجوال بس.
window.FIREBASE_CONFIG = null;

// إعدادات عامة للتطبيق
window.APP = {
  // رابط نسخة الويب إذا رفعتها (حتى روابط المشاركة و QR تفتح التطبيق). اتركه فارغ إذا ما عندك.
  APP_URL: "https://aboud747.github.io/wain-sarafa/",
  // معلومات التواصل اللي تطلع بصفحة «عن التطبيق». اتركها فارغة إذا ما تريدها تطلع.
  CONTACT: { whatsapp: "", phone: "", email: "" },
  // بالنسخة التجريبية بس: الحساب بهذا الرقم يصير مدير ويشوف لوحة التحكم.
  // بالنسخة الحقيقية: المدير يتحدد من Firebase (شوف SETUP.md).
  DEMO_ADMIN_PHONE: "07800000000"
};
