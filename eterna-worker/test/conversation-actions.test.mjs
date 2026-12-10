import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {harness} from './sprint-harness.mjs';

const plain = value => JSON.parse(JSON.stringify(value));
function api() {
  const h = harness({enabled:false, factory:false});
  const methods = vm.runInContext('({comprehensionRequest,contextualCheckRequest,answerThenCheckRequest,requestedCheckForTurn,turnRelation,explicitNewTopicRequest,currentTurnContextDecision,resolvedTurnRelation,contextualAcademicScope,learningActivityContext,sanitizePedagogicalState,normalizeRequestedCheckOutput,normalizeAnswerFeedback,singleStudentAct,expectedIdeaMatch,deterministicPendingNumericTurn,validCheckBlock,remainingCheckBatch,normalizedItemAssessments,verifiedBatchItemAssessments,itemAssessmentSummary,splitCheckQuestions,indexedCheckQuestions,structuredValueMatchesSchema,assessmentContextForTurn,assessmentPedagogicalState,coherentAnswerVerification,normalizeVerifyDecision,verifierModelForTurn,modelConfiguration,verifySchemaForTurn,tutorSchemaForTurn,tutorTurnInstruction,buildPedagogicalState})',h.sandbox);
  return {...h, methods};
}
const pending = '¿Qué transporta la sangre hasta las células?';
const state = {active_subject:'Ciencias Naturales',active_topic:'la sangre',active_concept:'la sangre',pending_question:pending,pending_question_id:'question:one',expected_answer_type:'short_concept',expected_key_ideas:['oxígeno','nutrientes'],conversation_stage:'awaiting_student_answer',turn_index:4};
const three = ['¿Qué transporta la sangre hasta las células?','¿Qué órgano impulsa la sangre?','¿Qué recoge la sangre de las células?'];

test('one matching idea, an added negation or an extra false claim cannot certify a whole answer',()=>{
  const {methods:a}=api();
  for(const answer of ['Nutrientes','Nutrientes y desechos','Oxígeno y nutrientes pero nunca agua'])assert.equal(a.expectedIdeaMatch(answer,state),null,answer);
  const one = {...state,expected_key_ideas:['el corazón']};
  assert.equal(a.expectedIdeaMatch('El corazón.',one)?.assessment,'correct');
  assert.equal(a.expectedIdeaMatch('No es el corazón',one),null);
  assert.equal(a.expectedIdeaMatch('El corazón y los pulmones',one),null);
});

test('the requested count is enforced before verification even if a model omits questions',()=>{
  const {methods:a}=api(),request=a.comprehensionRequest('Hazme tres preguntas para comprobar lo aprendido');
  const output=a.normalizeRequestedCheckOutput({reply:'La sangre tiene otras funciones que ahora voy a explicar.',check_question:three[0],expected_answer_type:'short_concept',expected_key_ideas:['oxígeno','nutrientes']},{request,incoming:state,concept:state.active_concept});
  assert.equal((output.check_question.match(/\?/g)||[]).length,3);
  assert.equal(a.validCheckBlock(output.check_question,'',3),true);
  assert.doesNotMatch(output.reply,/otras funciones/);
  assert.deepEqual(plain(output.expected_key_ideas),[],'a fallback question set cannot reuse the answer key for only its first question');
  assert.equal(output.student_answer_assessment,'not_applicable');
});

test('explicit checks work within all six modes without an unrelated mode switch',()=>{
  const {methods:a}=api();
  for(const mode of ['homework','ask','review','explain','exam','practice']){
    const result=a.singleStudentAct({mode,reply:'¿Quieres que te haga preguntas?',tutorData:{check_question:three.join('\n'),concept:'la sangre'},turnRel:'check_request',incoming:state,assessment:'not_applicable',studentText:'Hazme una pregunta'});
    assert.equal((result.display_check.match(/\?/g)||[]).length,1,mode);
    assert.equal(result.pending_question,result.display_check);
    assert.doesNotMatch(result.reply,/Quieres que/);
  }
});

test('compound requests keep the additional teaching and the complete requested block',()=>{
  const {methods:a}=api(),request=a.comprehensionRequest('Cuéntame más y hazme 3 preguntas');
  const output=a.normalizeRequestedCheckOutput({reply:'El corazón impulsa la sangre a través de los vasos.',check_question:three.join('\n'),expected_answer_type:'open',expected_key_ideas:['1. oxígeno y nutrientes','2. corazón','3. desechos']},{request,incoming:state,concept:state.active_concept});
  assert.match(output.reply,/corazón impulsa/);
  assert.equal((output.check_question.match(/\?/g)||[]).length,3);
  assert.equal(output.expected_key_ideas.length,3);
});

test('structured feedback makes both the correct part and the actual correction available to the verifier',()=>{
  const {methods:a}=api();
  const output=a.normalizeAnswerFeedback({student_answer_assessment:'partial',reply:'La sangre lleva oxígeno y nutrientes.',answer_feedback:{correct_part:'Has acertado con los nutrientes.',correction:'Falta el oxígeno; los desechos se recogen de las células, no se entregan a ellas.',complete_answer:'La sangre lleva oxígeno y nutrientes a las células.',explanation:'Transportar lo necesario y recoger residuos son funciones distintas.'}},{turnRel:'answer_to_pending',mode:'explain'});
  assert.match(output.reply,/parcialmente correcta/);
  assert.match(output.reply,/acertado con los nutrientes/);
  assert.match(output.reply,/desechos se recogen/);
  assert.match(output.reply,/oxígeno y nutrientes/);
});

test('real-model feedback fragments form complete sentences before verification',()=>{
  const {methods:a}=api();
  // Synthetic production-model smoke, 2026-12-10: its structured fields had
  // correct content but no terminal punctuation in the first three fragments.
  const output=a.normalizeAnswerFeedback({student_answer_assessment:'partial',reply:'Tu respuesta está incompleta.',answer_feedback:{
    correct_part:'La sangre transporta nutrientes y recoge desechos',
    correction:'La respuesta está incompleta, ya que no menciona el oxígeno',
    complete_answer:'La función principal de la sangre es transportar oxígeno y nutrientes a las células y recoger los desechos que producen',
    explanation:'La sangre es esencial para llevar oxígeno y nutrientes a todas las células del cuerpo y para recoger los desechos que estas células producen. Esto incluye el dióxido de carbono y otros productos de desecho.',
  }},{turnRel:'answer_to_pending',mode:'explain'});
  assert.match(output.reply,/recoge desechos\. La respuesta está incompleta/);
  assert.match(output.reply,/menciona el oxígeno\. La función principal/);
  assert.match(output.reply,/que producen\. La sangre es esencial/);
  assert.doesNotMatch(output.reply,/\.\./);
});

test('an unfinished batch retains its remaining questions; a completed stale batch stays closed',()=>{
  const {methods:a}=api(),block=three.map((q,i)=>`${i+1}. ${q}`).join('\n'),incoming={...state,pending_question:block};
  const partial=a.singleStudentAct({mode:'explain',reply:'Correcto: lleva oxígeno y nutrientes.',tutorData:{check_question:three.slice(1).join('\n')},turnRel:'answer_to_pending',incoming,assessment:'correct',studentText:'1. Oxígeno y nutrientes',verifiedItemAssessments:[{question_number:1,assessment:'correct'}]});
  assert.equal((partial.pending_question.match(/\?/g)||[]).length,2);
  const complete=a.singleStudentAct({mode:'explain',reply:'Correcto: las tres respuestas están bien.',tutorData:{check_question:block},turnRel:'answer_to_pending',incoming,assessment:'correct',studentText:'1. Oxígeno y nutrientes. 2. El corazón. 3. Desechos.',verifiedItemAssessments:[{question_number:1,assessment:'correct'},{question_number:2,assessment:'correct'},{question_number:3,assessment:'correct'}]});
  assert.equal(complete.pending_question,null);
  assert.equal(complete.display_check,null);
});

test('a numeric answer to one item cannot close or grade an entire multi-question activity',()=>{
  const {methods:a}=api(),batch={...state,active_subject:'Matemáticas',pending_question:'1. ¿Cuánto es 2 + 3?\n2. ¿Cuánto es 4 + 5?',expected_answer_type:'open',expected_key_ideas:['5','9']};
  const result=a.deterministicPendingNumericTurn({mode:'explain',text:'5',turnRel:'answer_to_pending',incomingPedState:batch,incomingModeState:{},subject:'Matemáticas',concept:'sumas'});
  assert.equal(result,null,'the semantic tutor must evaluate attempted items and keep remaining items');
});

test('long bounded question sets survive canonical state round trips without losing the last item',()=>{
  const {methods:a}=api(),questions=Array.from({length:8},(_,i)=>`${i+1}. ¿Cómo aplicarías la idea ${i+1} del ejemplo que acabamos de estudiar y qué razón darías para justificar ese paso?`),block=questions.join('\n');
  assert.ok(block.length>600);
  const next=a.sanitizePedagogicalState({...state,pending_question:block,unresolved_question:block},'explain');
  assert.equal(next.pending_question,block);
  assert.equal(next.unresolved_question,block);
  assert.equal(a.validCheckBlock(block,'',8),true);
});

