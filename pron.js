const sounds='ɑ æ ʌ ɔ aʊ aɪ b tʃ d ð ɛ ɝ eɪ f ɡ h ɪ i dʒ k l m n ŋ oʊ ɔɪ p ɹ s ʃ t θ ʊ u v w j z ʒ'.split(' ')
const codes='AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH'.split(' ')
const show=a=>a.map(x=>sounds[codes.indexOf(x)]||x).join(' ')
let dict,stop
export async function compare(words,ph,box,player,reference){
 box.replaceChildren()
 if(!ph.length||!words.length||words.length>60){box.textContent='짧은 영어 문장을 다시 녹음해 주세요.';return}
 if(!dict){
 const r=await fetch('./cmu.dict')
 if(!r.ok)throw Error()
 const map=new Map([['goed','G OW D'],['eated','IY T IH D'],['buyed','B AY D'],['runned','R AH N D'],['taked','T EY K T'],['comed','K AH M D']])
 for(const line of (await r.text()).split('\n')){
 const [key,...rest]=line.split(' #')[0].trim().split(/ +/)
 if(key&&!key.includes('('))map.set(key,rest.join(' ').replace(/[012]/g,''))
 }
 dict=map
 }
 const rows=words.map(word=>({word,expected:dict.get(word.toLowerCase())?.split(' ')||[],got:[]}))
 const target=rows.flatMap((r,i)=>(r.expected.length?r.expected:['?']).map(s=>({s,i})))
 const n=target.length,m=ph.length
 const dp=Array.from({length:n+1},()=>new Float32Array(m+1))
 for(let i=0;i<=n;i++)dp[i][0]=i
 for(let j=0;j<=m;j++)dp[0][j]=j
 const cost=(i,j)=>target[i-1].s===ph[j-1].s?0:1
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)dp[i][j]=Math.min(dp[i-1][j-1]+cost(i,j),dp[i-1][j]+1,dp[i][j-1]+1)
 let i=n,j=m
 while(i||j){
 const row=rows[target[Math.max(0,i-1)].i]
 if(i&&j&&dp[i][j]===dp[i-1][j-1]+cost(i,j)){row.got.unshift(ph[--j]);i--}
 else if(i&&dp[i][j]===dp[i-1][j]+1)i--
 else row.got.unshift(ph[--j])
 }
 const intro=document.createElement('p')
 intro.textContent=(reference?'입력한 문장':'추정한 문장')+' 기준 · 미국식 대표 발음과 녹음에서 감지한 소리입니다. 연음이나 약한 발음도 차이로 표시될 수 있습니다.'
 box.append(intro)
 player.onplay=()=>{if(!player.dataset.clip)player.playbackRate=1}
 player.onpause=()=>{clearInterval(stop);delete player.dataset.clip;player.playbackRate=1}
 for(const [index,row] of rows.entries()){
 const heard=row.got.map(p=>p.s)
 const item=document.createElement('div'),label=document.createElement('div'),b=document.createElement('button')
 item.className='soundrow'
 const match=row.expected.join(' ')===heard.join(' ')
 const next=rows[index+1],last=row.expected.at(-1)
 const shared=last&&last===next?.expected[0]&&last===next?.got[0]?.s&&row.expected.slice(0,-1).join(' ')===heard.join(' ')
 label.textContent=row.word+' · '+(!row.expected.length?'사전 미등록':match?'일치':shared?'연음 가능':'다시 듣기')+'\n기준  '+(show(row.expected)||'—')+'\n감지  '+(show(heard)||'불분명')
 if(!match)label.style.color='#2563eb'
 item.append(label)
 if(heard.length){
 b.textContent='0.75배 듣기';b.setAttribute('aria-label',row.word+' 느리게 듣기')
 b.onclick=async()=>{
 clearInterval(stop);player.dataset.clip='yes';player.currentTime=Math.max(0,row.got[0].t-.13);player.playbackRate=.75
 await player.play()
 stop=setInterval(()=>{if(player.currentTime>=row.got.at(-1).t+.19)player.pause()},25)
 }
 item.append(b)}
 box.append(item)
 }
}
