// Both are first-party production aliases for the same Vercel project.
// Still require same-origin requests, never accept arbitrary Origin/Host.
const primary='rappforge-game-lab.vercel.app';
const alternate='rappforge-game-lab-gershon-rapp-s-projects.vercel.app';
export function allowedOrigin(headers={}){
 const host=String(headers.host||'').toLowerCase();
 return 'https://'+(host===alternate?alternate:primary);
}