test('a new topic with no questions cannot reuse the previous contextual scope',()=>{
  const {methods:a}=api(),text='Ahora explícame la fotosíntesis sin preguntas';
  assert.equal(a.turnRelation(text,state,[]),'new_topic');
  assert.equal(a.contextualAcademicScope(text,state,[]),null);
  const activity=a.learningActivityContext({text,pedState:state,mode:'explain',scope:{scope:'school',subject:'Ciencias Naturales',concept:'fotosíntesis',request_type:'explanation'}});
  assert.equal(activity.concept,'fotosíntesis');
  assert.equal(activity.check_policy,'never');
});

test('HTTP topic changes preserve no-questions preference and replace the old lesson state',async()=>{
  const h=api(),text='Ahora explícame la fotosíntesis sin preguntas';
  h.sandbox.topicScopeCalls=0;
  h.sandbox.newTopicTutorData={
    reply:'En la fotosíntesis, las plantas utilizan la energía de la luz para transformar agua y dióxido de carbono en materia orgánica y liberar oxígeno.',
    subject:'Ciencias Naturales',concept:'fotosíntesis',help_level:1,
    check_question:'¿Qué necesitan las plantas para realizar la fotosíntesis?',
    practice_suggestion:null,student_answer_assessment:'not_applicable',answer_feedback:null,
    needs_clarification:false,strategy_used:'direct_explanation',mode_state:{},
    expected_answer_type:'open',expected_key_ideas:['luz','agua','dióxido de carbono'],likely_misconceptions:[],
    conversation_stage:'awaiting_student_answer',tutor_act:'ask_open',new_explained_points:['La fotosíntesis transforma agua y dióxido de carbono usando energía luminosa'],
  };
  vm.runInContext(`
    moderate=async()=>({flagged:false});
    classifyScope=async()=>{topicScopeCalls++;return{scope:'school',subject:'Ciencias Naturales',concept:'fotosíntesis',intent:'educational_explanation',request_type:'explanation',conversation_intent:'new_topic',requested_question_count:0,needs_clarification:false,self_contained:true,sensitive_topic:false,unsafe_action:false}};
    tutor=async()=>({data:newTopicTutorData,usage:{}});
    verify=async()=>({data:{verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],corrected_reply:null},usage:{}});
  `,h.sandbox);
  const response=await h.fetchTurn({text,mode:'explain',locale:'es',client_state_contract:3,
    request_id:'request:no-check-new-topic',client_turn_id:'request:no-check-new-topic',
    session_id:'session:no-check-new-topic',student_action:'continue',
    pedagogical_state:{...state,explained_points:['La sangre transporta oxígeno y nutrientes'],known_points:['nutrientes']},
    history:[{role:'assistant',text:'La sangre transporta oxígeno y nutrientes.',check_question:pending}],
  });
  assert.equal(response.status,200,JSON.stringify(response.data));
  assert.equal(h.sandbox.topicScopeCalls,1,'an explicit new topic must be classified instead of inheriting the old scope');
  assert.equal(response.data.pedagogical_state.active_concept,'fotosíntesis');
  assert.equal(response.data.pedagogical_state.last_student_intent,'new_topic');
  assert.equal(response.data.pedagogical_state.pending_question,null);
  assert.equal(response.data.pedagogical_state.pending_question_id,null);
  assert.equal(response.data.check_question,null,'the new topic must preserve the explicit no-questions request');
  assert.equal(response.data.student_answer_assessment,'not_applicable');
  assert.doesNotMatch(response.data.pedagogical_state.explained_points.join(' '),/sangre|nutrientes/);
  assert.deepEqual(plain(response.data.pedagogical_state.known_points),[]);
  await h.drain();
  assert.deepEqual(h.inferences,[]);
});

test('compound requests separate an actual answer from the next-question instruction',()=>{
  const {methods:a}=api();
  for(const text of ['El corazón, hazme otra pregunta','El corazón. Haceme otra','El corazón y ahora hazme la siguiente pregunta']){
    const request=a.answerThenCheckRequest(text,state);
    assert.equal(request?.evaluate_answer_first,true,text);
    assert.equal(request.answer_text,'El corazón',text);
    assert.equal(a.turnRelation(text,state,[]),'answer_to_pending');
    const schema=a.tutorSchemaForTurn({mode:'explain',scope:{conversation_request:request},pedState:state,turnRel:'answer_to_pending'});
    assert.deepEqual(plain(schema.properties.student_answer_assessment.enum),['correct','partial','incorrect']);
    assert.equal(schema.properties.check_question.type,'string');
  }
  for(const text of ['Hazme otra pregunta','Haceme otra','Vale, hazme otra pregunta','Sí, hazme otra pregunta','Explícame la circulación y hazme otra pregunta','No sé, hazme otra pregunta','No quiero preguntas','Analiza la frase «El corazón, hazme otra pregunta»']){
    assert.equal(a.answerThenCheckRequest(text,state),null,text);
  }
  assert.equal(a.answerThenCheckRequest('Sí, hazme otra pregunta',{...state,expected_answer_type:'yes_no'})?.evaluate_answer_first,true);
});

test('an empty numbered placeholder cannot count as an answered item',()=>{
  const {methods:a}=api(),incoming={...state,pending_question:three.map((q,i)=>`${i+1}. ${q}`).join('\n'),expected_key_ideas:['1. oxígeno y nutrientes','2. corazón','3. desechos']};
  for(const answer of ['1. Oxígeno y nutrientes\n2. ','1. Oxígeno y nutrientes\n2. ?','1. Oxígeno y nutrientes\n2. No sé']){
    const result=a.remainingCheckBatch({incoming,tutorData:{check_question:null,answered_question_numbers:[1,2,3]},assessment:'correct',studentText:answer,verifiedItemAssessments:[{question_number:1,assessment:'correct'},{question_number:2,assessment:'correct'},{question_number:3,assessment:'correct'}]});
    assert.equal(result.check,`2. ${three[1]}\n3. ${three[2]}`,answer);
    assert.deepEqual(plain(result.ideas),['2. corazón','3. desechos']);
  }
  const partial=a.remainingCheckBatch({incoming,tutorData:{answered_question_numbers:[1]},assessment:'partial',studentText:'1. Nutrientes',verifiedItemAssessments:[{question_number:1,assessment:'partial'}]});
  assert.equal(partial.check,incoming.pending_question,'an index cannot turn partial semantic feedback into mastery');
});

test('unlabelled batch progress requires semantic evidence and incomplete batches do not claim every idea as known',()=>{
  const {methods:a}=api(),incoming={...state,pending_question:three.map((q,i)=>`${i+1}. ${q}`).join('\n'),expected_key_ideas:['1. oxígeno y nutrientes','2. corazón','3. desechos']};
  const noEvidence=a.remainingCheckBatch({incoming,tutorData:{check_question:null},assessment:'correct',studentText:'Oxígeno y nutrientes'});
  assert.equal(noEvidence.check,incoming.pending_question);
  const attemptsOnly=a.remainingCheckBatch({incoming,tutorData:{check_question:null,answered_question_numbers:[1]},assessment:'correct',studentText:'Oxígeno y nutrientes'});
  assert.equal(attemptsOnly.check,incoming.pending_question,'an attempted number is not a verified correct result');
  const evidence=a.remainingCheckBatch({incoming,studentText:'Oxígeno y nutrientes',verifiedItemAssessments:[{question_number:1,assessment:'correct'}]});
  assert.equal(evidence.check,`2. ${three[1]}\n3. ${three[2]}`);
  const schema=a.tutorSchemaForTurn({mode:'explain',pedState:incoming,turnRel:'answer_to_pending'});
  assert.ok(schema.required.includes('answered_question_numbers'));
  const next=a.buildPedagogicalState({incoming,mode:'explain',subject:incoming.active_subject,concept:incoming.active_concept,tutorOutput:{expected_answer_type:'open',expected_key_ideas:evidence.ideas},assessment:'correct',finalCheck:evidence.check,turnRel:'answer_to_pending'});
  assert.deepEqual(plain(next.known_points),[],'a correct first answer does not establish knowledge of all three answers');
});

test('next-question fallback never puts the old question back and preserves feedback',()=>{
  const {methods:a}=api(),old='Con tus palabras, ¿cuál es la idea principal de la sangre?',incoming={...state,pending_question:old};
  const request=a.requestedCheckForTurn('El corazón, hazme otra pregunta',null,null,null,incoming);
  const result=a.normalizeRequestedCheckOutput({reply:'La parte del corazón es correcta.',check_question:old,student_answer_assessment:'partial',expected_answer_type:'open',expected_key_ideas:['corazón']},{request,incoming,concept:'la sangre'});
  assert.notEqual(result.check_question,old);
  assert.equal(result.student_answer_assessment,'partial');
  assert.equal(result.reply,'La parte del corazón es correcta.');
  const batch=a.normalizeRequestedCheckOutput({reply:'',check_question:null,student_answer_assessment:'not_applicable',expected_answer_type:'open',expected_key_ideas:[]},{request:{kind:'check_request',question_count:8,next_question:true},incoming,concept:'la sangre'});
  assert.equal((batch.check_question.match(/\?/g)||[]).length,8);
  assert.ok(!batch.check_question.includes(old));
});

