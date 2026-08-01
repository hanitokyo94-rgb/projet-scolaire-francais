const fs = require('fs');
const path = require('path');
const glob = require('glob');

const files = glob.sync('d:/Malek-3mk/proj/dorx/client/src/**/*.tsx');

files.forEach(f => {
  let c = fs.readFileSync(f, 'utf8');
  let orig = c;
  
  // Replace import { ... SectionCard ... } from "@/components/dashboard";
  c = c.replace(/import\s+\{\s*([^}]*?)SectionCard([^}]*?)\s*\}\s+from\s+["']@\/components\/dashboard["'];?/g, (match, p1, p2) => {
    let restTokens = [p1, p2].join(',').split(',').map(s => s.trim()).filter(Boolean);
    let res = `import { SectionCard } from "@/components/ui/section-card";\n`;
    if (restTokens.length > 0) {
      res += `import { ${restTokens.join(', ')} } from "@/components/dashboard";`;
    }
    return res;
  });

  // Also catch import { SectionCard } from "./dashboard"; or similar if needed.
  
  if (orig !== c) {
    fs.writeFileSync(f, c);
    console.log('Updated ' + f);
  }
});
