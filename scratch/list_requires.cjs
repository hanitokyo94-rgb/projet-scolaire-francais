const fs = require('fs');
const path = require('path');
const requires = new Set();
function walk(dir) {
  fs.readdirSync(dir).forEach(f => {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) {
      if (f !== 'node_modules') walk(p);
    } else if (f.endsWith('.js')) {
      const code = fs.readFileSync(p, 'utf8');
      const matches = code.matchAll(/require\(['"]([^'"]+)['"]\)/g);
      for (const m of matches) {
        const req = m[1];
        if (!req.startsWith('.')) requires.add(req);
      }
    }
  });
}
walk('discord_bot');
console.log(Array.from(requires));
