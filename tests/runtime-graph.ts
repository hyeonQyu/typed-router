import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import ts from 'typescript';

/** Whether a module opens with a `'use client'` directive. */
const isClientModule = (source: ts.SourceFile): boolean => {
  const [first] = source.statements;
  return (
    first !== undefined && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === 'use client'
  );
};

/** Whether an import or export declaration loads nothing at runtime, because every name in it is a type. */
const isTypeOnly = (statement: ts.ImportDeclaration | ts.ExportDeclaration): boolean =>
  ts.isImportDeclaration(statement)
    ? statement.importClause?.isTypeOnly === true ||
      (statement.importClause !== undefined &&
        !statement.importClause.name &&
        statement.importClause.namedBindings !== undefined &&
        ts.isNamedImports(statement.importClause.namedBindings) &&
        statement.importClause.namedBindings.elements.every((element) => element.isTypeOnly))
    : statement.isTypeOnly ||
      (statement.exportClause !== undefined &&
        ts.isNamedExports(statement.exportClause) &&
        statement.exportClause.elements.every((element) => element.isTypeOnly));

/**
 * Every module an entry loads at runtime, and the bare specifiers they import.
 * Type-only imports are skipped, because they are erased and load nothing.
 *
 * With `stopAtClientBoundary`, a `'use client'` module is neither listed nor followed —
 * what is left is the half of the graph a server component evaluates.
 */
export const runtimeGraph = (entry: string, { stopAtClientBoundary = false } = {}) => {
  const seen = new Set<string>();
  const files: string[] = [];
  const specifiers = new Set<string>();

  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);

    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
    if (stopAtClientBoundary && isClientModule(source)) return;
    files.push(file);

    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
      if (!statement.moduleSpecifier || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      if (isTypeOnly(statement)) continue;

      const specifier = statement.moduleSpecifier.text;
      if (!specifier.startsWith('.')) {
        specifiers.add(specifier);
        continue;
      }

      const base = resolve(dirname(file), specifier);
      const found = [`${base}.ts`, `${base}.tsx`, resolve(base, 'index.ts')].find((candidate) => existsSync(candidate));
      if (found) visit(found);
    }
  };

  visit(entry);
  return { files, specifiers: [...specifiers] };
};
