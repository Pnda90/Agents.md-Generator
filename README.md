# Agents.md Generator

[![npm version](https://img.shields.io/npm/v/agents-md-generator?style=for-the-badge)](https://www.npmjs.com/package/agents-md-generator)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](LICENSE)
[![made with AgentiPRO](https://img.shields.io/badge/made%20with-AgentiPRO-orange?style=for-the-badge)](https://github.com/Pnda90/AgentiPRO)

`agents-md-generator` è un tool CLI senza dipendenze che scansiona un repository GitHub locale, analizza i file principali del progetto e genera automaticamente un file `AGENTS.md` professionale per gli agenti di coding come Copilot, Cursor e Claude Code.

## Cos'è AGENTS.md?

`AGENTS.md` è una guida standard per repository destinata agli agenti AI. Aiuta gli assistant a comprendere la struttura del progetto, le convenzioni, i flussi di lavoro e i limiti di modifica prima di intervenire sul codice.

## Installazione e utilizzo

Non è necessario installare pacchetti aggiuntivi. Esegui il tool direttamente con `npx` o con Node.js:

```bash
npx agents-md-generator .
node index.js .
node index.js . --audit
node index.js . --update
```

### Esempio OpenAI

```bash
export AGENTS_PROVIDER=openai
export OPENAI_API_KEY=sk-your-key
npx agents-md-generator .
```

### Esempio Anthropic

```bash
export AGENTS_PROVIDER=anthropic
export ANTHROPIC_API_KEY=your-anthropic-key
npx agents-md-generator .
```

## Variabili d'ambiente

| Variabile | Descrizione |
| --- | --- |
| `OPENAI_API_KEY` | API key per il provider OpenAI GPT-4o |
| `ANTHROPIC_API_KEY` | API key per il provider Anthropic Claude |
| `AGENTS_PROVIDER` | `openai` o `anthropic` (default: `openai`) |

## Modes

| Mode | Description |
| --- | --- |
| generate | Scan repository and generate a new `AGENTS.md`. |
| audit | Analyze an existing `AGENTS.md` and report missing sections and warnings. |
| update | Update an existing `AGENTS.md` to reflect repository changes. |

## Come funziona

1. Scansiona il repository in modo ricorsivo (max 60 file, profondità 5, ignora `node_modules`, `.git`, `.git/dist`).
2. Costruisce uno snapshot dei file chiave con anteprima fino a 2000 caratteri per file.
3. Invia un prompt strutturato al provider LLM selezionato.
4. Salva il contenuto generato come `AGENTS.md` nella root del progetto.

## Ecosistema AgentiPRO

`agents-md-generator` fa parte dell'ecosistema AgentiPRO per workflow di sviluppo assistiti da AI.

| Progetto | Descrizione |
| --- | --- |
| [AgentiPRO](https://github.com/Pnda90/AgentiPRO) | Hub dell'ecosistema per strumenti e workflow con agenti AI. |

## Monorepo support

Il tool rileva automaticamente alcuni segnali di monorepo come cartelle `packages/`, `apps/`, `services/`, `libs/` o `workspaces` in `package.json`.
In questi casi il tool suggerisce la creazione di `AGENTS.md` annidati per sotto-progetti invece di sovraccaricare un unico file di root.

## Validation & draft mode

Prima di sovrascrivere `AGENTS.md`, il tool verifica l'output dell'LLM. Se il risultato non supera la validazione minima, viene salvato in `AGENTS.draft.md` e `AGENTS.md` rimane invariato.

## Workflow GitHub di esempio

Nel repository è fornito un workflow di esempio in `.github/workflows/generate-agents-md.yml`.
Questo workflow è intenzionalmente configurato per esecuzione manuale (`workflow_dispatch`) e non viene eseguito automaticamente nel repo principale.

Per usarlo nel tuo repository:

- copia il file nel tuo progetto
- crea il secret `OPENAI_API_KEY` nelle impostazioni di GitHub
- imposta `AGENTS_PROVIDER=openai` o `anthropic` a seconda del provider

Questa configurazione aiuta a evitare loop di commit automatici e mantiene l'automazione sotto controllo.

## Roadmap

- [ ] Supporto provider Google Gemini
- [ ] Aggiungere modalità `--update` per AGENTS.md esistenti
- [ ] Fornire un GitHub Action workflow
- [ ] Supportare output multilingua
- [ ] Aggiungere una CLI interattiva

## Licenza

MIT © Gianluca Bernardo (github.com/Pnda90)

## Onestamente? 🤌

Questo tool esiste perché scrivere AGENTS.md a mano è una rottura.
L'ho fatto per me, poi ho pensato che magari serviva anche a te.