for(const mode of ['practice','exam'])test(`HTTP help preserves the active ${mode} question when the tutor explains without asking another`,async()=>{
  const h=api(),question='¿Qué órgano impulsa la sangre?',key=['el corazón'];
  vm.runInContext(`
    moderate=async()=>({flagged:false});
    classifyScope=async()=>({scope:'school',subject:'Ciencias Naturales',concept:'la circulación',needs_clarification:false,self_contained:true});
    tutor=async()=>({data:{reply:'El corazón impulsa la sangre. Imagínalo como una bomba que mantiene el líquido en movimiento.',subject:'Ciencias Naturales',concept:'la circulación',help_level:2,check_question:null,practice_suggestion:null,student_answer_assessment:'not_applicable',answer_feedback:null,needs_clarification:false,strategy_used:'analogy',mode_state:{},expected_answer_type:'none',expected_key_ideas:[],likely_misconceptions:[],conversation_stage:'explaining',tutor_act:'explain',new_explained_points:[]},usage:{}});
    verify=async()=>({data:{verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],corrected_reply:null},usage:{}});
  `,h.sandbox);
  const response=await h.fetchTurn({text:'No sé, explicámelo',mode,locale:'es',client_state_contract:3,
    request_id:`request:help:${mode}`,client_turn_id:`request:help:${mode}`,session_id:`session:help:${mode}`,student_action:'continue',
    pedagogical_state:{...state,active_topic:'la circulación',active_concept:'la circulación',pending_question:question,pending_question_id:'question:help:heart',expected_key_ideas:key},
    mode_state:{question_number:0,difficulty:2,correct_count:0,partial_count:0,incorrect_count:0},history:[],
  });
  assert.equal(response.status,200,JSON.stringify(response.data));
  assert.equal(response.data.student_answer_assessment,'not_applicable');
  assert.equal(response.data.check_question,question);
  assert.equal(response.data.pedagogical_state.pending_question_id,'question:help:heart');
  assert.equal(response.data.pedagogical_state.expected_answer_type,'short_concept');
  assert.deepEqual(plain(response.data.pedagogical_state.expected_key_ideas),key);
  assert.equal(response.data.mode_state.question_number,0,'help must not advance the completed-question counter');
  assert.equal(response.data.activity_state.question_number,1,'the first question is still active');
  assert.equal(response.data.mode_state.correct_count,0);
  assert.equal(response.data.mode_state.incorrect_count,0);
  await h.drain();
  assert.deepEqual(h.inferences,[]);
});


test('labelled answer keys stay tied to original question numbers as a batch progresses',()=>{
  const {methods:a}=api(),incoming={...state,pending_question:three.map((q,i)=>`${i+1}. ${q}`).join('\n'),expected_key_ideas:['1. oxígeno y nutrientes','2. corazón','3. desechos']};
  const first=a.remainingCheckBatch({incoming,studentText:'1. Oxígeno y nutrientes',verifiedItemAssessments:[{question_number:1,assessment:'correct'}]});
  assert.deepEqual(plain(first.ideas),['2. corazón','3. desechos']);
  const next={...incoming,pending_question:first.check,expected_key_ideas:first.ideas};
  const rubric=a.assessmentContextForTurn({text:'2. El corazón',pedState:next,turnRel:'answer_to_pending'});
  assert.deepEqual(plain(rubric.items),[{question_number:2,question:three[1],student_answer:'El corazón',expected_key_ideas:['corazón']}]);
  assert.deepEqual(plain(rubric.excluded_question_numbers),[3]);
  assert.equal(next.pending_question,first.check,'the canonical batch is not mutated while narrowing the rubric');
  const second=a.remainingCheckBatch({incoming:next,studentText:'2. El corazón',verifiedItemAssessments:[{question_number:2,assessment:'correct'}]});
  assert.deepEqual(plain(second.ideas),['3. desechos']);
  const ambiguous={...incoming,expected_key_ideas:['oxígeno','nutrientes','corazón']};
  assert.deepEqual(plain(a.assessmentContextForTurn({text:'2. El corazón',pedState:ambiguous,turnRel:'answer_to_pending'}).items[0].expected_key_ideas),[],'equal counts do not establish which question an unlabelled key belongs to');
  assert.deepEqual(plain(a.remainingCheckBatch({incoming:ambiguous,studentText:'1. Oxígeno y nutrientes',verifiedItemAssessments:[{question_number:1,assessment:'correct'}]}).ideas),[]);
});

test('independent assessment disagreement cannot be approved by a verified flag',()=>{
  const {methods:a}=api(),assessmentContext=a.assessmentContextForTurn({text:'El corazón',pedState:{...state,pending_question:three[1],expected_key_ideas:['corazón']},turnRel:'answer_to_pending'});
  // The actual 2026-12-10 smoke called this partial for omitting an explanation
  // that the question had never requested. A corrected label must change all
  // output fields together, even when the verifier omits corrected_reply.
  const tutorOutput={reply:'Tu respuesta es parcialmente correcta. Falta la explicación de por qué el corazón es esencial.',student_answer_assessment:'partial'};
  const answer_feedback={correct_part:'Correcto.',correction:null,complete_answer:'El corazón impulsa la sangre.',explanation:'La pregunta pedía identificar el órgano.'};
  const verified={verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],corrected_reply:null,student_answer_assessment:'correct',answer_feedback};
  const repair=a.coherentAnswerVerification(verified,{assessmentContext,tutorOutput,mode:'explain'});
  assert.equal(repair.verdict,'contradiction');
  assert.equal(repair.verified,false);
  assert.equal(repair.student_answer_assessment,'correct');
  assert.match(repair.corrected_reply,/Correcto/);
  assert.doesNotMatch(repair.corrected_reply,/parcial|Falta/);
  const absent=a.coherentAnswerVerification({...verified,student_answer_assessment:undefined},{assessmentContext,tutorOutput,mode:'explain'});
  assert.equal(absent.verified,false);
  assert.equal(absent.blocking,true);
  assert.equal(absent.corrected_reply,null);
  const repaired={...tutorOutput,student_answer_assessment:'correct',answer_feedback,reply:repair.corrected_reply};
  assert.equal(a.coherentAnswerVerification(verified,{assessmentContext,tutorOutput:repaired,mode:'explain'}).verified,true);
});

test('HTTP independent correction replaces a false partial grade before advancing the batch',async()=>{
  const h=api(),block=three.map((q,i)=>`${i+1}. ${q}`).join('\n');
  h.sandbox.rubricBlock=block;
  h.sandbox.verifyRubricCalls=[];
  h.sandbox.persistedRubricInputs=[];
  vm.runInContext(`
    moderate=async()=>({flagged:false});
    classifyScope=async()=>({scope:'school',subject:'Ciencias Naturales',concept:'la sangre',needs_clarification:false,self_contained:true});
    const originalSaveRubricMemory=saveMem; saveMem=async(...args)=>{persistedRubricInputs.push(JSON.stringify(args[2]));return originalSaveRubricMemory(...args);};
    tutor=async()=>({data:{assessment_reference:{items:[{question_number:1,requested_information:'PRIVATE_TUTOR_REFERENCE',required_constraints:[],minimum_sufficient_answer:'Oxígeno y nutrientes'}]},reply:'Tu respuesta es parcialmente correcta.',subject:'Ciencias Naturales',concept:'la sangre',help_level:1,check_question:rubricBlock,practice_suggestion:null,student_answer_assessment:'partial',answer_feedback:{correct_part:'La sangre lleva oxígeno y nutrientes a las células.',correction:'Falta mencionar que recoge desechos metabólicos.',complete_answer:'Lleva oxígeno y nutrientes y recoge desechos.',explanation:'La sangre también recoge desechos.'},needs_clarification:false,strategy_used:'direct_explanation',mode_state:{},expected_answer_type:'open',expected_key_ideas:['oxígeno y nutrientes','corazón','desechos'],likely_misconceptions:[],conversation_stage:'awaiting_student_answer',tutor_act:'ask_open',new_explained_points:[],answered_question_numbers:[1],item_assessments:[{question_number:1,assessment:'partial'}]},usage:{}});
    structured=async(env,args)=>{
      verifyRubricCalls.push(args);
      if(args.name!=='eterna_verify_v32')throw new Error('Unexpected inference '+args.name);
      return{data:{assessment_reference:{items:[{question_number:1,requested_information:'PRIVATE_VERIFIER_REFERENCE',required_constraints:[],minimum_sufficient_answer:'Oxígeno y nutrientes'}]},item_assessments:[{question_number:1,assessment:'correct'}],verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],corrected_reply:null,student_answer_assessment:'correct',answer_feedback:{correct_part:'Correcto.',correction:null,complete_answer:'La sangre lleva oxígeno y nutrientes a las células.',explanation:'Eso responde a las sustancias que llegan a las células.'}},usage:{}};
    };
  `,h.sandbox);
  const response=await h.fetchTurn({text:'1. Oxígeno y nutrientes',mode:'explain',locale:'es',client_state_contract:3,
    request_id:'request:scoped-assessment:1',client_turn_id:'request:scoped-assessment:1',session_id:'session:scoped-assessment',student_action:'answer',answered_question_id:'question:one',
    pedagogical_state:{...state,pending_question:block,expected_answer_type:'open',expected_key_ideas:['oxígeno y nutrientes','corazón','desechos']},
    mode_state:{question_number:0,difficulty:2,correct_count:0,partial_count:0,incorrect_count:0},history:[],
  });
  assert.equal(response.status,200,JSON.stringify(response.data));
  assert.equal(response.data.verification_status,'verified');
  assert.equal(response.data.verification_repaired,true);
  assert.equal(response.data.verification_rechecked,true);
  assert.equal(response.data.student_answer_assessment,'correct');
  assert.doesNotMatch(response.data.reply,/parcial|Falta|desechos/i);
  assert.equal(response.data.pedagogical_state.pending_question,`2. ${three[1]}\n3. ${three[2]}`);
  assert.deepEqual(plain(response.data.pedagogical_state.expected_key_ideas),[],'ambiguous unnumbered keys cannot become requirements for the remaining items');
  assert.equal(h.sandbox.verifyRubricCalls.length,2,'a structural correction is independently rechecked before it can advance');
  const secondPrompt=h.sandbox.verifyRubricCalls[1].input[0].content.map(part=>part.text||'').join('\n');
  assert.match(secondPrompt,/"student_answer_assessment":"correct"/);
  assert.doesNotMatch(JSON.stringify(response.data),/assessment_reference|PRIVATE_(?:TUTOR|VERIFIER)_REFERENCE/,'the internal reference is never part of the child response or state');
  assert.doesNotMatch(secondPrompt,/PRIVATE_(?:TUTOR|VERIFIER)_REFERENCE/,'the verifier constructs its own reference');
  await h.drain();
  assert.ok(h.sandbox.persistedRubricInputs.length);
  for(const payload of h.sandbox.persistedRubricInputs)assert.doesNotMatch(payload,/assessment_reference|PRIVATE_(?:TUTOR|VERIFIER)_REFERENCE/,'internal references never reach academic memory');
  assert.deepEqual(h.inferences,[]);
});


