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

Nella cartella `examples/` è fornito un workflow GitHub Actions pronto all'uso.
Il file **non** si trova in `.github/workflows/` di proposito, così non viene eseguito nel repo del tool stesso.

Per usarlo nel tuo repository:

1. Copia il file nella posizione corretta:
   ```bash
   mkdir -p .github/workflows
   cp examples/generate-agents-md.yml .github/workflows/
   ```
2. Vai su **Settings → Secrets and variables → Actions** nel tuo repo GitHub
3. Aggiungi il secret `OPENAI_API_KEY` (oppure `ANTHROPIC_API_KEY` se usi Anthropic)
4. _(Opzionale)_ Crea una variabile `AGENTS_PROVIDER` con valore `openai` o `anthropic` (default: `openai`)
5. Esegui il workflow dalla tab **Actions → Generate AGENTS.md → Run workflow**

Il workflow include un check automatico: se la API key non è configurata, l'errore spiega esattamente cosa fare.

## Roadmap

- [ ] Supporto provider Google Gemini
- [x] Modalità `--update` per AGENTS.md esistenti
- [x] Workflow GitHub Actions di esempio
- [ ] Supportare output multilingua
- [ ] Aggiungere una CLI interattiva

## Licenza

MIT © Gianluca Bernardo (github.com/Pnda90)

## Onestamente? 🤌

Questo tool esiste perché scrivere AGENTS.md a mano è una rottura.
L'ho fatto per me, poi ho pensato che magari serviva anche a te.
