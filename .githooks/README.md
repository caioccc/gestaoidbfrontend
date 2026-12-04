# Hooks locais

- `pre-commit`: `npx tsc --noEmit` + testes unitários — rápido para o dia a dia.
- `pre-push`: `npm test` (inclui utilitários) + `npm run build`.

Ative neste clone:

```bash
git config core.hooksPath .githooks
```

Para pular uma execução pontual: `SKIP_PRECOMMIT=1` ou `SKIP_PREPUSH=1`.
