// Check source, built web files and bundled Android assets. URLs in SDK download
// configuration, licenses and XML namespace declarations are not runtime traffic.
import fs from 'node:fs';
import path from 'node:path';
const roots=['src','dist','android/app/src'];
const skip=new Set(['build','.gradle','node_modules']);
function* scan(root){for(const d of fs.readdirSync(root,{withFileTypes:true})){
 const f=path.join(root,d.name);if(d.isDirectory()&&!skip.has(d.name))yield* scan(f);
 else if(d.isFile()&&/\.(?:[cm]?js|html|css|json|xml|svg|java|kt)$/.test(f))yield f;
}}
const rules=[
 ['external media, styles or scripts',/<(?:script|link|img|iframe|source|audio|video|image|use)\b[^>]*\b(?:src|srcset|href|poster)\s*=\s*["'`](?:https?:)?\/\//gi],
 ['external CSS import',/@import\s+(?:url\()?\s*["']?(?:https?:)?\/\//gi],
 ['external CSS url',/url\(\s*["']?(?:https?:)?\/\/[a-z]/gi],
 ['CDN or hosted font',/(?:fonts\.(?:googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|cdn\.skypack\.dev|esm\.sh|d3js\.org\/d3)/gi],
 ['network request to a literal URL',/\b(?:fetch|importScripts|WebSocket|EventSource|sendBeacon|loadUrl)\(\s*["'`](?:https?|wss?):\/\//gi],
 ['remote WebView URL',/"url"\s*:\s*"https?:\/\//gi],
];
const files=roots.flatMap(r=>[...scan(r)]);const never=files.flatMap(f=>{
 const body=fs.readFileSync(f,'utf8');return rules.flatMap(([rule,re])=>[...body.matchAll(re)].map(m=>`${f}: ${rule}: ${m[0].slice(0,90)}`));
});
const html=fs.readFileSync('dist/index.html','utf8');if(!/Content-Security-Policy[^>]+connect-src 'none'/.test(html))never.push('dist/index.html: missing deny-network CSP');
if(never.length){console.error(never.join('\n'));process.exitCode=1;}else console.log(`Offline check passed: ${files.length} source/web/Android files, no external runtime or CDN references; deny-network CSP present.`);
