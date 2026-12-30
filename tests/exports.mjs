// End-to-end export in a disposable WebView2 profile. Only select files in our own dialogs.
import {spawn,execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'

const framework=path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319')
execFileSync(path.join(framework,'csc.exe'),['/nologo','/codepage:65001','/out:build/Dialog.exe',
  ...['UIAutomationClient','UIAutomationTypes','WindowsBase'].map(name=>'/r:'+path.join(framework,'WPF',name+'.dll')),
  path.resolve('tests/Dialog.cs')],{windowsHide:true})
const root=fs.mkdtempSync(path.resolve('build/export-'))
const source=path.join(root,'Markdown 格式示例.md')
fs.copyFileSync('dist/Markdown 格式示例.md',source)
fs.cpSync('dist/示例图片',path.join(root,'示例图片'),{recursive:true})
const initial=fs.readFileSync(source)
const proc=spawn(path.resolve('dist/QingMo.exe'),[source],{windowsHide:true,env:{...process.env,
  WEBVIEW2_USER_DATA_FOLDER:path.join(root,'profile'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=0'}})
const dialog=(...args)=>execFileSync(path.resolve('build/Dialog.exe'),[String(proc.pid),...args],{windowsHide:true,timeout:12000})
let browser
try{
  const pf=path.join(root,'profile/EBWebView/DevToolsActivePort')
  for(let i=0;i<120&&!browser;i++){
    try{browser=await chromium.connectOverCDP('http://127.0.0.1:'+fs.readFileSync(pf,'utf8').split('\n')[0].trim(),{timeout:1500})}
    catch{await delay(100)}
  }
  const ctx=browser.contexts()[0]
  const page=ctx.pages()[0]||await ctx.waitForEvent('page',{timeout:10000})
  page.setDefaultTimeout(12000)
  page.on('pageerror',err=>console.error(err.message))
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text())})
  await page.waitForSelector('#name:not(:empty)')
  const click=act=>page.locator('[data-act="'+act+'"]:visible').first().click()
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/export.js'))),false)
  await page.locator('.cm-content').focus()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('\n\n## 未保存导出测试\n\nA & B <script>alert(123)</script>')
  await page.waitForSelector('#state:not(:empty)')
  console.log(root)
  await click('file')
  await click('pdf')
  dialog('cancelExport')
  await page.waitForFunction(()=>!document.querySelector('#workspace').inert)
  assert.equal(await page.locator('#state').innerText(),'未保存')
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/export.js'))),false)
  for(const format of ['html','pdf','docx']){
    if(format==='pdf')await click('read')
    if(format==='docx')await click('edit')
    await click('file')
    await click(format)
    const out=path.join(root,'青松岭 导出.'+format)
    dialog('open',out)
    await page.waitForFunction(()=>!document.querySelector('#workspace').inert&&!document.querySelector('#paper'))
    assert.ok(['未保存','已自动保存'].includes(await page.locator('#state').innerText()))
    assert.equal(await page.locator('#reader').isVisible(),format==='pdf')
    const data=fs.readFileSync(out)
    if(format==='html'){
      const html=data.toString()
      assert.match(html,/未保存导出测试/)
      assert.doesNotMatch(html,/<script|qingmo\.invalid|\/img\?/)
      assert.equal(html.match(/<img /g).length,2)
      assert.equal(html.match(/src="data:image\/png;base64,/g).length,2)
      assert.match(html,/href="#qm\d+"/)
      assert.match(html,/href="https:\/\/commonmark.org\/help\//)
      assert.match(html,/checked=/)
    }else assert.equal(data.toString('ascii',0,format==='pdf'?5:2),format==='pdf'?'%PDF-':'PK')
    console.log(format,data.length,'bytes')
  }
  if(await page.locator('#state').innerText()==='未保存')assert.deepEqual(fs.readFileSync(source),initial)
  await page.keyboard.press('Control+z')
  dialog('close')
  for(let i=0;i<50&&proc.exitCode===null;i++)await delay(100)
  assert.equal(proc.exitCode,0)
  assert.deepEqual(fs.readFileSync(source),initial)
}finally{
  if(browser)await browser.close()
  if(proc.exitCode===null)proc.kill()
}
const offline=await chromium.launch({headless:true,channel:'msedge'})
try{
  const page=await offline.newPage({offline:true})
  await page.goto(pathToFileURL(path.join(root,'青松岭 导出.html')).href)
  assert.deepEqual(await page.locator('img').evaluateAll(images=>images.map(i=>i.naturalWidth)),[960,680])
  assert.equal(await page.locator('table').count(),3)
  assert.equal(await page.locator('pre').count(),9)
  assert.equal(await page.locator('input:checked').count(),2)
  assert.equal(await page.locator('a[href^="#"]').evaluateAll(links=>links.every(a=>document.querySelector(a.hash)!==null)),true)
  console.log('Offline HTML images, tables, code, tasks and anchors OK')
}finally{await offline.close()}
