import {compare,show,formsBySound} from './pron.js?v=4'
import {check} from './rules.js?v=4'
const $=id=>document.getElementById(id)
const ctx=$('wave').getContext('2d')
function draw(x=[]){
 ctx.clearRect(0,0,1200,160);ctx.fillStyle='#2563eb'
 for(let i=0;i<120;i++){
 let peak=0
 for(let j=Math.floor(i*x.length/120);j<(i+1)*x.length/120;j++)peak=Math.max(peak,Math.abs(x[j]))
 const h=Math.min(78,4+peak*170)
 ctx.fillRect(i*10,80-h,5,h*2)
 }}
draw()
let engine,rec,timer,verb,url
function lock(state){if(state&&qworker)$('more').click();for(const k of ['file','sample','mic','more'])$(k).disabled=state}
function fail(message){$('status').textContent=message;lock(false)}
async function analyze(blob,title){
 lock(true);$('out').hidden=true;$('source').textContent=title;$('status').textContent='음성을 읽고 있습니다.'
 try{
 if(blob.size>20000000)throw Error()
 const context=new OfflineAudioContext(1,16000,16000)
 const b=await context.decodeAudioData(await blob.arrayBuffer())
 if(b.duration>12.6||b.duration<.35)return fail('0.4초에서 12초 길이의 음성을 선택하세요.')
 const x=b.getChannelData(0);draw(x);$('clock').textContent=b.duration.toFixed(1)+'초'
 URL.revokeObjectURL(url);url=URL.createObjectURL(blob);$('player').src=url;$('player').hidden=false
 if(title==='합성 음성 예시')$('player').play().catch(()=>{})
 $('status').textContent='음성 모델을 준비하고 있습니다.'
 if(!engine){
 engine=new Worker('./engine.js',{type:'module'})
 engine.onerror=()=>{engine.terminate();engine=null;fail('분석을 중단했습니다. 다른 탭을 닫고 다시 시도하세요.')}
 engine.onmessage=({data:d})=>{
 if(d.progress){$('status').textContent=d.progress;return}
 if(d.qprogress){$('extra').textContent=d.qprogress;return}
 lock(false)
 if(d.q||d.example!==undefined){$('extra').textContent=d.example||'예문 생성에 실패했습니다. 연결과 기기 메모리를 확인하세요.';return}
 if(d.error){console.error(d.error);return fail(d.error==='quiet'?'소리가 너무 작습니다. 다시 녹음하세요.':'모델을 실행하지 못했습니다. 네트워크를 확인하고 Chrome에서 다시 시도하세요.')}
 result(d)
 }}
 engine.postMessage({x})
 }catch{fail('음성을 읽지 못했습니다. 20 MB 이하의 WAV 또는 MP3로 다시 시도하세요.')}}
$('file').onclick=()=>$('pick').click()
$('pick').onchange=e=>{const f=e.target.files[0];if(f)analyze(f,f.name);e.target.value=''}
$('sample').onclick=async()=>{lock(true);try{await analyze(await(await fetch('./sample.wav')).blob(),'합성 음성 예시')}catch{fail('예시를 다시 불러오세요.')}}
$('mic').onclick=async()=>{
 if(rec?.state==='recording'){rec.stop();return}
 lock(true);let stream
 try{
 stream=await navigator.mediaDevices.getUserMedia({audio:true})
 const chunks=[],c=new AudioContext(),an=c.createAnalyser()
 c.createMediaStreamSource(stream).connect(an)
 rec=new MediaRecorder(stream);rec.ondataavailable=e=>chunks.push(e.data)
 rec.onstop=()=>{clearInterval(timer);stream.getTracks().forEach(t=>t.stop());c.close();$('mic').textContent='녹음 시작';analyze(new Blob(chunks,{type:rec.mimeType}),'내 녹음')}
 $('player').pause();$('player').hidden=true;$('out').hidden=true
 rec.start();$('mic').disabled=false;$('mic').textContent='녹음 끝내기';$('source').textContent='녹음 중';$('status').textContent='말을 마치면 녹음 끝내기를 누르세요.'
 const start=Date.now(),buf=new Float32Array(an.fftSize)
 timer=setInterval(()=>{let t=(Date.now()-start)/1000;an.getFloatTimeDomainData(buf);draw(buf);$('clock').textContent=t.toFixed(1)+' / 12초';if(t>=12&&rec.state==='recording')rec.stop()},80)
 }catch{stream?.getTracks().forEach(t=>t.stop());fail('마이크 권한을 허용하거나 파일을 선택하세요.')}}
const forms=[
 ['go','goed','went','G OW D','W EH N','go|goad|god|goed|gold|went|goat|gont|goes'],
 ['eat','eated','ate','IY T IH D','EY T','eat|eated|heated|ate'],
 ['buy','buyed','bought','B AY D','B AO T','buy|buyed|bought|bide|by'],
 ['come','comed','came','K AH M D','K EY M','come|comed|came|combed'],
 ['run','runned','ran','R AH N D','R AE N','run|runned|ran'],
 ['see','seed','saw','S IY D','S AO','see|seed|saw'],
 ['take','taked','took','T EY K T','T UH K','take|taked|took']]
