import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {harness} from '../eterna-worker/test/sprint-harness.mjs';

// Real HTTP/authentication/state/response processing with a synthetic profile.
// The tutor, verifier, scope classifier and database boundaries are fixtures:
// these tests make no real model calls and do not use student transcripts.
const plain = value => JSON.parse(JSON.stringify(value));
const FIRST = '¿Qué órgano impulsa la sangre por el cuerpo?';
const NEXT = '¿Qué componentes de la sangre ayudan a cerrar una herida?';
const state = {
  active_subject:'Ciencias Naturales',active_topic:'la circulación',active_concept:'la circulación',
  pending_question:FIRST,pending_question_id:'question:continuity:first',
  expected_answer_type:'short_concept',expected_key_ideas:['el corazón'],
  conversation_stage:'awaiting_student_answer',last_tutor_act:'ask_short_concept',turn_index:3,
};
const modeState = {question_number:0,correct_count:0,partial_count:0,incorrect_count:0,difficulty:2,focus:null};
function tutorOutput(overrides={}) {
  return {
    reply:'El corazón impulsa la sangre por el cuerpo.',subject:'Ciencias Naturales',concept:'la circulación',
    answer_feedback:null,help_level:1,check_question:null,practice_suggestion:null,
    student_answer_assessment:'not_applicable',used_curriculum:false,needs_clarification:false,
    strategy_used:'direct_explanation',mode_state:modeState,expected_answer_type:'none',expected_key_ideas:[],
    likely_misconceptions:[],conversation_stage:'explaining',tutor_act:'explain',new_explained_points:[],
    ...overrides,
  };
}
function acceptedAnswerAndNext() {
  return tutorOutput({
    reply:'Correcto: el corazón impulsa la sangre. Vamos con otra pregunta.',
    answer_feedback:{correct_part:'El corazón impulsa la sangre.',correction:null,
      complete_answer:'El corazón impulsa la sangre por los vasos sanguíneos.',
      explanation:'Sus contracciones permiten que circule por el cuerpo.'},
    student_answer_assessment:'correct',check_question:NEXT,
    expected_answer_type:'short_concept',expected_key_ideas:['las plaquetas'],
    conversation_stage:'awaiting_student_answer',tutor_act:'ask_short_concept',
  });
}

function conversation(outputs,{initial=state}={}) {
  const h=harness({enabled:false,factory:false});
  h.sandbox.continuityOutputs=plain(outputs);
  h.sandbox.continuityTutorTurns=[];
  const errors=[];
  h.sandbox.console.error=(...args)=>errors.push(args.map(String).join(' '));
  vm.runInContext(`
    moderate=async()=>({flagged:false});
    classifyScope=async()=>({scope:'school',subject:'Ciencias Naturales',concept:'la circulación',
      intent:'educational_explanation',request_type:'explanation',needs_clarification:false,
      self_contained:true,sensitive_topic:false,unsafe_action:false});
    tutor=async(_env,args)=>{
      continuityTutorTurns.push({text:args.text,relation:args.turnRel,
        pending:args.pedState.pending_question,concept:args.pedState.active_concept,
        request:args.scope?.conversation_request});
      const output=continuityOutputs[args.text];
      if(!output)throw Error('Missing synthetic tutor fixture for '+args.text);
      return {data:JSON.parse(JSON.stringify(output)),usage:{}};
    };
    verify=async()=>({data:{verdict:'verified',verified:true,requires_clarification:false,
      blocking:false,issues:[],corrected_reply:null},usage:{}});
  `,h.sandbox);
  let serial=0,previous={pedagogical_state:plain(initial),mode_state:plain(modeState)};
  const history=[{role:'assistant',text:'Vamos a comprobarlo.',check_question:initial.pending_question}];
  return {...h,errors,
    async send(text,{action='answer',intent=null,directive=null}={}) {
      const id=`request:continuity:${++serial}`;
      const result=await h.fetchTurn({text,locale:'es',mode:'explain',client_state_contract:3,
        request_id:id,client_turn_id:id,session_id:'session:continuity:synthetic',
        student_action:action,student_intent:intent,tutor_directive:directive,
        answered_question_id:action==='answer'?previous.pedagogical_state.pending_question_id:null,
        history:plain(history),mode_state:previous.mode_state,pedagogical_state:previous.pedagogical_state,
        activity_state:previous.activity_state});
      assert.equal(result.status,200,JSON.stringify({result:result.data,errors}));
      previous=result.data;
      const canonical=previous.canonical_turn;
      history.push({role:'user',text:canonical?.text??text},
        {role:'assistant',text:canonical?.reply??previous.reply,
          check_question:canonical?.check_question??previous.check_question??null});
      return result.data;
    },
    async finish() {
      await h.drain();
      assert.deepEqual(h.inferences,[],'no unplanned model call');
      assert.ok(h.requests.every(r=>r.url.startsWith('https://supabase.test/')),
        'all data access stays inside the synthetic database');
      assert.deepEqual(errors,[],'a simulated response must not conceal an error path');
    },
  };
}

