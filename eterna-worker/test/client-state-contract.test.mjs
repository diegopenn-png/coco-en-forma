import { assertPwaRelease } from '../../qa/pwa-release-contract.mjs';
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const client = readFileSync(new URL("eterna-v159.js", root), "utf8");
const experience = readFileSync(new URL("eterna-experience-v160.js", root), "utf8");
const hotfix = readFileSync(new URL("eterna-hotfix-v160902.js", root), "utf8");
const index = readFileSync(new URL("index.html", root), "utf8");
const serviceWorker = readFileSync(new URL("sw.js", root), "utf8");
const bootstrap = readFileSync(new URL("coco-v153-fixes.js", root), "utf8");
const shareCatalog = readFileSync(new URL("share/catalog-v133.json", root), "utf8");
const micOnly = readFileSync(new URL("eterna-mic-only-v4.js", root), "utf8");

test("the canonical client sends and receives pedagogical_state", () => {
  assert.match(client, /pedagogical_state\s*:\s*state\.pedagogicalState/);
  assert.match(client, /state\.pedagogicalState\s*=\s*data\.pedagogical_state/);
});

test("an explicit topic change wins over a pending answer phase", () => {
  const question = "¿Qué lleva la sangre a las células?";
  const state = {
    history: [{role:"assistant",text:"La sangre transporta oxígeno y nutrientes.",meta:{check_question:question}}],
    conversationState: {current_topic:"la sangre",concept:"la sangre",expected_student_act:"answer_check",unresolved_question:question},
    pedagogicalState: {active_topic:"la sangre",pending_question:question,pending_question_id:"question:fixture"}
  };
  const snapshot = JSON.stringify(state);
  const resolver = client.slice(client.indexOf("  function conversationNorm("), client.indexOf("  function inferTutorAct("));
  const sandbox = {state,cleanText:value=>String(value??"").trim(),freshConversationState:()=>({})};
  vm.createContext(sandbox);
  vm.runInContext(resolver, sandbox);
  const quiz = sandbox.resolveContextualTurn("Ahora hazme una pregunta");
  assert.equal(quiz.intent, "request_check");
  assert.equal(quiz.directive, "ASK_CHECK");
  assert.equal(quiz.text, "Ahora hazme una pregunta");
  const next = sandbox.resolveContextualTurn("Cambiando de tema: ¿cómo funciona un volcán?");
  assert.equal(next.intent, "new_topic");
  assert.equal(next.directive, "EXPLAIN");
  assert.equal(sandbox.resolveContextualTurn("Volvamos al tema anterior").intent, "return_topic");
  assert.equal(JSON.stringify(state), snapshot, "request hints must not discard the active state before the server replies");
  assert.match(client, /turn\.intent==="new_topic"\?"new_topic":turn\.intent==="return_topic"\?"return_topic":turn\.intent==="relational_followup"\?"continue":activity\.phase==="WAIT"\?"answer"/);
  assert.match(client, /result\.intent="return_topic";result\.directive="RETURN_TOPIC"/);
  assert.match(client, /suspended_topic:null/);
  assert.match(client, /function namedReturnToSuspended\(raw\)/);
  assert.match(client, /target\.topic,target\.subject,target\.concept/);
  assert.match(client, /function standaloneSchoolSubject\(raw\)/);
  assert.match(client, /explicitNewTopic\|\|standaloneSubject/);
});