async function result({letters,ph}){
 $('ipa').textContent=show(ph.map(p=>p.s))||'소리를 구분하지 못했습니다.'
 const words=[]
 let w
 for(const {s,t} of letters){
 if(s==='|'){w=null;continue}
 if(!w){w={word:'',start:t};words.push(w)}
 w.word+=s.toLowerCase();w.end=t}
 const sentence=words.map(v=>v.word==='i'?'I':v.word)
 $('raw').textContent=sentence.join(' ')||'인식된 단어가 없습니다.'
 $('phones').textContent=ph.map(p=>p.s).join(' ')||'음소 없음'
 $('out').hidden=false;$('extra').textContent=''
 verb=null
 lock(true)
 $('status').textContent='발화와 단어별 소리를 대조하고 있습니다.'
 const variants=await formsBySound().catch(()=>[])
 lock(false)
 const evidence=new Set(),unclear=[],matches=[],traces=[]
 for(let i=0;i<words.length;i++){
 const v=words[i]
 const seq=ph.filter(p=>p.t>=v.start-.11&&p.t<=Math.min(v.end+.22,(words[i+1]?.start??100)-.04)).map(p=>p.s).join(' ')
 const has=s=>(' '+seq+' ').includes(' '+s+' ')
 const f=forms.find(row=>row[5].split('|').includes(v.word))||forms.find(row=>has(row[3])&&['i','you','he','she','we','they','it'].includes(words[i-1]?.word))
 if(!f){
 const variant=variants.find(([wrong,base,sound])=>seq===sound&&(v.word===base||v.word===wrong||(['i','he','she','we','you','they','it'].includes(words[i-1]?.word)&&v.word.slice(0,2)===base.slice(0,2))))
 if(variant){sentence[i]=variant[0];evidence.add(i)}
 continue
 }
 const [base,wrong,right,bad,good]=f
 if(has(bad)&&!has(good)&&!['a','an','the','to','my','your'].includes(words[i-1]?.word)&&(!['seed','bide','god','gold','goat','heated','combed'].includes(v.word)||v.word===wrong)){
 sentence[i]=wrong;evidence.add(i)
 }else if(has(good)&&v.word===right)matches.push(right)
 else if(!has(bad.split(' ').slice(0,-1).join(' '))||v.word==='go'&&words[i+1]?.word==='to')unclear.push(v.word)
 traces.push(v.start.toFixed(2)+'초 '+v.word+' ['+seq+']')
 }
 $('phones').textContent+=' '+traces.join(' / ')
 last={sentence,ph}
 refresh()
 const issues=check(sentence)
 verb=issues.find(x=>x.verb)?.verb||matches[0]
 const fixed=[...sentence]
 for(const issue of issues.slice().reverse())fixed.splice(issue.from,issue.to-issue.from+1,issue.target)
 const note=$('note')
 note.replaceChildren()
 function line(t){const p=document.createElement('p');p.textContent=t;note.append(p)}
 for(const issue of issues)line((evidence.has(issue.to)?'발음 기반 추정':'전사문 기준')+' · '+issue.original+' → '+issue.target+'  '+issue.reason)
 if(issues.length)line('수정 예시  '+fixed.join(' ')+'.')
 else if(matches.length)line('과거형 발음과 전사가 일치합니다. '+matches.join(', '))
 else line('현재 규칙으로 확인된 오류가 없습니다. 다른 오류가 남아 있을 수 있습니다.')
 if(unclear.length)line('발음 판정 보류 · '+unclear.join(', ')+'의 원래 형태는 녹음을 다시 들어 확인하세요.')
 $('more').hidden=!verb;$('heard').textContent=sentence.join(' ')||'—'
 $('status').textContent='분석 완료 · 문법 후보 '+issues.length+'개'+(unclear.length?' · 발음 판정 보류 '+unclear.length+'개':'')
}
let last,revision=0,qworker
async function refresh(){
 if(!last)return
 const id=++revision,box=$('review'),panel=document.createElement('div')
 box.textContent='단어별 소리를 비교하고 있습니다.'
 try{
 const count=await compare(last.sentence,last.ph,panel,$('player'))
 if(revision===id){
 box.replaceChildren(panel)
 if(count!==undefined)$('status').textContent+=' · 발음 차이 후보 '+count+'개'
 }
 }catch{if(id===revision)box.textContent='발음 사전을 불러오지 못했습니다. 연결을 확인하세요.'}
}
$('more').onclick=()=>{
 if(qworker){qworker.terminate();qworker=null;$('more').textContent='Qwen으로 영어 예문 만들기';$('extra').textContent='';return}
 qworker=new Worker('./engine.js',{type:'module'})
 $('more').textContent='예문 생성 취소';$('extra').textContent='Qwen을 준비하고 있습니다.'
 qworker.onmessage=({data})=>{
 if(data.qprogress){$('extra').textContent=data.qprogress;return}
 $('more').click();$('extra').textContent=data.example||'예문을 생성하지 못했습니다.'
 }
 qworker.onerror=()=>{$('more').click();$('extra').textContent='Qwen을 시작할 수 없습니다.'}
 qworker.postMessage({verb})
}
