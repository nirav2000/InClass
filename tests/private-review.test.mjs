import test from "node:test";
import assert from "node:assert/strict";
import {summarise} from "../services/private-review.mjs";
test("no marked answers is not mastery",()=>{const s=summarise([{kind:"school-draft",response:"a"}]);assert.equal(s.attempts,0);assert.equal(s.drafts,1);assert.match(s.evidence,/not established/)});
test("scope, mistakes and later correction are separate",()=>{const s=summarise([{kind:"attempt",packId:"p",activity:"q",item:"1",correct:false,scope:"required"},{kind:"hint"},{kind:"attempt",packId:"p",activity:"q",item:"1",correct:true,scope:"required"},{kind:"attempt",packId:"p",activity:"q",item:"2",correct:true,scope:"extension"}]);assert.equal(s.correct,2);assert.equal(s.corrected,1);assert.equal(s.hints,1);assert.equal(s.byScope.required.total,2);assert.equal(s.byScope.extension.correct,1);assert.equal(s.mistakes.length,1)});
