# Contributing

Grazie per il tuo interesse in `agents-md-generator`.

## Tipi di contributo accettati

- correzioni di bug
- nuove funzionalità legate ai provider LLM
- miglioramenti alla documentazione
- supporto per nuovi provider o formati

## Setup locale

1. Clona il repository.
2. Esegui il tool direttamente con Node.js:

```bash
node index.js .
```

## Regola fondamentale

Zero dipendenze npm esterne. Il progetto deve rimanere basato solo su Node.js built-in (`fs`, `path`, `fetch`).

## Code style

- usa commenti interni in italiano
- mantieni il README in inglese
- scrivi codice chiaro e lineare
- evita logica complessa non necessaria

## Come proporre una PR

1. Fork del repository.
2. Crea un branch dedicato.
3. Aggiungi modifiche e test locali.
4. Apri una PR descrittiva con screenshot o esempi di utilizzo.
