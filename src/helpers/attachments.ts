import type {AttachmentHandler,AttachmentRequest} from '@attar/enterprise-module-sdk';

type DeviceFile={uri:string;size:number;type:string;release?():void};
type Operator={
  pick(request:AttachmentRequest):Promise<DeviceFile|null>;
  authorize(request:AttachmentRequest):Promise<{url:string;token:string}>;
};

// Only trusted host code selects the endpoint and obtains a scoped upload token.
// The device URI stays inside this closure, including during a retry.
export function createAttachmentHandler(operator:Operator):AttachmentHandler {
  return {
    async pick(request) {
      const selected=await operator.pick(request);
      if(!selected) return null;
      const {type,size}=selected;
      return {type,size,release:()=>selected.release?.(),
        async upload({signal,onProgress}) {
          const {url,token}=await operator.authorize({...request,signal});
          if(signal.aborted || !token || !/^https:\/\/[^/\s]+\//i.test(url)) throw Error('Unavailable');
          return new Promise<string>((resolve,reject)=>{
            const xhr=new XMLHttpRequest();
            const abort=()=>{xhr.abort();reject(Error('Cancelled'));};
            const fail=()=>reject(Error('Upload failed'));
            const body=new FormData();
            body.append('file',{uri:selected.uri,type,name:'attachment.'+type.split('/')[1]});
            xhr.open('POST',url);
            xhr.timeout=60000;
            xhr.setRequestHeader('Authorization','Bearer '+token);
            xhr.upload.onprogress=event=>{
              if(event.lengthComputable && event.total>0) onProgress(event.loaded/event.total);
            };
            xhr.onerror=xhr.ontimeout=xhr.onabort=fail;
            xhr.onload=()=>{
              if(xhr.status<200 || xhr.status>=300) return fail();
              try {resolve(JSON.parse(xhr.responseText).attachmentId)} catch {fail()}
            };
            xhr.onloadend=()=>signal.removeEventListener('abort',abort);
            signal.addEventListener('abort',abort);
            try {xhr.send(body)} catch {signal.removeEventListener('abort',abort);fail()}
          });
        },
      };
    },
  };
}
