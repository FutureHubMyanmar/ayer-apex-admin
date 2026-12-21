import { sipEndpoint } from "./threecx-endpoint";
import { createSocket } from "node:dgram";
import { randomUUID } from "node:crypto";
import { isIPv4 } from "node:net";
import { gateMedia, mediaInfo } from "./gate-media";

// The SIP package supplies the wire codec and Digest client. Use a connected UDP
// socket so all traffic, including in-dialog requests, stays on the configured PBX.
type Message = { method?:string; status?:number; uri?:string; headers:Record<string,any>; content?:string };
const sip: {
  parse(data:Buffer): Message | undefined;
  parseUri(uri:string): {user:string};
  stringify(message:Message): string;
  makeResponse(message:Message, code:number, reason:string): Message;
} = require("sip");
const digest: {signRequest(ctx:object, request:Message, response:Message, credentials:object):void} = require("sip/digest");
type Media = Awaited<ReturnType<typeof gateMedia>>;
type Call = { id:string; caller:string; invite:Message; tag:string; phase:"ringing"|"answering"|"active"; media?:Media; deadline:number };
type Settings = {host:string; mediaHost?:string; port:number; domain:string; gate:string; additionalGates?:string[]; extension:string; user:string; password:string};

export function phoneConfiguration(): {settings:Settings} | {error:string} {
  const env=process.env;
  const user=env.INTERCOM_3CX_SIP_AUTH_ID, password=env.INTERCOM_3CX_SIP_PASSWORD;
  const invalid = (key:string) => ({error:`Check INTERCOM_3CX_${key} in the server .env and restart Sky Haven.`});
  if(env.INTERCOM_3CX_SIP_ENABLED!=="1") return invalid("SIP_ENABLED");
  if(!user) return invalid("SIP_AUTH_ID");
  if(!password) return invalid("SIP_PASSWORD");
  const endpoint=sipEndpoint(env.INTERCOM_3CX_BROWSER_EXTENSION?.trim());
  if("error" in endpoint) return endpoint;
  return {settings:{...endpoint.settings,user,password}};
}

export function phoneSettings(): Settings | undefined {
  const result=phoneConfiguration();
  return "settings" in result ? result.settings : undefined;
}

export class GatePhone {
  private socket = createSocket("udp4");
  private regId = randomUUID();
  private regTag = randomUUID();
  private seq = 0;
  private address = "";
  private port = 0;
  private state: "connecting"|"ready"|"failed"|"closed" = "connecting";
  private error = "";
  private call?:Call;
  private registerTimer?:NodeJS.Timeout;
  private lease?:NodeJS.Timeout;
  private keepAlive?:NodeJS.Timeout;
  private answerTimer?:NodeJS.Timeout;
  private registered = false;
  private lastFinal?:{id:string; until:number; reply:Message};
  private stopping = false;
  get finished(){return this.state==="closed" || this.state==="failed";}

  constructor(private config:Settings, readonly owner:string) {
    this.socket.on("error",()=>this.fail("Cannot reach the 3CX SIP server."));
    this.socket.on("message",data=>{
      if (data.length>32768 || this.state==="closed") return;
      try {
        const msg=sip.parse(data);
        if (msg?.headers?.cseq && msg.headers.via?.length) this.receive(msg);
      } catch { /* Ignore malformed UDP messages without logging credentials. */ }
    });
    this.socket.connect(config.port,config.host,()=>{
      if(this.stopping) return;
      const local=this.socket.address();
      this.address=local.address;
      this.port=local.port;
      this.register();
    });
    this.heartbeat();
  }

  heartbeat(){
    clearTimeout(this.lease);
    if(!this.stopping) this.lease=setTimeout(()=>this.stop(),30000);
    if(this.call && this.call.deadline<Date.now()) this.hangup();
    const media=this.call?.media;
    return {state:this.state,error:this.error,phase:this.call?.phase,callId:this.call?.id,
      caller:this.call?.caller,allowedGates:this.allowedGates,
      addresses:this.call && mediaInfo(this.call.invite.content!,this.config.mediaHost??this.config.host),
      stats:media && {...media.stats,connection:media.pc.connectionState}};
  }

