const $=id=>document.getElementById(id);
let account=null,mode='login',authBusy=false,entered=false;
export function getAccount(){return account}
async function request(body){
 let result;
 try{result=await fetch('/api/auth',{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})}catch{throw Error('Could not connect to the account service. Please retry.')}
 const data=await result.json().catch(()=>({error:'Account service is unavailable.'}));
 if(!result.ok)throw Error(data.error||'Could not complete account request.');
 return data;
}
function status(msg){$('authStatus').textContent=msg}
function setMode(next){if(authBusy)return;mode=next;let signup=next==='signup';$('loginTab').classList.toggle('selected',!signup);$('signupTab').classList.toggle('selected',signup);$('authTitle').textContent=signup?'Create your account.':'Welcome back.';$('authDescription').textContent=signup?'Choose a username and password to get started.':'Sign in to open your game lab.';$('authSubmit').textContent=signup?'Create account':'Sign in';$('confirmField').hidden=!signup;$('authConfirm').required=signup;$('authPassword').autocomplete=signup?'new-password':'current-password';$('authHelp').hidden=!signup;status('')}
async function enter(user){
 if(entered)return;entered=true;account=user;
 $('authPage').hidden=true;$('appShell').hidden=false;
 try{await import('./app.js?v=12')}catch{entered=false;$('appShell').hidden=true;$('authPage').hidden=false;$('authCard').hidden=false;$('authLoading').hidden=true;status('The workspace could not start. Refresh the page and try again.')}
}
export async function endAccount(action='logout',password='',onSuccess=()=>{}){
 await request({action,...(action==='delete'?{password}:{})});onSuccess();$('appShell').hidden=true;location.reload();
}
$('loginTab').onclick=()=>setMode('login');$('signupTab').onclick=()=>setMode('signup');
$('showPassword').onclick=()=>{let show=$('authPassword').type==='password';$('authPassword').type=show?'text':'password';$('showPassword').textContent=show?'Hide':'Show';$('showPassword').setAttribute('aria-label',show?'Hide password':'Show password')};
$('authForm').onsubmit=async e=>{
 e.preventDefault();if(authBusy)return;let username=$('authUsername').value.trim(),password=$('authPassword').value;
 if(mode==='signup'&&password!==$('authConfirm').value){status('Passwords do not match.');return}
 authBusy=true;$('authSubmit').disabled=true;$('loginTab').disabled=true;$('signupTab').disabled=true;status(mode==='signup'?'Creating your account…':'Signing in…');
 try{let data=await request({action:mode,username,password});if(!data.user)throw Error('No account session received.');$('authPassword').value=$('authConfirm').value='';await enter(data.user)}
 catch(e){status(e.message)}finally{password='';authBusy=false;$('authSubmit').disabled=false;$('loginTab').disabled=false;$('signupTab').disabled=false}
};
async function boot(){try{const data=await request();if(data.user){await enter(data.user);return}}catch(e){status(e.message)}$('authLoading').hidden=true;$('authCard').hidden=false}
boot();
