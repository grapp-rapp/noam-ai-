# RappForge AI 6

[Open the studio](https://rappforge-game-lab.vercel.app/) · [Install on Windows](https://rappforge-game-lab.vercel.app/?install=1)

Sign in with your RappForge username. Guest mode stores projects in this browser under a separate identity. Guest projects are never automatically uploaded. Use Download and Import HTML to move a program. Account sync supports up to 12 projects and 3.5 MB. Wait for “Synced to cloud” before moving to another device. Under Account, refresh sync to compare conflicts. This version has no email recovery.

## Start a project

Choose a mode under the message or select a game cover.

- **Instant game** builds a standalone game from a local engine. It understands six game genres, map seeds, themes, stages, names and difficulty. Example: “Create a desert racer with three levels called Dust Run.” Add a follow-up like “make it harder and add a level.” Covers are concept illustrations.
- **AI game planner** uses the game engine and asks a local model to select a layout or difficulty in the background. You choose whether to apply it. It cannot change your program after a newer edit.
- **AI coding** writes original HTML, CSS and JavaScript. Request one small complete program at a time. Review generated code and test win conditions, input and restart. Code can be wrong or incomplete, especially on small models. Studio has a code editor, console and repair button. Source and context limits apply.
- **Ask AI** answers ordinary questions using a model running on the device. It has no live web search.

In AI settings, choose Qwen Coder 0.5B for speed or Qwen Coder 1.5B for a larger local model. The app runs an inference check before it says ready. Automatic tries graphics acceleration when supported. Try CPU if the GPU does not work. No AI API key or inference credits are used. These are compact open-weight models, not GPT. CPU inference may take minutes. Hosting, storage, RAM and input/output limits apply.

0.5B uses Transformers.js with a browser-managed 555–862 MB ONNX download. 1.5B uses a 753 MB Q2_K GGUF temporary download through Wllama, and may download again in a fresh tab. Runtime files and RAM are extra. You can also select your own trusted, single-file GGUF Instruct model from disk. It stays on the device. Browser compatibility and RAM vary. No model weights are in this repository.
- https://huggingface.co/onnx-community/Qwen2.5-Coder-0.5B-Instruct
- https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF

## Windows

Open Install app and follow the Chrome or Edge prompts. Open the installed app and right-click its icon to pin it to the Windows taskbar. The separate .url shortcut opens a browser tab. Internet is required for initial startup, cloud services and model downloads. No Python is needed.

## Publishing and development

The preview uses first-party logic with a validated game specification, or a sandboxed frame for AI or imported programs. Review code before exporting, opening outside the sandbox or publishing. Use Download for HTML or ZIP. GitHub and Vercel publishing use optional user credentials with their respective services. Tokens are not saved to projects or sent to the model.

Run npm test with Node 22+ for unit and regression tests. In Vercel set the project root to rappforge, use the static app plus api/*.mjs and provide RAPPFORGE_AUTH_SECRET (a stable, randomly generated secret of at least 64 characters) and a connected private Vercel Blob store. Keep the secret and store unchanged across deployments to preserve access to accounts. server/origin.mjs lists the authorized production origins. The static UI can be tested in guest mode over localhost. Full accounts require the API.

DM Sans and Lucide license notices are provided alongside the assets.
