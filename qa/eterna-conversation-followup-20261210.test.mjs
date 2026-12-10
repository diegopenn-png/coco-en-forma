import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {harness} from '../eterna-worker/test/sprint-harness.mjs';

// Real HTTP/authentication/state/persistence processing, with explicit semantic
// tutor/verifier fixtures and a synthetic database. These checks do not claim
// to measure model accuracy and never perform a paid or network inference.
const plain = value => JSON.parse(JSON.stringify(value));
const QUESTIONS = [
  '¿Qué le prestó Marta a Luis?',
  '¿Quién recibió el lápiz y para qué lo necesitaba?',
  '¿Quién prestó el lápiz?',
];
const block = numbers => numbers.map(number => `${number}. ${QUESTIONS[number - 1]}`).join('\n');
const modeState = {question_number:1,correct_count:0,partial_count:0,incorrect_count:0,difficulty:2,focus:'comprensión lectora'};
const batchState = {
  active_subject:'Lengua Castellana',active_topic:'comprensión lectora',active_concept:'comprensión lectora',
  pending_question:block([1,2,3]),pending_question_id:'question:followup:batch',
  expected_answer_type:'open',expected_key_ideas:['1. un lápiz','2. Luis','2. para escribir','3. Marta'],
  conversation_stage:'awaiting_student_answer',last_tutor_act:'ask_open',turn_index:3,
};
const SINGLE_QUESTION = '¿Quién recibió el lápiz?';
const singleState = {...batchState,pending_question:SINGLE_QUESTION,pending_question_id:'question:followup:single',
  expected_answer_type:'short_concept',expected_key_ideas:['Luis']};
const mixedFeedback = {
  correct_part:'La primera respuesta es correcta: un lápiz. También has identificado a Luis en la segunda.',
  correction:'En la segunda falta decir para qué necesitaba el lápiz.',
  complete_answer:'Luis recibió el lápiz para escribir.',
  explanation:'La segunda pregunta pide la persona y la finalidad.',
};

function output(overrides={}) {
  return {
    reply:'Marta le prestó un lápiz a Luis para que pudiera escribir.',
    subject:'Lengua Castellana',concept:'comprensión lectora',answer_feedback:null,
    help_level:1,check_question:null,practice_suggestion:null,student_answer_assessment:'not_applicable',
    used_curriculum:false,needs_clarification:false,strategy_used:'direct_explanation',mode_state:modeState,
    expected_answer_type:'none',expected_key_ideas:[],likely_misconceptions:[],
    conversation_stage:'explaining',tutor_act:'explain',new_explained_points:[],...overrides,
  };
}

function mixedOutput() {
  return output({reply:'La 1 está bien; en la 2 falta la finalidad.',student_answer_assessment:'partial',
    answer_feedback:mixedFeedback,item_assessments:[{question_number:1,assessment:'correct'},{question_number:2,assessment:'partial'}],
    answered_question_numbers:[1,2],check_question:block([2,3]),expected_answer_type:'open',
    expected_key_ideas:['2. Luis','2. para escribir','3. Marta'],conversation_stage:'awaiting_student_answer',tutor_act:'ask_open'});
}

