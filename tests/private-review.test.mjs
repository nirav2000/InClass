import test from "node:test";
import assert from "node:assert/strict";
import {summarise,historicalEvidence} from "../services/private-review.mjs";
test("no marked answers is not mastery",()=>{const s=summarise([{kind:"school-draft",response:"a"}]);assert.equal(s.attempts,0);assert.equal(s.drafts,1);assert.match(s.evidence,/not established/)});
test("scope, mistakes and later correction are separate",()=>{const s=summarise([{kind:"attempt",packId:"p",activity:"q",item:"1",correct:false,scope:"required"},{kind:"hint"},{kind:"attempt",packId:"p",activity:"q",item:"1",correct:true,scope:"required"},{kind:"attempt",packId:"p",activity:"q",item:"2",correct:true,scope:"extension"}]);assert.equal(s.correct,2);assert.equal(s.corrected,1);assert.equal(s.hints,1);assert.equal(s.byScope.required.total,2);assert.equal(s.byScope.extension.correct,1);assert.equal(s.mistakes.length,1)});

test("historical evidence is restricted to the recording time and deduplicated",()=>{const t=Date.parse("2026-12-08T16:51:30Z");const rows=[{id:"a",ts:t+100,correct:false},{id:"a",ts:t+100,correct:false},{id:"b",ts:t+400,correct:true},{id:"outside",ts:t+5000}];const found=historicalEvidence({createdAt:new Date(t).toISOString(),durationMs:1000,events:[{attempt:rows[0]}]},rows);assert.deepEqual(found.map(x=>[x.at,x.attempt.id]),[[400,"b"]])});
