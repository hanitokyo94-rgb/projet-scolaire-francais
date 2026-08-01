const fs = require('fs');
let code = fs.readFileSync('src/pages/scheduler/components/TaskEditor.tsx', 'utf8');
code = code.replace(/const \[t, setT\]/g, 'const [taskState, setT]');
code = code.replace(/t\.schedule/g, 'taskState.schedule');
code = code.replace(/t\.id/g, 'taskState.id');
code = code.replace(/t\.name/g, 'taskState.name');
code = code.replace(/t\.kind/g, 'taskState.kind');
code = code.replace(/t\.action/g, 'taskState.action');
code = code.replace(/t\.params/g, 'taskState.params');
code = code.replace(/t\.prompt/g, 'taskState.prompt');
code = code.replace(/t\.enabled/g, 'taskState.enabled');
code = code.replace(/\(t\)/g, '(taskState)');
if (!code.includes('useTranslation')) {
    code = 'import { useTranslation } from "@/hooks/use-translation";\n' + code;
    code = code.replace(/const \[taskState, setT\] = useState<Task>\(task\);/, 'const { t } = useTranslation();\n  const [taskState, setT] = useState<Task>(task);');
}
fs.writeFileSync('src/pages/scheduler/components/TaskEditor.tsx', code);
