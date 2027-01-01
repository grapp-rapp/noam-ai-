// Standalone installation is an explicit browser action. Keep instructions
// available even when an install prompt is unsupported or was dismissed.
const appWindow = matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)');
const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = /Android/.test(navigator.userAgent);
const mac = !ios && /Mac/.test(navigator.platform);
const desktop = !ios && !android;
const controls = document.querySelectorAll('#installBtn, #installApp, [data-install]');
let installed = appWindow.matches || !!navigator.standalone;
let pending;
let prompting = false;
let dialog;
let selected = /Edg\//.test(navigator.userAgent) ? 'edge' : 'chrome';
let announcement = '';
const pin = mac
  ? 'Right-click the RappForge icon in the Dock and choose Options → Keep in Dock.'
  : 'Right-click the RappForge icon on the Windows taskbar, then choose Pin to taskbar.';
const stylesheet = document.createElement('link');
stylesheet.rel = 'stylesheet';
stylesheet.href = new URL('./install.css?v=13', import.meta.url).href;
document.head.appendChild(stylesheet);

function update() {
  for (const control of controls) {
    control.hidden = false;
    control.setAttribute('aria-haspopup','dialog');
    control.setAttribute('aria-controls','rfInstall');
    if (installed) {
      const label = control.querySelector('[data-install-label]') || control;
      const text = desktop ? (mac ? 'Keep in Dock' : 'Pin to taskbar') : 'App installed';
      if (!label.children.length) label.textContent = text;
      else {
        const caption = [...label.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
        if (caption) caption.textContent = ' ' + text;
      }
      control.title = text;
      control.setAttribute('aria-label', text);
    }
  }
  if (!dialog) return;
  const node = selector => dialog.querySelector(selector);
  const ready = !installed && !!pending;
  node('h2').textContent = installed ? 'RappForge is installed' : 'Install RappForge';
  node('.rfInstallIntro').textContent = installed
    ? (desktop ? 'Open the app from your computer whenever you want.' : 'Open RappForge from your home screen.')
    : (desktop ? 'Open the studio in its own window. You’ll need an internet connection to launch it.' : 'Add the studio to your home screen. You’ll need an internet connection to launch it.');
  node('[data-native]').hidden = !ready && !prompting;
  node('[data-native]').disabled = prompting;
  node('[data-native]').textContent = prompting ? 'Waiting for your browser…' : 'Install app';
  node('.rfInstallManual').hidden = installed || !desktop || ready || prompting;
  node('[data-pin]').hidden = !desktop;
  node('[data-pin]').textContent = pin;
  node('[data-mobile]').hidden = installed || desktop || ready || prompting;
  node('[data-mobile]').textContent = ios
    ? 'In Safari, tap Share → Add to Home Screen → Add.'
    : 'In Chrome, tap ⋮ → Add to Home screen and follow the prompts.';
  node('.rfInstallBrowser').innerHTML = selected === 'chrome'
    ? 'In Chrome, click <b>⋮</b> → <b>Cast, save, and share</b> → <b>Install page as app</b>.'
    : 'In Edge, click <b>…</b> → <b>More tools</b> → <b>Apps</b> → <b>Install this site as an app</b>.';
  for (const tab of dialog.querySelectorAll('[data-browser]')) {
    tab.setAttribute('aria-pressed', String(selected === tab.dataset.browser));
  }
  node('[data-confirm]').hidden = installed || !desktop;
  node('[data-confirm]').textContent = ready || prompting
    ? 'Confirm the installation in your browser and open RappForge.'
    : 'Choose Install and open RappForge.';
  node('.rfInstallFallback').hidden = installed || !desktop || mac;
  node('.rfInstallStatus').textContent = announcement;
}
function openInstall() {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'rfInstall';
    dialog.setAttribute('aria-labelledby', 'rfInstallTitle');
    dialog.setAttribute('aria-describedby', 'rfInstallIntro');
    dialog.innerHTML = `
      <div class="rfInstallHead">
        <img src="/icon.svg?v=13" width="48" height="48" alt="">
        <button class="rfInstallClose" type="button" aria-label="Close install instructions" autofocus>×</button>
      </div>
      <h2 id="rfInstallTitle"></h2>
      <p id="rfInstallIntro" class="rfInstallIntro"></p>
      <button type="button" data-native hidden>Install app</button>
      <ol>
        <li class="rfInstallManual">
          <div class="rfInstallOptions" role="group" aria-label="Your browser">
            <button type="button" data-browser="chrome">Chrome</button>
            <button type="button" data-browser="edge">Edge</button>
          </div>
          <div class="rfInstallBrowser"></div>
        </li>
        <li data-confirm></li>
        <li data-pin></li>
        <li data-mobile></li>
      </ol>
      <div role="status" aria-live="polite" class="rfInstallStatus"></div>
      <div class="rfInstallFallback">
        <a href="/RappForge.url" download="RappForge.url">Download a Windows shortcut</a>
        <p>Move it to your desktop. It opens RappForge in a browser tab.</p>
      </div>`;
    document.body.appendChild(dialog);
    dialog.querySelector('.rfInstallClose').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      }
      if (event.target.dataset.browser) {
        selected = event.target.dataset.browser;
        update();
      }
    });
    dialog.querySelector('[data-native]').onclick = requestInstall;
  }
  update();
  if (!dialog.open) dialog.showModal();
}
async function requestInstall() {
  if (!pending || prompting || installed) return;
  const event = pending;
  pending = null;
  prompting = true;
  update();
  try {
    const choice = await event.prompt();
    const response = choice || await event.userChoice;
    if (!installed) announcement = response?.outcome === 'accepted'
      ? 'Installation requested. Look for RappForge in your apps.'
      : 'You can install RappForge later from the browser menu.';
  } catch {
    if (!installed) announcement = 'Use your browser menu to install the app.';
  } finally {
    prompting = false;
    update();
    if (dialog.open) dialog.querySelector('.rfInstallClose').focus();
  }
}
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  pending = event;
  announcement = '';
  update();
});
function markInstalled() {
  pending = null;
  installed = true;
  prompting = false;
  announcement = '';
  update();
}
window.addEventListener('appinstalled', markInstalled);
appWindow.addEventListener?.('change', event => { if (event.matches) markInstalled(); });
for (const control of controls) control.addEventListener('click', openInstall);
update();
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js', {updateViaCache: 'none'}).catch(() => {
    // Browser menu installation and the desktop shortcut remain available.
  });
}
const url = new URL(location.href);
if (url.searchParams.get('install') === '1') {
  url.searchParams.delete('install');
  history.replaceState(history.state, '', url);
  openInstall();
}
