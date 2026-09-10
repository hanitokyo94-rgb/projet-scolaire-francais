import {
  Para, Lead, SectionTitle, InfoBox, GridCards, ActionCard, DocTable,
  Yes, Locked, Badge, Callout, FlowDiagram, DemoSelect,
} from "../components/UI";
import { HBars, VBars, Meter } from "../components/Charts";
import {
  Coins, Brain, MessageSquare, ImageIcon, Mic, Workflow, Zap, Gauge,
  BarChart3, Flame, User, Wallet, FileText, Sparkles,
} from "@/components/ui/glass-icons";

/* ═══════════════ الذكاء والرصيد ═══════════════ */

/* ── نظام الرصيد ─────────────────────────────────────────────────── */

export const AiCreditsContent = () => (
  <div>
    <Lead>
      رصيد الذكاء الاصطناعي هو عملة Drox الداخلية بالدولار الأمريكي — كل عملية
      ذكاء اصطناعي في سيرفرك تُخصم منه بتكلفة واضحة ومعروفة سلفاً، بلا عدّادات
      مخفية ولا مفاجآت نهاية الشهر.
    </Lead>
    <Para>
      نحن ابتعدنا عن نظام «100 رسالة يومياً» الجامد لأنه يظلم الجميع: من يرسل
      طلباً بسيطاً يدفع نفس ما يدفعه من يولّد صوراً طويلة. في Drox تدفع{" "}
      <b style={{ color: "var(--docs-text)" }}>على ما تستهلك فعلاً</b> — رسالة
      قصيرة تكلف سنتاً واحداً، وصورة أكثر قليلاً، وإجراء معقد للوكيل أكثر. رصيد
      سيرفرك واحد لكل الأعضاء: إذا كتب أحدهم في قناة مرتبطة بالبوت، يُخصم من
      رصيد السيرفر لا من رصيده الشخصي.
    </Para>
    <FlowDiagram
      title="دورة حياة العملية الواحدة"
      steps={[
        { icon: User, title: "عضو يطلب", desc: "رسالة أو صورة أو أمر وكيل" },
        { icon: Wallet, title: "فحص الرصيد", desc: "هل يكفي للتغطية؟" },
        { icon: Sparkles, title: "تنفيذ بالذكاء", desc: "بمودال سيرفرك المختار" },
        { icon: Coins, title: "خصم التكلفة", desc: "الأساس × المضاعف" },
        { icon: FileText, title: "تسجيل فوري", desc: "في سجل الاستخدام" },
      ]}
    />

    <SectionTitle>تكلفة كل عملية</SectionTitle>
    <Para>
      هذه هي الأسعار الأساسية (بمودال Lite — الأرخص). كل قيمة قابلة للتعديل من
      لوحة الإدارة، لكن هذه هي القيم الرسمية الحالية:
    </Para>
    <DocTable
      head={["العملية", "التكلفة الأساسية", "مثال واقعي"]}
      rows={[
        [<><MessageSquare className="w-4 h-4 inline align-[-2px] me-1.5" />رسالة ذكاء اصطناعي</>, "$0.01", "رد البوت على سؤال عضو في الشات"],
        [<><ImageIcon className="w-4 h-4 inline align-[-2px] me-1.5" />توليد صورة</>, "$0.02", "طلب صورة بالذكاء الاصطناعي في القناة"],
        [<><Mic className="w-4 h-4 inline align-[-2px] me-1.5" />رسالة صوتية</>, "$0.02", "رد صوتي مولّد من شخصية الذكاء"],
        [<><Workflow className="w-4 h-4 inline align-[-2px] me-1.5" />إجراء وكيل</>, "$0.03", "خطوة تنفيذية: إنشاء رتبة، طرد عضو، تعديل قناة"],
      ]}
    />
    <InfoBox type="info">
      «الإجراء» يُحسب لكل خطوة تنفيذية داخل مهمة الوكيل، وليس لكل رسالة. طلب
      واحد معقد قد يحتاج عدة إجراءات متتالية — سترى التفصيل الكامل في سجل
      الاستهلاك.
    </InfoBox>

    <SectionTitle>المعادلة: الأساس × مضاعف المودال</SectionTitle>
    <Para>
      التكلفة النهائية لأي عملية = التكلفة الأساسية × مضاعف المودال المختار.
      المودالات الأقوى تفكر أفضل وتكتب أدق لكنها تستهلك أكثر. هذا هو الاختيار
      الذي تتحكم به أنت من إعدادات السيرفر:
    </Para>
    <div
      className="rounded-xl p-5 my-5 text-center border"
      style={{ background: "var(--docs-card)", borderColor: "var(--docs-border)" }}
      dir="ltr"
    >
      <p className="font-mono text-[15px] font-bold" style={{ color: "var(--docs-text)" }}>
        Final Cost <span style={{ color: "var(--docs-accent)" }}>=</span> Base Cost{" "}
        <span style={{ color: "var(--docs-accent)" }}>×</span> Model Multiplier
      </p>
      <p className="font-mono text-[12px] mt-2" style={{ color: "var(--docs-sub)" }}>
        $0.02 <span style={{ color: "var(--docs-accent)" }}>=</span> $0.01 × 2 (Pro tier)
      </p>
    </div>
    <Para>
      عملياً: سيرفر يستخدم Lite يدفع دولاراً واحداً مقابل كل 100 رسالة، بينما
      سيرفر يستخدم Ultra يدفع نفس الدولار مقابل 33 رسالة لكن بجودة تفكير أعلى
      بكثير. لا يوجد «صح» و«خطأ» — هناك ما يناسب طبيعة سيرفرك وميزانيتك.
    </Para>

    <SectionTitle>ماذا يشتري رصيدك؟</SectionTitle>
    <Para>
      هذه المقارنة توضح كم رسالة (بمودال Lite) تحصل عليها من مختلف مصادر
      الرصيد — من الرصيد المجاني الشهري حتى رصيد باقة MAX:
    </Para>
    <VBars
      items={[
        { label: "رصيد Free", value: 100, display: "100" },
        { label: "التجربة", value: 500, display: "500" },
        { label: "PRO", value: 5000, display: "5,000" },
        { label: "MAX", value: 10000, display: "10,000" },
      ]}
      unit="رسالة"
    />
    <InfoBox type="tip">
      الأرقام أعلاه للرسائل النصية فقط بمودال Lite. إذا مزجت الاستخدام (صور،
      صوت، إجراءات) ستكون الأعداد أقل — لكن دائماً بتناسب التكلفة الحقيقية
      المعروضة في سجل الاستهلاك.
    </InfoBox>
    <Callout type="note" title="الرصيد مشترك وليس شخصياً">
      رصيد الذكاء ملك للسيرفر ككل — أي عضو يستطيع الوصول للبوت يستطيع استهلاكه.
      إن أردت حماية الرصيد في سيرفر كبير، قيّد أوامر الذكاء الاصطناعي على رتب
      موثوقة من صفحة الصلاحيات، وراقب «أكثر المستهلكين» في صفحة الاستخدام.
    </Callout>

    <SectionTitle>حين ينفد الرصيد</SectionTitle>
    <Para>
      لا ينقطع البوت فجأة أبداً. عندما يهبط الرصيد تحت <b style={{ color: "var(--docs-text)" }}>حد
      التنبيه ($1)</b> يصلك إشعار مبكر. وعند النفاد الكامل يتوقف توليد الردود
      الذكية فقط — كل بقية الأنظمة (تذاكر، حماية، مستويات، ترحيب) تستمر بالعمل
      بشكل طبيعي لأنها لا تستهلك رصيداً. إعادة التشغيل تكون إما بتجديد
      الاشتراك، أو بشحن رصيد إضافي (Top-Up)، أو بكود رصيد.
    </Para>
    <GridCards
      items={[
        {
          icon: Zap,
          title: "التجديد الشهري",
          desc: "الاشتراكات المدفوعة تمنح الرصيد تلقائياً عند كل تجديد ناجح — نفس قيمة المنحة المعلنة في الباقة.",
        },
        {
          icon: Coins,
          title: "الشحن المباشر Top-Up",
          desc: "حزم $10 و $25 و $50 و $100 تُضاف فوراً فوق رصيدك الحالي — للأسابيع المزدحمة أو الفعاليات.",
        },
        {
          icon: Brain,
          title: "أكواد الرصيد",
          desc: "أكواد تُنشر في فعاليات Drox ومناسباته تضيف رصيداً مجانياً من صفحة العضوية.",
        },
      ]}
    />
  </div>
);

