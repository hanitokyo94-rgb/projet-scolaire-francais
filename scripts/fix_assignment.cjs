const fs = require('fs');
let code = fs.readFileSync('src/pages/Permissions/components/AssignmentList.tsx', 'utf8');
code = code.replace(/import \{([^}]+)\} from "lucide-react";/, (match, p1) => {
    if (!p1.includes('X,')) return `import { X, ${p1} } from "lucide-react";`;
    return match;
});
if (!code.includes('import { X,')) {
    code = 'import { X } from "lucide-react";\n' + code;
}
fs.writeFileSync('src/pages/Permissions/components/AssignmentList.tsx', code);
