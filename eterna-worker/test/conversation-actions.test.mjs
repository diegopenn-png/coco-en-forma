import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {harness} from './sprint-harness.mjs';

const plain = value => JSON.parse(JSON.stringify(value));
function api() {
  const h = harness({enabled:false, factory:false});
  const methods = vm.runInContext('({comprehensionRequest,requestedCheckForTurn,turnRelation,contextualAcademicScope,learningActivityContext,sanitizePedagogicalState,normalizeRequestedCheckOutput,normalizeAnswerFeedback,singleStudentAct,expectedIdeaMatch,deterministicPendingNumericTurn,validCheckBlock})',h.sandbox);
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
  const partial=a.singleStudentAct({mode:'explain',reply:'Correcto: lleva oxígeno y nutrientes.',tutorData:{check_question:three.slice(1).join('\n')},turnRel:'answer_to_pending',incoming,assessment:'correct',studentText:'1. Oxígeno y nutrientes'});
  assert.equal((partial.pending_question.match(/\?/g)||[]).length,2);
  const complete=a.singleStudentAct({mode:'explain',reply:'Correcto: las tres respuestas están bien.',tutorData:{check_question:block},turnRel:'answer_to_pending',incoming,assessment:'correct',studentText:'1. Oxígeno y nutrientes. 2. El corazón. 3. Desechos.'});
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
