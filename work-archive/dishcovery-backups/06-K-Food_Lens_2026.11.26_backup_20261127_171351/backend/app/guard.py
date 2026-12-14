from collections import defaultdict, deque
import time
from uuid import uuid4
from starlette.responses import JSONResponse
from .config import settings

class RequestGuard:
    """멀티파트를 해석하기 전에 본문 크기를 제한합니다. 단일 서버 프로세스용 과도한 요청 방지 기능입니다."""
    def __init__(self,app):
        self.app=app
        self.hits=defaultdict(deque)

    async def __call__(self,scope,receive,send):
        if scope['type']!='http': return await self.app(scope,receive,send)
        async def reject(status,code,message):
            request_id=scope.get('state',{}).get('request_id',str(uuid4()))
            headers={'X-Request-ID':request_id}
            if status==429: headers['Retry-After']='60'
            await JSONResponse({'error_code':code,'message':message,'request_id':request_id},status_code=status,headers=headers)(scope,receive,send)
        if settings.rate_limit_enabled and scope['method'] not in ('GET','OPTIONS'):
            current=time.monotonic(); key=(scope.get('client',('local',))[0],scope['path'].startswith('/api/auth'))
            bucket=self.hits[key]
            while bucket and bucket[0]<current-60: bucket.popleft()
            if len(bucket)>=(20 if key[1] else 60): return await reject(429,'RATE_LIMITED','요청이 많습니다. 잠시 후 다시 시도해 주세요.')
            bucket.append(current)
            if len(self.hits)>10000: self.hits=defaultdict(deque,{k:v for k,v in self.hits.items() if v and v[-1]>current-60})
        if scope['method'] in ('POST','PUT','PATCH'):
            chunks=[]; size=0
            while True:
                message=await receive()
                if message['type']=='http.disconnect': return
                data=message.get('body',b''); size+=len(data)
                if size>12*1024*1024: return await reject(413,'REQUEST_TOO_LARGE','요청 전체는 12MB 이하여야 합니다.')
                chunks.append(data)
                if not message.get('more_body',False): break
            body=b''.join(chunks); sent=False
            async def replay():
                nonlocal sent
                if not sent:
                    sent=True; return {'type':'http.request','body':body,'more_body':False}
                return await receive()
            return await self.app(scope,replay,send)
        return await self.app(scope,receive,send)
