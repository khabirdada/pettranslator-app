import {notFound,redirect} from "next/navigation";
import {createClient,createServiceClient} from "@/lib/supabase/server";
import {reviewedResult} from "@/lib/ai/guardrails";
import CompareReports,{type Snapshot} from "@/components/CompareReports";
import Journal from "@/components/Journal";
import {z} from "zod";

export default async function JournalPage({params,searchParams}:{params:Promise<{pet:string}>;searchParams:Promise<{report?:string}>}) {
  const {pet}=await params;
  const {report}=await searchParams;
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user) redirect("/login?next=/journal/"+encodeURIComponent(pet));
  if(!z.uuid().safeParse(pet).success) notFound();
  const [profile,notes,account,selected]=await Promise.all([
    db.from("pet_profiles").select("name").eq("user_id",user.id).eq("id",pet).maybeSingle(),
    db.from("pet_journal").select("id,created_at,situation,observation,response,outcome,remind_at,claimed_at,analysis_id")
      .eq("user_id",user.id).eq("pet_id",pet).order("created_at",{ascending:false}).limit(50),
    db.from("profiles").select("email_opt_out").eq("id",user.id).single(),
    report ? db.from("analyses").select("id").eq("id",report).eq("user_id",user.id).eq("pet_id",pet).eq("status","complete").maybeSingle() : null,
  ]);
  if(!profile.data || (report&&!selected?.data)) notFound();
  if(notes.error) throw Error("journal_unavailable");
  const {data:reports}=await db.from("analyses").select("id,completed_at,created_at,result_json,user_context,frame_paths,storage_path")
    .eq("user_id",user.id).eq("pet_id",pet).eq("status","complete").order("created_at",{ascending:false}).limit(12);
  const rows=(reports??[]).flatMap(row=>{
    const result=reviewedResult(row.result_json);
    if(result.result_type!=="analysis") return [];
    const paths:string[]=(row.frame_paths?.length ? row.frame_paths : [row.storage_path])
      .filter((p:unknown)=>typeof p==="string" && p.startsWith(user.id+"/") && !p.includes("..")).slice(0,5);
    return [{row,result,paths}];
  });
  const paths=rows.flatMap(r=>r.paths);
  const images=paths.length && rows.length>=2 ? (await createServiceClient().storage.from("videos").createSignedUrls(paths,900)).data : [];
  const byPath=new Map((images??[]).map(item=>[item.path,item.signedUrl]));
  const snapshots:Snapshot[]=rows.map(({row,result,paths})=>({
    id:row.id,time:new Date(row.completed_at??row.created_at).toUTCString(),
    context:row.user_context,markers:result.observed_markers,hidden:result.not_observed??[],
    video:paths.length>1,frames:paths.map(p=>byPath.get(p)).filter((url):url is string=>!!url),
  }));
  return <main className="mx-auto max-w-3xl px-6 py-12 space-y-6">
    <a className="underline print:hidden" href={"/dashboard?pet="+pet}>Back to observations</a>
    <p className="label">Private journal</p>
    <h1 className="break-words">{profile.data.name}’s journal</h1>
    <a className="btn btn-light print:hidden" href={"/passport/"+pet}>Behavior passport for caregivers</a>
    {snapshots.length>=2 ? <details className="border-y border-rule py-4">
      <summary className="cursor-pointer mb-4">Compare photos or video frames from two reports</summary>
      <CompareReports reports={snapshots}/>
    </details> : <p>Link two reports to this pet to compare their visible cues side by side.</p>}
    <Journal petId={pet} report={selected?.data?.id??null} entries={notes.data} mail={account.data?.email_opt_out===false}/>
  </main>;
}