for(const {text,legacyHint} of [
  {text:'El corazón, hazme otra pregunta',legacyHint:false},
  {text:'El corazón, haceme otra',legacyHint:false},
  {text:'El corazón, hazme otra pregunta',legacyHint:true},
])
test(`an answer and a request for the next question are both fulfilled: ${text} (legacy hint ${legacyHint})`,async()=>{
  const h=conversation({[text]:acceptedAnswerAndNext()});
  const data=await h.send(text,legacyHint
    ?{action:'continue',intent:'request_check',directive:'ASK_CHECK'}
    :{intent:'answer_check'});
  assert.equal(data.student_answer_assessment,'correct','evaluate the actual answer before continuing');
  assert.match(data.reply,/corazón/,'retain meaningful feedback instead of a generic transition');
  assert.equal(data.check_question,NEXT,'the explicit next question must survive response processing');
  assert.equal(data.pedagogical_state.pending_question,NEXT);
  assert.notEqual(data.pedagogical_state.pending_question_id,state.pending_question_id);
  assert.deepEqual(plain(data.pedagogical_state.expected_key_ideas),['las plaquetas']);
  await h.finish();
});

test('a partially correct answer is corrected before fulfilling a request for another question',async()=>{
  const text='Nutrientes y desechos, hazme otra pregunta';
  const initial={...state,pending_question:'¿Qué lleva la sangre hasta las células?',
    expected_key_ideas:['oxígeno','nutrientes']};
  const output={...acceptedAnswerAndNext(),
    student_answer_assessment:'partial',reply:'Tu respuesta es parcialmente correcta.',
    answer_feedback:{correct_part:'Has acertado con los nutrientes.',
      correction:'Falta el oxígeno; los desechos se recogen de las células.',
      complete_answer:'La sangre lleva oxígeno y nutrientes a las células.',
      explanation:'Llevar sustancias útiles y retirar desechos son funciones distintas.'}};
  const h=conversation({[text]:output},{initial});
  const data=await h.send(text,{intent:'answer_check'});
  assert.equal(data.student_answer_assessment,'partial');
  assert.match(data.reply,/parcial|incomplet/i);
  assert.match(data.reply,/oxígeno/);
  assert.match(data.reply,/desechos/);
  assert.equal(data.check_question,NEXT);
  assert.equal(data.pedagogical_state.pending_question,NEXT);
  await h.finish();
});

test('a follow-up request without an answer is not graded as an incorrect response',async()=>{
  const text='Haceme otra';
  const h=conversation({[text]:tutorOutput({reply:'Vamos con otra pregunta.',
    check_question:NEXT,expected_answer_type:'short_concept',expected_key_ideas:['las plaquetas'],
    conversation_stage:'awaiting_student_answer',tutor_act:'ask_short_concept'})});
  const data=await h.send(text,{action:'continue'});
  assert.equal(data.student_answer_assessment,'not_applicable');
  assert.equal(data.check_question,NEXT);
  assert.equal(data.pedagogical_state.pending_question,NEXT);
  assert.notEqual(h.sandbox.continuityTutorTurns.at(-1)?.relation,'answer_to_pending');
  await h.finish();
});

for(const text of ['No sé, explicámelo','No lo sé, explícame cómo hacerlo'])
test(`asking for help preserves the question without grading a nonexistent answer: ${text}`,async()=>{
  const h=conversation({[text]:tutorOutput({
    reply:'El corazón impulsa la sangre. Imagínalo como una bomba que empuja el líquido por unos tubos: los vasos sanguíneos.',
    strategy_used:'analogy',new_explained_points:['El corazón impulsa la sangre por los vasos sanguíneos'],
  })});
  const data=await h.send(text,{action:'continue'});
  const turn=h.sandbox.continuityTutorTurns.at(-1);
  assert.equal(turn?.relation,'confusion_request','the student requests an explanation, not grading');
  assert.equal(turn?.pending,FIRST,'the tutor must know which question needs help');
  assert.equal(turn?.concept,'la circulación');
  assert.equal(data.student_answer_assessment,'not_applicable');
  assert.match(data.reply,/corazón.*bomba/s);
  assert.doesNotMatch(data.reply,/^(?:incorrect|tu respuesta es parcialmente)/i);
  await h.finish();
});

