// Real DOM + request-envelope regression: all backend replies are local fixtures.
// This suite never calls a model, signs in, sends email or reaches a live endpoint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { JSDOM, VirtualConsole } = require(process.env.COCO_JSDOM_PATH || 'jsdom');
const root = resolve(new URL('..', import.meta.url).pathname);
const read = file => readFileSync(resolve(root, file), 'utf8');
const questions = '1. ¿Qué lleva la sangre a las células?\n2. ¿Qué órgano impulsa la sangre?\n3. ¿Para qué sirven las plaquetas?';

async function fixture(seed = {}) {
  const errors = [], virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://synthetic.invalid/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole
  });
  const w = dom.window;
  Object.assign(w, { Response, Headers, Request, AbortController, structuredClone, matchMedia: () => ({ matches: false }) });
  w.HTMLElement.prototype.scrollIntoView = function() {};
  w.HTMLMediaElement.prototype.pause = function() {};
  w.scrollTo = () => {};
  // Evaluate the real client in its own browser-like realm. No network loader is enabled.
  const evaluate = async (fn, arg) => {
    const result = await w.eval('(' + fn.toString() + ')(' + JSON.stringify(arg) + ')');
    return result === undefined ? undefined : JSON.parse(JSON.stringify(result));
  };
  const page = { evaluate, addScriptTag: async ({ content }) => w.eval(content),
    addStyleTag: async ({ content }) => { const style = w.document.createElement('style'); style.textContent = content; w.document.head.append(style); },
    locator(selector) {
      let last = false;
      const elements = () => Array.from(w.document.querySelectorAll(selector));
      const element = () => last ? elements().at(-1) : elements()[0];
      return { last() { last = true; return this; }, count: async () => elements().length,
        textContent: async () => element().textContent, inputValue: async () => element().value,
        click: async () => { element().click(); await Promise.resolve(); },
        evaluate: async fn => { w.__testElement = element(); return w.eval('(' + fn.toString() + ')(window.__testElement)'); }
      };
    }, close: async () => dom.window.close() };
  await page.evaluate(seed => {
    for (const key of ['localStorage', 'sessionStorage']) {
      const values = key === 'sessionStorage' ? { ...(seed.persisted || {}) } : {};
      Object.defineProperty(window, key, { configurable: true, value: {
        getItem: key => values[key] || null, setItem: (key, value) => values[key] = String(value), removeItem: key => delete values[key],
        dump: () => JSON.parse(JSON.stringify(values))
      } });
    }
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.copiedText = text; } } });
    window.supabase = { createClient() { throw Error('Only the synthetic test session is available'); } };
    window.COCO_CONFIG = { url: 'https://synthetic.invalid', clave: 'synthetic', eternaEndpoint: 'https://synthetic.invalid' };
    window.testSession = { access_token: 'synthetic', user: { id: 'qa-synthetic' } };
    window.__COCO_SUPABASE_CLIENT = { auth: { getSession: async () => ({ data: { session: testSession } }), onAuthStateChange: () => ({}) } };
    window.replies = [];
    window.requests = [];
    window.transports = [];
    window.transportSignals = [];
    window.jobs = {};
    if (seed.jobId) jobs[seed.jobId] = { id: seed.jobId, response: new Response(JSON.stringify(seed.jobData), { headers: { 'Content-Type': 'application/json' } }) };
    window.jobReleases = {};
    window.spoken = [];
    window.fetch = async (input, init) => {
      const path = String(input);
      if (/^https:\/\/synthetic\.invalid\/v1\/chat-result\?id=/.test(path)) {
        transports.push(path);
        transportSignals.push(Boolean(init.signal));
        const job = jobs[new URL(path).searchParams.get('id')];
        if (!job) throw Error('No local job queued');
        if (job.deferResult) await new Promise(resolve => { jobReleases[job.id] = resolve; });
        return job.response.clone();
      }
      if (!/^https:\/\/synthetic\.invalid\/v1\/chat(?:-job)?$/.test(path)) throw Error('Unexpected request: ' + path);
      if (path.endsWith('/chat-job') && window.directTransport) { window.directTransport = false; return new Response('{}', { status: 404 }); }
      const request = JSON.parse(init.body);
      requests.push(request);
      transports.push(path);
      transportSignals.push(Boolean(init.signal));
      const next = replies.shift();
      if (!next) throw Error('No local fixture queued');
      if (next.defer) {
        window.awaitingChatRelease = true;
        await new Promise(resolve => { window.releaseChat = resolve; });
      }
      if (next.fail) return new Response(JSON.stringify({ error: 'ETERNA_BACKEND_ERROR' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
      const retryableConflict = next.retryable === true && next.verification_status === 'verification_conflict';
      const qid = retryableConflict ? request.activity_state.question_id : next.check_question ? 'question:fixture-' + requests.length : null;
      const previous = request.activity_state;
      const assessment = next.student_answer_assessment || 'not_applicable';
      const activity = { ...previous, phase: qid ? 'WAIT' : 'ASK', question_id: qid,
        last_action_id: request.client_turn_id, partial_count: previous.partial_count + (assessment === 'partial' ? 1 : 0),
        correct_count: previous.correct_count + (assessment === 'correct' ? 1 : 0), incorrect_count: previous.incorrect_count + (assessment === 'incorrect' ? 1 : 0) };
      const pedagogical = retryableConflict ? { ...request.pedagogical_state, student_answer_assessment: 'not_applicable' } : { ...request.pedagogical_state, active_topic: next.concept || 'la sangre', active_concept: next.concept || 'la sangre', active_subject: next.subject || 'CIENCIAS_NATURALES',
        pending_question: next.check_question || null, pending_question_id: qid, expected_answer_type: qid ? 'open' : 'none',
        expected_key_ideas: qid ? ['oxígeno', 'nutrientes'] : [], last_student_intent: next.intent || (assessment === 'not_applicable' ? 'continue' : 'answer'),
        last_tutor_act: qid ? 'ask_open' : 'explain', student_answer_assessment: assessment, explained_points: [next.concept || 'la sangre'], known_points: [] };
      const response = new Response(JSON.stringify({ verification_status: 'verified', subject: 'CIENCIAS_NATURALES', concept: 'la sangre', help_level: 1,
        student_answer_assessment: assessment, ...next, request_id: request.request_id, client_turn_id: request.client_turn_id,
        activity_state: activity, pedagogical_state: pedagogical }), { headers: { 'Content-Type': 'application/json' } });
      if (next.job) {
        jobs[next.job] = { id: next.job, deferResult: next.deferResult, response: next.resultStatus ? new Response('{}', { status: next.resultStatus }) : response };
        return new Response(JSON.stringify({ job_id: next.job }), { status: 202, headers: { 'Content-Type': 'application/json' } });
      }
      return response;
    };
  }, seed);
  await page.addStyleTag({ content: read('eterna-v159.css') });
  await page.addScriptTag({ content: read('eterna-state-contract-v3.js') });
  const instrumented = read('eterna-v159.js').replace('  window.CocoEternaV160=Object.freeze({', `
    loadData=async()=>{};
    speak=async(text)=>{window.spoken.push(text)};
    window.__qa={state,overlay,send,resolveContextualTurn,assistantMessageText,cleanReplyText,historyForApi,currentActivity,resetVisibleSession,persistLearningSession};
    window.CocoEternaV160=Object.freeze({`);
  await page.addScriptTag({ content: instrumented });
  await page.addScriptTag({ content: read('eterna-hotfix-v160902.js') });
  await page.evaluate(() => {
    Object.assign(__qa.state, { session: testSession, baseProfile: { edad: 10, apodo: 'Prueba' },
      profile: { stage: 'primaria', school_year: '5º de Primaria', autonomous_community: 'Andalucía' },
      subscription: { status: 'active' }, parentSettings: { allow_audio_input: true, voice_enabled: true } });
  });
  await page.evaluate(() => CocoEternaV160.open());
  await page.addScriptTag({ content: read('eterna-experience-v160.js') });
  return { page, errors };
}

