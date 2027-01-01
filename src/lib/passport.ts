import {z} from "zod";
import {createHash, randomBytes} from "node:crypto";
const tip=z.string().trim().min(1).max(140);
export const cardSchema=z.object({
  display_name:z.string().trim().min(1).max(40),
  greeting:tip,pause:tip,settle:tip,avoid:z.string().trim().max(140),
});
export const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
export function avatarVersion(userId:string, path:string|null) {
  const prefix=userId+"/pets/";
  if(!path?.startsWith(prefix) || !/^[a-z0-9_-]+\.(jpg|jpeg|png|webp|heic|heif)$/i.test(path.slice(prefix.length))) return null;
  return digest(path);
}
export function newShare(now=Date.now()) {
  const token=randomBytes(32).toString("base64url");
  return {token,share_digest:digest(token),expires_at:new Date(now+7*86400000).toISOString()};
}
