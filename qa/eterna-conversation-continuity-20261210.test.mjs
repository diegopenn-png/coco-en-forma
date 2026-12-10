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

function conversation(outputs,{initial=state,verifications={}}={}) {
  const h=harness({enabled:false,factory:false});
  h.sandbox.continuityOutputs=plain(outputs);
  h.sandbox.continuityVerifications=plain(verifications);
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
    verify=async(_env,args)=>({data:continuityVerifications[args.text]
      ?JSON.parse(JSON.stringify(continuityVerifications[args.text]))
      :{verdict:'verified',verified:true,requires_clarification:false,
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

function promptObjects(text) {
  const found=[];
  for(let start=0;start<text.length;start++){
    if(text[start]!=='{')continue;
    let depth=0,quoted=false,escaped=false;
    for(let end=start;end<text.length;end++){
      const char=text[end];
      if(quoted){if(escaped)escaped=false;else if(char==='\\')escaped=true;else if(char==='"')quoted=false;continue;}
      if(char==='"'){quoted=true;continue;}
      if(char==='{')depth++;
      if(char==='}'&&--depth===0){
        try {found.push(JSON.parse(text.slice(start,end+1)));start=end;} catch {}
        break;
      }
    }
  }
  return found;
}

async function captureGradingInputs({text,pedState}) {
  const h=harness({enabled:false,factory:false});
  const actual=vm.runInContext('({tutor,verify,sanitizePedagogicalState})',h.sandbox);
  h.sandbox.assessmentInputCalls=[];
  // Capture the real prompt builders at their structured-model boundary.
  // Return no grade or verdict: no simulated "correct"/"verified" result can
  // make these assertions pass, and no response rendering is exercised here.
  vm.runInContext(`structured=async(_env,args)=>{
    assessmentInputCalls.push(JSON.parse(JSON.stringify(args)));
    return {data:{},usage:{}};
  };`,h.sandbox);
  const ctx={base:{edad:10,apodo:'Prueba'},profile:{stage:'primaria',school_year:'5º de Primaria',autonomous_community:'Andalucía'},
    memory:[],mastery:[],academic_memory:[],strategy_memory:[]};
  const incoming=actual.sanitizePedagogicalState(pedState,'explain');
  const args={text,image:null,mode:'explain',ctx,scope:{scope:'school',subject:'Ciencias Naturales',concept:'la circulación'},
    history:[{role:'assistant',text:'Estas son las preguntas.',check_question:pedState.pending_question}],
    curriculum:[],mathCheck:null,vision:null,externalEvidence:null,modeState,practiceTarget:null,
    pedState:incoming,turnRel:'answer_to_pending',factAnchor:null,directKnowledge:false,repetitionGuard:null,answerAnchor:null};
  await actual.tutor(h.env,args);
  await actual.verify(h.env,{...args,tutorOutput:tutorOutput({
    // Deliberately suspicious proposal: the verifier must independently grade
    // against the asked item, not accept this blanket requirement as a rubric.
    reply:'La respuesta está incompleta porque falta explicar todo el tema.',
    student_answer_assessment:'partial',answer_feedback:{correct_part:null,
      correction:'Falta una explicación adicional.',complete_answer:'Explicación ampliada.',
      explanation:'El tema tiene más información.'},
  })});
  assert.equal(h.sandbox.assessmentInputCalls.length,2,'exercise both actual prompt builders');
  assert.deepEqual(h.inferences,[],'the capture boundary must never call a paid model');
  return plain(h.sandbox.assessmentInputCalls);
}

const SCOPE_QUESTIONS=[
  '¿Qué sustancias lleva la sangre a las células del cuerpo?',
  '¿Qué órgano es responsable de impulsar la sangre a través de las arterias y venas?',
  '¿Qué recoge la sangre de las células del cuerpo y lleva de regreso a los pulmones?',
];
const SCOPE_BLOCK=SCOPE_QUESTIONS.map((question,index)=>`${index+1}. ${question}`).join('\n');
const SCOPE_STATE={...state,pending_question:SCOPE_BLOCK,pending_question_id:'question:scope:batch',expected_answer_type:'open',
  expected_key_ideas:['oxígeno y nutrientes','corazón','dióxido de carbono']};
const gradingCases=[
  {label:'item 1 does not inherit the waste-removal requirement from item 3',text:'1. Oxígeno y nutrientes',
    pedState:SCOPE_STATE,number:1,question:SCOPE_QUESTIONS[0],ideas:[],excluded:[2,3]},
  {label:'item 2 asks for an organ, not an unrequested explanation',text:'2. El corazón',
    pedState:SCOPE_STATE,number:2,question:SCOPE_QUESTIONS[1],ideas:[],excluded:[1,3]},
  {label:'only explicitly numbered keys are assigned to a selected batch item',text:'2. El corazón',
    pedState:{...SCOPE_STATE,expected_key_ideas:['1. oxígeno y nutrientes','2. corazón','3. dióxido de carbono']},
    number:2,question:SCOPE_QUESTIONS[1],ideas:['corazón'],excluded:[1,3]},
  {label:'ambiguous unnumbered keys cannot become requirements for one selected item',text:'1. Oxígeno y nutrientes',
    pedState:{...SCOPE_STATE,expected_key_ideas:['oxígeno','nutrientes','corazón','dióxido de carbono']},
    number:1,question:SCOPE_QUESTIONS[0],ideas:[],excluded:[2,3]},
  {label:'a question that explicitly asks why retains that requirement',text:'El corazón, porque sus contracciones impulsan la sangre',
    pedState:{...state,pending_question:'¿Qué órgano impulsa la sangre y por qué puede hacerlo?',
      expected_key_ideas:['el corazón','sus contracciones impulsan la sangre']},
    number:1,question:'¿Qué órgano impulsa la sangre y por qué puede hacerlo?',
    ideas:['el corazón','sus contracciones impulsan la sangre'],excluded:[]},
];

for(const example of gradingCases)
test(`actual tutor and verifier inputs restrict assessment to the asked item: ${example.label}`,async()=>{
  const calls=await captureGradingInputs(example),contexts=[];
  for(const [index,call] of calls.entries()){
    const body=call.input.flatMap(message=>message.content||[]).filter(part=>part.type==='input_text').map(part=>part.text).join('\n');
    // ASSESSMENT_CONTEXT is a machine-readable protocol field. The assertions
    // deliberately do not depend on the wording of surrounding instructions.
    const encoded=body.split('\n').find(line=>line.startsWith('ASSESSMENT_CONTEXT='));
    assert.ok(encoded,`${index===0?'tutor':'verifier'} must receive the explicit assessment contract`);
    const context=JSON.parse(encoded.slice('ASSESSMENT_CONTEXT='.length));
    contexts.push(context);
    assert.equal(context.version,'question-assessment-v1');
    assert.equal(context.requirements_source,'question_text');
    assert.equal(context.unrequested_detail_is_optional,true);
    assert.equal(context.unattempted_items_are_not_missing,true);
    assert.equal(context.check_extra_claims,true,'an extra false assertion must still be evaluated');
    assert.equal(context.keys_are_reference_not_extra_requirements,true);
    assert.deepEqual(context.excluded_question_numbers,example.excluded);
    assert.equal(context.items.length,1);
    assert.equal(context.items[0].question_number,example.number);
    assert.equal(context.items[0].question,example.question,'do not append requirements to the question actually asked');
    assert.deepEqual(context.items[0].expected_key_ideas,example.ideas);
    assert.ok(context.items[0].student_answer);
    const narrow=promptObjects(body).filter(object=>Object.hasOwn(object,'pending_question')&&Object.hasOwn(object,'expected_key_ideas'));
    assert.ok(narrow.length,'the prompt must carry the narrowed pedagogical state');
    for(const rubric of narrow){
      assert.ok(rubric.pending_question.includes(example.question));
      for(const number of example.excluded)assert.ok(!rubric.pending_question.includes(SCOPE_QUESTIONS[number-1]),'an unattempted question cannot remain inside the grading state');
      const ideas=rubric.expected_key_ideas.map(value=>value.replace(/^\s*\d+[.)]\s*/,''));
      assert.deepEqual(ideas,example.ideas,'the grading state cannot leak answer keys for other questions');
    }
  }
  assert.deepEqual(contexts[1],contexts[0],'tutor and verifier must independently receive the same grading scope');
  const verifySchema=calls[1].schema;
  assert.ok(verifySchema.required.includes('student_answer_assessment'));
  assert.deepEqual(verifySchema.properties.student_answer_assessment.enum,['correct','partial','incorrect']);
  assert.ok(verifySchema.required.includes('answer_feedback'));
  assert.equal(verifySchema.properties.answer_feedback.type,'object','a verifier verdict alone does not establish a correct assessment');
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

function verifiedCorrectBatch(items,answer) {
  return{verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],corrected_reply:null,
    student_answer_assessment:'correct',item_assessments:items,answer_feedback:{correct_part:answer,correction:null,
      complete_answer:answer,explanation:'La respuesta contesta las preguntas indicadas.'}};
}

for(const staleCheck of [BLOCK,null])
test(`answering only item 1 preserves unattempted items when the tutor check is ${staleCheck?'stale':'missing'}`,async()=>{
  const firstText='1. Oxígeno y nutrientes';
  const restText='2. El corazón. 3. Desechos.';
  const secondText='2. El corazón';
  const thirdText='3. Desechos';
  const remaining=`2. ${QUESTIONS[1]}\n3. ${QUESTIONS[2]}`;
  const h=conversation({
    [firstText]:batchReply(staleCheck,{item_assessments:[{question_number:1,assessment:'correct'}]}),
    [secondText]:batchReply(remaining,{reply:'Correcto: el corazón impulsa la sangre.',
      item_assessments:[{question_number:2,assessment:'correct'}],
      answer_feedback:{correct_part:'La segunda respuesta es correcta.',correction:null,
        complete_answer:'El corazón impulsa la sangre.',explanation:'Sus contracciones hacen circular la sangre.'}}),
    [thirdText]:batchReply(`3. ${QUESTIONS[2]}`,{reply:'Correcto: recoge los desechos que producen las células.',
      answer_feedback:{correct_part:'La tercera respuesta es correcta.',correction:null,
        complete_answer:'La sangre recoge los desechos de las células.',explanation:'Los transporta a los órganos que los eliminan.'}}),
    [restText]:batchReply(remaining,{reply:'Correcto: el corazón impulsa la sangre y esta recoge desechos.',
      item_assessments:[{question_number:2,assessment:'correct'},{question_number:3,assessment:'correct'}],
      answer_feedback:{correct_part:'Las respuestas 2 y 3 son correctas.',correction:null,
        complete_answer:'El corazón impulsa la sangre y esta recoge desechos de las células.',
        explanation:'La circulación permite llevar sustancias útiles y retirar residuos.'}}),
  },{initial:BATCH_STATE,verifications:{
    [firstText]:verifiedCorrectBatch([{question_number:1,assessment:'correct'}],'La sangre lleva oxígeno y nutrientes a las células.'),
    [secondText]:verifiedCorrectBatch([{question_number:2,assessment:'correct'}],'El corazón impulsa la sangre.'),
    [restText]:verifiedCorrectBatch([{question_number:2,assessment:'correct'},{question_number:3,assessment:'correct'}],
      'El corazón impulsa la sangre y esta recoge los desechos de las células.'),
  }});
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

test('a verifier grade correction without corrected_reply cannot leave contradictory verified feedback',async()=>{
  const text='1. Oxígeno y nutrientes';
  const h=conversation({[text]:tutorOutput({
    reply:'Tu respuesta es parcialmente correcta porque la sangre también recoge desechos.',
    student_answer_assessment:'partial',answered_question_numbers:[1],item_assessments:[{question_number:1,assessment:'partial'}],
    answer_feedback:{correct_part:'La sangre lleva oxígeno y nutrientes a las células.',
      correction:'Falta mencionar los desechos que recoge.',
      complete_answer:'Lleva oxígeno y nutrientes y recoge desechos.',
      explanation:'La sangre realiza más funciones.'},
    check_question:SCOPE_BLOCK,expected_answer_type:'open',expected_key_ideas:SCOPE_STATE.expected_key_ideas,
    conversation_stage:'awaiting_student_answer',tutor_act:'ask_open',
  })},{initial:SCOPE_STATE});
  const proposed=[];
  h.sandbox.verify=async(_env,args)=>{
    proposed.push(plain(args.tutorOutput));
    return {data:{verdict:'verified',verified:true,requires_clarification:false,blocking:false,
      issues:[],corrected_reply:null,student_answer_assessment:'correct',item_assessments:[{question_number:1,assessment:'correct'}],answer_feedback:{
        correct_part:'Oxígeno y nutrientes es la respuesta correcta a la pregunta 1.',correction:null,
        complete_answer:'La sangre lleva oxígeno y nutrientes a las células.',
        explanation:'La pregunta pide las sustancias que entrega a las células.'}},usage:{}};
  };
  const data=await h.send(text,{intent:'answer_check'});
  assert.equal(proposed[0]?.student_answer_assessment,'partial','start from the actual contradictory tutor proposal');
  if(data.verification_status==='verified'){
    assert.equal(data.student_answer_assessment,'correct','verified grading must use the independent correction');
    assert.doesNotMatch(data.reply,/parcialmente correct|incomplet|falta mencionar los desechos/i,
      'a correct label cannot retain the old partial-answer feedback');
    assert.match(data.reply,/oxígeno y nutrientes/i);
    const remaining=`2. ${SCOPE_QUESTIONS[1]}\n3. ${SCOPE_QUESTIONS[2]}`;
    assert.equal(data.pedagogical_state.pending_question,remaining,'progress must reflect the repaired grade');
    assert.equal(data.check_question,remaining);
  }else{
    assert.ok(['verification_conflict','needs_clarification'].includes(data.verification_status),
      'an unresolved grade/text disagreement must use an explicit non-verified response');
    assert.notEqual(data.ui_status?.kind,'verified');
  }
  await h.finish();
});