test('an explicit question block keeps its requested material without requiring a previous lesson',async()=>{
  const h=api(),text='Hazme tres preguntas juntas: una sobre lo que la sangre lleva a las células, otra sobre qué órgano la impulsa y otra sobre lo que recoge de las células.';
  const material='una sobre lo que la sangre lleva a las células, otra sobre qué órgano la impulsa y otra sobre lo que recoge de las células.';
  const request=h.methods.comprehensionRequest(text);
  assert.equal(request.requested_material,material);
  assert.equal(request.question_count,3);
  const actual=vm.runInContext('({tutor,verify})',h.sandbox);
  h.sandbox.explicitMaterialCalls=[];
  vm.runInContext(`structured=async(_env,args)=>{explicitMaterialCalls.push(JSON.parse(JSON.stringify(args)));return{data:{},usage:{}};};`,h.sandbox);
  const pedState=h.methods.sanitizePedagogicalState({},'explain'),ctx={base:{edad:10},profile:{stage:'primaria',school_year:'5º de Primaria'},memory:[],mastery:[]};
  const args={text,image:null,mode:'explain',ctx,scope:{scope:'school',subject:null,concept:null,conversation_request:request},history:[],curriculum:[],mathCheck:null,vision:null,externalEvidence:null,modeState:{},practiceTarget:null,pedState,turnRel:'check_request',factAnchor:null,directKnowledge:false,repetitionGuard:null,answerAnchor:null};
  await actual.tutor(h.env,args);
  await actual.verify(h.env,{...args,tutorOutput:{reply:'Vamos a comprobarlo.',check_question:three.join('\n'),expected_key_ideas:[]}});
  assert.equal(h.sandbox.explicitMaterialCalls.length,2);
  const call=h.sandbox.explicitMaterialCalls[0],schema=call.schema;
  assert.equal(schema.properties.check_question.type,'string');
  assert.equal(h.methods.structuredValueMatchesSchema(null,schema.properties.check_question),false,'the null check from smoke C must be rejected before normalization');
  assert.equal(h.methods.structuredValueMatchesSchema('offer_continuation',schema.properties.tutor_act),false);
  assert.equal(h.methods.structuredValueMatchesSchema('ask_open',schema.properties.tutor_act),true);
  assert.ok(!schema.properties.expected_answer_type.enum.includes('none'));
  assert.deepEqual(plain(schema.properties.conversation_stage.enum),['awaiting_student_answer']);
  for(const sent of h.sandbox.explicitMaterialCalls){
    const prompt=sent.input[0].content.map(part=>part.text||'').join('\n');
    assert.ok(prompt.includes(JSON.stringify(material)),'both tutor and verifier retain every requested subtopic');
  }
  assert.deepEqual(h.inferences,[]);
});

test('known material forces a question act in every mode while an unspecified check still allows clarification',()=>{
  const {methods:a}=api(),text='Hazme dos preguntas juntas: una sobre el sujeto y otra sobre el predicado.',request=a.comprehensionRequest(text);
  assert.equal(request.requested_material,'una sobre el sujeto y otra sobre el predicado.');
  assert.equal(a.comprehensionRequest('Hazme   dos   preguntas juntas: una sobre el sujeto y otra sobre el predicado.').requested_material,request.requested_material,'source indices must remain stable when whitespace is normalized elsewhere');
  for(const mode of ['homework','ask','review','explain','exam','practice']){
    const schema=a.tutorSchemaForTurn({mode,scope:{conversation_request:request},pedState:{},turnRel:'check_request'});
    assert.equal(schema.properties.check_question.type,'string',mode);
    assert.ok(!schema.properties.tutor_act.enum.includes('offer_continuation'),mode);
  }
  for(const text of ['Hazme tres preguntas','Hazme una pregunta sobre lo aprendido','Hazme una pregunta sobre lo que acabas de explicar']){
    const request=a.comprehensionRequest(text);
    assert.equal(request.requested_material,undefined,text);
    const schema=a.tutorSchemaForTurn({mode:'explain',scope:{conversation_request:request},pedState:{},turnRel:'check_request'});
    assert.ok(schema.properties.check_question.type.includes('null'),text);
  }
});


test('HTML line breaks preserve the real requested questions before block validation',()=>{
  const {methods:a}=api(),questions=[
    '¿Qué sustancias lleva la sangre a las células del cuerpo para que puedan realizar sus funciones correctamente?',
    '¿Qué órgano es responsable de bombear la sangre a través de las arterias y venas para que llegue a todas las partes del cuerpo?',
    '¿Qué producto de desecho recoge la sangre de las células y lleva de regreso a los pulmones para ser eliminado?',
  ];
  const text='Ahora hazme tres preguntas nuevas: una sobre qué lleva la sangre a las células, otra sobre qué órgano la impulsa y otra sobre qué recoge de las células.';
  const request=a.comprehensionRequest(text);
  assert.equal(request.question_count,3);
  assert.equal(request.requested_material,text.split(': ')[1]);
  for(const br of ['<br>','<br/>','<br />','<BR />']){
    const check=questions.map((question,index)=>`${index+1}. ${question}`).join(br),keys=['oxígeno y nutrientes','corazón','dióxido de carbono'];
    const result=a.normalizeRequestedCheckOutput({reply:'Vamos a comprobarlo con 3 preguntas.',check_question:check,expected_answer_type:'short_concept',expected_key_ideas:keys},{request,incoming:{},concept:'Sistema circulatorio'});
    assert.deepEqual(plain(a.splitCheckQuestions(result.check_question)),questions,br);
    assert.equal(result.check_question,questions.map((question,index)=>`${index+1}. ${question}`).join('\n'),br);
    assert.deepEqual(plain(result.expected_key_ideas),keys,'valid model questions must not trigger fallback keys');
    assert.doesNotMatch(result.check_question,/<br|idea principal|Qué ejemplo/i);
    const remaining=`2. ${questions[1]}${br}3. ${questions[2]}`;
    assert.deepEqual(plain(a.indexedCheckQuestions(remaining).map(item=>item.number)),[2,3],'original labels survive HTML line breaks');
  }
});