  private get allowedGates(){return [this.config.gate,...(this.config.additionalGates??[])];}
  private get contact(){return [{uri:`sip:${this.config.extension}@${this.address}:${this.port}`}];}
  private via(){
    return [{version:"2.0",protocol:"UDP",host:this.address,port:this.port,params:{branch:"z9hG4bK"+randomUUID(),rport:null}}];
  }
  private send(message:Message){
    this.socket.send(Buffer.from(sip.stringify(message),"latin1"));
  }
  private register(challenge?:Message){
    const {domain,extension,user,password}=this.config;
    const uri=`sip:${extension}@${domain}`;
    const request:Message={method:"REGISTER",uri:"sip:"+domain,headers:{
      via:this.via(), from:{uri,params:{tag:this.regTag}}, to:{uri}, "call-id":this.regId,
      cseq:{seq:++this.seq,method:"REGISTER"}, contact:this.contact, expires:this.stopping?0:120,
      "max-forwards":70, "user-agent":"Sky Haven",
    }};
    if(challenge) digest.signRequest({},request,challenge,{user,password});
    const transmit=(attempt:number)=>{
      this.send(request);
      this.registerTimer=setTimeout(()=>{
        if(attempt<3) transmit(attempt+1);
        else this.fail("No response from 3CX on UDP 5060.");
      },500*2**attempt);
    };
    transmit(0);
  }

  private receive(msg:Message){
    const h=msg.headers, id=h["call-id"];
    if(msg.status){
      if(id!==this.regId || h.cseq.seq!==this.seq || msg.status<200) return;
      clearTimeout(this.registerTimer);
      if((msg.status===401 || msg.status===407) && !this.challenged){
        const {received,rport}=h.via[0].params;
        if(isIPv4(received) && +rport>0 && +rport<=65535){this.address=received; this.port=+rport;}
        this.challenged=true;
        try {this.register(msg);} catch {this.fail("Unsupported 3CX authentication challenge.");}
        return;
      }
      if(this.stopping) return this.close();
      if(msg.status===403){
        const stage=this.challenged?"after the authentication challenge":"before an authentication challenge";
        return this.fail(`SIP 403 · REGISTER ${this.config.extension} at ${this.config.host}:${this.config.port} was refused ${stage} (${new Date().toISOString()}). Check the 3CX activity log.`);
      }
      if(msg.status!==200) return this.fail("3CX registration rejected (SIP "+msg.status+").");
      this.registered=true;
      this.state="ready";
      this.challenged=false;
      const ttl=Number(h.contact?.find((c:{uri:string})=>c.uri===this.contact[0].uri)?.params?.expires ?? h.expires);
      this.registerTimer=setTimeout(()=>this.register(),Math.min(90,Math.max(5,(ttl||120)*0.75))*1000);
      this.keepAlive ??= setInterval(()=>this.socket.send(Buffer.from("\r\n\r\n")),15000);
      return;
    }
    if(this.stopping || !id) return;
    const reply=(code:number,reason:string)=>this.send(sip.makeResponse(msg,code,reason));
    const call=this.call;
    const same=call && call.invite.headers["call-id"]===id && h.from.params.tag===call.invite.headers.from.params.tag;
    if(msg.method==="OPTIONS") return reply(200,"OK");
    if(msg.method==="ACK"){
      if(same && h.to.params.tag===call.tag && h.cseq.seq===call.invite.headers.cseq.seq) clearTimeout(this.answerTimer);
      return;
    }
    if(msg.method==="INVITE"){
      if(this.lastFinal && this.lastFinal.id===id && this.lastFinal.until>Date.now()) return this.send(this.lastFinal.reply);
      if(same && h.cseq.seq===call.invite.headers.cseq.seq) {
        return this.respond(call,call.media?200:180,call.media?"OK":"Ringing");
      }
      if(same && call.media && h.to.params.tag===call.tag && h.cseq.seq>call.invite.headers.cseq.seq){
        if(!msg.content || !h.contact?.[0]?.uri || sip.parseUri(h.from.uri).user!==call.caller)
          return reply(488,"Not Acceptable Here");
        try {
          if(!call.media.addVideo(msg.content)) return reply(488,"Not Acceptable Here");
        } catch {
          return reply(488,"Not Acceptable Here");
        }
        call.invite=msg;
        this.sendAnswer(call,500);
        call.media.startVideo();
        return;
      }
      if(call) return reply(486,"Busy Here");
      const caller=sip.parseUri(h.from.uri).user;
      if(!this.registered || !caller || !this.allowedGates.includes(caller) ||
          sip.parseUri(msg.uri!).user!==this.config.extension) return reply(403,"Forbidden");
      if(!msg.content || !h.contact?.[0]?.uri) return reply(488,"Not Acceptable Here");
      this.call={id:randomUUID(),caller,invite:msg,tag:randomUUID(),phase:"ringing",deadline:Date.now()+45000};
      return this.respond(this.call,180,"Ringing");
    }
    if(!same) return reply(481,"Call Does Not Exist");
    if(msg.method==="CANCEL" && !call.media){
      reply(200,"OK");
      this.respond(call,487,"Request Terminated");
      this.release();
    } else if(msg.method==="BYE" && h.to.params.tag===call.tag){
      reply(200,"OK");
      this.release();
    } else reply(405,"Method Not Allowed");
  }
  private challenged=false;

