import { useState, useEffect, useRef } from "react";
import { useLocation, useParams, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu, X, ChevronRight, ChevronLeft, Bot, Zap, Shield, Settings, Star,
  Users, Hash, Volume2, MessageSquare, Gift, BarChart2,
  AlertTriangle, RefreshCw, Ticket, UserCheck, Globe,
  ArrowRight, ArrowLeft, Search, CheckCircle, Crown, Sparkles, FileCode
} from "lucide-react";
import droxLogo from "./drox.png";

const ORANGE = "#E8380D";
const BG = "#F0EBE3";
const DARK = "#1A1A1A";
const DARK_CARD = "#2A2A2A";
const PEACH = "#F5C4AF";
const GRAY_CARD = "#E2DDD8";

interface DocSection {
  id: string;
  title: string;
  icon: any;
  color?: string;
}
interface DocCategory {
  label: string;
  sections: DocSection[];
}

const NAV: DocCategory[] = [
  {
    label: "البداية",
    sections: [
      { id: "intro", title: "ما هو Drox؟", icon: Sparkles },
      { id: "add-bot", title: "إضافة البوت", icon: Bot },
      { id: "first-setup", title: "الإعداد الأول", icon: Settings },
    ],
  },
  {
    label: "Drox Agent",
    sections: [
      { id: "agent-overview", title: "نظرة عامة", icon: Zap, color: ORANGE },
      { id: "channels", title: "القنوات والفئات", icon: Hash },
      { id: "roles", title: "الأدوار والصلاحيات", icon: Crown },
      { id: "members", title: "إدارة الأعضاء", icon: Users },
      { id: "messages", title: "الرسائل والإيمبدات", icon: MessageSquare },
      { id: "music", title: "الموسيقى والصوت", icon: Volume2 },
      { id: "levels", title: "نظام المستويات", icon: BarChart2 },
    ],
  },
  {
    label: "لوحة التحكم",
    sections: [
      { id: "server-setup", title: "إعدادات السيرفر", icon: Settings },
      { id: "protection", title: "نظام الحماية", icon: Shield, color: "#E53E3E" },
      { id: "welcome", title: "رسائل الترحيب", icon: Gift },
      { id: "tickets", title: "نظام التذاكر", icon: Ticket },
      { id: "autorole", title: "الأدوار التلقائية", icon: UserCheck },
      { id: "levelspage", title: "إعدادات المستويات", icon: BarChart2 },
      { id: "rollback", title: "استرجاع السيرفر", icon: RefreshCw, color: "#8B5CF6" },
    ],
  },
  {
    label: "Drox Codex",
    sections: [
      { id: "codex-overview", title: "ما هو Drox Codex؟", icon: Globe, color: ORANGE },
      { id: "codex-build", title: "بناء المشاريع", icon: Zap },
    ],
  },
  {
    label: "الاشتراكات",
    sections: [
      { id: "plans", title: "الخطط والأسعار", icon: Star, color: "#F59E0B" },
      { id: "activate-pro", title: "تفعيل PRO", icon: CheckCircle },
    ],
  },
  {
    label: "القانونية",
    sections: [
      { id: "privacy", title: "سياسة الخصوصية", icon: Shield, color: "#6366F1" },
      { id: "terms", title: "شروط الاستخدام", icon: FileCode, color: "#6366F1" },
    ],
  },
];

const ALL_SECTIONS = NAV.flatMap(c => c.sections);

