import test from "node:test";
import assert from "node:assert/strict";
import {cardSchema,newShare,digest} from "../src/lib/passport.ts";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {randomBytes} from "node:crypto";
const card={display_name:"Milo",greeting:"Wait",pause:"Walks away",settle:"Green mat",avoid:""};
test("passport has only owner-approved fields and token expires in seven days",()=>{
  assert.deepEqual(cardSchema.parse({...card,email:"private",journal:"private",user_id:123}),card);
  const a=newShare(0);
  assert.equal(a.expires_at,"1970-01-08T00:00:00.000Z");
  assert.equal(digest(a.token),a.share_digest);
  assert.notEqual(newShare().share_digest,a.share_digest);
  assert.equal(cardSchema.safeParse({...card,settle:""}).success,false);
});
test("care page does not load analytics; revoked, expired or incorrect links return no data",async()=>{
  const src=readFileSync(new URL("../src/app/care/route.ts",import.meta.url),"utf8");
  const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const api={};
  const share=newShare();
  const db={from(){return this},select(){return this},eq(k,v){this.match=share[k]===v;return this},gt(k,v){this.match&&=share[k]>v;return this},
    maybeSingle(){return {data:this.match?{...card,secret:"never"}:null}}};
  const modules={"@/lib/passport":{cardSchema,digest},"@/lib/supabase/server":{createServiceClient:()=>db},"node:crypto":{randomBytes}};
  new Function("exports","require",js)(api,key=>modules[key]);
  const page=await api.GET();
  assert.match(page.headers.get("cache-control"),/no-store/);
  assert.doesNotMatch(await page.text(),/gtag|googletag|beacon|innerHTML/);
  const open=token=>api.POST(new Request("https://app.pettranslator.ai/care",{method:"POST",headers:{origin:"https://app.pettranslator.ai"},body:JSON.stringify({token})}));
  assert.deepEqual(await (await open(share.token)).json(),card);
  assert.equal((await open(newShare().token)).status,404);
  share.expires_at=new Date(0).toISOString();
  assert.equal((await open(share.token)).status,404);
  share.expires_at=newShare().expires_at;
  share.share_digest=null;
  assert.equal((await open(share.token)).status,404);
});
