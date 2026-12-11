# Research findings (2026-12-11)

## Event
- Schedule page (fetched): hacking 12 Dec 00:00 to 13 Dec 12:00 IST. One search snippet claimed
  "Oct 31 to Nov 1, 2026" for hackodisha-6a; that conflicts with the live schedule page, so trust the page
  and confirm on Discord.
- No published winners for past HackOdisha editions were found.

## Prior art
- Hackathon integrity/plagiarism checkers already exist: gitcheck (Devpost), CodeLock (Devpost),
  cheatcode (nushackers), DevFoolU (Devfolio-focused). Not unique.

## Featherless AI
- OpenAI-compatible: base_url https://api.featherless.ai/v1, chat/completions, embeddings, models list.
- Also reachable through the Hugging Face router with a ":featherless-ai" suffix.
- Plan: use the OpenAI SDK with a swapped base URL; keep a second endpoint as a fallback.

Sources: https://devpost.com/software/gitcheck, https://devpost.com/software/codelock,
https://github.imc.re/nushackers/cheatcode, https://featherless.ai/platform/inference-api,
https://huggingface.co/docs/inference-providers/providers/featherless-ai
