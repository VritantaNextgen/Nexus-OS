/* ---------- coding judge: runs a student's solve() against a problem's hidden tests (tests hub, interview shelf) ----------
   Python runs in Pyodide (the playground's CDN build) inside a Web Worker that is loaded once and kept; JavaScript runs
   in its own Worker. Every test has a time limit: a test that runs over is stopped by terminating the worker (without
   cross-origin isolation a running Python loop cannot be interrupted any other way), reported as a timeout, and a fresh
   worker carries on with the next test. After two timeouts the remaining tests are skipped.
   JUDGE.run({lang:'py'|'js', src, sig:{name,params}, tests:[{args,expected}], compare, limit, onTest(i,r), onStage(s)})
     -> Promise<{stage:'ok'|'load'|'compile', err, line, results:[{s:'pass'|'fail'|'error'|'timeout'|'skip', got, err, line, out, ms}]}>
   JUDGE.same(got, expected, rule) applies a problem's compare rule: exact | unordered | float | set-of-lists.
   Values cross the worker boundary as JSON: tuples become lists, sets sorted lists, so `expected` is plain JSON too. */
const JUDGE=(()=>{
  const PYO='https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
  const PYH=`import json, sys, io, time, traceback, math
__nx_g = None
__nx_name = 'solve'
def __nx_plain(v, d=0):
    if d > 80: return repr(v)
    if v is None or isinstance(v, (bool, int, str)): return v
    if isinstance(v, float): return v if math.isfinite(v) else str(v)
    if isinstance(v, (list, tuple)): return [__nx_plain(x, d + 1) for x in v]
    if isinstance(v, (set, frozenset)):
        xs = [__nx_plain(x, d + 1) for x in v]
        try: return sorted(xs, key=lambda x: json.dumps(x, sort_keys=True))
        except Exception: return xs
    if isinstance(v, dict): return {str(k): __nx_plain(x, d + 1) for k, x in v.items()}
    return repr(v)
def __nx_where(e):
    line = None
    for fr in traceback.extract_tb(e.__traceback__):
        if fr.filename == '<solution>': line = fr.lineno
    return ''.join(traceback.format_exception_only(type(e), e)).strip().splitlines()[-1], line
def __nx_prep(src, name):
    global __nx_g, __nx_name
    __nx_name = name
    g = {'__name__': '__solution__'}
    old = sys.stdout
    sys.stdout = io.StringIO()
    try:
        exec(compile(src, '<solution>', 'exec'), g)
    except SyntaxError as e:
        return json.dumps({'ok': False, 'err': 'SyntaxError: ' + str(e.msg), 'line': e.lineno})
    except BaseException as e:
        m, l = __nx_where(e)
        return json.dumps({'ok': False, 'err': m, 'line': l})
    finally:
        sys.stdout = old
    if not callable(g.get(name)):
        return json.dumps({'ok': False, 'err': 'No function called ' + name + ' is defined. Keep the line "def ' + name + '(...):" from the starter.'})
    __nx_g = g
    return json.dumps({'ok': True})
def __nx_call(args_json):
    f = __nx_g[__nx_name]
    args = json.loads(args_json)
    out = io.StringIO()
    old = sys.stdout
    sys.stdout = out
    t0 = time.perf_counter()
    try:
        r = f(*args)
        res = {'ok': True, 'got': __nx_plain(r), 'ms': round((time.perf_counter() - t0) * 1000, 1)}
    except RecursionError as e:
        res = {'ok': False, 'err': 'RecursionError: maximum recursion depth exceeded (no base case, or the input is too deep)', 'line': __nx_where(e)[1]}
    except BaseException as e:
        m, l = __nx_where(e)
        res = {'ok': False, 'err': m, 'line': l}
    finally:
        sys.stdout = old
    o = out.getvalue()
    if o: res['out'] = o[-1500:]
    try: return json.dumps(res)
    except (TypeError, ValueError):
        res['got'] = repr(res.get('got'))
        return json.dumps(res)
`;
  const PYW=`importScripts(${JSON.stringify(PYO+'pyodide.js')});
let py=null;
self.onmessage=async e=>{const m=e.data;
  if(m.op==='load'){try{if(!py){py=await loadPyodide({indexURL:${JSON.stringify(PYO)}});py.runPython(${JSON.stringify(PYH)})}postMessage({op:'ready'})}catch(err){postMessage({op:'fail',err:String(err&&err.message||err)})}return}
  try{const f=py.globals.get(m.op==='prep'?'__nx_prep':'__nx_call');const r=m.op==='prep'?f(m.src,m.name):f(JSON.stringify(m.args));postMessage({op:m.op,r:JSON.parse(r)})}
  catch(err){postMessage({op:m.op,r:{ok:false,err:String(err&&err.message||err).split('\\n').filter(Boolean).pop()}})}};`;
  const JSW=`let f=null,out=[];
const show=x=>typeof x==='string'?x:(()=>{try{return JSON.stringify(x)}catch(e){return String(x)}})();
console.log=console.info=console.warn=console.error=(...a)=>{out.push(a.map(show).join(' '))};
const plain=v=>{const s=JSON.stringify(v,(k,x)=>x instanceof Set?[...x]:x instanceof Map?Object.fromEntries(x):typeof x==='bigint'?Number(x):x);return s===undefined?null:JSON.parse(s)};
const msg=e=>e&&e.name?e.name+': '+e.message:String(e);
self.onmessage=e=>{const m=e.data;
  if(m.op==='load'){postMessage({op:'ready'});return}
  if(m.op==='prep'){try{try{delete self[m.name]}catch(e){}f=(0,eval)(m.src+'\\n;typeof '+m.name+'==="function"?'+m.name+':null');postMessage({op:'prep',r:f?{ok:true}:{ok:false,err:'No function called '+m.name+' is defined. Keep the line "function '+m.name+'(...)" from the starter.'}})}catch(err){postMessage({op:'prep',r:{ok:false,err:msg(err)}})}return}
  out=[];const t0=performance.now();let r;try{const g=f(...m.args);r={ok:true,got:plain(g),ms:Math.round((performance.now()-t0)*10)/10}}catch(err){r={ok:false,err:msg(err)}}
  if(out.length)r.out=out.join('\\n').slice(-1500);postMessage({op:'test',r})};`;
  const url={};const blob=l=>url[l]||(url[l]=URL.createObjectURL(new Blob([l==='py'?PYW:JSW],{type:'text/javascript'})));
  /* one worker per language, kept between runs; a request waits for its reply or its time limit */
  const W={py:null,js:null},ready={py:false,js:false};
  function kill(l){try{W[l]&&W[l].terminate()}catch(e){}W[l]=null;ready[l]=false}
  function ask(l,msg,limit){return new Promise(res=>{const w=W[l];if(!w)return res({timeout:true});let t=0;
    const done=v=>{clearTimeout(t);w.onmessage=null;w.onerror=null;res(v)};
    w.onmessage=e=>done(e.data);w.onerror=e=>{e.preventDefault();done({op:'fail',err:e.message||'The worker stopped.'})};
    t=setTimeout(()=>done({timeout:true}),limit);w.postMessage(msg)})}
  async function boot(l){if(W[l]&&ready[l])return{ok:true};
    try{W[l]=new Worker(blob(l))}catch(e){W[l]=null;return{ok:false,err:'This browser view cannot start a code worker.'}}
    const r=await ask(l,{op:'load'},l==='py'?90000:8000);
    if(r&&r.op==='ready'){ready[l]=true;return{ok:true}}
    kill(l);return{ok:false,err:r&&r.timeout?'Python took too long to load.':(r&&r.err)||'Python could not load.'}}
  /* ---------- compare rules ---------- */
  const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,k2)=>(o[k2]=x[k2],o),{}):x);
  function eq(a,b,fl){
    if(typeof a==='number'&&typeof b==='number')return fl?Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(a),Math.abs(b)):a===b;
    if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>eq(x,b[i],fl));
    if(a&&b&&typeof a==='object'&&typeof b==='object'){const ka=Object.keys(a).sort(),kb=Object.keys(b).sort();return ka.length===kb.length&&ka.every((k,i)=>k===kb[i]&&eq(a[k],b[k],fl))}
    return a===b}
  const srt=xs=>xs.slice().sort((x,y)=>{const p=canon(x),q=canon(y);return p<q?-1:p>q?1:0});
  function same(got,exp,rule){
    if(rule==='float')return eq(got,exp,true);
    if(rule==='unordered'&&Array.isArray(got)&&Array.isArray(exp))return eq(srt(got),srt(exp),false);
    if(rule==='set-of-lists'&&Array.isArray(got)&&Array.isArray(exp)){const n=v=>srt(v.map(x=>Array.isArray(x)?srt(x):x));return eq(n(got),n(exp),false)}
    return eq(got,exp,false)}
  /* ---------- a run ---------- */
  async function run(o){
    const l=o.lang==='js'?'js':'py',tests=o.tests||[],name=(o.sig&&o.sig.name)||'solve',limit=o.limit||(l==='py'?6000:3000),out=[];
    const stage=s=>{try{o.onStage&&o.onStage(s)}catch(e){}},emit=(i,r)=>{out[i]=r;try{o.onTest&&o.onTest(i,r)}catch(e){}};
    if(l==='js')kill('js'); // a fresh JavaScript worker per run: nothing a previous program defined survives
    stage(l==='py'&&!ready.py?'loading':'running');
    const prep=async()=>{const b=await boot(l);if(!b.ok)return{stage:'load',err:b.err};
      const p=await ask(l,{op:'prep',src:String(o.src||''),name},Math.max(limit,4000));
      if(p.timeout){kill(l);return{stage:'compile',err:'Your code did not finish loading: is there a loop at the top level that never ends?'}}
      if(!p.r||!p.r.ok)return{stage:'compile',err:(p.r&&p.r.err)||'Your code could not run.',line:p.r&&p.r.line};return null};
    let bad=await prep();if(bad)return{...bad,results:[]};
    stage('running');let tos=0;
    for(let i=0;i<tests.length;i++){
      if(tos>=2){emit(i,{s:'skip'});continue}
      const t=tests[i],r=await ask(l,{op:'test',args:t.args},limit);
      if(r.timeout){tos++;kill(l);emit(i,{s:'timeout',ms:limit});if(tos<2&&i<tests.length-1){bad=await prep();if(bad){for(let j=i+1;j<tests.length;j++)emit(j,{s:'skip'});break}}continue}
      const x=r.r||{ok:false,err:'No answer from the worker.'};
      if(!x.ok)emit(i,{s:'error',err:x.err,line:x.line,out:x.out});
      else emit(i,{s:same(x.got,t.expected,o.compare)?'pass':'fail',got:x.got,out:x.out,ms:x.ms})}
    stage('done');return{stage:'ok',results:out}}
  const show=v=>{let s;try{s=JSON.stringify(v)}catch(e){s=String(v)}s=s===undefined?'None':s;return s.length>400?s.slice(0,380)+' … ('+s.length+' characters)':s};
  return{run,same,show,warm:l=>boot(l==='js'?'js':'py'),ready:l=>!!ready[l==='js'?'js':'py'],PY_HARNESS:PYH,JS_WORKER:JSW}})();
window.NXJudge=JUDGE; // the judge as a public utility, like NXPlay (tools/e2e.py drives it directly)
