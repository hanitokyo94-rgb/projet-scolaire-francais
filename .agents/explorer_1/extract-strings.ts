import { Project, SyntaxKind, CallExpression } from "ts-morph";
import * as fs from "fs";
import * as path from "path";

const project = new Project();
project.addSourceFilesAtPaths("client/src/**/*.tsx");
project.addSourceFilesAtPaths("client/src/**/*.ts");

const enDict: Record<string, string> = {};
const arDict: Record<string, string> = {};
const frDict: Record<string, string> = {};

let keyCounter = 1;

function generateKey(enStr: string) {
  // A simple strategy: create a camelCase or snake_case key from English text, 
  // or fallback to a hash/counter if it's too long or has variables.
  const clean = enStr.replace(/[^a-zA-Z0-9 ]/g, "").trim();
  if (!clean) return `key_${keyCounter++}`;
  
  const words = clean.split(/\s+/).slice(0, 4);
  const key = words.join("_").toLowerCase();
  
  // Handle duplicates
  let finalKey = key;
  let suffix = 1;
  while (enDict[finalKey] && enDict[finalKey] !== enStr) {
    finalKey = `${key}_${suffix}`;
    suffix++;
  }
  return finalKey;
}

const files = project.getSourceFiles();

files.forEach(file => {
  let hasChanges = false;
  
  // Find all call expressions
  const calls = file.getDescendantsOfKind(SyntaxKind.CallExpression);
  
  calls.forEach(call => {
    const expr = call.getExpression();
    // We are looking for calls to `_`
    if (expr.getKind() === SyntaxKind.Identifier && expr.getText() === "_") {
      const args = call.getArguments();
      
      // Need at least one argument. _("ar", "en", "fr")
      if (args.length >= 1) {
        let arStr = "";
        let enStr = "";
        let frStr = "";
        
        // Helper to extract text from an argument (StringLiteral, NoSubstitutionTemplateLiteral)
        const extractStr = (arg: any) => {
          if (arg.getKind() === SyntaxKind.StringLiteral || arg.getKind() === SyntaxKind.NoSubstitutionTemplateLiteral) {
            return arg.getLiteralText();
          }
          // If it has expressions (e.g. `Hello ${name}`), it's more complex, we can leave it as is or handle it.
          // For simplicity, we can get the raw text and strip quotes/backticks.
          const text = arg.getText();
          if (text.startsWith("'") || text.startsWith('"') || text.startsWith("`")) {
            return text.substring(1, text.length - 1);
          }
          return text;
        };

        arStr = extractStr(args[0]);
        if (args.length >= 2) enStr = extractStr(args[1]);
        else enStr = arStr; // Fallback
        
        if (args.length >= 3) frStr = extractStr(args[2]);
        else frStr = enStr; // Fallback
        
        const key = generateKey(enStr || arStr);
        
        arDict[key] = arStr;
        enDict[key] = enStr;
        frDict[key] = frStr;
        
        // Replace the arguments with just the key
        call.replaceWithText(`_("${key}")`);
        hasChanges = true;
      }
    }
  });

  if (hasChanges) {
    file.saveSync();
  }
});

fs.mkdirSync("client/src/locales", { recursive: true });
fs.writeFileSync("client/src/locales/en.json", JSON.stringify(enDict, null, 2), "utf-8");
fs.writeFileSync("client/src/locales/ar.json", JSON.stringify(arDict, null, 2), "utf-8");
fs.writeFileSync("client/src/locales/fr.json", JSON.stringify(frDict, null, 2), "utf-8");

console.log("Extraction complete.");
