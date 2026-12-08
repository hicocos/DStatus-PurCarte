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
