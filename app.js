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
function lock(state){for(const k of ['file','sample','mic','more'])$(k).disabled=state}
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
function result({letters,ph}){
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
 let note='판정 보류 · 지원하는 동사로 짧게 한 문장을 말해 보세요.'
 for(let i=0;i<words.length;i++){
 const v=words[i],f=forms.find(row=>row[5].split('|').includes(v.word))
 if(!f)continue
 const [base,wrong,right,bad,good]=f
 const seq=ph.filter(p=>p.t>=v.start-.11&&p.t<=Math.min(v.end+.22,(words[i+1]?.start??100)-.04)).map(p=>p.s).join(' ')
 const has=s=>(' '+seq+' ').includes(' '+s+' ')
 verb=right
 if(has(bad)&&!has(good)&&!['a','the','to','will','can','did'].includes(words[i-1]?.word)){
 sentence[i]=wrong
 note='오류 후보 · '+base+'의 과거형은 '+right+'입니다. 과거를 말하려 했다면 “'+sentence.map((s,k)=>k===i?right:s).join(' ')+'.”처럼 말해 보세요. 같은 소리의 다른 단어일 수도 있습니다.'
 }else if(has(good)&&v.word===right)note=right+'는 '+base+'의 과거형입니다. 발음과 전사가 일치합니다.'
 else note='판정 보류 · '+base+' / '+wrong+' / '+right+' 중 어느 형태인지 분명하지 않습니다. 끝소리를 다시 들어 보세요.'
 $('phones').textContent+=' · 비교 구간 '+v.start.toFixed(2)+'초 부근 ['+seq+']'
 break}
 $('more').hidden=!verb;$('note').textContent=note;$('heard').textContent=sentence.join(' ')||'—'
 $('status').textContent=note.startsWith('판정 보류')?'분석 완료 · 판정 보류':'분석 완료 · 아래에서 결과를 확인하세요.'}
$('more').onclick=()=>{lock(true);$('extra').textContent='Qwen을 준비하고 있습니다.';engine.postMessage({verb})}