for(const mode of ['homework','ask','review','explain','exam','practice'])
test(`HTTP a recoverable verifier conflict preserves the pending ${mode} question and learning state`,async()=>{
  const h=api(),question='3. ¿Qué recoge la sangre de las células del cuerpo y lleva de regreso a los pulmones?',questionId=`question:conflict:${mode}`;
  const incoming=h.methods.sanitizePedagogicalState({...state,current_mode:mode,pending_question:question,pending_question_id:questionId,expected_answer_type:'open',expected_key_ideas:['dióxido de carbono'],likely_misconceptions:['confundir lo que transporta con lo que recoge'],conversation_stage:mode==='exam'?'examining':mode==='practice'?'practicing':'awaiting_student_answer',turn_index:6,last_tutor_act:'ask_open',explained_points:['La circulación conecta los órganos del cuerpo'],known_points:['El corazón impulsa la sangre'],unresolved_question:question,expected_student_act:'answer',last_question_type:'open',next_teaching_goal:'comprobar la última respuesta',confusion_count:1,simplification_level:1},mode);
  const modeState={question_number:2,difficulty:2,correct_count:2,partial_count:0,incorrect_count:0,focus:'la sangre'};
  h.sandbox.conflictVerifyCalls=0;
  vm.runInContext(`
    moderate=async()=>({flagged:false});
    classifyScope=async()=>({scope:'school',subject:'Ciencias Naturales',concept:'la sangre',needs_clarification:false,self_contained:true});
    tutor=async()=>({data:{reply:'Correcto: recoge dióxido de carbono.',subject:'Ciencias Naturales',concept:'la sangre',help_level:5,check_question:null,practice_suggestion:null,student_answer_assessment:'correct',answer_feedback:{correct_part:'Correcto.',correction:null,complete_answer:'Recoge dióxido de carbono.',explanation:'Lo transporta hasta los pulmones.'},needs_clarification:false,strategy_used:'direct_explanation',mode_state:{question_number:4,correct_count:3},expected_answer_type:'none',expected_key_ideas:[],likely_misconceptions:[],conversation_stage:'complete',tutor_act:'correct',new_explained_points:['Afirmación que aún no ha superado verificación']},usage:{}});
    verify=async()=>{conflictVerifyCalls++;return{data:{verdict:'factual_error',verified:false,requires_clarification:false,blocking:true,issues:['disputa no resuelta'],corrected_reply:conflictVerifyCalls===1?'Propuesta de corrección pendiente de verificar.':null},usage:{}};};
  `,h.sandbox);
  const response=await h.fetchTurn({text:'3. El dióxido de carbono',mode,locale:'es',client_state_contract:3,
    request_id:`request:conflict:${mode}`,client_turn_id:`request:conflict:${mode}`,session_id:`session:conflict:${mode}`,student_action:'answer',answered_question_id:questionId,
    pedagogical_state:incoming,mode_state:modeState,activity_state:{contract_version:3,session_id:`session:conflict:${mode}`,mode,phase:'WAIT',question_id:questionId,question_number:3,correct_count:2,partial_count:0,incorrect_count:0,difficulty:2,hints_used:1,last_action_id:null,next_transition:'ASSESS'},history:[],
  });
  assert.equal(response.status,200,JSON.stringify(response.data));
  assert.equal(response.data.verification_status,'verification_conflict');
  assert.equal(response.data.retryable,true);
  assert.equal(response.data.verification_rechecked,true);
  assert.equal(response.data.student_answer_assessment,'not_applicable');
  assert.equal(response.data.check_question,question);
  assert.deepEqual(plain(response.data.pedagogical_state),{...plain(incoming),student_answer_assessment:'not_applicable'},'no unverified explanation, key, counter or new question may replace canonical state');
  assert.deepEqual(plain(response.data.mode_state),modeState);
  assert.equal(response.data.activity_state.question_id,questionId);
  assert.equal(response.data.activity_state.phase,'WAIT');
  assert.equal(response.data.activity_state.correct_count,2);
  assert.equal(response.data.activity_state.question_number,3,'the active question number does not change on a recoverable conflict');
  assert.equal(response.data.activity_state.hints_used,1);
  assert.equal(h.sandbox.conflictVerifyCalls,2);
  await h.drain();
  assert.deepEqual(h.inferences,[]);
});


test('answer schemas build an internal minimal reference before grading and a verifier verdict',async()=>{
  const h=api(),actual=vm.runInContext('({tutor,verify})',h.sandbox),question='¿Qué le prestó Marta a Luis?';
  const pedState=h.methods.sanitizePedagogicalState({...state,active_subject:'Lengua Castellana',active_topic:'comprensión lectora',active_concept:'comprensión lectora',pending_question:question,expected_key_ideas:['un lápiz']},'explain');
  h.sandbox.referenceContractCalls=[];
  vm.runInContext(`structured=async(_env,args)=>{referenceContractCalls.push(JSON.parse(JSON.stringify(args)));return{data:{},usage:{}};};`,h.sandbox);
  const args={text:'Un lápiz',image:null,mode:'explain',ctx:{base:{edad:10},profile:{stage:'primaria',school_year:'5º de Primaria'},memory:[],mastery:[]},scope:{scope:'school',subject:'Lengua Castellana',concept:'comprensión lectora'},history:[{role:'assistant',text:'Marta le prestó un lápiz a Luis.',check_question:question}],curriculum:[],mathCheck:null,vision:null,externalEvidence:null,modeState:{},practiceTarget:null,pedState,turnRel:'answer_to_pending',factAnchor:null,directKnowledge:false,repetitionGuard:null,answerAnchor:null};
  await actual.tutor(h.env,args);
  await actual.verify(h.env,{...args,tutorOutput:{reply:'Correcto.',student_answer_assessment:'correct',answer_feedback:{correct_part:'Correcto.',correction:null,complete_answer:'Un lápiz.',explanation:'Se pregunta por el objeto prestado.'},check_question:null,expected_key_ideas:['UNUSED_NEXT_QUESTION_KEY'],assessment_reference:{items:[{question_number:1,requested_information:'PRIVATE_TUTOR_REFERENCE',required_constraints:[],minimum_sufficient_answer:'un lápiz'}]}}});
  assert.equal(h.sandbox.referenceContractCalls.length,2);
  for(const [index,call] of h.sandbox.referenceContractCalls.entries()){
    const keys=Object.keys(call.schema.properties);
    assert.deepEqual(keys.slice(0,3),['assessment_reference','answer_feedback','student_answer_assessment']);
    assert.deepEqual(plain(call.schema.required.slice(0,3)),['assessment_reference','answer_feedback','student_answer_assessment']);
    const item=call.schema.properties.assessment_reference.properties.items.items;
    assert.deepEqual(Object.keys(item.properties),['question_number','requested_information','required_constraints','minimum_sufficient_answer']);
    assert.deepEqual(plain(item.required),['question_number','requested_information','required_constraints','minimum_sufficient_answer']);
    assert.equal(item.properties.required_constraints.type,'array');
    assert.equal(item.properties.minimum_sufficient_answer.minLength,1);
    assert.match(call.instructions,/assessment_reference/);
    assert.match(call.instructions,/Qué compró Ana/,'the general subject/object distinction is part of the evaluation instruction');
    if(index===1){
      assert.equal(keys.at(-1),'verdict');
      const prompt=call.input[0].content.map(part=>part.text||'').join('\n');
      assert.doesNotMatch(prompt,/PRIVATE_TUTOR_REFERENCE|UNUSED_NEXT_QUESTION_KEY/);
      assert.ok(prompt.includes(question));
      assert.ok(prompt.includes('Un lápiz'));
    }
  }
  for(const turnRel of ['new_topic','check_request','confusion_request']){
    assert.equal(h.methods.tutorSchemaForTurn({mode:'explain',scope:{},pedState,turnRel}).properties.assessment_reference,undefined,turnRel);
    assert.equal(h.methods.verifySchemaForTurn({mode:'explain',scope:{},pedState,turnRel}).properties.assessment_reference,undefined,turnRel);
  }
  assert.deepEqual(h.inferences,[]);
});

test('correct feedback confirms once without repeating every model field or changing the next question',()=>{
  const {methods:a}=api(),next='3. ¿Qué recoge la sangre de las células del cuerpo y lleva de regreso a los pulmones?';
  // Exact structured feedback from smoke E response-0005: composing all four
  // fields made turn-0002 repeat the same correct answer four times.
  const data={student_answer_assessment:'correct',reply:'La respuesta es correcta. El corazón es el órgano responsable de impulsar la sangre a través de las arterias y venas.',check_question:next,answer_feedback:{
    correct_part:'El corazón es el órgano correcto',
    correction:'La respuesta es completa y correcta',
    complete_answer:'El corazón',
    explanation:'La pregunta solicitaba el órgano responsable de impulsar la sangre a través de las arterias y venas, y el corazón es la respuesta correcta',
  }};
  for(const mode of ['ask','explain']){
    const result=a.normalizeAnswerFeedback(data,{turnRel:'answer_to_pending',mode});
    assert.equal(result.reply,'El corazón es el órgano correcto.');
    assert.equal(result.student_answer_assessment,'correct');
    assert.equal(result.check_question,next);
    assert.deepEqual(plain(result.answer_feedback),data.answer_feedback,'the semantic evaluation remains intact for independent verification');
    const fallback=a.normalizeAnswerFeedback({...data,answer_feedback:{...data.answer_feedback,correct_part:'  '}},{turnRel:'answer_to_pending',mode});
    assert.equal(fallback.reply,'Correcto. El corazón.');
    const firstAnswer=a.normalizeAnswerFeedback({...data,answer_feedback:{...data.answer_feedback,correct_part:'Oxígeno y nutrientes',complete_answer:'Oxígeno y nutrientes'}},{turnRel:'answer_to_pending',mode});
    assert.equal(firstAnswer.reply,'Correcto. Oxígeno y nutrientes.','a bare answer from smoke E receives an explicit confirmation');
    assert.equal(firstAnswer.student_answer_assessment,'correct');
    assert.equal(firstAnswer.check_question,next);
    for(const assessment of ['partial','incorrect']){
      const correction=a.normalizeAnswerFeedback({...data,student_answer_assessment:assessment,answer_feedback:{correct_part:'La parte inicial está bien',correction:'Falta distinguir el sujeto del objeto',complete_answer:'Marta prestó un lápiz',explanation:'El lápiz es el objeto prestado'}},{turnRel:'answer_to_pending',mode});
      assert.match(correction.reply,/Falta distinguir el sujeto del objeto/);
      assert.match(correction.reply,/Marta prestó un lápiz/);
      assert.match(correction.reply,/El lápiz es el objeto prestado/);
    }
  }
  assert.equal(a.normalizeAnswerFeedback(data,{turnRel:'answer_to_pending',mode:'practice'}).reply,data.reply);
});

