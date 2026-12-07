# nevergear

Sports2D no navegador. Câmera → RTMPose → ângulos articulares → regras de exercício, tudo local.

## Filosofia (tinygrad)

- Menos código é melhor. Cada linha precisa se pagar.
- **Nada fica sem evidência.** Código, dependência ou arquivo só entra com um teste que prove que ele funciona ou é necessário. Sem evidência, apaga.
- Evidência = número medido contra uma referência, não opinião.
- Sem abstração antecipada, sem config que ninguém usa, sem doc que repete o código.
- Otimização (WebGPU, C++/WASM próprio) só com benchmark mostrando o gargalo.

## Stack

| Camada | Escolha | Evidência |
|---|---|---|
| Linguagem | TypeScript | `npm run typecheck` |
| Pose | RTMPose-s Halpe26 + YOLOX-tiny (mesmos pesos do rtmlib) | `check-detector-pose` |
| Pose alternativa | MediaPipe Pose Landmarker: não substitui o RTMPose neste clipe (ver `docs/opencap-investigation.md`) | `bench:mediapipe` |
| Inferência | onnxruntime-web, WebGPU com fallback WASM | `e2e` (só WASM provado; headless não tem GPU) |
| Biomecânica | port seletivo do Sports2D (`src/poseMath.ts`, `src/engine.ts`) | `check-angles`, `check-oneeuro`, `check-pipeline` |
| Exercícios | regras inspiradas no Physio-Vision (`src/rules.ts`) | `check-rules` (sequências sintéticas com resposta conhecida) |
| C++/WASM próprio | nenhum | não houve gargalo medido |

## Layout

```
src/      rtmlib.ts (detector + pose + tracker), poseMath.ts, engine.ts, rules.ts, app.ts (UI)
web/      index.html; gerados: app.js, ort/, models/ (ignorados), data/config.json (versionado)
tests/    check-*.mjs (paridade), make-fake-camera.mjs, e2e-browser.mjs, fixtures/
scripts/  fetch-models.mjs, copy-ort.mjs, copy-mediapipe.mjs, serve.mjs (estático com COOP/COEP)
web/bench-mediapipe.html: página do benchmark MediaPipe (só para medição)
```

Fixtures (`tests/fixtures/`), geradas uma vez pelo Sports2D Python (o gerador está no histórico, commit `161be13`, pasta `web_proto/oracle/`):
- `frames.bin.gz`: 12 quadros BGR 640×480 do `Sports2D/Demo/demo.mp4`
- `sequence.json`: caixas do detector, saída crua do tracker e o contrato por quadro
- `oneeuro.json`, `angles_on_rounded.json`

O Python saiu da árvore: a referência agora é só o JSON. Se precisar de uma nova referência, reabra o commit `161be13`.

## Comandos

```bash
npm install && npm run models && npm run build && npm test
npm run serve     # outro terminal
npm run e2e
```

## Evidência atual (12 quadros do demo, 640×480)

| Teste | Resultado | Limite |
|---|---|---|
| one euro | diff 0 em 234 valores | < 1e-9 |
| ângulos, mesma entrada | 1.1e-13° em 576 ângulos | < 1e-6 |
| detector | caixas 0.23 px | ≤ 0.5 px |
| contrato por quadro | kpt 0.8 px, score 0.095, ângulo 4.1° (pé), 0 null/lado divergente | 1 px, 0.1, 5° |
| regras | 12/12 | todos |
| e2e | pessoas detectadas, ângulos numéricos, 0 erros fatais | — |

Sem limite ainda: keypoints brutos do tracker diferem até 10.5 px (pontos de baixo score, que o contrato descarta).

Medido e descartado: com openvino instalado, o rtmlib escolhe esse backend e a paridade quebra (kpt 66 px, ângulo 240°). Os modelos são carregados com onnxruntime.

## Em aberto (sem evidência, então sem código)

- MediaPipe × RTMPose: medido em 12 frames, sem gabarito, com resultado negativo (ver investigação). Falta um clipe maior e um gabarito para medir acurácia.
- WebGPU: falta medir em navegador com GPU e comparar com WASM.
- Só modo lightweight, sem `predict_displacement`, sem correção de solo, sem pós-processamento de sequência.
- ADM e repetições só são confiáveis com `visible_side` fixo (o `auto` inverte o sinal).
- Impacto muscular por atividade: sem fonte validada, o mapa é hipótese. Não exibir como medida até haver referência (EMG ou modelo publicado) para comparar.

## Regras para agentes

- Mudou cálculo? `npm test`. Mudou UI/runtime? `npm run e2e`.
- Feature nova entra com teste de paridade ou de resposta conhecida, e com a linha na tabela de evidência.
- Achou código, arquivo ou dependência sem teste que o justifique: apague.
- Português nos docs, inglês no código.
