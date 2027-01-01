// Runs on the Google sign-in document only. The GIS credential is sent directly
// to the same-origin server for verification, never logged or persisted in JS.
import {authRequest} from './cloud-client.mjs?v=13';

const root = document.getElementById('googleButton');
const status = document.getElementById('googleStatus');
const retry = document.getElementById('googleRetry');
retry.onclick = () => location.reload();

let locked = false;
function error(message) {
  locked = true;
  root.replaceChildren();
  status.textContent = message;
  retry.hidden = false;
}
function loadGoogle() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => {
      script.remove();
      reject(Error('Sign-in provider timed out.'));
    }, 12000);
    script.async = true;
    script.src = 'https://accounts.google.com/gsi/client';
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    script.onerror = () => {
      clearTimeout(timer);
      reject(Error('Sign-in provider unavailable.'));
    };
    script.onload = () => {
      clearTimeout(timer);
      resolve(globalThis.google?.accounts?.id);
    };
    document.head.appendChild(script);
  });
}
async function signIn(response) {
  if (locked) return;
  if (typeof response?.credential !== 'string' || !response.credential) {
    error('Google didn’t return a sign-in response. Please try again.');
    return;
  }
  locked = true;
  root.hidden = true;
  status.textContent = 'Verifying your Google account…';
  try {
    const result = await authRequest({action:'google', credential:response.credential});
    if (result.user.provider !== 'google' || !result.user.id) {
      error('The sign-in response was incomplete. Please try again.');
      return;
    }
    status.textContent = 'Opening your workspace…';
    location.replace('/');
  } catch (e) {
    error(e.status === 401 ? 'Your sign-in expired or could not be verified. Choose Try again to restart.' :
      e.message || 'We couldn’t finish signing you in. Try again or use a RappForge username.');
  }
}

async function start() {
  let data;
  try {
    data = await authRequest();
  } catch (e) {
    error(e.message);
    return;
  }
  if (data.user) { location.replace('/'); return; }
  if (!data.googleClientId || !data.googleNonce) {
    error('Google sign-in is unavailable here. Go back to use a username or start as a guest.');
    return;
  }
  try {
    const id = await loadGoogle();
    id.initialize({
      client_id:data.googleClientId, nonce:data.googleNonce, callback:signIn,
      auto_select:false, button_auto_select:false, ux_mode:'popup', use_fedcm_for_button:true
    });
    id.renderButton(root, {
      type:'standard', theme:'outline', size:'large', text:'continue_with',
      shape:'rectangular', width:Math.min(400, Math.floor(root.getBoundingClientRect().width))
    });
    if (locked) return;
    status.textContent = '';
    // A blocked third-party frame should not leave a blank sign-in screen.
    setTimeout(() => {
      if (locked) return;
      if (!root.childElementCount) {
        error('Google sign-in could not load. Enable pop-ups for this site or use your RappForge username.');
      } else {
        status.textContent = 'If the account chooser doesn’t open, allow pop-ups for this site or use a RappForge username.';
        retry.hidden = false;
      }
    }, 12000);
  } catch {
    error('Google sign-in couldn’t load. Check your connection or use your RappForge username.');
  }
}
start();
