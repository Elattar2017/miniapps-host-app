import {createAttachmentHandler} from '../src/helpers/attachments';

it('keeps the URI private, reports progress, retries with fresh authorization and aborts transport',async()=>{
  const original=globalThis.XMLHttpRequest;
  const xhr={
    open:jest.fn(),send:jest.fn(),abort:jest.fn(),setRequestHeader:jest.fn(),
    upload:{onprogress:jest.fn()},onload:jest.fn(),onloadend:jest.fn(),
    status:201,responseText:'{"attachmentId":"att_document"}',
  };
  globalThis.XMLHttpRequest=jest.fn(()=>xhr) as unknown as typeof XMLHttpRequest;
  try {
    const controller=new AbortController();
    const authorize=jest.fn(async()=>({url:'https://example.invalid/upload',token:'sample'}));
    const handler=createAttachmentHandler({
      pick:async()=>({size:12,type:'application/pdf',uri:'file:///local/private.pdf'}),authorize,
    });
    const selected=await handler.pick({tenantId:'t',moduleId:'m',screenId:'s',fieldId:'f',
      accept:['application/pdf'],maxSize:20,signal:controller.signal});
    expect(JSON.stringify(selected)).not.toContain('private');
    const onProgress=jest.fn();
    const upload=()=>selected!.upload({signal:controller.signal,onProgress});
    const failed=upload();
    await Promise.resolve();
    xhr.status=503;
    xhr.onload();
    xhr.onloadend();
    await expect(failed).rejects.toThrow();
    const done=upload();
    await Promise.resolve();
    xhr.status=201;
    xhr.upload.onprogress({loaded:3,total:12,lengthComputable:true});
    xhr.onload();
    xhr.onloadend();
    await expect(done).resolves.toBe('att_document');
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(xhr.open).toHaveBeenCalledWith('POST','https://example.invalid/upload');
    expect(onProgress).toHaveBeenCalledWith(0.25);
    const cancelled=upload();
    await Promise.resolve();
    controller.abort();
    await expect(cancelled).rejects.toThrow();
    expect(xhr.abort).toHaveBeenCalledTimes(1);
  } finally {
    globalThis.XMLHttpRequest=original;
  }
});
