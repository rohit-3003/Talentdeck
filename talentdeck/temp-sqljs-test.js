const path = require('path');
const initSqlJs = require('sql.js');
initSqlJs({ locateFile: filename => path.join(__dirname, 'node_modules/sql.js/dist', filename) }).then(SQL => {
  const db = new SQL.Database();
  const stmt = db.prepare('CREATE TABLE test (id TEXT PRIMARY KEY, name TEXT, props TEXT)');
  stmt.step(); stmt.free();
  const stmt2 = db.prepare('INSERT INTO test (id,name,props) VALUES (@id,@name,@props)');
  try {
    stmt2.bind({ id: '1', name: 'x', props: JSON.stringify(['a','b']) });
    stmt2.step();
    stmt2.free();
    console.log('bind ok');
  } catch (e) {
    console.error('bind error', e);
  }
  const stmt3 = db.prepare('SELECT * FROM test WHERE id = ?');
  stmt3.bind(['1']);
  console.log('row', stmt3.getAsObject());
  stmt3.free();
}).catch(e => { console.error('init error', e); });
