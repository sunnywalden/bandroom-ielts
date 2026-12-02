// Mounted production page: the auth wall must recover in-tab once the session
// is healthy again. Regression for the 2026-11-30 owner report: clicking
// 登录学习空间 opened a new tab that rendered the identical wall (the
// /signin-with-chatgpt compatibility route only bounces to /), and a locked tab
// never re-read the checkpoint on its own, so a transient 401/opaqueredirect
// locked the page forever even after login succeeded elsewhere.
import assert from 'node:assert/strict';
import {test,beforeEach,afterEach} from 'node:test';
import {JSDOM} from 'jsdom';
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
const require=createRequire(import.meta.url),wrangler=createRequire(require.resolve('wrangler/package.json'));
mkdirSync('.sites-runtime/tests',{recursive:true});
await wrangler('esbuild').build({entryPoints:['app/studio.tsx'],bundle:true,platform:'node',format:'esm',outfile:'.sites-runtime/tests/auth-recovery-studio.mjs',packages:'external',loader:{'.css':'empty'}});
const dom=new JSDOM('<div id="root"></div>',{url:'https://fixture.example/',pretendToBeVisual:true});
for(const key of ['window','document','navigator','HTMLElement','HTMLTextAreaElement','Event','MouseEvent','localStorage'])
 Object.defineProperty(globalThis,key,{configurable:true,value:dom.window[key]});
window.scrollTo=()=>{};globalThis.IS_REACT_ACT_ENVIRONMENT=true;
dom.window.HTMLMediaElement.prototype.pause=()=>{};
dom.window.HTMLMediaElement.prototype.load=()=>{};
dom.window.HTMLMediaElement.prototype.play=async()=>{};
const {createElement,act}=await import('react'),{createRoot}=await import('react-dom/client');
const {default:Studio}=await import('../.sites-runtime/tests/auth-recovery-studio.mjs');
// Capture the wall's recovery interval so tests can drive one tick at a time.
const realSetInterval=globalThis.setInterval,realClearInterval=globalThis.clearInterval;
const WALL_INTERVAL=60000,intervalToken={};
let wallTick;
globalThis.setInterval=(fn,ms,...args)=>{
 if(ms===WALL_INTERVAL){wallTick=fn;return intervalToken}
 return realSetInterval(fn,ms,...args);
};
globalThis.clearInterval=id=>{
 if(id===intervalToken){wallTick=undefined;return}
 realClearInterval(id);
};
const response=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
let root,state,revision,calls,stateMode;
const text=()=>document.body.textContent;
const flush=async()=>act(async()=>{await sleep(15)});
const primaryLink=()=>document.querySelector('a.primary');
const setVisibility=value=>Object.defineProperty(document,'visibilityState',{configurable:true,value});
async function mount(){root=createRoot(document.getElementById('root'));await act(async()=>root.render(createElement(Studio)));await flush()}
async function unmount(){if(root){await act(async()=>root.unmount());root=null}}
beforeEach(()=>{
 localStorage.clear();calls=[];stateMode='auth';revision=21;
 setVisibility('visible');
 state={version:1,day:12,stage:'write',finished:false,completed:Array.from({length:11},(_,i)=>i+1),checked:{11:'2026-11-09'},started:{11:'2026-11-02',12:'2026-11-09'},exam:'未选择',practice:{},entries:{11:{},12:{writeOriginal:'Independent original answer.',writeCondition:'独立 · 未计时'}}};
 globalThis.fetch=async(url,init={})=>{
  calls.push([url,init]);
  if(url==='/api/state'&&!init.method){
   if(stateMode==='auth')return response(401,{error:'sign_in_required'});
   return response(200,{account:'fixture-auth-recovery',revision,state:structuredClone(state)});
  }
  if(url==='/api/coach')return response(200,{account:'fixture-auth-recovery',extras:{},feedback:[],reviewLinks:[],reviewTasks:[],rechecks:[]});
  if(url==='/api/speaking/progress')return response(200,{points:[],legacyCount:0,truncated:false,windowDays:180,generatedAt:'2026-11-22T00:00:00.000Z',metricCounts:{speechRatio:0,longPauseRatio:0,grammarIssues:0,selfListenWords:0}});
  if(url==='/mcp'){const body=JSON.parse(init.body);return response(200,{jsonrpc:'2.0',id:body.id,result:{content:[{type:'text',text:JSON.stringify({saved:true})}]}})}
  throw Error('Unexpected fixture request '+url);
 };
});
afterEach(async()=>{await unmount()});
test('auth wall primary action recovers in the same tab, not a dead-end new tab',async()=>{
 await mount();
 assert.match(text(),/登录已过期/);
 const link=primaryLink();
 assert.ok(link,'auth wall shows the primary sign-in action');
 assert.equal(link.getAttribute('target'),null,'same-tab recovery: a new tab only re-renders the wall when the session is already valid');
 assert.match(link.getAttribute('href'),/^\/cdn-cgi\/access\/login\?redirect_url=/, 'full-page Access login carries the return path');
 assert.match(decodeURIComponent(link.getAttribute('href')),/redirect_url=\//, 'return path is same-site');
});
test('a locked tab re-reads the checkpoint on focus and unlocks once the session is healthy',async()=>{
 await mount();
 assert.match(text(),/登录已过期/);
 stateMode='ok';
 await act(async()=>{window.dispatchEvent(new dom.window.Event('focus'))});
 await flush();
 assert.doesNotMatch(text(),/登录已过期/,'wall must clear without a manual re-read');
 assert.match(text(),/今日练习/,'app shell restored');
});
test('a locked visible tab re-reads on the recovery interval; a hidden tab does not',async()=>{
 await mount();
 assert.match(text(),/登录已过期/);
 stateMode='ok';
 setVisibility('hidden');
 const before=calls.length;
 await act(async()=>{wallTick?.()});
 await flush();
 assert.equal(calls.length,before,'hidden tabs must not poll the checkpoint');
 assert.match(text(),/登录已过期/);
 setVisibility('visible');
 assert.ok(wallTick,'recovery interval armed while locked');
 await act(async()=>{wallTick()});
 await flush();
 assert.doesNotMatch(text(),/登录已过期/);
 assert.match(text(),/今日练习/);
});
