import { Project, SyntaxKind } from "ts-morph";

const project = new Project({
  tsConfigFilePath: "tsconfig.json",
});

const sourceFiles = project.getSourceFiles();

console.log(`Found ${sourceFiles.length} source files.`);

for (const sourceFile of sourceFiles) {
  let changed = false;

  const jsxAttributes = sourceFile.getDescendantsOfKind(SyntaxKind.JsxAttribute);
  for (const attr of jsxAttributes) {
    if (attr.getNameNode().getText() === "_") {
      attr.remove();
      changed = true;
    }
  }

  const params = sourceFile.getDescendantsOfKind(SyntaxKind.Parameter);
  for (const param of params) {
    if (param.getName() === "t") {
      const parent = param.getParent();
      if (
        parent.getKind() === SyntaxKind.ArrowFunction ||
        parent.getKind() === SyntaxKind.FunctionExpression
      ) {
        param.rename("item");
        changed = true;
      }
    }
  }

  const varDecls = sourceFile.getDescendantsOfKind(SyntaxKind.VariableDeclaration);
  for (const varDecl of varDecls) {
    if (varDecl.getName() === "_") {
      const statement = varDecl.getFirstAncestorByKind(SyntaxKind.VariableStatement);
      if (statement) {
        statement.remove();
        changed = true;
      }
    }
  }

  if (changed) {
    sourceFile.saveSync();
  }
}
