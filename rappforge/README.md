# RappForge AI 8.2

Created by Noam Rapp. RappForge is AI. It can make mistakes.

[Open the studio](https://rappforge-game-lab.vercel.app/) · [Install on Windows](https://rappforge-game-lab.vercel.app/?install=1)

Sign in with your RappForge username. Guest mode stores projects in this browser under a separate identity. Guest projects are never automatically uploaded. Use Download and Import HTML to move a program. Account sync supports up to 12 projects and 3.5 MB. Wait for “Synced to cloud” before moving to another device. Under Account, refresh sync to compare conflicts. This version has no email recovery.

## 3D studio

- [Play Sunflight](https://rappforge-game-lab.vercel.app/coast?model=qwen). Qwen2.5 Coder 1.5B Instruct Q2_K wrote two scripts from a detailed set of instructions. Use Download code to inspect both files and the original brief. The studio supplies the rendering engine, original meshes, controls, menu and game loop. The saved output is only used by the sample viewer.
- [Build a 3D game](https://rappforge-game-lab.vercel.app/?studio=3d). Sign in or choose guest, then select **AI project** and **3D world**. Describe the game rules and controls. The **Sunflight** prompt is a tested starting point. When asked to select a model use Qwen Coder 1.5B. The model runs locally and output can vary. Quality checks verify startup and some scene commands. Test the actual objective and controls before sharing.
- [Play with no AI](https://rappforge-game-lab.vercel.app/coast). Choose one of five flight and driving environments. These editable starters run directly. In the studio choose **Create in 3D**, type a theme, then click **Play an instant 3D starter**. This mode uses the local flight or driving engine.
- The 3D renderer uses WebGL with a simplified software fallback. It supports moving terrain, lighting, ocean reflections, roads, effects and seven original meshes. The local model can place them and control the game, using a limited JavaScript scene API. This feature targets small stylized 3D games.
- Downloads can resume across reloads. With limited browser storage, verified blocks are retained without making a second copy. If downloading fails, use the direct model link in the error panel and open the downloaded GGUF from disk. Always keep the original file. Avoid private browsing when saving a model. Some networks block model hosts entirely.
- The separate RappForge 3D Offline Windows archive includes Qwen and a local CPU engine. Extract the entire ZIP and double-click RappForge-Offline.exe. It works without an account, API key or model download and keeps projects in the local browser. See the included README file.

## Make a game with AI art
1. [Open Ministral setup](https://rappforge-game-lab.vercel.app/?models=1&pick=ministral). Choose guest or sign in. Click **Save & start Ministral 3 3B**. For more speed on Windows, use [the PC runner](https://rappforge-game-lab.vercel.app/?local=1) instead and choose option 3. Each method stores a separate copy.
2. Open a new **AI project**. Try Starwake or describe your own objective, controls, risks and win condition. For additional detail put art direction on a separate line starting with `Art:`. Pick a palette, a background and the appearance of the main characters.
3. The model writes the rules and motion in `src/game.js`, then reads that output to write the drawing code in `src/scene.js`. It can use a shared 2D canvas library for gradients, glowing lights, stars, hills, skylines, trails and particles. The runtime handles controls, menus, score display, timing, touch and pause. RappForge supplies neither file from an example game.
4. A sandbox checks startup, drawing and state changes, and can request a rewrite. It cannot certify the rules or graphics. Try **Launch**, test the controls, and request changes to a particular file. Use **Download ZIP** to keep the project. A large prompt may exceed the local context. Split complex games into smaller edits.

[Try Starwake before downloading](https://rappforge-game-lab.vercel.app/projects?model=ministral). This is a saved run, with the model’s follow-up correction to a reversed comparison. You can inspect the original instructions, both scripts and the shared drawing library on that page. It took several prompt iterations to get a working result.

This mode is automatic for Ministral in a new AI project. You can also try **Scene → AI art** with another model. A PC CPU can take minutes per game. In-browser CPU generation can be considerably slower. This feature targets stylized 2D games.

## Build a game across multiple files

1. [Open model setup](https://rappforge-game-lab.vercel.app/?models=1) and choose a username or guest. Pick one model. For coding, try **Save & start DeepSeek Coder 1.3B**. Review its model license in the panel.
2. Use a normal Chrome or Edge window. The first download takes time. If interrupted, select the same model to reuse its saved blocks where available. Verification needs temporary space. For less storage, use [Run 0.5B once](https://rappforge-game-lab.vercel.app/?quick=1) or open a GGUF from disk.
3. On future visits the last saved model loads automatically after you enter the studio. Switch using the model name at the top, select a different model and click **Activate saved model**. Only one runs at a time. Browser data removal or eviction can require another download. Unload AI stops automatic loading until you activate a saved model again.
4. Choose **AI project**. Describe the game, how to control it and how to win. To try a tested prompt choose Starlit Catch or Prism Drift. Edit the brief before sending. For more control, put each instruction on its own line starting with Title, Guide, Start, Input, Step, End or Draw, followed by a colon. Include one Start and at least one Draw. Repeat Step or Draw for more files.
5. Click **Launch** to play. In **Code**, select a file before asking for changes. Download ZIP includes the full folder, while HTML bundles the project into one page. Review the files, extract the ZIP and open index.html to play locally.

The local model completes empty JavaScript functions for game state, input, simulation, outcomes and drawing. Each function has its own file. The studio supplies a shared canvas host, background, game loop, score display, keyboard and touch events, launch, pause and restart. No prewritten game rules or demo output go into these completions. The editor supports up to 96 project files and 1,000,000 source characters, with up to 45 gameplay functions per build. Use classic browser scripts, local stylesheets and text assets. Node servers and npm build steps are outside this preview. Generated code may contain mistakes even if it parses. Detailed prompts work best with these small models.

### Keep your code

- Code appears in the conversation. Select a file and choose **Download file** or **Download ZIP**. You can also save the current draft while generation is running.
- Each finished project function is checkpointed in this browser. Reopen the same project in the same profile and use **Resume** to rewrite the interrupted file. Single-page AI coding can continue from a saved HTML fragment. A resumed model may repeat or omit lines. Download a draft backup first. Partial drafts are local and never synced.
- To edit a big file, choose **Code**, highlight a relevant section of up to 6,600 characters, then ask for that change. The remaining source stays outside the prompt. Check the result and use Undo if needed.
- Use **Scene** to choose a forest, city or retro background. The canvas library handles art and effects. For simple falling-object games the studio also splits the brief into focused instructions in plan.txt. Models generate the game functions. A sandboxed simulation flags some problems and can retry a suspect file. Test the actual game as well.

### Play saved results without downloading the models

- [DeepSeek Coder 1.3B](https://rappforge-game-lab.vercel.app/projects?model=deepseek) and [IBM Granite 3.3 2B](https://rappforge-game-lab.vercel.app/projects?model=granite) each wrote nine functions for the same star-catching game. Their native CPU runs took about 31 and 68 seconds, excluding setup. Both passed a simulated test of movement, drawing, score, winning and losing. Early SmolLM2 runs made movement and scoring errors. [The final SmolLM2 run](https://rappforge-game-lab.vercel.app/projects?model=smollm) passed the same checks after more explicit instructions. Results vary with wording, machine and runtime.


- [Starlit Catch](https://rappforge-game-lab.vercel.app/projects?model=tiny) uses 8 AI-written JavaScript functions across 12 total files. Move left and right and catch eight suns.
- [Prism Drift](https://rappforge-game-lab.vercel.app/projects?model=balanced) uses 9 AI-written JavaScript functions across 13 total files. Dodge fourteen comets using up and down.

The demo pages show the written briefs and exact generated code. The Qwen prompts were refined after earlier drafts had gameplay problems. Successful Qwen native llama.cpp Linux CPU runs took 18.06 and 29.97 seconds. A second test through the studio with a local llama.cpp server took 10.0 and 31.5 seconds and reproduced all the saved functions. Times exclude downloads, startup and previous attempts. Chromium tests covered movement, pause, win, loss and restart. Browser-only generation can take longer.

## Other modes

- **Instant game** builds a standalone game from a local engine. It understands seven game genres, map seeds, themes, stages, names and difficulty. Example: “Create a desert racer with three levels called Dust Run.” Add a follow-up like “make it harder and add a level.” Covers are concept illustrations.
- **Template + AI** opens a playable starter and asks the selected local model to write a short program over a shared game library. Try “Build a night jet game with burst fire and mines.” The jet game uses constrained JavaScript to combine steering, weapons, mine waves, crystal formations, pickup and hit effects and the objective. A valid program opens automatically if you have not started playing or editing. If you are playing, choose Apply AI refinement when ready. The other six game genres use a smaller rule set for movement, scoring and power-ups. An unrecognized genre can trigger a model-assisted choice of a supported game.
- **Quick changes** such as “make it easier” and “switch to pulse fire” in a jet game are applied directly. Certain simple edits in custom HTML also work without generating a new file. Use Undo to restore your last version.
- **AI coding** writes original HTML, CSS and JavaScript. Request one small complete program at a time. Review generated code and test win conditions, input and restart. Code can be wrong or incomplete, especially on small models. Studio has a code editor, console and repair button. Source and context limits apply.
- **Ask AI** answers ordinary questions using a model running on the device. It has no live web search.

Local inference has no RappForge daily request quota and uses no paid API. Browser memory, free disk, model context, speed and cloud storage are finite. Setup runs a real inference check. Automatic tries supported graphics acceleration and can fall back to CPU. Code may be wrong. These compact models have no established equivalence to a high-end cloud coding model.

| Model | File | Typical use |
| --- | ---: | --- |
| Ministral 3 3B Instruct 2512 Q4_K_M | 2.15 GB | AI game and scene programming |
| DeepSeek Coder 1.3B | 874 MB | Programming. It can decline general questions. |
| SmolLM2 1.7B | 1.06 GB | Chat and short snippets |
| IBM Granite 3.3 2B | 1.55 GB | Chat and code on a larger PC |
| Qwen Coder 0.5B | 676 MB saved or 491 MB temporary | Lower storage |
| Qwen Coder 1.5B | 753 MB | Alternative local coding model |

Weights download separately from their pinned Hugging Face sources. No model weights are in this repository. Allow about twice the file size free when saving an individual model. **Prepare both** only prepares the Qwen pair (1.43 GB stored, about 2.2 GB during setup). Private browsing may have a very low quota. **Download stuck?** includes direct file links, verified import, and a disk option that avoids a second saved copy. Clear AI downloads removes the saved model files. The optional earlier 0.5B ONNX engine uses a separate browser cache. The browser GGUF runtime and license notices are in vendor/wllama.


## Earlier Template + AI examples

[Solar Run](https://rappforge-game-lab.vercel.app/flight?model=tiny) and [Vesper Flight](https://rappforge-game-lab.vercel.app/flight?model=balanced) use the exact rule programs generated during CPU testing. View the model code under each game. Use Launch, hold Space to shoot, steer with WASD or the arrow keys, or drag on touch. P pauses and R restarts. Download saves a standalone offline game.

Both games use RappForge art, physics, controls and lifecycle functions. A model supplies a constrained gameplay program. The argument to collect or clear counts items per sector, with three sectors total. The 1.5B example uses charge on kills even though the prompt asked for a combo. Small models can miss instructions.

Headless Chromium CPU tests with locally staged model files took 6.6 seconds for 0.5B and 44.6 seconds for 1.5B to generate flight rules after setup. Times vary by browser, device and other work on the machine. Standalone full-file coding is slower and less reliable. In a separate arcade survival test 0.5B produced an incomplete game and 1.5B had not produced a complete page after six minutes. The fast game engine keeps the starter playable even when AI is busy or fails.

## Windows

The studio opens directly in a browser tab. For a separate window, choose Install app and follow the Chrome or Edge prompts. Open the installed app and right-click its icon to pin it to the Windows taskbar. The separate .url shortcut opens a browser tab. Internet is required for initial startup, cloud services and model downloads. No Python is needed.

### Optional Windows CPU runner

Use this instead of browser storage if you want the native CPU path. [Download the Windows launcher](https://rappforge-game-lab.vercel.app/RappForge-Local.cmd) on Windows 10 or 11 x64. Review the script before running. Choose 3 for Ministral, or 1 or 2 for smaller models. The script downloads and verifies the selected model and a pinned llama.cpp package, starts a local server on 127.0.0.1 and opens the studio. Paste the temporary key from the launcher only into **Windows runner** in RappForge. Click **Connect to PC** and keep the launcher open. If asked, permit local network access for the studio to reach the runner. Close the window to stop it. Delete the RappForgeLocal folder in Local AppData to remove the files. The browser and runner use separate storage. Installing both duplicates weights. The launcher was syntax checked and the native backend was tested under Linux. Windows itself has not been tested.

## Publishing and development

The preview uses first-party logic with a validated game specification, or a sandboxed frame for AI or imported programs. Review code before exporting, opening outside the sandbox or publishing. Use Download for HTML or ZIP. GitHub and Vercel publishing use optional user credentials with their respective services. Tokens are not saved to projects or sent to the model.

Run npm test with Node 22+ for unit and regression tests. In Vercel set the project root to rappforge, use the static app plus api/*.mjs and provide RAPPFORGE_AUTH_SECRET (a stable, randomly generated secret of at least 64 characters) and a connected private Vercel Blob store. Keep the secret and store unchanged across deployments to preserve access to accounts. server/origin.mjs lists the authorized production origins. The static UI can be tested in guest mode over localhost. Full accounts require the API.

### Google login configuration

Create a Google Auth Platform web application client with the authorized JavaScript origin https://rappforge-game-lab.vercel.app and configure the intended audience. Add the alternate production origin separately if used. Set the public client ID as RAPPFORGE_GOOGLE_CLIENT_ID in Vercel and redeploy. No Google client secret is used. The studio hides Google login until it is configured. The dedicated /google-login page uses a popup and the server verifies a signed Google ID token and a browser-bound, single-use challenge. Google accounts use separate workspaces from password accounts. An email match never grants access to a password account.

DM Sans and Lucide license notices are provided alongside the assets.
