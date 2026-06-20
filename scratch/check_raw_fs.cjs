const fs = require('fs');
const path = require('path');
function walk(dir) {
  fs.readdirSync(dir).forEach(f => {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) {
      if (f !== 'node_modules') walk(p);
    } else if (f.endsWith('.js')) {
      const code = fs.readFileSync(p, 'utf8');
      if (code.includes('fs.read') || code.includes('fs.write')) {
        const lines = code.split('\n');
        lines.forEach((line, idx) => {
          if ((line.includes('readFile') || line.includes('writeFile')) && !line.includes('path.join') && !line.includes('__dirname')) {
            console.log(`${p}:${idx+1} : ${line.trim()}`);
          }
        });
      }
    }
  });
}
walk('discord_bot');