function Badge({ children, color = ORANGE }: { children: string; color?: string }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
      style={{ background: `${color}18`, color }}>
      {children}
    </span>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <div className="rounded-2xl overflow-hidden my-5" style={{ background: DARK_CARD }}>
      <div className="flex items-center gap-1.5 px-4 py-2.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        {["#FF5F57","#FFBD2E","#28CA42"].map(c => <div key={c} className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />)}
      </div>
      <pre className="px-5 py-4 text-sm font-mono overflow-x-auto leading-relaxed" style={{ color: "#E2E8F0" }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function InfoBox({ type = "info", children }: { type?: "info" | "warn" | "tip"; children: any }) {
  const styles = {
    info: { bg: `${ORANGE}10`, border: `${ORANGE}30`, icon: "💡", color: ORANGE },
    warn: { bg: "#F59E0B10", border: "#F59E0B40", icon: "⚠️", color: "#F59E0B" },
    tip:  { bg: "#10B98110", border: "#10B98140", icon: "✅", color: "#10B981" },
  }[type];
  return (
    <div className="rounded-2xl p-4 my-5 flex gap-3" style={{ background: styles.bg, border: `1px solid ${styles.border}` }}>
      <span className="text-lg flex-shrink-0">{styles.icon}</span>
      <div className="text-sm leading-relaxed" style={{ color: DARK }}>{children}</div>
    </div>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="text-xl font-bold mt-10 mb-3" style={{ color: DARK, letterSpacing: "-0.5px" }}>{children}</h2>;
}

function Para({ children }: { children: any }) {
  return <p className="text-sm leading-relaxed mb-4" style={{ color: `${DARK}B0` }}>{children}</p>;
}

function ActionCard({ icon, title, desc, badge }: { icon: string; title: string; desc: string; badge?: string }) {
  return (
    <div className="rounded-2xl p-4 mb-3 flex gap-3 items-start" style={{ background: GRAY_CARD }}>
      <span className="text-2xl flex-shrink-0">{icon}</span>
      <div>
        <div className="flex items-center gap-2 mb-1">
          <p className="font-bold text-sm" style={{ color: DARK }}>{title}</p>
          {badge && <Badge>{badge}</Badge>}
        </div>
        <p className="text-xs leading-relaxed" style={{ color: `${DARK}80` }}>{desc}</p>
      </div>
    </div>
  );
}

function GridCards({ items }: { items: { icon: string; title: string; desc: string }[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-5">
      {items.map((item, i) => (
        <div key={i} className="rounded-2xl p-4" style={{ background: GRAY_CARD }}>
          <span className="text-xl">{item.icon}</span>
          <p className="font-bold text-sm mt-2 mb-1" style={{ color: DARK }}>{item.title}</p>
          <p className="text-xs leading-relaxed" style={{ color: `${DARK}80` }}>{item.desc}</p>
        </div>
      ))}
    </div>
  );
}

const CONTENT: Record<string, JSX.Element> = {
  intro: (
    <div>
      <Para>Drox هي منصة ذكاء اصطناعي متكاملة تضم منتجين رئيسيين مصممين لتسهيل إدارة سيرفرات Discord وبناء المشاريع الرقمية.</Para>
      <GridCards items={[
        { icon: "🤖", title: "Drox Agent", desc: "وكيل ذكاء اصطناعي يعيش داخل سيرفرك ويتحول كلامك إلى إجراءات فعلية فورية." },
        { icon: "⚡", title: "Drox Codex", desc: "صانع مشاريع بالذكاء الاصطناعي — مواقع ويب، بوتات Discord، أدوات Node.js." },
        { icon: "🛡️", title: "الحماية الذكية", desc: "نظام حماية متكامل يحمي سيرفرك من الإساءة والسبام والإجراءات الضارة." },
        { icon: "📊", title: "لوحة تحكم شاملة", desc: "تحكم بكل إعدادات سيرفرك من مكان واحد — مستويات، تذاكر، ترحيب، وأكثر." },
      ]} />
      <SectionTitle>لماذا Drox؟</SectionTitle>
      <Para>بدلاً من إعداد عشرة بوتات مختلفة لكل وظيفة، يجمع Drox كل شيء في مكان واحد. تكلّمه بالعربي أو الإنجليزي وينفّذ فوراً — بدون أوامر معقدة أو إعدادات يدوية.</Para>
      <InfoBox type="tip">Drox Agent يدعم الكتابة بالعربي والإنجليزي بشكل طبيعي. يمكنك الكتابة بطريقتك المعتادة وسيفهم طلبك.</InfoBox>
    </div>
  ),

  "add-bot": (
    <div>
      <Para>لإضافة Drox Agent إلى سيرفرك، اتبع هذه الخطوات البسيطة:</Para>

      <div className="rounded-2xl p-6 my-5 flex flex-col sm:flex-row items-center gap-4"
        style={{ background: DARK_CARD, color: "white" }}>
        <div className="flex-1">
          <p className="font-bold text-base mb-1">أضف Drox Agent الآن</p>
          <p className="text-sm opacity-60">اضغط الزر لإضافة البوت مباشرةً إلى سيرفر Discord الخاص بك</p>
        </div>
        <a
          href="https://discord.com/oauth2/authorize?client_id=1317358560669208607&permissions=8&integration_type=0&scope=bot"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 px-6 py-3 rounded-full font-bold text-sm transition-all hover:opacity-90"
          style={{ background: ORANGE, color: "white", textDecoration: "none" }}
        >
          إضافة البوت ←
        </a>
      </div>

      <SectionTitle>الخطوة 1: تسجيل الدخول</SectionTitle>
      <Para>توجه إلى الصفحة الرئيسية واضغط على "ابدأ مجاناً" لتسجيل الدخول بحساب Discord الخاص بك.</Para>
      <InfoBox type="warn">تأكد أنك مالك السيرفر أو لديك صلاحية <strong>Manage Server</strong> لتتمكن من إضافة البوت.</InfoBox>
      <SectionTitle>الخطوة 2: اختيار السيرفر</SectionTitle>
      <Para>بعد تسجيل الدخول، ستظهر لك قائمة بسيرفراتك. اختر السيرفر الذي تريد إضافة البوت إليه.</Para>
      <SectionTitle>الخطوة 3: إضافة البوت</SectionTitle>
      <Para>اضغط على "أضف البوت" واتبع نافذة Discord لمنح الصلاحيات اللازمة. يحتاج Drox Agent إلى صلاحية Administrator للعمل بشكل كامل.</Para>
      <InfoBox type="tip">بعد الإضافة، اكتب أي رسالة في أي قناة وسيرد البوت تلقائياً. لا تحتاج لأي إعداد مسبق!</InfoBox>
      <SectionTitle>الخطوة 4: الإعداد الأولي</SectionTitle>
      <Para>يمكنك تخصيص البوت من لوحة التحكم: لغة الرد، قناة التفاعل، وطريقة الرد على الأعضاء.</Para>
      <GridCards items={[
        { icon: "✅", title: "جاهز للعمل", desc: "البوت يعمل فور الإضافة بدون إعداد مسبق." },
        { icon: "🌐", title: "عربي وإنجليزي", desc: "يرد باللغة التي تكتب بها تلقائياً." },
        { icon: "⚙️", title: "قابل للتخصيص", desc: "خصّص اللغة وطريقة الرد من الإعدادات." },
        { icon: "🔒", title: "آمن", desc: "كل الأوامر تتطلب صلاحيات Discord المناسبة." },
      ]} />
    </div>
  ),

  "first-setup": (
    <div>
      <Para>بعد إضافة البوت، إليك كيفية ضبط إعداداته الأساسية من لوحة التحكم.</Para>
      <SectionTitle>إعدادات السيرفر الأساسية</SectionTitle>
      <ActionCard icon="🌐" title="اللغة" desc="اختر لغة رد البوت: العربية أو الإنجليزية. يمكنك التغيير في أي وقت." />
      <ActionCard icon="💬" title="طريقة الرد" desc="اختر كيف يتفاعل البوت: بالذكر (@) أو في قناة محددة أو في نفس القناة." />
      <ActionCard icon="⭐" title="الخطة" desc="الخطة المجانية تتيح المحادثة وتحليل الصور. الخطة PRO تتيح جميع الأوامر الإدارية." />
      <SectionTitle>اختبار البوت</SectionTitle>
      <Para>بعد الإعداد، اذهب إلى Discord واكتب أي طلب في القناة:</Para>
      <CodeBlock code={`أنشئ قناة اسمها "ترحيب"
أضف رول مشرف لـ @المستخدم
أرسل إيمبد في قناة الإعلانات`} />
      <InfoBox type="tip">إذا لم يرد البوت، تأكد أنه يملك صلاحيات القراءة والكتابة في القناة.</InfoBox>
    </div>
  ),

  "agent-overview": (
    <div>
      <Para>Drox Agent هو وكيل ذكاء اصطناعي متقدم مدمج في سيرفر Discord الخاص بك. بدلاً من حفظ أوامر معقدة، تكتب طلبك بشكل طبيعي وينفّذ فوراً.</Para>
      <SectionTitle>كيف يعمل؟</SectionTitle>
      <Para>عندما تكتب رسالة في Discord، يقرأها Drox ويحللها بالذكاء الاصطناعي، ثم يحوّلها إلى إجراءات حقيقية على السيرفر في ثوانٍ.</Para>
      <div className="rounded-2xl overflow-hidden my-5" style={{ background: DARK_CARD }}>
        {[
          ["أنت تكتب", "أنشئ قناة نصية اسمها عام في فئة الدردشة", "#E2E8F0"],
          ["ينفّذ فوراً", "✅ تم إنشاء قناة #عام في فئة الدردشة", "#10B981"],
        ].map(([label, text, color]) => (
          <div key={label} className="px-5 py-3.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>{label}</p>
            <p className="text-sm font-mono" style={{ color }}>{text}</p>
          </div>
        ))}
      </div>
      <SectionTitle>ما يقدر يسوّيه</SectionTitle>
      <GridCards items={[
        { icon: "📝", title: "إدارة القنوات", desc: "إنشاء، حذف، تعديل، قفل، إخفاء قنوات نصية وصوتية وفئات." },
        { icon: "👑", title: "إدارة الأدوار", desc: "إنشاء أدوار، تعديل ألوانها وصلاحياتها، إضافة وإزالة أدوار من الأعضاء." },
        { icon: "👥", title: "إدارة الأعضاء", desc: "طرد، حظر، إسكات، تحذير، تغيير الألقاب، DM الأعضاء." },
        { icon: "📢", title: "الرسائل والإعلانات", desc: "إرسال رسائل، إيمبدات، إعلانات، قواعد، عد تنازلي." },
        { icon: "🎵", title: "الموسيقى", desc: "تشغيل موسيقى من YouTube، التحكم في القائمة، ضبط الصوت." },
        { icon: "📊", title: "المستويات والنقاط", desc: "عرض الرانك، إعادة تصفير المستويات، عرض أعلى المستويات." },
        { icon: "🖼️", title: "تحليل الصور", desc: "أرسل صورة ويحللها ويصفها بالتفصيل." },
        { icon: "⚙️", title: "إعدادات السيرفر", desc: "تغيير اسم السيرفر، الأيقونة، البنر، مستوى التحقق." },
      ]} />
      <InfoBox type="info">Drox Agent يملك صلاحية Administrator كاملة ولن يسألك عن الصلاحيات. طلبك = تنفيذ فوري.</InfoBox>
    </div>
  ),

  channels: (
    <div>
      <Para>يمكن لـ Drox Agent إدارة جميع أنواع القنوات في سيرفرك بكلمة واحدة.</Para>
      <SectionTitle>إنشاء القنوات</SectionTitle>
      <ActionCard icon="📝" title="قناة نصية" desc="قل: 'أنشئ قناة نصية اسمها [الاسم]' أو 'اعمل قناة [الاسم] في فئة [الفئة]'" />
      <ActionCard icon="🔊" title="قناة صوتية" desc="قل: 'أنشئ قناة صوتية اسمها [الاسم] بحد أقصى 10 مستخدمين'" />
      <ActionCard icon="📁" title="فئة (Category)" desc="قل: 'اعمل فئة اسمها الإدارة'" />
      <ActionCard icon="🎭" title="Stage Channel" desc="قل: 'أنشئ Stage Channel اسمها فعاليات'" />
      <ActionCard icon="💬" title="Forum Channel" desc="قل: 'اعمل قناة Forum اسمها نقاشات'" />
      <SectionTitle>تعديل القنوات</SectionTitle>
      <CodeBlock code={`غيّر اسم قناة #عام إلى #دردشة-عامة
اقفل قناة #إعلانات
اخفِ قناة #خاص عن رول @الأعضاء
غيّر موضوع قناة #قواعد إلى "اقرأ القواعد قبل الكتابة"
فعّل السلو مود في #دردشة لـ 30 ثانية`} />
      <SectionTitle>حذف القنوات</SectionTitle>
      <InfoBox type="warn">أوامر الحذف وNuke تنفَّذ فوراً ولا يمكن التراجع عنها. تأكد قبل الطلب.</InfoBox>
      <CodeBlock code={`احذف قناة #قديمة
nuke قناة #سبام (تحذف وتعيد إنشاءها فارغة)`} />
    </div>
  ),

  roles: (
    <div>
      <Para>إدارة أدوار Discord كانت معقدة — مع Drox تصبح بجملة واحدة.</Para>
      <SectionTitle>إنشاء الأدوار</SectionTitle>
      <CodeBlock code={`اعمل رول اسمه "مشرف" باللون الأحمر مع صلاحية KickMembers وBanMembers
أنشئ رول VIP لون ذهبي يظهر منفصل في القائمة (hoist)
اعمل رول "بوت" قابل للذكر (mentionable)`} />
      <SectionTitle>تعديل الأدوار</SectionTitle>
      <ActionCard icon="🎨" title="تغيير اللون" desc="'غيّر لون رول @مشرف إلى أزرق'" />
      <ActionCard icon="🔑" title="تعديل الصلاحيات" desc="'أضف صلاحية ManageMessages لرول @مشرف'" />
      <ActionCard icon="📌" title="ترتيب الأدوار" desc="'رفّع رول @VIP إلى المرتبة الثانية'" />
      <SectionTitle>تعيين وإزالة الأدوار</SectionTitle>
      <CodeBlock code={`أعطِ @Ahmed رول @مشرف
أزل رول @عضو من @Mohammed
أضف رول @مرحبا لكل الأعضاء
أزل رول @قديم من الجميع`} />
      <InfoBox type="tip">يمكنك تعيين أو إزالة دور من الجميع دفعة واحدة باستخدام "من الجميع" أو "لكل الأعضاء".</InfoBox>
    </div>
  ),

  members: (
    <div>
      <Para>Drox Agent يمنحك تحكماً كاملاً في أعضاء سيرفرك.</Para>
      <SectionTitle>الإجراءات الأساسية</SectionTitle>
      <GridCards items={[
        { icon: "👢", title: "الطرد (Kick)", desc: "اطرد عضو مع أو بدون سبب. يمكنه العودة بدعوة جديدة." },
        { icon: "🔨", title: "الحظر (Ban)", desc: "احظر عضو نهائياً مع إمكانية حذف رسائله الأخيرة." },
        { icon: "⏰", title: "الإسكات (Timeout)", desc: "أسكت عضو لفترة محددة — لا يمكنه الكتابة أو التحدث." },
        { icon: "⚠️", title: "التحذير (Warn)", desc: "أرسل تحذيراً يُحفظ في السجل ويصله كـ DM أيضاً." },
      ]} />
      <CodeBlock code={`اطرد @فلان بسبب إزعاج الأعضاء
احظر @فلان لمدة 7 أيام وامسح رسائله
أسكت @فلان لـ 10 دقائق بسبب السبام
حذّر @فلان بسبب انتهاك القواعد
ارفع الحظر عن @فلان`} />
      <SectionTitle>المعلومات والإحصائيات</SectionTitle>
      <CodeBlock code={`اعرض معلومات @فلان
اعرض إحصائيات دعوات @فلان
اعرض كل تحذيرات @فلان
اشيل آخر تحذير لـ @فلان`} />
      <SectionTitle>إجراءات متقدمة</SectionTitle>
      <ActionCard icon="🎙️" title="التحكم الصوتي" desc="انقل عضو بين القنوات الصوتية، افصله، اكتم الميكروفون، أصمّ." />
      <ActionCard icon="✏️" title="تغيير اللقب" desc="غيّر لقب أي عضو أو أعِد اسمه الأصلي." />
      <ActionCard icon="📩" title="إرسال DM" desc="أرسل رسالة خاصة لأي عضو مباشرة من الوكيل." badge="PRO" />
    </div>
  ),

  messages: (
    <div>
      <Para>Drox Agent يمكنه إرسال رسائل عادية أو إيمبدات احترافية بأي تصميم تريده.</Para>
      <SectionTitle>الرسائل العادية</SectionTitle>
      <CodeBlock code={`أرسل في #إعلانات: "مرحباً بالجميع!"
امسح آخر 50 رسالة في #عام
احذف كل رسائل @فلان في #دردشة`} />
      <SectionTitle>الإيمبدات (Embeds)</SectionTitle>
      <Para>أقوى ميزة — تحكم كامل في تصميم الإيمبد:</Para>
      <CodeBlock code={`أرسل إيمبد في #إعلانات:
- العنوان: أهلاً بكم
- النص: نرحب بكم في سيرفرنا
- اللون: أزرق
- صورة: [رابط]
- فوتر: إدارة السيرفر`} />
      <GridCards items={[
        { icon: "📋", title: "القواعد", desc: "أرسل رسالة قواعد منسقة في القناة المناسبة." },
        { icon: "📢", title: "الإعلانات", desc: "إعلانات احترافية مع ذكر @everyone إذا أردت." },
        { icon: "👋", title: "رسالة ترحيب", desc: "أرسل رسالة ترحيب مخصصة لأي عضو أو في أي قناة." },
        { icon: "⏳", title: "عد تنازلي", desc: "أنشئ رسالة عد تنازلي لفعاليات أو إطلاقات." },
      ]} />
      <SectionTitle>إدارة الرسائل</SectionTitle>
      <CodeBlock code={`ثبّت الرسالة [ID] في #قواعد
ازل تثبيت كل الرسائل من #قناة
ضع ريأكشن 🔥 على الرسالة [ID]`} />
    </div>
  ),

  music: (
    <div>
      <Para>Drox Agent يمكنه تشغيل موسيقى من YouTube مباشرة في القنوات الصوتية.</Para>
      <InfoBox type="warn">يجب أن تكون في قناة صوتية حتى يعمل نظام الموسيقى.</InfoBox>
      <SectionTitle>أوامر التشغيل</SectionTitle>
      <CodeBlock code={`شغّل "Blinding Lights"
شغّل [رابط يوتيوب]
إيقاف مؤقت
استمر في التشغيل
تخطى الأغنية الحالية
وقف الموسيقى وامسح القائمة`} />
      <SectionTitle>التحكم في الصوت والقائمة</SectionTitle>
      <CodeBlock code={`اعرض قائمة التشغيل
اضبط الصوت على 80%
فعّل التكرار
انضم للقناة الصوتية
اطلع من القناة الصوتية`} />
      <GridCards items={[
        { icon: "▶️", title: "تشغيل", desc: "من YouTube أو أي رابط مباشر." },
        { icon: "⏭️", title: "التخطي", desc: "تخطى الأغنية الحالية للتالية." },
        { icon: "🔁", title: "التكرار", desc: "كرر الأغنية الحالية." },
        { icon: "🔊", title: "مستوى الصوت", desc: "من 0 إلى 100." },
      ]} />
    </div>
  ),

  levels: (
    <div>
      <Para>نظام المستويات يتيح للأعضاء كسب XP تلقائياً من الكتابة والمحادثات الصوتية.</Para>
      <SectionTitle>أوامر المستويات</SectionTitle>
      <CodeBlock code={`اعرض لفلي
اعرض رانك @فلان
اعرض أعلى 5 مستويات في السيرفر
صفّر لفل @فلان الكتابي
صفّر لفلات الجميع`} />
      <SectionTitle>نقاط الإدارة</SectionTitle>
      <Para>نظام خاص بالإداريين لتتبع أدائهم:</Para>
      <CodeBlock code={`اعرض نقاط الإدارة
أضف 10 نقاط لـ @المشرف
اطرح 5 نقاط من @المشرف
صفّر نقاط @المشرف
صفّر نقاط كل الإداريين`} />
      <InfoBox type="info">بطاقة الرانك تُعرض كصورة Canvas جميلة بألوان أبيض وأسود وبرتقالي.</InfoBox>
    </div>
  ),

  "server-setup": (
    <div>
      <Para>صفحة إعدادات السيرفر تتيح لك التحكم في الإعدادات الأساسية للبوت في سيرفرك.</Para>
      <SectionTitle>اللغة</SectionTitle>
      <Para>اختر لغة رد البوت على الأعضاء. الخيارات المتاحة: العربية والإنجليزية. يمكن تغييرها في أي وقت.</Para>
      <SectionTitle>طريقة الرد</SectionTitle>
      <GridCards items={[
        { icon: "@", title: "بالذكر (Mention)", desc: "البوت يرد فقط عندما يُذكر @Drox في الرسالة." },
        { icon: "📌", title: "قناة محددة", desc: "البوت يرد على رسائل في قناة بعينها فقط." },
        { icon: "💬", title: "نفس القناة", desc: "البوت يرد في نفس القناة التي كُتبت فيها الرسالة." },
      ]} />
      <SectionTitle>الخطة الحالية</SectionTitle>
      <ActionCard icon="🆓" title="الخطة المجانية" desc="المحادثة العامة، تحليل الصور، والأوامر الإعلامية." />
      <ActionCard icon="⭐" title="خطة PRO" desc="جميع الأوامر الإدارية الكاملة — إدارة القنوات، الأدوار، الأعضاء، وأكثر." badge="PRO" />
      <InfoBox type="tip">اضغط "الترقية إلى PRO" لرؤية تفاصيل الخطط والأسعار.</InfoBox>
    </div>
  ),

  protection: (
    <div>
      <Para>نظام الحماية الذكي يحرس سيرفرك من الإجراءات الضارة والسبام والمستخدمين المسيئين.</Para>
      <SectionTitle>تفعيل الحماية</SectionTitle>
      <Para>من صفحة الحماية في لوحة التحكم، فعّل زر "نظام الحماية" ليبدأ البوت في مراقبة السيرفر.</Para>
      <SectionTitle>قواعد الحماية</SectionTitle>
      <GridCards items={[
        { icon: "🚫", title: "مكافحة السبام", desc: "حماية تلقائية من الرسائل المتكررة والإغراق." },
        { icon: "🔗", title: "فلتر الروابط", desc: "منع إرسال روابط مشبوهة أو دعوات لسيرفرات أخرى." },
        { icon: "💣", title: "حماية الإدارة", desc: "تنبيه فوري عند محاولة أي عضو إجراء تغييرات غير مصرح بها." },
        { icon: "👤", title: "حماية الحسابات الجديدة", desc: "تقييد أو منع حسابات Discord الجديدة جداً من الدخول." },
      ]} />
      <SectionTitle>القائمة البيضاء (Whitelist)</SectionTitle>
      <Para>أضف أدواراً أو مستخدمين للقائمة البيضاء لإعفائهم من قواعد الحماية — مفيد للإداريين والبوتات الأخرى.</Para>
      <SectionTitle>الضبط التلقائي بالذكاء الاصطناعي</SectionTitle>
      <InfoBox type="tip">زر "ضبط تلقائي (AI)" يحلل سيرفرك ويضبط إعدادات الحماية المثالية تلقائياً بناءً على طبيعة مجتمعك.</InfoBox>
    </div>
  ),

  welcome: (
    <div>
      <Para>نظام الترحيب يرسل رسالة مخصصة لكل عضو جديد يدخل السيرفر.</Para>
      <SectionTitle>الإعداد الأساسي</SectionTitle>
      <ActionCard icon="📍" title="قناة الترحيب" desc="حدد القناة التي ستُرسل فيها رسائل الترحيب للأعضاء الجدد." />
      <ActionCard icon="✏️" title="نص الترحيب" desc="اكتب نص الترحيب واستخدم {user} لذكر اسم العضو و{server} لاسم السيرفر." />
      <ActionCard icon="🖼️" title="صورة الترحيب" desc="أضف صورة خلفية مخصصة لبطاقة الترحيب (متاح في PRO)." badge="PRO" />
      <SectionTitle>المتغيرات المتاحة</SectionTitle>
      <CodeBlock code={`{user}     - اسم العضو الجديد
{server}   - اسم السيرفر
{count}    - عدد الأعضاء الحالي
{mention}  - ذكر العضو (@)`} />
      <SectionTitle>أنواع الرسائل</SectionTitle>
      <GridCards items={[
        { icon: "📝", title: "رسالة نصية", desc: "رسالة بسيطة في القناة." },
        { icon: "💎", title: "إيمبد مخصص", desc: "بطاقة ترحيب احترافية بألوان وصور." },
        { icon: "🎨", title: "بطاقة Canvas", desc: "صورة ترحيب مولّدة بالذكاء الاصطناعي مع اسم العضو وصورته." },
      ]} />
    </div>
  ),

  tickets: (
    <div>
      <Para>نظام التذاكر يتيح للأعضاء فتح طلبات دعم أو استفسارات خاصة مع الإدارة.</Para>
      <SectionTitle>إعداد التذاكر</SectionTitle>
      <ActionCard icon="📁" title="فئة التذاكر" desc="حدد الفئة (Category) التي ستُنشأ فيها قنوات التذاكر." />
      <ActionCard icon="🎭" title="رول الدعم" desc="حدد الرول الذي سيتمكن من رؤية وإدارة التذاكر." />
      <ActionCard icon="📨" title="رسالة الفتح" desc="رسالة الإيمبد التي يضغط عليها الأعضاء لفتح تذكرة." />
      <SectionTitle>كيف يعمل؟</SectionTitle>
      <Para>عندما يضغط عضو على زر "افتح تذكرة"، يُنشئ البوت قناة خاصة تضم العضو وفريق الدعم. بعد حل المشكلة، يمكن إغلاق التذكرة وحذف القناة.</Para>
      <GridCards items={[
        { icon: "🔓", title: "فتح تلقائي", desc: "قناة خاصة تُنشأ فوراً عند الطلب." },
        { icon: "📝", title: "سجل التذاكر", desc: "حفظ سجل المحادثة عند الإغلاق." },
        { icon: "🔒", title: "إغلاق وحذف", desc: "أغلق التذكرة أو احذفها بزر واحد." },
        { icon: "🏷️", title: "تصنيفات", desc: "صنّف التذاكر حسب النوع (دعم، شكاوى، اقتراحات)." },
      ]} />
    </div>
  ),

  autorole: (
    <div>
      <Para>نظام الأدوار التلقائية يمنح الأعضاء الجدد أدواراً محددة فور دخولهم السيرفر.</Para>
      <SectionTitle>إعداد الأدوار التلقائية</SectionTitle>
      <Para>من صفحة الأدوار التلقائية، اختر الأدوار التي تريد منحها تلقائياً لكل عضو جديد.</Para>
      <InfoBox type="tip">يمكنك إضافة أكثر من دور تلقائي في آن واحد. مثلاً: رول "عضو" ورول "عربي" معاً.</InfoBox>
      <SectionTitle>استخدامات شائعة</SectionTitle>
      <GridCards items={[
        { icon: "👋", title: "رول العضو الجديد", desc: "أعطِ كل عضو جديد رول أساسي للوصول للقنوات العامة." },
        { icon: "🌐", title: "رول اللغة", desc: "حدد لغة التواصل الافتراضية للأعضاء الجدد." },
        { icon: "📜", title: "رول بانتظار القواعد", desc: "أعطِ رولاً محدوداً حتى يوافق على القواعد." },
        { icon: "🤖", title: "تمييز البوتات", desc: "أضف رولاً خاصاً للبوتات تلقائياً عند إضافتها." },
      ]} />
    </div>
  ),

  levelspage: (
    <div>
      <Para>صفحة إعدادات المستويات تتيح لك تخصيص نظام XP والمكافآت في سيرفرك.</Para>
      <SectionTitle>كيف يكسب الأعضاء XP؟</SectionTitle>
      <GridCards items={[
        { icon: "✍️", title: "الكتابة", desc: "كل رسالة مكتوبة تمنح XP نصياً." },
        { icon: "🎙️", title: "الصوت", desc: "الوقت في القنوات الصوتية يمنح XP صوتياً." },
        { icon: "⬆️", title: "ترقية", desc: "عند الوصول لمستوى جديد، يُعلَن في القناة المحددة." },
      ]} />
      <SectionTitle>إعدادات الإشعارات</SectionTitle>
      <ActionCard icon="📣" title="قناة الترقية" desc="حدد القناة التي تُرسل فيها إشعارات الترقية للمستويات الجديدة." />
      <ActionCard icon="🔕" title="الإشعارات الصامتة" desc="يمكن تعطيل إشعارات الترقية إذا أردت." />
      <SectionTitle>مكافآت المستويات</SectionTitle>
      <Para>يمكنك ربط الأدوار بالمستويات — عندما يصل عضو لمستوى معين يحصل تلقائياً على رول مميز.</Para>
    </div>
  ),

  rollback: (
    <div>
      <Para>نظام Rollback يحفظ حالة سيرفرك ويتيح لك العودة لها في حالة حدوث أي مشكلة أو اختراق.</Para>
      <SectionTitle>كيف يعمل؟</SectionTitle>
      <Para>قبل أي تغيير مهم، يمكنك حفظ نقطة استرجاع (Snapshot) تتضمن كل إعدادات السيرفر — القنوات والأدوار والإعدادات. إذا حدث خطأ، ارجع للحالة السابقة بضغطة زر.</Para>
      <InfoBox type="warn">الـ Rollback يعيد إنشاء البنية (القنوات والأدوار) لكن لا يمكنه استعادة الرسائل المحذوفة.</InfoBox>
      <SectionTitle>متى تستخدمه؟</SectionTitle>
      <GridCards items={[
        { icon: "🚨", title: "بعد اختراق", desc: "إذا تم اختراق حساب أدمن وتم إتلاف السيرفر، يمكن استعادته." },
        { icon: "🧪", title: "قبل التجربة", desc: "احفظ نقطة استرجاع قبل أي تغييرات كبيرة." },
        { icon: "⚡", title: "بوت مسيء", desc: "إذا سبّب بوت آخر ضرراً، يمكن التراجع فوراً." },
        { icon: "🔄", title: "إعادة البناء", desc: "أعد بناء السيرفر بنفس الهيكل بعد الحذف الخاطئ." },
      ]} />
    </div>
  ),

  "codex-overview": (
    <div>
      <Para>Drox Codex هو صانع مشاريع بالذكاء الاصطناعي — صف مشروعك ويكتب لك الكود كاملاً.</Para>
      <SectionTitle>ما يمكن بناؤه</SectionTitle>
      <GridCards items={[
        { icon: "🌐", title: "مواقع ويب", desc: "React + Vite + Tailwind — جاهزة للنشر فوراً." },
        { icon: "🤖", title: "بوتات Discord", desc: "بوت بأوامر مخصصة ومعالجة أحداث." },
        { icon: "⚙️", title: "أدوات Node.js", desc: "سكريبتات وأدوات أتمتة قوية." },
        { icon: "🎨", title: "واجهات تطبيقات", desc: "واجهات مستخدم احترافية بأي تصميم." },
      ]} />
      <SectionTitle>كيف يعمل؟</SectionTitle>
      <Para>افتح Drox Codex، صف مشروعك بكلماتك، والذكاء الاصطناعي يكتب الكود ويثبّت الحزم ويشغّل المشروع أمام عينيك في الوقت الفعلي.</Para>
      <InfoBox type="tip">يمكنك أيضاً إرسال صورة لتصميم وسيقوم Drox Codex بتحويلها إلى كود فعلي.</InfoBox>
    </div>
  ),

  "codex-build": (
    <div>
      <Para>إليك كيفية استخدام Drox Codex لبناء مشاريعك خطوة بخطوة.</Para>
      <SectionTitle>بدء مشروع جديد</SectionTitle>
      <CodeBlock code={`ابنِ لي موقع portfolio احترافي باللغة العربية
اعمل بوت Discord يرسل رسالة مرحبا لكل عضو جديد
ابني أداة تحويل العملات بـ Node.js`} />
      <SectionTitle>إدارة الملفات</SectionTitle>
      <Para>يمكنك رؤية جميع ملفات المشروع في الشريط الجانبي، تعديلها، وتشغيل الكود مباشرة.</Para>
      <GridCards items={[
        { icon: "📁", title: "مستعرض الملفات", desc: "تصفح وعدّل أي ملف في مشروعك." },
        { icon: "▶️", title: "تشغيل مباشر", desc: "شغّل المشروع وشاهد النتيجة فوراً." },
        { icon: "🔄", title: "تحديث تلقائي", desc: "التغييرات تظهر مباشرة بدون إعادة تشغيل." },
        { icon: "💾", title: "حفظ تلقائي", desc: "كل ملفاتك محفوظة وآمنة." },
      ]} />
    </div>
  ),

  plans: (
    <div>
      <Para>Drox يقدم خطتين — مجانية للبدء وPRO للاستخدام الكامل.</Para>
      <SectionTitle>المقارنة</SectionTitle>
      <div className="rounded-2xl overflow-hidden my-5" style={{ border: `1px solid ${GRAY_CARD}` }}>
        <div className="grid grid-cols-3 text-sm font-semibold p-4" style={{ background: GRAY_CARD }}>
          <span style={{ color: DARK }}>الميزة</span>
          <span className="text-center" style={{ color: DARK }}>مجاني</span>
          <span className="text-center" style={{ color: ORANGE }}>PRO ⭐</span>
        </div>
        {[
          ["المحادثة العامة", "✅", "✅"],
          ["تحليل الصور", "✅", "✅"],
          ["الأوامر الإدارية", "❌", "✅"],
          ["إنشاء القنوات والأدوار", "❌", "✅"],
          ["إدارة الأعضاء", "❌", "✅"],
          ["الموسيقى", "❌", "✅"],
          ["إرسال الإيمبدات", "❌", "✅"],
          ["نظام المستويات", "❌", "✅"],
          ["استرجاع السيرفر", "❌", "✅"],
          ["عدد الطلبات اليومية", "10", "∞ غير محدود"],
        ].map(([feat, free, pro], i) => (
          <div key={i} className="grid grid-cols-3 px-4 py-3 text-sm" style={{ borderTop: `1px solid ${GRAY_CARD}`, background: i % 2 === 0 ? "white" : `${BG}` }}>
            <span style={{ color: DARK }}>{feat}</span>
            <span className="text-center" style={{ color: free === "✅" ? "#10B981" : free === "❌" ? "#9CA3AF" : DARK }}>{free}</span>
            <span className="text-center font-semibold" style={{ color: pro === "✅" ? "#10B981" : pro === "❌" ? "#9CA3AF" : ORANGE }}>{pro}</span>
          </div>
        ))}
      </div>
    </div>
  ),

  privacy: (
    <div>
      <Para>آخر تحديث: مارس 2026</Para>
      <Para>نحن في Drox AI نحترم خصوصيتك ونلتزم بحمايتها. توضّح هذه السياسة كيفية جمع معلوماتك واستخدامها وحمايتها عند استخدامك لخدمات Drox.</Para>

      <SectionTitle>المعلومات التي نجمعها</SectionTitle>
      <GridCards items={[
        { icon: "👤", title: "معلومات الحساب", desc: "معرّف Discord الخاص بك، اسمك، وصورة ملفك الشخصي عند تسجيل الدخول." },
        { icon: "🖥️", title: "بيانات السيرفر", desc: "معرّفات السيرفرات التي تضيف إليها Drox وإعداداتها." },
        { icon: "💬", title: "محتوى المحادثات", desc: "الرسائل المرسلة إلى Drox Agent لمعالجة الطلبات وتنفيذها." },
        { icon: "📊", title: "بيانات الاستخدام", desc: "إحصائيات الاستخدام العامة لتحسين الخدمة." },
      ]} />

      <SectionTitle>كيف نستخدم معلوماتك</SectionTitle>
      <ActionCard icon="⚡" title="تقديم الخدمة" desc="نستخدم بياناتك لتشغيل Drox Agent وتنفيذ الأوامر داخل سيرفراتك." />
      <ActionCard icon="🔧" title="تحسين الخدمة" desc="نحلل أنماط الاستخدام المجهولة لتحسين جودة وأداء Drox." />
      <ActionCard icon="🔐" title="الأمان" desc="نستخدم البيانات للكشف عن أي استخدام مخالف أو محاولات اختراق." />

      <SectionTitle>مشاركة المعلومات</SectionTitle>
      <Para>لا نبيع معلوماتك الشخصية لأي طرف ثالث. قد نشارك بيانات مجهولة مجمّعة لأغراض تحليلية فقط. نستخدم خدمة Discord API وفق شروطها، وخدمات معالجة الدفع المؤمّنة.</Para>

      <SectionTitle>حذف البيانات</SectionTitle>
      <Para>يمكنك طلب حذف جميع بياناتك في أي وقت بالتواصل معنا عبر سيرفر الدعم. سيتم حذف البيانات خلال 30 يوماً من الطلب.</Para>

      <SectionTitle>التواصل</SectionTitle>
      <Para>لأي استفسارات حول سياسة الخصوصية، تواصل معنا عبر سيرفر الدعم على Discord أو عبر البريد الإلكتروني المُدرج في ملف التطبيق على Discord Developer Portal.</Para>

      <InfoBox type="info">بإضافة Drox إلى سيرفرك أو استخدامه، فأنت توافق على هذه السياسة.</InfoBox>
    </div>
  ),

  terms: (
    <div>
      <Para>آخر تحديث: مارس 2026</Para>
      <Para>باستخدامك لخدمات Drox AI، فأنت توافق على الالتزام بهذه الشروط. يُرجى قراءتها بعناية قبل البدء.</Para>

      <SectionTitle>قبول الشروط</SectionTitle>
      <Para>تنطبق هذه الشروط على جميع مستخدمي Drox — سواء كنت تستخدم الخطة المجانية أو خطة PRO. الاستمرار في استخدام الخدمة يعني قبولك لهذه الشروط.</Para>

      <SectionTitle>الاستخدام المسموح به</SectionTitle>
      <ActionCard icon="✅" title="الإدارة المشروعة" desc="استخدام Drox لإدارة سيرفرات Discord التي تملكها أو تديرها بإذن من مالكها." />
      <ActionCard icon="✅" title="بناء المشاريع" desc="استخدام Drox Codex لبناء مشاريع ومواقع وبوتات لأغراض مشروعة." />
      <ActionCard icon="✅" title="الاشتراكات" desc="الاشتراك في الخطط المدفوعة واستخدام جميع الميزات المتاحة فيها." />

      <SectionTitle>الاستخدام المحظور</SectionTitle>
      <GridCards items={[
        { icon: "🚫", title: "الإضرار بالآخرين", desc: "استخدام Drox لمضايقة، التنمر، أو إيذاء المستخدمين الآخرين." },
        { icon: "🚫", title: "انتهاك شروط Discord", desc: "أي استخدام يخالف شروط خدمة Discord." },
        { icon: "🚫", title: "النشاط الاحتيالي", desc: "التلاعب في نظام الاشتراكات أو محاولة الوصول غير المصرح به." },
        { icon: "🚫", title: "المحتوى الضار", desc: "إرسال محتوى غير قانوني أو ضار أو مسيء عبر Drox." },
      ]} />

      <SectionTitle>الاشتراكات والمدفوعات</SectionTitle>
      <Para>اشتراكات PRO تُجدَّد تلقائياً. يمكن الإلغاء في أي وقت، ويستمر الاشتراك حتى نهاية الفترة المدفوعة. لا نقدم استرداداً للأشهر الجزئية إلا في حالات استثنائية.</Para>

      <SectionTitle>إيقاف الخدمة</SectionTitle>
      <Para>نحتفظ بالحق في إيقاف أو تقييد وصول أي مستخدم ينتهك هذه الشروط دون إشعار مسبق. في حالة الإيقاف، لن يتم استرداد رسوم الاشتراك.</Para>

      <SectionTitle>تحديث الشروط</SectionTitle>
      <Para>قد نُحدّث هذه الشروط من وقت لآخر. سيتم إشعارك بأي تغييرات جوهرية عبر سيرفر الدعم أو داخل لوحة التحكم.</Para>

      <InfoBox type="tip">للتواصل بخصوص أي مسألة قانونية أو شكاوى، انضم لسيرفر دعم Drox على Discord.</InfoBox>
    </div>
  ),

  "activate-pro": (
    <div>
      <Para>تفعيل خطة PRO يمنح سيرفرك صلاحيات كاملة لجميع الأوامر الإدارية.</Para>
      <SectionTitle>خطوات التفعيل</SectionTitle>
      <div className="space-y-3 my-5">
        {[
          { n: "1", title: "افتح لوحة التحكم", desc: "سجّل الدخول وادخل على لوحة تحكم السيرفر الذي تريد ترقيته." },
          { n: "2", title: "انتقل لإعدادات السيرفر", desc: "من القائمة الجانبية، اختر 'الإعدادات' أو ServerSetup." },
          { n: "3", title: "اضغط 'الترقية إلى PRO'", desc: "ستظهر نافذة تفاصيل الخطط والأسعار." },
          { n: "4", title: "أكمل عملية الدفع", desc: "اختر الخطة المناسبة وأكمل عملية الدفع الآمنة." },
          { n: "5", title: "تفعيل فوري", desc: "الخطة تُفعّل فوراً وجميع الأوامر تصبح متاحة." },
        ].map(step => (
          <div key={step.n} className="flex gap-4 p-4 rounded-2xl" style={{ background: GRAY_CARD }}>
            <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-sm"
              style={{ background: ORANGE, color: "white" }}>
              {step.n}
            </div>
            <div>
              <p className="font-bold text-sm mb-0.5" style={{ color: DARK }}>{step.title}</p>
              <p className="text-xs" style={{ color: `${DARK}80` }}>{step.desc}</p>
            </div>
          </div>
        ))}
      </div>
      <InfoBox type="tip">الاشتراك مرتبط بالسيرفر وليس بحسابك الشخصي. يمكنك ترقية أكثر من سيرفر بحسابات منفصلة.</InfoBox>
      <SectionTitle>إلغاء الاشتراك</SectionTitle>
      <Para>يمكن إلغاء الاشتراك في أي وقت من نفس الصفحة. سيستمر الاشتراك حتى نهاية الفترة المدفوعة.</Para>
    </div>
  ),
};

export default function DocsPage() {
  const params = useParams<{ docId?: string }>();
  const [, navigate] = useLocation();
  const [activeId, setActiveId] = useState(params.docId || "intro");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [search, setSearch] = useState("");
  const contentRef = useRef<HTMLDivElement>(null);
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";
  const ForwardIcon = isAr ? ArrowLeft : ArrowRight;
  const ChevronFwd = isAr ? ChevronLeft : ChevronRight;
  const ChevronBack = isAr ? ChevronRight : ChevronLeft;

  useEffect(() => {
    const handler = () => {
      const currentLang = localStorage.getItem("ui-lang") || "en";
      setLang(currentLang);
    };
    window.addEventListener("lang-change", handler);
    return () => window.removeEventListener("lang-change", handler);
  }, []);

  useEffect(() => {
    if (params.docId) setActiveId(params.docId);
  }, [params.docId]);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  const activeSection = ALL_SECTIONS.find(s => s.id === activeId);
  const activeCategory = NAV.find(c => c.sections.some(s => s.id === activeId));

  const filteredNav = search
    ? NAV.map(cat => ({
        ...cat,
        sections: cat.sections.filter(s => s.title.includes(search)),
      })).filter(cat => cat.sections.length > 0)
    : NAV;

  function goTo(id: string) {
    setActiveId(id);
    navigate(`/docs/${id}`);
    setMobileMenuOpen(false);
    contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  const currentContent = CONTENT[activeId];

  return (
    <div dir={isAr ? "rtl" : "ltr"} style={{ background: BG, color: DARK, fontFamily: "system-ui, -apple-system, sans-serif" }} className="min-h-screen flex flex-col">

      {/* ── Navbar ── */}
      <header
        className="sticky top-0 z-50 transition-all duration-300"
        style={{
          background: scrolled ? "rgba(240,235,227,0.95)" : BG,
          backdropFilter: scrolled ? "blur(16px)" : "none",
          borderBottom: `1px solid ${scrolled ? "rgba(0,0,0,0.07)" : "rgba(0,0,0,0.05)"}`,
        }}
      >
        <div className="max-w-7xl mx-auto px-5 h-14 flex items-center gap-4">
          <Link href="/">
            <div className="flex items-center gap-2.5 cursor-pointer">
              <img src={droxLogo} className="w-7 h-7" alt="Drox" />
              <span className="font-bold text-base tracking-tight hidden sm:block" style={{ color: DARK }}>drox</span>
            </div>
          </Link>
          <div className="w-px h-4 mx-1" style={{ background: "rgba(0,0,0,0.12)" }} />
          <span className="font-semibold text-sm" style={{ color: `${DARK}60` }}>Docs</span>

          <div className="flex-1" />

          <div className="hidden md:flex items-center gap-2 rounded-full px-3 py-2"
            style={{ background: "rgba(0,0,0,0.06)", border: "1px solid rgba(0,0,0,0.08)" }}>
            <Search className="w-3.5 h-3.5" style={{ color: `${DARK}50` }} />
            <input
              placeholder={isAr ? "ابحث في المستندات..." : "Search docs..."}
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="bg-transparent text-sm outline-none w-44"
              style={{ color: DARK }}
            />
          </div>

          <Link href="/">
            <button className="hidden sm:flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-all hover:opacity-90"
              style={{ background: ORANGE, color: "white" }}>
              ابدأ مجاناً
              <ForwardIcon className="w-3.5 h-3.5" />
            </button>
          </Link>

          <button
            onClick={() => setMobileMenuOpen(v => !v)}
            className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center"
            style={{ background: mobileMenuOpen ? DARK : "rgba(0,0,0,0.07)", color: mobileMenuOpen ? "white" : DARK }}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <div className="flex flex-1 max-w-7xl mx-auto w-full">

        {/* ── Sidebar Desktop ── */}
        <aside className="hidden lg:block w-64 flex-shrink-0 sticky top-14 h-[calc(100vh-56px)] overflow-y-auto py-8 px-4"
          style={{ borderRight: "1px solid rgba(0,0,0,0.06)" }}>
          <div className="space-y-6">
            {filteredNav.map(cat => (
              <div key={cat.label}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-2 px-2" style={{ color: `${DARK}40` }}>
                  {cat.label}
                </p>
                <div className="space-y-0.5">
                  {cat.sections.map(section => {
                    const Icon = section.icon;
                    const isActive = activeId === section.id;
                    return (
                      <button
                        key={section.id}
                        onClick={() => goTo(section.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-all ${isAr ? "text-right" : "text-left"}`}
                        style={{
                          background: isActive ? ORANGE : "transparent",
                          color: isActive ? "white" : `${DARK}80`,
                          fontWeight: isActive ? 600 : 400,
                        }}
                      >
                        <Icon className="w-3.5 h-3.5 flex-shrink-0" style={{ color: isActive ? "white" : (section.color || `${DARK}50`) }} />
                        {section.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* ── Mobile Menu ── */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 top-14 z-40 lg:hidden overflow-y-auto py-6 px-4"
              style={{ background: BG }}
            >
              <div className="mb-4 flex items-center gap-2 rounded-full px-3 py-2"
                style={{ background: "rgba(0,0,0,0.06)", border: "1px solid rgba(0,0,0,0.08)" }}>
                <Search className="w-3.5 h-3.5" style={{ color: `${DARK}50` }} />
                <input
                  placeholder={isAr ? "ابحث..." : "Search..."}
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="bg-transparent text-sm outline-none flex-1"
                  style={{ color: DARK }}
                />
              </div>
              {filteredNav.map(cat => (
                <div key={cat.label} className="mb-5">
                  <p className="text-[10px] font-bold uppercase tracking-widest mb-2 px-2" style={{ color: `${DARK}40` }}>
                    {cat.label}
                  </p>
                  {cat.sections.map(section => {
                    const Icon = section.icon;
                    const isActive = activeId === section.id;
                    return (
                      <button
                        key={section.id}
                        onClick={() => goTo(section.id)}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm mb-1 transition-all"
                        style={{
                          background: isActive ? ORANGE : "rgba(0,0,0,0.04)",
                          color: isActive ? "white" : DARK,
                          fontWeight: isActive ? 600 : 400,
                        }}
                      >
                        <Icon className="w-4 h-4 flex-shrink-0" style={{ color: isActive ? "white" : (section.color || `${DARK}60`) }} />
                        {section.title}
                      </button>
                    );
                  })}
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Content ── */}
        <main ref={contentRef} className="flex-1 min-w-0 py-10 px-6 lg:px-12 max-w-3xl">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-xs mb-8" style={{ color: `${DARK}50` }}>
            <Link href="/docs" onClick={() => goTo("intro")}>
              <span className="hover:opacity-100 cursor-pointer transition-opacity">Docs</span>
            </Link>
            <ChevronFwd className="w-3 h-3" />
            <span style={{ color: `${DARK}60` }}>{activeCategory?.label}</span>
            <ChevronFwd className="w-3 h-3" />
            <span style={{ color: DARK, fontWeight: 600 }}>{activeSection?.title}</span>
          </div>

          {/* Page header */}
          <div className="mb-10 pb-8" style={{ borderBottom: "1px solid rgba(0,0,0,0.07)" }}>
            <div className="flex items-center gap-3 mb-3">
              {activeSection && (
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: `${activeSection.color || ORANGE}15` }}>
                  <activeSection.icon className="w-5 h-5" style={{ color: activeSection.color || ORANGE }} />
                </div>
              )}
              <h1 className="text-3xl font-bold" style={{ letterSpacing: "-1px", color: DARK }}>
                {activeSection?.title}
              </h1>
            </div>
          </div>

          {/* Content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              {currentContent || (
                <Para>هذا المستند قيد الإعداد. تحقق مرة أخرى قريباً.</Para>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Navigation between sections */}
          <div className="flex justify-between gap-4 mt-16 pt-8" style={{ borderTop: "1px solid rgba(0,0,0,0.07)" }}>
            {(() => {
              const idx = ALL_SECTIONS.findIndex(s => s.id === activeId);
              const prev = ALL_SECTIONS[idx - 1];
              const next = ALL_SECTIONS[idx + 1];
              return (
                <>
                  {prev ? (
                    <button onClick={() => goTo(prev.id)}
                      className="flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-medium transition-all hover:opacity-90"
                      style={{ background: GRAY_CARD, color: DARK }}>
                      <ChevronBack className="w-4 h-4" />
                      {prev.title}
                    </button>
                  ) : <div />}
                  {next && (
                    <button onClick={() => goTo(next.id)}
                      className="flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-medium transition-all hover:opacity-90"
                      style={{ background: ORANGE, color: "white" }}>
                      {next.title}
                      <ChevronFwd className="w-4 h-4" />
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        </main>
      </div>
    </div>
  );
}
