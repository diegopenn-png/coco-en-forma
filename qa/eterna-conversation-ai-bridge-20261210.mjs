import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,mkdir,writeFile,rename,access} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {harness} from '../eterna-worker/test/sprint-harness.mjs';

// Manual synthetic smoke harness. This process has no external network path:
// Workers AI calls are written to files for an explicitly authorized operator
// to execute with the account connector. Database/auth/profile are simulated.
// It must never be supplied real student messages or credentials.
//
// node qa/eterna-conversation-ai-bridge-20261210.mjs --dir /absolute/scratch/bridge
// Optional --scenario /absolute/synthetic.json --max-calls 20 --deadline-ms 600000
//          --operator-timeout-ms 180000
// request-0001.json: {id, model, input}; process externally, then atomically write
// response-0001.json: {result: <Workers AI binding result>} or {error: "reason"}.
// Write a file named STOP inside --dir to abort pending waits safely.

const args=new Map();
for(let i=2;i<process.argv.length;i+=2){
  if(!process.argv[i]?.startsWith('--')||!process.argv[i+1])throw Error('Arguments must be --name value pairs');
  args.set(process.argv[i].slice(2),process.argv[i+1]);
}
const dir=resolve(args.get('dir')||'/workspace/scratch/819476870d00/eterna-conversation-ai-bridge');
const maxCalls=Number(args.get('max-calls')||20),deadlineMs=Number(args.get('deadline-ms')||600000);
const operatorTimeoutMs=Number(args.get('operator-timeout-ms')||180000);
assert.ok(Number.isInteger(maxCalls)&&maxCalls>=1&&maxCalls<=30,'max-calls must be 1..30');
assert.ok(Number.isInteger(deadlineMs)&&deadlineMs>=1000&&deadlineMs<=1800000,'deadline-ms must be 1000..1800000');
assert.ok(Number.isInteger(operatorTimeoutMs)&&operatorTimeoutMs>=120000&&operatorTimeoutMs<=600000,'operator-timeout-ms must be 120000..600000');
const defaultScenario=[
  {text:'Explícame cómo funciona la sangre',action:'new_topic'},
  {text:'Hazme una pregunta para ver si entendí',intent:'request_check',directive:'ASK_CHECK'},
  {text:'Nutrientes y desechos',action:'answer',intent:'answer_check'},
  {text:'Ahora explícame la fotosíntesis',action:'new_topic'},
];
const scenario=args.has('scenario')?JSON.parse(await readFile(resolve(args.get('scenario')),'utf8')):defaultScenario;
assert.ok(Array.isArray(scenario)&&scenario.length>=1&&scenario.length<=8,'scenario must contain 1..8 synthetic turns');
for(const turn of scenario){
  assert.ok(typeof turn.text==='string'&&turn.text.length<=1500,'each synthetic text must be at most 1500 characters');
  assert.ok(!turn.image&&!turn.image_data_url,'this harness does not accept images');
}
await mkdir(dir,{recursive:true});
try{await access(join(dir,'manifest.json'));throw Error('Use a fresh bridge directory to avoid replaying previous results')}catch(e){if(e.code!=='ENOENT')throw e}
const atomic=async(name,value)=>{const path=join(dir,name);await writeFile(path+'.tmp',JSON.stringify(value,null,2));await rename(path+'.tmp',path)};
const exists=async name=>{try{await access(join(dir,name));return true}catch{return false}};
const config=JSON.parse(await readFile(new URL('../eterna-worker/wrangler.jsonc',import.meta.url),'utf8'));
const h=harness({enabled:false,factory:false,translationBudget:true});
// Human/tool round trips are not model latency. Expand only this VM's inference
// watchdog; production source, retry delays, replay timers, file polling and
// the real overall bridge deadline retain their original clocks.
h.sandbox.bridgeOperatorInferenceTimeoutMs=operatorTimeoutMs;
vm.runInContext(`{
  const productionInferenceWatchdog=withInferenceTimeout;
  withInferenceTimeout=(promise,timeout,message)=>productionInferenceWatchdog(
    promise,Math.max(Number(timeout)||0,bridgeOperatorInferenceTimeoutMs),message);
}`,h.sandbox);
// Keep current model/budget settings while forcing the tutor path to be tested.
Object.assign(h.env,config.vars,{ENABLE_ETERNA_LIBRARY:'false',ETERNA_EXERCISE_FACTORY:'off'});
const startedAt=Date.now(),deadline=startedAt+deadlineMs;
let callCount=0,turnIndex=0,previous=null;
const history=[],calls=[],outputs=[],errors=[];
h.sandbox.console.error=(...items)=>errors.push(items.map(String).join(' '));
h.env.AI.run=async(model,input)=>{
  if(!String(model).startsWith('@cf/'))throw Error('Only current Cloudflare binding models may cross the bridge');
  if(callCount>=maxCalls)throw Error('BRIDGE_CALL_LIMIT_REACHED');
  if(Date.now()>=deadline)throw Error('BRIDGE_DEADLINE_REACHED');
  const id=String(++callCount).padStart(4,'0'),entry={id,turn:turnIndex,model,input,created_at:new Date().toISOString()};
  calls.push({id,turn:turnIndex,model});
  await atomic(`request-${id}.json`,entry);
  process.stdout.write(JSON.stringify({event:'ai_request',id,turn:turnIndex,model})+'\n');
  const responsePath=join(dir,`response-${id}.json`);
  while(Date.now()<deadline){
    if(await exists('STOP'))throw Error('BRIDGE_STOPPED_BY_OPERATOR');
    try{
      const response=JSON.parse(await readFile(responsePath,'utf8'));
      if(response.error)throw Error('BRIDGE_REMOTE_ERROR: '+response.error);
      if(!Object.hasOwn(response,'result'))throw Error('BRIDGE_RESPONSE_REQUIRES_RESULT');
      return response.result;
    }catch(error){if(error.code!=='ENOENT')throw error}
    await delay(200);
  }
  throw Error('BRIDGE_DEADLINE_REACHED');
};

