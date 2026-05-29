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
const FOOTER = `\nGenerated with [agents-md-generator](https://github.com/Pnda90/agents-md-generator) — part of the [AgentiPRO](https://github.com/Pnda90/AgentiPRO) ecosystem.`;

async function scanRepo(rootPath, depth = 0, files = [], visited = new Set()) {
  if (depth > MAX_DEPTH || files.length >= MAX_FILES) {
    return files;
  }

  let entries;
  try {
    entries = await fs.readdir(rootPath, { withFileTypes: true });
  } catch (err) {
    console.error('❌ Errore durante la scansione della cartella:', rootPath);
    throw err;
  }

  for (const entry of entries) {
    if (files.length >= MAX_FILES) break;

    const entryName = entry.name;
    const entryPath = path.join(rootPath, entryName);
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

    const ext = path.extname(entryName).toLowerCase();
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
      const content = raw.slice(0, MAX_READ_CHARS);
      snapshot.push({
        relativePath: path.relative(rootPath, filePath).split(path.sep).join('/'),
        extension: path.extname(filePath),
        content,
      });
    } catch (err) {
      console.warn(`⚠️ Non posso leggere il file ${filePath}: ${err.message}`);
    }
  }

  return snapshot;
}

function buildPrompt(projectName, snapshot) {
  const fileSummaries = snapshot.map((file, index) => {
    return `---\nFile #${index + 1}: ${file.relativePath}\nExtension: ${file.extension}\nContent Preview:\n${file.content}\n`;
  }).join('\n');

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

Project snapshot:
${fileSummaries}

Remember to append the footer exactly as follows:
${FOOTER}
`;
}

async function callOpenAI(prompt, apiKey) {
  const url = 'https://api.openai.com/v1/chat/completions';
  const body = {
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: 'You are an expert technical writer for developer documentation.' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.2,
    max_tokens: 2000
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI API error: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const message = data.choices?.[0]?.message?.content;
  if (!message) {
    throw new Error('OpenAI returned no content');
  }

  return message.trim();
}

async function callAnthropic(prompt, apiKey) {
  const url = 'https://api.anthropic.com/v1/complete';
  const body = {
    model: 'claude-3-5-sonnet-20241022',
    prompt: `\nHuman: ${prompt}\nAssistant:`,
    max_tokens_to_sample: 2000,
    temperature: 0.2,
    stop_sequences: ['\nHuman:']
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Anthropic API error: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const completion = data.completion;
  if (!completion) {
    throw new Error('Anthropic returned no completion');
  }

  return completion.trim();
}

async function main() {
  try {
    const targetPath = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
    const provider = (process.env.AGENTS_PROVIDER || DEFAULT_PROVIDER).toLowerCase();

    console.log(`ℹ️ Scansione repository: ${targetPath}`);
    console.log(`ℹ️ Provider selezionato: ${provider}`);

    const projectName = path.basename(targetPath);
    const filePaths = await scanRepo(targetPath);
    if (filePaths.length === 0) {
      console.error('❌ Nessun file valido trovato nel repository. Controlla il percorso e le estensioni supportate.');
      process.exit(1);
    }

    console.log(`ℹ️ File trovati: ${filePaths.length}`);

    const snapshot = await buildProjectSnapshot(targetPath, filePaths.slice(0, MAX_FILES));
    const prompt = buildPrompt(projectName, snapshot);
    let result;

    if (provider === 'anthropic') {
      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        console.error('❌ Variabile ANTHROPIC_API_KEY mancante.');
        process.exit(1);
      }
      console.log('ℹ️ Chiamata ad Anthropic API...');
      result = await callAnthropic(prompt, apiKey);
    } else {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) {
        console.error('❌ Variabile OPENAI_API_KEY mancante.');
        process.exit(1);
      }
      console.log('ℹ️ Chiamata ad OpenAI API...');
      result = await callOpenAI(prompt, apiKey);
    }

    const outputPath = path.join(targetPath, 'AGENTS.md');
    await fs.writeFile(outputPath, `${result.trim()}\n`, 'utf8');
    console.log(`✅ AGENTS.md generato con successo in: ${outputPath}`);
  } catch (error) {
    console.error('❌ Errore durante l’esecuzione:', error.message || error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
