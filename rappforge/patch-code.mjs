// Conservative, local edits for a single custom HTML file. Keep original offsets
// and splice literal values only. Unrecognized or ambiguous requests fall through.
const colors = new Set('black white silver gray grey red maroon orange yellow gold green lime olive teal aqua cyan blue navy purple violet indigo magenta fuchsia pink coral turquoise transparent'.split(' '));
const validColor = value => colors.has(value.toLowerCase()) || /^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(value);
const blank = text => ' '.repeat(text.length);
const fields = new Set(['score','targetscore','winscore','maxscore','goal','lives','maxlives','speed','playerspeed','enemyspeed','health','maxhealth','gravity','jumppower']);
const key = text => text.replace(/[ _]/g,'').toLowerCase();

export function fastEdit(html,brief) {
  if (!html || typeof html !== 'string' || typeof brief !== 'string' || brief.length > 240) return null;
  const text = brief.trim().replace(/^please\s+/i,'').replace(/[.]$/,'');
  const rename = text.match(/^(?:rename (?:the game|it) to|(?:set|change) (?:the )?(?:game )?title to|(?:call|name) it) (.+)$/i);
  const replace = text.match(/^(?:replace|change) "([^"<>\n]{1,80})" (?:with|to) "([^"<>\n]{1,80})"$/i);
  const color = text.match(/^(?:set|change|make) (?:the )?(?:(body|canvas|page) )?(background(?: colou?r)?|text colou?r)(?: from (#?\w+))? (?:to )?(#?\w+)$/i);
  const number = text.match(/^(?:change|set) (?:the )?([a-z_]+(?: [a-z]+)?)(?: from (\d+))? to (0|[1-9]\d{0,5})$/i);
  if (!rename && !replace && !color && !number) return null;

  const scripts = [], styles = [];
  // Mask comments, raw text blocks and attributes so text inside a script,
  // string or example cannot be mistaken for a real title, label or CSS rule.
  const tags = html.replace(/<!--[\s\S]*?-->|<(script|style|textarea|template|noscript)\b([^>]*)>([\s\S]*?)<\/\1\s*>|<[^<>]*>/gi,
    (tag,type,attrs,body,offset) => {
      if (type) {
        if (!attrs.trim() && /^(script|style)$/i.test(type)) {
          const start = offset + tag.indexOf('>') + 1;
          (/^style$/i.test(type) ? styles : scripts).push({body,start});
        }
        return blank(tag);
      }
      if (tag.startsWith('<!--')) return blank(tag);
      return tag.replace(/"[^"]*"|'[^']*'/g,blank);
    });
  function patch(at,old,next,summary) {
    if (old === next || html.slice(at,at+old.length) !== old) return null;
    return {html:html.slice(0,at)+next+html.slice(at+old.length),summary};
  }
  if (rename || replace) {
    const name = rename?.[1];
    if (name && !/^(?:"[^"<>\n]{1,80}"|[\p{L}\d][\p{L}\d '&:!._-]{0,79})$/u.test(name)) return null;
    if (name && !name.startsWith('"') && /\b(and|also|then|with|from|but)\b/i.test(name)) return null;
    const next = (name ? name.replace(/^"|"$/g,'') : replace[2]).trim().replaceAll('&','&amp;');
    if (!next) return null;
    const nodes = [...tags.matchAll(/<(title|h[1-6]|button|p|span)\b[^>]*>([^<>]*)<\/\1\s*>/gi)]
      .filter(m => rename ? /^title$/i.test(m[1]) : m[2].trim() === replace[1]);
    if (nodes.length !== 1) return null;
    const m = nodes[0], old = m[2].trim();
    if (!old.trim() || (rename && tags.indexOf(old) !== tags.lastIndexOf(old))) return null;
    return patch(m.index + m[0].indexOf(old,m[0].indexOf('>')+1),old,next,rename?'Updated the page title.':'Updated one text label.');
  }

  const hits = [];
  if (color) {
    const [,scope,property,old,value] = color.map(v=>v?.toLowerCase());
    if (!validColor(value) || (old && !validColor(old))) return null;
    const selector = scope === 'page' ? 'body' : scope;
    for (const {body,start} of styles) {
      const css = body.replace(/\/\*[\s\S]*?\*\//g,blank);
      if (/["'@]/.test(css)) return null;
      for (const rule of css.matchAll(/(?:^|\})\s*(body|canvas|html)\s*\{([^{}]*)(?=\})/gi)) {
        if (selector && rule[1].toLowerCase() !== selector) continue;
        for (const m of rule[2].matchAll(/(?:^|;)\s*(background(?:-color)?|color)\s*:\s*([^;]*)/gi)) {
          if ((property.startsWith('text')) !== (m[1].toLowerCase() === 'color')) continue;
          const current = m[2].trim();
          if (!validColor(current) || (old && current.toLowerCase() !== old)) return null;
          hits.push([start + rule.index + rule[0].indexOf('{') + 1 + m.index + m[0].lastIndexOf(current),current,value,'Updated the '+rule[1]+' '+property+'.']);
        }
      }
    }
  } else if (number) {
    const [,label,old,value] = number;
    if (!fields.has(key(label))) return null;
    let assignments = 0;
    for (const {body,start} of scripts) {
      const js = body.replace(/\/\/[^\n\r]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g,blank);
      for (const m of js.matchAll(/(?<![\w$])([\w$]+)\s*=(?!=|>)/g)) {
        if (key(m[1]) === key(label) && ++assignments > 1) return null;
      }
      for (const m of js.matchAll(/(?:^|[;{}])\s*(?:let|const|var)\s+([\w$]+)\s*=\s*(0|[1-9]\d*)(?=\s*[,;]|\s*$)/g)) {
        if (key(m[1]) !== key(label)) continue;
        if (old && old !== m[2]) return null;
        hits.push([start+m.index+m[0].length-m[2].length,m[2],value,'Changed '+m[1]+' from '+m[2]+' to '+value+'.']);
      }
    }
  }
  return hits.length === 1 ? patch(...hits[0]) : null;
}
