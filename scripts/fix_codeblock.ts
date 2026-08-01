import * as fs from "fs";
import * as path from "path";

function walkDir(dir: string, callback: (path: string) => void) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    if (fs.statSync(dirPath).isDirectory()) {
      walkDir(dirPath, callback);
    } else if (dirPath.endsWith(".tsx")) {
      callback(dirPath);
    }
  });
}

walkDir("client/src/pages/Docs", (filepath) => {
  let content = fs.readFileSync(filepath, "utf8");
  if (content.includes("code={\\`")) {
    content = content.replace(/code=\{\\`/g, "code={`");
    content = content.replace(/\\`\}/g, "`}");
    fs.writeFileSync(filepath, content, "utf8");
    console.log("Fixed", filepath);
  }
});
