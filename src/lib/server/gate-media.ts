import { createSocket, type Socket } from "node:dgram";
import { randomInt } from "node:crypto";
import { isIP } from "node:net";
import { MediaStreamTrack, RTCPeerConnection, RtpPacket, useH264 as h264, usePCMA as pcma, usePCMU as pcmu, useG722 as g722, useOPUS as opus } from "werift";

export class GateMediaError extends Error {}

// Audio/video sections can override the session-wide connection address.
function address(section:string) {
  return /^c=IN[ \t]+IP[46][ \t]+(\S+)/im.exec(section)?.[1];
}

export function mediaInfo(sdp:string, trusted:string) {
  const [session,...sections]=sdp.split(/^m=/m);
  function describe(kind:string){
    const section=sections.find(s=>s.startsWith(kind+" ") && !s.startsWith(kind+" 0 "));
    if(!section) return "Not offered";
    const ip=address(section)??address(session);
    if(!ip) return "Missing address";
    return isIP(ip)?ip:"Invalid IP";
  }
  return {audio:describe("audio"),video:describe("video"),trusted};
}

const codecs = {"PCMU/8000":pcmu, "PCMA/8000":pcma, "G722/8000":g722, "OPUS/48000/2":opus};
type Codec = keyof typeof codecs;
const standard:Record<string,string> = {"0":"PCMU/8000","8":"PCMA/8000","9":"G722/8000"};

function audioFormats(section:string) {
  const mappings = new Map<string,string>();
  for(const [,pt,name] of section.matchAll(/^a=rtpmap:(\d+)\s+([\w.-]+\/\d+(?:\/\d+)?)/gim)){
    mappings.set(pt,name.toUpperCase().replace(/\/8000\/1$/,"/8000"));
  }
  return section.split(/\r?\n/)[0].trim().split(/\s+/).slice(3)
    .filter(pt=>/^\d{1,3}$/.test(pt) && Number(pt)<=127)
    .map(pt=>({pt:Number(pt), name:mappings.get(pt) ?? standard[pt] ?? "PT"+pt}));
}

// Accept only PBX-anchored media. Never dial an arbitrary SDP destination.
function streams(sdp: string, peer: string, offer:string) {
  const [session,...sections] = sdp.split(/^m=/m);
  const direction=(s:string)=>/^a=(sendonly|recvonly|inactive|sendrecv)\s*$/im.exec(s)?.[1].toLowerCase();
  const browser = offer.split(/^m=/m).find(s=>s.startsWith("audio "));
  if(!browser) throw new GateMediaError("Browser did not offer microphone audio.");
  const supported = audioFormats(browser);
  let reason = "The SIP call has no audio offer.";
  const lines=sections.map(section => {
    const [kind, port, protocol, ...formats] = section.split(/\r?\n/)[0].trim().split(/\s+/);
    const reject = `m=${kind} 0 ${protocol} ${formats[0]}`;
    const source = address(section) ?? address(session);
    const flow=direction(section)??direction(session)??"sendrecv";
    const active = Number.isInteger(+port) && +port >= 1024 && +port <= 65535 && flow!=="inactive";
    if(kind==="audio"){
      const offered=audioFormats(section);
      const match=offered.find(f=>Object.hasOwn(codecs,f.name) && supported.some(b=>b.name===f.name));
      if(!active) reason="The SIP audio port is disabled or invalid.";
      else if(protocol!=="RTP/AVP") reason="The SIP audio transport is unsupported. This receiver requires RTP/AVP.";
      else if(source!==peer) reason=`3CX offered a different audio IP (${mediaInfo(sdp,peer).audio}). Trusted relay: ${peer}. Check PBX Delivers Audio.`;
      else if(!match) reason="No shared audio codec. SIP offered "+(offered.slice(0,8).map(f=>f.name).join(", ")||"none")+".";
      else return {kind,port:+port,reject,payload:match.pt,codec:match.name as Codec,
        browserPt:supported.find(b=>b.name===match.name)!.pt};
    }
    const payload = formats.find(pt => {
      return kind === "video" && /a=rtpmap:\d+ H264\/90000/i.test(offer) && /^\d{1,3}$/.test(pt) && Number(pt) <= 127 &&
        new RegExp("^a=rtpmap:"+pt+" H264/90000\\s*$","im").test(section) &&
        !new RegExp("^a=fmtp:"+pt+" .*packetization-mode=2","im").test(section);
    });
    const videoIssue = kind!=="video" ? undefined : !active ? "Video disabled by caller" :
      flow==="recvonly" ? "3CX offered receive-only video. The caller must send video." :
      source!==peer ? "Video IP differs from trusted relay" : protocol!=="RTP/AVP" ? "Unsupported video transport" :
      !payload ? "No common H.264 codec" : undefined;
    const mux=/^a=rtcp-mux\s*$/im.test(section);
    const control=Number(/^a=rtcp:(\d+)/im.exec(section)?.[1]??(+port+1));
    return {kind, port:+port, reject, payload:!videoIssue && payload ? Number(payload) : null,videoIssue,mux,control};
  });
  const audio=lines.find(s=>s.codec);
  if(!audio?.codec) throw new GateMediaError(reason);
  return {lines,audio,codec:audio.codec};
}

