import { DARK_CARD } from "../constants";
import {
  Para,
  SectionTitle,
  InfoBox,
  ActionCard,
  GridCards,
  CodeBlock,
} from "../components/UI";
export const AgentOverviewContent = () => (
  <div>
    {" "}
    <Para>
      Drox Agent هو وكيل ذكاء اصطناعي متقدم مدمج في سيرفر Discord الخاص بك.
      بدلاً من حفظ أوامر معقدة، تكتب طلبك بشكل طبيعي وينفّذ فوراً.
    </Para>{" "}
    <SectionTitle>كيف يعمل؟</SectionTitle>{" "}
    <Para>
      عندما تكتب رسالة في Discord، يقرأها Drox ويحللها بالذكاء الاصطناعي، ثم
      يحوّلها إلى إجراءات حقيقية على السيرفر في ثوانٍ.
    </Para>{" "}
    <div
      className="rounded-2xl overflow-hidden my-5"
      style={{ background: DARK_CARD }}
    >
      {" "}
      {[
        ["أنت تكتب", "أنشئ قناة نصية اسمها عام في فئة الدردشة", "#E2E8F0"],
        ["ينفّذ فوراً", "✅ تم إنشاء قناة #عام في فئة الدردشة", "#10B981"],
      ].map(([label, text, color]) => (
        <div
          key={label}
          className="px-5 py-3.5"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
        >
          {" "}
          <p
            className="text-[10px] font-semibold uppercase tracking-wider mb-1"
            style={{ color: "rgba(255,255,255,0.3)" }}
          >
            {label}
          </p>{" "}
          <p className="text-sm font-mono" style={{ color }}>
            {text}
          </p>{" "}
        </div>
      ))}{" "}
    </div>{" "}
    <SectionTitle>ما يقدر يسوّيه</SectionTitle>{" "}
    <GridCards
      items={[
        {
          icon: "📝",
          title: "إدارة القنوات",
          desc: "إنشاء، حذف، تعديل، قفل، إخفاء قنوات نصية وصوتية وفئات.",
        },
        {
          icon: "👑",
          title: "إدارة الأدوار",
          desc: "إنشاء أدوار، تعديل ألوانها وصلاحياتها، إضافة وإزالة أدوار من الأعضاء.",
        },
        {
          icon: "👥",
          title: "إدارة الأعضاء",
          desc: "طرد، حظر، إسكات، تحذير، تغيير الألقاب، DM الأعضاء.",
        },
        {
          icon: "📢",
          title: "الرسائل والإعلانات",
          desc: "إرسال رسائل، إيمبدات، إعلانات، قواعد، عد تنازلي.",
        },
        {
          icon: "🎵",
          title: "الموسيقى",
          desc: "تشغيل موسيقى من YouTube، التحكم في القائمة، ضبط الصوت.",
        },
        {
          icon: "📊",
          title: "المستويات والنقاط",
          desc: "عرض الرانك، إعادة تصفير المستويات، عرض أعلى المستويات.",
        },
        {
          icon: "🖼️",
          title: "تحليل الصور",
          desc: "أرسل صورة ويحللها ويصفها بالتفصيل.",
        },
        {
          icon: "⚙️",
          title: "إعدادات السيرفر",
          desc: "تغيير اسم السيرفر، الأيقونة، البنر، مستوى التحقق.",
        },
      ]}
    />{" "}
    <InfoBox type="info">
      Drox Agent يملك صلاحية Administrator كاملة ولن يسألك عن الصلاحيات. طلبك =
      تنفيذ فوري.
    </InfoBox>{" "}
  </div>
);
export const ChannelsContent = () => (
  <div>
    {" "}
    <Para>
      يمكن لـ Drox Agent إدارة جميع أنواع القنوات في سيرفرك بكلمة واحدة.
    </Para>{" "}
    <SectionTitle>إنشاء القنوات</SectionTitle>{" "}
    <ActionCard
      icon="📝"
      title="قناة نصية"
      desc="قل: 'أنشئ قناة نصية اسمها [الاسم]' أو 'اعمل قناة [الاسم] في فئة [الفئة]'"
    />{" "}
    <ActionCard
      icon="🔊"
      title="قناة صوتية"
      desc="قل: 'أنشئ قناة صوتية اسمها [الاسم] بحد أقصى 10 مستخدمين'"
    />{" "}
    <ActionCard
      icon="📁"
      title="فئة (Category)"
      desc="قل: 'اعمل فئة اسمها الإدارة'"
    />{" "}
    <ActionCard
      icon="🎭"
      title="Stage Channel"
      desc="قل: 'أنشئ Stage Channel اسمها فعاليات'"
    />{" "}
    <ActionCard
      icon="💬"
      title="Forum Channel"
      desc="قل: 'اعمل قناة Forum اسمها نقاشات'"
    />{" "}
    <SectionTitle>تعديل القنوات</SectionTitle>{" "}
    <CodeBlock
      code={`غيّر اسم قناة #عام إلى #دردشة-عامة
اقفل قناة #إعلانات
اخفِ قناة #خاص عن رول @الأعضاء
غيّر موضوع قناة #قواعد إلى "اقرأ القواعد قبل الكتابة"
فعّل السلو مود في #دردشة لـ 30 ثانية`}
    />{" "}
    <SectionTitle>حذف القنوات</SectionTitle>{" "}
    <InfoBox type="warn">
      أوامر الحذف وNuke تنفَّذ فوراً ولا يمكن التراجع عنها. تأكد قبل الطلب.
    </InfoBox>{" "}
    <CodeBlock
      code={`احذف قناة #قديمة
nuke قناة #سبام (تحذف وتعيد إنشاءها فارغة)`}
    />{" "}
  </div>
);
export const RolesContent = () => (
  <div>
    {" "}
    <Para>إدارة أدوار Discord كانت معقدة — مع Drox تصبح بجملة واحدة.</Para>{" "}
    <SectionTitle>إنشاء الأدوار</SectionTitle>{" "}
    <CodeBlock
      code={`اعمل رول اسمه "مشرف" باللون الأحمر مع صلاحية KickMembers وBanMembers
أنشئ رول VIP لون ذهبي يظهر منفصل في القائمة (hoist)
اعمل رول "بوت" قابل للذكر (mentionable)`}
    />{" "}
    <SectionTitle>تعديل الأدوار</SectionTitle>{" "}
    <ActionCard
      icon="🎨"
      title="تغيير اللون"
      desc="'غيّر لون رول @مشرف إلى أزرق'"
    />{" "}
    <ActionCard
      icon="🔑"
      title="تعديل الصلاحيات"
      desc="'أضف صلاحية ManageMessages لرول @مشرف'"
    />{" "}
    <ActionCard
      icon="📌"
      title="ترتيب الأدوار"
      desc="'رفّع رول @VIP إلى المرتبة الثانية'"
    />{" "}
    <SectionTitle>تعيين وإزالة الأدوار</SectionTitle>{" "}
    <CodeBlock
      code={`أعطِ @Ahmed رول @مشرف
أزل رول @عضو من @Mohammed
أضف رول @مرحبا لكل الأعضاء
أزل رول @قديم من الجميع`}
    />{" "}
    <InfoBox type="tip">
      يمكنك تعيين أو إزالة دور من الجميع دفعة واحدة باستخدام "من الجميع" أو "لكل
      الأعضاء".
    </InfoBox>{" "}
  </div>
);
export const MembersContent = () => (
  <div>
    {" "}
    <Para>Drox Agent يمنحك تحكماً كاملاً في أعضاء سيرفرك.</Para>{" "}
    <SectionTitle>الإجراءات الأساسية</SectionTitle>{" "}
    <GridCards
      items={[
        {
          icon: "👢",
          title: "الطرد (Kick)",
          desc: "اطرد عضو مع أو بدون سبب. يمكنه العودة بدعوة جديدة.",
        },
        {
          icon: "🔨",
          title: "الحظر (Ban)",
          desc: "احظر عضو نهائياً مع إمكانية حذف رسائله الأخيرة.",
        },
        {
          icon: "⏰",
          title: "الإسكات (Timeout)",
          desc: "أسكت عضو لفترة محددة — لا يمكنه الكتابة أو التحدث.",
        },
        {
          icon: "⚠️",
          title: "التحذير (Warn)",
          desc: "أرسل تحذيراً يُحفظ في السجل ويصله كـ DM أيضاً.",
        },
      ]}
    />{" "}
    <CodeBlock
      code={`اطرد @فلان بسبب إزعاج الأعضاء
احظر @فلان لمدة 7 أيام وامسح رسائله
أسكت @فلان لـ 10 دقائق بسبب السبام
حذّر @فلان بسبب انتهاك القواعد
ارفع الحظر عن @فلان`}
    />{" "}
    <SectionTitle>المعلومات والإحصائيات</SectionTitle>{" "}
    <CodeBlock
      code={`اعرض معلومات @فلان
اعرض إحصائيات دعوات @فلان
اعرض كل تحذيرات @فلان
اشيل آخر تحذير لـ @فلان`}
    />{" "}
    <SectionTitle>إجراءات متقدمة</SectionTitle>{" "}
    <ActionCard
      icon="🎙️"
      title="التحكم الصوتي"
      desc="انقل عضو بين القنوات الصوتية، افصله، اكتم الميكروفون، أصمّ."
    />{" "}
    <ActionCard
      icon="✏️"
      title="تغيير اللقب"
      desc="غيّر لقب أي عضو أو أعِد اسمه الأصلي."
    />{" "}
    <ActionCard
      icon="📩"
      title="إرسال DM"
      desc="أرسل رسالة خاصة لأي عضو مباشرة من الوكيل."
      badge="PRO"
    />{" "}
  </div>
);
export const MessagesContent = () => (
  <div>
    {" "}
    <Para>
      Drox Agent يمكنه إرسال رسائل عادية أو إيمبدات احترافية بأي تصميم تريده.
    </Para>{" "}
    <SectionTitle>الرسائل العادية</SectionTitle>{" "}
    <CodeBlock
      code={`أرسل في #إعلانات: "مرحباً بالجميع!"
امسح آخر 50 رسالة في #عام
احذف كل رسائل @فلان في #دردشة`}
    />{" "}
    <SectionTitle>الإيمبدات (Embeds)</SectionTitle>{" "}
    <Para>أقوى ميزة — تحكم كامل في تصميم الإيمبد:</Para>{" "}
    <CodeBlock
      code={`أرسل إيمبد في #إعلانات:
- العنوان: أهلاً بكم
- النص: نرحب بكم في سيرفرنا
- اللون: أزرق
- صورة: [رابط]
- فوتر: إدارة السيرفر`}
    />{" "}
    <GridCards
      items={[
        {
          icon: "📋",
          title: "القواعد",
          desc: "أرسل رسالة قواعد منسقة في القناة المناسبة.",
        },
        {
          icon: "📢",
          title: "الإعلانات",
          desc: "إعلانات احترافية مع ذكر @everyone إذا أردت.",
        },
        {
          icon: "👋",
          title: "رسالة ترحيب",
          desc: "أرسل رسالة ترحيب مخصصة لأي عضو أو في أي قناة.",
        },
        {
          icon: "⏳",
          title: "عد تنازلي",
          desc: "أنشئ رسالة عد تنازلي لفعاليات أو إطلاقات.",
        },
      ]}
    />{" "}
    <SectionTitle>إدارة الرسائل</SectionTitle>{" "}
    <CodeBlock
      code={`ثبّت الرسالة [ID] في #قواعد
ازل تثبيت كل الرسائل من #قناة
ضع ريأكشن 🔥 على الرسالة [ID]`}
    />{" "}
  </div>
);
export const MusicContent = () => (
  <div>
    {" "}
    <Para>
      Drox Agent يمكنه تشغيل موسيقى من YouTube مباشرة في القنوات الصوتية.
    </Para>{" "}
    <InfoBox type="warn">
      يجب أن تكون في قناة صوتية حتى يعمل نظام الموسيقى.
    </InfoBox>{" "}
    <SectionTitle>أوامر التشغيل</SectionTitle>{" "}
    <CodeBlock
      code={`شغّل "Blinding Lights"
شغّل [رابط يوتيوب]
إيقاف مؤقت
استمر في التشغيل
تخطى الأغنية الحالية
وقف الموسيقى وامسح القائمة`}
    />{" "}
    <SectionTitle>التحكم في الصوت والقائمة</SectionTitle>{" "}
    <CodeBlock
      code={`اعرض قائمة التشغيل
اضبط الصوت على 80%
فعّل التكرار
انضم للقناة الصوتية
اطلع من القناة الصوتية`}
    />{" "}
    <GridCards
      items={[
        { icon: "▶️", title: "تشغيل", desc: "من YouTube أو أي رابط مباشر." },
        { icon: "⏭️", title: "التخطي", desc: "تخطى الأغنية الحالية للتالية." },
        { icon: "🔁", title: "التكرار", desc: "كرر الأغنية الحالية." },
        { icon: "🔊", title: "مستوى الصوت", desc: "من 0 إلى 100." },
      ]}
    />{" "}
  </div>
);
export const LevelsContent = () => (
  <div>
    {" "}
    <Para>
      نظام المستويات يتيح للأعضاء كسب XP تلقائياً من الكتابة والمحادثات الصوتية.
    </Para>{" "}
    <SectionTitle>أوامر المستويات</SectionTitle>{" "}
    <CodeBlock
      code={`اعرض لفلي
اعرض رانك @فلان
اعرض أعلى 5 مستويات في السيرفر
صفر لفل @فلان الكتابي
صفر لفلات الجميع`}
    />{" "}
    <SectionTitle>نقاط الإدارة</SectionTitle>{" "}
    <Para>نظام خاص بالإداريين لتتبع أدائهم:</Para>{" "}
    <CodeBlock
      code={`اعرض نقاط الإدارة
أضف 10 نقاط لـ @المشرف
اطرح 5 نقاط من @المشرف
صفر نقاط @المشرف
صفر نقاط كل الإداريين`}
    />{" "}
    <InfoBox type="info">
      بطاقة الرانك تُعرض كصورة Canvas جميلة بألوان أبيض وأسود وبرتقالي.
    </InfoBox>{" "}
  </div>
);
