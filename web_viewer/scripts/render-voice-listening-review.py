"""Render a local-only listening worksheet from verified candidate artifacts."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent / '.analysis/voice-compression'
receipt = json.loads((root / 'listening-samples.json').read_text(encoding='utf-8'))
assert receipt['status'] == 'prepared-not-listening-accepted'
clips = []
for index, entry in enumerate(receipt['entries']):
    rates = [64, 72] if int(entry['artifacts']['reference-pcm16']['sha256'][0], 16) % 2 else [72, 64]
    clips.append({'file': entry['file'], 'duration': entry['duration_seconds'], 'channels': entry['channels'],
                  'reasons': entry['selection_reasons'], 'rates': rates,
                  'tracks': [entry['artifacts'][label]['path'] for label in
                             ['reference-pcm16', 'current', f'aac-{rates[0]}k', f'aac-{rates[1]}k']]})
data = json.dumps({'plan': receipt['plan_sha256'], 'clips': clips}, ensure_ascii=False).replace('<', '\\u003c')
html = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>语音压缩试听对照</title><style>body{font:16px/1.6 system-ui;margin:32px auto;padding:0 20px;max-width:950px;color:#20242b;background:#f7f8fa}h1{font-size:26px}button,select,textarea{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}button{cursor:pointer}section{padding:16px;background:white;border:1px solid #d7dbe2;border-radius:10px;margin:16px 0}.tracks{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}.tracks section{margin:0}audio{width:100%}label{display:inline-block;margin:4px 14px 4px 0}textarea{display:block;width:100%;min-height:90px}.muted{color:#586575}#clip{width:100%}</style>
<h1>语音压缩试听对照</h1><p>本地候选，尚未批准替换线上语音。请先比较 A / B，再揭示码率。原音参考由 ACB 解码为 PCM16；A / B 从同一份 PCM 编码。</p>
<p class="muted">159 条候选覆盖时长分层、49 个偶像路径和全部双声道例外；困难表演类别仍需听辨。评价只保存在当前浏览器，离开前可导出记录。</p>
<select id="clip" aria-label="选择语音"></select><p><button id="prev">上一条</button> <button id="next">下一条</button> <span id="count"></span></p><p id="details"></p>
<div class="tracks"><section><h2>原音参考</h2><audio controls preload="none"></audio></section><section><h2>现有线上编码</h2><audio controls preload="none"></audio></section><section><h2>候选 A</h2><audio controls preload="none"></audio></section><section><h2>候选 B</h2><audio controls preload="none"></audio></section></div>
<section><h2>试听记录</h2><div id="choices"></div><p><button id="reveal">揭示码率</button> <span id="rates"></span></p><div id="tags"></div><label for="notes">备注：齿音、尾音、失真或需要补选的困难类别</label><textarea id="notes"></textarea><p><button id="export">导出试听记录</button> <span id="saved"></span></p></section>
<script>const data=__DATA__; const key='voice-review-'+data.plan; let answers={};try{answers=JSON.parse(localStorage.getItem(key)||'{}')}catch{}let position=0;
const byId=id=>document.getElementById(id), selector=byId('clip'), audios=[...document.querySelectorAll('audio')];
data.clips.forEach((clip,i)=>{const option=document.createElement('option');option.value=i;option.textContent=`${i+1}. ${clip.file}`;selector.append(option)});
for(const [value,text] of [['pending','未判断'],['A','A 更好'],['B','B 更好'],['same','没有明显差别'],['neither','两者都有问题']]){const label=document.createElement('label'),input=document.createElement('input');input.type='radio';input.name='preference';input.value=value;label.append(input,document.createTextNode(text));byId('choices').append(label);input.addEventListener('change',save)}
for(const text of ['普通','低沉','高音','喊叫','耳语/气声','笑声','哭腔','长尾音','快速台词','底噪','混响','双声道','超短','超长']){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=text;label.append(input,document.createTextNode(text));byId('tags').append(label);input.addEventListener('change',save)}
function save(){const clip=data.clips[position];answers[clip.file]={preference:document.querySelector('input[name=preference]:checked')?.value||'pending',tags:[...byId('tags').querySelectorAll('input:checked')].map(e=>e.value),notes:byId('notes').value,rates:clip.rates};localStorage.setItem(key,JSON.stringify(answers));byId('saved').textContent='已保存在当前浏览器'}
function show(){const clip=data.clips[position],answer=answers[clip.file]||{};selector.value=position;byId('count').textContent=`${position+1} / ${data.clips.length}`;byId('details').textContent=`${clip.duration.toFixed(3)} 秒 · ${clip.channels} 声道 · ${clip.reasons.join(' / ')}`;audios.forEach((audio,i)=>{audio.pause();audio.src=clip.tracks[i]});for(const input of document.querySelectorAll('input[name=preference]'))input.checked=input.value===(answer.preference||'pending');for(const input of byId('tags').querySelectorAll('input'))input.checked=(answer.tags||[]).includes(input.value);byId('notes').value=answer.notes||'';byId('rates').textContent='';byId('saved').textContent='';byId('prev').disabled=position===0;byId('next').disabled=position===data.clips.length-1}
selector.addEventListener('change',()=>{position=Number(selector.value);show()});byId('prev').onclick=()=>{position--;show()};byId('next').onclick=()=>{position++;show()};byId('notes').addEventListener('input',save);byId('reveal').onclick=()=>{byId('rates').textContent=`A：${data.clips[position].rates[0]}k；B：${data.clips[position].rates[1]}k`};audios.forEach(audio=>audio.addEventListener('play',()=>audios.forEach(other=>{if(other!==audio)other.pause()})));
byId('export').onclick=()=>{save();const blob=new Blob([JSON.stringify({plan_sha256:data.plan,answers},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='voice-listening-review.json';link.click();URL.revokeObjectURL(url)};show();</script></html>'''
(root / 'listening.html').write_text(html.replace('__DATA__', data), encoding='utf-8')
print(root / 'listening.html')
