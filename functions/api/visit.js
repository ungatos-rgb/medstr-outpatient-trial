export async function onRequestPost({request,env}){
  const origin=request.headers.get('Origin');
  if(origin!==new URL(request.url).origin)return new Response(null,{status:403});
  const body=await request.text();
  if(body.length>100)return new Response(null,{status:400});
  let visit;
  try{visit=JSON.parse(body)}catch{return new Response(null,{status:400})}
  if(typeof visit?.id!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(visit.id))||typeof visit.switched!=='boolean'||(visit.shared!==undefined&&typeof visit.shared!=='boolean')){
    return new Response(null,{status:400});
  }
  if(!env.VISITS)return new Response(null,{status:503});
  await env.VISITS.prepare(`
    INSERT INTO trial_visits (id, switched, shared) VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      switched = MAX(trial_visits.switched, excluded.switched),
      shared = MAX(trial_visits.shared, excluded.shared)
    WHERE excluded.switched > trial_visits.switched OR excluded.shared > trial_visits.shared
  `).bind(visit.id,Number(visit.switched),Number(visit.shared===true)).run();
  return new Response(null,{status:204});
}