const QUESTIONS=[
  '¿Qué lleva la sangre hasta las células?',
  '¿Qué órgano impulsa la sangre?',
  '¿Qué recoge la sangre de las células?',
];
const BLOCK=QUESTIONS.map((q,i)=>`${i+1}. ${q}`).join('\n');
const BATCH_STATE={...state,pending_question:BLOCK,pending_question_id:'question:continuity:batch',
  expected_answer_type:'open',expected_key_ideas:['1. oxígeno y nutrientes','2. el corazón','3. desechos']};
function batchReply(checkQuestion,overrides={}) {
  return tutorOutput({reply:'Correcto: la sangre lleva oxígeno y nutrientes a las células.',
    student_answer_assessment:'correct',answer_feedback:{
      correct_part:'La primera respuesta es correcta.',correction:null,
      complete_answer:'La sangre lleva oxígeno y nutrientes a las células.',
      explanation:'Son sustancias que las células necesitan para funcionar.'},
    check_question:checkQuestion,expected_answer_type:'open',expected_key_ideas:BATCH_STATE.expected_key_ideas,
    conversation_stage:'awaiting_student_answer',tutor_act:'ask_open',...overrides});
}

for(const staleCheck of [BLOCK,null])
test(`answering only item 1 preserves unattempted items when the tutor check is ${staleCheck?'stale':'missing'}`,async()=>{
  const firstText='1. Oxígeno y nutrientes';
  const restText='2. El corazón. 3. Desechos.';
  const secondText='2. El corazón';
  const thirdText='3. Desechos';
  const remaining=`2. ${QUESTIONS[1]}\n3. ${QUESTIONS[2]}`;
  const h=conversation({
    [firstText]:batchReply(staleCheck),
    [secondText]:batchReply(remaining,{reply:'Correcto: el corazón impulsa la sangre.',
      answer_feedback:{correct_part:'La segunda respuesta es correcta.',correction:null,
        complete_answer:'El corazón impulsa la sangre.',explanation:'Sus contracciones hacen circular la sangre.'}}),
    [thirdText]:batchReply(`3. ${QUESTIONS[2]}`,{reply:'Correcto: recoge los desechos que producen las células.',
      answer_feedback:{correct_part:'La tercera respuesta es correcta.',correction:null,
        complete_answer:'La sangre recoge los desechos de las células.',explanation:'Los transporta a los órganos que los eliminan.'}}),
    [restText]:batchReply(remaining,{reply:'Correcto: el corazón impulsa la sangre y esta recoge desechos.',
      answer_feedback:{correct_part:'Las respuestas 2 y 3 son correctas.',correction:null,
        complete_answer:'El corazón impulsa la sangre y esta recoge desechos de las células.',
        explanation:'La circulación permite llevar sustancias útiles y retirar residuos.'}}),
  },{initial:BATCH_STATE});
  const first=await h.send(firstText,{intent:'answer_check'});
  assert.equal(first.student_answer_assessment,'correct');
  assert.equal(first.check_question,remaining,'keep original numbers so subsequent numbered answers still refer to the same items');
  assert.equal(first.pedagogical_state.pending_question,remaining);
  assert.ok(first.pedagogical_state.pending_question_id);
  assert.doesNotMatch(first.pedagogical_state.expected_key_ideas.join(' '),/oxígeno|nutrientes/,
    'the answer key must describe remaining questions, not the completed item');
  if(staleCheck){
    const second=await h.send(secondText,{intent:'answer_check'});
    assert.equal(second.student_answer_assessment,'correct');
    assert.equal(second.check_question,`3. ${QUESTIONS[2]}`,'the last item retains its original number');
    assert.equal(second.pedagogical_state.pending_question,`3. ${QUESTIONS[2]}`);
    assert.doesNotMatch(second.pedagogical_state.expected_key_ideas.join(' '),/oxígeno|nutrientes|corazón/);
  }
  const completed=await h.send(staleCheck?thirdText:restText,{intent:'answer_check'});
  assert.equal(completed.student_answer_assessment,'correct');
  assert.equal(completed.check_question,null,'a completed batch must stay closed even if the tutor echoes it');
  assert.equal(completed.pedagogical_state.pending_question,null);
  await h.finish();
});
