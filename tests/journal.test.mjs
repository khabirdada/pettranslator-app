import test from "node:test";
import assert from "node:assert/strict";
import {entrySchema,nextCheck} from "../src/lib/journal.ts";
import {destination} from "../src/lib/destination.ts";
const row={pet_id:"269a3aee-0552-45a2-8e4d-c76bd129cdbc",analysis_id:null,observation:"",outcome:"noted",response:"",situation:"",remind:false};
test("journal requires an observation or explicit outcome and cannot accept an injected user",()=>{
  assert.equal(entrySchema.safeParse(row).success,false);
  for(const outcome of ["no_repeat","not_seen","better","same","different"]) {
    const parsed=entrySchema.parse({...row,outcome,user_id:"someone"});
    assert.equal(parsed.user_id,undefined);
    assert.equal(parsed.remind,false);
  }
  assert.equal(entrySchema.safeParse({...row,observation:"x".repeat(501)}).success,false);
  assert.equal(entrySchema.safeParse({...row,observation:"hi",analysis_id:"other"}).success,false);
  assert.equal(destination("/journal/"+row.pet_id),"/journal/"+row.pet_id);
});
test("opt-in reminder is due before the next UTC day’s scheduled run",()=>{
  assert.equal(nextCheck(new Date("2026-12-31T23:59:58Z")),"2027-01-01T14:00:00.000Z");
});
