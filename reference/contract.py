"""Executable local contract for Chord staging. No network or live identity integration."""
from pathlib import Path
from contextlib import contextmanager
import sqlite3

SCHEMA = Path(__file__).parent.parent / "drizzle/0000_chord_beta.sql"

def connect(path=":memory:"):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db

@contextmanager
def transaction(db):
    # Serialize scope checking and writes in the local reference. D1 needs
    # conditional write statements in an atomic batch, not BEGIN IMMEDIATE.
    db.execute("BEGIN IMMEDIATE")
    try:
        yield
    except BaseException:
        db.rollback()
        raise
    else:
        db.commit()

def migrate(db):
    db.executescript(SCHEMA.read_text())

# Only trusted host identity may construct an authenticated human context in the HTTP adapter.
def member_role(db, org, identity):
    found = db.execute("SELECT role FROM chord_member WHERE org_id=? AND identity=?", (org, identity)).fetchone()
    return found["role"] if found else None

def human_thread(db, org, thread, identity):
    return db.execute("""SELECT 1 FROM chord_thread_member
      WHERE org_id=? AND thread_id=? AND identity=?""", (org, thread, identity)).fetchone() is not None

def propose(db, *, grant, org, thread, identity, target_org, agent, content, now, expires):
    # Source member must participate in the thread AND own/administer the source org.
    with transaction(db):
        result = db.execute("""INSERT INTO chord_grant
          (id,source_org,source_thread,target_org,target_agent,source_approver,source_epoch,approved_content,created_at,expires_at)
          SELECT ?,?,?,?,?,?,m.authority_epoch,?,?,? FROM chord_member m WHERE
          m.org_id=? AND m.identity=? AND m.role IN('owner','admin') AND
          EXISTS(SELECT 1 FROM chord_thread_member WHERE org_id=? AND thread_id=? AND identity=?)""",
          (grant,org,thread,target_org,agent,identity,content,now,expires,org,identity,org,thread,identity))
        return result.rowcount == 1

def invite_metadata(db, grant, org, identity):
    row = db.execute("""SELECT g.id,g.source_org,g.target_org,g.target_agent,g.expires_at
      FROM chord_grant g JOIN chord_member m ON m.org_id=g.target_org
      WHERE g.id=? AND g.target_org=? AND m.identity=? AND m.role IN('owner','admin')""",
      (grant,org,identity)).fetchone()
    return dict(row) if row else None

def accept(db, grant, org, identity, now, event_id):
    with transaction(db):
        updated = db.execute("""UPDATE chord_grant SET target_approver=?, accepted_at=?, target_epoch=(SELECT authority_epoch FROM chord_member WHERE org_id=? AND identity=?)
          WHERE id=? AND target_org=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>?
          AND EXISTS(SELECT 1 FROM chord_member WHERE org_id=? AND identity=? AND role IN('owner','admin'))""",
          (identity,now,org,identity,grant,org,now,org,identity))
        if updated.rowcount!=1:
            return False
        db.execute("INSERT INTO chord_outbox(grant_id,event_id,enqueued_at) VALUES(?,?,?)", (grant,event_id,now))
        return True

def revoke(db, grant, source_org, actor, now):
    with transaction(db):
        updated = db.execute("""UPDATE chord_grant SET revoked_at=?
          WHERE id=? AND source_org=? AND revoked_at IS NULL
          AND EXISTS(SELECT 1 FROM chord_member WHERE org_id=? AND identity=? AND role IN('owner','admin'))""",
          (now,grant,source_org,source_org,actor))
        return updated.rowcount==1

# All grant actions use the same DB scope and fail closed, including delivery replay.
ACTIVE = """g.accepted_at IS NOT NULL AND g.revoked_at IS NULL AND g.expires_at>?
 AND c.revoked_at IS NULL AND c.expires_at>?
 AND g.target_org=c.org_id AND g.target_agent=c.agent_id AND a.enabled=1
 AND EXISTS(SELECT 1 FROM chord_member m JOIN chord_thread_member tm
   ON tm.org_id=m.org_id AND tm.identity=m.identity
   WHERE m.role IN('owner','admin') AND m.org_id=g.source_org
   AND tm.thread_id=g.source_thread AND m.identity=g.source_approver AND m.authority_epoch=g.source_epoch)
 AND EXISTS(SELECT 1 FROM chord_member m WHERE m.role IN('owner','admin')
   AND m.org_id=g.target_org AND m.identity=g.target_approver AND m.authority_epoch=g.target_epoch)"""
CONTEXT = """ FROM chord_grant g JOIN chord_outbox o ON o.grant_id=g.id
 JOIN chord_agent_credential c ON c.id=? AND c.key_digest=?
 JOIN chord_agent a ON a.org_id=c.org_id AND a.id=c.agent_id
 WHERE g.id=? AND """ + ACTIVE

def delivery(db, grant, credential_id, key_digest, now):
    with transaction(db):
        row = db.execute("SELECT g.approved_content,o.event_id" + CONTEXT + " AND NOT EXISTS(SELECT 1 FROM chord_post p WHERE p.grant_id=g.id AND p.kind IN('acknowledged','error','result'))",
                         (credential_id,key_digest,grant,now,now)).fetchone()
        if not row:
            return None
        db.execute("UPDATE chord_outbox SET last_delivered_at=? WHERE grant_id=?", (now,grant))
        return dict(row)

def post(db, *, grant, credential_id, key_digest, delivery_id, event_id, kind, body, now):
    # Addresses always come from the grant, never from the agent's request.
    with transaction(db):
        row = db.execute("SELECT g.source_org,g.source_thread" + CONTEXT +
                         " AND o.event_id=? AND o.last_delivered_at IS NOT NULL",
                         (credential_id,key_digest,grant,now,now,delivery_id)).fetchone()
        if not row:
            return "denied"
        events = db.execute("SELECT external_event_id,kind,body FROM chord_post WHERE grant_id=?", (grant,)).fetchall()
        known = next((e for e in events if e["external_event_id"]==event_id), None)
        if known:
            return "duplicate" if known["kind"]==kind and known["body"]==body else "conflict"
        if kind not in {"acknowledged","progress","blocked","result","error"}:
            return "out_of_order"
        if any(e["kind"] in {"result","error"} for e in events):
            return "out_of_order"
        has_ack=any(e["kind"]=="acknowledged" for e in events)
        if (kind=="acknowledged") == has_ack:
            return "out_of_order"
        db.execute("INSERT INTO chord_post VALUES(?,?,?,?,?,?,?,?,?)",
                   (row["source_org"],row["source_thread"],grant+":"+event_id,grant,event_id,len(events),kind,body,now))
        return "accepted"
