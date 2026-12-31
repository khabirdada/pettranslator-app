import { z } from "zod";
export const outcomes = {
  noted:"New observation",better:"Better",same:"About the same",different:"Different",
  no_repeat:"It didn’t happen again",not_seen:"No opportunity to observe"
};
export const entrySchema = z.object({
  pet_id:z.uuid(), analysis_id:z.uuid().nullable(),
  situation:z.string().trim().max(200), observation:z.string().trim().max(500),
  response:z.string().trim().max(300), outcome:z.enum(Object.keys(outcomes) as [keyof typeof outcomes,...(keyof typeof outcomes)[]]),
  remind:z.boolean(),
}).refine(row=>row.observation.length>0 || row.outcome!=="noted");
export function nextCheck(now:Date){
  const date=new Date(now);
  date.setUTCDate(date.getUTCDate()+1);
  date.setUTCHours(14,0,0,0);
  return date.toISOString();
}
