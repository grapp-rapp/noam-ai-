# RappForge AI 7.0

Created by Noam Rapp. RappForge is AI. It can make mistakes.

[Open the studio](https://rappforge-game-lab.vercel.app/) · [Install on Windows](https://rappforge-game-lab.vercel.app/?install=1)

Sign in with your RappForge username. Guest mode stores projects in this browser under a separate identity. Guest projects are never automatically uploaded. Use Download and Import HTML to move a program. Account sync supports up to 12 projects and 3.5 MB. Wait for “Synced to cloud” before moving to another device. Under Account, refresh sync to compare conflicts. This version has no email recovery.

## Build a game across multiple files

1. [Open AI setup](https://rappforge-game-lab.vercel.app/?prepare=1). Sign in or choose guest.
2. Click **Prepare both** once to store both local models in this browser profile. It needs 1.43 GB for weights plus runtime files and free working space. Keep the tab open. Downloads are verified against pinned file digests. The 0.5B model starts when both files are ready.
3. On future visits the last saved model loads automatically after you enter the studio. Switch using the model name at the top, select a different model and click **Activate saved model**. Only one runs at a time. Browser data removal or eviction can require another download. Unload AI stops automatic loading until you activate a saved model again.
4. Choose **AI project**. Describe the game, how to control it and how to win. To try a tested prompt choose Starlit Catch or Prism Drift. Edit the brief before sending. For more control, put each instruction on its own line starting with Title, Guide, Start, Input, Step, End or Draw, followed by a colon. Include one Start and at least one Draw. Repeat Step or Draw for more files.
5. Click **Launch** to play. In **Code**, select a file before asking for changes. Download ZIP includes the full folder, while HTML bundles the project into one page. Review the files, extract the ZIP and open index.html to play locally.

The local model completes empty JavaScript functions for game state, input, simulation, outcomes and drawing. Each function has its own file. The studio supplies a shared canvas host, background, game loop, score display, keyboard and touch events, launch, pause and restart. No prewritten game rules or demo output go into these completions. The editor supports up to 96 project files and 210,000 source characters, with up to 45 gameplay functions per build. Use classic browser scripts, local stylesheets and text assets. Node servers and npm build steps are outside this preview. Generated code may contain mistakes even if it parses. Detailed prompts work best with these small models.

### Play two results without downloading the models

- [Starlit Catch](https://rappforge-game-lab.vercel.app/projects?model=tiny) uses 8 AI-written JavaScript functions across 12 total files. Move left and right and catch eight suns.
- [Prism Drift](https://rappforge-game-lab.vercel.app/projects?model=balanced) uses 9 AI-written JavaScript functions across 13 total files. Dodge fourteen comets using up and down.

The demo pages show the written briefs and exact generated code. The prompts were refined after earlier drafts had gameplay problems. Successful native llama.cpp Linux CPU runs took 18.06 and 29.97 seconds. A second test through the studio with a local llama.cpp server took 10.0 and 31.5 seconds and reproduced all the saved functions. Times exclude downloads, startup and previous attempts. Chromium tests covered movement, pause, win, loss and restart. Browser-only generation can take longer.

## Other modes

- **Instant game** builds a standalone game from a local engine. It understands seven game genres, map seeds, themes, stages, names and difficulty. Example: “Create a desert racer with three levels called Dust Run.” Add a follow-up like “make it harder and add a level.” Covers are concept illustrations.
- **Template + AI** opens a playable starter and asks the selected local model to write a short program over a shared game library. Try “Build a night jet game with burst fire and mines.” The jet game uses constrained JavaScript to combine steering, weapons, mine waves, crystal formations, pickup and hit effects and the objective. A valid program opens automatically if you have not started playing or editing. If you are playing, choose Apply AI refinement when ready. The other six game genres use a smaller rule set for movement, scoring and power-ups. An unrecognized genre can trigger a model-assisted choice of a supported game.
- **Quick changes** such as “make it easier” and “switch to pulse fire” in a jet game are applied directly. Certain simple edits in custom HTML also work without generating a new file. Use Undo to restore your last version.
- **AI coding** writes original HTML, CSS and JavaScript. Request one small complete program at a time. Review generated code and test win conditions, input and restart. Code can be wrong or incomplete, especially on small models. Studio has a code editor, console and repair button. Source and context limits apply.
- **Ask AI** answers ordinary questions using a model running on the device. It has no live web search.

In AI settings, choose Qwen Coder 0.5B for speed or Qwen Coder 1.5B for a larger local model. The app runs an inference check before it says ready. Automatic tries graphics acceleration when supported. Try CPU if the GPU does not work. No AI API key or inference credits are used. These are compact open-weight Qwen models. RappForge has no daily request cap for local inference. CPU inference may take minutes. Hosting, storage, RAM and input/output limits apply.

For single-model activation without Prepare both, 0.5B uses Transformers.js with a browser-managed 555–862 MB ONNX download. 1.5B uses a 753 MB Q2_K GGUF download through Wllama. To avoid downloading it on future visits, tick Keep 1.5B on this device before activation. This uses 753 MB of browser storage. Clear AI downloads removes the saved copy. If storage is unavailable, it can still run without saving the weights. Runtime files and RAM are extra. You can also select your own trusted, single-file GGUF Instruct model from disk. It stays on the device. Browser compatibility and RAM vary. No model weights are in this repository.
- https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF
- https://huggingface.co/onnx-community/Qwen2.5-Coder-0.5B-Instruct
- https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF

## Earlier Template + AI examples

[Solar Run](https://rappforge-game-lab.vercel.app/flight?model=tiny) and [Vesper Flight](https://rappforge-game-lab.vercel.app/flight?model=balanced) use the exact rule programs generated during CPU testing. View the model code under each game. Use Launch, hold Space to shoot, steer with WASD or the arrow keys, or drag on touch. P pauses and R restarts. Download saves a standalone offline game.

Both games use RappForge art, physics, controls and lifecycle functions. A model supplies a constrained gameplay program. The argument to collect or clear counts items per sector, with three sectors total. The 1.5B example uses charge on kills even though the prompt asked for a combo. Small models can miss instructions.

Headless Chromium CPU tests with locally staged model files took 6.6 seconds for 0.5B and 44.6 seconds for 1.5B to generate flight rules after setup. Times vary by browser, device and other work on the machine. Standalone full-file coding is slower and less reliable. In a separate arcade survival test 0.5B produced an incomplete game and 1.5B had not produced a complete page after six minutes. The fast game engine keeps the starter playable even when AI is busy or fails.

## Windows

The studio opens directly in a browser tab. For a separate window, choose Install app and follow the Chrome or Edge prompts. Open the installed app and right-click its icon to pin it to the Windows taskbar. The separate .url shortcut opens a browser tab. Internet is required for initial startup, cloud services and model downloads. No Python is needed.

### Optional Windows CPU runner

Use this instead of browser storage if you want the native CPU path. [Download the Windows launcher](https://rappforge-game-lab.vercel.app/RappForge-Local.cmd) on Windows 10 or 11 x64. Review the script before running. Choose 1 or 2. The script downloads and verifies the selected model and a pinned llama.cpp package, starts a local server on 127.0.0.1 and opens the studio. Paste the temporary key from the launcher only into **Windows runner** in RappForge. Click **Connect to PC** and keep the launcher open. If asked, permit local network access for the studio to reach the runner. Close the window to stop it. Delete the RappForgeLocal folder in Local AppData to remove the files. The browser and runner use separate storage. Installing both duplicates weights. The launcher was syntax checked and the native backend was tested under Linux. Windows itself has not been tested.

## Publishing and development

The preview uses first-party logic with a validated game specification, or a sandboxed frame for AI or imported programs. Review code before exporting, opening outside the sandbox or publishing. Use Download for HTML or ZIP. GitHub and Vercel publishing use optional user credentials with their respective services. Tokens are not saved to projects or sent to the model.

Run npm test with Node 22+ for unit and regression tests. In Vercel set the project root to rappforge, use the static app plus api/*.mjs and provide RAPPFORGE_AUTH_SECRET (a stable, randomly generated secret of at least 64 characters) and a connected private Vercel Blob store. Keep the secret and store unchanged across deployments to preserve access to accounts. server/origin.mjs lists the authorized production origins. The static UI can be tested in guest mode over localhost. Full accounts require the API.

### Google login configuration

Create a Google Auth Platform web application client with the authorized JavaScript origin https://rappforge-game-lab.vercel.app and configure the intended audience. Add the alternate production origin separately if used. Set the public client ID as RAPPFORGE_GOOGLE_CLIENT_ID in Vercel and redeploy. No Google client secret is used. The studio hides Google login until it is configured. The dedicated /google-login page uses a popup and the server verifies a signed Google ID token and a browser-bound, single-use challenge. Google accounts use separate workspaces from password accounts. An email match never grants access to a password account.

DM Sans and Lucide license notices are provided alongside the assets.
