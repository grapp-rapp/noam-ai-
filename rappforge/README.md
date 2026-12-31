# RappForge Game Lab — hosted edition

An original browser game-development workspace, inspired by conversational coding tools but not a copy of any proprietary interface. Static files deploy on Vercel with no paid inference API, backend database or API key. Project history and conversations are browser-local.

- Instant builder: deterministic parser and five original playable starter engines, theme/difficulty/levels/seed/name edits, no network inference.
- AI coder: Transformers.js 3.8.1, Qwen2.5-Coder 0.5B or 1.5B ONNX models. Explicitly initiate a model download. WebGPU uses q4f16 when supported, otherwise q4; WASM CPU uses q8. Model weights range from roughly 555 MB to 1.92 GB depending on model and device. Runtime and cache add storage. This is not GPT-6.3 or an equivalently capable model.
- Preview: first-party starter games use a validated configuration and a direct play page. Custom and imported code uses a sandboxed iframe with a restrictive initial CSP; only scripts permitted, not same-origin, popups, forms or top navigation. Review code before exporting/running outside the workbench. Error capture can be sent back to the model. The sandbox is not a complete guarantee against every possible resource or navigation behavior.
- Local project storage, undo, source editor, import/export standalone HTML. Right-click project to delete with confirmation. Model worker unload frees active model memory; browser cache may stay.
- Internet required for initial model/runtime download; if blocked or GPU/RAM insufficient, Instant remains available. CPU may be slow. Never uses a paid inference endpoint. No guarantee of flawless code or AAA quality.

Serve with any static HTTP server; Vercel uses the root folder. Models are official open model conversions: https://huggingface.co/onnx-community/Qwen2.5-Coder-0.5B-Instruct and https://huggingface.co/onnx-community/Qwen2.5-Coder-1.5B-Instruct. Runtime dependency: https://github.com/huggingface/transformers.js.

Run `node test-engine.mjs` and `node --check app.js` / `node --check model-worker.js` to test parsing, compilation, validation and syntax.
