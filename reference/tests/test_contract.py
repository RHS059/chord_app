import tempfile
import sqlite3
import unittest
from pathlib import Path
from contract import accept, connect, delivery, human_thread, invite_metadata, migrate, post, propose, revoke

class Contract(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=Path(self.tmp.name)/"chord.sqlite"
        self.db=connect(self.path)
        migrate(self.db)
        self.db.executemany("INSERT INTO chord_org VALUES(?,?)", [("north","Studio North"),("lab","Review Lab")])
        self.db.executemany("INSERT INTO chord_member(org_id,identity,role) VALUES(?,?,?)", [
            ("north","north-owner","owner"),("north","member","member"),("north","admin","admin"),
            ("lab","lab-owner","owner")])
        self.db.executemany("INSERT INTO chord_thread VALUES(?,?,?)",[("north","approved","Review"),("north","private","Unrelated")])
        self.db.executemany("INSERT INTO chord_thread_member VALUES(?,?,?)",[
            ("north","approved","north-owner"),("north","approved","member"),("north","private","member")])
        self.db.executemany("INSERT INTO chord_agent VALUES(?,?,?,?,1)",[
            ("lab","agent-a","Reviewer","synthetic-a"),("lab","agent-b","Writer","synthetic-b")])
        self.db.executemany("INSERT INTO chord_agent_credential VALUES(?,?,?,?,?,NULL)",[
            ("cred-a","lab","agent-a","a"*64,200),("cred-b","lab","agent-b","b"*64,200)])
        self.db.commit()
    def tearDown(self):
        self.db.close()
        self.tmp.cleanup()
    def propose(self, identity="north-owner"):
        return propose(self.db,grant="g",org="north",thread="approved",identity=identity,target_org="lab",
                       agent="agent-a",content="Only this brief.",now=10,expires=100)
    def receive(self, credential="cred-a", key="a", now=30):
        return delivery(self.db,"g",credential,key*64,now)
    def event(self, id="r", kind="result", body="Synthetic result", now=31):
        return post(self.db,grant="g",credential_id="cred-a",key_digest="a"*64,delivery_id="delivery",
                    event_id=id,kind=kind,body=body,now=now)
    def ready(self):
        self.assertTrue(self.propose())
        self.assertTrue(accept(self.db,"g","lab","lab-owner",20,"delivery"))
    def test_unrelated_members_and_admin(self):
        self.assertFalse(human_thread(self.db,"north","private","north-owner"))
        self.assertFalse(human_thread(self.db,"north","approved","admin"))
        self.assertFalse(human_thread(self.db,"north","approved","lab-owner"))
        self.assertFalse(self.propose("member"))
        self.assertFalse(self.propose("admin"))
    def test_invite_metadata_and_both_approvals(self):
        self.assertTrue(self.propose())
        self.assertNotIn("approved_content",invite_metadata(self.db,"g","lab","lab-owner"))
        self.assertIsNone(invite_metadata(self.db,"g","north","north-owner"))
        self.assertIsNone(self.receive())
        self.assertFalse(accept(self.db,"g","north","north-owner",20,"other"))
        self.assertTrue(accept(self.db,"g","lab","lab-owner",20,"delivery"))
        self.assertEqual(self.receive(),{"approved_content":"Only this brief.","event_id":"delivery"})
    def test_foreign_wrong_digest_and_expired(self):
        self.ready()
        self.assertIsNone(self.receive("cred-b","b"))
        self.assertIsNone(self.receive("cred-a","b"))
        self.assertIsNone(self.receive(now=100))
        self.assertEqual(self.event(now=100),"denied")
    def test_revocation_before_queue_before_retry_and_after_delivery(self):
        self.ready()
        self.assertIsNotNone(self.receive())
        self.assertTrue(revoke(self.db,"g","north","north-owner",35))
        self.assertIsNone(self.receive(now=36))
        self.assertEqual(self.event(kind="acknowledged",now=36),"denied")
    def test_revocation_before_dispatch(self):
        self.ready()
        self.assertTrue(revoke(self.db,"g","north","north-owner",21))
        self.assertIsNone(self.receive())
    def test_removing_source_authority_blocks_future_dispatch(self):
        self.ready()
        with self.db: self.db.execute("DELETE FROM chord_member WHERE org_id='north' AND identity='north-owner'")
        self.assertIsNone(self.receive())
    def test_inbound_idempotency_and_order_survive_reopen(self):
        self.ready()
        self.assertIsNotNone(self.receive())
        self.assertEqual(self.event(),"out_of_order")
        self.assertEqual(self.event(id="ack",kind="acknowledged"),"accepted")
        self.assertEqual(self.event(id="progress",kind="progress"),"accepted")
        self.assertEqual(self.event(),"accepted")
        self.db.close()
        self.db=connect(self.path)
        self.assertEqual(self.event(),"duplicate")
        self.assertEqual(self.event(body="Changed result"),"conflict")
        self.assertEqual(self.event(id="another"),"out_of_order")
        rows=self.db.execute("SELECT org_id,thread_id,kind FROM chord_post WHERE kind='result'").fetchall()
        self.assertEqual([tuple(r) for r in rows],[("north","approved","result")])
    def test_credential_revocation(self):
        self.ready()
        with self.db: self.db.execute("UPDATE chord_agent_credential SET revoked_at=21 WHERE id='cred-a'")
        self.assertIsNone(self.receive())
    def test_missing_receiver_confirmation_never_counts_as_ack(self):
        self.ready()
        self.assertIsNotNone(self.receive())
        self.assertEqual(self.db.execute("SELECT count(*) FROM chord_post").fetchone()[0],0)
    def test_scope_remains_immutable_after_review(self):
        self.ready()
        with self.assertRaises(sqlite3.IntegrityError):
            with self.db:
                self.db.execute("UPDATE chord_grant SET approved_content='surprise' WHERE id='g'")
        self.assertEqual(self.receive()["approved_content"],"Only this brief.")
    def test_expired_invite_cannot_be_accepted(self):
        self.assertTrue(self.propose())
        self.assertFalse(accept(self.db,"g","lab","lab-owner",100,"delivery"))
        self.assertIsNone(self.receive())
    def test_readding_approver_does_not_restore_authority(self):
        self.ready()
        with self.db:
            self.db.execute("DELETE FROM chord_member WHERE org_id='lab' AND identity='lab-owner'")
            self.db.execute("INSERT INTO chord_member(org_id,identity,role) VALUES('lab','lab-owner','owner')")
        self.assertIsNone(self.receive())
    def test_ack_stops_redelivery(self):
        self.ready()
        self.assertIsNotNone(self.receive())
        self.assertEqual(self.event(id="ack",kind="acknowledged"),"accepted")
        self.assertIsNone(self.receive(now=32))
