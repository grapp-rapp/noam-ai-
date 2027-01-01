// Only portable static text files belong in the editor, ZIP or deploy payload.
// The compiler reads strings only. Preview the result in the studio's sandbox.
const extensions = /\.(?:html?|css|m?js|json|txt|md|csv|glsl|frag|vert|wgsl)$/i;
const reserved = /^(?:api|node_modules|__proto__|prototype|constructor|con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
const config = /^(?:(?:package(?:-lock)?|npm-shrinkwrap|vercel|now|firebase|tsconfig|jsconfig|deno|composer|netlify)\.json|(?:middleware|proxy|instrumentation|server|config|.*\.config)\.(?:m?js|json))$/i;
const LIMIT = 1000000;
export function validPath(path) {
  if (typeof path !== 'string' || path.length > 180 || !extensions.test(path)) return false;
  return path.split('/').every(part =>
    part.length <= 80 && /^[a-z0-9_-][a-z0-9_.-]*$/i.test(part) &&
    !part.endsWith('.') && !reserved.test(part) && !config.test(part)
  );
}

export function validateFiles(files) {
  if (!files || typeof files !== 'object' || Array.isArray(files) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(files)) ||
      !Object.hasOwn(files, 'index.html')) throw Error('The project needs index.html.');
  const paths = Object.keys(files);
  if (!paths.includes('index.html')) throw Error('The project needs index.html.');
  if (paths.length > 96) throw Error('Keep up to 96 files in one project.');
  const names = new Set(), folders = new Set(), clean = {};
  let total = 0;
  for (const path of paths) {
    if (!validPath(path)) throw Error('Unsupported or unsafe file path “' + path.slice(0, 190) + '”.');
    const key = path.toLowerCase();
    if (names.has(key) || folders.has(key)) throw Error('Duplicate file or folder name “' + path + '”.');
    const parts = key.split('/');
    for (let i = 1; i < parts.length; i++) {
      const folder = parts.slice(0, i).join('/');
      if (names.has(folder)) throw Error('A file already uses the folder name “' + folder + '”.');
      folders.add(folder);
    }
    const value = files[path];
    if (typeof value !== 'string' || value.includes('\0')) throw Error('Use plain text in ' + path + '.');
    total += value.length;
    if (total > LIMIT) throw Error('The project exceeds 1,000,000 characters. Shorten a source file first.');
    names.add(key);
    clean[path] = value;
  }
  return clean;
}

function attrs(tag) {
  const map = Object.create(null);
  const attr = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  attr.lastIndex = tag.search(/[\s>]/);
  let m;
  while ((m = attr.exec(tag))) {
    map[m[1].toLowerCase()] ??= m[2] ?? m[3] ?? m[4] ?? '';
  }
  return map;
}

