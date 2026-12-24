import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commit,scan,propose,examples,label} from '../src/engine.ts';
const make=(givenName,familyName='',company='',id='xyz')=>({givenName,familyName,company,id});
test('900 cards only one change, second scan empty',()=>{
  const names=Array.from({length:900},(_,i)=>make('Anjali','Didi','',String(i)));
  names[771]=make('rahul','Sharma','','771');
  const out=scan(names);
  assert.equal(out.length,1);
  assert.equal(label(out[0].after),'Rahul Sharma');
  names[771]=out[0].after;
  assert.deepEqual(scan(names),[]);
});
test('personal labels, company, acronym, mixed case and unicode are preserved',()=>{
  for(const n of ['Anjali Didi','anjali didi','Mom ❤️','mumma','dadi','john Palantir','salon','McDonald','GT','van der Meer','अंजलि','O’Neill','Rachit Gupta','']) assert.equal(propose(make(n)),null,n);
  assert.equal(propose(make('rahul','gupta','corp')),null);
  assert.equal(scan(examples).length,5);
});
test('patch and undo only changed fields, reject stale and read-only cards',async()=>{
  const change=propose(make('rahul','Sharma'));
  let card=change.before;const writes=[];
  const book={read:async()=>card,patch:async(id,d)=>{writes.push(d);card={...card,...d}}};
  assert.equal((await commit(book,[change])).length,1);
  assert.deepEqual(writes,[{givenName:'Rahul'}]);
  assert.equal((await commit(book,[change],true)).length,1);
  assert.deepEqual(card,change.before);
  card=make('new');
  assert.deepEqual(await commit(book,[change]),[]);
  assert.deepEqual(await commit(book,[change],true),[]);
  assert.equal(writes.length,2);
  assert.deepEqual(await commit({read:async()=>change.before,patch:async()=>{throw Error()}},[change]),[]);
});

import {filterRows,originalLabel} from '../src/engine.ts';
test('case and spacing can overlap without duplicate selections',()=>{
  const rows=scan([...examples,...examples]);
  assert.equal(rows.length,5);
  assert.equal(filterRows(rows,'Case','').length,4);
  assert.equal(filterRows(rows,'Spacing','').length,2);
  const match=filterRows(rows,'Spacing','NEHA Verma');
  assert.equal(match.length,1);
  assert.equal(originalLabel(match[0]),'neha···Verma');
  assert.equal(filterRows(rows,'All','Unknown').length,0);
});
test('identical display names on separate cards remain individually selectable',()=>{
  const matches=scan([make('rahul','Gupta','','a'),make('rahul','Gupta','','b')]);
  assert.deepEqual(matches.map(c=>c.before.id),['a','b']);
});
test('one failure does not prevent later cards being saved',async()=>{
  const batch=scan(examples);
  const saved=await commit({
    read:async id=>examples.find(c=>c.id===id),
    patch:async id=>{if(id===batch[0].before.id)throw Error('Read only')}
  },batch);
  assert.deepEqual(saved,batch.slice(1));
});
