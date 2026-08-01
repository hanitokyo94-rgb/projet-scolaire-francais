const fs = require('fs');
let code = fs.readFileSync('src/pages/Welcome/components/ImagePreview.tsx', 'utf8');
if (!code.includes('useTranslation')) {
    code = 'import { useTranslation } from "@/hooks/use-translation";\n' + code;
    code = code.replace(/const isAr = lang === "ar";/g, 'const { t } = useTranslation();\n  const isAr = lang === "ar";');
}
fs.writeFileSync('src/pages/Welcome/components/ImagePreview.tsx', code);