/* ── مودالات الذكاء Lite / Standard / Pro / Ultra ───────────────── */

const MODEL_DATA = [
  {
    id: "lite",
    name: "Lite",
    mult: "×1",
    multNum: 1,
    msgCost: "$0.01",
    imgCost: "$0.02",
    actCost: "$0.03",
    voiceCost: "$0.02",
    per50: "5,000 رسالة",
    speed: 100,
    level: 1,
    desc: "الخيار الافتراضي والأسرع — مثالي للمحادثات اليومية والأسئلة السريعة والتفاعل الخفيف. يفهم العربية والإنجليزية بجودة ممتازة للاستخدام العام.",
    for: "سيرفرات الدردشة الكبيرة، مجتمعات الترفيه، والبدايات قبل الاشتراك المدفوع.",
  },
  {
    id: "standard",
    name: "Standard",
    mult: "×1.5",
    multNum: 1.5,
    msgCost: "$0.015",
    imgCost: "$0.03",
    actCost: "$0.045",
    voiceCost: "$0.03",
    per50: "3,333 رسالة",
    speed: 85,
    level: 2,
    desc: "المنتصف الذكي — فهم أعمق للتعليمات الطويلة وردود أكثر دقة في الكتابة الإبداعية والترجمة. فرق الجودة يظهر مع أوامر الوكيل متعددة الخطوات.",
    for: "المجتمعات النشطة التي تريد ردوداً أدق دون مضاعفة الاستهلاك.",
  },
  {
    id: "pro",
    name: "Pro",
    mult: "×2",
    multNum: 2,
    msgCost: "$0.02",
    imgCost: "$0.04",
    actCost: "$0.06",
    voiceCost: "$0.04",
    per50: "2,500 رسالة",
    speed: 70,
    level: 3,
    desc: "قوة احترافية — استنتاج معقّد، تحليل محتوى، كتابة منظمة طويلة، وتنفيذ مهام الوكيل المعقدة بموثوقية عالية. الخيار المفضل للسيرفرات الإدارية والتقنية.",
    for: "سيرفرات الدعم الفني، مجتمعات العمل، والفرق التي تعتمد على الوكيل في مهام حقيقية.",
  },
  {
    id: "ultra",
    name: "Ultra",
    mult: "×3",
    multNum: 3,
    msgCost: "$0.03",
    imgCost: "$0.06",
    actCost: "$0.09",
    voiceCost: "$0.06",
    per50: "1,666 رسالة",
    speed: 55,
    level: 4,
    desc: "القمة المطلقة — أعمق مستوى تفكير متاح في Drox. يحل المسائل المتشعبة، يخطط مهام طويلة من عدة مراحل، ويكتب بجودة شبه بشرية. حصري لباقة MAX.",
    for: "السيرفرات الكبيرة المنظمة والفعاليات التي تحتاج أذكى رد ممكن بلا استثناء.",
  },
];

