const fs = require('fs');
let code1 = fs.readFileSync('src/pages/tickets/TicketList.tsx', 'utf8');
code1 = code1.replace(/_\("إحصائيات", "Overview", "Statistiques"\)/g, 't("overview")');
code1 = code1.replace(/_\("إنشاء لوحة", "New Panel", "Nouveau Panel"\)/g, 't("new_panel")');
code1 = code1.replace(/_\("لم يتم إنشاء لوحات بعد\.", "No panels created yet\.", "Aucun panel créé pour le moment\."\)/g, 't("no_panels_created_yet")');
code1 = code1.replace(/_\("خيارات", "options", "options"\)/g, 't("options")');
code1 = code1.replace(/_\("عرض", "View", "Voir"\)/g, 't("view")');
code1 = code1.replace(/_\("تعديل", "Edit", "Modifier"\)/g, 't("edit")');
code1 = code1.replace(/const _ = \(ar: string, en: string, fr: string\) => \{[\s\S]*?\};/, '');
if (!code1.includes('useTranslation')) {
    code1 = 'import { useTranslation } from "@/hooks/use-translation";\n' + code1;
    code1 = code1.replace(/export default function TicketList\(\{[\s\S]*?\}: TicketListProps\) \{/, 'export default function TicketList({\n  lang, colors, panels, isMaxActive, subColor, cardStyle,\n  onNewPanel, onEditPanel, onDeletePanel, onViewOverview, readOnly = false,\n}: TicketListProps) {\n  const { t } = useTranslation();');
}
fs.writeFileSync('src/pages/tickets/TicketList.tsx', code1);

let code2 = fs.readFileSync('src/pages/tickets/TicketOverview.tsx', 'utf8');
code2 = code2.replace(/_\("نظرة عامة", "Overview", "Aperçu"\)/g, 't("overview")');
code2 = code2.replace(/_\("التذاكر المفتوحة", "Open Tickets", "Tickets Ouverts"\)/g, 't("open_tickets")');
code2 = code2.replace(/_\("اللوحات", "Panels", "Panels"\)/g, 't("panels")');
code2 = code2.replace(/_\("أداء فريق الدعم", "Support Team Performance", "Performance de l'Équipe de Support"\)/g, 't("support_team_performance")');
code2 = code2.replace(/_\("النقاط المكتسبة من استلام التذاكر", "Points earned from claiming tickets", "Points gagnés en récupérant des tickets"\)/g, 't("points_earned_from_claiming")');
code2 = code2.replace(/_\("أكثر فريق دعم استلاماً", "Top Support Staff", "Meilleur Personnel de Support"\)/g, 't("top_support_staff")');
code2 = code2.replace(/_\("لا يوجد بيانات نقاط بعد", "No points data yet", "Aucune donnée de points pour le moment"\)/g, 't("no_points_data_yet")');
code2 = code2.replace(/const _ = \(ar: string, en: string, fr: string\) => \{[\s\S]*?\};/, '');
if (!code2.includes('useTranslation')) {
    code2 = 'import { useTranslation } from "@/hooks/use-translation";\n' + code2;
    code2 = code2.replace(/export default function TicketOverview\(\{ lang, colors, stats, loadingStats, onBack \}: TicketOverviewProps\) \{/, 'export default function TicketOverview({ lang, colors, stats, loadingStats, onBack }: TicketOverviewProps) {\n  const { t } = useTranslation();');
}
fs.writeFileSync('src/pages/tickets/TicketOverview.tsx', code2);
