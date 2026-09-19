import type React from "react";
import { Para, Lead, SectionTitle, DocTable, Callout } from "../components/UI";
import { AlertTriangle, Bot, Coins, Lock, ShieldAlert, Bug, Database, MessageSquare } from "@/components/ui/glass-icons";

/* ═══════════════ المساعدة · الأخطاء والمشاكل ═══════════════
   مرجع كل أكواد الأخطاء التي يرسلها البوت في ديسكورد — كل كود
   له مرساة (#err-…) يستخدمها رابط الرسالة لفتح الشرح مباشرة. */

function ErrorCard({
  anchor,
  code,
  title,
  message,
  meaning,
  causes,
  fixes,
}: {
  anchor: string;
  code: string;
  title: string;
  message: string;
  meaning: React.ReactNode;
  causes: string[];
  fixes: string[];
}) {
  return (
    <div id={anchor} className="scroll-mt-28">
      <SectionTitle>{`${code} · ${title}`}</SectionTitle>
      <div
        className="rounded-xl p-4 my-4 border"
        style={{ background: "var(--docs-card)", borderColor: "var(--docs-border)" }}
      >
        <p className="text-[11px] font-bold mb-2 flex items-center gap-1.5" style={{ color: "var(--docs-sub)" }}>
          <MessageSquare className="w-3.5 h-3.5" />
          الرسالة كما تظهر في ديسكورد
        </p>
        <div
          className="rounded-lg px-3.5 py-3 text-[13px] leading-relaxed whitespace-pre-line"
          style={{ background: "var(--docs-code-bg)", color: "var(--docs-code-text)" }}
          dir="ltr"
        >
          {message}
        </div>
      </div>
      <Para>{meaning}</Para>
      <DocTable
        head={["سبب الظهور", "الحل"]}
        rows={[
          [
            <ul className="list-disc pe-4 space-y-1.5 m-0">
              {causes.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>,
            <ul className="list-disc pe-4 space-y-1.5 m-0">
              {fixes.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>,
          ],
        ]}
      />
    </div>
  );
}

export const ErrorsContent = () => (
  <div>
    <Lead>
      عندما يمنع النظامُ إجراءً أو يفشل تنفيذُ أمرٍ ما، يرسل البوت في ديسكورد
      رسالة خطأ موحّدة: سطر الكود، ثم إشارة إلى صفحة المستندات، ثم رابط صغير
      يفتح لك شرح هذا الخطأ تحديداً هنا — لتعرف فوراً «وش يقصد» و«ليش صار»
      و«كيف تحله».
    </Lead>

    <Callout type="info" title="كيف تقرأ رسالة الخطأ؟">
      السطر الأول هو <b>كود الخطأ</b>. السطر الثاني يوجهك إلى المستندات. السطر
      الصغير في الأسفل (يبدأ بـ <code dir="ltr">-#</code>) رابط مباشر يفتح
      بطاقة نفس الخطأ في هذه الصفحة — اضغط عليه دائماً لتصل للشرح الصحيح.
    </Callout>

    <ErrorCard
      anchor="err-505"
      code="505"
      title="انتهى رصيد الذكاء الاصطناعي (Expired balance)"
      message={"505 no have credits\nSee that on the documents page.\n-# For more details, please visit the page [Expired balance](/docs/errors#err-505)"}
      meaning={
        <>رصيد الذكاء الاصطناعي لسيرفرك (المحسوب بالدولار) وصل إلى الصفر،
        فأوقف النظام كل الطلبات التي تستهلك الرصيد: الردود الذكية، الصور،
        الصوت، ومهام الوكيل. الرصيد مشترك لكل أعضاء السيرفر — انتهاؤه لا يعني
        أن أحداً أخطأ، بل أن الاستهلاك وصل لسقف الشحن الحالي.</>
      }
      causes={[
        "استُهلك كامل رصيد الشحن الحالي في العمليات الذكية (رسائل / صور / إجراءات وكيل).",
        "أُنفق الرصيد على مهمة وكيل طويلة دفعة واحدة — مهمة واحدة قد تنفذ عدة إجراءات.",
        "مضاعف المودال المختار مرتفع (مودال أقوى = استهلاك أسرع).",
      ]}
      fixes={[
        "اشحن الرصيد من صفحة الاستخدام/الفوترة (Top-Up) — يفعّل الذكاء فوراً دون إعادة تشغيل.",
        "راجع سجل الاستهلاك لتعرف أي عملية استنزفت الرصيد واضبط مضاعف المودال.",
        "فعّل أوامر لا تعتمد على الذكاء (مثل /quran) — تعمل حتى برصيد صفر.",
      ]}
    />

    <ErrorCard
      anchor="err-429"
      code="429"
      title="الوصول للحد اليومي (Daily limit)"
      message={"⚠️ وصلت للحد اليومي للباقة المجانية (50 إجراء/يوم)\nسيتجدد الليمت غداً — الوقت المتبقي: 7h 12m ⏳"}
      meaning={
        <>عندما يكون نظام الفوترة بالرصيد غير مفعّل، تعمل الباقات بعدّاد
        إجراءات يومي ثابت: المجانية 50، وPRO عدد أعلى، وMAX بلا حد. العدّاد
        يتجدد تلقائياً كل يوم — لا يحتاج أي تدخل منك.</>
      }
      causes={[
        "تنفيذ عدد إجراءات يتجاوز حصة الباقة الحالية خلال نفس اليوم.",
        "أعضاء متعددون يستخدمون البوت في نفس السيرفر (العدّاد للسيرفر كله).",
      ]}
      fixes={[
        "انتظر التجديد اليومي — يظهر لك الوقت المتبقي في نفس الرسالة.",
        "ترقّ إلى باقة أعلى (PRO أو MAX) للحصول على حصة أكبر أو بلا حد.",
        "أو فعّل نظام الرصيد بالدولار من إعدادات الفوترة لتحصيل دقيق لكل عملية.",
      ]}
    />

    <ErrorCard
      anchor="err-403"
      code="403"
      title="صلاحيات ناقصة (Missing permissions)"
      message={"❌ أحتاج صلاحية **BanMembers** لتنفيذ ده.\n-# For more details, please visit the page [Missing permissions](/docs/errors#err-403)"}
      meaning={
        <>الأمر الذي طلبته يحتاج صلاحية على ديسكورد غير متوفرة: إما لصاحب
        الطلب (مثلاً أمر حظر يتطلب صلاحية الحظر) أو للبوت نفسه (لا يستطيع تنفيذ
        الإجراء لأن رتبته أدنى من المطلوب أو من العضو المستهدف).</>
      }
      causes={[
        "رتبة البوت أدنى من رتبة العضو المستهدف (قاعدة التسلسل الهرمي في ديسكورد).",
        "البوت لا يملك الصلاحية المطلوبة في القناة أو السيرفر.",
        "صاحب الطلب لا يملك الصلاحية المطلوبة أو محظور عبر بوابة الرتب في لوحة الأوامر.",
      ]}
      fixes={[
        "ارفع رتبة البوت فوق الرتب التي يديرها من إعدادات ديسكورد.",
        "أعد دعوة البوت مع صلاحيات إضافية إن كان ينقصه شيء.",
        "راجع بوابة الرتب/القنوات الخاصة بالأمر في صفحة الأوامر.",
      ]}
    />

    <ErrorCard
      anchor="err-401"
      code="401"
      title="البوت غير متصل (Not authenticated)"
      message={"❌ Token is missing!\n-# For more details, please visit the page [Not authenticated](/docs/errors#err-401)"}
      meaning={
        <>البوت غير قادر على تسجيل الدخول إلى ديسكورد: التوكن مفقود أو
        أُعيد توليده من لوحة مطوري ديسكورد بدون تحديثه في الإعدادات. في هذه
        الحالة يظهر البوت غير متصل (Offline) ولا يستجيب لأي شيء.</>
      }
      causes={[
        "توكن البوت أُعيد توليده (Regenerate) من بوابة ديسكورد فأصبح القديم لاغياً.",
        "ملف الإعدادات لا يحتوي على التوكن أو فيه قيمة فارغة.",
      ]}
      fixes={[
        "أدخل التوكن الصحيح في إعدادات النشر/البيئة ثم أعد تشغيل البوت.",
        "لا تشارك التوكن مع أحد — إذا سرُب أعد توليده فوراً وحدّث الإعدادات.",
      ]}
    />

    <ErrorCard
      anchor="err-500"
      code="500"
      title="فشل غير متوقع (Something went wrong)"
      message={"❌ Something went wrong while running that command.\n-# For more details, please visit the page [Unexpected failure](/docs/errors#err-500)"}
      meaning={
        <>حدث خطأ غير متوقع أثناء تنفيذ الأمر أو المهمة — غالباً ظرفي
        (انقطاع مؤقت في خدمة خارجية مثل واجهة القرآن أو الموسيقى، أو انقطاع
        شبكة لحظي). إذا تكرر نفس الأمر وفشل في كل مرة فالسبب غالباً في إعدادات
        مرتبطة به.</>
      }
      causes={[
        "خدمة خارجية تعتمد عليها العملية (API) كانت غير متاحة لحظة التنفيذ.",
        "بيانات مطلوبة للعملية ناقصة أو تغيرت (قناة حُذفت، رتبة أزيلت…).",
        "انقطاع شبكة لحظي بين البوت وديسكورد أو مزوّد الذكاء.",
      ]}
      fixes={[
        "أعد المحاولة مرة — أغلب الحالات ظرفية وتنجح من الثانية.",
        "افتح صفحة السجلات في اللوحة لترى تفاصيل الخطأ الفعلي.",
        "إن تكرر: تحقق من إعدادات الأمر المرتبط (القنوات، الرتب، الروابط).",
      ]}
    />

    <ErrorCard
      anchor="err-redis"
      code="503"
      title="تدهور مؤقت للتخزين (Storage degraded)"
      message={"⚠️ بعض الميزات تعمل بشكل محدود حالياً (الطوابير والكاش).\n-# For more details, please visit the page [Storage degraded](/docs/errors#err-redis)"}
      meaning={
        <>طبقة التخزين السريعة (الكاش وطوابير المهام) غير متاحة أو تجاوزت
        حصتها. البوت يعمل ويستجيب بشكل طبيعي لأن الملفات الأساسية محفوظة في
        قاعدة البيانات، لكن الميزات المعتمدة على الطوابير (المهام المجدولة
        الثقيلة، بعض الإحصائيات الفورية) قد تتأخر أو تعطي نتائج قديمة.</>
      }
      causes={[
        "تجاوز حصة خدمة Redis الشهرية (انتهت الكوتة).",
        "انقطاع مؤقت في خدمة التخزين السريع.",
      ]}
      fixes={[
        "صفّر الحصة أو رقّ خطة Redis من حساب مزوّد الخدمة.",
        "لا حاجة لأي إجراء في السيرفر — النظام يتعافى تلقائياً بمجرد رجوع الخدمة.",
      ]}
    />

    <SectionTitle>البوت لا يستجيب أبداً؟</SectionTitle>
    <Para>
      ليست كل المشاكل «أخطاء» برسالة ظاهرة — أحياناً البوت صامت ببساطة لأن
      أحد شروط الاستجابة غير متحقق. راجع هذه القائمة بالترتيب قبل فتح تذكرة:
    </Para>
    <DocTable
      head={["التحقق", "كيف"]}
      rows={[
        [
          <><Bot className="w-4 h-4 inline align-[-2px] me-1.5" />البوت متصل؟</>,
          "لو ظهر Offline في قائمة الأعضاء فالمشكلة اتصال/توكن — راجع 401 بالأعلى.",
        ],
        [
          <><MessageSquare className="w-4 h-4 inline align-[-2px] me-1.5" />وضع الرد</>,
          "في وضع «منشن» يجب منشن البوت أو الرد على رسالته؛ جرّب @البوت ثم رسالتك.",
        ],
        [
          <><Lock className="w-4 h-4 inline align-[-2px] me-1.5" />القنوات</>,
          "هل القناة ضمن القنوات المحظورة أو خارج المسموحة في إعدادات السيرفر؟",
        ],
        [
          <><ShieldAlert className="w-4 h-4 inline align-[-2px] me-1.5" />الأوامر المفعّلة</>,
          "من صفحة الأوامر: تأكد أن الأمر مفعّل وغير مقيّد برتب/قنوات تستثنيك.",
        ],
        [
          <><Coins className="w-4 h-4 inline align-[-2px] me-1.5" />الرصيد والحدود</>,
          "راجع 505 و429 بالأعلى — الرصيد صفر أو الحد اليومي استُهلك.",
        ],
        [
          <><Database className="w-4 h-4 inline align-[-2px] me-1.5" />حالة النظام</>,
          "مشاكل التخزين المؤقت لا توقف البوت — راجع 503 بالأعلى إن ظهرت ميزات متأخرة.",
        ],
      ]}
    />

    <Callout type="tip" title="اختصارات تعمل دائماً">
      أوامر مثل <code>/quran</code> وأوامر الإدارة لا تستهلك رصيد الذكاء —
      وبإمكانك إضافة اختصارات لها من صفحة الأوامر تُنفّذ بكتابة الكلمة مباشرة
      في أي روم، بدون سلاش وبدون بريفكس (مثل كتابة «مصحف»).
    </Callout>

    <div className="mt-8 rounded-xl p-4 border flex items-start gap-3" style={{ borderColor: "var(--docs-border)", background: "var(--docs-card)" }}>
      <Bug className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--docs-text)" }} />
      <p className="text-sm leading-relaxed" style={{ color: "var(--docs-sub)" }}>
        ظهر لك خطأ غير مذكور هنا؟ خذ لقطة للرسالة كاملة (مع سطر الرابط الصغير)
        وافتح تذكرة من لوحة التحكم — السطر الصغير يخبر فريق الدعم بالضبط أي
        نقطة في النظام أطلقت الخطأ.
      </p>
    </div>
  </div>
);

export const BotNotRespondingContent = () => <ErrorsContent />;
