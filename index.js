#!/usr/bin/env node
const fs = require('fs/promises');
const path = require('path');

const SUPPORTED_EXTENSIONS = new Set([
  '.js', '.ts', '.jsx', '.tsx', '.py', '.go', '.rs', '.java',
  '.md', '.json', '.yaml', '.yml', '.toml'
]);
const MAX_FILES = 60;
const MAX_DEPTH = 5;
const MAX_READ_CHARS = 2000;
const IGNORED_PATHS = ['node_modules', '.git', '.git/dist'];
const DEFAULT_PROVIDER = 'openai';
const REQUIRED_SECTIONS = [
  'Project Overview',
  'Architecture',
  'Development Setup',
  'Code Style & Conventions',
  'Key Files',
  'Testing',
  'Agent Instructions',
  'Out of Scope'
];
const FOOTER = `\nGenerated with [agents-md-generator](https://github.com/Pnda90/agents-md-generator) — part of the [AgentiPRO](https://github.com/Pnda90/AgentiPRO) ecosystem.`;

function parseArgs(args) {
  const flags = new Set();
  const positional = [];
  for (const arg of args) {
    if (arg.startsWith('--')) {
      flags.add(arg);
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}

function showHelp() {
  console.log(`agents-md-generator

Usage:
  node index.js [path]            Generate AGENTS.md in the target folder
  node index.js [path] --audit    Audit existing AGENTS.md file
  node index.js [path] --update   Update existing AGENTS.md with repository changes
  node index.js --help            Show this help message

Environment variables:
  OPENAI_API_KEY     API key for OpenAI GPT-4o provider
  ANTHROPIC_API_KEY  API key for Anthropic Claude provider
  AGENTS_PROVIDER    openai or anthropic (default: openai)

Examples:
  node index.js .
  node index.js . --audit
  node index.js . --update
  AGENTS_PROVIDER=anthropic ANTHROPIC_API_KEY=xxx node index.js .
`);
}

async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function scanRepo(rootPath, depth = 0, files = [], visited = new Set()) {
  if (depth > MAX_DEPTH || files.length >= MAX_FILES) {
    return files;
  }

  let entries;
  try {
    entries = await fs.readdir(rootPath, { withFileTypes: true });
  } catch (err) {
    console.error('❌ Error scanning folder:', rootPath);
    throw err;
  }

  for (const entry of entries) {
    if (files.length >= MAX_FILES) break;

    const entryPath = path.join(rootPath, entry.name);
    const normalized = path.relative(process.cwd(), entryPath).split(path.sep).join('/');

    if (IGNORED_PATHS.some(ignore => normalized === ignore || normalized.startsWith(`${ignore}/`) || normalized.includes(`${ignore}/`))) {
      continue;
    }

    if (entry.isDirectory()) {
      if (visited.has(entryPath)) continue;
      visited.add(entryPath);
      await scanRepo(entryPath, depth + 1, files, visited);
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) continue;

    files.push(entryPath);
  }

  return files;
}

async function buildProjectSnapshot(rootPath, filePaths) {
  const snapshot = [];

  for (const filePath of filePaths) {
    if (snapshot.length >= MAX_FILES) break;
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      snapshot.push({
        relativePath: path.relative(rootPath, filePath).split(path.sep).join('/'),
        extension: path.extname(filePath),
        content: raw.slice(0, MAX_READ_CHARS)
      });
    } catch (err) {
      console.warn(`⚠️ Cannot read file ${filePath}: ${err.message}`);
    }
  }

  return snapshot;
}

function buildPrompt(projectName, snapshot, monorepoNote) {
  const fileSummaries = snapshot.map((file, index) => {
    return `---\nFile #${index + 1}: ${file.relativePath}\nExtension: ${file.extension}\nContent Preview:\n${file.content}\n`;
  }).join('\n');

  const note = monorepoNote ? `\n${monorepoNote}\n` : '';
  return `You are a professional AI assistant that generates a complete AGENTS.md for a GitHub repository.

Project name: ${projectName}

Use the project snapshot below to produce a markdown file with these mandatory sections:
1. Project Overview (3-5 lines about the project and stack)
2. Architecture (folder structure and role of each directory)
3. Development Setup (installation and local run commands)
4. Code Style & Conventions (naming, formatting, patterns)
5. Key Files (list important files with description)
6. Testing (how to run tests, frameworks used)
7. Agent Instructions (what coding agents should do and avoid)
8. Out of Scope (what agents must not touch)

Your response must be a ready-to-use AGENTS.md file. Do not include analysis, notes, or extra sections outside the required structure.
${note}
Project snapshot:
${fileSummaries}

Remember to append the footer exactly as follows:
${FOOTER}
`;
}

function buildUpdatePrompt(projectName, snapshot, existingContent, monorepoNote) {
  const fileSummaries = snapshot.map((file, index) => {
    return `---\nFile #${index + 1}: ${file.relativePath}\nExtension: ${file.extension}\nContent Preview:\n${file.content}\n`;
  }).join('\n');

  const note = monorepoNote ? `\n${monorepoNote}\n` : '';
  return `You are a professional AI assistant that updates an existing AGENTS.md file for a GitHub repository.

Project name: ${projectName}

Existing AGENTS.md content:
${existingContent}

Use the project snapshot below to update the existing AGENTS.md. Keep the structure and tone coherent. Complete sections that are incomplete, correct outdated descriptions, and do not invent features that are not supported by the codebase. Maintain the mandatory sections and preserve the footer.
${note}
Project snapshot:
${fileSummaries}

The final response must be a ready-to-use AGENTS.md document and must include the required eight sections.

Remember to append the footer exactly as follows:
${FOOTER}
`;
}

function buildValidationReport(output) {
  const trimmed = output.trim();
  const issues = [];
  const warnings = [];

  if (!trimmed) {
    issues.push('Output is empty');
  }

  if (!/#\s*AGENTS\.md/i.test(output)) {
    issues.push('Missing AGENTS.md title');
  }

  const foundSections = REQUIRED_SECTIONS.filter(section => {
    const regex = new RegExp(`^#{1,3}\\s*${section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'im');
    return regex.test(output);
  });

  if (foundSections.length < 6) {
    issues.push(`Only ${foundSections.length} of ${REQUIRED_SECTIONS.length} required sections found`);
  }

  if (trimmed.length < 400) {
    warnings.push('Output is short (< 400 characters)');
  }

  return { valid: issues.length === 0, issues, warnings, foundSections };
}

async function saveDraft(rootPath, content) {
  const draftPath = path.join(rootPath, 'AGENTS.draft.md');
  await fs.writeFile(draftPath, `${content.trim()}\n`, 'utf8');
  console.warn('⚠️ Model output did not pass validation. Saved draft to AGENTS.draft.md');
}

async function detectMonorepoHints(rootPath) {
  const hints = [];
  const candidates = ['packages', 'apps', 'services', 'libs'];
  for (const candidate of candidates) {
    if (await pathExists(path.join(rootPath, candidate))) {
      hints.push(candidate);
    }
  }

  const packageJsonPath = path.join(rootPath, 'package.json');
  if (await pathExists(packageJsonPath)) {
    try {
      const raw = await fs.readFile(packageJsonPath, 'utf8');
      const pkg = JSON.parse(raw);
      if (pkg.workspaces) {
        hints.push('workspaces');
      }
    } catch {
      // ignore parse errors
    }
  }

  return hints;
}

function buildMonorepoNote(hints) {
  if (!hints || hints.length === 0) {
    return '';
  }
  return 'This repository may be a monorepo. If appropriate, recommend nested AGENTS.md files for subprojects instead of overloading the root file.';
}

async function auditMode(targetPath) {
  const agentsPath = path.join(targetPath, 'AGENTS.md');
  if (!(await pathExists(agentsPath))) {
    console.log('ℹ️ AGENTS.md not found. Run default generate mode first.');
    return 0;
  }

  let content;
  try {
    content = await fs.readFile(agentsPath, 'utf8');
  } catch (err) {
    console.error('❌ Cannot read AGENTS.md:', err.message);
    return 1;
  }

  const present = REQUIRED_SECTIONS.map(section => {
    const regex = new RegExp(`^#{1,3}\\s*${section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'im');
    return { section, found: regex.test(content) };
  });

  const found = present.filter(item => item.found).map(item => item.section);
  const missing = present.filter(item => !item.found).map(item => item.section);

  console.log('AGENTS.md audit report');
  console.log('----------------------');
  console.log(`Sections present: ${found.length}/${REQUIRED_SECTIONS.length}`);
  found.forEach(section => console.log(`  ✅ ${section}`));
  missing.forEach(section => console.log(`  ❌ ${section}`));

  const warnings = [];
  if (content.trim().length < 400) {
    warnings.push('AGENTS.md is shorter than 400 characters.');
  }

  const hasBuildOrTest = /\b(npm run test|npm test|yarn test|pnpm test|npm run build|npm build|yarn build|pnpm build)\b/i.test(content);
  if (!hasBuildOrTest) {
    warnings.push('No test/build command was detected in AGENTS.md.');
  }

  const monorepoHints = await detectMonorepoHints(targetPath);
  if (monorepoHints.length > 0) {
    warnings.push('Monorepo detected: consider nested AGENTS.md files for subprojects.');
  }

  if (warnings.length > 0) {
    console.log('\nWarnings:');
    warnings.forEach(warning => console.log(`  ⚠️ ${warning}`));
  }

  return 0;
}

async function generateMode(targetPath, provider) {
  const projectName = path.basename(targetPath);
  const filePaths = await scanRepo(targetPath);
  if (filePaths.length === 0) {
    console.error('❌ No valid files found in the repository. Check the path and supported extensions.');
    process.exit(1);
  }

  const snapshot = await buildProjectSnapshot(targetPath, filePaths.slice(0, MAX_FILES));
  const monorepoNote = buildMonorepoNote(await detectMonorepoHints(targetPath));
  const prompt = buildPrompt(projectName, snapshot, monorepoNote);

  const result = await callProvider(prompt, provider);
  const validation = buildValidationReport(result);
  if (!validation.valid) {
    await saveDraft(targetPath, result);
    return 0;
  }

  const outputPath = path.join(targetPath, 'AGENTS.md');
  await fs.writeFile(outputPath, `${result.trim()}\n`, 'utf8');
  console.log(`✅ AGENTS.md generated successfully at ${outputPath}`);
  return 0;
}

async function updateMode(targetPath, provider) {
  const agentsPath = path.join(targetPath, 'AGENTS.md');
  if (!(await pathExists(agentsPath))) {
    console.log('ℹ️ No AGENTS.md found. Run the default generate mode first.');
    return 0;
  }

  let existingContent;
  try {
    existingContent = await fs.readFile(agentsPath, 'utf8');
  } catch (err) {
    console.error('❌ Cannot read AGENTS.md:', err.message);
    return 1;
  }

  const projectName = path.basename(targetPath);
  const filePaths = await scanRepo(targetPath);
  if (filePaths.length === 0) {
    console.error('❌ No valid files found in the repository. Check the path and supported extensions.');
    process.exit(1);
  }

  const snapshot = await buildProjectSnapshot(targetPath, filePaths.slice(0, MAX_FILES));
  const monorepoNote = buildMonorepoNote(await detectMonorepoHints(targetPath));
  const prompt = buildUpdatePrompt(projectName, snapshot, existingContent, monorepoNote);

  const result = await callProvider(prompt, provider);
  const validation = buildValidationReport(result);
  if (!validation.valid) {
    await saveDraft(targetPath, result);
    return 0;
  }

  if (result.trim() === existingContent.trim()) {
    console.log('✅ AGENTS.md already up to date');
    return 0;
  }

  await fs.writeFile(agentsPath, `${result.trim()}\n`, 'utf8');
  console.log('✅ AGENTS.md updated');
  return 0;
}

async function callProvider(prompt, provider) {
  if (provider === 'anthropic') {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.error('❌ Missing ANTHROPIC_API_KEY.');
      process.exit(1);
    }
    console.log('ℹ️ Calling Anthropic API...');
    return callAnthropic(prompt, apiKey);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error('❌ Missing OPENAI_API_KEY.');
    process.exit(1);
  }
  console.log('ℹ️ Calling OpenAI API...');
  return callOpenAI(prompt, apiKey);
}

async function main() {
  try {
    const { flags, positional } = parseArgs(process.argv.slice(2));
    if (flags.has('--help')) {
      showHelp();
      return;
    }

    const targetPath = positional[0] ? path.resolve(positional[0]) : process.cwd();
    const provider = (process.env.AGENTS_PROVIDER || DEFAULT_PROVIDER).toLowerCase();

    if (flags.has('--audit') && flags.has('--update')) {
      console.error('❌ Only one mode can be used at the same time.');
      process.exit(1);
    }

    if (flags.has('--audit')) {
      await auditMode(targetPath);
      return;
    }

    if (flags.has('--update')) {
      await updateMode(targetPath, provider);
      return;
    }

    await generateMode(targetPath, provider);
  } catch (error) {
    console.error('❌ Execution error:', error.message || error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
