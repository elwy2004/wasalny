import type { Locale } from "./i18n/dict";

export interface LegalSection {
  title: string;
  body: string[];
}

/** Must stay true to what the code does; update it whenever stored data or services change. */
export const LEGAL_UPDATED = "2026-12-25";

export const PRIVACY: Record<Locale, LegalSection[]> = {
  en: [
    { title: "In short", body: ["You can plan trips without an account. WASALNY has no ads and no advertising or analytics trackers, and we don't sell your data."] },
    { title: "Location", body: [
      "Your location is used only after you allow it: to set your starting point, show stops near you and follow a trip you started. It is not used in the background.",
      "To plan a trip or list nearby stops, the coordinates are sent to our server to calculate the answer. While you follow a trip, your position stays on your phone.",
    ] },
    { title: "Without an account", body: [
      "We keep the names of the start and end places of searches, without anything that identifies you, for up to 180 days, to see which routes people need.",
      "\"Crowded\" or \"delayed\" taps are kept for 7 days without your identity. Recent searches and trips saved offline stay on your phone.",
    ] },
    { title: "With an account", body: [
      "We store your name, email, an encrypted (hashed) password, language, notification choice, saved places, favourite trips and trip history, including the coordinates of those places.",
      "Problem reports you send while signed in are linked to your account so we can review them.",
    ] },
    { title: "Services we rely on", body: [
      "Vercel hosts the app's server and Neon hosts its database, both in Frankfurt, Germany. Your IP address is used briefly to limit abuse and may appear in our hosts' technical logs.",
      "Map images come from OpenFreeMap, which receives your IP address and the area you view. Place searches may be passed by our server to Photon (komoot), without your identity or IP address.",
    ] },
    { title: "Deleting your data", body: ["Open Profile → Delete account, or visit the Delete account page on our website. Your account, saved places, favourites and history are deleted immediately. Reports you sent are kept but no longer linked to you. Backups held by our database host expire on their own schedule."] },
    { title: "Children", body: ["WASALNY is a general travel app and is not aimed at children under 13."] },
    { title: "Changes and questions", body: ["If this policy changes, the date on this page changes too. For questions or requests, use the Help page."] },
  ],
  ar: [
    { title: "باختصار", body: ["يمكنك تخطيط الرحلات بدون حساب. لا توجد إعلانات في وصلني ولا أدوات تتبع إعلانية أو تحليلية، ولا نبيع بياناتك."] },
    { title: "الموقع", body: [
      "نستخدم موقعك فقط بعد موافقتك: لتحديد نقطة البداية، وعرض المحطات القريبة، ومتابعة رحلة بدأتها. لا نستخدمه في الخلفية.",
      "لتخطيط رحلة أو عرض المحطات القريبة تُرسل الإحداثيات إلى خادمنا لحساب النتيجة. أثناء متابعة الرحلة يبقى موقعك على هاتفك.",
    ] },
    { title: "بدون حساب", body: [
      "نحتفظ بأسماء أماكن البداية والوصول في عمليات البحث، دون أي شيء يحدد هويتك، لمدة تصل إلى ١٨٠ يومًا، لنعرف الطرق التي يحتاجها الناس.",
      "تُحفظ بلاغات «زحمة» أو «متأخر» ٧ أيام دون هويتك. وتبقى عمليات البحث الأخيرة والرحلات المحفوظة بدون إنترنت على هاتفك.",
    ] },
    { title: "عند إنشاء حساب", body: [
      "نحفظ اسمك وبريدك الإلكتروني وكلمة مرور مشفّرة واللغة واختيار التنبيهات والأماكن المحفوظة والرحلات المفضلة وسجل رحلاتك، بما في ذلك إحداثيات تلك الأماكن.",
      "البلاغات التي ترسلها وأنت مسجّل الدخول ترتبط بحسابك حتى نراجعها.",
    ] },
    { title: "الخدمات التي نعتمد عليها", body: [
      "تستضيف Vercel خادم التطبيق وتستضيف Neon قاعدة البيانات، وكلاهما في فرانكفورت بألمانيا. يُستخدم عنوان IP لفترة قصيرة لمنع إساءة الاستخدام، وقد يظهر في السجلات التقنية لمزودي الاستضافة.",
      "تأتي صور الخرائط من OpenFreeMap التي تستقبل عنوان IP والمنطقة المعروضة. وقد يمرر خادمنا البحث عن الأماكن إلى Photon (komoot) دون هويتك أو عنوانك.",
    ] },
    { title: "حذف بياناتك", body: ["افتح حسابي ← حذف الحساب، أو صفحة حذف الحساب على موقعنا. يُحذف حسابك وأماكنك ورحلاتك المفضلة وسجلك فورًا. تبقى البلاغات التي أرسلتها دون ارتباط بك. وتنتهي النسخ الاحتياطية لدى مزود قاعدة البيانات وفق جدوله."] },
    { title: "الأطفال", body: ["وصلني تطبيق تنقل عام وغير موجّه للأطفال دون ١٣ عامًا."] },
    { title: "التغييرات والأسئلة", body: ["إذا تغيّرت هذه السياسة يتغيّر التاريخ في هذه الصفحة. لأي سؤال أو طلب استخدم صفحة المساعدة."] },
  ],
};

