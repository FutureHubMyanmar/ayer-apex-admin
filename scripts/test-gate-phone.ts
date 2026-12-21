import test from "node:test";
import assert from "node:assert/strict";
import {createSocket} from "node:dgram";
import {once} from "node:events";
import {setTimeout as delay} from "node:timers/promises";
import {RTCPeerConnection, MediaStreamTrack, RtpHeader, RtpPacket, usePCMU, useH264, useOPUS, useG722, usePCMA} from "werift";
import {gateMedia,mediaInfo} from "../src/lib/server/gate-media";
import {GatePhone, phoneSettings} from "../src/lib/server/gate-phone";
const sip=require("sip");

test("SIP endpoint comes from server settings and rejects invalid addresses", t=>{
  const previous=process.env;
  t.after(()=>{process.env=previous;});
  process.env={...previous, INTERCOM_3CX_SIP_ENABLED:"1", INTERCOM_3CX_GATE_EXTENSION:"610",
    INTERCOM_3CX_BROWSER_EXTENSION:"630", INTERCOM_3CX_SIP_AUTH_ID:"630", INTERCOM_3CX_SIP_PASSWORD:"test",
    INTERCOM_3CX_SIP_IP:"192.0.2.42", INTERCOM_3CX_SIP_PORT:"5092", INTERCOM_3CX_SIP_DOMAIN:"pbx.example.test"};
  process.env.INTERCOM_3CX_ADDITIONAL_GATE_EXTENSIONS="620, 101,610,101";
  assert.deepEqual(phoneSettings()?.additionalGates,["620","101"]);
  process.env.INTERCOM_3CX_ADDITIONAL_GATE_EXTENSIONS="*";
  assert.equal(phoneSettings(),undefined);
  delete process.env.INTERCOM_3CX_ADDITIONAL_GATE_EXTENSIONS;
  assert.equal(phoneSettings()?.host,"192.0.2.42");
  assert.equal(phoneSettings()?.port,5092);
  assert.equal(phoneSettings()?.domain,"pbx.example.test");
  assert.equal(phoneSettings()?.extension,"630");
  for(const value of ["610","", "640x", "12345678901"]){
    process.env.INTERCOM_3CX_BROWSER_EXTENSION=value;
    assert.equal(phoneSettings(),undefined);
  }
  process.env.INTERCOM_3CX_BROWSER_EXTENSION="640";
  process.env.INTERCOM_3CX_SIP_AUTH_ID="640";
  assert.equal(phoneSettings()?.extension,"640");
  assert.equal(phoneSettings()?.user,"640");
  delete process.env.INTERCOM_3CX_SIP_DOMAIN;
  assert.equal(phoneSettings()?.domain,"192.0.2.42");
  for(const port of ["","0","65536","5e3","5060abc"]){
    process.env.INTERCOM_3CX_SIP_PORT=port;
    assert.equal(phoneSettings(),undefined);
  }
  process.env.INTERCOM_3CX_SIP_PORT="5092";
  process.env.INTERCOM_3CX_SIP_IP="999.0.0.1";
  assert.equal(phoneSettings(),undefined);
});

test("show offered media addresses separately from the trusted relay",()=>{
  const sdp="v=0\r\nc=IN IP4 192.0.2.1\r\nm=audio 9010 RTP/AVP 8\r\nc=IN IP4 192.0.2.2\r\nm=video 9012 RTP/AVP 102\r\n";
  assert.deepEqual(mediaInfo(sdp,"192.0.2.3"),{audio:"192.0.2.2",video:"192.0.2.1",trusted:"192.0.2.3"});
  assert.equal(mediaInfo("m=audio 9010 RTP/AVP 8","127.0.0.1").audio,"Missing address");
});

