import { ORANGE, DARK_CARD } from "../constants";
import {
  Para,
  SectionTitle,
  InfoBox,
  ActionCard,
  GridCards,
  CodeBlock,
} from "../components/UI";
export const IntroContent = () => (
  <div>
    {" "}
    <Para>
      Drox هي منصة ذكاء اصطناعي متكاملة تضم منتجين رئيسيين مصممين لتسهيل إدارة
      سيرفرات Discord وبناء المشاريع الرقمية.
    </Para>{" "}
    <GridCards
      items={[
        {
          icon: "🤖",
          title: "Drox Agent",
          desc: "وكيل ذكاء اصطناعي يعيش داخل سيرفرك ويتحول كلامك إلى إجراءات فعلية فورية.",
        },
        {
          icon: "⚡",
          title: "Drox Codex",
          desc: "صانع مشاريع بالذكاء الاصطناعي — مواقع ويب، بوتات Discord، أدوات Node.js.",
        },
        {
          icon: "🛡️",
          title: "الحماية الذكية",
          desc: "نظام حماية متكامل يحمي سيرفرك من الإساءة والسبام والإجراءات الضارة.",
        },
        {
          icon: "📊",
          title: "لوحة تحكم شاملة",
          desc: "تحكم بكل إعدادات سيرفرك من مكان واحد — مستويات، تذاكر، ترحيب، وأكثر.",
        },
      ]}
    />{" "}
    <SectionTitle>لماذا Drox؟</SectionTitle>{" "}
    <Para>
      بدلاً من إعداد عشرة بوتات مختلفة لكل وظيفة، يجمع Drox كل شيء في مكان واحد.
      تكلّمه بالعربي أو الإنجليزي وينفّذ فوراً — بدون أوامر معقدة أو إعدادات
      يدوية.
    </Para>{" "}
    <InfoBox type="tip">
      Drox Agent يدعم الكتابة بالعربي والإنجليزي بشكل طبيعي. يمكنك الكتابة
      بطريقتك المعتادة وسيفهم طلبك.
    </InfoBox>{" "}
  </div>
);
export const AddBotContent = () => (
  <div>
    {" "}
    <Para>لإضافة Drox Agent إلى سيرفرك، اتبع هذه الخطوات البسيطة:</Para>{" "}
    <div
      className="rounded-2xl p-6 my-5 flex flex-col sm:flex-row items-center gap-4"
      style={{ background: DARK_CARD, color: "white" }}
    >
      {" "}
      <div className="flex-1">
        {" "}
        <p className="font-bold text-base mb-1">أضف Drox Agent الآن</p>{" "}
        <p className="text-sm opacity-60">
          اضغط الزر لإضافة البوت مباشرةً إلى سيرفر Discord الخاص بك
        </p>{" "}
      </div>{" "}
      <a
        href="https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot"
        target="_blank"
        rel="noopener noreferrer"
        className="flex-shrink-0 px-6 py-3 rounded-full font-bold text-sm transition-all hover:opacity-90"
        style={{ background: ORANGE, color: "white", textDecoration: "none" }}
      >
        {" "}
        إضافة البوت ←{" "}
      </a>{" "}
    </div>{" "}
    <SectionTitle>الخطوة 1: تسجيل الدخول</SectionTitle>{" "}
    <Para>
      توجه إلى الصفحة الرئيسية واضغط على "ابدأ مجاناً" لتسجيل الدخول بحساب
      Discord الخاص بك.
    </Para>{" "}
    <InfoBox type="warn">
      تأكد أنك مالك السيرفر أو لديك صلاحية <strong>Manage Server</strong> لتتمكن
      من إضافة البوت.
    </InfoBox>{" "}
    <SectionTitle>الخطوة 2: اختيار السيرفر</SectionTitle>{" "}
    <Para>
      بعد تسجيل الدخول، ستظهر لك قائمة بسيرفراتك. اختر السيرفر الذي تريد إضافة
      البوت إليه.
    </Para>{" "}
    <SectionTitle>الخطوة 3: إضافة البوت</SectionTitle>{" "}
    <Para>
      اضغط على "أضف البوت" واتبع نافذة Discord لمنح الصلاحيات اللازمة. يحتاج
      Drox Agent إلى صلاحية Administrator للعمل بشكل كامل.
    </Para>{" "}
    <InfoBox type="tip">
      بعد الإضافة، اكتب أي رسالة في أي قناة وسيرد البوت تلقائياً. لا تحتاج لأي
      إعداد مسبق!
    </InfoBox>{" "}
    <SectionTitle>الخطوة 4: الإعداد الأولي</SectionTitle>{" "}
    <Para>
      يمكنك تخصيص البوت من لوحة التحكم: لغة الرد، قناة التفاعل، وطريقة الرد على
      الأعضاء.
    </Para>{" "}
    <GridCards
      items={[
        {
          icon: "✅",
          title: "جاهز للعمل",
          desc: "البوت يعمل فور الإضافة بدون إعداد مسبق.",
        },
        {
          icon: "🌐",
          title: "عربي وإنجليزي",
          desc: "يرد باللغة التي تكتب بها تلقائياً.",
        },
        {
          icon: "⚙️",
          title: "قابل للتخصيص",
          desc: "خصّص اللغة وطريقة الرد من الإعدادات.",
        },
        {
          icon: "🔒",
          title: "آمن",
          desc: "كل الأوامر تتطلب صلاحيات Discord المناسبة.",
        },
      ]}
    />{" "}
  </div>
);
export const FirstSetupContent = () => (
  <div>
    {" "}
    <Para>
      بعد إضافة البوت، إليك كيفية ضبط إعداداته الأساسية من لوحة التحكم.
    </Para>{" "}
    <SectionTitle>إعدادات السيرفر الأساسية</SectionTitle>{" "}
    <ActionCard
      icon="🌐"
      title="اللغة"
      desc="اختر لغة رد البوت: العربية أو الإنجليزية. يمكنك التغيير في أي وقت."
    />{" "}
    <ActionCard
      icon="💬"
      title="طريقة الرد"
      desc="اختر كيف يتفاعل البوت: بالذكر (@) أو في قناة محددة أو في نفس القناة."
    />{" "}
    <ActionCard
      icon="⭐"
      title="الخطة"
      desc="الخطة المجانية تتيح المحادثة وتحليل الصور. الخطة PRO تتيح جميع الأوامر الإدارية."
    />{" "}
    <SectionTitle>اختبار البوت</SectionTitle>{" "}
    <Para>بعد الإعداد، اذهب إلى Discord واكتب أي طلب في القناة:</Para>{" "}
    <CodeBlock
      code={`أنشئ قناة اسمها "ترحيب"
أضف رول مشرف لـ @المستخدم
أرسل إيمبد في قناة الإعلانات`}
    />{" "}
    <InfoBox type="tip">
      إذا لم يرد البوت، تأكد أنه يملك صلاحيات القراءة والكتابة في القناة.
    </InfoBox>{" "}
  </div>
);