export const ModelsContent = () => (
  <div>
    <Lead>
      أربعة مودالات بثلاث فلسفات مختلفة — تختار بينها أنت من إعدادات السيرفر،
      وتتغير تكلفة كل عملية حسب اختيارك. هذا الدليل يشرح شخصية كل مودال وقوته
      واستهلاكه بمقارنات بصرية مباشرة.
    </Lead>
    <Para>
      المودال ليس «نموذجاً واحداً» ثابتاً — بل فئة قوة تُطبّق على كل عمليات
      الذكاء في سيرفرك: المحادثة، الصور، الصوت، وإجراءات الوكيل. التغيير يُطبّق
      فوراً على العمليات الجديدة دون إعادة تشغيل أي شيء، ويمكنك الرجوع إلى
      «تلقائي» في أي وقت ليقرر Drox المودال الأنسب لكل طلب تلقائياً.
    </Para>

    <SectionTitle>المضاعف: مفتاح كل شيء</SectionTitle>
    <Para>
      كل مودال يمثل مضاعفاً على التكلفة الأساسية. Lite هو المرجع (×1)، وكلما
      صعدت زادت التكلفة وزادت القوة:
    </Para>
    <HBars
      items={MODEL_DATA.map((m) => ({
        label: `${m.name} — تكلفة الرسالة`,
        value: m.multNum,
        display: `${m.msgCost} · ${m.mult}`,
      }))}
      max={3}
    />

    <SectionTitle>البطاقات التفصيلية</SectionTitle>
    <Para>
      لكل مودال: وضعه في هرم القوة، سرعته النسبية، تكلفته لكل عملية، وماذا
      تشتري به قيمة $50 من الرصيد:
    </Para>

    {MODEL_DATA.map((m) => (
      <div
        key={m.id}
        className="rounded-2xl border p-5 my-6"
        style={{ background: "var(--docs-card)", borderColor: "var(--docs-border)" }}
      >
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center border"
              style={{ background: "var(--docs-accent-soft)", borderColor: "var(--docs-border)" }}
            >
              <Brain className="w-5 h-5" style={{ color: "var(--docs-accent)" }} />
            </div>
            <div>
              <p className="font-bold text-[16px]" style={{ color: "var(--docs-text)" }}>
                مودال {m.name}
              </p>
              <p className="text-[12px] font-semibold" style={{ color: "var(--docs-accent)" }}>
                المضاعف {m.mult} · {m.msgCost} للرسالة
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-end">
              <p className="text-[10.5px] mb-1" style={{ color: "var(--docs-sub)" }}>مستوى القوة</p>
              <Meter level={m.id === "ultra" ? 3 : m.id === "pro" ? 2 : m.id === "standard" ? 1 : 0} />
            </div>
            {m.id === "ultra" && <Badge strong>MAX فقط</Badge>}
          </div>
        </div>

        <p className="text-[13px] leading-relaxed mt-4 mb-3" style={{ color: "var(--docs-sub)" }}>
          {m.desc}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-4">
          {[
            { k: "رسالة", v: m.msgCost },
            { k: "صورة", v: m.imgCost },
            { k: "إجراء وكيل", v: m.actCost },
            { k: "صوتية", v: m.voiceCost },
          ].map((c) => (
            <div
              key={c.k}
              className="rounded-lg px-3 py-2.5 border text-center"
              style={{ borderColor: "var(--docs-border)" }}
            >
              <p className="text-[10.5px] mb-0.5" style={{ color: "var(--docs-sub)" }}>{c.k}</p>
              <p className="text-[13px] font-bold font-mono" dir="ltr" style={{ color: "var(--docs-text)" }}>
                {c.v}
              </p>
            </div>
          ))}
        </div>

        <div
          className="rounded-lg px-4 py-3 flex items-center justify-between gap-3 flex-wrap text-[12.5px]"
          style={{ background: "var(--docs-hover)" }}
        >
          <span style={{ color: "var(--docs-sub)" }}>
            برصيد $50 تشتري حوالي <b style={{ color: "var(--docs-text)" }}>{m.per50}</b> (نصية فقط)
          </span>
          <span style={{ color: "var(--docs-sub)" }}>
            الأنسب لـ: <b style={{ color: "var(--docs-text)" }}>{m.for}</b>
          </span>
        </div>
      </div>
    ))}

    <SectionTitle>مقارنة الاستهلاك برصيد $50</SectionTitle>
    <Para>
      نفس الرصيد يعطي أعداداً مختلفة جذرياً حسب المودال — هذه هي المقايضة
      الأساسية بين القوة والكمية:
    </Para>
    <VBars
      items={[
        { label: "Lite", value: 5000, display: "5,000" },
        { label: "Standard", value: 3333, display: "3,333" },
        { label: "Pro", value: 2500, display: "2,500" },
        { label: "Ultra", value: 1666, display: "1,666" },
      ]}
      unit="رسالة"
    />

    <SectionTitle>جدول المقارنة الكامل</SectionTitle>
    <DocTable
      head={["", "Lite", "Standard", "Pro", "Ultra"]}
      rows={[
        ["المضاعف", "×1", "×1.5", "×2", "×3"],
        ["تكلفة الرسالة", "$0.01", "$0.015", "$0.02", "$0.03"],
        ["تكلفة الصورة", "$0.02", "$0.03", "$0.04", "$0.06"],
        ["تكلفة الإجراء", "$0.03", "$0.045", "$0.06", "$0.09"],
        ["الرسائل بـ $50", "5,000", "3,333", "2,500", "1,666"],
        ["عمق التفكير", "أساسي", "جيد", "متقدم", "الأقصى"],
        ["Free / Trial", <Yes text="متاح" />, <Locked />, <Locked />, <Locked />],
        ["PRO", <Yes text="متاح" />, <Yes text="متاح" />, <Yes text="متاح" />, <Locked />],
        ["MAX", <Yes text="متاح" />, <Yes text="متاح" />, <Yes text="متاح" />, <Yes text="متاح" />],
      ]}
    />
    <InfoBox type="info">
      التوفر أعلاه هو الإعداد الرسمي الافتراضي. لوحة الإدارة قادرة دائماً على
      تعديل المضاعفات والأسعار — والأرقام المعروضة هنا هي القيم السارية الحالية.
    </InfoBox>

    <SectionTitle>كيف تختار؟ شجرة قرار سريعة</SectionTitle>
    <Para>
      <b style={{ color: "var(--docs-text)" }}>سيرفر ترفيهي كبير وحيوي؟</b> ابدأ
      Lite — الكم أهم من العمق والرسائل رخيصة.{" "}
      <b style={{ color: "var(--docs-text)" }}>تستخدم الوكيل في مهام إدارية
      يومية؟</b>{" "}
      Standard أو Pro — دقة التنفيذ توفر عليك تصحيحات متكررة.{" "}
      <b style={{ color: "var(--docs-text)" }}>فعاليات، محتوى، أو مجتمع تقني
      يطلب الأفضل؟</b>{" "}
      Ultra على MAX — الجودة تدفع ثمنها مرة واحدة بدل عشر محاولات.
    </Para>
    <ActionCard
      icon={Gauge}
      title="التغيير من إعدادات السيرفر"
      desc="افتح لوحة التحكم ← إعدادات السيرفر ← قسم الذكاء الاصطناعي، واختر المودال من البطاقات المرئية. المودالات المقفلة لباقتك تظهر بعلامة قفل ولا يمكن تحديدها."
    />
    <DemoSelect
      label="هكذا تبدو قائمة اختيار المودال في اللوحة — المقفل رمادي بعلامة قفل:"
      value="تلقائي (يختار Drox الأنسب)"
      options={[
        { label: "تلقائي (يختار Drox الأنسب)", selected: true },
        { label: "Lite — سريع واقتصادي", hint: "×1" },
        { label: "Standard — توازن ذكي", hint: "×1.5" },
        { label: "Pro — قوة احترافية", hint: "×2" },
        { label: "Ultra — أقصى تفكير", hint: "×3 · MAX فقط", locked: true },
      ]}
    />
    <Callout type="important" title="المودالات المقفلة لا يمكن تفعيلها">
      إذا ظهر مودال بعلامة قفل في باقتك الحالية فهو معطّل فعلياً — لا يمكن
      تحديده ولا حفظه حتى ترقّي الباقة. هذا يمنع أي حالة وسيطة يختار فيها
      السيرفر مودالاً لا يملك صلاحية استخدامه.
    </Callout>
    <InfoBox type="warn">
      عند الرجوع من باقة أعلى إلى أدنى (مثلاً من MAX إلى Free) وإذا كان مودالك
      المختار غير متاح في الباقة الجديدة، يعود السيرفر تلقائياً إلى وضع
      «تلقائي» — لن يتوقف الذكاء الاصطناعي أبداً بسبب الترقية أو الهبوط.
    </InfoBox>
    <Callout type="danger" title="لا تختار Ultra لمجرد أنه الأقوى">
      Ultra يستهلك 3 أضعاف Lite لنفس العملية بالضبط. السيرفرات التي تختاره
      دون حاجة ترى رصيدها يتبخر خلال أيام. اختر بحسب طبيعة طلباتك الفعلية —
      وابدأ بـ Standard ثم ارتقِ إذا لمحت حدود الجودة.
    </Callout>
  </div>
);