test("rejects unexpected RTP peers, unsupported transport and mismatched codecs separately",async()=>{
  const offer="v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 0\r\n";
  const answer=(ip:string,formats:string)=>gateMedia(offer,`v=0\r\nc=IN IP4 ${ip}\r\nm=audio 5000 ${formats}\r\n`,"127.0.0.1","127.0.0.1");
  await assert.rejects(answer("192.0.2.1","RTP/AVP 0"),/different audio IP.*192\.0\.2\.1.*127\.0\.0\.1/);
  await assert.rejects(answer("127.0.0.1","RTP/SAVP 0"),/transport/);
  await assert.rejects(answer("127.0.0.1","RTP/AVP 18"),/No shared audio codec/);
});

for(const [sipPt,webPt,codec] of [[0,0,"PCMU/8000"],[8,8,"PCMA/8000"],[9,9,"G722/8000"],[107,111,"opus/48000/2"]] as const)
test("loopback PBX: digest, gate-only ring, WebRTC "+codec+", BYE and unregister", {timeout:20000},async t=>{
  const host="127.0.0.1";
  const pbx=createSocket("udp4"), audio=createSocket("udp4"), video=createSocket("udp4");
  const advertised=sipPt===8 ? createSocket("udp4") : audio;
  for(const socket of new Set([pbx,audio,video,advertised])){
    socket.bind(0,host);
    await once(socket,"listening");
    t.after(()=>socket.close());
  }
  const phone=new GatePhone({host,port:pbx.address().port,gate:"620",additionalGates:["610","101"],extension:"640",
    user:"640",password:"test-only",domain:"example.test"},"test");
  const pc=new RTCPeerConnection({iceServers:[], iceAdditionalHostAddresses:[host], bundlePolicy:"max-bundle",
    codecs:{audio:[useOPUS({payloadType:111}),useG722(),usePCMU(),usePCMA()],video:[useH264()]}});
  t.after(async()=>{phone.stop();await pc.close();});
  let step=0;
  const read=async()=>{
    step++;
    try {return sip.parse((await once(pbx,"message",{signal:AbortSignal.timeout(2500)}))[0]);}
    catch {throw new Error("Missing SIP packet "+step+" "+JSON.stringify(phone.heartbeat()));}
  };
  const reg=await read();
  const send=(msg:unknown)=>pbx.send(Buffer.from(sip.stringify(msg)),reg.headers.via[0].port,host);
  const challenge=sip.makeResponse(reg,401,"Unauthorized");
  challenge.headers["www-authenticate"]=[{scheme:"Digest",realm:'"pbx"',nonce:'"example"',qop:'"auth"',algorithm:"MD5"}];
  send(challenge);
  const signed=await read();
  assert.equal(signed.headers.authorization[0].username,'"640"');
  send(sip.makeResponse(signed,200,"OK"));
  const caller=sipPt===8?"101":sipPt===9?"620":"610";
  const gate="sip:"+caller+"@example.test";
  const invite={method:"INVITE",uri:"sip:640@example.test",headers:{via:reg.headers.via,
    from:{uri:"sip:619@example.test",params:{tag:"remote"}},to:{uri:"sip:640@example.test"},
    contact:[{uri:gate}],"call-id":"inbound",cseq:{method:"INVITE",seq:1},"content-type":"application/sdp"},
    content:["v=0","c=IN IP4 "+host,"m=audio "+advertised.address().port+" RTP/AVP "+sipPt,`a=rtpmap:${sipPt} ${codec}`,
      "m=video "+video.address().port+" RTP/AVP 102","a=rtpmap:102 H264/90000",""].join("\r\n")};
  send(invite);
  assert.equal((await read()).status,403);
  invite.headers.from.uri=gate;
  const fullOffer=invite.content;
  if(caller==="620") invite.content=fullOffer.split("m=video")[0];
  send(invite);
  assert.equal((await read()).status,180);
  assert.equal(phone.heartbeat().phase,"ringing");
  assert.equal(phone.heartbeat().caller,caller);
  assert.deepEqual(phone.heartbeat().addresses,{audio:host,video:caller==="620"?"Not offered":host,trusted:host});
  const mic=new MediaStreamTrack({kind:"audio"});
  pc.addTransceiver(mic,{direction:"sendrecv"});
  pc.addTransceiver("video",{direction:"recvonly"});
  let downlink=false, videoRtp=false;
  pc.onTrack.subscribe(track=>track.onReceiveRtp.subscribe(()=>{
    if(track.kind==="audio") downlink=true;
    if(track.kind==="video") videoRtp=true;
  }));
  const offer=await pc.createOffer();
  await pc.setLocalDescription(offer);
  const ok=read();
  const firstVideo=once(video,"message",{signal:AbortSignal.timeout(12000)});
  const sdp=await phone.answer(phone.heartbeat().callId!,offer.sdp);
  let response=await ok;
  assert.equal(response.status,200);
  const ack=(seq:number)=>send({...invite,method:"ACK",headers:{...invite.headers,to:response.headers.to,cseq:{seq,method:"ACK"}}});
  ack(1);
  if(caller==="620"){
    assert.doesNotMatch(response.content,/m=video/);
    assert.match(phone.heartbeat().stats!.videoIssue,/Audio-only/);
    const update={...invite,content:fullOffer,headers:{...invite.headers,to:response.headers.to,cseq:{seq:2,method:"INVITE"}}};
    send({...update,content:fullOffer.replace("a=rtpmap:102","c=IN IP4 192.0.2.1\r\na=rtpmap:102")});
    assert.equal((await read()).status,488);
    update.headers.cseq.seq=3;
    send(update);
    response=await read();
    assert.equal(response.status,200);
    assert.equal(phone.heartbeat().stats!.videoIssue,"");
    assert.equal(phone.heartbeat().addresses?.video,host);
    ack(3);
  }
  const [probe,source]=await firstVideo;
  assert.equal(probe.length,12);
  assert.equal(probe[0],0x80);
  assert.equal(probe[1],127);
  assert.equal(phone.heartbeat().stats?.advertisedIP,host);
  assert.ok(phone.heartbeat().stats!.videoProbes>0);
  assert.equal(phone.heartbeat().stats?.videoSendErrors,0);
  assert.equal(source.port,phone.heartbeat().stats?.localVideoPort);
  await pc.setRemoteDescription({type:"answer",sdp:sdp!});
  for(let i=0;i<60 && pc.connectionState!=="connected";i++) await delay(100);
  assert.equal(pc.connectionState,"connected");
  const port=Number(response.content.match(/m=audio (\d+)/)[1]);
  const videoPort=Number(response.content.match(/m=video (\d+)/)[1]);
  let uplink=false;
  audio.on("message",buf=>{const p=RtpPacket.deSerialize(buf);if(p.payload.length===160 && p.header.payloadType===sipPt) uplink=true;});
  for(let n=0;n<60 && !(uplink && downlink && videoRtp);n++){
    const packet=new RtpPacket(new RtpHeader({payloadType:sipPt,sequenceNumber:n,timestamp:160*n,ssrc:123}),Buffer.alloc(160,255));
    audio.send(packet.serialize(),port,host);
    packet.header.payloadType=webPt;
    const frame=new RtpPacket(new RtpHeader({payloadType:102,sequenceNumber:n,timestamp:3000*n,ssrc:456,marker:true}),Buffer.from([0x65,0x88,0x84]));
    video.send(frame.serialize(),videoPort,host);
    mic.writeRtp(packet);
    await delay(25);
  }
  assert.ok(uplink && downlink,`uplink=${uplink}, downlink=${downlink}`);
  assert.ok(videoRtp,"browser received video RTP");
  const stats=phone.heartbeat().stats!;
  assert.equal(stats.connection,"connected");
  assert.ok(stats.audioIn && stats.audioOut && stats.videoIn && stats.videoOut);
  phone.hangup();
  assert.equal((await read()).method,"BYE");
  phone.stop();
  const end=await read();
  assert.equal(Number(end.headers.expires),0);
  send(sip.makeResponse(end,200,"OK"));
  await delay(30);
  assert.equal(phone.heartbeat().state,"closed");
});
