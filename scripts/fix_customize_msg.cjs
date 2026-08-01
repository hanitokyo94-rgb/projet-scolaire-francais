const fs = require('fs');
let code = fs.readFileSync('src/pages/CustomizeMsg/index.tsx', 'utf8');
code = code.replace(/sectionToEmbed\(activeSection\)/g, 'sectionToEmbed(activeSection as Record<string, any>)');
code = code.replace(/applyEmbedToSection\(activeSection,/g, 'applyEmbedToSection(activeSection as Record<string, any>,');
fs.writeFileSync('src/pages/CustomizeMsg/index.tsx', code);
