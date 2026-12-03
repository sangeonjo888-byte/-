export type TranslationTask={base:string;locale:string;text:string};
type Send=(task:TranslationTask)=>Promise<string>;
const retryable=new Set(['TRANSLATION_BUSY','TRANSLATION_UNAVAILABLE','REQUEST_TIMEOUT','NETWORK_ERROR','RATE_LIMITED','HTTP_502','HTTP_503','HTTP_504']);

/** 문구별 실패를 격리하고 일시 오류만 제한된 횟수로 재시도합니다. */
export class TranslationQueue {
  private pending=new Map<string,TranslationTask>();
  private active=new Set<string>();
  private completed=new Set<string>();
  private failed=new Map<string,TranslationTask>();
  private disposed=false;
  private running=false;
  private scope:{base:string;locale:string}|null=null;
  constructor(private send:Send,private receive:(key:string,text:string)=>void,
    private status:(busy:boolean,error:boolean)=>void,
    private pause:(ms:number)=>Promise<void>=ms=>new Promise(resolve=>setTimeout(resolve,ms))){}
  enqueue(key:string,task:TranslationTask){
    if(this.disposed||!this.matches(task)||this.completed.has(key)||this.active.has(key)||this.pending.has(key)||this.failed.has(key))return;
    this.pending.set(key,task);void this.pump();
  }
  retry(){for(const [key,task] of this.failed)this.pending.set(key,task);this.failed.clear();void this.pump();}
  focus(base:string,locale:string){
    this.scope={base,locale};
    for(const [key,task] of this.pending)if(!this.matches(task))this.pending.delete(key);
    for(const [key,task] of this.failed)if(!this.matches(task))this.failed.delete(key);
    if(!this.disposed)this.status(this.running,this.failed.size>0);
  }
  private matches(task:TranslationTask){return !this.scope||(task.base===this.scope.base&&task.locale===this.scope.locale);}
  dispose(){this.disposed=true;this.pending.clear();}
  private async pump(){
    if(this.running||this.disposed)return;
    this.running=true;this.status(true,this.failed.size>0);
    try{
      while(this.pending.size&&!this.disposed){
        const [key,task]=this.pending.entries().next().value!;
        this.pending.delete(key);this.active.add(key);
        try{
          let result='';
          for(let attempt=0;attempt<3;attempt++){
            try{
              result=await this.send(task);
              if(typeof result!=='string'||!result.trim())throw Object.assign(new Error('Empty translation'),{code:'TRANSLATION_UNAVAILABLE'});
              break;
            }catch(error){
              if(attempt===2||!retryable.has((error as {code?:string}).code||''))throw error;
              const limited=(error as {code?:string}).code==='RATE_LIMITED';
              await this.pause((limited?30000:500)*2**attempt);
              if(this.disposed)return;
              if(!this.matches(task))throw error;
            }
          }
          if(!this.disposed){this.completed.add(key);this.receive(key,result);}
        }catch{if(!this.disposed&&this.matches(task))this.failed.set(key,task);}
        finally{this.active.delete(key);}
        if(!this.disposed)this.status(true,this.failed.size>0);
        // 캐시가 즉시 응답해도 공용 API의 분당 요청 제한을 소진하지 않습니다.
        if(this.pending.size&&!this.disposed)await this.pause(1100);
      }
    }finally{this.running=false;if(!this.disposed)this.status(false,this.failed.size>0);}
  }
}
