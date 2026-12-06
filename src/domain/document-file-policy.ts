/** A basic byte signature check, not antivirus or proof that a PDF is safe. */
export class DocumentFilePolicy {
 static readonly max=10*1024*1024;
 static valid(name:string,mime:string,bytes:Uint8Array){
  if(bytes.length<8||bytes.length>this.max)return false;
  const ext=name.split('.').pop()?.toLowerCase();
  if(ext==='pdf'&&mime==='application/pdf')return [37,80,68,70,45].every((v,i)=>bytes[i]===v);
  if(ext==='png'&&mime==='image/png')return [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  if((ext==='jpg'||ext==='jpeg')&&mime==='image/jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217;
  return false;
 }
}