test('mixed-block progress uses concordant semantic item results, never a global grade or attempted numbers',()=>{
  const {methods:a}=api(),incoming={...state,pending_question:three.map((question,index)=>`${index+1}. ${question}`).join('\n')};
  const context=a.assessmentContextForTurn({text:'1. Oxígeno y nutrientes. 2. Un órgano.',pedState:incoming,turnRel:'answer_to_pending'});
  const tutorData={student_answer_assessment:'partial',item_assessments:[{question_number:1,assessment:'correct'},{question_number:2,assessment:'partial'}]};
  const verificationData={student_answer_assessment:'partial',item_assessments:[{question_number:2,assessment:'partial'},{question_number:1,assessment:'correct'}]};
  const verified=a.verifiedBatchItemAssessments({tutorData,verificationData,assessmentContext:context});
  assert.deepEqual(plain(verified),tutorData.item_assessments);
  const next=a.remainingCheckBatch({incoming,studentText:'1. Oxígeno y nutrientes. 2. Un órgano.',verifiedItemAssessments:verified});
  assert.equal(next.check,`2. ${three[1]}\n3. ${three[2]}`);
  const disagreement={...verificationData,item_assessments:[{question_number:1,assessment:'incorrect'},{question_number:2,assessment:'partial'}]};
  assert.equal(a.verifiedBatchItemAssessments({tutorData,verificationData:disagreement,assessmentContext:context}),null,'global partial cannot hide a per-item disagreement');
  assert.equal(a.verifiedBatchItemAssessments({tutorData,verificationData:{...verificationData,student_answer_assessment:'correct'},assessmentContext:context}),null,'the global grade must agree with the individual semantic results');
  assert.equal(a.normalizedItemAssessments([{question_number:1,assessment:'correct'},{question_number:1,assessment:'incorrect'}],context),null);
  assert.equal(a.normalizedItemAssessments([{question_number:1,assessment:'correct'},{question_number:3,assessment:'correct'}],context),null,'unattempted item 3 is outside this assessment');
  assert.equal(a.normalizedItemAssessments([{question_number:1,assessment:'correct'}],context),null,'every explicitly attempted item needs an independent result');
  const noEvidence=a.remainingCheckBatch({incoming,tutorData:{...tutorData,answered_question_numbers:[1,2]},assessment:'correct',studentText:'1. Oxígeno y nutrientes. 2. Un órgano.'});
  assert.equal(noEvidence.check,incoming.pending_question);
});

test('the compact verifier distinguishes the student attempt from the tutor correction and preserves evidence',async()=>{
  const cases=[
    {text:'Porque el Sol gira alrededor de la Tierra.',assessment:'incorrect',reply:'Incorrecto. La principal causa de que la Tierra tenga día y noche es la rotación de la Tierra sobre su eje.'},
    {text:'Entonces es la Tierra la que gira sobre su eje.',assessment:'correct',reply:'Correcto. La Tierra gira sobre su eje.'},
  ];
  // These two role combinations come from the actual follow-up model baseline.
  // Capture the real verifier request without returning any simulated verdict.
  for(const example of cases){
    const h=api(),actual=vm.runInContext('({verify})',h.sandbox),question='¿Cuál es la principal causa de que la Tierra tenga día y noche?';
    const pedState=h.methods.sanitizePedagogicalState({...state,active_concept:'rotación',pending_question:question,expected_key_ideas:['rotación de la Tierra','eje de la Tierra','luz solar']},'explain');
    h.sandbox.roleVerificationCalls=[];
    vm.runInContext(`structured=async(_env,args)=>{roleVerificationCalls.push(JSON.parse(JSON.stringify(args)));return{data:{},usage:{}};};`,h.sandbox);
    const args={text:example.text,image:null,mode:'explain',ctx:{base:{edad:10},profile:{school_year:'5º de Primaria'},memory:[],mastery:[]},scope:{scope:'school',subject:'Ciencias Naturales',concept:'rotación'},history:[{role:'assistant',text:'La Tierra gira sobre su eje.',check_question:question}],curriculum:[{title:'La Tierra',summary:'Rotación y alternancia del día y la noche.'}],mathCheck:{type:'none'},vision:null,externalEvidence:{text:'Referencia factual disponible.'},pedState,turnRel:'answer_to_pending',factAnchor:'La Tierra gira sobre su eje.',answerAnchor:null,tutorOutput:{reply:example.reply,student_answer_assessment:example.assessment,answer_feedback:{correct_part:example.assessment==='correct'?'La Tierra gira sobre su eje.':null,correction:example.assessment==='incorrect'?example.reply:null,complete_answer:'La rotación de la Tierra sobre su eje.',explanation:'La parte iluminada cambia mientras gira la Tierra.'},check_question:null,expected_key_ideas:['UNRELATED_NEXT_KEY'],assessment_reference:{items:[{question_number:1,requested_information:'TUTOR_PRIVATE_REFERENCE',required_constraints:[],minimum_sufficient_answer:'rotación'}]}}};
    await actual.verify(h.env,args);
    const call=h.sandbox.roleVerificationCalls[0],prompt=call.input[0].content.map(part=>part.text||'').join('\n');
    const payload=JSON.parse(prompt.split('\n').find(line=>line.startsWith('{"verification_target"')));
    assert.equal(payload.verification_target,'tutor_response');
    assert.equal(payload.assessment_context.items[0].student_answer,example.text);
    assert.equal(payload.tutor_response.reply,example.reply);
    assert.equal(payload.tutor_response.student_answer_assessment,example.assessment);
    assert.equal(payload.evidence.fact_anchor,args.factAnchor);
    assert.deepEqual(payload.evidence.math,args.mathCheck);
    assert.equal(payload.evidence.curriculum[0].title,'La Tierra');
    assert.equal(payload.evidence.external,args.externalEvidence.text);
    assert.equal(payload.mode,'explain');
    assert.ok(payload.mode_contract);
    assert.equal(payload.student_context.age_profile.age,10);
    assert.deepEqual(payload.history_for_reference,[{role:'assistant',text:'La Tierra gira sobre su eje.'}]);
    assert.match(call.instructions,/juzgan exclusivamente la respuesta propuesta del TUTOR/);
    assert.match(call.instructions,/student_answer_assessment=incorrect y verdict=verified/);
    assert.doesNotMatch(prompt,/UNRELATED_NEXT_KEY|TUTOR_PRIVATE_REFERENCE/);
    assert.deepEqual(h.inferences,[]);
  }
});

test('explicit tutor factual or mathematical errors override contradictory verified verdicts without blocking benign pedagogy',()=>{
  const {methods:a}=api();
  // The actual 70B negative control had these inconsistent verdict/flags.
  const conflict={verdict:'verified',verified:false,blocking:true,requires_clarification:true,issues:['factual_error'],corrected_reply:'La respuesta del tutor se corrige con la explicación verificada.'};
  for(const issue of ['factual_error','mathematical_error','math_error: incorrect result','arithmetic_error','tutor_calculation_error']){
    const result=a.normalizeVerifyDecision({...conflict,issues:[issue]},{stableSchool:true});
    assert.deepEqual(plain(result),{verdict:'factual_error',status:'verification_conflict',blocking:true,use_correction:true},issue);
  }
  assert.equal(a.normalizeVerifyDecision({...conflict,corrected_reply:null}).blocking,true);
  assert.equal(a.normalizeVerifyDecision({...conflict,corrected_reply:null}).use_correction,false);
  for(const verdict of ['pedagogy_improvement','verifier_uncertain']){
    const benign=a.normalizeVerifyDecision({...conflict,verdict,issues:['could_use_a_clearer_example'],corrected_reply:null},{stableSchool:true});
    assert.equal(benign.status,'verified',verdict);
    assert.equal(benign.blocking,false,verdict);
  }
  const benignMention=a.normalizeVerifyDecision({...conflict,issues:['No factual_error was demonstrated; wording could improve.'],corrected_reply:null},{stableSchool:true});
  assert.equal(benignMention.blocking,false,'mentioning an error category in ordinary prose is not an explicit error code');
});

test('independent grade agreement cannot erase a factual rejection of the tutor response',()=>{
  const {methods:a}=api(),context=a.assessmentContextForTurn({text:'Un libro.',pedState:{...state,pending_question:'¿Qué compró Ana?',expected_key_ideas:['un libro']},turnRel:'answer_to_pending'});
  const feedback={correct_part:'El alumno identificó bien el objeto.',correction:'La explicación añadida por el tutor es falsa.',complete_answer:'Ana compró un libro.',explanation:'El enunciado dice qué objeto compró Ana.'};
  const verified=a.coherentAnswerVerification({student_answer_assessment:'correct',answer_feedback:feedback,verdict:'verified',verified:false,blocking:true,requires_clarification:true,issues:['factual_error'],corrected_reply:'Correcto. Ana compró un libro.'},{assessmentContext:context,tutorOutput:{student_answer_assessment:'correct',answer_feedback:feedback},mode:'explain'});
  const decision=a.normalizeVerifyDecision(verified,{stableSchool:true});
  assert.equal(decision.status,'verification_conflict');
  assert.equal(decision.use_correction,true);
  assert.equal(verified.corrected_reply,'Correcto. Ana compró un libro.');
});

