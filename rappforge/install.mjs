let pending=null;
const button=document.getElementById('installApp');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pending=event;if(button)button.hidden=false});
if(button)button.onclick=async()=>{if(!pending)return;await pending.prompt();await pending.userChoice;pending=null;button.hidden=true};
window.addEventListener('appinstalled',()=>{pending=null;if(button)button.hidden=true});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
