const fs = require('fs');
let code = fs.readFileSync('src/pages/Applications/index.tsx', 'utf8');
code = code.replace(/, SectionCard /, ' ');
fs.writeFileSync('src/pages/Applications/index.tsx', code);