export async function gateMedia(offer: string, invite: string, peer: string, publicIP: string) {
  const {lines,audio,codec} = streams(invite,peer,offer);
  const video = lines.find(s=>s.kind==="video" && s.payload!==null);
  const stats={audioIn:0,audioOut:0,videoIn:0,videoOut:0,codec,
    videoPort:video?.port, localVideoPort:0, advertisedIP:publicIP, videoProbes:0, videoSendErrors:0,
    videoUdp:0, videoWrongPeer:0, videoWrongPayload:0,
    expectedPayload:video?.payload, receivedPayload:undefined as number|undefined,
    videoIssue:video?"":lines.find(s=>s.kind==="video")?.videoIssue??"Audio-only call. 3CX has not offered video."};
  const pc = new RTCPeerConnection({
    iceServers:[], iceLite:true, iceUseIpv6:false, iceGatheringCompletion:"blocking",
    bundlePolicy:"max-bundle", iceAdditionalHostAddresses:["127.0.0.1"],
    codecs:{audio:[codecs[codec]({payloadType:audio.browserPt})],video:[h264()]},
  });
  const sockets: Socket[] = [];
  let keepalive:NodeJS.Timeout|undefined;
  let startVideo=()=>{};
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    clearInterval(keepalive);
    for (const socket of sockets) socket.close();
    void pc.close();
  };
  let stage="reading the browser WebRTC offer";
  try {
    const id = Date.now();
    const answer = ["v=0",`o=- ${id} ${id} IN IP4 ${publicIP}`,"s=Sky Haven",`c=IN IP4 ${publicIP}`,"t=0 0"];
    let uplink: ((packet:Buffer)=>void) | undefined;
    pc.onTrack.subscribe(track => {
      if (track.kind !== "audio") return;
      track.onReceiveRtp.subscribe(packet => {
        if (closed || !uplink || packet.header.payloadType !== audio.browserPt) return;
        const rtp = packet.clone();
        rtp.header.payloadType=audio.payload!;
        rtp.header.extension = false;
        rtp.header.extensions = [];
        uplink(rtp.serialize());
        stats.audioOut++;
      });
    });
    // ICE Lite waits for the authenticated browser's checks on the local network.
    await pc.setRemoteDescription({type:"offer",sdp:offer.replace(/^a=(?:candidate:.*|end-of-candidates)\r?\n/gm,"")});
    await pc.addIceCandidate(undefined);
    stage="opening RTP media sockets";
    // Reserve a browser sender for an audio-only INVITE. No video destination
    // is enabled until a matching in-dialog offer passes the same checks.
    const reserved=lines.length===1 && /^m=video [1-9]/m.test(offer) && /a=rtpmap:\d+ H264\/90000/i.test(offer)
      ? {kind:"video",port:0,payload:null,reject:"",mux:false,control:0} : undefined;
    const appendVideo=(pt:number,sdp:string,mux?:boolean)=>{
      answer.push(`m=video ${stats.localVideoPort} RTP/AVP ${pt}`,"a=rtpmap:"+pt+" H264/90000","a=recvonly");
      if(mux) answer.push("a=rtcp-mux");
      const mode=new RegExp("^a=fmtp:"+pt+" .*packetization-mode=1","im").test(sdp)?1:0;
      answer.push(`a=fmtp:${pt} packetization-mode=${mode}`);
    };
    for (const stream of reserved?[...lines,reserved]:lines) {
      if (stream !== audio && stream !== video && stream!==reserved) { answer.push(stream.reject); continue; }
      const isAudio = stream === audio;
      const track = new MediaStreamTrack({kind:isAudio?"audio":"video"});
      const sender=pc.addTrack(track);
      const socket = createSocket("udp4");
      await new Promise<void>((resolve,reject)=>{
        socket.once("error",reject);
        socket.bind(0,"0.0.0.0",()=>{socket.off("error",reject); resolve();});
      });
      sockets.push(socket);
      socket.on("error",close);
      // A NAT can translate the PBX's source port. Only learn from valid RTP
      // from the configured peer, and keep the first source for this stream.
      let sourcePort=0;
      const send=(data:Buffer)=>socket.send(data,sourcePort||stream.port,peer);
      if (isAudio) uplink = send;
      const receiverId=randomInt(1,0xffffffff);
      let videoSsrc=0, lastRequest=0;
      const requestKeyframe=()=>{
        if(closed || !videoSsrc || Date.now()-lastRequest<1500) return;
        lastRequest=Date.now();
        const pli=Buffer.from([0x81,206,0,2,0,0,0,0,0,0,0,0]);
        pli.writeUInt32BE(receiverId,4);
        pli.writeUInt32BE(videoSsrc,8);
        const rtcpPort=stream.mux ? sourcePort||stream.port : stream.control??stream.port+1;
        if(rtcpPort>=1024 && rtcpPort<=65535) socket.send(pli,rtcpPort,peer);
      };
      if(!isAudio) sender.onPictureLossIndication.subscribe(requestKeyframe);
      socket.on("message",(data,remote)=>{
        if(closed || !stream.port) return;
        if(!isAudio) stats.videoUdp++;
        if(remote.address!==peer || remote.port<1024 || (sourcePort && sourcePort!==remote.port)){
          if(!isAudio) stats.videoWrongPeer++;
          return;
        }
        if(data.length<=12 || data[0]>>6!==2 || (data[1]>=192 && data[1]<=223)) return;
        if((data[1]&127)!==stream.payload){
          if(!isAudio){stats.videoWrongPayload++; stats.receivedPayload=data[1]&127;}
          return;
        }
        try {
          const packet=RtpPacket.deSerialize(data);
          if(!packet.payload.length) return;
          sourcePort=remote.port;
          if(isAudio) stats.audioIn++; else stats.videoIn++;
          if(pc.connectionState!=="connected") return;
          if(isAudio) packet.header.payloadType=audio.browserPt!;
          else if(videoSsrc!==packet.header.ssrc){
            videoSsrc=packet.header.ssrc;
            requestKeyframe();
          }
          track.writeRtp(packet);
          if(!isAudio) stats.videoOut++;
        } catch { /* discard malformed RTP */ }
      });
      const pt = stream.payload;
      if(isAudio) {
        answer.push(`m=audio ${socket.address().port} RTP/AVP ${pt}`,`a=rtpmap:${pt} ${codec}`,"a=sendrecv");
      } else {
        stats.localVideoPort=socket.address().port;
        if(pt!=null) appendVideo(pt,invite,stream.mux);
        // A receive-only leg has no outgoing camera frames to maintain its NAT binding.
        // Start after SIP 200 OK, when the PBX can associate the endpoint with the call.
        const report = Buffer.from([0x80,201,0,1,0,0,0,0]);
        report.writeUInt32BE(receiverId,4);
        let sequence=randomInt(65536);
        const timestamp=randomInt(0x100000000);
        const refresh=()=>{
          if(closed) return;
          // RFC 6263 §4.6: use a non-empty UDP datagram even without a camera.
          // The SIP answer negotiates only one video payload type.
          const probe=stream.mux?report:Buffer.alloc(12);
          if(!stream.mux){
            probe[0]=0x80;
            probe[1]=stream.payload===127?126:127;
            probe.writeUInt16BE(sequence++ & 0xffff,2);
            probe.writeUInt32BE(timestamp,4);
            probe.writeUInt32BE(receiverId,8);
          }
          socket.send(probe,sourcePort||stream.port,peer,error=>{
            if(error) stats.videoSendErrors++;
            else stats.videoProbes++;
          });
        };
        startVideo=()=>{
          if(closed || keepalive || !stream.port) return;
          refresh();
          keepalive=setInterval(refresh,10000);
          pc.connectionStateChange.subscribe(state=>{if(state==="connected") refresh();});
        };
      }
    }
    stage="creating the browser WebRTC answer";
    await pc.setLocalDescription(await pc.createAnswer());
    const sdp = pc.localDescription!.sdp;
    if (closed) throw new GateMediaError("RTP socket closed during setup. Check the configured media relay.");
    if (!/^m=audio [1-9]/m.test(sdp)) throw new GateMediaError("WebRTC rejected audio codec "+codec+".");
    if(video && !/^m=video [1-9]/m.test(sdp)) stats.videoIssue="Browser rejected H.264 video.";
    const addVideo=(update:string)=>{
      if(closed || !reserved || reserved.port || !/^m=video [1-9]/m.test(sdp)) return false;
      const next=streams(update,peer,offer);
      const incoming=next.lines[1];
      if(next.lines.length!==2 || next.lines[0]!==next.audio || next.audio.port!==audio.port ||
        next.codec!==codec || next.audio.payload!==audio.payload || /^a=(sendonly|recvonly|inactive)\s*$/im.test(update.split(/^m=video/m)[0]) ||
        incoming.kind!=="video" || incoming.payload==null) {
        stats.videoIssue=incoming?.videoIssue || "3CX changed the audio route during the video upgrade.";
        return false;
      }
      Object.assign(reserved,incoming);
      stats.videoPort=incoming.port;
      stats.expectedPayload=incoming.payload;
      stats.videoIssue="";
      answer[1]=`o=- ${id} ${id+1} IN IP4 ${publicIP}`;
      appendVideo(incoming.payload,update,incoming.mux);
      return true;
    };
    return {sdp, get sip(){return answer.join("\r\n")+"\r\n";}, close, pc,stats,startVideo,addVideo};
  } catch (error) {
    close();
    if (error instanceof GateMediaError) throw error;
    throw new GateMediaError("Failed while "+stage+" ("+codec+").");
  }
}