function localPath(ref) {
  const path = ref.trim().split(/[?#]/, 1)[0].replace(/^\.\//, '');
  if (!validPath(path)) throw Error('Use a local project path for “' + ref.slice(0, 100) + '”.');
  return path;
}

// Walk real tags in the entry file without constructing a DOM that could load
// resources. Skip comments, inline code and strings that happen to contain tags.
function rewrite(html, asset) {
  let cursor = 0, result = '', bodyEnd = -1;
  while (cursor < html.length) {
    const start = html.indexOf('<', cursor);
    if (start < 0) break;
    result += html.slice(cursor, start);
    if (html.startsWith('<!--', start)) {
      const end = html.indexOf('-->', start + 4);
      cursor = end < 0 ? html.length : end + 3;
      result += html.slice(start, cursor);
      continue;
    }
    const head = /^<\/?([a-z][\w:-]*)\b/i.exec(html.slice(start, start + 128));
    if (!head) { result += '<'; cursor = start + 1; continue; }
    let quote = '';
    cursor = start + head[0].length;
    while (cursor < html.length) {
      const c = html[cursor++];
      if (quote) { if (c === quote) quote = ''; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
    }
    const tag = html.slice(start, cursor), name = head[1].toLowerCase();
    if (tag.startsWith('</')) {
      if (name === 'body') bodyEnd = result.length;
      result += tag;
      continue;
    }
    if (['script','style','textarea','title','xmp','iframe','noscript'].includes(name)) {
      const close = new RegExp('</' + name + '\\s*>', 'ig');
      close.lastIndex = cursor;
      cursor = close.exec(html) ? close.lastIndex : html.length;
    }
    const original = html.slice(start, cursor);
    if (name === 'script' || name === 'link') {
      const props = attrs(tag);
      if (name === 'script' && 'src' in props) {
        result += asset(localPath(props.src), 'script', props, original);
        continue;
      }
      if (name === 'link' && /(?:^|\s)stylesheet(?:\s|$)/i.test(props.rel) && 'href' in props) {
        result += asset(localPath(props.href), 'style', props, original);
        continue;
      }
    }
    result += original;
  }
  result += html.slice(cursor);
  return {html:result, at:bodyEnd < 0 ? result.length : bodyEnd};
}

export function bundleFiles(input) {
  const files = validateFiles(input);
  let deferred = '', expanded = 0;
  const {html, at} = rewrite(files['index.html'], (name, type, props) => {
    if (!Object.hasOwn(files, name)) throw Error('Add ' + name + ' or correct its path in index.html.');
    if (type === 'script' ? !/\.m?js$/i.test(name) : !/\.css$/i.test(name)) {
      throw Error('Incorrect file type for ' + name + '.');
    }
    // Keep HTML end tags inside JS/CSS strings from ending the surrounding tag.
    const text = files[name].replace(type === 'script' ? /<\/script/ig : /<\/style/ig,
      match => '<\\/' + match.slice(2));
    // Preserve inert scripts and stylesheet media queries. Do not transfer
    // event handlers or integrity/crossorigin flags to an inline resource.
    const allowed = type === 'style' ? ['type', 'id', 'media'] : ['type', 'id', 'nomodule'];
    const attributes = allowed.filter(key => key in props).map(key =>
      ' ' + key + '="' + props[key].replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;') + '"'
    ).join('');
    const content = type === 'script' && text.includes('<!--')
      ? text.replace(/<script(?=[\s/>])/ig, word => '\\x3c' + word.slice(1)) : text;
    const source = '<' + type + attributes + '>\n' + content + '\n</' + type + '>';
    expanded += source.length;
    if (expanded > 1150000) throw Error('Repeated imports make this project too large for preview.');
    if (type === 'script' && 'defer' in props) { deferred += source; return ''; }
    return source;
  });
  if (html.length + deferred.length > 1150000) throw Error('The combined page exceeds 1,150,000 characters.');
  return html.slice(0, at) + deferred + html.slice(at);
}

// Mount beside the existing Copy button. The host is hidden for single documents.
export function fileEditor({host, textarea, onChange, onSelect = () => {}}) {
  host.classList.add('project-files');
  host.hidden = true;
  const legacy = host.parentElement?.querySelector(':scope > span');
  const placeholder = textarea.placeholder;
  const originalLabel = textarea.getAttribute('aria-label');
  host.innerHTML = `
    <select aria-label="Project files" title="Switch files"></select>
    <span class="pf-count"></span>
    <button type="button" class="pf-add" title="New file" aria-label="New file">+</button>
    <button type="button" class="pf-delete" title="Delete file" aria-label="Delete file">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15M10 10v7m4-7v7"/></svg>
    </button>
    <dialog class="pf-dialog" aria-label="New project file">
      <form>
        <h2>New file</h2>
        <label>File name<input autofocus required autocomplete="off" maxlength="180" placeholder="scripts/player.js" spellcheck="false"></label>
        <label class="pf-link"><input type="checkbox" checked> Link in index.html</label>
        <p>Use .js for scripts and .css for styles. You can also add text or JSON data.</p>
        <p class="pf-warning" role="alert"></p>
        <div><button type="button" class="muted-btn">Cancel</button><button type="submit" class="primary">Create file</button></div>
      </form>
    </dialog>
  `;
  const find = s => host.querySelector(s);
  const chooser = find('select'), add = find('.pf-add'), remove = find('.pf-delete');
  const modal = find('dialog'), form = find('form'), nameInput = find('input');
  const link = find('input[type=checkbox]'), warning = find('.pf-warning');
  let files = null, current = '', busy = false;
  const positions = new Map();

  function setBusy(value) {
    busy = !!value;
    add.disabled = busy || !files || Object.keys(files).length >= 96;
    remove.disabled = busy || !files || current === 'index.html';
    textarea.readOnly = busy;
    chooser.disabled = busy;
    if (busy && modal.open) modal.close();
  }

  function remember() {
    if (files && current) positions.set(current, {
      start:textarea.selectionStart, end:textarea.selectionEnd,
      top:textarea.scrollTop, left:textarea.scrollLeft
    });
  }
  function select(path) {
    if (!files || !Object.hasOwn(files, path)) return;
    current = path;
    chooser.value = path;
    chooser.title = path;
    if (textarea.value !== files[path]) textarea.value = files[path];
    textarea.placeholder = 'Write ' + path + ' here…';
    textarea.setAttribute('aria-label', 'Editing ' + path);
    const pos = positions.get(path);
    textarea.setSelectionRange(pos?.start || 0, pos?.end || 0);
    textarea.scrollTop = pos?.top || 0;
    textarea.scrollLeft = pos?.left || 0;
    setBusy(busy);
  }

  function populate(path) {
    const names = Object.keys(files).sort((a,b) => a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b));
    chooser.replaceChildren(...names.map(name => new Option(name, name)));
    find('.pf-count').textContent = names.length + (names.length === 1 ? ' file' : ' files');
    select(Object.hasOwn(files, path) ? path : 'index.html');
  }
  function show(next, path = 'index.html') {
    if (modal.open) modal.close();
    if (!next) {
      files = null;
      current = '';
      host.hidden = true;
      if (legacy) legacy.hidden = false;
      textarea.placeholder = placeholder;
      if (originalLabel !== null) textarea.setAttribute('aria-label', originalLabel);
      else textarea.removeAttribute('aria-label');
      return;
    }
    const clean = validateFiles(next);
    const preserve = files && current === path && textarea.value === clean[path];
    if (preserve) remember();
    else positions.clear();
    files = clean;
    if (legacy) legacy.hidden = true;
    host.hidden = false;
    populate(path);
  }
  function change(next, path, rebuild) {
    const clean = validateFiles(next);
    onChange(clean, path);
    files = clean;
    if (rebuild) {
      populate(path);
      onSelect(current);
    }
  }
  textarea.addEventListener('input', () => {
    if (!files) return;
    if (busy) { textarea.value = files[current]; return; }
    try {
      change({...files, [current]:textarea.value}, current, false);
    } catch (e) {
      const at = Math.min(textarea.selectionStart, files[current].length);
      textarea.value = files[current];
      textarea.setSelectionRange(at, at);
      window.alert(e.message);
    }
  });
  chooser.onchange = () => {
    remember();
    select(chooser.value);
    onSelect(current);
  };
  add.onclick = () => {
    if (!files || busy) return;
    form.reset();
    warning.textContent = '';
    link.disabled = true;
    modal.showModal();
  };
  find('.muted-btn').onclick = () => modal.close();
  nameInput.oninput = () => {
    warning.textContent = '';
    link.disabled = !/\.(?:css|js)$/i.test(nameInput.value.trim());
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (!files || busy) return;
    const name = nameInput.value.trim();
    try {
      if (!validPath(name)) throw Error('Use a relative file name like player.js or styles/game.css.');
      if (Object.hasOwn(files, name)) throw Error('That file already exists.');
      const next = {...files, [name]:''};
      if (link.checked && !link.disabled) {
        const css = /\.css$/i.test(name);
        const tag = css ? '<link rel="stylesheet" href="./' + name + '">' :
          '<script src="./' + name + '"></script>';
        const html = files['index.html'];
        const marker = css ? /<\/head\s*>/i : /<\/body\s*>/i;
        next['index.html'] = marker.test(html) ? html.replace(marker, end => tag + '\n' + end) :
          (css ? tag + '\n' + html : html + '\n' + tag);
      }
      remember();
      change(next, name, true);
      modal.close();
      textarea.focus();
    } catch (e) { warning.textContent = e.message; }
  };
  remove.onclick = () => {
    if (!files || busy || current === 'index.html') return;
    if (!window.confirm('Delete ' + current + ' and its script or stylesheet tags from index.html?')) return;
    try {
      const next = {...files};
      delete next[current];
      next['index.html'] = rewrite(files['index.html'], (path, type, props, tag) => path === current ? '' : tag).html;
      positions.delete(current);
      change(next, 'index.html', true);
    } catch (e) { window.alert(e.message); }
  };
  return {show, selected:() => current || 'index.html', setBusy};
}
