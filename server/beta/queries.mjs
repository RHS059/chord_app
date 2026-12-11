// All authority checks are inside each query. D1 batch is used for dependent writes; never issue BEGIN over HTTP.
const target="EXISTS(SELECT 1 FROM chord_member m WHERE m.org_id=g.target_org AND m.identity=g.target_approver AND m.authority_epoch=g.target_epoch AND m.role IN('owner','admin'))";
const source="EXISTS(SELECT 1 FROM chord_member m JOIN chord_thread_member tm ON tm.org_id=m.org_id AND tm.identity=m.identity WHERE m.org_id=g.source_org AND tm.thread_id=g.source_thread AND m.identity=g.source_approver AND m.authority_epoch=g.source_epoch AND m.role IN('owner','admin'))";
const active=`g.accepted_at IS NOT NULL AND g.declined_at IS NULL AND g.revoked_at IS NULL AND g.expires_at>unixepoch() AND c.revoked_at IS NULL AND c.expires_at>unixepoch() AND a.enabled=1 AND ${source} AND ${target}`;
const joins=`FROM chord_grant g JOIN chord_outbox o ON o.grant_id=g.id JOIN chord_agent_credential c ON c.org_id=g.target_org AND c.agent_id=g.target_agent AND c.id=?1 AND c.key_digest=?2 JOIN chord_agent a ON a.org_id=c.org_id AND a.id=c.agent_id`;
const forPost=`${joins} WHERE g.id=?3 AND o.event_id=?4 AND o.last_delivered_at IS NOT NULL AND ${active}`;
const sql={
  pull:`UPDATE chord_outbox SET last_delivered_at=unixepoch()
    WHERE grant_id=(SELECT g.id ${joins} WHERE ${active} AND NOT EXISTS(SELECT 1 FROM chord_post p WHERE p.grant_id=g.id AND p.kind IN('acknowledged','error','result'))
      AND (o.last_delivered_at IS NULL OR o.last_delivered_at<=unixepoch()-15)
      ORDER BY COALESCE(o.last_delivered_at,0),o.enqueued_at,o.event_id LIMIT 1)
    RETURNING grant_id,event_id,(SELECT approved_content FROM chord_grant WHERE id=chord_outbox.grant_id) AS brief`,
  insertPost:`INSERT INTO chord_post(org_id,thread_id,id,grant_id,external_event_id,position,kind,body,created_at)
    SELECT g.source_org,g.source_thread,g.id||':'||?5,g.id,?5,(SELECT COUNT(*) FROM chord_post p WHERE p.grant_id=g.id),?6,?7,unixepoch() ${forPost}
    AND NOT EXISTS(SELECT 1 FROM chord_post p WHERE p.grant_id=g.id AND (p.external_event_id=?5 OR p.kind IN('result','error')))
    AND ((?6='acknowledged' AND NOT EXISTS(SELECT 1 FROM chord_post p WHERE p.grant_id=g.id AND p.kind='acknowledged')) OR
         (?6 IN('progress','blocked','result','error') AND EXISTS(SELECT 1 FROM chord_post p WHERE p.grant_id=g.id AND p.kind='acknowledged')))`,
  classifyPost:`SELECT CASE WHEN NOT EXISTS(SELECT 1 ${forPost}) THEN 'denied'
    WHEN EXISTS(SELECT 1 FROM chord_post WHERE grant_id=?3 AND external_event_id=?5 AND kind=?6 AND body=?7) THEN 'same'
    WHEN EXISTS(SELECT 1 FROM chord_post WHERE grant_id=?3 AND external_event_id=?5) THEN 'conflict' ELSE 'out_of_order' END AS state`,
  thread:`SELECT t.id,t.title,f.seq AS feed_seq,p.id AS post_id,p.kind,p.body,p.created_at FROM chord_thread t JOIN chord_thread_member tm ON tm.org_id=t.org_id AND tm.thread_id=t.id JOIN chord_member m ON m.org_id=tm.org_id AND m.identity=tm.identity LEFT JOIN chord_post_feed f ON f.org_id=t.org_id AND f.thread_id=t.id AND (?4 IS NULL OR f.seq<?4) LEFT JOIN chord_post p ON p.org_id=f.org_id AND p.thread_id=f.thread_id AND p.id=f.post_id WHERE t.org_id=?1 AND t.id=?2 AND m.identity=?3 ORDER BY f.seq DESC LIMIT 101`,
  propose:`INSERT INTO chord_grant(id,source_org,source_thread,target_org,target_agent,source_approver,source_epoch,approved_content,created_at,expires_at)
     SELECT ?1,?2,?3,?4,?5,m.identity,m.authority_epoch,?6,unixepoch(),unixepoch()+?7 FROM chord_member m JOIN chord_thread_member tm ON tm.org_id=m.org_id AND tm.identity=m.identity
     WHERE m.org_id=?2 AND tm.thread_id=?3 AND m.identity=?8 AND m.role IN('owner','admin') AND ?2<>?4 AND EXISTS(SELECT 1 FROM chord_agent a WHERE a.org_id=?4 AND a.id=?5 AND a.enabled=1) ON CONFLICT(id) DO NOTHING`,
  classifyProposal:`SELECT CASE WHEN EXISTS(SELECT 1 FROM chord_member m JOIN chord_thread_member tm ON m.org_id=tm.org_id AND m.identity=tm.identity WHERE m.org_id=g.source_org AND tm.thread_id=g.source_thread AND m.identity=?8 AND m.authority_epoch=g.source_epoch AND m.role IN('owner','admin')) AND g.revoked_at IS NULL AND g.expires_at>unixepoch() THEN CASE WHEN g.source_org=?2 AND g.source_thread=?3 AND g.target_org=?4 AND g.target_agent=?5 AND g.approved_content=?6 AND g.expires_at-g.created_at=?7 THEN 'same' ELSE 'conflict' END ELSE 'denied' END AS state,g.accepted_at IS NOT NULL AS already_queued,g.declined_at IS NOT NULL AS was_declined FROM chord_grant g WHERE g.id=?1 AND g.source_approver=?8`,
  invite:`SELECT g.id,g.source_org,g.target_org,g.target_agent,g.expires_at FROM chord_grant g JOIN chord_member m ON g.target_org=m.org_id WHERE g.id=?1 AND g.target_org=?2 AND m.identity=?3 AND m.role IN('owner','admin') AND g.revoked_at IS NULL AND g.expires_at>unixepoch() AND ${source}`,
  accept:`UPDATE chord_grant AS g SET target_approver=?3,accepted_at=unixepoch(),target_epoch=(SELECT authority_epoch FROM chord_member WHERE org_id=?2 AND identity=?3 AND role IN('owner','admin')) WHERE g.id=?1 AND g.target_org=?2 AND g.accepted_at IS NULL AND g.declined_at IS NULL AND g.revoked_at IS NULL AND g.expires_at>unixepoch() AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='chord_enqueue_at_acceptance') AND EXISTS(SELECT 1 FROM chord_member m WHERE m.org_id=?2 AND m.identity=?3 AND m.role IN('owner','admin')) AND EXISTS(SELECT 1 FROM chord_agent a WHERE a.org_id=g.target_org AND a.id=g.target_agent AND a.enabled=1) AND ${source}`,
  decline:`UPDATE chord_grant AS g SET declined_at=unixepoch() WHERE id=?1 AND target_org=?2 AND accepted_at IS NULL AND declined_at IS NULL AND revoked_at IS NULL AND expires_at>unixepoch() AND EXISTS(SELECT 1 FROM chord_member m WHERE m.org_id=?2 AND m.identity=?3 AND m.role IN('owner','admin'))`,
  status:`SELECT g.id,g.source_org,g.target_org,g.target_agent,g.expires_at,
    CASE WHEN g.revoked_at IS NOT NULL THEN 'revoked' WHEN g.declined_at IS NOT NULL THEN 'declined' WHEN g.expires_at<=unixepoch() THEN 'expired'
      WHEN NOT (${source}) OR (g.accepted_at IS NOT NULL AND NOT (${target})) THEN 'authority_lost'
      WHEN g.accepted_at IS NULL THEN 'awaiting_recipient' ELSE 'active' END AS access_state,
    CASE WHEN p.kind='result' THEN 'completed' WHEN p.kind='error' THEN 'failed' WHEN p.kind='progress' THEN 'in_progress' WHEN p.kind='blocked' THEN 'blocked' WHEN p.kind='acknowledged' THEN 'acknowledged'
      WHEN o.last_delivered_at IS NOT NULL THEN 'delivered' WHEN o.event_id IS NOT NULL THEN 'queued' ELSE 'not_delivered' END AS work_state
    FROM chord_grant g LEFT JOIN chord_outbox o ON o.grant_id=g.id LEFT JOIN chord_post p ON p.grant_id=g.id AND p.position=(SELECT MAX(px.position) FROM chord_post px WHERE px.grant_id=g.id)
    WHERE g.id=?1 AND ((g.target_org=?2 AND EXISTS(SELECT 1 FROM chord_member m WHERE m.org_id=?2 AND m.identity=?3 AND m.role IN('owner','admin'))) OR
    (g.source_org=?2 AND EXISTS(SELECT 1 FROM chord_member m JOIN chord_thread_member tm ON m.org_id=tm.org_id AND m.identity=tm.identity WHERE m.org_id=?2 AND m.identity=?3 AND tm.thread_id=g.source_thread)))`,
  revoke:`UPDATE chord_grant AS g SET revoked_at=unixepoch() WHERE g.id=?1 AND g.source_org=?2 AND g.revoked_at IS NULL AND EXISTS(SELECT 1 FROM chord_member m WHERE m.org_id=?2 AND m.identity=?3 AND m.role IN('owner','admin'))`
};
const stmt=(db,key,args)=>db.prepare(sql[key]).bind(...args);
export const pull=(db,id,digest)=>stmt(db,'pull',[id,digest]).first();
export async function post(db,args){
 const [insert,classification]=await db.batch([stmt(db,'insertPost',args),stmt(db,'classifyPost',args)]);
 if(insert.meta.changes===1)return 'accepted';
 const s=classification.results[0]?.state;
 return s==='same'?'duplicate':s||'denied';
}
export const readThread=async(db,org,thread,actor,before=null)=>{
 const {results}=await stmt(db,'thread',[org,thread,actor,before]).all();
 return results.length?{id:results[0].id,title:results[0].title,posts:results.slice(0,100).filter(x=>x.post_id!==null).reverse().map(x=>({id:x.post_id,kind:x.kind,body:x.body,created_at:x.created_at})),next_before:results.length>100?String(results[99].feed_seq):null}:null;
};
export const propose=async(db,args)=>{const [write,check]=await db.batch([stmt(db,'propose',args),stmt(db,'classifyProposal',args)]);if(write.meta.changes===1)return {outcome:'created',queued:false};const row=check.results[0];return {outcome:row?.state||'denied',queued:!!row?.already_queued,declined:!!row?.was_declined};};
export const invitation=(db,args)=>stmt(db,'invite',args).first();
export const accept=async(db,args)=>(await stmt(db,'accept',args).run()).meta.changes===1;
export const revoke=async(db,args)=>(await stmt(db,'revoke',args).run()).meta.changes===1;

export const decline=async(db,args)=>(await stmt(db,'decline',args).run()).meta.changes===1;
export const status=(db,args)=>stmt(db,'status',args).first();
