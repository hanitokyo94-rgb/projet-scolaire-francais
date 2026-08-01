import { Project, SyntaxKind, ObjectBindingPattern, CallExpression } from "ts-morph";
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
  const clean = enStr.replace(/[^a-zA-Z0-9 ]/g, "").trim();
  if (!clean) return `key_${keyCounter++}`;
  
  const words = clean.split(/\s+/).slice(0, 4);
  const key = words.join("_").toLowerCase();
  
  let finalKey = key;
  let suffix = 1;
  while (enDict[finalKey] && enDict[finalKey] !== enStr) {
    finalKey = `${key}_${suffix}`;
    suffix++;
  }
  return finalKey;
}

const files = project.getSourceFiles();
const manualFiles = new Set<string>();

files.forEach(file => {
  let hasChanges = false;
  
  // 1. Rename `_` to `t` in destructured useTranslation() calls
  const callExprs = file.getDescendantsOfKind(SyntaxKind.CallExpression);
  callExprs.forEach(call => {
    if (call.getExpression().getText() === "useTranslation") {
      const varDecl = call.getFirstAncestorByKind(SyntaxKind.VariableDeclaration);
      if (varDecl) {
        const nameNode = varDecl.getNameNode();
        if (nameNode.getKind() === SyntaxKind.ObjectBindingPattern) {
          const bindingPattern = nameNode as import("ts-morph").ObjectBindingPattern;
          const underscoreElement = bindingPattern.getElements().find(e => e.getName() === "_");
          if (underscoreElement) {
            // ts-morph rename will update all usages in this scope
            underscoreElement.getNameNode().replaceWithText("t");
            hasChanges = true;
          }
        }
      }
    }
  });
  
  // 2. Extract translations for `t` (formerly `_`)
  // Re-fetch call expressions since we may have modified the AST
  const updatedCallExprs = file.getDescendantsOfKind(SyntaxKind.CallExpression);
  
  updatedCallExprs.forEach(call => {
    const expr = call.getExpression();
    if (expr.getKind() === SyntaxKind.Identifier && expr.getText() === "t") {
      const args = call.getArguments();
      if (args.length >= 1) {
        // If any argument is a template literal or contains variables, skip and mark for manual
        const hasTemplate = args.some(arg => 
          arg.getKind() === SyntaxKind.TemplateExpression || 
          arg.getKind() === SyntaxKind.Identifier ||
          arg.getKind() === SyntaxKind.BinaryExpression ||
          arg.getKind() === SyntaxKind.ConditionalExpression
        );
        
        if (hasTemplate) {
          manualFiles.add(file.getFilePath());
          return;
        }

        const extractStr = (arg: any) => {
          if (arg.getKind() === SyntaxKind.StringLiteral || arg.getKind() === SyntaxKind.NoSubstitutionTemplateLiteral) {
            return arg.getLiteralText();
          }
          const text = arg.getText();
          if (text.startsWith("'") || text.startsWith('"') || text.startsWith("`")) {
            return text.substring(1, text.length - 1);
          }
          return text;
        };

        const arStr = extractStr(args[0]);
        const enStr = args.length >= 2 ? extractStr(args[1]) : arStr;
        const frStr = args.length >= 3 ? extractStr(args[2]) : enStr;
        
        const key = generateKey(enStr);
        
        arDict[key] = arStr;
        enDict[key] = enStr;
        frDict[key] = frStr;
        
        // Remove old args and add the key
        call.replaceWithText(`t("${key}")`);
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
console.log("Files requiring manual interpolation replacement:", Array.from(manualFiles));