function fixtureConversation({initial=batchState,mode='explain',turns,verificationPlan=null}) {
  const h=harness({enabled:false,factory:false});
  h.sandbox.followupOutputs=plain(Object.fromEntries(turns.map(turn=>[turn.text,turn.output])));
  h.sandbox.followupScopes=plain(Object.fromEntries(turns.filter(turn=>turn.scope).map(turn=>[turn.text,turn.scope])));
  h.sandbox.followupVerificationPlan=verificationPlan?plain(verificationPlan):null;
  h.sandbox.followupTutorCalls=[];
  h.sandbox.followupVerifyCalls=[];
  const errors=[];
  h.sandbox.console.error=(...args)=>errors.push(args.map(String).join(' '));
  vm.runInContext(`
    moderate=async()=>({flagged:false});
    classifyScope=async(_env,text)=>({scope:'school',subject:'Lengua Castellana',concept:'comprensión lectora',
      intent:'educational_explanation',request_type:'explanation',needs_clarification:false,self_contained:true,
      sensitive_topic:false,unsafe_action:false,...(followupScopes[text]||{})});
    tutor=async(_env,args)=>{
      followupTutorCalls.push({text:args.text,relation:args.turnRel,pending:args.pedState.pending_question,
        pending_id:args.pedState.pending_question_id,concept:args.pedState.active_concept,
        expected_ideas:args.pedState.expected_key_ideas});
      const fixture=followupOutputs[followupCurrentText];
      if(!fixture)throw Error('Missing synthetic tutor fixture for '+args.text);
      return{data:JSON.parse(JSON.stringify(fixture)),usage:{}};
    };
    verify=async(_env,args)=>{
      followupVerifyCalls.push(JSON.parse(JSON.stringify(args)));
      if(followupVerificationPlan){
        const fixture=followupVerificationPlan[followupVerifyCalls.length-1];
        if(!fixture)throw Error('Unexpected extra verifier call');
        return{data:JSON.parse(JSON.stringify(fixture)),usage:{}};
      }
      const tutor=args.tutorOutput,data={verdict:'verified',verified:true,requires_clarification:false,
        blocking:false,issues:[],corrected_reply:null};
      if(['correct','partial','incorrect'].includes(tutor.student_answer_assessment)){
        data.student_answer_assessment=tutor.student_answer_assessment;
        data.answer_feedback=JSON.parse(JSON.stringify(tutor.answer_feedback));
        if(Array.isArray(tutor.item_assessments))data.item_assessments=JSON.parse(JSON.stringify(tutor.item_assessments));
      }
      return{data,usage:{}};
    };
  `,h.sandbox);
  // V3 counts the active question; mode_state counts completed questions. Seed
  // both explicitly so a conflict assertion does not measure initial coercion.
  const initialActivity={contract_version:3,session_id:`session:followup:${mode}`,mode,phase:'WAIT',
    question_id:initial.pending_question_id,question_number:modeState.question_number+1,
    correct_count:modeState.correct_count,partial_count:modeState.partial_count,incorrect_count:modeState.incorrect_count,
    difficulty:modeState.difficulty,hints_used:0,last_action_id:null,next_transition:'ASSESS'};
  let serial=0,previous={pedagogical_state:plain(initial),mode_state:plain(modeState),activity_state:initialActivity};
  const history=[{role:'assistant',text:'Marta le prestó un lápiz a Luis para que pudiera escribir.',check_question:initial.pending_question}];
  return {...h,errors,
    async send(text,{action='answer',intent=action==='answer'?'answer_check':null,directive=null}={}) {
      const id=`request:followup:${mode}:${++serial}`;
      h.sandbox.followupCurrentText=text;
      const result=await h.fetchTurn({text,mode,locale:'es',client_state_contract:3,
        request_id:id,client_turn_id:id,session_id:`session:followup:${mode}`,
        student_action:action,student_intent:intent,tutor_directive:directive,
        answered_question_id:action==='answer'?previous.pedagogical_state.pending_question_id:null,
        pedagogical_state:previous.pedagogical_state,mode_state:previous.mode_state,
        activity_state:previous.activity_state,history:plain(history)});
      await h.drain();
      assert.equal(result.status,200,JSON.stringify({result:result.data,errors}));
      previous=result.data;
      const canonical=previous.canonical_turn;
      history.push({role:'user',text:canonical?.text??text},
        {role:'assistant',text:canonical?.reply??previous.reply,check_question:canonical?.check_question??previous.check_question??null});
      return previous;
    },
    async finish() {
      await h.drain();
      assert.deepEqual(h.inferences,[],'no unplanned model call');
      assert.ok(h.requests.every(request=>request.url.startsWith('https://supabase.test/')),
        'all data access stays inside the synthetic database');
      assert.deepEqual(errors,[],'the fixture must not hide a backend error');
    },
  };
}

test('a verified mixed block retains only the incomplete and unanswered items',async()=>{
  const firstText='1. Un lápiz.\n2. Luis.',secondText='2. Luis, para escribir.';
  const h=fixtureConversation({turns:[{text:firstText,output:mixedOutput()},
    {text:secondText,output:output({reply:'Correcto.',student_answer_assessment:'correct',
      answer_feedback:{correct_part:'Luis lo necesitaba para escribir.',correction:null,
        complete_answer:'Luis recibió el lápiz para escribir.',explanation:'Has indicado la persona y la finalidad.'},
      item_assessments:[{question_number:2,assessment:'correct'}],answered_question_numbers:[2],
      check_question:block([3]),expected_answer_type:'short_concept',expected_key_ideas:['3. Marta'],
      conversation_stage:'awaiting_student_answer',tutor_act:'ask_short_concept'})}]});
  try {
    const first=await h.send(firstText);
    assert.equal(first.verification_status,'verified');
    assert.equal(first.student_answer_assessment,'partial');
    assert.match(first.reply,/primera|\b1\b/i);
    assert.match(first.reply,/falta|finalidad/i);
    assert.equal(first.check_question,block([2,3]),'the verified correct first item must not be asked again');
    assert.equal(first.pedagogical_state.pending_question,block([2,3]));
    assert.deepEqual(plain(first.pedagogical_state.expected_key_ideas),['2. Luis','2. para escribir','3. Marta']);
    const second=await h.send(secondText);
    assert.equal(second.student_answer_assessment,'correct');
    assert.equal(second.verification_status,'verified');
    assert.equal(second.check_question,block([3]));
    assert.equal(second.pedagogical_state.pending_question,block([3]));
    assert.deepEqual(plain(second.pedagogical_state.expected_key_ideas),['3. Marta']);
  } finally {await h.finish();}
});