  private respond(call:Call,code:number,reason:string){
    const reply=sip.makeResponse(call.invite,code,reason);
    reply.headers.to={...reply.headers.to,params:{tag:call.tag}};
    reply.headers.contact=this.contact;
    reply.headers["record-route"]=call.invite.headers["record-route"];
    if(code===200 && call.media){
      reply.content=call.media.sip;
      reply.headers["content-type"]="application/sdp";
    }
    if(code>=400) this.lastFinal={id:reply.headers["call-id"],until:Date.now()+32000,reply};
    this.send(reply);
  }

  private sendAnswer(call:Call,delay:number){
    clearTimeout(this.answerTimer);
    this.respond(call,200,"OK");
    this.answerTimer=setTimeout(()=>{
      if(delay>=8000) this.hangup();
      else this.sendAnswer(call,delay*2);
    },delay);
  }

  async answer(id:string,offer:string){
    const call=this.call;
    if(!call || call.id!==id || call.phase!=="ringing") return;
    call.phase="answering";
    try {
      const media=await gateMedia(offer,call.invite.content!,this.config.mediaHost ?? this.config.host,this.address);
      if(this.call!==call){media.close();return;}
      call.media=media;
      call.phase="active";
      call.deadline=Date.now()+15*60000;
      media.pc.connectionStateChange.subscribe(state=>{
        if((state==="failed" || state==="closed") && this.call===call) this.hangup();
      });
      this.sendAnswer(call,500);
      media.startVideo();
      return media.sdp;
    } catch (error) {
      if(this.call===call){this.respond(call,488,"Not Acceptable Here");this.release();}
      throw error;
    }
  }

  hangup(){
    const call=this.call;
    if(!call) return;
    if(!call.media) this.respond(call,486,"Busy Here");
    else {
      const h=call.invite.headers;
      this.send({method:"BYE",uri:h.contact[0].uri,headers:{
        via:this.via(), from:{...h.to,params:{tag:call.tag}}, to:h.from, "call-id":h["call-id"],
        cseq:{seq:1,method:"BYE"}, route:h["record-route"], "max-forwards":70,
      }});
    }
    this.release();
  }
  private release(){
    clearTimeout(this.answerTimer);
    const old=this.call;
    this.call=undefined;
    old?.media?.close();
  }
  private fail(reason:string){
    this.error=reason;
    this.close();
  }
  stop(){
    if(this.stopping) return;
    this.hangup();
    this.stopping=true;
    clearTimeout(this.registerTimer);
    if(this.registered){this.challenged=false;this.register();}
    else this.close();
  }
  private close(){
    this.stopping=true;
    this.state=this.error?"failed":"closed";
    clearTimeout(this.registerTimer);
    clearTimeout(this.lease);
    clearInterval(this.keepAlive);
    this.release();
    try {this.socket.close();} catch { /* already closed */ }
  }
}
