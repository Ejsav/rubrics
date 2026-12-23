import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {evaluate, demo, overlaps, compare} from './scoring.ts'
const data = file => JSON.parse(readFileSync(new URL(file, import.meta.url),'utf8'))
const { criteria: rules } = data('rubric.json')
const scenarios = data('scenarios.json')
for (const entry of scenarios) test(entry.id, () => {
  const {score} = demo(rules,entry)
  assert.equal(score.net, entry.expected)
  assert.equal(score.complete,true)
  assert.equal(score.high,score.low)
})
test('original, revised, weights and coverage',()=>{
  assert.equal(rules.filter(r=>r.draft).length,12)
  const x=evaluate(rules,{})
  assert.deepEqual([x.total,x.reviewed,x.complete,x.low,x.high,x.available,x.net],[14,0,false,-120,545,545,0])
  const y=evaluate(rules,{'01':'met','13':'triggered'})
  assert.deepEqual([y.reviewed,y.earned,y.deductions,y.low,y.high,y.net],[2,80,40,-40,505,40])
})
test('missed bonus differs from an explicit penalty',()=>{
  const x=demo(rules,scenarios[0])
  assert.deepEqual([x.evidence.work,x.score.earned,x.score.deductions],[15,485,0])
  assert.equal(demo(rules,scenarios[2]).score.deductions,40)
})
test('touching a boundary and crossing into a weekday',()=>{
  assert.equal(overlaps(2,'22:30',30).night,0)
  assert.equal(overlaps(1,'16:59',1).work,1)
  assert.equal(overlaps(6,'23:30',600).work,30)
  assert.equal(overlaps(4,'23:30',600).work,0)
  assert.equal(overlaps(1,'23:30',360).night,330)
})
test('invalid data is rejected',()=>{
  assert.throws(()=>evaluate(rules,{'13':'met'}))
  assert.throws(()=>evaluate([...rules,rules[0]],{}))
  for(const args of [[-1,'09:00',20],[7,'09:00',20],[1,'09:00',0],[1,'24:00',30],[0,'09:60',30]])assert.throws(()=>overlaps(...args))
})
test('two reviewers and missing evidence',()=>{
  assert.equal(compare(rules,{},{'02':'met'}).fraction,null)
  const x=compare(rules,{'01':'met','02':'met','13':'clear'},{'01':'met','13':'triggered'})
  assert.deepEqual([x.shared,x.agreed,x.fraction,x.differences[0].delta],[2,1,0.5,-40])
})
