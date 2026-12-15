import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

test('La migración conserva datos históricos, sesiones y álbum activo', () => {
 const db=new DatabaseSync(':memory:');
 const migrate=n=>db.exec(readFileSync('migrations/'+String(n).padStart(4,'0')+'.sql','utf8'));
 for(let n=1;n<12;n++)migrate(n);
 db.exec(`
 INSERT INTO accounts(name,salt,digest,room,slot) VALUES('Ana','s','d','pareja',1);
 INSERT INTO sessions VALUES('token','Ana',9999999999999);
 INSERT INTO attempts VALUES('old',2);
 INSERT INTO plans(id,room,title,details,place,day,author,realized,completion_id,done) VALUES
 ('p','pareja','Café','','','','Ana','2025-05-01',NULL,0),
 ('b','pareja','Sol','','','','Ana','2025-06-01','actual',1);
 INSERT INTO memories(completion_id,plan_id,author,felt,liked,disliked,improve,photo) VALUES
 ('anterior','p','Ana','Bien','','','','abc'),('actual','b','Ana','Feliz','','','','xyz');
 `);
 migrate(12);
 assert.equal(db.prepare("SELECT realized FROM plans WHERE id='p'").get().realized,null);
 assert.equal(db.prepare('SELECT completion_id FROM archived_completions').get().completion_id,'anterior');
 assert.equal(db.prepare('SELECT photo FROM plans JOIN memories USING(completion_id)').get().photo,'xyz');
 assert.equal(db.prepare('SELECT count(*) n FROM memories').get().n,2);
 assert.equal(db.prepare('SELECT token FROM sessions').get().token,'token');
 assert.equal(db.prepare('SELECT count(*) n FROM attempt_expiry').get().n,1);
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 db.close();
});
