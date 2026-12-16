import {test} from 'node:test';import assert from 'node:assert/strict';
import {recallTerms,recallRelevance} from './recall-relevance';
test('registration verbs and optional gaps do not recall unrelated customer histories',()=>{
 const query='请添加客户：庆安制冷科技有限公司。仅按此名称登记，其他未知资料留空，不联网研究。';
 const terms=recallTerms(query,query);assert.deepEqual(terms,['庆安','制冷']);
 assert.equal(recallRelevance('给客户添加资料并补充信息；登记公司名称。',terms,[],[]),0);
 assert.equal(recallRelevance('西安的制冷项目资料待补充',terms,[],[]),0);
 assert.ok(recallRelevance('庆安制冷的历史需求记录',terms,[],[])>0);
 assert.equal(recallRelevance('Qingan',recallTerms('Register a company named Qingan','Create customer Qingan'),[],[]),1);
});
test('dates and task vocabulary do not supply subject relevance; exact Latin words avoid substring collisions',()=>{
 assert.deepEqual(recallTerms('请添加一个客户，其他资料未知可以留空','创建客户'),[]);
 assert.equal(recallRelevance('Customer registration',recallTerms('GIS',''),[],[]),0);
 assert.equal(recallRelevance('GIS budget',recallTerms('GIS budget',''),[],[]),2);
 assert.equal(recallRelevance('20261216',recallTerms('20261216',''),[],[]),0);
});
test('exact business links retain relevance while access-only links never do',()=>{
 const access={kind:'access' as const,id:'authorization',version:'v1'},entity={kind:'account' as const,id:'customer',version:'v1'};
 assert.equal(recallRelevance('Unrelated',[],[access],[access]),0);
 assert.equal(recallRelevance('Relevant context',[],[access,entity],[access,entity]),3);
});


test('similar alphanumeric customer names retain their full identity rather than only a shared prefix',()=>{
 const name='AI07验收客户20261216-01',terms=recallTerms(`请添加客户：${name}。仅按此名称登记，其他未知资料留空，不联网研究。`,'');
 assert.ok(terms.includes(name.toLowerCase()));
 assert.equal(recallRelevance('AI07验收客户20261115-01',terms,[],[]),0);
 assert.ok(recallRelevance(name,terms,[],[])>0);
});


test('ordinary explanation verbs do not hide the one specific knowledge topic',()=>{
 assert.deepEqual(recallTerms('请解释MEDDIC',''),['meddic']);
 assert.equal(recallRelevance('MEDDIC',recallTerms('Please explain MEDDIC',''),[],[]),1);
 assert.deepEqual(recallTerms('查看庆安制冷公司的资料',''),['庆安','制冷']);
});