/* ── صفحة الاستخدام ─────────────────────────────────────────────── */

export const UsageContent = () => (
  <div>
    <Lead>
      صفحة الاستخدام هي عدّاد الكهرباء الخاص بسيرفرك — كل عملية ذكاء اصطناعي
      مسجّلة فيها بالتفصيل: من طلبها، بأي مودال، بكم، وبأي رصيد قبل وبعد.
    </Lead>
    <Para>
      الشفافية الكاملة مبدأ أساسي في Drox: لن تشاهد رقماً ينقص من رصيدك دون أن
      تعرف سببه. كل سطر في السجل يعرض النوع (رسالة، صورة، إجراء، صوت)،
      المستخدم الذي تسبب بالعملية، المودال المستخدم، التكلفة الدقيقة، مدة
      التنفيذ، وحالة النجاح — بالإضافة إلى الرصيد قبل العملية وبعدها.
    </Para>

    <SectionTitle>ماذا ستجد في الصفحة؟</SectionTitle>
    <GridCards
      items={[
        {
          icon: BarChart3,
          title: "ملخص اليوم",
          desc: "عدد العمليات اليوم حسب النوع، إجمالي ما خُصم من الرصيد اليوم، ومقارنة سريعة مع الأيام السابقة.",
        },
        {
          icon: Flame,
          title: "أكثر المستهلكين",
          desc: "الأعضاء الأكثر استخداماً للذكاء الاصطناعي — مفيد لفهم من يستهلك رصيد السيرفر فعلياً.",
        },
        {
          icon: Brain,
          title: "توزيع المودالات",
          desc: "أي مودال يستهلك أكثر: هل سيرفرك يعيش على Lite فعلاً أم أن Ultra يحتكر الاستخدام؟",
        },
        {
          icon: MessageSquare,
          title: "سجل العمليات",
          desc: "الجدول التفصيلي الكامل لكل عملية على حدة مع الرصيد قبل/بعد — مفتوح دائماً للمراجعة.",
        },
      ]}
    />

    <SectionTitle>لماذا هذا مهم؟</SectionTitle>
    <Para>
      أول استخدام هو إدارة الميزانية: حين ترى أن 80% من الاستهلاك يأتي من
      قناة واحدة أو بضعة أعضاء، تقدر تتخذ قرارات ذكية — مثل تقييد أمر الذكاء
      لرتب معينة، أو خفض المودال الافتراضي، أو شحن رصيد أكبر في فعالياتك.{" "}
      ثانياً هو الرصد المبكر: قفزة مفاجئة في الاستهلاك تعني غالباً سباماً أو
      استغلالاً — وتساعدك الحماية المدمجة على كشفه قبل نفاد الرصيد.
    </Para>
    <InfoBox type="tip">
      خصص يوماً في أول أسبوع لمراقبة الاستخدام يومياً، ثم اضبط مودالك وحدود التقييد على أساس أرقام حقيقية لا تخمين. معظم السيرفرات تستقر على Lite
      للمحادثة مع Pro للمهام الإدارية.
    </InfoBox>
  </div>
);
