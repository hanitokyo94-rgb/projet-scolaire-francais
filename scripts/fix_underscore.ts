import * as fs from "fs";
import * as path from "path";

function walkDir(dir: string, callback: (path: string) => void) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    if (isDirectory) {
      walkDir(dirPath, callback);
    } else {
      if (dirPath.endsWith(".ts") || dirPath.endsWith(".tsx")) {
        callback(dirPath);
      }
    }
  });
}

walkDir("client/src", (filepath) => {
  let content = fs.readFileSync(filepath, "utf8");
  if (content.includes("_(")) {
    // using regex to replace word boundary _( to t(
    const newContent = content.replace(/\b_\(/g, "t(");
    fs.writeFileSync(filepath, newContent, "utf8");
    console.log("Fixed", filepath);
  }
});