async function send(page, text, response, voice = false) {
  await page.evaluate(async ({ text, response, voice }) => {
    replies.push(response);
    if (voice) window.__ETERNA_VOICE_DIALOG_ACTIVE__ = true;
    await __qa.send({ text });
    ETERNA_EXPERIENCE_V16049.normalize();
  }, { text, response, voice });
}

async function lastBubble(page) {
  return page.locator('.eternaV159Msg.assistant .eternaV159Bubble').last().textContent();
}

const retryableExplanation = 'Estoy teniendo un problema temporal para comprobar esta explicación. Puedes intentarlo de nuevo sin volver a escribirla.';

test('a verification retry from an earlier question cannot submit its old answer against a later question', async () => {
  const { page, errors } = await fixture();
  try {
    const first = '¿Qué lleva la sangre a las células?';
    await send(page, 'Hazme una pregunta sobre la sangre', { reply: 'Vamos a comprobarlo.', check_question: first });
    await send(page, 'Oxígeno y nutrientes', { reply: retryableExplanation, verification_status: 'verification_conflict', retryable: true, check_question: first });
    assert.equal(await page.locator('[data-et-retry-verification]').count(), 1);
    await page.evaluate(() => { window.obsoleteRetry = document.querySelector('[data-et-retry-verification]'); });
    await send(page, 'Hazme otra pregunta sobre el corazón', { reply: 'Vamos con otra pregunta.', check_question: '¿Qué órgano impulsa la sangre?' });
    await page.evaluate(async () => {
      document.querySelector('[data-et-input]').value = 'Mi siguiente pregunta sin enviar';
      replies.push({ reply: 'Esta respuesta antigua no debe enviarse.', student_answer_assessment: 'incorrect' });
      obsoleteRetry.click();
      for (let attempt = 0; attempt < 10; attempt++) await new Promise(resolve => setTimeout(resolve, 0));
    });
    const after = await page.evaluate(() => ({ requests: requests.length, question: __qa.state.pedagogicalState.pending_question, input: document.querySelector('[data-et-input]').value }));
    assert.equal(after.requests, 3, 'an obsolete retry must never grade the previous answer against the current question');
    assert.equal(after.question, '¿Qué órgano impulsa la sangre?');
    assert.equal(after.input, 'Mi siguiente pregunta sin enviar');
    assert.equal(await page.locator('[data-et-retry-verification]').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('verification retry eligibility uses response metadata in every mode and translated reply', async t => {
  for (const [mode, reply] of [
    ['homework', 'Estoy teniendo un problema temporal para comprobar este ejercicio. Puedes intentarlo de nuevo sin volver a escribirlo.'],
    ['ask', 'Estoy teniendo un problema temporal para comprobar esta respuesta. Puedes intentarlo de nuevo.'],
    ['review', 'Estoy teniendo un problema temporal para comprobar esta corrección. Puedes intentarlo de nuevo.'],
    ['explain', retryableExplanation],
    ['exam', 'Estoy teniendo un problema temporal para preparar esta pregunta. Puedes intentarlo de nuevo.'],
    ['practice', 'Estoy teniendo un problema temporal para comprobar esta práctica. Puedes intentarlo de nuevo.'],
    ['explain', 'I am having temporary trouble checking this explanation. You can try again.'],
    ['explain', 'Ich kann diese Erklärung gerade nicht prüfen. Versuche es noch einmal.']
  ]) await t.test(mode + ': ' + reply.slice(0, 25), async () => {
    const { page, errors } = await fixture();
    try {
      await page.evaluate(mode => {
        __qa.state.mode = mode;
        __qa.state.activities[mode] = EternaStateContractV3.createActivityState({ mode, session_id: 'session:retry-' + mode, difficulty: 2 });
        __qa.state.pedagogicalState.current_mode = mode;
      }, mode);
      const question = '¿Qué órgano impulsa la sangre?';
      await send(page, 'Hazme una pregunta', { reply: 'Vamos a comprobarlo.', check_question: question });
      await send(page, 'El corazón', { reply, verification_status: 'verification_conflict', retryable: true, check_question: question });
      assert.equal(await page.locator('[data-et-retry-verification]').count(), 1);
      await send(page, 'Hazme otra pregunta', { reply: retryableExplanation, verification_status: 'verified', retryable: false });
      assert.equal(await page.locator('[data-et-retry-verification]').count(), 0, 'matching words alone cannot offer a retry');
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
});

test('the current verification retry keeps the original text, question and session', async () => {
  const { page, errors } = await fixture();
  try {
    await page.evaluate(() => { window.CocoLocale = { tag: 'en', t: source => source === 'Intentar de nuevo' ? 'Try again' : source }; });
    const question = '1. What does blood carry to the cells?\n2. What organ pumps blood?';
    const text = '1. Oxygen and nutrients.\n2. The heart.';
    await send(page, 'Ask me two questions', { reply: 'Let us check it.', check_question: question });
    await send(page, text, { reply: 'I am having temporary trouble checking these answers.', verification_status: 'verification_conflict', retryable: true, check_question: question,
      canonical_turn: { text: '1. Oxígeno y nutrientes.\n2. El corazón.', reply: retryableExplanation, check_question: '1. ¿Qué lleva la sangre a las células?\n2. ¿Qué órgano impulsa la sangre?' } });
    assert.equal(await page.locator('[data-et-retry-verification]').textContent(), 'Try again');
    const original = await page.evaluate(() => requests.at(-1));
    await page.evaluate(async () => {
      replies.push({ reply: 'Correcto: el corazón.', student_answer_assessment: 'correct' });
      document.querySelector('[data-et-retry-verification]').click();
      for (let attempt = 0; attempt < 30; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 0));
        if (requests.length === 3 && !__qa.state.busy) break;
      }
      ETERNA_EXPERIENCE_V16049.normalize();
    });
    const retry = await page.evaluate(() => requests.at(-1));
    assert.equal(retry.text, original.text);
    assert.equal(retry.student_action, 'answer');
    assert.equal(retry.answered_question_id, original.answered_question_id);
    assert.equal(retry.session_id, original.session_id);
    assert.notEqual(retry.client_turn_id, original.client_turn_id, 'a successful conflict response is retried as a fresh turn');
    assert.equal(retry.text, text, 'translated canonical history cannot replace or flatten the original answer');
    const persisted = await page.evaluate(() => JSON.stringify(sessionStorage.dump()));
    assert.ok(!persisted.includes('Oxygen') && !persisted.includes('retry_request'), 'retry context stays ephemeral');
    assert.equal(await page.locator('[data-et-retry-verification]').count(), 0);
    assert.equal(await lastBubble(page), 'Correcto: el corazón.');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

// JSDOM exercises the real render, fetch wrapper and state owners with synthetic data.
test('Eterna preserves current intent, literal answers and complete questions in its chat', async t => {
  const { page, errors } = await fixture();
  try {
    await t.test('explicit comprehension request uses the current topic immediately', async () => {
      await send(page, '¿Cómo funciona la sangre?', { reply: 'VERIFIED: La sangre lleva oxígeno y nutrientes a las células.', intent: 'new_topic' });
      assert.equal(await lastBubble(page), 'La sangre lleva oxígeno y nutrientes a las células.');
      const question = '¿Qué lleva la sangre a las células?';
      await send(page, 'Ahora hazme una pregunta a ver si entendí', { reply: ': Vamos a comprobarlo.', check_question: question }, true);
      const request = await page.evaluate(() => requests.at(-1));
      assert.equal(request.text, 'Ahora hazme una pregunta a ver si entendí');
      assert.equal(request.student_intent, 'request_check');
      assert.equal(request.tutor_directive, 'ASK_CHECK');
      assert.equal(request.student_action, 'continue');
      assert.equal(request.answered_question_id, null);
      assert.equal(request.pedagogical_state.active_concept, 'la sangre');
      assert.equal(request.history.at(-1).text, 'La sangre lleva oxígeno y nutrientes a las células.');
      assert.equal((await lastBubble(page)).split(question).length - 1, 1);
      assert.equal(await page.locator('.eternaV159Tag').count(), 0);
      assert.ok(!(await lastBubble(page)).includes('A ver si lo tenemos')); // no artificial conversational heading
      assert.equal(await page.locator('.eternaV160ConversationCheck').last().evaluate(el => el.children.length), 0);
      await page.locator('[data-et-copy]').last().click();
      assert.equal(await page.evaluate(() => copiedText), 'Vamos a comprobarlo.\n\n' + question);
      assert.equal(await page.evaluate(() => spoken.at(-1)), 'Vamos a comprobarlo.\n\n' + question);
    });
    await t.test('the partial answer stays literal and visible feedback explains the correction', async () => {
      const qid = await page.evaluate(() => __qa.currentActivity().question_id);
      await send(page, 'Nutrientes y desechos', { reply: 'VERIFIED: Está incompleta. Los nutrientes sí; falta el oxígeno. La sangre recoge los desechos de las células.', student_answer_assessment: 'partial' });
      const request = await page.evaluate(() => requests.at(-1));
      assert.equal(request.text, 'Nutrientes y desechos');
      assert.equal(request.student_action, 'answer');
      assert.equal(request.answered_question_id, qid);
      assert.equal(request.history.at(-1).check_question, '¿Qué lleva la sangre a las células?');
      assert.match(await lastBubble(page), /^Está incompleta\. Los nutrientes sí; falta el oxígeno\./);
      assert.equal(await page.evaluate(() => __qa.state.history.at(-2).text), 'Nutrientes y desechos');
      assert.equal(await page.evaluate(() => __qa.state.history.at(-2).api_text), 'Nutrientes y desechos');
      assert.equal(await page.evaluate(() => __qa.currentActivity().partial_count), 1);
      assert.equal(await page.locator('[data-et-answer]').count(), 0);
    });
    await t.test('a requested set is retained as a complete multiline block in display, copy and voice', async () => {
      await send(page, 'Sí, cuéntame más y hazme 3 preguntas', { reply: 'El corazón impulsa la sangre por los vasos sanguíneos.', check_question: questions }, true);
      const block = page.locator('.eternaV160ConversationCheck').last();
      assert.equal(await block.textContent(), questions);
      assert.equal(await block.evaluate(el => getComputedStyle(el).whiteSpace), 'pre-line');
      await page.locator('[data-et-copy]').last().click();
      const copied = await page.evaluate(() => copiedText);
      assert.equal(copied, 'El corazón impulsa la sangre por los vasos sanguíneos.\n\n' + questions);
      assert.equal(await page.evaluate(() => spoken.at(-1)), copied);
      assert.equal(await page.evaluate(() => __qa.state.pedagogicalState.pending_question), questions);
      assert.equal(await page.evaluate(() => __qa.historyForApi().at(-1).check_question), questions);
      assert.equal(await page.evaluate(q => __qa.assistantMessageText(q, { check_question: q }), questions), questions);
      await send(page, 'Hazme otra pregunta', { reply: 'Que lleva la sangre a las celulas?', check_question: '¿Qué lleva la sangre a las células?' });
      assert.equal(await lastBubble(page), 'Que lleva la sangre a las celulas?');
    });
    await t.test('a corrected topic adopts server state, clears the active question and preserves visible messages', async () => {
      const oldLength = await page.evaluate(() => __qa.state.history.length);
      const oldQid = await page.evaluate(() => __qa.currentActivity().question_id);
      await send(page, 'Quise decir cómo funcionan los volcanes', { reply: 'Los volcanes son aberturas por las que puede salir magma.', concept: 'los volcanes', intent: 'new_topic' });
      const request = await page.evaluate(() => requests.at(-1));
      assert.equal(request.student_action, 'new_topic');
      assert.equal(request.answered_question_id, null);
      assert.equal(request.pedagogical_state.pending_question_id, oldQid); // input is evidence, not prematurely erased
      const after = await page.evaluate(() => ({ activity: __qa.currentActivity(), pedagogical: __qa.state.pedagogicalState, conversation: __qa.state.conversationState, history: __qa.state.history }));
      assert.equal(after.activity.question_id, null);
      assert.equal(after.pedagogical.pending_question, null);
      assert.equal(after.conversation.current_topic, 'los volcanes');
      assert.equal(after.conversation.unresolved_question, null);
      assert.deepEqual(after.conversation.explained_points, ['los volcanes']);
      assert.equal(after.history.length, oldLength + 2);
      assert.ok(after.history.some(turn => turn.text === 'Nutrientes y desechos'));
      assert.equal(await page.locator('[data-et-answer]').count(), 0);
    });
    await t.test('hints are side-effect free and multilingual student text stays literal', async () => {
      const result = await page.evaluate(() => {
        const before = JSON.stringify({ history: __qa.state.history, conversation: __qa.state.conversationState, pedagogical: __qa.state.pedagogicalState, activity: __qa.currentActivity() });
        const inputs = ['Ahora hazme una pregunta', 'Pero hazme una prueba a ver si entendí', 'Hazme 3pre', 'Ask me a question', 'Quise decir la sangre', '¿Por qué?', 'Sí', 'No', 'Nutrientes y desechos', 'Pose-moi une question', 'Stell mir eine Frage', 'Fammi una domanda', 'Faz-me uma pergunta', 'Задай мені запитання', 'Задай мне вопрос', 'اطرح علي سؤالا', '问我一个问题', 'Stel me een vraag', 'Ställ mig en fråga', 'Still meg et spørsmål', 'Stil mig et spørgsmål', 'Kysy minulta kysymys', 'Zadaj mi pytanie'];
        const turns = inputs.map(text => ({ input: text, result: __qa.resolveContextualTurn(text) }));
        return { before, after: JSON.stringify({ history: __qa.state.history, conversation: __qa.state.conversationState, pedagogical: __qa.state.pedagogicalState, activity: __qa.currentActivity() }), turns, cleanup: [__qa.cleanReplyText('VERIFIED: Sí.'), __qa.cleanReplyText(': Sí.'), __qa.cleanReplyText('Una proporción 2:1.')] };
      });
      assert.equal(result.before, result.after);
      for (const turn of result.turns) assert.equal(turn.result.text, turn.input);
      assert.deepEqual(result.cleanup, ['Sí.', 'Sí.', 'Una proporción 2:1.']);
    });
    await t.test('a quoted instruction or refusal never becomes a quiz hint', async () => {
      const examples = ['Analiza la frase «hazme una pregunta»', '¿Qué significa «pregúntame»?', 'Traduce al inglés «hazme una pregunta»', 'Explícame la frase «hazme una pregunta»', 'No quiero preguntas, hazme un resumen sin preguntas', 'No me hagas otra pregunta', "Don't ask me questions; give me a summary"];
      for (const raw of examples) {
        const turn = await page.evaluate(text => __qa.resolveContextualTurn(text), raw);
        assert.notEqual(turn.intent, 'request_check', raw);
        assert.notEqual(turn.directive, 'ASK_CHECK', raw);
        assert.equal(turn.text, raw);
      }
    });
    await t.test('the actual legacy hotfix preserves v3 text when the background endpoint falls back', async () => {
      await page.evaluate(() => { window.directTransport = true; });
      await send(page, 'más fácil', { reply: 'Un volcán es una abertura de la Tierra por la que puede salir magma.', concept: 'los volcanes' });
      const request = await page.evaluate(() => requests.at(-1));
      assert.equal(await page.evaluate(() => transports.at(-1)), 'https://synthetic.invalid/v1/chat');
      assert.equal(request.text, 'más fácil');
      assert.equal(request.client_state_contract, 3);
      assert.equal(request.student_intent, 'simplify');
      assert.equal(request.tutor_directive, 'SIMPLIFY');
      assert.ok(request.repetition_guard);
    });
    await t.test('a failed new-topic request cannot discard the active context', async () => {
      await send(page, 'Hazme una pregunta', { reply: '¿Qué puede salir por un volcán?', check_question: '¿Qué puede salir por un volcán?', concept: 'los volcanes' });
      const before = await page.evaluate(() => ({ conversation: __qa.state.conversationState, pedagogical: __qa.state.pedagogicalState, history: __qa.state.history, activity: __qa.currentActivity() }));
      await send(page, 'Quise decir el ciclo del agua', { fail: true });
      const after = await page.evaluate(() => ({ conversation: __qa.state.conversationState, pedagogical: __qa.state.pedagogicalState, history: __qa.state.history, activity: __qa.currentActivity() }));
      assert.deepEqual(after, before);
      assert.equal(await page.locator('[data-et-input]').inputValue(), 'Quise decir el ciclo del agua');
    });
    await t.test('new activity clears both state owners and storage contains no raw messages', async () => {
      const session = await page.evaluate(() => __qa.currentActivity().session_id);
      await page.locator('[data-et-newactivity]').click();
      const reset = await page.evaluate(() => ({ activity: __qa.currentActivity(), history: __qa.state.history, pedagogical: __qa.state.pedagogicalState, cached: ETERNA_EXPERIENCE_V16049.getPedagogicalState(), persisted: sessionStorage.dump() }));
      assert.notEqual(reset.activity.session_id, session);
      assert.equal(reset.activity.question_id, null);
      assert.deepEqual(reset.history, []);
      assert.equal(reset.pedagogical.active_topic, null);
      assert.equal(reset.cached, null);
      const storage = JSON.stringify(reset.persisted);
      for (const secret of ['Nutrientes y desechos', 'volcanes', 'pregunta', 'history', 'pedagogical_state']) assert.ok(!storage.includes(secret), secret + ' leaked into storage');
    });
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('an answer and a request for the next question retain the pending answer identity', async () => {
  const { page, errors } = await fixture();
  try {
    await send(page, 'Explícame la circulación', { reply: 'El corazón impulsa la sangre.', intent: 'new_topic', check_question: '¿Qué órgano impulsa la sangre?' });
    const qid = await page.evaluate(() => __qa.currentActivity().question_id);
    await send(page, 'El corazón. Hazme otra pregunta', { reply: 'Correcto: el corazón.', student_answer_assessment: 'correct', check_question: '¿Qué lleva la sangre a las células?' });
    const request = await page.evaluate(() => requests.at(-1));
    assert.equal(request.text, 'El corazón. Hazme otra pregunta');
    assert.equal(request.student_intent, 'answer_check');
    assert.equal(request.student_action, 'answer');
    assert.equal(request.answered_question_id, qid);
    assert.equal(request.history.at(-1).check_question, '¿Qué órgano impulsa la sangre?');
    const intents = await page.evaluate(() => {
      const inputs = ['El corazón, haceme otra', 'Oxígeno y nutrientes, y ahora hazme una pregunta más', '5, dame otra pregunta', 'The heart. Ask me another question',
        'Hazme otra', 'Haceme otra', 'Ahora hazme una pregunta', 'Explícame más y hazme otra pregunta', 'Sí, hazme otra pregunta', 'No sé, haceme otra'];
      return inputs.map(text => ({ text, ...__qa.resolveContextualTurn(text) }));
    });
    for (const turn of intents.slice(0, 4)) assert.equal(turn.intent, 'answer_check', turn.text);
    for (const turn of intents.slice(4)) assert.notEqual(turn.intent, 'answer_check', turn.text);
    for (const turn of intents.slice(4, 6)) assert.equal(turn.intent, 'request_check', turn.text);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('a late failed job cannot clear the new pending job or its thinking state', async () => {
  const { page, errors } = await fixture();
  try {
    await page.evaluate(() => {
      replies.push({ reply: 'Respuesta antigua.', job: 'old-failure', deferResult: true, resultStatus: 503 });
      window.oldSend = __qa.send({ text: 'Explícame las fracciones' });
    });
    await page.evaluate(async () => {
      for (let attempt = 0; attempt < 30 && !jobReleases['old-failure']; attempt++) await new Promise(resolve => setTimeout(resolve, 0));
      if (!jobReleases['old-failure']) throw Error('The old poll did not start');
    });
    await page.locator('[data-et-newactivity]').click();
    await page.evaluate(() => {
      replies.push({ reply: 'Un volcán es una abertura de la Tierra.', concept: 'volcanes', intent: 'new_topic', job: 'new-result', deferResult: true });
      window.newSend = __qa.send({ text: 'Ahora explícame los volcanes' });
    });
    await page.evaluate(async () => {
      for (let attempt = 0; attempt < 30 && !jobReleases['new-result']; attempt++) await new Promise(resolve => setTimeout(resolve, 0));
      if (!jobReleases['new-result']) throw Error('The current poll did not start');
      jobReleases['old-failure']();
      await oldSend;
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    const waiting = await page.evaluate(() => ({ busy: __qa.state.busy, pending: JSON.parse(sessionStorage.getItem('coco_eterna_pending_job_v16074') || 'null'),
      thinking: document.querySelector('[data-et-thinking]').hidden, disabled: document.querySelector('[data-et-input]').disabled }));
    assert.equal(waiting.pending?.id, 'new-result');
    assert.equal(waiting.busy, true);
    assert.equal(waiting.thinking, false);
    assert.equal(waiting.disabled, true);
    await page.evaluate(async () => { jobReleases['new-result'](); await newSend; });
    assert.equal(await lastBubble(page), 'Un volcán es una abertura de la Tierra.');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('coco_eterna_pending_job_v16074')), null);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('a late background job cannot restore an activity after a reset or replace the new context', async () => {
  const { page, errors } = await fixture();
  try {
    await page.evaluate(() => {
      replies.push({ reply: 'Una fracción representa partes de una unidad.', concept: 'fracciones', check_question: '¿Qué representa el numerador?', intent: 'new_topic', defer: true, job: 'job-old' });
      window.pendingSend = __qa.send({ text: 'Explícame las fracciones' });
    });
    await page.evaluate(async () => {
      for (let attempt = 0; attempt < 30 && !window.awaitingChatRelease; attempt++) await new Promise(resolve => setTimeout(resolve, 0));
      if (!window.awaitingChatRelease) throw Error('The old request did not start');
    });
    await page.locator('[data-et-newactivity]').click();
    await send(page, 'Ahora explícame los volcanes', { reply: 'Un volcán es una abertura de la Tierra.', concept: 'volcanes', intent: 'new_topic' });
    const current = await page.evaluate(() => ({ activity: __qa.currentActivity(), cached: ETERNA_EXPERIENCE_V16049.getPedagogicalState(), history: __qa.state.history }));
    await page.evaluate(async () => {
      window.releaseChat();
      await window.pendingSend;
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    const after = await page.evaluate(() => ({ activity: __qa.currentActivity(), cached: ETERNA_EXPERIENCE_V16049.getPedagogicalState(), history: __qa.state.history,
      pending: sessionStorage.getItem('coco_eterna_pending_job_v16074'), transports, signals: transportSignals }));
    assert.deepEqual(after.cached, current.cached, 'the obsolete response must not replace the current pedagogical cache');
    assert.deepEqual(after.activity, current.activity);
    assert.deepEqual(after.history, current.history);
    assert.equal(after.pending, null, 'the old job must not be persisted after the reset');
    assert.ok(after.transports.every(path => !path.includes('/chat-result')), 'the cancelled job must not start polling');
    assert.ok(after.signals.every(Boolean), 'background requests must preserve the caller abort signal');
    assert.equal(await lastBubble(page), 'Un volcán es una abertura de la Tierra.');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('a valid pending job resumes once after reload for the same user, mode and session', async () => {
  const first = await fixture();
  let seed;
  try {
    await first.page.evaluate(() => {
      replies.push({ reply: 'Las raíces absorben agua del suelo.', concept: 'las raíces', intent: 'new_topic', job: 'reload-valid', deferResult: true });
      window.pendingSend = __qa.send({ text: '¿Para qué sirven las raíces?' });
    });
    seed = await first.page.evaluate(async () => {
      for (let attempt = 0; attempt < 30 && !jobReleases['reload-valid']; attempt++) await new Promise(resolve => setTimeout(resolve, 0));
      if (!jobReleases['reload-valid']) throw Error('The saved job did not start');
      __qa.persistLearningSession();
      const saved = { persisted: sessionStorage.dump(), jobId: 'reload-valid', jobData: await jobs['reload-valid'].response.clone().json() };
      jobReleases['reload-valid']();
      await pendingSend;
      return saved;
    });
    assert.ok(!JSON.stringify(seed.persisted).includes('raíces'), 'recovery metadata must not store the child conversation');
    assert.deepEqual(first.errors, []);
  } finally { await first.page.close(); }
  const reloaded = await fixture(seed);
  try {
    await reloaded.page.evaluate(() => ETERNA_EXPERIENCE_V16049.resumePending());
    assert.equal(await lastBubble(reloaded.page), 'Las raíces absorben agua del suelo.');
    assert.equal(await reloaded.page.locator('.eternaV159Msg.assistant').count(), 1);
    assert.equal(await reloaded.page.evaluate(() => sessionStorage.getItem('coco_eterna_pending_job_v16074')), null);
    assert.equal(await reloaded.page.evaluate(() => ETERNA_EXPERIENCE_V16049.getPedagogicalState().active_concept), 'las raíces');
    await reloaded.page.evaluate(() => ETERNA_EXPERIENCE_V16049.resumePending());
    assert.equal(await reloaded.page.locator('.eternaV159Msg.assistant').count(), 1);
    assert.deepEqual(reloaded.errors, []);
  } finally { await reloaded.page.close(); }
});
