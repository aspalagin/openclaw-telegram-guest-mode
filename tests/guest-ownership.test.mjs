import vm from 'node:vm';
import assert from 'node:assert/strict';
import {registry,S,source,networkCalls} from './guest-ownership-fixture.mjs';
let pass=0,fail=0;
async function test(name,fn){try{await fn();pass++;console.log('PASS '+name);}catch(e){fail++;console.log('FAIL '+name+': '+e.stack);}}
function fn(file,name){const s=source(file),a=s.search(new RegExp('(?:async )?function '+name+'\\('));assert.ok(a>=0,name);const b=s.indexOf('\n}',a);return s.slice(a,b+2);}
function loadFns(box,file,names){vm.runInContext(names.map(n=>fn(file,n)).join('\n'),box);}
await test('A5 gated upload A -> new C -> attach A',async()=>{const h=registry();h.answered(h.arm('A'));h.r.bindRun(S,'a','A');const transport=h.r.__uploadTransport;let release,entered;const gate=new Promise(r=>release=r),start=new Promise(r=>entered=r);h.r.__uploadTransport=async(...args)=>{entered();await gate;return transport(...args);};const delivery=h.r.deliverPayloads(S,[{mediaUrl:'/fixture/a.txt'}],{runId:'a'});await start;h.answered(h.arm('C'));release();const x=await delivery;assert.equal(x.delivered,true);assert.equal(x.receipt.media[0].inlineMessageId,'inline-A');assert.equal(h.calls.at(-1).edit.inline_message_id,'inline-A');});
await test('unknown upload timeout never document-retries or repeats terminal upload',async()=>{const h=registry();h.answered(h.arm('U'));h.r.bindRun(S,'u','U');h.box.loadWebMedia=async()=>({buffer:Buffer.from('fake'),contentType:'image/png',fileName:'a.png'});let calls=0;h.r.__uploadTransport=async()=>{calls++;throw Error('timeout after possible send');};const p=[{mediaUrl:'/fixture/a.png'}];const x=await h.r.deliverPayloads(S,p,{runId:'u'});assert.equal(calls,1);assert.equal(x.ambiguous,true);assert.equal(x.payloadOutcomes[0].sentBeforeError,true);await h.r.deliverPayloads(S,p,{runId:'u'});assert.equal(calls,1);});
await test('definitive format reject alone permits document fallback',async()=>{const h=registry();h.answered(h.arm('R'));h.r.bindRun(S,'r','R');h.box.loadWebMedia=async()=>({buffer:Buffer.from('fake'),contentType:'image/png',fileName:'a.png'});const transport=h.r.__uploadTransport;let calls=0;h.r.__uploadTransport=async(...args)=>++calls===1?{ok:false,status:400,json:async()=>({ok:false,error_code:400,description:'Bad Request: PHOTO_INVALID_DIMENSIONS'})}:transport(...args);const x=await h.r.deliverPayloads(S,[{mediaUrl:'/fixture/a.png'}],{runId:'r'});assert.equal(x.delivered,true);assert.equal(calls,2);});
function commandHarness(h,payloads,deliver){const s=source('command-delivery');const a=s.indexOf('\tconst completeDelivery ='),b=s.indexOf('\n\t};',a)+4,g=s.indexOf('\t//#region hotfix: guest-announce-final-inline v2'),end=s.indexOf('\t//#endregion',g);Object.assign(h.box,{outboundPayloadPlan:payloads.map(payload=>({payload})),opts:{runId:'announce:p',json:true},effectiveSessionKey:S,deliveryRequested:deliver,deliveryPayloads:payloads,normalizedPayloads:payloads,runtime:{log(){},error(){}},result:{meta:{}},params:{onDeliveryResult:x=>h.observed=x},[s.includes("const printPayload = (payload) => {")?"printPayload":"logPayload"](){h.printed=(h.printed??0)+1;},writeRuntimeJson:(_,x)=>h.json=x,hasNonEmptyArray:x=>Array.isArray(x)&&x.length>0,hasAnyNonEmptyString:()=>false});if(s.includes('projectOutboundPayloadPlanForDelivery('))loadFns(h.box,'outbound-payloads',['projectOutboundPayloadPlanForDelivery']);loadFns(h.box,'delivery-result',['buildDeliveryResult']);vm.runInContext('globalThis.commandGuest=async()=>{'+s.slice(a,b)+s.slice(g,end)+';return "internal";}',h.box);}
await test('B2 actual completeDelivery native receipts -> public+private terminal classifier',async()=>{for(const deliver of [true,false]){const h=registry();h.answered(h.arm('P'));h.r.bindRun(S,'announce:p','P');commandHarness(h,[{text:'visible',mediaUrl:'/outside/no'}],deliver);const x=await h.box.commandGuest();assert.equal(h.printed,1);assert.equal(x.deliveryStatus.status,'partial_failed');assert.equal(x.deliveryStatus.attempted,true);assert.equal(x.deliveryStatus.succeeded,'partial');assert.equal(x.deliverySucceeded,false);assert.equal(x.deliveryStatus.resultCount,1);assert.equal(x.payloads.length,2);assert.equal(JSON.stringify(x.deliveryStatus.payloadOutcomes.map(o=>[o.index,o.status,o.sentBeforeError])),JSON.stringify([[0,'sent',undefined],[1,'failed',false]]));assert.equal(h.observed,x);assert.equal(h.json.payloads.length,2);Object.assign(h.box,{normalizeOptionalLowercaseString:x=>typeof x==='string'?x.toLowerCase():undefined,asOptionalRecord:x=>x,asOptionalObjectRecord:x=>x,hasNonEmptyString:s=>!!s,isGatewayAgentRunPending:()=>false,resolvePrivateCompletionDeliveryResult:()=>{throw Error('private must not classify partial as success');}});loadFns(h.box,'delivery-evidence',['getPayloadDeliveryOutcomes','getAutomaticDeliveryEvidence','getAgentCommandDeliveryFailure','getGatewayAgentResult','hasAgentDeliveryEvidenceShape']);loadFns(h.box,'announce-delivery',['createDirectAnnounceResponseClassifier']);const consumer=h.box.createDirectAnnounceResponseClassifier({params:{requesterSessionKey:S},parentOnly:!deliver});const terminal=consumer({status:'ok',result:x});assert.equal(terminal.delivered,false);assert.equal(terminal.disposition,'ambiguous');assert.match(terminal.error,/access denied/);}});
await test('B2 adapter distinguishes pre-send denied and unknown-after-upload with native outcomes',async()=>{for(const unknown of [false,true]){const h=registry();h.answered(h.arm('P'));h.r.bindRun(S,'announce:p','P');let uploads=0;if(unknown)h.r.__uploadTransport=async()=>{uploads++;throw Error('transport timeout');};commandHarness(h,[{mediaUrl:unknown?'/fixture/a.txt':'/outside/a.txt'}],true);const result=await h.box.commandGuest();assert.equal(result.deliveryStatus.status,'failed');assert.equal(result.deliveryStatus.succeeded,false);assert.equal(result.deliveryStatus.attempted,unknown);assert.equal(result.deliveryStatus.payloadOutcomes[0].sentBeforeError,unknown);assert.equal(result.deliveryStatus.resultCount,0);await h.box.commandGuest();assert.equal(uploads,unknown?1:0);}});
await test('old child A completes after new guest B without latest-session routing',async()=>{const h=registry();h.answered(h.arm('A'));h.r.bindRun(S,'parent-A','A');h.r.bindBatch(S,'child-A',['parent-A']);h.answered(h.arm('B'));h.r.bindBatch(S,'announce-A',['child-A']);const got=await h.r.deliverPayloads(S,[{text:'result A'}],{runId:'announce-A'});assert.equal(got.delivered,true);assert.equal(h.calls.at(-1).edit.inline_message_id,'inline-A');assert.equal(h.r.resolveOwner(S,{runId:'announce-A'}).guestQueryId,'A');});
await test('configured apiRoot remains the multipart upload destination',async()=>{
 const h=registry(),entry=h.arm('root');h.answered(entry);entry.entry.bot.clientConfig={apiRoot:'https://bot.example.test/custom/'};h.r.bindRun(S,'root-run','root');
 loadFns(h.box,'telegram-delivery',['hotfixTelegramApiRoot']);
 const transport=h.r.__uploadTransport;let endpoint;
 h.r.__uploadTransport=async(url,opts)=>{endpoint=url;return transport(url,opts);};
 assert.equal((await h.r.deliverPayloads(S,[{mediaUrl:'/fixture/sample.txt'}],{runId:'root-run'})).delivered,true);
 assert.ok(endpoint.startsWith('https://bot.example.test/custom/bot'));
});
await test('grammy raw upload remains active and unknown errors are not retried',async()=>{
 const h=registry(),entry=h.arm('raw');h.answered(entry);h.r.bindRun(S,'raw-run','raw');
 h.r.__uploadTransport=undefined;let attempts=0;
 vm.runInContext('hotfixGuestMediaInputFileCtor=class { constructor(buffer,name){this.buffer=buffer;this.name=name;} };',h.box);
 entry.entry.bot.api.raw.sendDocument=async body=>{attempts++;assert.equal(body.document.name,'sample.txt');throw Error('synthetic timeout after possible send');};
 const payload=[{mediaUrl:'/fixture/sample.txt'}];
 const result=await h.r.deliverPayloads(S,payload,{runId:'raw-run'});
 assert.equal(result.delivered,false);assert.equal(result.ambiguous,true);
 await h.r.deliverPayloads(S,payload,{runId:'raw-run'});assert.equal(attempts,1);
});
await test('settle-completed: a finished run without a reply replaces the placeholder and stops its timer',async()=>{
 const h=registry(),handle=h.arm('SC');await h.box.placeholder(handle.entry);h.r.bindRun(S,'sc-run','SC');
 assert.equal(handle.entry.state,'placeholder');assert.ok(handle.entry.progressTimer);
 await handle.settle({admissionOnly:true});
 assert.equal(handle.entry.state,'placeholder');assert.equal(handle.entry.settled,false);
 await handle.settle({admissionOnly:true,completed:true});
 assert.equal(handle.entry.state,'answered');assert.equal(handle.entry.serviceText,true);assert.equal(handle.entry.progressTimer,undefined);
 assert.equal(h.calls.at(-1).edit.inline_message_id,'inline-SC');assert.match(h.calls.at(-1).edit.text,/no text reply/);
});
await test('settle-completed: a bound child run keeps the placeholder for its later delivery',async()=>{
 const h=registry(),handle=h.arm('SD');await h.box.placeholder(handle.entry);h.r.bindRun(S,'sd-run','SD');h.r.bindBatch(S,'sd-child',['sd-run']);
 const edits=h.calls.length;
 await handle.settle({admissionOnly:true,completed:true});
 assert.equal(handle.entry.state,'placeholder');assert.equal(handle.entry.settled,false);assert.equal(h.calls.length,edits);
 const got=await h.r.deliverPayloads(S,[{text:'child result'}],{runId:'sd-child'});
 assert.equal(got.delivered,true);assert.equal(handle.entry.state,'answered');
});
await test('settle-completed: a file sent with final:false and no text ends as an attachment note',async()=>{
 const h=registry(),handle=h.arm('SM');await h.box.placeholder(handle.entry);h.r.bindRun(S,'sm-run','SM');
 const attached=await h.r.stageAndAttachMedia(S,{path:'/fixture/a.txt',runId:'sm-run',guestQueryId:'SM'});
 assert.equal(attached.delivered,true);assert.equal(handle.entry.state,'placeholder');
 await handle.settle({admissionOnly:true,completed:true});
 const blocks=h.calls.at(-1).edit.rich_message.blocks;
 assert.equal(handle.entry.state,'answered');assert.equal(blocks[0].text,'File attached.');assert.equal(blocks[1].document.media,'FILE_ID');
});
assert.equal(networkCalls,0);
console.log(JSON.stringify({pass,fail,networkCalls}));process.exitCode=fail?1:0;