test('a persistent verifier disagreement about an item cannot advance a globally partial block',async()=>{
  const text='1. Un lápiz.\n2. Luis.';
  const verdict=items=>({verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],
    corrected_reply:null,student_answer_assessment:'partial',answer_feedback:mixedFeedback,item_assessments:items});
  const firstVerdict=verdict([{question_number:1,assessment:'incorrect'},{question_number:2,assessment:'partial'}]);
  firstVerdict.answer_feedback={correct_part:'Has identificado a Luis en la segunda respuesta.',
    correction:'Mi evaluación discrepa sobre el objeto de la primera respuesta; en la segunda falta la finalidad.',
    complete_answer:'Luis recibió el material para escribir.',
    explanation:'La primera respuesta necesita revisión antes de darla por resuelta.'};
  const secondVerdict=verdict([{question_number:1,assessment:'correct'},{question_number:2,assessment:'partial'}]);
  const h=fixtureConversation({turns:[{text,output:mixedOutput()}],verificationPlan:[firstVerdict,secondVerdict]});
  try {
    const data=await h.send(text);
    assert.equal(data.verification_status,'verification_conflict','matching aggregate grades cannot conceal an item disagreement');
    assert.equal(data.student_answer_assessment,'not_applicable');
    assert.equal(data.verification_rechecked,true,'the repaired per-item assessment must be independently rechecked');
    assert.equal(data.pedagogical_state.pending_question,batchState.pending_question);
    assert.equal(data.pedagogical_state.pending_question_id,batchState.pending_question_id);
    assert.deepEqual(plain(data.mode_state),modeState,'an unresolved item dispute must not change progress');
    assert.equal(h.sandbox.followupVerifyCalls.length,2);
    assert.deepEqual(plain(h.sandbox.followupVerifyCalls[1].tutorOutput.item_assessments),firstVerdict.item_assessments,
      'the repair must carry the verifier item result, not only its aggregate grade');
  } finally {await h.finish();}
});

test('attempted indices and a global correct grade cannot replace verified item assessments',async()=>{
  const text='1. Un lápiz.';
  const h=fixtureConversation({turns:[{text,output:output({reply:'Correcto.',student_answer_assessment:'correct',
    answer_feedback:{correct_part:'Un lápiz.',correction:null,complete_answer:'Marta prestó un lápiz.',explanation:'La frase identifica el objeto.'},
    answered_question_numbers:[1],check_question:block([2,3]),expected_answer_type:'open',
    expected_key_ideas:['2. Luis','2. para escribir','3. Marta']})}]});
  try {
    const data=await h.send(text);
    assert.equal(data.pedagogical_state.pending_question,batchState.pending_question,
      'without per-item semantic verification, the attempted index is not evidence that item 1 passed');
    assert.equal(data.pedagogical_state.pending_question_id,batchState.pending_question_id);
  } finally {await h.finish();}
});

