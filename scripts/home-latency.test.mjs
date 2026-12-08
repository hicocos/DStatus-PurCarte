import assert from "node:assert/strict";
import test from "node:test";
import { emptyLatency, projectHomeLatency } from "../src/services/home-latency.ts";

const ok = { availability: "ok", readState: "ok" };
const line = (id, name, latencyMs, state = "fresh", lossPct = 0) => ({ targetId: id, name, latencyMs, state, lossPct });
const view = targets => ({ ...ok, targets, readStatus: { current: ok, probe: ok }, freshness: { usingLastSuccess: false }, latencyMs: 999, avg24h: {latencyMs: 777} });
const snapshot = data => ({ data, availability: "ok", freshness: "live", error: null });

test("home cards use only each line’s current readings, retaining zero, missing and total loss", () => {
  const data = projectHomeLatency(snapshot({ A: view([
    line("0", "A", 0), line("1", "B", 11.25), line("2", "C", 600, "fresh", 100),
    line("3", "D", 18, "stale"), line("4", "E", null), line("5", "F", 25, "observer-failed", 100),
  ]) }), null);
  assert.deepEqual(data.byNode.get("A").map(r => [r.latencyMs, r.unresponsive]),
    [[0,false],[11.25,false],[null,true],[null,false],[null,false],[null,false]]);
});

test("duplicate names use stable IDs across nodes and target selection preserves each host’s order", () => {
  const a = line("t:a", "Shared", 4), b = line("t:b", "Shared", 12), c = line("t:c", "Separate", 8);
  const data = projectHomeLatency(snapshot({ s1:view([b,c,a]), s2:view([a,b]) }), ["t:b","t:a"]);
  assert.deepEqual(data.targets, [
    {id:"t:b",name:"Shared (2)"},{id:"t:c",name:"Separate"},{id:"t:a",name:"Shared (1)"},
  ]);
  assert.deepEqual(data.byNode.get("s1").map(r=>[r.name,r.latencyMs]), [["Shared (2)",12],["Shared (1)",4]]);
  assert.deepEqual(data.byNode.get("s2").map(r=>r.id), ["t:a","t:b"]);
  assert.equal(projectHomeLatency(snapshot({ s1:view([a]) }), []).byNode.size, 0);
});

test("a global or node permission denial clears labels and samples; failed readings never masquerade as current", () => {
  const valid=view([line("current","Public",21)]);
  const denied={...view([line("blocked","Hidden",12)]),availability:"denied"};
  const blockedProbe={...denied,availability:"ok",readStatus:{current:ok,probe:{...ok,availability:"denied"}}};
  assert.equal(projectHomeLatency({...snapshot({valid}),availability:"denied"},null),emptyLatency);
  const visible=projectHomeLatency(snapshot({denied,blockedProbe,valid}),null);
  assert.deepEqual(visible.targets,[{id:"current",name:"Public"}]);
  for (const failed of [
    snapshot({valid:{...valid,readState:"error"}}),
    snapshot({valid:{...valid,readStatus:{current:ok,probe:{...ok,readState:"error"}}}}),
  ]) assert.equal(projectHomeLatency(failed,null).byNode.get("valid")[0].latencyMs,null);
});


test("a partial fleet refresh leaves healthy nodes visible, with short-lived last successes authorized per target", () => {
  const A=view([line("1","First",21)]);
  const B={...view([line("1","First",36,"refresh-failed"),line("2","Other",17,"stale"),line("3","Third",null,"refresh-failed")]),
    readState:"error",readStatus:{current:{...ok,readState:"error"},probe:ok},freshness:{usingLastSuccess:true}};
  const fleet={...snapshot({A,B}),phase:"loading",freshness:"stale",error:{code:"PARTIAL_FAILURE"}};
  const data=projectHomeLatency(fleet,null);
  assert.equal(data.byNode.get("A")[0].latencyMs,21);
  assert.deepEqual(data.byNode.get("B").map(r=>r.latencyMs),[36,null,null]);
});

const { observeLatency, attachLatencyTrends } = await import("../src/services/latency-trends.ts");
const series = targets => projectHomeLatency(snapshot({ A:view(targets) }), null);
const at = (targetId, name, value, sampledAt, loss = 0) => ({
  ...line(targetId, name, value, "fresh", loss), sampledAt, severity:"ok",
});
const dataAt = (value, sampledAt) => series([at("only","Public",value,sampledAt)]);
const firstLine = result => result.byNode.get("A")[0];

test("browser observations deduplicate timestamps, retain gaps, and forget revoked or removed targets", () => {
  let seen=new Map();
  for (const frame of [dataAt(10,1),dataAt(10,1),dataAt(null,1),dataAt(0,3)]) {
    seen=observeLatency(seen,frame);
  }
  assert.deepEqual(seen.get("A").get("only").points.map(p=>[p.time,p.value]), [[1000,10],[2000,null],[3000,0]]);
  for (let i=4;i<=32;i++) seen=observeLatency(seen,dataAt(i,i));
  assert.equal(seen.get("A").get("only").points.length,24);
  seen=observeLatency(seen,dataAt(22,4000));
  assert.equal(seen.get("A").get("only").points.length,1);
  assert.equal(observeLatency(seen,emptyLatency).size,0);
});