function verifierRouteArgs(turnRel='answer_to_pending'){
  return{text:'Un libro.',image:null,mode:'explain',ctx:{base:{edad:10},profile:{school_year:'5º de Primaria'}},scope:{scope:'school',subject:'Lengua Castellana',concept:'comprensión lectora'},history:[{role:'assistant',text:'Ana compró un libro.'}],curriculum:[],mathCheck:null,vision:null,externalEvidence:null,pedState:{...state,active_subject:'Lengua Castellana',active_concept:'comprensión lectora',pending_question:'¿Qué compró Ana?',expected_key_ideas:['un libro']},turnRel,factAnchor:null,answerAnchor:null,tutorOutput:{reply:'Correcto. Un libro.',student_answer_assessment:'correct',answer_feedback:{correct_part:'Correcto. Un libro.',correction:null,complete_answer:'Un libro.',explanation:'Se pregunta por el objeto comprado.'},check_question:null}};
}

test('only Cloudflare answer assessment selects the configured tutor and health reports both verifier routes',async()=>{
  const h=api(),actual=vm.runInContext('({verify})',h.sandbox),tutorModel='@cf/meta/llama-3.3-70b-instruct-fp8-fast',verifierModel='@cf/meta/llama-3.1-8b-instruct-fast';
  h.sandbox.verifierRouteCalls=[];
  vm.runInContext(`structured=async(_env,args)=>{verifierRouteCalls.push(JSON.parse(JSON.stringify(args)));return{data:{},usage:{}};};`,h.sandbox);
  const cloudflare={...h.env,AI_PROVIDER:'cloudflare',AI:{run:async()=>{throw new Error('test must not make provider calls')}},TUTOR_MODEL:tutorModel,VERIFIER_MODEL:verifierModel};
  await actual.verify(cloudflare,verifierRouteArgs());
  await actual.verify(cloudflare,verifierRouteArgs('new_topic'));
  const openai={...cloudflare,AI_PROVIDER:'openai',TUTOR_MODEL:'gpt-5.6-sol',VERIFIER_MODEL:'gpt-5.6-terra'};
  await actual.verify(openai,verifierRouteArgs());
  assert.deepEqual(h.sandbox.verifierRouteCalls.map(call=>call.model),[tutorModel,verifierModel,'gpt-5.6-terra']);
  assert.equal(h.sandbox.verifierRouteCalls.length,3,'selection replaces the model in the existing call without adding a review call');
  for(const call of h.sandbox.verifierRouteCalls){assert.equal(call.name,'eterna_verify_v32');assert.equal(call.max_output_tokens,1800);}
  const cfHealth=h.methods.modelConfiguration(cloudflare),openaiHealth=h.methods.modelConfiguration(openai);
  assert.equal(cfHealth.verifier.model,verifierModel);
  assert.equal(cfHealth.verifier.answer_assessment_model,tutorModel);
  assert.equal(openaiHealth.verifier.model,'gpt-5.6-terra');
  assert.equal(openaiHealth.verifier.answer_assessment_model,'gpt-5.6-terra');
  assert.equal(h.methods.verifierModelForTurn({...cloudflare,TUTOR_MODEL:'gpt-5.6-sol'},{assessmentContext:{}}),verifierModel,'an incompatible tutor ID must not be sent to the Cloudflare binding');
  assert.deepEqual(h.inferences,[]);
});

test('the answer verifier reserves and settles the existing monthly budget for the actual selected Cloudflare model',async()=>{
  const h=api(),actual=vm.runInContext('({verify,withAiMonthlyBudget,aiBudgetReserveEstimateEur})',h.sandbox),calls=[],model='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
  h.sandbox.verifierBudgetRpc=[];h.sandbox.verifierBudgetAllowed=true;
  vm.runInContext(`supabase=async(_env,path,{body}={})=>{verifierBudgetRpc.push({path,body});return path==='rpc/eterna_ai_budget_reserve'?[{ok:verifierBudgetAllowed,reservation_id:'test-reservation',cap_eur:2,spent_eur:2,reserved_eur:0,remaining_eur:0}]:[];};`,h.sandbox);
  const args=verifierRouteArgs(),output={assessment_reference:{items:[{question_number:1,requested_information:'El objeto que compró Ana.',required_constraints:[],minimum_sufficient_answer:'Un libro.'}]},answer_feedback:args.tutorOutput.answer_feedback,student_answer_assessment:'correct',verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],corrected_reply:null};
  const env={...h.env,AI_PROVIDER:'cloudflare',TUTOR_MODEL:model,VERIFIER_MODEL:'@cf/meta/llama-3.1-8b-instruct-fast',AI_MONTHLY_BUDGET_EUR:99,AI_BUDGET_EUR_PER_USD:1,AI_BUDGET_SAFETY_MULTIPLIER:1.15,AI:{run:async(selected,payload)=>{calls.push({selected,payload});return{response:output,usage:{prompt_tokens:1000,completion_tokens:500}};}}};
  const budgeted=actual.withAiMonthlyBudget(env,'synthetic-budget-user');
  await actual.verify(budgeted,args);
  assert.equal(calls.length,1);
  assert.equal(calls[0].selected,model);
  const reserve=h.sandbox.verifierBudgetRpc.find(call=>call.path==='rpc/eterna_ai_budget_reserve').body,settle=h.sandbox.verifierBudgetRpc.find(call=>call.path==='rpc/eterna_ai_budget_settle').body;
  assert.equal(reserve.p_cap_eur,2,'a higher configured limit cannot bypass the existing hard cap');
  assert.equal(reserve.p_reserve_eur,actual.aiBudgetReserveEstimateEur(env,model,calls[0].payload).reserve_eur);
  assert.equal(settle.p_actual_eur,Number(((1000*.293+500*2.253)/1e6*1.15).toFixed(6)),'settlement uses existing 70B rates, not the general verifier rates');
  assert.equal(settle.p_input_tokens,1000);assert.equal(settle.p_output_tokens,500);
  h.sandbox.verifierBudgetAllowed=false;
  await assert.rejects(actual.verify(budgeted,args),/ETERNA_MONTHLY_AI_BUDGET_REACHED/);
  assert.equal(calls.length,1,'an exhausted budget prevents provider execution');
});

for(const mode of ['ask','explain'])for(const firstAssessment of ['incorrect','partial'])test(`HTTP ${mode} retains the original question after ${firstAssessment} so a brief self-correction remains answerable`,async()=>{
  const h=api(),question='¿A quién le prestó Marta un lápiz?',qid='question:correction:recipient',session=`session:correction:${mode}:${firstAssessment}`,initial={...state,active_subject:'Lengua Castellana',active_topic:'comprensión lectora',active_concept:'comprensión lectora',pending_question:question,pending_question_id:qid,expected_key_ideas:['Luis']};
  const firstFeedback={correct_part:firstAssessment==='partial'?'Luis es la persona indicada.':null,correction:firstAssessment==='partial'?'Marta prestó el objeto, pero no lo recibió.':'La persona que recibe el lápiz es Luis.',complete_answer:'Marta le prestó un lápiz a Luis.',explanation:'Se pregunta por la persona que recibe el objeto.'};
  const correctFeedback={correct_part:'Correcto. Luis.',correction:null,complete_answer:'Luis.',explanation:'Luis recibe el lápiz.'};
  function output(assessment,feedback,check){return{reply:assessment==='correct'?'Correcto. Luis.':'La persona que recibe el lápiz es Luis.',subject:'Lengua Castellana',concept:'comprensión lectora',help_level:assessment==='correct'?0:2,check_question:check,practice_suggestion:null,student_answer_assessment:assessment,answer_feedback:feedback,needs_clarification:false,strategy_used:'direct_explanation',mode_state:{},expected_answer_type:check?'short_concept':'none',expected_key_ideas:check?['Luis']:[],likely_misconceptions:[],conversation_stage:check?'awaiting_student_answer':'complete',tutor_act:check?'ask_short_concept':'correct',new_explained_points:[]};}
  h.sandbox.correctionOutputs=[output(firstAssessment,firstFeedback,firstAssessment==='incorrect'?question:null),output('correct',correctFeedback,null)];
  h.sandbox.correctionInputs=[];
  vm.runInContext(`
    moderate=async()=>({flagged:false});
    classifyScope=async()=>({scope:'school',subject:'Lengua Castellana',concept:'comprensión lectora',needs_clarification:false,self_contained:true,conversation_intent:'answer'});
    tutor=async(_env,args)=>{correctionInputs.push(JSON.parse(JSON.stringify({text:args.text,pending:args.pedState.pending_question,id:args.pedState.pending_question_id,relation:args.turnRel})));return{data:correctionOutputs.shift(),usage:{}};};
    verify=async(_env,args)=>({data:{student_answer_assessment:args.tutorOutput.student_answer_assessment,answer_feedback:args.tutorOutput.answer_feedback,verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],corrected_reply:null},usage:{}});
  `,h.sandbox);
  const base={mode,locale:'es',client_state_contract:3,session_id:session,student_action:'answer',student_intent:'answer_check',answered_question_id:qid,mode_state:{question_number:0,difficulty:2,correct_count:0,partial_count:0,incorrect_count:0},history:[{role:'assistant',text:'Marta le prestó un lápiz a Luis.',check_question:question}]};
  const first=await h.fetchTurn({...base,text:firstAssessment==='incorrect'?'Marta.':'Luis y Marta.',request_id:'request:correction:first',client_turn_id:'turn:correction:first',pedagogical_state:initial});
  assert.equal(first.status,200,JSON.stringify(first.data));
  assert.equal(first.data.student_answer_assessment,firstAssessment);
  assert.equal(first.data.check_question,question);
  assert.equal(first.data.pedagogical_state.pending_question,question);
  assert.equal(first.data.pedagogical_state.pending_question_id,qid);
  assert.equal(first.data.pedagogical_state.expected_answer_type,'short_concept');
  assert.deepEqual(plain(first.data.pedagogical_state.expected_key_ideas),['Luis']);
  assert.equal(first.data.activity_state.phase,'WAIT');
  const second=await h.fetchTurn({...base,text:'Perdón, quise decir Luis',request_id:'request:correction:second',client_turn_id:'turn:correction:second',activity_state:first.data.activity_state,pedagogical_state:first.data.pedagogical_state,mode_state:first.data.mode_state,history:[...base.history,{role:'user',text:firstAssessment==='incorrect'?'Marta.':'Luis y Marta.'},{role:'assistant',text:first.data.reply,check_question:first.data.check_question}]});
  assert.equal(second.status,200,JSON.stringify(second.data));
  assert.equal(second.data.student_answer_assessment,'correct');
  assert.equal(second.data.pedagogical_state.pending_question,null);
  assert.equal(second.data.pedagogical_state.pending_question_id,null);
  assert.equal(h.sandbox.correctionInputs.length,2);
  assert.equal(h.sandbox.correctionInputs[1].relation,'answer_to_pending');
  assert.equal(h.sandbox.correctionInputs[1].pending,question);
  assert.equal(h.sandbox.correctionInputs[1].id,qid);
  await h.drain();assert.deepEqual(h.inferences,[]);
});