test("abstract learning state is rehydrated without storing child chat", () => {
  assert.match(client, /sessionStorage\.setItem\(LEARNING_SESSION_KEY/);
  assert.match(client, /sessionStorage\.getItem\(LEARNING_SESSION_KEY/);
  assert.doesNotMatch(client, /sessionStorage\.setItem\([^\n]+history/);
  assert.match(client, /function resetAccountLearningState\(\).*state\.history=\[\]/);
});

test("legacy layers delegate to the canonical state contract", () => {
  assert.match(experience, /if\(!b\.pedagogical_state\s*&&\s*lastPedagogicalState/);
  assert.match(hotfix, /client_state_contract\s*>=\s*2/);
});

test("Practice exposes counters while adaptive difficulty remains internal", () => {
  const start = client.indexOf("function renderModeBar(");
  const end = client.indexOf("function setPlaceholder(", start);
  const modeBar = client.slice(start, end);
  assert.match(modeBar, /Práctica\s+|Ejercicio.*Aciertos|Aciertos.*Errores/);
  assert.doesNotMatch(modeBar, /Nivel\s*\d|difficulty/);
  assert.match(client, /difficulty:Number\(activity\.difficulty\|\|2\)/);
});

test("web entrypoint and Service Worker invalidate the corrected assets together", () => {
  assert.match(index, /eterna-state-contract-v3\.js\?v=160920/);
  assert.match(index, /coco-v153-fixes\.js\?v=liga1/);
  assert.match(index, /eterna-v159\.js\?v=160115/);
  assert.match(bootstrap, /eterna-experience-v160\.js\?v=160109/);
  assert.match(index, /coco-v144-core\.js\?v=20261122-4/);
  assertPwaRelease(serviceWorker);
  assert.match(serviceWorker, /"\.\/eterna-state-contract-v3\.js"/);
  assert.match(serviceWorker, /ETERNA_EXPERIENCE_PATH="\.\/eterna-experience-v160\.js"/);
  assert.match(serviceWorker, /ETERNA_MIC_ONLY_PATH="\.\/eterna-mic-only-v4\.js"/);
  assert.match(serviceWorker, /if\(eternaExperience\)\{e\.respondWith\(eternaExperienceWithMicOnly\(e\)\)/);
  assert.match(serviceWorker, /ETERNA_HOTFIX_PATH="\.\/eterna-hotfix-v160902\.js"/);
  assert.match(serviceWorker, /basePromise=cachedPatch\(ETERNA_CORE_PATH\)/);
});

test("the canonical client accepts only text and transcribed voice", () => {
  assert.match(client, /160\.100\.133-conversation-continuity/);
  assert.match(client, /data-et-input/);
  assert.match(client, /data-et-mic/);
  assert.match(client, /allow_image_input:false/);
  assert.doesNotMatch(client, /data-et-camera|data-et-file|accept="image\/\*"/);
  assert.doesNotMatch(client, /image_data_url|image_regions|photo_contract_version|image_name/);
  assert.doesNotMatch(client, /prepareImage|renderImageCrop|compressImage/);
});

test("mic-only v4 records the full utterance, auto-stops and submits through the canonical Send button", () => {
  assert.match(micOnly, /navigator\.mediaDevices\.getUserMedia/);
  assert.match(micOnly, /new MediaRecorder/);
  assert.match(micOnly, /createAnalyser/);
  assert.match(micOnly, /silenceMs\(\)/);
  assert.match(micOnly, /\/v1\/transcribe/);
  assert.match(micOnly, /data-et-send/);
  assert.match(micOnly, /InputEvent\('input'/);
  assert.match(micOnly, /data-et-converse/);
  assert.doesNotMatch(micOnly, /SpeechRecognition\|\|root\.webkitSpeechRecognition/);
});

test("public game cards expose keyboard controls and Eterna announces login", () => {
  assert.match(bootstrap, /card\.setAttribute\("role","button"\)/);
  assert.match(bootstrap, /card\.setAttribute\("tabindex","0"\)/);
  assert.match(bootstrap, /locale\.t\("Inicia sesión para abrir \{game\}"/);
  assert.match(bootstrap, /card\.setAttribute\("aria-label",label\)/);
  assert.match(bootstrap, /event\.key!=="Enter"&&event\.key!==" "/);
  assert.match(bootstrap, /cocoMiniJuego\[role='button'\]:focus-visible/);
  assert.match(client, /Inicia sesión o crea una cuenta para abrir Eterna\./);
});

test("family learning reports require repeated evidence and use only worked subjects", () => {
  for (const source of [client, experience]) {
    assert.match(source, /Una señal es una evidencia orientativa obtenida de una respuesta/);
    assert.match(source, /Number\(x\.attempts\|\|0\)>=2/);
    assert.match(source, /Number\(x\.evidence_count\|\|0\)>=2/);
    assert.match(source, /observed\.map\(function\(x\)\{return x\.subject\}\)\.concat\(academicMemory\.map/);
    assert.match(source, /sin inventar conclusiones/);
    const reportStart = source.indexOf(source === client ? "function buildFamilyLearningReportModel(" : "function buildLearningReportModel(");
    const reportEnd = source.indexOf(source === client ? "async function getFamilyLearningReportModel(" : "async function getLearningReportModel(", reportStart);
    const reportBody = source.slice(reportStart, reportEnd);
    assert.doesNotMatch(reportBody, /Matemáticas|Matematicas/);
    assert.doesNotMatch(reportBody, /retiredEnglish|familyRetiredEnglish/);
  }
  assert.match(bootstrap, /¿Qué significa “señal observada”\?/);
  assert.match(bootstrap, /cocoV160100PlainSummary/);
  assert.match(client, /suscripción activa/);
});

test("retired English public route and share assets are absent", () => {
  assert.equal(existsSync(new URL("juego/ingles/index.html", root)), false);
  assert.equal(existsSync(new URL("share/ingles.svg", root)), false);
  assert.equal(existsSync(new URL("share/ingles.png", root)), false);
  assert.doesNotMatch(shareCatalog, /ingles|inglés|english/i);
});
