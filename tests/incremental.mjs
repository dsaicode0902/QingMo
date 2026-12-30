import {buildSync} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
buildSync({stdin:{contents:"export {EditorState} from '@codemirror/state'; export * from './src/markdown.js'",resolveDir:process.cwd()},platform:'node',bundle:true,outfile:'build/test-state.cjs'})
const {EditorState,model,editing}=await import('../build/test-state.cjs').then(m=>m.default)
const create=doc=>EditorState.create({doc,extensions:[model]})
function decorations(state){
  const found=[]
  state.field(model).decorations.between(0,state.doc.length,(from,to,deco)=>{
    const {class:cls,widget,attributes}=deco.spec
    found.push([from,to,cls||'',widget?.kind,widget?.value,attributes])
  })
  return JSON.stringify(found)
}
const example=fs.readFileSync('dist/Markdown 格式示例.md','utf8')
let state=create(example).update({effects:editing.of(true)}).state
const tokens=['# ','**','|','\n','~~~\n','[文字](#标题)','字','\n---\n','\n> 注释','']
let seed=17248
function random(n){seed=seed*16807%2147483647;return Math.floor(seed/2147483647*n)}
for(let i=0;i<120;i++){
  const n=state.doc.length
  const from=i%8===0?0:i%8===1?n:random(n)
  const insert=tokens[random(tokens.length)]
  const to=Math.min(n,from+random(7))
  const op={changes:{from,to,insert},selection:{anchor:from+insert.length}}
  state=state.update(op).state
  const full=create(state.doc).update({effects:editing.of(true),selection:op.selection}).state
  const a=decorations(state),b=decorations(full)
  if(a!==b){
    let at=0
    while(a[at]===b[at])at++
    throw Error(JSON.stringify({i,op,at,full:b.slice(at-42,at+88),incremental:a.slice(at-42,at+88)}))
  }
  assert.deepEqual(state.field(model).headings,full.field(model).headings)
}
console.log('120 incremental edits match full rendering and outline')