test('an answer self-correction after an error is graded against the same pending question',async()=>{
  const text='Perdón, quise decir Luis';
  const h=fixtureConversation({mode:'practice',initial:{...singleState,current_mode:'practice',conversation_stage:'practicing'},turns:[
    {text:'Marta',output:output({reply:'Marta es quien presta el lápiz; fíjate en quién lo recibe.',
      student_answer_assessment:'incorrect',answer_feedback:{correct_part:null,correction:'Marta presta el lápiz.',
        complete_answer:null,explanation:'Identifica a quién se lo presta.'},check_question:SINGLE_QUESTION,
      expected_answer_type:'short_concept',expected_key_ideas:['Luis'],help_level:2,tutor_act:'practice_question'})},
    {text,scope:{conversation_intent:'answer'},output:output({reply:'Correcto: Luis.',student_answer_assessment:'correct',
      answer_feedback:{correct_part:'Luis lo recibió.',correction:null,complete_answer:'Luis.',explanation:'La frase dice que Marta se lo prestó a Luis.'},
      check_question:QUESTIONS[0],expected_answer_type:'short_concept',expected_key_ideas:['un lápiz'],tutor_act:'practice_question'})},
  ]});
  try {
    const wrong=await h.send('Marta');
    assert.equal(wrong.student_answer_assessment,'incorrect');
    assert.equal(wrong.pedagogical_state.pending_question,SINGLE_QUESTION);
    const corrected=await h.send(text);
    const call=h.sandbox.followupTutorCalls.at(-1);
    assert.equal(call.relation,'answer_to_pending');
    assert.equal(call.pending,SINGLE_QUESTION);
    assert.equal(call.pending_id,wrong.pedagogical_state.pending_question_id);
    assert.equal(corrected.verification_status,'verified');
    assert.equal(corrected.student_answer_assessment,'correct');
    assert.equal(corrected.mode_state.correct_count,wrong.mode_state.correct_count+1);
    assert.equal(corrected.pedagogical_state.active_concept,'comprensión lectora');
    assert.equal(corrected.check_question,QUESTIONS[0]);
  } finally {await h.finish();}
});

test('an explicit correction of the topic still starts the requested new lesson',async()=>{
  const text='Quise decir cómo funcionan los volcanes';
  const h=fixtureConversation({initial:singleState,turns:[{text,
    scope:{subject:'Ciencias Naturales',concept:'los volcanes',conversation_intent:'topic_correction'},
    output:output({reply:'Un volcán permite que materiales calientes del interior de la Tierra lleguen a la superficie.',
      subject:'Ciencias Naturales',concept:'los volcanes'})}]});
  try {
    const data=await h.send(text,{action:'new_topic',intent:'new_topic'});
    const call=h.sandbox.followupTutorCalls.at(-1);
    assert.equal(call.relation,'new_topic');
    assert.equal(call.pending,null);
    assert.equal(call.pending_id,null);
    assert.equal(data.student_answer_assessment,'not_applicable');
    assert.equal(data.pedagogical_state.active_concept,'los volcanes');
    assert.equal(data.pedagogical_state.pending_question,null);
    assert.deepEqual(plain(data.pedagogical_state.expected_key_ideas),[]);
  } finally {await h.finish();}
});

for(const mode of ['homework','ask','review','explain','exam','practice'])
test(`declining questions persists in ${mode} and a later explicit request resumes them`,async()=>{
  const decline='No quiero más preguntas, explícamelo.',continueText='Sigue.',resume='Hazme una pregunta sobre lo que acabas de explicar.';
  const staleQuestion=output({reply:`Marta le prestó un lápiz a Luis para que escribiera. ${SINGLE_QUESTION}`,
    check_question:SINGLE_QUESTION,expected_answer_type:'short_concept',expected_key_ideas:['Luis'],tutor_act:'ask_short_concept'});
  const h=fixtureConversation({mode,initial:{...singleState,current_mode:mode},turns:[
    {text:decline,output:staleQuestion},{text:continueText,output:staleQuestion},
    {text:resume,output:output({reply:'Vamos con una pregunta.',check_question:QUESTIONS[0],
      expected_answer_type:'short_concept',expected_key_ideas:['un lápiz'],conversation_stage:'awaiting_student_answer',tutor_act:'ask_short_concept'})},
  ]});
  try {
    for(const text of [decline,continueText]){
      const data=await h.send(text,{action:'continue'});
      assert.equal(data.student_answer_assessment,'not_applicable');
      assert.equal(data.check_question,null,`${mode}: ${text}`);
      assert.equal(data.pedagogical_state.pending_question,null);
      assert.equal(data.pedagogical_state.pending_question_id,null);
      assert.equal(data.pedagogical_state.check_policy,'never','the explicit preference must survive a continuation');
      assert.doesNotMatch(data.reply,/[?¿]/,'an embedded question must not bypass the preference');
    }
    const resumed=await h.send(resume,{action:'continue',intent:'request_check',directive:'ASK_CHECK'});
    assert.equal(resumed.student_answer_assessment,'not_applicable');
    assert.equal(resumed.check_question,QUESTIONS[0]);
    assert.equal(resumed.pedagogical_state.pending_question,QUESTIONS[0]);
    assert.ok(resumed.pedagogical_state.pending_question_id);
    assert.notEqual(resumed.pedagogical_state.check_policy,'never','an explicit new request overrides the earlier preference');
  } finally {await h.finish();}
});

