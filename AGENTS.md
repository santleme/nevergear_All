# nevergear

Sports2D no navegador. Câmera → RTMPose → ângulos articulares → regras de exercício, tudo local.

## Filosofia (tinygrad)

- Menos código é melhor. Cada linha precisa se pagar.
- **Nada fica sem evidência.** Código, dependência ou arquivo só entra com um teste que prove que ele funciona ou é necessário. Sem evidência, apaga.
- Evidência = número medido contra uma referência, não opinião. A referência é o Sports2D em Python (`oracle/`).
- Sem abstração antecipada, sem config que ninguém usa, sem doc que repete o código.
- Otimização (WebGPU, C++/WASM próprio) só com benchmark mostrando o gargalo.

## Stack

| Camada | Escolha | Evidência |
|---|---|---|
| Linguagem | TypeScript | `npm run typecheck` |
| Pose | RTMPose-s Halpe26 + YOLOX-tiny (mesmos pesos do rtmlib) | `check-detector-pose` |
| Inferência | onnxruntime-web, WebGPU com fallback WASM | `e2e` (só WASM provado; headless não tem GPU) |
| Biomecânica | port seletivo do Sports2D (`src/poseMath.ts`, `src/engine.ts`) | `check-angles`, `check-oneeuro`, `check-pipeline` |
| Exercícios | regras inspiradas no Physio-Vision (`src/rules.ts`) | `check-rules` (sequências sintéticas com resposta conhecida) |
| C++/WASM próprio | nenhum | não houve gargalo medido |

## Layout

```
web_proto/
  src/    port TS: rtmlib.ts (detector+pose+tracker), poseMath.ts, engine.ts, rules.ts, app.ts (UI)
  web/    index.html; gerados: app.js, ort/, models/, data/config.json
  tests/  paridade JS × Python; fixtures/ gerado pelo oracle
  oracle/ export_fixtures.py: roda o Sports2D Python (../Sports2D) e grava a referência
  scripts/ servidor estático com COOP/COEP, cópia do runtime ORT e dos modelos
Sports2D/ referência Python (intocada); pyproject.toml raiz
```

## Comandos

Tudo roda em `web_proto/`:

```bash
cd web_proto
npm install
npm run oracle      # uv + ../Sports2D → web/data, tests/fixtures; baixa os modelos no cache do rtmlib
npm run models      # copia os .onnx do cache do rtmlib → web/models
npm run build && npm run typecheck && npm test
npm run serve       # http://127.0.0.1:8000/  (outro terminal)
npm run e2e         # Chromium com câmera falsa (fake_camera.y4m do demo)
```

O oracle força `backend=onnxruntime`: com openvino instalado o rtmlib o escolhe sozinho e a paridade quebra (keypoint 66 px, ângulo 240°). Medido.

## Evidência atual (2026-12-07, 12 quadros do demo, 640×480)

| Teste | Resultado | Limite |
|---|---|---|
| one euro | diff 0 em 234 valores | < 1e-9 |
| ângulos, mesma entrada | 1.1e-13° em 576 ângulos | < 1e-6 |
| detector | caixas 0.23 px | ≤ 0.5 px |
| contrato por quadro | kpt 0.8 px, score 0.095, ângulo 4.1° (pé), 0 null/lado divergente | 1 px, 0.1, 5° |
| regras | 12/12 | todos |
| e2e | 4 pessoas, ângulos numéricos, 0 erros | — |

Sem limite ainda: keypoints brutos do tracker diferem até 10.5 px (pontos de baixo score, que o contrato descarta).

## Em aberto (sem evidência, então sem código)

- RTMPose × MediaPipe: falta benchmark de precisão e latência no mesmo vídeo.
- WebGPU: falta medir em navegador com GPU e comparar com WASM.
- Só modo lightweight, sem `predict_displacement`, sem correção de solo, sem pós-processamento de sequência.
- ADM e repetições só são confiáveis com `visible_side` fixo (o `auto` inverte o sinal).

## Regras para agentes

- Mudou cálculo? Rode `npm test`. Mudou UI/runtime? Rode `npm run e2e`.
- Feature nova entra com teste de paridade ou de resposta conhecida, e com a linha na tabela de evidência.
- Achou código, arquivo ou dependência sem teste que o justifique: apague.
- Português nos docs, inglês no código.
