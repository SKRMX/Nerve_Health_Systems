import "server-only";
import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { AccessError } from "./session";

export const MAX_CLINICAL_FILE_BYTES = 10 * 1024 * 1024;
const types: Record<string,string> = {
  "image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf",
};
function matchesMagic(bytes: Buffer, type:string):boolean {
  if(type==="image/jpeg") return bytes.length>3 && bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff;
  if(type==="image/png") return bytes.subarray(0,8).equals(Buffer.from("89504e470d0a1a0a","hex"));
  if(type==="image/webp") return bytes.subarray(0,4).toString()==="RIFF" &&
    bytes.subarray(8,12).toString()==="WEBP";
  if(type==="application/pdf") return bytes.subarray(0,5).toString()==="%PDF-";
  return false;
}
function storageRoot():string {
  const root=process.env.NERVE_PRIVATE_STORAGE_PATH;
  if(!root || !path.isAbsolute(root) || root==="/" || root.includes("public")) {
    throw new Error("NERVE_PRIVATE_STORAGE_PATH must be an isolated absolute private directory");
  }
  return path.resolve(root);
}
export function privateFilePath(relativePath:string):string {
  if(!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp|pdf)$/.test(relativePath)) {
    throw new AccessError(404,"Archivo no encontrado");
  }
  const root=storageRoot();
  const full=path.resolve(root,relativePath);
  if(!full.startsWith(root+path.sep)) throw new AccessError(403,"Ruta no autorizada");
  return full;
}
export async function storeClinicalFile(
  file:File,clinicId:string,patientId:string
):Promise<{path:string;mime:string;size:number;sha256:string}> {
  if(file.size<=0||file.size>MAX_CLINICAL_FILE_BYTES) {
    throw new AccessError(413,"El archivo debe ser menor a 10 MB");
  }
  const mime=file.type.toLowerCase();
  const extension=types[mime];
  if(!extension) throw new AccessError(415,"Tipo de archivo no admitido");
  const bytes=Buffer.from(await file.arrayBuffer());
  if(!matchesMagic(bytes,mime)) throw new AccessError(415,"El contenido no coincide con el formato");
  const relative=clinicId+"/"+patientId+"/"+randomUUID()+"."+extension;
  const full=privateFilePath(relative);
  await fs.mkdir(path.dirname(full),{recursive:true,mode:0o700});
  await fs.writeFile(full,bytes,{flag:"wx",mode:0o600});
  return {path:relative,mime,size:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")};
}
export async function deleteClinicalFile(relativePath:string):Promise<void> {
  await fs.unlink(privateFilePath(relativePath)).catch(error=>{
    if((error as NodeJS.ErrnoException).code!=="ENOENT") throw error;
  });
}
export async function readClinicalFile(relativePath:string):Promise<Buffer> {
  return fs.readFile(privateFilePath(relativePath));
}