test('an explicit request to hear a little more preserves the opt-out despite changed model topic labels',async()=>{
  const decline='No quiero más preguntas; cuéntame algo sobre la historia de Italia.';
  const continuation='Cuéntame un poco más.';
  const initial={...singleState,active_subject:'Geografía e Historia',active_topic:'historia de Italia',
    active_concept:'historia de Italia',pending_question:'¿Cuál es la capital de Italia?',expected_key_ideas:['Roma']};
  const h=fixtureConversation({initial,turns:[
    {text:decline,output:output({reply:'Italia se unificó en el siglo XIX.',subject:'Geografía e Historia',
      concept:'historia de Italia',new_explained_points:['La unificación de Italia ocurrió en el siglo XIX.']})},
    {text:continuation,scope:{subject:'Historia',concept:'Renacimiento italiano',conversation_intent:'new_topic'},
      output:output({reply:'Otro periodo de la historia de Italia es el Renacimiento, con importantes obras de arte. ¿Qué significa Renacimiento?',
        subject:'Historia',concept:'Renacimiento italiano',check_question:'¿Qué significa Renacimiento?',
        expected_answer_type:'open',expected_key_ideas:['un movimiento cultural y artístico'],tutor_act:'ask_open',
        new_explained_points:['El Renacimiento fue un periodo cultural importante de la historia de Italia.']})},
  ]});
  try {
    const declined=await h.send(decline,{action:'continue'});
    assert.equal(declined.pedagogical_state.check_policy,'never');
    assert.ok(declined.pedagogical_state.explained_points.length>0,'the previous explanation provides continuity context');
    const continued=await h.send(continuation,{action:'continue'});
    assert.equal(continued.student_answer_assessment,'not_applicable');
    assert.equal(continued.pedagogical_state.last_student_intent,'continue','changed model labels must not turn a literal continuation into a topic reset');
    for(const point of declined.pedagogical_state.explained_points)assert.ok(continued.pedagogical_state.explained_points.includes(point),'a continuation retains what has already been explained');
    assert.match(continued.reply,/Renacimiento/,'the requested continuation is still delivered');
    assert.equal(continued.check_question,null,'model relabeling must not re-enable an unsolicited question');
    assert.equal(continued.pedagogical_state.pending_question,null);
    assert.equal(continued.pedagogical_state.pending_question_id,null);
    assert.equal(continued.pedagogical_state.check_policy,'never');
    assert.doesNotMatch(continued.reply,/[?¿]/,'embedded questions cannot bypass the earlier opt-out');
  } finally {await h.finish();}
});

test('real tutor and verifier contracts require semantic results for original attempted item numbers',async()=>{
  const h=harness({enabled:false,factory:false});
  const actual=vm.runInContext('({tutor,verify,sanitizePedagogicalState})',h.sandbox);
  const pedState=actual.sanitizePedagogicalState({...batchState,pending_question:block([2,3]),
    expected_key_ideas:['2. Luis','2. para escribir','3. Marta']},'explain');
  h.sandbox.followupContractCalls=[];
  // Capture real prompt/schema builders. Return no assessment or success result;
  // this assertion cannot be satisfied by a mocked correct/verified response.
  vm.runInContext(`structured=async(_env,args)=>{followupContractCalls.push(JSON.parse(JSON.stringify(args)));return{data:{},usage:{}};};`,h.sandbox);
  const args={text:'2. Luis',image:null,mode:'explain',ctx:{base:{edad:10},profile:{stage:'primaria',school_year:'5º de Primaria'},memory:[],mastery:[]},
    scope:{scope:'school',subject:'Lengua Castellana',concept:'comprensión lectora'},
    history:[{role:'assistant',text:'Marta le prestó un lápiz a Luis para que escribiera.',check_question:pedState.pending_question}],
    curriculum:[],mathCheck:null,vision:null,externalEvidence:null,modeState,practiceTarget:null,pedState,
    turnRel:'answer_to_pending',factAnchor:null,directKnowledge:false,repetitionGuard:null,answerAnchor:null};
  await actual.tutor(h.env,args);
  await actual.verify(h.env,{...args,tutorOutput:output({student_answer_assessment:'partial',answer_feedback:mixedFeedback,
    item_assessments:[{question_number:2,assessment:'partial'}],answered_question_numbers:[2]})});
  assert.equal(h.sandbox.followupContractCalls.length,2);
  for(const call of h.sandbox.followupContractCalls){
    assert.ok(call.schema.required.includes('item_assessments'),'attempt indices alone cannot certify correctness');
    const contract=call.schema.properties.item_assessments;
    assert.equal(contract.type,'array');
    assert.ok(contract.items.required.includes('question_number'));
    assert.ok(contract.items.required.includes('assessment'));
    assert.deepEqual(new Set(contract.items.properties.assessment.enum),new Set(['correct','partial','incorrect']));
    const numbers=contract.items.properties.question_number.enum;
    assert.ok(numbers.includes(2));
    assert.ok(!numbers.includes(1),'question 2 must retain its original number after question 1 was resolved');
    const prompt=call.input[0].content.map(part=>part.text||'').join('\n');
    const match=prompt.match(/^ASSESSMENT_CONTEXT=(.+)$/m);
    assert.ok(match,'the contract must be grounded in the actual questions attempted');
    const context=JSON.parse(match[1]);
    assert.deepEqual(context.items.map(item=>item.question_number),[2]);
    assert.equal(context.items[0].question,QUESTIONS[1]);
    assert.equal(context.items[0].student_answer,'Luis');
  }
  assert.deepEqual(h.inferences,[]);
});

