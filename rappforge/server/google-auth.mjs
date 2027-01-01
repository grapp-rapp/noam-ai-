// Google Identity Services web login uses a public OAuth web client ID.
// The server verifies the signed ID token using Google's own library.
import {randomBytes,timingSafeEqual} from 'node:crypto';
const cookieName='__Host-rappforge-google';
const ttl=900;
let client;
export const googleEnabled=id=>typeof id==='string'&&/^[0-9]{3,32}(?:-[A-Za-z0-9_-]{3,180})?\.apps\.googleusercontent\.com$/.test(id);
export async function verifyGoogle({credential,clientId}){
 if(!client){
  const {OAuth2Client}=await import('google-auth-library');
  client=new OAuth2Client();
 }
 const ticket=await client.verifyIdToken({idToken:credential,audience:clientId});
 return ticket.getPayload();
}
function sign({mac,origin,clientId},stamp,nonce){
 return mac('google-challenge',JSON.stringify([origin,clientId,stamp,nonce]));
}
export function googleChallenge(options){
 const stamp=String(options.now());
 const nonce=randomBytes(32).toString('base64url');
 const signature=sign(options,stamp,nonce);
 return {
  nonce,
  cookie:cookieName+'='+[stamp,nonce,signature].join('.')+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+ttl
 };
}
export function readChallenge(options,header){
 const raw=String(header||'').split(';').map(p=>p.trim()).find(p=>p.startsWith(cookieName+'='))?.slice(cookieName.length+1);
 const match=raw?.match(/^(\d{1,16})\.([A-Za-z0-9_-]{43})\.([0-9a-f]{64})$/);
 if(!match)return null;
 const [,stamp,nonce,signature]=match,age=options.now()-Number(stamp);
 if(age<0||age>=ttl*1000)return null;
 if(!timingSafeEqual(Buffer.from(sign(options,stamp,nonce)),Buffer.from(signature)))return null;
 return nonce;
}
export function googleIdentity({now,clientId,mac},claims,nonce){
 // The official verifier checks the signature, issuer, expiry and audience.
 // Require a fresh, browser-bound challenge and one unambiguous audience.
 const time=Math.floor(now()/1000);
 if(!nonce||!claims||!['accounts.google.com','https://accounts.google.com'].includes(claims.iss)||
    claims.aud!==clientId||claims.nonce!==nonce||claims.azp&&claims.azp!==clientId||
    !Number.isSafeInteger(claims.iat)||!Number.isSafeInteger(claims.exp)||
    claims.exp<=time||claims.iat>time+60||time-claims.iat>ttl+60||
    typeof claims.sub!=='string'||!claims.sub||claims.sub.length>255||
    claims.email_verified!==true||typeof claims.email!=='string'||!/^[^@\s]+@[^@\s]+$/.test(claims.email))return null;
 // Account key depends only on the Google subject. A changed email address,
 // a matching password username or an email alias never links two accounts.
 const key=mac('google-subject',claims.sub);
 const display=claims.email.split('@')[0].replace(/[^a-zA-Z0-9._+-]/g,'').slice(0,24)||'Player';
 return {key,username:display};
}
