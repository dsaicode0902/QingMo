import fs from 'node:fs'
import path from 'node:path'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {testFormats} from './formats.mjs'
import {execFileSync} from 'node:child_process'

// Use the release's embedded frontend without opening windows or native file pickers.
const bundle=JSON.parse(execFileSync('pwsh',['-NoProfile','-Command',String.raw`
$ErrorActionPreference='Stop'
$assembly=[Reflection.Assembly]::Load([IO.File]::ReadAllBytes((Resolve-Path 'dist/QingMo.exe').Path))
$bundle=@{}
foreach($key in 'index.html','app.js','export.js','style.css'){
    $stream=$assembly.GetManifestResourceStream($key)
    $bytes=[IO.MemoryStream]::new()
    $stream.CopyTo($bytes)
    $bundle[$key]=[Convert]::ToBase64String($bytes.ToArray())
    $stream.Dispose()
    $bytes.Dispose()
}
$bundle | ConvertTo-Json -Compress
`],{encoding:'utf8',windowsHide:true}))
const mime={'index.html':'text/html','app.js':'text/javascript','export.js':'text/javascript','style.css':'text/css'}
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--disable-gpu']})
const example=path.resolve('dist/Markdown 格式示例.md')
const dir=path.resolve('build/格式测试')
let doc=example,version=0
try{
  const page=await browser.newPage({viewport:{width:900,height:612},deviceScaleFactor:1.25})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5000)
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!=='https://qingmo.invalid')return route.abort()
    const asset=url.pathname.slice(1)||'index.html'
    if(asset==='img'){
      const root=path.dirname(doc)
      const src=path.resolve(root,decodeURIComponent(url.search.slice(1)))
      if(!src.startsWith(root+path.sep)||!fs.existsSync(src))return route.fulfill({status:404})
      return route.fulfill({path:src})
    }
    if(!bundle[asset])return route.fulfill({status:404})
    return route.fulfill({contentType:mime[asset]+'; charset=utf-8',body:gunzipSync(Buffer.from(bundle[asset],'base64'))})
  })
  function payload(kind,fragment){
    return {kind,name:doc?path.basename(doc):'未命名',text:doc?fs.readFileSync(doc,'utf8'):'',encoding:'UTF-8',path:doc,version:++version,fragment}
  }
  await page.exposeFunction('nativeMessage',m=>{
    switch(m.action){
      case 'ready':return [payload('load')]
      case 'auto':return [{kind:'autoResult',version:m.version,draft:!doc}]
      case 'save':
        assert.ok(doc.startsWith(dir+path.sep))
        fs.writeFileSync(doc,m.text)
        return [payload('saved'),{kind:'done'}]
      case 'relative': {
        const [name,fragment]=m.url.split('#')
        doc=path.resolve(dir,decodeURIComponent(name))
        assert.ok(doc.startsWith(dir+path.sep))
        return [payload('load','#'+fragment),{kind:'done'}]
      }
      case 'new':doc='';return [payload('load'),{kind:'done'}]
      default:return []
    }
  })
  await page.addInitScript(()=>{
    window.chrome.webview={
      addEventListener(name,fn){this.deliver=data=>fn({data})},
      async postMessage(m){for(const msg of await window.nativeMessage(m))this.deliver(msg)}
    }
  })
  await page.goto('https://qingmo.invalid/')
  const open=async src=>{
    doc=src
    await page.evaluate(data=>window.chrome.webview.deliver(data),payload('load'))
  }
  const key=k=>page.keyboard.press(k)
  const click=k=>page.locator('[data-act="'+k+'"]:visible').first().click()
  const editable=async()=>{
    await page.waitForFunction(()=>document.activeElement.matches('.cm-content')&&document.querySelector('[data-act=edit]').ariaPressed==='true')
    await page.keyboard.insertText('编辑测试')
    await key('Control+z')
    await page.waitForSelector('#state:empty',{state:'attached'})
  }
  await editable()
  await testFormats({page,open,editable,key,click,example,headless:true})
  assert.deepEqual(errors,[])
}finally{await browser.close()}
