// Vom Supabase Cron mit eigenem Geheimnis aufgerufen. Keine Inhalte im Push.
import {createClient} from 'npm:@supabase/supabase-js@2'
import push from 'npm:web-push@3.6.7'

Deno.serve(async req=>{
 const secret=Deno.env.get('FAMILIO_CRON_SECRET')
 if(req.method!=='POST'||!secret||req.headers.get('x-familio-secret')!==secret)
  return new Response(null,{status:403})
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
 push.setVapidDetails(Deno.env.get('VAPID_SUBJECT'),Deno.env.get('VAPID_PUBLIC_KEY'),Deno.env.get('VAPID_PRIVATE_KEY'))
 const {data,error}=await db.rpc('familio_due')
 if(error)return new Response(null,{status:500})
 let failed=0
 for(const {subscription,birthday,board} of data){
  const endpoint=subscription.endpoint
  try{
   const url=new URL(endpoint)
   if(url.protocol!=='https:'||url.port||url.username||url.password||
      !['web.push.apple.com','fcm.googleapis.com','updates.push.services.mozilla.com'].includes(url.hostname))continue
   for(const [type,stamp] of [['birthday',birthday],['board',board]]){
    if(!stamp)continue
    await push.sendNotification(subscription,JSON.stringify({type}),{TTL:3600,timeout:8000})
    const result=await db.from('familio_devices').update({['last_'+type]:stamp}).eq('endpoint',endpoint)
    if(result.error)failed++
   }
  }catch(e){
   if([404,410].includes((e as {statusCode:number}).statusCode))
    await db.from('familio_devices').delete().eq('endpoint',endpoint)
   else failed++
  }
 }
 return Response.json({failed},{status:failed?502:200})
})
