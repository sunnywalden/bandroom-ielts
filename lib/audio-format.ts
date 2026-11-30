// Pure audio container sniffing — extracted byte-for-byte from the IELTS
// /api/audio route so the workplace recording route can reuse the exact same
// validation without touching the proven IELTS path.
export function audioFormat(type: string, bytes: Uint8Array) {
  if(bytes.length<32)return false;
  const ascii=(start:number,length:number)=>new TextDecoder().decode(bytes.subarray(start,start+length));
  const head=ascii(0,Math.min(bytes.length,65536));
  switch(type){
    case "audio/webm":return bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3
      && head.includes("webm")&&/A_(OPUS|VORBIS|AAC|PCM)/.test(head);
    case "audio/ogg":return head.startsWith("OggS")&&/OpusHead|vorbis|Speex   |FLAC/.test(head);
    case "audio/mp4":return ascii(4,4)==="ftyp"&&(head.includes("soun")||ascii(Math.max(0,bytes.length-65536),65536).includes("soun"));
    case "audio/wav":case "audio/x-wav":return head.startsWith("RIFF")&&ascii(8,4)==="WAVE"&&head.includes("fmt ")&&head.includes("data");
    default:return false;
  }
}