await atomic('manifest.json',{synthetic_only:true,created_at:new Date(startedAt).toISOString(),
  max_calls:maxCalls,deadline_ms:deadlineMs,turn_count:scenario.length,
  operator_inference_timeout_ms:operatorTimeoutMs,production_latency_tested:false,
  models:{scope:h.env.SCOPE_MODEL,tutor:h.env.TUTOR_MODEL,verifier:h.env.VERIFIER_MODEL,moderation:h.env.MODERATION_MODEL}});
try{
  for(const turn of scenario){
    turnIndex++;
    const id=`request:ai-acceptance:${turnIndex}`,action=turn.action||'continue';
    const body={text:turn.text,mode:turn.mode||'explain',locale:turn.locale||'es',
      client_state_contract:3,request_id:id,client_turn_id:id,session_id:'session:ai-acceptance:synthetic',
      student_action:action,student_intent:turn.intent||null,tutor_directive:turn.directive||null,
      answered_question_id:action==='answer'?previous?.pedagogical_state?.pending_question_id:null,
      history,mode_state:previous?.mode_state,pedagogical_state:previous?.pedagogical_state,
      activity_state:previous?.activity_state};
    const key=String(turnIndex).padStart(4,'0');
    await atomic(`turn-${key}.input.json`,body);
    const result=await h.fetchTurn(body);
    await atomic(`turn-${key}.output.json`,result);
    outputs.push({turn:turnIndex,status:result.status,data:result.data});
    process.stdout.write(JSON.stringify({event:'turn_result',turn:turnIndex,status:result.status,
      verification:result.data.verification_status,assessment:result.data.student_answer_assessment})+'\n');
    if(result.status!==200)break;
    previous=result.data;
    const canonical=previous.canonical_turn;
    history.push({role:'user',text:canonical?.text??turn.text},
      {role:'assistant',text:canonical?.reply??previous.reply,
        check_question:canonical?.check_question??previous.check_question??null});
    await h.drain();
  }
}catch(error){errors.push(String(error?.stack||error))}
finally{
  await h.drain();
  await atomic('summary.json',{synthetic_only:true,complete:outputs.length===scenario.length&&outputs.every(x=>x.status===200),
    calls,outputs,errors,elapsed_ms:Date.now()-startedAt,database_requests:h.requests.length});
  process.stdout.write(JSON.stringify({event:'finished',turns:outputs.length,calls:callCount,errors:errors.length,dir})+'\n');
}
