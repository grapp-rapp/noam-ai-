// Shared by the login screen and the workspace. This module never boots the UI.
let account = null;
export function getAccount() { return account; }
export function setAccount(user) {
  if (user !== null && (!user?.id || !user?.username ||
      typeof user.id !== 'string' || typeof user.username !== 'string')) {
    throw new Error('The account service did not return a valid session. Please sign in again.');
  }
  account = user ? Object.freeze({...user}) : null;
}

async function request(path, method, body, {timeout, signal, id} = {}) {
  const auth = path === '/api/auth';
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, {once:true});
  const timer = setTimeout(abort, timeout ?? 20000);
  const unavailable = auth
    ? 'The account service is unavailable. Retry or continue as a guest.'
    : 'Cloud sync is unavailable. Your local copy is kept.';
  try {
    const headers = {'Accept':'application/json'};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (id) headers['X-RappForge-Account'] = id;
    let response, data;
    try {
      response = await fetch(path, {
        method, cache:'no-store', credentials:'same-origin', headers,
        signal:controller.signal, body:body !== undefined ? JSON.stringify(body) : undefined
      });
      data = await response.json();
    } catch {
      if (controller.signal.aborted) {
        throw new Error(auth
          ? 'The account service took too long. Check your connection and retry, or continue as a guest.'
          : 'Cloud sync timed out. Your local copy is kept.');
      }
      throw new Error(unavailable);
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(unavailable);
    if (!response.ok) {
      const message = typeof data.error === 'string' && data.error ? data.error : unavailable;
      const error = new Error(message);
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export async function authRequest(body, options = {}) {
  const ending = body?.action === 'logout' || body?.action === 'delete';
  const data = await request('/api/auth', body ? 'POST' : 'GET', body, {
    timeout: body ? 20000 : 8000, ...options, id: ending ? account?.id : undefined
  });
  if (!Object.hasOwn(data, 'user') || (body && !ending && !data.user)) {
    throw new Error('No account session received. Please retry.');
  }
  return data;
}

export async function endAccount(action = 'logout', password = '', onSuccess = () => {}) {
  if (account?.guest) {
    if (action !== 'logout') throw new Error('Guest mode has no cloud account.');
  } else {
    await authRequest({action, ...(action === 'delete' ? {password} : {})});
  }
  onSuccess();
  setAccount(null);
  document.getElementById('appShell').hidden = true;
  location.reload();
}

export async function cloudRequest(method = 'GET', body) {
  if (!account || account.guest) throw new Error('Sign in to use cloud sync.');
  const result = await request('/api/workspace', method, body, {id:account.id});
  if (!Object.hasOwn(result, 'revision') || (method === 'GET' && !Object.hasOwn(result, 'workspace'))) {
    throw new Error('Invalid sync response. Your local copy is kept.');
  }
  return result;
}