function archive(targets, buckets) {
  const window={range:"1h",startAt:1000,endAt:1000+150*buckets.length};
  const readings=Object.fromEntries(targets.map(t=>[t.id,{}]));
  const board={ ...window, targets, nodes:[{sid:"A",readState:ok,readings}] };
  const slots={ ...window,step:150,slots:buckets.map((readings,i)=>({
    startAt:1000+150*i,endAt:1150+150*i,readings:{A:readings},
  })) };
  return [board,slots];
}

const measured = latencyMs => ({state:"measured",latencyMs,lossPct:0});
const lost = {state:"unresponsive",latencyMs:null,lossPct:100};

test("public-name IDs join to uniquely matching authorized per-target buckets with explicit missing and lost intervals", () => {
  const current=series([at("public-name:A:0","A",35,1400)]);
  const [board,slots]=archive([{id:"abc",name:"A"}],[{abc:measured(0)},{},{abc:lost},{abc:measured(20)}]);
  const history=firstLine(attachLatencyTrends(current,new Map(),board,slots));
  assert.equal(history.latencyMs,35);
  assert.deepEqual(history.trend.points.map(p=>[p.time,p.value,p.lost]), [
    [1075000,0,false],[1225000,null,false],[1375000,null,true],[1525000,20,false],
  ]);
  assert.deepEqual(history.trend.window,{start:1000,end:1600,range:"1h"});
});

test("current and archive names must be unambiguous, stable IDs win even after renaming, and unmatched IDs never join by name", () => {
  const targets=[{id:"a",name:"Twin"},{id:"b",name:"Twin"},{id:"c",name:"Single"}];
  const [board,slots]=archive(targets,[{a:measured(1),b:measured(2),c:measured(3)}]);
  const current=series([
    at("public-name:Twin:0","Twin",61,2000), at("a","Renamed",62,2000), at("missing","Single",63,2000),
  ]);
  const result=attachLatencyTrends(current,observeLatency(new Map(),current),board,slots);
  assert.deepEqual(result.byNode.get("A").map(r=>[r.trend.window?.range??null,r.trend.points[0].value]), [[null,61],["1h",1],[null,63]]);
  const twins=[at("public-name:Single:0","Single",61,2000),at("public-name:Single:1","Single",62,2000)];
  const filtered=projectHomeLatency(snapshot({A:view(twins)}),["public-name:Single:1"]);
  assert.equal(firstLine(attachLatencyTrends(filtered,new Map(),board,slots)).trend.window,null);
});

test("misaligned windows, denied nodes, and all-empty archives fall back to session samples, fully lost archives remain explicit", () => {
  const c=dataAt(22,2000), obs=observeLatency(new Map(),c);
  const [board,slots]=archive([{id:"only",name:"Public"}],[{only:measured(16)}]);
  for(const args of [[board,{...slots,endAt:1500}],[board,{...slots,range:"7d"}],
    [{...board,nodes:[{...board.nodes[0],readState:{...ok,availability:"denied"}}]},slots],
    archive([{id:"only",name:"Public"}],[{}])]) {
    const {trend}=firstLine(attachLatencyTrends(c,obs,...args));
    assert.equal(trend.window,null); assert.equal(trend.points[0].value,22);
  }
  const failed=archive([{id:"only",name:"Public"}],[{only:lost}]);
  const {trend}=firstLine(attachLatencyTrends(c,obs,...failed));
  assert.equal(trend.points[0].lost,true); assert.equal(trend.window.range,"1h");
});


test("the live host’s two public ID namespaces can meet by unique name, with exact IDs always preferred", () => {
  const id="public-481a9d04e4b58b07f11ef2abfced75bd", archived="target_a0fb0d63cf9e3035";
  const c=series([at(id,"Route",16,1300)]);
  const fallback=archive([{id:archived,name:"Route"}],[{[archived]:measured(11)}]);
  assert.equal(firstLine(attachLatencyTrends(c,new Map(),...fallback)).trend.points[0].value,11);
  const exact=archive([{id,name:"Renamed"},{id:archived,name:"Route"}],[{[id]:measured(9),[archived]:measured(11)}]);
  assert.equal(firstLine(attachLatencyTrends(c,new Map(),...exact)).trend.points[0].value,9);
  const unrelated=archive([{id:"ordinary-id",name:"Route"}],[{"ordinary-id":measured(17)}]);
  assert.equal(firstLine(attachLatencyTrends(c,new Map(),...unrelated)).trend.window,null);
});