for(const {staleVerdict,canRepair} of [{staleVerdict:'verified',canRepair:true},{staleVerdict:'pedagogy_improvement',canRepair:false}])
test(`a reported factual error cannot be published under a stale ${staleVerdict} verdict`,async()=>{
  const text='El sujeto es Marta.',question='¿Qué palabra es el sujeto en «Marta escribe»?';
  const wrongFeedback={correct_part:'Marta es el verbo de la frase.',correction:null,
    complete_answer:'Marta.',explanation:'El verbo expresa la acción.'};
  const correctedFeedback={correct_part:'Marta es el sujeto de la frase.',correction:null,
    complete_answer:'El sujeto es Marta; el verbo es escribe.',explanation:'Marta realiza la acción de escribir.'};
  const h=fixtureConversation({initial:{...singleState,pending_question:question,expected_answer_type:'open',expected_key_ideas:[]},
    turns:[{text,output:output({reply:'Correcto. Marta es el verbo de la frase.',
      student_answer_assessment:'correct',answer_feedback:wrongFeedback,tutor_act:'correct'})}],
    verificationPlan:[
      {verdict:staleVerdict,verified:false,requires_clarification:false,blocking:true,
        issues:['factual_error: la propuesta confunde el sujeto con el verbo.'],
        corrected_reply:canRepair?'Correcto. Marta es el sujeto de la frase.':null,
        student_answer_assessment:'correct',answer_feedback:correctedFeedback},
      ...(canRepair?[{verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],corrected_reply:null,
        student_answer_assessment:'correct',answer_feedback:correctedFeedback}]:[]),
    ]});
  try {
    const data=await h.send(text);
    assert.match(h.sandbox.followupVerifyCalls[0].tutorOutput.reply,/Marta es el verbo/,
      'the real response pipeline must encounter the false tutor claim before repair');
    assert.doesNotMatch(data.reply,/Marta es el verbo/);
    if(canRepair){
      assert.equal(data.verification_status,'verified');
      assert.equal(data.student_answer_assessment,'correct','a tutor error must not downgrade the correct student answer');
      assert.equal(data.verification_repaired,true,'a stale positive verdict cannot override an explicit factual-error signal');
      assert.equal(data.verification_rechecked,true,'the correction must be independently checked before delivery');
      assert.equal(h.sandbox.followupVerifyCalls.length,2);
      assert.match(data.reply,/Marta es el sujeto/);
      assert.equal(data.pedagogical_state.pending_question,null);
    }else{
      assert.equal(data.verification_status,'verification_conflict','a factual error without a verified repair must remain blocked');
      assert.equal(data.student_answer_assessment,'not_applicable');
      assert.equal(data.pedagogical_state.pending_question,question);
      assert.equal(data.pedagogical_state.pending_question_id,singleState.pending_question_id);
      assert.deepEqual(plain(data.mode_state),modeState);
      assert.equal(h.sandbox.followupVerifyCalls.length,1);
    }
  } finally {await h.finish();}
});