test('retaining an incomplete answer never overrides an explicit refusal of more questions',()=>{
  const {methods:a}=api();
  for(const mode of ['ask','explain']){
    const result=a.singleStudentAct({mode,reply:'La corrección está explicada.',tutorData:{check_question:state.pending_question},turnRel:'answer_to_pending',incoming:state,assessment:'partial',studentText:'No quiero preguntas, explícame más',activity:{type:'answer_check',check_policy:'never'}});
    assert.equal(result.pending_question,null,mode);
    assert.equal(result.display_check,null,mode);
  }
});

test('a literal continuation keeps the question opt-out when classification changes subject or subtopic labels',()=>{
  const {methods:a}=api(),pedState={...state,pending_question:null,pending_question_id:null,expected_answer_type:'none',expected_key_ideas:[],active_subject:'Ciencias Naturales',active_topic:'un tema anterior',active_concept:'un tema anterior',learning_activity_type:'concept_explanation',check_policy:'never',student_answer_assessment:'not_applicable'};
  // The real final3 smoke kept stale metadata after an explicit no-questions
  // request. A literal continuation then received a different subject label.
  for(const conversation_intent of ['continue','new_topic'])for(const text of ['Cuéntame un poco más.','Explícame un poco más','Dime más','Sigue.']){
    const scope={scope:'school',subject:'Historia',concept:'una etapa histórica posterior',conversation_intent,request_type:'continuation'};
    const activity=a.learningActivityContext({text,pedState,scope,mode:'explain'});
    assert.equal(activity.check_policy,'never',`${text} / ${conversation_intent}`);
    assert.equal(a.explicitNewTopicRequest(text),false,'a continuation without new material cannot explicitly reset the topic');
    const turnContext=a.currentTurnContextDecision({text,pedState,scope});
    assert.equal(turnContext.newTopic,false);
    assert.equal(turnContext.clearPending,false);
    assert.equal(turnContext.detectedSubject,'Historia','updated labels remain available without inventing a new-topic instruction');
    assert.equal(a.resolvedTurnRelation({current:'new_topic',text,turnContext,scope,pedState,hasPending:false}),'continuation_request');
    const act=a.singleStudentAct({mode:'explain',reply:'La siguiente etapa tuvo nuevos cambios políticos y culturales.',tutorData:{check_question:'¿Qué cambió en esta etapa?',new_explained_points:['cambios políticos y culturales']},turnRel:'new_topic',incoming:pedState,assessment:'not_applicable',studentText:text,activity});
    assert.equal(act.pending_question,null);
    assert.equal(act.display_check,null);
  }
  const withoutContext=a.currentTurnContextDecision({text:'Continúa',pedState:{},history:[],scope:{conversation_intent:'continue'}});
  assert.equal(withoutContext.continuation,false,'a standalone continue request cannot invent a prior lesson');
  assert.equal(a.resolvedTurnRelation({current:'new_topic',text:'Continúa',turnContext:withoutContext,scope:{},pedState:{},hasPending:false}),'new_topic');
  const resumed=a.learningActivityContext({text:'Hazme una pregunta sobre lo que acabas de explicar',pedState,scope:{scope:'school',subject:'Historia',conversation_intent:'request_check'},mode:'explain'});
  assert.equal(resumed.check_policy,'selective','an explicit request to resume questions still wins');
  const changed=a.learningActivityContext({text:'Cuéntame un poco más sobre las fracciones',pedState,scope:{scope:'school',subject:'Matemáticas',concept:'fracciones',conversation_intent:'new_topic'},mode:'explain'});
  assert.equal(changed.check_policy,'selective','the continuation exception contains no new subject material');
});

for(const example of [
  {name:'an explicit question block on a new topic',text:'Cambiamos de tema. Hazme tres preguntas, en este orden, sobre las capitales de España, Francia e Italia.',intent:'request_check',action:'new_topic',subject:'Geografía',concept:'Capitales de países europeos',reply:'Puedes responder las preguntas por número.',questions:'1. ¿Cuál es la capital de España?\n2. ¿Cuál es la capital de Francia?\n3. ¿Cuál es la capital de Italia?',points:[]},
  {name:'a new explanation with an explicit question opt-out',text:'No quiero más preguntas; cuéntame algo sobre la historia de Italia.',intent:'new_topic',action:'continue',subject:'Historia',concept:'Historia de Italia',reply:'Italia estuvo dividida en varios estados antes de su unificación en el siglo XIX.',questions:null,points:['Unificación de Italia']},
])test(`HTTP verified tutor labels replace stale activity metadata for ${example.name}`,async()=>{
  const h=api(),incoming={...state,pending_question:null,pending_question_id:null,expected_answer_type:'none',expected_key_ideas:[],active_subject:'Ciencias Naturales',active_topic:'Día y noche',active_concept:'Día y noche',student_answer_assessment:'correct',learning_activity_type:'concept_explanation'};
  h.sandbox.staleScope={scope:'school',subject:'Ciencias Naturales',concept:'Día y noche',domain:'biology',conversation_intent:example.intent,request_type:'explanation',needs_clarification:false,self_contained:true,sensitive_topic:false,unsafe_action:false};
  h.sandbox.freshLabelOutput={reply:example.reply,subject:example.subject,concept:example.concept,help_level:0,check_question:example.questions,practice_suggestion:null,student_answer_assessment:'not_applicable',answer_feedback:null,needs_clarification:false,strategy_used:'direct_explanation',mode_state:{},expected_answer_type:example.questions?'open':'none',expected_key_ideas:[],likely_misconceptions:[],conversation_stage:example.questions?'awaiting_student_answer':'explaining',tutor_act:example.questions?'ask_open':'explain',new_explained_points:example.points};
  vm.runInContext(`moderate=async()=>({flagged:false});classifyScope=async()=>staleScope;tutor=async()=>({data:freshLabelOutput,usage:{}});verify=async()=>({data:{verdict:'verified',verified:true,requires_clarification:false,blocking:false,issues:[],corrected_reply:null},usage:{}});`,h.sandbox);
  const response=await h.fetchTurn({text:example.text,mode:'explain',locale:'es',client_state_contract:3,request_id:'request:verified-new-labels',client_turn_id:'turn:verified-new-labels',session_id:'session:verified-new-labels',student_action:example.action,student_intent:example.intent==='request_check'?'request_check':null,tutor_directive:example.intent==='request_check'?'ASK_CHECK':null,pedagogical_state:incoming,history:[{role:'assistant',text:'La rotación de la Tierra causa el día y la noche.'}],mode_state:{question_number:0,correct_count:0,partial_count:0,incorrect_count:0,difficulty:2}});
  assert.equal(response.status,200,JSON.stringify(response.data));
  assert.equal(response.data.verification_status,'verified');
  const normalizeSubject=vm.runInContext('curricularSubject',h.sandbox),expectedSubject=normalizeSubject(example.subject,example.concept,example.text,{stage:'primaria',school_year:'5º de Primaria'},null);
  assert.equal(response.data.subject,expectedSubject,'the current tutor subject still passes through curricular normalization');
  assert.notEqual(response.data.subject,incoming.active_subject);
  assert.equal(response.data.concept,example.concept);
  assert.equal(response.data.pedagogical_state.active_subject,expectedSubject);
  assert.equal(response.data.pedagogical_state.active_concept,example.concept);
  assert.equal(response.data.student_answer_assessment,'not_applicable','new labels cannot grade a new-topic request');
  if(example.questions)assert.equal(response.data.check_question,example.questions);else{assert.equal(response.data.check_question,null);assert.equal(response.data.pedagogical_state.check_policy,'never');}
  await h.drain();assert.deepEqual(h.inferences,[]);
});
