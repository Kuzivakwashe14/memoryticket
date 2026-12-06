import { statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = path.join(projectRoot, 'src');

function isFile(filePath) {
  try {
    return statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function resolveTsFile(candidatePath) {
  if (isFile(candidatePath)) {
    return pathToFileURL(candidatePath).href;
  }
  for (const ext of ['.ts', '.tsx', '.mts', '.mjs', '.js']) {
    const withExt = `${candidatePath}${ext}`;
    if (isFile(withExt)) {
      return pathToFileURL(withExt).href;
    }
  }
  for (const indexName of ['index.ts', 'index.tsx', 'index.js']) {
    const indexPath = path.join(candidatePath, indexName);
    if (isFile(indexPath)) {
      return pathToFileURL(indexPath).href;
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const mapped = path.join(srcRoot, specifier.slice(2));
      const resolvedUrl = resolveTsFile(mapped);
      if (resolvedUrl) {
        return { url: resolvedUrl, shortCircuit: true };
      }
    }

    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
      const parentPath = fileURLToPath(context.parentURL);
      // Only rewrite extensionless relative imports inside our own src/ and tests/
      if (parentPath.startsWith(projectRoot) && !parentPath.includes(`${path.sep}node_modules${path.sep}`)) {
        const candidate = path.resolve(path.dirname(parentPath), specifier);
        const resolvedUrl = resolveTsFile(candidate);
        if (resolvedUrl) {
          return { url: resolvedUrl, shortCircuit: true };
        }
      }
    }

    return nextResolve(specifier, context);
  },
});
