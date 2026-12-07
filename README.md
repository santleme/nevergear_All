# nevergear

Sports2D no navegador: câmera → pose (RTMPose + YOLOX, onnxruntime-web) → ângulos articulares → regras de exercício. Tudo local, sem servidor de inferência.

```bash
npm install
npm run models        # baixa os 2 modelos ONNX (~43 MB) para web/models
npm run build
npm test              # paridade contra o Sports2D Python (fixtures em tests/fixtures)
npm run serve         # http://127.0.0.1:8000/
npm run e2e           # Chromium com câmera falsa (precisa de npm run serve em outro terminal)
```

Referência e evidência: ver `AGENTS.md`. Histórico do port Python ↔ TypeScript: commits anteriores a este.
