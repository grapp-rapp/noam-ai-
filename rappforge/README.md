# RappForge AI 6.1

[Open the studio](https://rappforge-game-lab.vercel.app/) · [Install on Windows](https://rappforge-game-lab.vercel.app/?install=1)

Sign in with your RappForge username. Guest mode stores projects in this browser under a separate identity. Guest projects are never automatically uploaded. Use Download and Import HTML to move a program. Account sync supports up to 12 projects and 3.5 MB. Wait for “Synced to cloud” before moving to another device. Under Account, refresh sync to compare conflicts. This version has no email recovery.

## Start a project

Choose a mode under the message or select a game cover.

- **Instant game** builds a standalone game from a local engine. It understands seven game genres, map seeds, themes, stages, names and difficulty. Example: “Create a desert racer with three levels called Dust Run.” Add a follow-up like “make it harder and add a level.” Covers are concept illustrations.
- **Fast AI game** opens a playable starter and asks the selected local model to write a short program over a shared game library. Try “Build a night jet game with burst fire and mines.” The jet game uses constrained JavaScript to combine steering, weapons, mine waves, crystal formations, pickup and hit effects and the objective. A valid program opens automatically if you have not started playing or editing. If you are playing, choose Apply AI refinement when ready. The other six game genres use a smaller rule set for movement, scoring and power-ups. An unrecognized genre can trigger a model-assisted choice of a supported game.
- **Quick changes** such as “make it easier” and “switch to pulse fire” in a jet game are applied directly. Certain simple edits in custom HTML also work without generating a new file. Use Undo to restore your last version.
- **AI coding** writes original HTML, CSS and JavaScript. Request one small complete program at a time. Review generated code and test win conditions, input and restart. Code can be wrong or incomplete, especially on small models. Studio has a code editor, console and repair button. Source and context limits apply.
- **Ask AI** answers ordinary questions using a model running on the device. It has no live web search.

In AI settings, choose Qwen Coder 0.5B for speed or Qwen Coder 1.5B for a larger local model. The app runs an inference check before it says ready. Automatic tries graphics acceleration when supported. Try CPU if the GPU does not work. No AI API key or inference credits are used. These are compact open-weight models, not GPT. CPU inference may take minutes. Hosting, storage, RAM and input/output limits apply.

0.5B uses Transformers.js with a browser-managed 555–862 MB ONNX download. 1.5B uses a 753 MB Q2_K GGUF download through Wllama. To avoid downloading it on future visits, tick Keep 1.5B on this device before activation. This uses 753 MB of browser storage. Clear AI downloads removes the saved copy. If storage is unavailable, it can still run without saving the weights. Runtime files and RAM are extra. You can also select your own trusted, single-file GGUF Instruct model from disk. It stays on the device. Browser compatibility and RAM vary. No model weights are in this repository.
- https://huggingface.co/onnx-community/Qwen2.5-Coder-0.5B-Instruct
- https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF

## Try the two saved model runs

[Solar Run](https://rappforge-game-lab.vercel.app/flight?model=tiny) and [Vesper Flight](https://rappforge-game-lab.vercel.app/flight?model=balanced) use the exact rule programs generated during CPU testing. View the model code under each game. Use Launch, hold Space to shoot, steer with WASD or the arrow keys, or drag on touch. P pauses and R restarts. Download saves a standalone offline game.

Both games use RappForge art, physics, controls and lifecycle functions. A model supplies a constrained gameplay program. The argument to collect or clear counts items per sector, with three sectors total. The 1.5B example uses charge on kills even though the prompt asked for a combo. Small models can miss instructions.

Headless Chromium CPU tests with locally staged model files took 6.6 seconds for 0.5B and 44.6 seconds for 1.5B to generate flight rules after setup. Times vary by browser, device and other work on the machine. Standalone full-file coding is slower and less reliable. In a separate arcade survival test 0.5B produced an incomplete game and 1.5B had not produced a complete page after six minutes. The fast game engine keeps the starter playable even when AI is busy or fails.

## Windows

The studio opens directly in a browser tab. For a separate window, choose Install app and follow the Chrome or Edge prompts. Open the installed app and right-click its icon to pin it to the Windows taskbar. The separate .url shortcut opens a browser tab. Internet is required for initial startup, cloud services and model downloads. No Python is needed.

## Publishing and development

The preview uses first-party logic with a validated game specification, or a sandboxed frame for AI or imported programs. Review code before exporting, opening outside the sandbox or publishing. Use Download for HTML or ZIP. GitHub and Vercel publishing use optional user credentials with their respective services. Tokens are not saved to projects or sent to the model.

Run npm test with Node 22+ for unit and regression tests. In Vercel set the project root to rappforge, use the static app plus api/*.mjs and provide RAPPFORGE_AUTH_SECRET (a stable, randomly generated secret of at least 64 characters) and a connected private Vercel Blob store. Keep the secret and store unchanged across deployments to preserve access to accounts. server/origin.mjs lists the authorized production origins. The static UI can be tested in guest mode over localhost. Full accounts require the API.

DM Sans and Lucide license notices are provided alongside the assets.
