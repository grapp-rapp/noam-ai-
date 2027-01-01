import {authRequest, setAccount} from './cloud-client.mjs?v=13';

const $ = id => document.getElementById(id);
let mode = 'login', busy = false, entered = false, bootCheck = null, needsReload = false;

function status(message, retry = false) {
  $('authStatus').textContent = message;
  if ($('authRetry')) $('authRetry').hidden = !retry;
}
function showCard() {
  $('authLoading').hidden = true;
  $('authCard').hidden = false;
}
function cancelCheck() {
  bootCheck?.abort();
  bootCheck = null;
  showCard();
}
function setBusy(value) {
  busy = value;
  for (const id of ['authSubmit','loginTab','signupTab','guestBtn','authRetry','googleStart']) {
    if ($(id)) $(id).disabled = value;
  }
  $('authForm').setAttribute('aria-busy', String(value));
}
function setMode(next) {
  if (busy || entered) return;
  cancelCheck();
  mode = next;
  const signup = next === 'signup';
  $('loginTab').classList.toggle('selected', !signup);
  $('signupTab').classList.toggle('selected', signup);
  $('authTitle').textContent = signup ? 'Create your account' : 'Welcome back';
  if ($('authDescription')) $('authDescription').textContent = signup
    ? 'Choose a username and password to sync your projects.'
    : 'Use your RappForge username and password.';
  $('authSubmit').textContent = signup ? 'Create account' : 'Sign in';
  $('confirmField').hidden = !signup;
  $('authConfirm').required = signup;
  $('authConfirm').disabled = !signup;
  $('authPassword').autocomplete = signup ? 'new-password' : 'current-password';
  $('authPassword').minLength = signup ? 12 : 1;
  if ($('authHelp')) $('authHelp').hidden = !signup;
  status('');
}
async function enter(user) {
  if (entered) return;
  setAccount(user);
  entered = true;
  cancelCheck();
  $('authLoading').hidden = false;
  $('authLoading').textContent = 'Opening your workspace…';
  $('authCard').hidden = true;
  $('authPassword').value = $('authConfirm').value = '';
  try {
    await import('./app.js?v=16');
    $('authPage').hidden = true;
    $('appShell').hidden = false;
    if (globalThis.matchMedia?.('(pointer:fine)').matches) $('prompt')?.focus();
  } catch (error) {
    // Login already succeeded. Never label an application load error as bad credentials.
    console.error('Workspace failed to start', error?.name || 'Module error');
    setAccount(null);
    entered = false;
    needsReload = true;
    $('appShell').hidden = true;
    $('authPage').hidden = false;
    showCard();
    if ($('authRetry')) $('authRetry').textContent = 'Reload workspace';
    status('The workspace could not load. Reconnect and reload the page.', true);
  }
}

$('loginTab').onclick = () => setMode('login');
$('signupTab').onclick = () => setMode('signup');
$('showPassword').onclick = () => {
  const show = $('authPassword').type === 'password';
  $('authPassword').type = show ? 'text' : 'password';
  $('showPassword').textContent = show ? 'Hide' : 'Show';
  $('showPassword').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
};
$('authForm').onsubmit = async event => {
  event.preventDefault();
  if (entered || busy) return;
  if (needsReload) return location.reload();
  cancelCheck();
  const username = $('authUsername').value.trim();
  const password = $('authPassword').value;
  if (!/^[a-z0-9][a-z0-9_-]{2,23}$/i.test(username)) {
    status(mode === 'login' ? 'Enter the username you chose for RappForge. Email addresses are not used.'
      : 'Use 3–24 letters, numbers, _ or - and start with a letter or number.');
    $('authUsername').focus();
    return;
  }
  if (mode === 'signup' && password !== $('authConfirm').value) {
    status('Passwords do not match.');
    $('authConfirm').focus();
    return;
  }
  setBusy(true);
  status(mode === 'signup' ? 'Creating your account…' : 'Signing in…');
  try {
    const data = await authRequest({action:mode, username, password});
    await enter(data.user);
  } catch (error) {
    status(error.message, !error.status || error.status >= 500);
  } finally {
    setBusy(false);
  }
};
if ($('guestBtn')) $('guestBtn').onclick = async () => {
  if (busy || entered) return;
  if (needsReload) return location.reload();
  cancelCheck();
  await enter({id:'local-guest', username:'Guest', guest:true});
};
if ($('authRetry')) $('authRetry').onclick = () => {
  if (needsReload) return location.reload();
  if (!busy && !entered) boot();
};

async function boot() {
  bootCheck?.abort();
  const controller = bootCheck = new AbortController();
  status('');
  if ($('googleLogin')) $('googleLogin').hidden = true;
  $('authLoading').hidden = false;
  $('authCard').hidden = true;
  // Let people start locally even on a very slow network. Only a current,
  // uncancelled session check may switch this page into a signed-in account.
  const timer = setTimeout(() => { if (bootCheck === controller) showCard(); }, 700);
  try {
    const data = await authRequest(undefined, {signal:controller.signal});
    if (bootCheck !== controller || entered) return;
    if (data.user) await enter(data.user);
    else if (data.googleClientId && $('googleLogin')) {
      // Keep the third-party SDK off the password form and out of the studio.
      // The dedicated page requests its own server-issued sign-in challenge.
      const root = $('googleLogin');
      root.innerHTML = `<button type="button" class="outline" id="googleStart">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.99.66-2.25 1.06-3.71 1.06a6.6 6.6 0 0 1-6.16-4.56H2.18v2.84A11 11 0 0 0 12 23Z"/>
          <path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.43.35-2.09V7.07H2.18A10.98 10.98 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93Z"/>
          <path fill="#EA4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.14-3.14A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.82 6.07l3.66 2.84A6.6 6.6 0 0 1 12 5.36Z"/>
        </svg>Continue with Google</button>`;
      root.hidden = false;
      $('googleStart').onclick = () => {
        if (!busy && !entered) location.assign('/google-login');
      };
    }
  } catch (error) {
    if (bootCheck === controller && !entered) status(error.message, true);
  } finally {
    clearTimeout(timer);
    if (bootCheck === controller) {
      bootCheck = null;
      showCard();
    }
  }
}
$('authForm').addEventListener('input', () => { if (bootCheck) cancelCheck(); });
$('authConfirm').disabled = true;
boot();
