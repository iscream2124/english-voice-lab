const verbs = `go went gone goes
eat ate eaten eats
buy bought bought buys
come came come comes
run ran run runs
see saw seen sees
take took taken takes
do did done does
have had had has
make made made makes
say said said says
get got gotten gets
give gave given gives
write wrote written writes
read read read reads
speak spoke spoken speaks
think thought thought thinks
bring brought brought brings
teach taught taught teaches
catch caught caught catches
find found found finds
know knew known knows
drink drank drunk drinks
sing sang sung sings
swim swam swum swims
drive drove driven drives
ride rode ridden rides
break broke broken breaks
choose chose chosen chooses
forget forgot forgotten forgets
fall fell fallen falls
fly flew flown flies
draw drew drawn draws
wear wore worn wears
throw threw thrown throws
grow grew grown grows
sleep slept slept sleeps
keep kept kept keeps
leave left left leaves
feel felt felt feels
build built built builds
meet met met meets
send sent sent sends
tell told told tells
sell sold sold sells
win won won wins
lose lost lost loses
stand stood stood stands
sit sat sat sits
hold held held holds
put put put puts
cut cut cut cuts
hit hit hit hits
hurt hurt hurt hurts
pay paid paid pays
understand understood understood understands
begin began begun begins
hide hid hidden hides
wake woke woken wakes
hear heard heard hears
fight fought fought fights
throw threw thrown throws
play played played plays
like liked liked likes
want wanted wanted wants
live lived lived lives
work worked worked works
study studied studied studies
watch watched watched watches
walk walked walked walks
visit visited visited visits
love loved loved loves
need needed needed needs
finish finished finished finishes
wash washed washed washes
enjoy enjoyed enjoyed enjoys
help helped helped helps
look looked looked looks
talk talked talked talks
use used used uses
try tried tried tries
start started started starts
stop stopped stopped stops`.split('\n').map(x=>x.split(' '))
const irregular=new Map(),base=new Map(),third=new Map(),other=new Map()
for(const row of verbs){
 const [b,p,pp,s]=row
 base.set(b,row);third.set(s,row);other.set(p,row);other.set(pp,row)
 if(!p.endsWith('ed')){
 const guessed=b.endsWith('e')?b+'d':b.endsWith('y')&&!/[aeiou]y$/.test(b)?b.slice(0,-1)+'ied':b+'ed'
 irregular.set(guessed,row)
 }}
for(const s of 'runned:run swimmed:swim sitted:sit getted:get putted:put cutted:cut hitted:hit forgetted:forget beginned:begin hided:hide goed:go buyed:buy taked:take'.split(' ')){
 const [wrong,b]=s.split(':');irregular.set(wrong,base.get(b))}
const plural={childs:'children',childrens:'children',mans:'men',womans:'women',womens:'women',mens:'men',foots:'feet',feets:'feet',tooths:'teeth',teeths:'teeth',mouses:'mice',mices:'mice',gooses:'geese',sheeps:'sheep'}
const be={i:{is:'am',are:'am'},he:{am:'is',are:'is',were:'was'},she:{am:'is',are:'is',were:'was'},it:{am:'is',are:'is',were:'was'},you:{am:'are',is:'are',was:'were'},we:{am:'are',is:'are',was:'were'},they:{am:'are',is:'are',was:'were'}}
const modal=new Set("did didn't didnt doesn't doesnt don't dont can can't cannot could couldn't will won't would wouldn't shall should shouldn't must may might".split(' '))
const subjects=Object.keys(be)
export function check(words){
 const w=words.map(x=>x.toLowerCase().replaceAll('’',"'")),issues=[]
 for(let i=0;i<w.length;i++){
 const x=w[i],prev=w[i-1],next=w[i+1],sub=subjects.includes(prev),sing=['he','she','it'].includes(prev)
 const row=irregular.get(x)||base.get(x)||third.get(x)||other.get(x)
 const add=(target,reason,from=i,verb=row?.[1])=>issues.push({from,to:i,original:words.slice(from,i+1).join(' '),target,reason,verb})
 if(modal.has(prev)&&row&&x!==row[0])add(row[0],'조동사 뒤에는 동사원형을 씁니다.')
 else if(['has','have','had'].includes(prev)&&row&&row[1]!==row[2]&&(x===row[1]||irregular.has(x))&&!(x==='got'))add(row[2],'완료형이라면 과거분사를 씁니다.')
 else if(sub&&Object.hasOwn(be[prev],x)&&!['if','wish'].includes(w[i-2]))add(be[prev][x],'주어에 맞는 be동사를 확인하세요.')
 else if(sing&&x==="don't")add("doesn't",'3인칭 단수 현재형을 확인하세요.')
 else if(sub&&!sing&&x==="doesn't")add("don't",'주어에 맞는 조동사를 확인하세요.')
 else if(sing&&base.has(x)&&!['put','cut','hit','hurt','read'].includes(x)&&!['did','can','will','would','could','should','does'].includes(w[i-2]))add(row[3],'현재 시제라면 3인칭 단수 동사형을 씁니다.')
 else if(sub&&!sing&&third.has(x))add(row[0],'현재 시제에서 주어와 동사 형태를 맞춥니다.')
 else if(Object.hasOwn(plural,x))add(plural[x],'복수 명사를 뜻했다면 이 형태를 확인하세요.')
 else if(['more','most'].includes(prev)&&/^(better|worse|best|worst|faster|fastest|bigger|biggest|easier|easiest|taller|tallest|smaller|smallest|happier|happiest|stronger|strongest)$/.test(x))add(x,'이미 비교급이나 최상급인 표현입니다.',i-1)
 else if(irregular.has(x)&&!['a','the','an','to','my','your'].includes(prev)&&(!['seed','payed','putted','runned','flied','costed'].includes(x)||sub))add(row[1],row[0]+'의 과거형을 의도했다면 불규칙 변화를 확인하세요.')
 else if(['two','three','four','five','six','seven','eight','nine','ten','many','several'].includes(prev)&&['child','man','woman','tooth','foot','mouse','goose','book','apple','dog','cat','student','friend','day','year'].includes(x)&&(!next||['are','were','in','on','at','and','with','to','from'].includes(next)))add(({child:'children',man:'men',woman:'women',tooth:'teeth',foot:'feet',mouse:'mice',goose:'geese'})[x]||x+'s','수량에 맞는 복수형을 확인하세요.')
 }
 return issues
}

export const extraForms=Object.fromEntries([...irregular].filter(([x])=>!['seed','payed','flied','putted'].includes(x)).map(([x,row])=>[x,row[0]]))
