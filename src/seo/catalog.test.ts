import test from 'node:test';
import assert from 'node:assert/strict';
import {answers,instagram,metadata,origin,pages} from './catalog';

test('Public routes have unique titles, descriptions, canonical URLs and official profile',()=>{
  const titles=new Set<string>(), descriptions=new Set<string>();
  for (const path of Object.keys(pages)) {
    const data=metadata(path)!;
    assert.deepEqual(metadata(path+'/'),data);
    assert.equal(data.url,origin+path);
    assert.equal(data.tags['og:url'],data.url);
    assert.equal(data.tags['twitter:title'],data.title);
    const graph=JSON.parse(data.json)['@graph'];
    assert.deepEqual(graph[0].sameAs,[instagram]);
    if(answers[path]) assert.deepEqual(graph[2].mainEntity.map((q:any)=>[q.name,q.acceptedAnswer.text]),answers[path]);
    titles.add(data.title);
    descriptions.add(data.tags.description);
  }
  assert.equal(titles.size,Object.keys(pages).length);
  assert.equal(descriptions.size,titles.size);
});
test('Private, verification, unknown and auth routes never inherit public metadata',()=>{
  for(const path of ['/admin','/admin/revenue','/payments','/profile','/login','/verify/id','/reset-password','/unknown','/api/users','/certificates/my-certificates']){
    assert.equal(metadata(path),null);
  }
});
