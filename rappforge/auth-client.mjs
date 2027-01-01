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
  for (const id of ['authSubmit','loginTab','signupTab','guestBtn','authRetry']) {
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
    await import('./app.js?v=13');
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
  $('authLoading').hidden = false;
  $('authCard').hidden = true;
  // Let people start locally even on a very slow network. Only a current,
  // uncancelled session check may switch this page into a signed-in account.
  const timer = setTimeout(() => { if (bootCheck === controller) showCard(); }, 700);
  try {
    const data = await authRequest(undefined, {signal:controller.signal});
    if (bootCheck !== controller || entered) return;
    if (data.user) await enter(data.user);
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