export const TERMS: Record<Locale, LegalSection[]> = {
  en: [
    { title: "What WASALNY is", body: ["WASALNY is a free, independent trip planner for Greater Cairo. It is not a government app and is not affiliated with or endorsed by the Ministry of Transport, the National Authority for Tunnels, the Cairo Transport Authority or any operator."] },
    { title: "How accurate it is", body: ["Bus and microbus routes come from field surveys done in 2019–2023 and may have changed. Times are estimates. Fares and hours can change without notice. The app marks what is verified, estimated or unknown; confirm with the driver or station when it matters."] },
    { title: "Your safety", body: ["Pay attention to your surroundings and traffic. Trip alerts depend on GPS and your phone, and can be late or missing, especially underground. Don't rely on WASALNY in an emergency."] },
    { title: "Reports you send", body: ["Send only information you believe is true, and nothing abusive or private about other people. We may use reports to correct the data and may remove them."] },
    { title: "Data and maps", body: ["Bus and microbus data: Transport for Cairo, CC BY-NC-SA. Metro stations: Wikidata, CC0. Maps: © OpenMapTiles, data from OpenStreetMap contributors. See Data sources for details."] },
    { title: "Responsibility", body: ["The app is provided as is, without a guarantee that it is complete or always available. To the extent the law allows, we are not responsible for losses caused by relying on it. Nothing here limits rights you have by law."] },
  ],
  ar: [
    { title: "ما هو وصلني", body: ["وصلني مخطط رحلات مجاني ومستقل للقاهرة الكبرى. ليس تطبيقًا حكوميًا، ولا يتبع أو يمثل وزارة النقل أو الهيئة القومية للأنفاق أو هيئة النقل العام أو أي مشغّل."] },
    { title: "مدى الدقة", body: ["خطوط الأتوبيس والميكروباص مأخوذة من مسوح ميدانية بين ٢٠١٩ و٢٠٢٣ وقد تكون تغيّرت. الأوقات تقديرية، وقد تتغيّر الأسعار والمواعيد دون إشعار. يوضح التطبيق ما هو موثّق أو تقديري أو غير معروف؛ تأكد من السائق أو المحطة عند الضرورة."] },
    { title: "سلامتك", body: ["انتبه لما حولك وللطريق. تعتمد تنبيهات الرحلة على GPS وهاتفك وقد تتأخر أو لا تصل، خاصة تحت الأرض. لا تعتمد على وصلني في حالات الطوارئ."] },
    { title: "بلاغاتك", body: ["أرسل فقط ما تعتقد أنه صحيح، دون إساءة أو معلومات خاصة عن الآخرين. قد نستخدم البلاغات لتصحيح البيانات وقد نحذفها."] },
    { title: "البيانات والخرائط", body: ["بيانات الأتوبيس والميكروباص: Transport for Cairo برخصة CC BY-NC-SA. محطات المترو: ويكي بيانات برخصة CC0. الخرائط: © OpenMapTiles، البيانات من مساهمي OpenStreetMap. التفاصيل في صفحة مصادر البيانات."] },
    { title: "المسؤولية", body: ["يُقدَّم التطبيق كما هو دون ضمان اكتماله أو توفره دائمًا. وفي حدود ما يسمح به القانون لا نتحمل مسؤولية خسائر ناتجة عن الاعتماد عليه. لا يحد ذلك من حقوقك القانونية."] },
  ],
};
