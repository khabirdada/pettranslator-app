import test from "node:test";
import assert from "node:assert/strict";
import {cardSchema,newShare,digest} from "../src/lib/passport.ts";
import {readFileSync} from "node:fs";
import ts from "typescript";
import * as passport from "../src/lib/passport.ts";
import sharp from "sharp";
import {z} from "zod";
const card={display_name:"Milo",greeting:"Wait",pause:"Walks away",settle:"Green mat",avoid:""};
test("passport has only owner-approved fields and token expires in seven days",()=>{
  assert.deepEqual(cardSchema.parse({...card,email:"private",journal:"private",user_id:123}),card);
  const a=newShare(0);
  assert.equal(a.expires_at,"1970-01-08T00:00:00.000Z");
  assert.equal(digest(a.token),a.share_digest);
  assert.notEqual(newShare().share_digest,a.share_digest);
  assert.equal(cardSchema.safeParse({...card,settle:""}).success,false);
});
const origin="https://app.pettranslator.ai";
const pet={species:"cat",id:"eeec18f3-9c1a-4abe-96aa-98acd5fa3101",user_id:"owner",photo_path:"owner/pets/demo.jpg"};
function load(route,db) {
  const src=readFileSync(new URL("../src/app/api/"+route+"/route.ts",import.meta.url),"utf8");
  const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const api={};
  const modules={"@/lib/passport":passport,"@/lib/supabase/server":{createServiceClient:()=>db,createClient:()=>db},
    "sharp":{default:sharp},"zod":{z}};
  new Function("exports","require",js)(api,key=>modules[key]);
  return body=>api.POST(new Request(origin+"/api/"+route,{method:"POST",headers:{origin},body:JSON.stringify(body)}));
}
test("care page isolates the token and only sends the approved thumbnail",async()=>{
  const src=readFileSync(new URL("../src/pages/care.tsx",import.meta.url),"utf8");
  assert.doesNotMatch(src,/gtag|googletag|beacon|innerHTML/);
  assert.match(src,/history.replaceState/);
  const share={...newShare(),...card,pet_id:pet.id,user_id:"owner",secret:"never"};
  const profile={...pet};
  let downloads=0;
  const db={
    from(table){
      const row=table==="behavior_passports"?share:profile;
      let ok=true;
      return {select(){return this},eq(k,v){ok&&=row[k]===v;return this},gt(k,v){ok&&=row[k]>v;return this},
        maybeSingle(){return {data:ok?row:null}}};
    },
    storage:{from(){return this},async download(path){
      downloads++;
      assert.equal(path,pet.photo_path);
      const file=await sharp({create:{width:800,height:650,channels:3,background:"red"}}).jpeg().withMetadata().toBuffer();
      return {data:new Blob([file])};
    }}
  };
  const open=load("care",db);
  const req={token:share.token};
  const first=await open(req);
  assert.match(first.headers.get("cache-control"),/no-store/);
  assert.deepEqual(await first.json(),{card,species:"cat",photoUrl:null,expires:share.expires_at});
  assert.equal(downloads,0);
  share.shared_photo_version=passport.avatarVersion("owner",profile.photo_path);
  const approved=await (await open(req)).json();
  assert.deepEqual(Object.keys(approved).sort(),["card","expires","photoUrl","species"]);
  assert.match(approved.photoUrl,/^data:image\/webp;base64,/);
  const meta=await sharp(Buffer.from(approved.photoUrl.split(",")[1],"base64")).metadata();
  assert.equal(meta.exif,undefined);
  assert.equal(meta.width,512);
  for(const replacement of ["owner/pets/new.jpg","other/pets/photo.jpg",null]){
    profile.photo_path=replacement;
    assert.equal((await (await open(req)).json()).photoUrl,null);
  }
  profile.photo_path=pet.photo_path;
  assert.equal((await open({token:newShare().token})).status,404);
  share.expires_at=new Date(0).toISOString();
  assert.equal((await open(req)).status,404);
  share.expires_at=newShare().expires_at;
  share.share_digest=null;
  assert.equal((await open(req)).status,404);
  assert.equal(downloads,1);
});
test("only explicit current-photo consent persists, replacement, revoke and save clear it",async()=>{
  const row={};
  const db={
    auth:{getUser:()=>({data:{user:{id:pet.user_id}}})},
    from(name){this.row=name==="pet_profiles"?pet:row;return this},
    select(){return this},eq(){return this},match(){return this},maybeSingle(){return {data:this.row}},
    update(values){Object.assign(row,values);return this},upsert(values){return this.update(values)}
  };
  const send=load("passport",db);
  const plain={pet:pet.id,action:"share",confirm:true,version:"now"};
  const share={...plain,includePhoto:true,photoVersion:passport.avatarVersion("owner",pet.photo_path)};
  assert.equal((await send({...share,photoVersion:"stale"})).status,409);
  for(const reset of [plain,{...share,includePhoto:"true"},{pet:pet.id,action:"revoke"},{pet:pet.id,action:"save",card}]){
    assert.equal((await send(share)).status,200);
    assert.equal(row.shared_photo_version,share.photoVersion);
    assert.ok((await send(reset)).ok);
    assert.equal(row.shared_photo_version,null);
  }
});
