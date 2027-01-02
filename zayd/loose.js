// The second look at a sentence: people do not speak in set phrases. The sentence is taken apart into its clauses, the
// words that carry no request are dropped, and what is left is matched by the few words that matter. No DOM here.
const clean = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'ʿʾ`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const FILL = /\b(?:bro|bruv|brother|man|mate|akhi|please|just|um|uh|erm|er|umm|like|yeah|yalla|tayyib|tayib|wallah|wallahi|claude|raf+i+[qk]u?e?|for me|you know|i mean|to be honest|actually|basically|real quick|quickly|quick|kindly|thanks|thank you|subhanallah|astaghfirullah|alhamdulillah|sorry|hey|yo|okay|ok|right then|alright|listen|look)\b/g;
// āyah and sūrah are not English words: what the page's own ear makes of them, where only they would fit
const names = (t) => t.replace(/\b(?:whole|all|full|entire) (?:the )?(?:i|eye) (?:are|or|a)\b/g, 'whole ayah').replace(/\b(whole|full|entire|complete|this|next|last|previous|one|random|the|which|what|my|first|of) (?:ayre|ayer|eyre|ire|iya|ia|aia|ayo|i a|eye a|eye|ayat|ira|aira|hire|ayr|aya)\b/g, '$1 ayah').replace(/\b(whole|this|next|last|previous|the|which|what|wrong) (?:sarah|sora|zura|sir|sera|syria|sorrow|sooner|suura|soora)\b/g, '$1 surah');
const lean = (t) => names(clean(t)).replace(FILL, ' ').replace(/\s+/g, ' ').trim();
// said to, or about, somebody else: never a request to the page
const OTHERS = /\b(?:mum|mom|dad|baba|ammi|abu|uncle|auntie|babe|darling|son|kids?|children|wife|husband|he|she|him|they|roundabout|motorway|exit|yards?|miles?|metres?|traffic lights?|seatbelt|petrol|dinner|lunch|breakfast|food|coffee|tea|water|milk|bread|shops?|shopping|window|door|phone|call you|call me|text (?:me|him|her)|meeting|office|school|homework|essay|assignment|coursework|email|football|match|film|movie|song|music|podcast|news|weather|parking|parked?|car park|cards?|ask someone|headlines|menu|branch|address|bill|doctor|appointment|sat ?nav|music|jacket|coat|bins?|shoes?|kitchen|garden|money|pounds?|maghrib|isha|asr|fajr|dhuhr|zuhr|flight|train|bus|boss)\b/;
const AY = '(?:ayah?s?|ayat|aya|verses?|ayahs)', SU = '(?:surah?|sura|surat|chapter)';
const r = (s) => new RegExp(s.replace(/AY/g, AY).replace(/SU/g, SU));
// [name, needs, must not have]. The first that fits wins; all are tried on one short clause (12 words at most).
const RULES = [
  ['next', r('^(?:youll |you will |youre |i |ill )?(?:(?:have|need|going|gonna|want)(?: you)?(?: have)? (?:to )?)?help(?: me)? (?:me )?with (?:this|that|it)(?: (?:one|bit|part|AY))?$')],
  ['whole', r('\\b(?:read|recite|play) (?:it|this|that) (?:all )?(?:from (?:the )?start to (?:the )?(?:finish|end)|all the way through)\\b|\\bforg[eo]t(?:ten)? (?:the|this|that) (?:whole )?AY\\b')],
  ['start', r('^how does (?:this|the|that) AY (?:stop|store|stopped|star|stand)$')],
  ['where', r('^which (?:i|eye|ire|air) (?:am|m|im|are)\\b(?: (?:i|am|on|im|in))*$|\\b(?:what|tell me|whats|which|give me)\\b.*\\b(?:AY|verse) number\\b')],
  ['check', r('\\b(?:was|is) (?:that|this|the) (?:AY|word|bit|part|one) (?:right|correct|ok|good|wrong)\\b|\\bif (?:that|it|this) (?:was|is|sounded) (?:right|correct|wrong|good|ok)\\b|^have i (?:made|missed|got|slipped|said)\\b.*\\b(?:mistakes?|slips?|anything|something|wrong|it)\\b')],
  ['wrong', r('\\bi (?:didnt|did not|never) (?:make|made|get) (?:a |any |it |that )?(?:mistakes?|slips?|wrong)\\b')],
  ['mistakes', r('^(?:which|what) (?:ones?|parts?|AY|words?|bits?) (?:did|do|have) i (?:get|got|gotten) wrong\\b')],
  ['score', r('^how did (?:that|it|this) go$|^am i doing$|^am i (?:doing )?(?:alright|all right|ok|well|good|fine|better)$|^(?:am i )?doing (?:alright|all right|ok|well|good)$')],
  ['stop', r('^(?:we|i) can (?:stop|finish|end|leave it)(?: it)?(?: (?:there|here|now|at that))?$|^thats me(?: (?:finished|done))?$')],
  ['resume', r('^(?:lets|shall we) go(?: (?:again|on))$')],
  ['pause', r('^(?:one|1|a) (?:sec|second|minute|min|moment)$')],
  ['turns', r('^(?:lets |shall we |can we )?alternate\\b')],
  ['mistakes', r('\\b(?:work on|go (?:back )?(?:over|through|to)|fix|revisit|redo|do)\\b.*\\bi (?:(?:got|get|keep getting|went) wrong|messed up|slipped|stumbled|struggled)\\b')],
  ['turns', r('\\btake (?:it|them|this) in turns?\\b')],
  ['solid', r('\\b(?:say|read|recite) it (?:and |then |so )?(?:ill|i will|i can|let me) (?:copy|repeat|say it|follow)\\b')],
  ['goback', r('\\b(?:redo|let me (?:do|try|read|recite|say)|ill (?:do|try|read))\\b.*\\b(?:last|previous|prior) AY\\b')],
  ['score', r('^(?:(?:give|tell|show) me |whats |hows )?(?:a |the |my )?(?:summary|score|report|progress)(?: (?:so far|now|of that|of this))?$')],
  ['pause', r('^(?:stop|quit|dont) listen(?:ing)?\\b')],
  ['prevsurah', r('\\b(?:go|back|do|read|take)\\b.*\\bSU before$')],
  ['whole', r('^(?:(?:can|could|would) you )?(?:recite|read|play) this(?: one| out)?(?: to me)?$|\\b(?:fatha|fathah|kasra|kasrah|damma|dhamma|dammah|sukoon|sukun|shadda|shaddah|tanween)\\b')],
  ['last', r('\\b(?:where|from where|from the place|from what) (?:did |have )?(?:we|i|ive|weve) (?:had |have )?(?:stop|stopped|finish|finished|left|leave|got up to|end|ended)\\b.*\\b(?:last|yesterday|before|previous|earlier|other day|off)|\\b(?:pick|carry|start|continue)\\b.*\\b(?:left|leave|stopped|finished) (?:it )?(?:off|last|yesterday)|\\b(?:continue|carry on|resume|pick up)\\b.*\\blast (?:time|session|night|one)|\\b(?:left|stopped|finished) off (?:last|yesterday)')],
  ['mistakes', r('\\b(?:go (?:over|through)|review|practi[sc]e|revise|work on|do|show|take me through|read|test me on|quiz me on|lets do|repeat|tell me|run through)\\b.*\\b(?:mistakes?|slips?|errors?|weak (?:spots?|ones?|parts?|points?|AY)|bits? i (?:got|get) wrong|(?:parts?|ones?|places?|AY|bits?|words?) (?:that )?i (?:slip|slipped|got wrong|get wrong|keep|messed up|struggle|struggled|forgot))|\\bwhat (?:do|did|am|have) i (?:keep|always|usually)? ?(?:get|getting|got|slip|slipping|forget|forgetting|mess)\\b.*\\b(?:wrong|on|up|most|mistakes?)?|\\bwhere (?:do|did|am) i (?:keep |always )?(?:slip|slipping|go wrong|going wrong|struggle|make mistakes)|\\bmy (?:weak spots?|mistakes)\\b'), /\bhow many\b|\bdid i get wrong$/],
  ['reciter', r('\\b(?:change|switch|different|another|other|new|swap)\\b.*\\b(?:reciter|qari|qaree|sheikh|shaykh|imam|voice)\\b|\\b(?:have|use|want|put on|switch to|change to|with|play|hear)\\b.*\\b(?:husary|husari|hussary|minshawi|menshawi|minshawy|afasy|afasi|alafasy|mishary|mishari|sudais|sudays|abdul ?basit|abdel ?basit|shuraim|shuraym|shatri|rifai|tablawi)\\b')],
  ['slower', r('\\b(?:slow|slower|slowly)\\b(?: (?:it )?down)?|\\btoo (?:fast|quick)\\b|\\bnot so fast\\b'), /\b(?:car|traffic|lane|driving|drive|guy|cars|road|internet|very|so slow)\b/],
  ['faster', r('\\b(?:faster|speed (?:it )?up|quicker|too slow)\\b'), /\b(?:car|traffic|lane|driving|drive|route|way|road|internet)\b/],
  ['begin', r('^(?:you )?(?:start|begin|go) (?:first|(?:and )?(?:ill|i will|and ill) (?:follow|carry|continue|go|join|take))|^you (?:start|begin|go first)\\b|\\bgive me (?:the |a )?(?:first word|start|opening|beginning|intro)\\b.*\\b(?:ill|i will|go|carry)|^(?:start|kick|get|set) (?:me|us|it) (?:off|going|started)$')],
  ['before', r('\\b(?:one|AY|verse) (?:right |just )?before\\b|\\b(?:last|previous|prior) AY\\b.*\\b(?:say|said|was|again|go|is)|\\b(?:what|how)\\b.*\\b(?:last|previous) AY\\b|\\bthe AY before$|\\b(?:read|say|play|repeat|hear|give)\\b.*\\b(?:last|previous|prior) AY\\b'), r('\\bAY before (?:i|we|you)\\b')],
  ['nextayah', r('\\bnext AY\\b|\\bAY (?:after|(?:that )?comes (?:next|after))\\b|\\bfollowing AY\\b')],
  ['nextsurah', r('\\b(?:next|following) SU\\b|\\bSU after (?:this|that)')],
  ['prevsurah', r('\\b(?:go|back|do|read|take)\\b.*\\b(?:previous|last) SU\\b|\\bSU before (?:this|that)\\b')],
  ['surah', r('\\b(?:start|restart|do|read|begin)\\b.*\\bSU\\b.*\\b(?:again|over|from the (?:start|top|beginning))\\b|\\bfrom the (?:start|top|beginning) of (?:the |this )?SU\\b')],
  ['solid', r('\\b(?:repeat|say it|recite) after\\b|\\b(?:until|til|till)\\b.*\\b(?:get it|got it|solid|perfect|right|know it|memori[sz]ed?|down)\\b|\\b(?:drill|memori[sz]e|learn|solidify|nail|lock in)\\b.*\\b(?:this|it|AY)\\b|\\bkeep (?:repeating|going over|reading)\\b.*\\b(?:this|it|AY)\\b'), /\b(?:driving|home|there)\b/],
  ['whole', r('\\b(?:read|recite|say|play|give|hear|do|go)\\b.*\\b(?:whole|full|entire|complete|rest of (?:the|this))\\b.*\\b(?:AY|thing|it|one)\\b|\\b(?:read|recite|play|hear)\\b.*\\b(?:this|the|that|my) AY\\b|\\b(?:AY|verse)\\b.*\\b(?:all of it|in full|full thing|the whole)\\b|^whats (?:the|this|my) (?:whole |full )?AY\\b|^(?:remind me|tell me)\\b.*\\b(?:whole|this|the) AY\\b'), r('\\b(?:page|start|first|beginning|number|random|next|last|previous|before)\\b|\\bfrom AY\\b')],
  ['start', r('\\b(?:how|hows|what)\\b.*\\bAY\\b.*\\b(?:start|starts|begin|begins)\\b|\\b(?:start|beginning|first (?:few )?words?|opening) (?:of|to|in) (?:the|this|that|my)? ?AY\\b|^start (?:of )?(?:the |this |that )?AY\\b')],
  ['left', r('\\bhow (?:many|much|far|long)\\b.*\\b(?:left|to go|remaining|remain|until the end|till the end|from the end)\\b'), /\b(?:ticket|box|in the|on the|time|battery|till we|until we|there)\b/],
  ['score', r('\\bhow\\b.*\\b(?:am i|did i|have i|was i|im) (?:doing|do|done|going|getting on)\\b|\\bhow many (?:mistakes|slips|errors|times)\\b|\\bhow(?: was| is|s) (?:that|it going|my (?:recitation|reading|reciting|revision|hifz))\\b')],
  ['check', r('\\b(?:was|is) (?:that|it|this) (?:right|correct|ok|good)\\b|\\bdid i (?:say|read|get|recite|do)\\b.*\\b(?:right|correctly|correct|properly|wrong)\\b|\\bwhat did i (?:get|do|say|read) wrong\\b|\\bwhere did i (?:slip|go wrong|make)\\b|\\bdid i (?:slip|make a mistake|miss)\\b|^(?:is|was) there a (?:mistake|slip)|^(?:did i )?miss (?:a|any) words?\\b')],
  ['wrong', r('\\bi (?:said|read|recited|got|did say) (?:it|that|this) (?:right|correctly|correct|properly|fine)\\b|\\b(?:wasnt|was not|isnt|not) (?:a )?(?:mistake|slip|wrong)\\b|\\byou (?:misheard|heard (?:it|me|that) wrong|got (?:it|me|that) wrong|didnt hear me)\\b|\\bi was right\\b|\\bi did say (?:that|it)\\b')],
    ['page+', r('\\bnext page\\b|\\b(?:turn|flip) the page\\b|\\bpage (?:after|forward)\\b')], ['page-', r('\\b(?:previous|last) page\\b|\\bback (?:a|one|1) page\\b|\\bpage (?:before|back)\\b')],
  ['turns', r('\\b(?:take|do|taking|alternate|swap) turns?\\b|\\b(?:you|i|ill|youll) (?:read|do|say|recite) (?:one|an AY|the first)\\b.*\\b(?:i|you|ill) (?:read|do|say|recite)\\b|\\bone each\\b|\\bback and forth\\b')],
  ['free', r('\\b(?:stop|end|finish|no more|enough)\\b.*\\b(?:test|testing|quiz|quizzing|turns|repeating)\\b|\\bnormal (?:mode|revision|again)\\b|^(?:go )?back to normal\\b|\\bjust (?:listen|follow)\\b|\\blet me (?:read|recite|do it) (?:on my own|myself|alone)\\b')],
  ['louder', r('\\b(?:louder|speak up|volume up|turn (?:it|yourself|that|the volume) up|cant hear (?:you|it|him|anything)|too quiet|barely hear)\\b'), /\bcan you hear\b/],
  ['quieter', r('\\b(?:quieter|softer|lower your voice|volume down|turn (?:it|yourself|that|the volume) down|too loud|so loud|bit loud|less loud)\\b')],
  ['stop', r('\\b(?:thats|that is|thatll be|thats me|im|i am|were|we are|lets|ill|ive) (?:enough|it|all|done|finished|finish|stop|end|call it)\\b.*\\b(?:today|now|tonight|session|there|here|day|up)\\b|\\b(?:end|finish|stop|close) (?:the |this |my )?(?:session|revision)\\b|\\bthat(?:ll| will) do\\b|\\b(?:leave|stop|end|finish) it (?:there|here)\\b|^(?:khalas|enough|im done|im finished|thats it for|thats enough|thats all)(?: (?:enough|thats|it|now|for|today|the day|here))*$'), /\b(?:there soon|at the|testing)\b/],
  ['resume', r('^(?:(?:im|i am) back|lets (?:go|continue|carry on|get back|crack on|keep going)|carry on|continue|keep going|back to it|where were we|ready|im ready|go ahead)(?: (?:now|then|again|lets|carry on|continue|to it|ready|with it|revising|reading))*$')],
  ['pause', r('^(?:pause|stop it there|wait|hold on|hang on|give me)(?: (?:a|one|1) (?:sec|second|minute|min|moment)| (?:a|one|for|there|here|now|it|the|session|sec|second|seconds|minute|min|moment|bit|two|stop|wait|on|hold|that|while))*$')],
  ['pick', r('^(?:you (?:pick|choose|decide|suggest)|(?:pick|choose|suggest|recommend)\\b.*\\b(?:something|one|anything|SU|juz))')],
  ['next', r('^(?:was|whats|watch|wets|what|wheres|west|whos) (?:the )?(?:next|necks?|nex|nest)$|\\bnudge me\\b|\\b(?:dont|cant|do not|cannot) (?:remember|recall|think)\\b.*\\b(?:comes|goes|here|next|after)\\b|\\bhelp me with (?:this|that|it)\\b|^(?:start|begin) it$|\\bwhat was it after\\b|\\b(?:next|following) (?:words?|bit|part|line|phrase|one)\\b|\\bwhats? (?:is |does )?(?:next|after|comes? (?:next|after)|coming)\\b|\\b(?:im |i am |i got |ive got |im getting )?(?:stuck|lost)\\b|\\b(?:give|need|got|want|have)\\b.*\\b(?:hint|clue|help|nudge|prompt)\\b|\\bhelp (?:me )?(?:out|here|me)\\b|\\b(?:how|where) (?:does|do|did) (?:it|this|that|the AY|i) (?:carry on|continue|go|go on|go next|go from here)\\b|\\b(?:mind|head|brain)\\b.*\\b(?:blank|gone|empty)\\b|\\b(?:ive |i have |i |i always |i keep )(?:forgot|forgotten|forget|forgetting|blanked)\\b(?: .{0,30})?$|\\bcant (?:remember|recall|think)\\b|\\bi (?:dont|do not|dunno|really dont) (?:know|remember)(?: (?:it|this|this bit|this one|the rest|what comes next|the next.*))?$|\\btip of my tongue\\b|\\bi know (?:this|it)\\b.*\\b(?:but|wait|hold)\\b|^(?:and )?then what$|^go on(?: then)?$'), /\b(?:turn|turning|left|week|time|month|year|door|wallet|keys?|to|about|name|number|address|password|jacket|exit|day|way|who|why|whether|if)\b/],
  ['where', r('\\bwhere (?:am i|are we|was i|were we|did i get|have i got)\\b(?! going)|\\b(?:which|what) (?:AY|SU|juz|page|verse number|number)\\b.*\\b(?:am i|are we|is (?:this|it|that)|was that|im|were)\\b|\\bwhats this SU\\b|^(?:was|what|whats|which|whose) SU (?:as|is|has) (?:this|it)\\b')],
  ['ayah', r('\\b(?:say|read|play|repeat|do|go|run|hear|give me)\\b.*\\b(?:again|one more time|once more|another time)\\b|^(?:repeat|again please|one more time|once more|come again|pardon|what was that|say what)(?: (?:that|it|this|one|again))*$|\\b(?:didnt|missed) (?:catch|hear|get) (?:that|it|you)\\b'), /\b(?:tomorrow|later|next week|never|dont|surah|sura|start)\b/],
  ['return', r('\\b(?:wrong|different|other) (?:SU|place|page|juz)\\b|\\bback to where (?:i|we) (?:was|were)\\b|\\bi didnt (?:change|ask|say)\\b.*\\b(?:SU|that|page)\\b|\\bnot (?:here|this one|there)\\b.*\\bback\\b')],
];
const TO = { 'page+': { name: 'page', rel: 1 }, 'page-': { name: 'page', rel: -1 }, pick: { name: 'suggest' }, goback: { name: 'back' }, begin: { name: 'next' } };
function one(clause) {
  const t = lean(clause); if (!t || t.split(' ').length > 12) return null;
  for (const [name, re, not] of RULES) if (re.test(t) && !(not && not.test(t))) return TO[name] || { name };
  return null;
}
export const clauses = (text) => text.split(/[,.?!;:…]+|\s-\s|\b(?:so let me|so lets|so let's|but anyway)\b/i).map((x) => x.trim()).filter(Boolean);
// strict: the older, exact reading, tried on each clause first
export function loosely(text, strict) {
  const all = clean(text); if (!all || all.split(' ').length > 34 || OTHERS.test(all)) return null;
  const list = clauses(text); if (list.length > 1 && all.split(' ').length <= 12) { const c = one(text); if (c) return c; }
  // the end of the sentence counts most; what came before it only in a short one that does not end in another question
  const back = all.split(' ').length <= 14 && !/\?\s*$/.test(text) ? list.length - 4 : list.length - 1;
  for (let k = list.length - 1; k >= Math.max(0, back); k--) { const said = lean(list[k]); if (!said) continue; const c = (said.length > 2 && strict(said)) || one(list[k]); if (c && c.name === 'pause' && list.some((x) => { const y = one(x); return lean(x) && !(y && y.name === 'pause'); })) continue; if (c) return c; }
  return null;
}
const WHO = [[1001, /^(?:um+ |uh+ |the |sheikh |shaykh |yeah |i said |its |that )*ah?me?a?d(?: please)?$|\breciter ah?me?a?d\b|\b(?:sheikh|shaykh) ah?me?a?d$|n[ou]f+a+[iy]?(?:[sz]|th)|\bnafis\b/], [6, /hus+ar[iy]/], [9, /m[aie]n?shaw[iy]|\bs[ai]d+(?:ee|i|ia)q\b/], [7, /af+as[iy]|mis?har[iy]|mas+er[iy]|mashar[iy]|mashawi/], [2, /abd[aeiou]?l ?ba+s+[aeio]t+/], [3, /suda[iy]?s|su days|sudes/], [10, /shu?r+(?:a+[iy]?|ee?|i|ay)m\b/], [4, /shat+[ei]?r+(?:[iy]|ee)/], [5, /rif+a+[iey]+/], [11, /tablaw[iy]/]];
// A reciter's name as it was heard: one it has (id), one it is probably (maybe), or one it does not have (none)
const NOTHERE = /\bajm[iy]\b|dos+ar[iy]|dus+ar[iy]|mu+a[iy]?q|maher|mahir|ghamd[iy]|juhan[iy]|luha[iy]dan|qatam[iy]|buda[iy]r|huda?[iy]f[iy]|huzayf|\bayy?u+b\b|jaber|jabir|idr[ei+]+s ab|abkar|balushi|hazza|islam sob|raad|tun[ae]ij|sahl yas|zah?ran|turk[iy]/;
const CLOSE = [[6, 'husari'], [6, 'husary'], [9, 'minshawi'], [9, 'minshaoui'], [9, 'minshawy'], [9, 'menshowi'], [7, 'afasi'], [7, 'alafasi'], [7, 'mishari'], [2, 'basit'], [2, 'abdulbasit'], [3, 'sudais'], [3, 'sudeis'], [10, 'shuraim'], [10, 'shuraym'], [4, 'shatri'], [5, 'rifai'], [11, 'tablawi']], apart = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = r; } return p[b.length]; };
export function whoIs(text) {
  const t = clean(text), id = reciterIn(text); if (id) return { id }; if (NOTHERE.test(t)) return { none: true };
  if (/\b(?:teach\w*|slow(?:er|est)?|muallim)\b/.test(t)) return { id: 12 }; if (/\b(?:haram|makkah?|mecca)\b/.test(t)) return { maybe: 3 }; if (/\bkuwait\w*\b/.test(t)) return { maybe: 7 }; if (/\begypt\w*\b/.test(t)) return { maybe: 9 };
  const w = t.split(' ').filter((x) => !/^(?:al|the|sheikh|shaykh|that|this|one|guy|what|about|please|like|with|want|just|yeah|maybe|some|said|muham+ad|ahmed|ahmad|abdul|abu|saud)$/.test(x)); let best = [9, 0];
  for (let k = 0; k < w.length; k++) for (const x of [w[k], w[k] + (w[k + 1] || '')]) if (x.length > 4) for (const [n, y] of CLOSE) { const d = apart(x.replace(/^al/, ''), y) / y.length; if (d < best[0]) best = [d, n]; }
  return best[0] <= 0.36 ? { maybe: best[1] } : {};
}
export const reciterIn = (text) => { const t = clean(text), x = WHO.find(([, re]) => re.test(t)); return x ? x[0] : 0; };
// numbers said in words become figures where a number is expected
const N = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const W = '(?:' + [...N, ...TENS, 'hundred', 'a hundred', 'and'].join('|') + ')';
export const figures = (text) => text.replace(new RegExp(`\\b((?:ayah?|ayat|verse|juz|page|part)(?: number)?,? )(${W}(?:[ -]${W})*)\\b`, 'gi'), (all, a, w) => {
  let v = 0, cur = 0; const said = w.toLowerCase().split(/[ -]/); if (said.length > 1 && /^(?:one|two)$/.test(said[0]) && (TENS.includes(said[1]) || N.indexOf(said[1]) > 8)) said.splice(1, 0, 'hundred');      // "two fifty five" is 255
  for (const x of said) { if (x === 'hundred') cur = (cur || 1) * 100; else if (N.includes(x)) cur += N.indexOf(x) + 1; else if (TENS.includes(x)) cur += (TENS.indexOf(x) + 2) * 10; } v += cur; return v ? a + v : all;
});
// Is it the page he is speaking to, though what he wants is not clear? Then it asks him to say it again.
export const addressed = (text) => { const t = clean(text), n = t.split(' ').length; return n >= 3 && n <= 18 && !OTHERS.test(t) && (/\b(?:ayah?s?|ayat|sur[ah]+|verses?|juz|quran|recit\w*|revis\w*|memori[sz]\w*|sheikh|qari|mushaf|basmala)\b/.test(t) || /^(?:(?:ok|okay|so|right|yo|bro|and|now) )*(?:can|could|would|will) you (?:please )?(?:read|say|play|repeat|give|tell|start|go|skip|show|test|help|change|stop|make|take)\b/.test(t)); };
// "the thirtieth āyah" is āyah 30; "I'll do twenty-six today" is a juz
const ORD = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth'.split(' '), TENTH = 'twentieth thirtieth fortieth fiftieth sixtieth seventieth eightieth ninetieth'.split(' ');
export const ordinals = (text) => text.replace(new RegExp(`\\b((?:from|to|with|at|read|start|play) (?:the )?)(?:(${TENS.join('|')})[ -])?(${[...ORD.slice(2), ...TENTH].join('|')}|\\d{1,3}(?:rd|th|st|nd)) (ayah?|ayat|verse)\\b`, 'gi'), (all, a, t, o) => { const x = o.toLowerCase(), v = parseInt(x) || (ORD.includes(x) ? ORD.indexOf(x) + 1 : (TENTH.indexOf(x) + 2) * 10); return `${a}ayah ${(t ? (TENS.indexOf(t.toLowerCase()) + 2) * 10 : 0) + v}`; })
  .replace(/^((?:(?:ok|okay|so|right|alright|today),? )*(?:i'?ll|i will|let'?s|i want to|i'?m going to) (?:do|revise|read) )((?:twenty|thirty)?[ -]?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty)|[12]?\d|30)((?: (?:today|tonight))[.!?]?)$/i, '$1juz $2$3');
