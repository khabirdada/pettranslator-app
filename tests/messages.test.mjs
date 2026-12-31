import test from "node:test";
import assert from "node:assert/strict";
import {emailForStage} from "../src/lib/email/onboarding.ts";
test("welcome messages use the live features and do not guess usage or invent history",()=>{
  const unsubscribeUrl="https://app.pettranslator.ai/unsubscribe/example";
  for(const stage of [1,2,3,4]){
    const {html,text}=emailForStage(stage)({unsubscribeUrl,greetingName:""});
    for(const body of [html,text]){
      assert.ok(body.includes(unsubscribeUrl));
      assert.doesNotMatch(body,/two more analyses left|first year of pilot|most owners|same AI model/i);
      assert.match(body,/https:\/\/app\.pettranslator\.ai\/(dashboard|analyze|pets)/);
    }
  }
});
