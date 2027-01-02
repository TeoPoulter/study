// Turns what the English recogniser heard into a command. Strict by design: a short utterance that is not clearly
// a command is nothing. No DOM here: the test bank uses the same code.
import { answerTo } from './reply.js';
import { portionIn } from './portion.js';
import { loosely, figures, ordinals } from './loose.js';
const NUM = { zero: 0, one: 1, won: 1, first: 1, two: 2, to: 2, too: 2, second: 2, three: 3, third: 3, four: 4, for: 4, fourth: 4, five: 5, fifth: 5, six: 6, sixth: 6, seven: 7, seventh: 7, eight: 8, ate: 8, eighth: 8, nine: 9, ninth: 9, ten: 10, tenth: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
export function numberIn(words, strict = false) {        // "one hundred and three" -> 103
  let v = 0, cur = 0, any = false, part = 0;      // part: "two fifty five" is 255
  for (const w of words) {
    if (/^\d+$/.test(w)) { cur = part && +w > 9 && +w < 100 ? part * 100 + +w : cur + +w; part = !any && /^[12]$/.test(w) ? +w : 0; any = true; } else if (w === 'hundred') { cur = (cur || 1) * 100; any = true; }
    else if (w in NUM && !(strict && !any && ['to', 'too', 'for', 'won', 'ate'].includes(w))) { cur = part && NUM[w] > 9 ? part * 100 + NUM[w] : cur + NUM[w]; part = !any && (w === 'one' || w === 'two') ? NUM[w] : 0; any = true; continue; } else if (w === 'and' && any) { part = 0; continue; } else if (any) break;
  }
  v += cur; return any && v > 0 ? v : null;
}
const plain = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// how an Arabic name sounds in an English mouth: consonants in broad groups, vowels nearly ignored
function sound(t) {
  return plain(t).replace(/ /g, '').replace(/ph/g, 'f').replace(/[ck]h|gh|h/g, 'h').replace(/th|dh|z/g, 's').replace(/sh|ch/g, 's').replace(/[qckg]/g, 'k').replace(/x/g, 'ks').replace(/j/g, 'j').replace(/[td]/g, 't').replace(/[pb]/g, 'b').replace(/[vw]/g, 'w')
    .replace(/[aeiouy]+/g, 'a').replace(/(.)\1+/g, '$1');
}
function dist(a, b) {                                 // vowels cost little, consonants a lot
  const c = (x) => x === 'a' ? 0.35 : x === 'h' ? 0.5 : 1; let p = [0]; for (const x of b) p.push(p[p.length - 1] + c(x));
  for (let i = 1; i <= a.length; i++) { const r = [p[0] + c(a[i - 1])]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(p[j] + c(a[i - 1]), r[j - 1] + c(b[j - 1]), p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : Math.max(c(a[i - 1]), c(b[j - 1])))); p = r; }
  return p[b.length];
}
const NICK = {52: ['tur', 'at tur', 'toor', 'ator', 'at tor', 'ad dor'], 53: ['najm', 'anajim', 'an najim', 'najim'], 18: ['kahf', 'khaf', 'al khaf', 'al kaf', 'al calf', 'al kalf', 'calf', 'kaff', 'caff', 'carf'], 1: ['fatiha', 'the opening'], 23: ['muminun', 'mominoon', 'muminoon', 'mounoun'], 26: ['shuara', 'ash wara', 'shaara', 'to shaara'], 48: ['fath', 'fateh', 'fatah'], 64: ['taghabun', 'taghabur', 'taghaban', 'tagabun', 'tharabun'], 15: ['hijr', 'hijar', 'hair', 'hajjur'], 4: ['nisa', 'nisaa'], 71: ['nuh', 'nooh'], 103: ['asr', 'esser', 'asser', 'asar', 'essar', 'acer'], 2: ['bakara'], 9: ['tawba', 'baraah', 'torber', 'tobah', 'tauba', 'towba'], 17: ['bani israil', 'isra', 'isher', 'israab', 'isra ab'], 20: ['taha', 'ta ha'], 93: ['duha', 'dhuha', 'doha', 'ad duha'], 32: ['sajda', 'sajdah', 'assetter', 'sajida'], 36: ['yaseen', 'ya sin', 'yasin', 'ya seen', 'yasir'], 38: ['saad', 'sod', 'sal'], 40: ['ghafir', 'mumin'], 41: ['fussilat', 'ha mim sajda'], 47: ['muhammad', 'qital'], 50: ['qaf', 'kaaf', 'calf'], 55: ['rahman', 'ar amon', 'ar mand', 'ar man', 'ar min', 'al mond', 'ar m and'], 56: ['waqiah', 'wakia'], 62: ['jumuah', 'juma', 'jumura', 'jumah', 'jumua'], 67: ['mulk', 'tabarak'], 68: ['qalam', 'noon'], 76: ['insan', 'dahr'], 78: ['naba', 'amma'], 79: ['naziat'], 94: ['sharh', 'inshirah'], 97: ['qadr', 'qadah', 'kadar', 'cadre', 'qadar'], 98: ['bayyinah'], 99: ['zalzalah', 'zilzal'], 108: ['kawthar', 'kotal', 'kothar', 'kausar', 'kawsar', 'cowther'], 111: ['masad', 'lahab'], 112: ['ikhlas', 'qul huwallahu ahad'], 3: ['muran', 'al muran', 'imraan'], 5: ['maida', 'mader', 'mehida', 'maidah'], 31: ['lachman', 'lukman', 'lockman', 'luckman'], 39: ['sumo', 'zoomer', 'zumar', 'zuma'], 75: ['khiyama', 'kiyama', 'qiyama', 'kriyama'], 84: ['inchiquette', 'inshikak', 'inshiqak'], 85: ['burridge', 'burooj', 'barouj'], 89: ['fadger', 'fudger', 'fajar'], 92: ['lail', 'layl', 'lael', 'leil'], 101: ['grayer', 'karia', 'qaria'], 69: ['hakka', 'haka', 'haqqa'], 70: ['maharaj', 'maarij', 'maraj'], 107: ['murne', 'mahon', 'maoon', 'maun'], 87: ['aala', 'a la'], 46: ['ahkaf', 'akhaf', 'ahqaf'], 59: ['hashir', 'hasher'], 58: ['mujadila', 'mujadala'], 80: ['abasa', 'wabas'], 90: ['balad']};
const JUZNICK = { tabarak: 29, tabaraka: 29, amma: 30, ama: 30 };
let names = null, surahNames = [];
export function setSurahs(list) {                     // [{n, en}]
  surahNames = list.map((s) => [s.n, [s.en, ...(NICK[s.n] || [])]]);
  names = []; for (const s of list) for (const x of [s.en, s.en.replace(/^(al|an|ar|as|ash|at|ad|adh|az)-/i, ''), ...(NICK[s.n] || [])]) { const k = sound(x); if (k.length >= 2) names.push({ n: s.n, k, long: plain(x).replace(/ /g, '').length }); }
}
// the name as it is spelt, before any guessing by sound
function spelled(text, all = false) {                    // all: the name and nothing after it
  const bare = (x) => plain(x.replace(/[ʿʾʼ‘’'`]/g, '')).replace(/^(?:al|an|ar|as|ash|at|ad|adh|az) (?=.)/, '').replace(/ /g, '').replace(/(.)\1+/g, '$1').replace(/h$/, ''), w = plain(text.replace(/[ʿʾʼ‘’'`]/g, '')).split(' ').filter(Boolean);
  for (let k = Math.min(4, w.length); k >= (all ? w.length : 1); k--) { const t = bare(w.slice(0, k).join(' ')); if (t.length < 2) continue; const hit = surahNames.find(([, l]) => bare(l[0]) === t) || (t.length > 3 && surahNames.find(([, l]) => l.some((x) => bare(x) === t))); if (hit) return hit[0]; } return 0;
}
// a sūrah asked for with its name spelt out, whatever the word before it came out as ("Cote ser al-kaf"). 0: no name stands there
export function writtenIn(text) {
  const bare = (x) => plain(x.replace(/[ʿʾʼ‘’'`]/g, '')).replace(/ /g, '').replace(/h$/, ''), m = /^(?:\S+ ){0,3}?(?:\S*s[aeiouy]+r+[aeiouy]*h?|do|open|read|recite|(?:go|co|back|on|over|switch|jump|skip|move|change|turn) to|start) ((?:al|an|ar|as|ash|at|ad|adh|az) ?.{3,20})$/.exec(plain(text.replace(/[ʿʾʼ‘’'`]/g, '')));
  const hit = m && surahNames.find(([, l]) => l.some((x) => /^(?:al|an|ar|as|ash|at|ad|adh|az)[ -]/i.test(x) && bare(x) === bare(m[1]))); return hit ? hit[0] : 0;
}
// the first word of what followed "sūrah", with its article: "al" on its own sounds like Al-Aʿlā
const leadName = (t) => { const w = t.split(' '); return /^(?:al|an|ar|as|ash|at|ad|adh|az|a|el|ul)$/i.test(w[0]) && w.length > 1 ? w[1] : w[0]; };
export function surahIn(text, sure = false) {
  if (sure) { const n = spelled(text); if (n) return n; }
  if (!names) return null; const w = plain(text.replace(/[ʿʾʼ‘’'`]/g, '')).replace(/^(?:al|an|ar|as|ash|at|ad|adh|az|ul|el) (?=\S{2,})/, '').split(' ').filter(Boolean); let best = null, second = 9;      // the article on its own would match Al-Aʿlā
  for (let i = 0; i < Math.min(3, w.length); i++) for (let j = i + 1; j <= Math.min(w.length, i + 4); j++) {
    const skip = i + (w.length - j); const k = sound(w.slice(i, j).join('')); if (k.length < 2) continue;
    for (const s of names) { const d = dist(k, s.k) / Math.max(2, Math.max(k.length, s.k.length)) + skip * 0.07; if (!best || d < best.d) { if (best && best.n !== s.n) second = best.d; best = { n: s.n, d }; } else if (s.n !== best.n && d < second) second = d; }
  }
  return best && best.d <= (sure ? 0.36 : 0.16) && second - best.d > 0.02 ? best.n : null;
}
// "sūrah" and "āyah" are not English words, so the recogniser writes whatever is nearest: sir, server, eye, hour
const AYAH = '(?:ayah|ayahs)', SURAH = '(?:surah)', JUZ = '(?:juz)';
const LIKE_S = /^(?!sire$)(?:s[aeiouy]+r+[aeiouy]*(?:h|r|n|p|f|t|s|v[ae]r|ver|ge)?|s[aeiouy]*rr?[ae]h?|z[ae]ra|seurat|sword|sura\w?|suit|sewer|sower|soda|syrah?|sue ?ra|serah|chapter|aura|sirrah)$/;
const LIKE_A = /^(?:i|my|ay|eye|eyes|iya|ayah?s?|aye?r|ayat|aia|ayo|air|iron|hour|our|hire|higher|ire|lie|lia|liar|layer|area|idea|ie|ia|isle|aisle|island|ireland|a?yah?|yeah|year|verse|via|either|iowa|isla|ire|hiya|ayla|side|sire|line|aria|iris|tire|tyre|dire|diet|ira|irra|aye|scire|diar|ill|hires|aya|ayer|iare|ior|ire)$/;
const LIKE_J = /^(?:juz|jews?|juices?|jus|jooz|joos|just|june|jaws|goose|chews|choose|part|jazz|use|zoos?|jess|jers|jizz|drews|dues|juicy|jose|jules|joe|does|she|Jews)$/;
function steady(t) {                                  // write the three Islamic words one way, by where they stand
  let w = t.replace(/^((?:\S+ ){0,3}(?:to|do|start|goto) )s[aeiouy]+rr?[aei]?((?!v)[b-df-hj-np-tv-z][a-z]{2,}|y[a-z]{3,})\b/, '$1surah $2').replace(/\b([a-z])-?(\d+)\b/g, '$1 $2').replace(/\bi e\b/g, 'ie').replace(/\bsue (?:ra|rah)\b/g, 'surah').replace(/\beye (?:a|ah|er)\b/g, 'ayah').split(' ');
  const near = /^(?:the|this|that|next|previous|last|one|a|whole|full|which|what|to|from|at|start|goto|restart|begin|repeat|skip|on|lets|do|jump|open|rest|of|following|into|read|start|go)$/;
  return w.map((x, i) => {
    const b = w[i - 1] || '', first = i === 0, n = w[i + 1] || '';
    if (LIKE_S.test(x) && (first || near.test(b))) return 'surah';
    if (LIKE_A.test(x) && !(x === 'i' && /^(?:am|was|said|read|dont|do|have|cant|need|forgot|forget|didnt)$/.test(n)) && ((first && numberIn(w.slice(1), true) !== null && !/^(?:want|need|have|think|said|got|saw|will)$/.test(n) && w.length < 7) || /^(?:the|this|that|previous|last|next|one|whole|full|which|what|to|from|at|an?|repeat|every)$/.test(b) && x !== 'my') || (x === 'my' && numberIn(w.slice(i + 1), true) !== null)) return 'ayah';
    if (LIKE_J.test(x) && (first || near.test(b)) && (numberIn(w.slice(i + 1), true) !== null || /^t[aeiou]b/.test(n) || /^am+a/.test(n))) return 'juz';
    return x;
  }).join(' ');
}
const R = (s) => new RegExp('^(?:' + s.replace(/AYAH/g, AYAH).replace(/SURAH/g, SURAH).replace(/JUZ/g, JUZ) + ')$');
const RULES = [
  ['before', R('(?:(?:and|so|ok|okay|um|uh|now) )*(?:what|whats|what is|how did) (?:came|come|comes|can|was|went|goes) (?:before|just before)(?: (?:it|that|this|this one|this AYAH|that AYAH))?|(?:what|whats|what is|what was) (?:the )?(?:last|previous|one before|AYAH before)(?: AYAH| one)?(?: again)?|(?:read|say|play|give) (?:me )?(?:the )?(?:last|previous) AYAH(?: again)?|(?:the )?(?:last|previous) AYAH(?: please)?|(?:the )?AYAH before(?: (?:this|that|it))?|whats before (?:this|that|it)|what was before(?: (?:this|that|it))?|what was the AYAH before(?: (?:this|that|it))?')],
  ['start', R('(?:(?:and|so|ok|okay|um|uh|now) )*(?:what|whats|what is|how) (?:is |was )?(?:the )?(?:start|starts|stars|beginning|first (?:word|words|part|bit)) of (?:the |this |that )?AYAH(?: again)?|how does (?:the |this |that )?AYAH (?:start|begin)(?: again)?|how does it (?:start|begin)|(?:give me |read |say )?(?:the )?(?:start|starts|stars|beginning) of (?:the |this |that )?AYAH|(?:what|whats) the first word(?: of (?:the |this )?AYAH)?')],
  ['nextayah', R('(?:(?:and|so|ok|okay|um|uh|now) )*(?:what|whats|what is) (?:the )?next AYAH(?: again)?|(?:how does |what comes in )?(?:the )?next AYAH(?: (?:start|begin|go|please))?|what comes after (?:this|that|the) AYAH|(?:read|say|give me) (?:me )?(?:the )?next AYAH|(?:the )?start of the next AYAH')],
  ['whole', R('(?:(?:and|so|ok|okay|um|uh|now) )*(?:what|whats|what is|whats) (?:the |this |that )?(?:whole |full |entire )?AYAH(?: again)?|what is (?:it|the answer)(?: again)?|(?:now )?what is it what is the answer|(?:read|say|play|give) (?:me )?(?:the |this |that )?(?:whole |full |entire )AYAH(?: again| please)?|(?:the )?(?:whole|full|entire) AYAH(?: please)?|how does (?:the |this )?AYAH go(?: again)?|read (?:me )?(?:the |this )AYAH(?: please)?')],
  ['left', R('how many (?:AYAH|eyes|ires|verses|lines|more)(?: are)? (?:left|to go|remaining)(?: .*)?|how much (?:is )?left(?: .*)?|how far (?:am i|are we)(?: .*)?|how (?:long|much) (?:is )?(?:left|to go)(?: .*)?')],
  ['stop', R('(?:please )?(?:stop listening|stop now|stop the session|(?:end|finish|stop) (?:the |this |my )?(?:session|revision)|(?:(?:im|i am|and) )?(?:done|finished) for (?:today|to day)|(?:im|i am) (?:done|finished)(?: now)?|(?:thats|that is) (?:enough|it) for (?:today|now)|(?:thats|that is) enough|(?:(?:ok|okay|so|right|well|um) )*(?:can|could|shall|should|may) (?:we|i) (?:please )?(?:stop|finish|end)(?: (?:it|this))?(?: (?:here|there|now|please|for now))*)')],
  ['solid', R('(?:let me |ill |can i )?repeat after (?:me|you)|(?:lets )?(?:drill|practi[sc]e|learn|solidify|memori[sz]e) (?:this|the|that) AYAH(?: .*)?|(?:keep going |repeat |again |do it )?until (?:its|it is|ive got it|i get it)(?: (?:solid|right|perfect))?|make (?:it|this) solid|three times')],
  ['nextsurah', R('(?:(?:lets|let us) )?(?:(?:skip|go|move|jump|do) (?:on )?(?:to )?)?(?:the )?(?:next|following) SURAH(?: please)?|skip this SURAH')],
  ['prevsurah', R('(?:(?:skip|go|move|jump) (?:back )?(?:to )?)?(?:the )?(?:previous|last) SURAH(?: please)?')],
  ['surah', R('(?:(?:re)?start|stop|begin|read|do|go)?(?: this| the)? ?SURAH (?:again|over|from the (?:beginning|start|top))|(?:(?:re)?start|go back to|from|begin|go to)(?: again)?(?: from)? ?(?:the )?(?:beginning|start|top)(?: of)?(?: the| this)? ?SURAH|restart(?: the| this)? SURAH|start(?: again)? from the (?:beginning|start|top)|from the (?:top|beginning|start)|start over')],
  ['back', R('(?:go |take me |take it |lets go )?back(?: (?:one|1|a|an))?(?: AYAH)?|(?:go|take me|lets go) (?:back )?(?:to )?(?:the )?(?:previous|last) AYAH|go back please|back one')],
  ['ayah', R('(?:(?:re)?start|repeat|read|say|do|play)(?: me)?(?: this| the| that| last)*(?: AYAH)(?: again| over| from the (?:beginning|start))?|repeat(?: (?:that|it|please|again|this))*|(?:say|play|read|do) (?:that|it|this) (?:again|one more time)|again(?: please)?|one more time|come again|pardon')],
  ['where', R('where (?:am i|are we|was i|were we)(?: now| at| up to)?|(?:what|which) (?:SURAH|AYAH|page|JUZ)(?: number)? (?:is (?:this|it|that)|am i (?:on|in|at|up to)|(?:are )?we (?:on|in|at|up to)|was (?:that|it))|(?:which|why) is it|which one (?:is (?:this|it)|am i on|are we on)|what (?:AYAH )?number (?:is (?:this|it|that)|am i on|are we on)|(?:what|which) (?:AYAH|SURAH)(?: number)?(?: is it)?|whats the AYAH number|tell me where (?:i am|we are)')],
  ['score', R('how (?:am i|are we) doing(?: so far)?|how many (?:mistakes|slips|corrections)(?: .*)?|(?:whats|what is) (?:my|the) score|hows it going')],
  ['wrong', R('(?:no )?(?:i was|that was|it was|i am|im|that is|thats) (?:right|correct)|i (?:said|read) (?:that|it) (?:right|correctly|correct)|(?:that|it) (?:wasnt|was not|isnt) (?:a |my )?mistake|that wasnt wrong|i didnt make a mistake|you(?:re| are) wrong|you got (?:that|it) wrong|ignore that')],
  ['resume', R('resume|(?:lets )?(?:carry on|continue)(?: now| please)?|(?:im|i am) (?:ready|back)(?: now)?|(?:un ?pause)|lets go|ready')],
  ['louder', R('(?:a bit |bit )?louder(?: please)?|(?:turn|volume) (?:it )?up(?: .*)?|speak up|i cant hear(?: you| it)?')],
  ['quieter', R('(?:a bit |bit )?(?:quieter|quiet|softer)(?: please)?|(?:turn|volume) (?:it )?down(?: .*)?|too loud')],
  ['test', R('(?:can you )?(?:test|quiz|ask) me(?: .*)?|(?:start )?(?:a )?test')],
  ['turns', R('(?:lets )?(?:take|do|taking) turns?(?: .*)?|you read (?:one|won) (?:and )?i read (?:one|won)|you go i go')],
  ['more', R('(?:(?:a|give me|just|read|some|and|bit) )*more(?: words| please)?|(?:a|just a) (?:bit|few) more(?: .*)?|keep (?:going|reading)|go on reading|(?:read|play|say|give me) (?:me )?(?:the )?(?:whole|full|entire|rest)(?: of)?(?: the| this)? ?(?:AYAH|thing|it)?|carry on reading|a few more(?: .*)?|another (?:one|word)|the (?:whole|full) AYAH')],
  ['next', R('(?:(?:and|so|ok|okay|um|uh|er|oh) )*(?:(?:whats|what is|what|wots|tell me|give me|say|go|the|to|please|is|a|see|on) )*(?:next|nex|necks|neckst)(?: (?:word|words|bit|one|part|AYAH|please|line|then|again|again please|after (?:that|this)))*|whats next.{0,14}|what(?:s)? (?:comes|goes|is) (?:next|after)(?: .*)?|whats after(?: that| this)?|(?:please )?help(?: me)?(?: .{0,12})?|(?:i )?(?:dont|do not|dunno|donut)(?: (?:really|even))? know(?: (?:it|this|that|the next(?: (?:word|bit|one|part|ayah))?|whats next|what comes next|this (?:one|bit)))?|dunno|i dunno|(?:ive |i have |i )?(?:forgot|forgotten|for got|forget)(?: .*)?|(?:im |i am )?(?:stuck|lost|stock)|(?:(?:give|get|can i have|can i get) (?:me )?)?(?:a )?(?:hint|clue|him t)|remind me(?: .*)?|go on(?: then)?|no idea|(?:i have )?no idea|(?:ive got )?no clue|how does it go|what (?:was|is) it(?: again)?|tell me(?: .{0,24})?|prompt(?: me)?|my minds gone blank|(?:ive )?gone blank')],
];
// Things said in passing, in the car or to someone else, that sound close to a command but never are one
// numbers that belong to the road, the clock or a price
export const NOTNUMBER = /minute|second|hour|yard|mile|metre|past|o.?clock|\b(?:exit|gate|terminal|junction|roundabout|lane|floor|platform|pounds?|quid|degrees?|percent|left|right|won|pm|am|motorway|door|house|bus)\b/i;
// greetings and thanks between people
export const GREETING = /sal+[aeu]a?m\b|sel+um\b|(?:ee?|iy+)[ay]?a?kum\b|\ba?lai?kum/i;
export const CHATTER = /^(?:(?:oh|ok|okay|yeah|right|so|and) )*(?:a+me+n|ameen|amin|al ?hamdu ?li ?llah|alhamdulillah|subhan ?allah|subhanallah|ma ?sha ?allah|mashallah|in ?sha ?allah|inshallah|jazak ?allah(?: khair)?|bismillah|allahu akbar|that s fine|thats fine|its fine|fine|no worries|what time is it|whats the time|thank you|thanks|cheers|bless you)$/;
// Returns {name, surah?, ayah?, juz?} or null
// The same request in the many ways people put it. Tried after the strict rules, on the sentence with its politeness removed.
const U = (x) => new RegExp('^(?:' + x.replace(/AYAH/g, AYAH).replace(/SURAH/g, SURAH).replace(/THIS/g, '(?:this|that|the|it|my)').replace(/JUST/g, '(?:just|only|jus|have|had)') + ')$');
const WAYS = [  ['where', U('(?:tell me |do you know |remind me |show me )?where(?:abouts)? (?:exactly )?(?:am|was|were|are|i|have|did|do) ?(?:i|we)?(?: (?:am|was|are|at|now|up to|in|on|got to|get to|got up to|get up to|reached|reach|stopped|stop|left off|leave off|currently|again|exactly|right now|got|been|the|SURAH|quran|this))*|wheres (?:this|that|it|my place)(?: from)?|(?:tell me |remind me )?(?:what|which|whats) (?:SURAH|AYAH|page|JUZ|number|one|part|bit|chapter|verse)(?: number)? (?:(?:am|was|were|are|is|i|we|did|have|this|that|it|im|were) ?)+(?: ?(?:on|in|at|up to|reading|doing|reciting|from|now|got to|again))*|(?:whats|what is|what was) (?:my place|the (?:AYAH|SURAH|verse) (?:number|name|called)|the name of (?:this|the) SURAH|this SURAH(?: called)?)|(?:what|which) (?:SURAH|AYAH) (?:is )?(?:this|that|it)(?: (?:is|again|from|called|now))*|how far (?:have i|did i|have we)(?: (?:got|get|gone|reached|come|to|in))*|(?:tell me )?my place')],
  ['before', U('(?:what|whats|what is|what was|read|say|play|give me|tell me|repeat|do|hear)(?: me)?(?: was| is| came| comes| did i (?:read|do|say))? (?:the )?(?:one |AYAH |bit |part |thing )?(?:right |just )?before(?: (?:this|that|it|now|this one|that one|this AYAH|that AYAH|the last one))?(?: again)?|(?:the )?(?:one|AYAH|verse|bit) (?:just |right )?before(?: (?:this|that|it|this one|that one|this AYAH))?|(?:what|whats|what is|what was|read|say|play|give me|tell me|repeat|hear)(?: me)? (?:the )?(?:previous|last|prior|earlier) (?:one|AYAH|verse)(?: (?:again|was|is|i (?:did|read|said)))*|(?:the )?previous(?: one| AYAH| verse)?|what (?:came|comes|was|is) (?:just )?before(?: .{0,12})?')],
  ['nextayah', U('(?:what|whats|what is|read|say|play|give me|tell me|hear)(?: me)? (?:the )?(?:following|next) (?:AYAH|verse)(?: (?:again|is|then))*|(?:the )?(?:following|next) (?:AYAH|verse)|how does (?:the )?(?:next|following) (?:one|AYAH|verse) (?:start|begin|go)|(?:the )?(?:AYAH|verse) after(?: (?:this|that|it|this one))?|(?:whats|what is|what comes) (?:the (?:one|AYAH|verse) )?after (?:THIS |this )?(?:one|AYAH|verse)')],
  ['start', U('(?:what|whats|what is|how|tell me|give me|read|say|remind me|remind me of)(?: does| did| is| are| were| me| of)* ?(?:the |this |that |it |AYAH )*(?:start|starts|begin|begins|beginning|opening|first (?:few )?(?:word|words|bit|part))(?: (?:of|to|with|again|for|the|this|that|it|AYAH|go))*|how (?:does|did|do) (?:it|this|that|the AYAH|this AYAH|that AYAH|the verse|this verse|this one|i) (?:start|begin)(?: .{0,8})?|start me off|get me started|(?:the )?first (?:word|words|bit|part|few words)(?: .{0,12})?')],
  ['whole', U('(?:whats|what is|what was|what does|tell me|give me|show me|read|read out|say|play|recite|hear|do|let me hear|i hear)(?: me| us| out| say)* (?:the |this |that |it |my )*(?:whole |full |entire |complete |all of |rest of )*(?:the |this |that )*(?:AYAH|verse|whole|whole thing|full thing|entire thing|whole lot|all of it|whole one|full one|complete AYAH|correct AYAH|AYAH say)(?: (?:im on|i am on|out loud|out|aloud|in full|fully|properly|again|say|from start to finish|from the start|from the beginning|start to finish|correctly|go))*|(?:the )?(?:whole|full|entire|complete)(?: (?:thing|AYAH|verse|one))?(?: (?:again|please))*|how does (?:this|that|the)(?: whole| full)? ?(?:AYAH|verse|one)? (?:go|sound)(?: again)?|(?:read|say|play) (?:it )?(?:all|in full|the lot)(?: .{0,8})?|whats the (?:right|correct) (?:AYAH|way|version|words)')],
  ['back', U('(?:go|take me|lets go|jump|move|skip|bring me|step) (?:back|backwards)(?: (?:a|an|one|1|by|bit|AYAH|verse|to|the|last|previous|please|little))*|back (?:up|one|a bit|a verse|an AYAH)(?: .{0,8})?')],
  ['ayah', U('(?:repeat|replay|rewind|redo)(?: (?:that|it|this|the|again|last|one|bit|part|AYAH|verse|once|more|time|for me|what you|what i|JUST|you|i|we|read|said|say|played|recited|did|two|twice|a|please))*|(?:read|say|play|recite|do|hear|go over|go|run|tell|give|show)(?: (?:me|us|over|over|it|that|this|the|one|bit|part|AYAH|verse|last|through|by|back|what|you|i|JUST|read|said|played|recited|did))* (?:again|back|once more|one more time|another time|over again|twice)(?: (?:for me|to me|please))*|(?:read|say|play|tell me|hear) (?:me )?what (?:you|i|we) (?:JUST )*(?:read|said|say|played|recited|did)|(?:one more|another|a second) (?:time|go)|(?:once|one) (?:more|again)|once again|and again|again again|(?:do|run|play|go) (?:it |that |this )?(?:again|back|over)(?: again)?|run (?:that|it) back(?: .{0,6})?|(?:what|whats) (?:did|was|have) (?:you|that) (?:JUST )+(?:read|said|say|recite|played|play)|(?:(?:sorry|SURAH) )?what (?:was|is) that(?: again)?|(?:sorry )?(?:i )?(?:didnt|did not|couldnt|could not) (?:(?:quite|really) )?(?:catch|hear|get) (?:that|it|you|what you said)|(?:i )?missed (?:that|it)|sorry (?:what|what was that|say again|again)|say again')],
  ['next', U('(?:(?:and|so|but) )*(?:what|whats|what is|tell me|give me|say|read|remind me)(?: (?:do|did|does|should|is|of|the|i|my|it|comes|come|go|goes|say|read|was|supposed to be|meant to be|just))* (?:next|word|next (?:word|words|bit|part|line)|after (?:this|that|it|here|now)|coming(?: up| next)?|from here)(?: (?:after|please|then|again|now|here|this|that|is|be|supposed to be|meant to be|for me|to come))*|(?:how|where) (?:does|do|did) (?:it|i|this|that|the AYAH|we) (?:continue|carry on|go on|go from here|go after (?:this|that))(?: .{0,10})?|(?:i )?(?:cant|cannot|dont|do not|didnt|couldnt) (?:(?:quite|really|even|seem to|actually) )*(?:remember|recall|know|think)(?: (?:it|this|that|what|whats|how|the|next|word|comes|after|AYAH|rest|bit|part|is|goes|it goes|anymore|now|of))*|(?:ive |i have |im |i am |my (?:minds?|heads?|brain|brains) ?(?:is|has|s)? ?)?(?:gone|went|going|drawn|drawing) ?a? blank(?: .{0,8})?|(?:im |i am |ive )(?:totally |completely |a bit |so |really )?(?:stuck|lost|blank|blanking|got stuck|forgotten|not sure)(?: (?:now|here|again|what|whats|how|on this|on it|at this).{0,14})?|not sure(?: (?:what|whats|how|now|anymore).{0,14})?|(?:i )?(?:totally |completely |just |always )*(?:forgot|forget|forgotten)(?: .{0,22})?|(?:can i |i |could i )?(?:have|need|want|get|give me|got)(?: (?:some|a|a little|a bit of|your|the|me))* ?(?:help|hint|clue|prompt|reminder|nudge)(?: .{0,12})?|(?:help|hint|prompt|remind|assist)(?: (?:me|us))?(?: (?:out|here|now|with (?:this|it|that|the next (?:word|bit))|again|what comes next|whats next))*|jog my memory|go on then|what (?:do|should) i (?:say|read)(?: (?:now|here|next))?|whats the word|(?:the )?next (?:word|words|bit|part|line|one)(?: .{0,8})?')],
  ['more', U('(?:(?:a|just|give me|read|say|play|some|tell me|and|can i have) )*(?:little |bit |few )*(?:more|further|longer)(?: (?:words|of it|of that|please|than that|for me))*|(?:keep|carry|go) (?:on )?(?:going|reading|reciting)(?: .{0,8})?|(?:read|play|say|give me)(?: me)? (?:the )?rest(?: (?:of|the|it|this|that|AYAH))*|dont stop|and then what|(?:another|two more|three more|a couple more|a few more|couple more) ?(?:words?|bits?)?')],
  ['left', U('how (?:many|much)(?: (?:more|AYAH|verses|pages|of it|is|are|have|do|i|we|there|SURAH|got))* (?:left|remaining|to go|remain)(?: .{0,16})?|how (?:close|near) (?:am i|are we)(?: .{0,16})?|(?:am i|are we) (?:nearly|almost) (?:done|finished|at the end)|(?:whats|what is) left|how long (?:left|to go|until the end)(?: .{0,12})?')],
  ['surah', U('(?:start|restart|begin|do|go|read|take me)(?: (?:the|this|it|me|all|whole|SURAH|from|at|back|to|again|over))* (?:the )?(?:start|beginning|top|scratch|over)(?: (?:of|again|the|this|SURAH))*|start (?:all )?over(?: again)?|from scratch|(?:lets )?start again(?: from the .{0,10})?')],
  ['nextsurah', U('(?:(?:lets |can we )?(?:do|go|move|skip|jump|take me|start|read|try|onto|on)(?: (?:on|to|onto|the))* )?(?:the )?(?:next|following) (?:SURAH|chapter)(?: .{0,8})?|(?:done|finished) (?:with )?this SURAH|whats the next SURAH')],
  ['prevsurah', U('(?:(?:do|go|move|skip|jump|take me|start|read|try)(?: (?:back|to|the))* )?(?:the )?(?:previous|last) (?:SURAH|chapter)(?: .{0,8})?|(?:the )?SURAH before(?: .{0,8})?')],
  ['louder', U('(?:make it |speak |talk |read |play |turn it |a (?:bit|little) |bit |go )*(?:louder|up a (?:bit|little|notch))(?: .{0,8})?|(?:turn|crank) (?:it|that|the volume|yourself) up(?: .{0,10})?|(?:raise|increase) the volume|volume up|(?:its |youre |that is |thats )?too quiet|(?:i )?(?:cant|can barely|can hardly) hear (?:you|it|that|him|anything)')],
  ['quieter', U('(?:make it |speak |talk |read |play |turn it |a (?:bit|little) |bit |go )*(?:quieter|softer|down a (?:bit|little|notch))(?: .{0,8})?|turn (?:it|that|the volume|yourself) down(?: .{0,10})?|(?:lower|decrease|reduce) the volume|volume down|(?:its |youre |thats )?(?:too|so|a bit) loud')],
  ['score', U('how (?:am i|did i|have i|are we|was i|was that|was it)(?: (?:do|doing|done|going|getting on|been|so far|today|overall|there))*|how many (?:mistakes|slips|errors|corrections|times)(?: .{0,24})?|(?:whats|what is|tell me|give me) (?:my )?(?:score|result|results|progress)(?: .{0,8})?|did i (?:make|get|have) (?:any|many) (?:mistakes|slips|errors|wrong)(?: .{0,8})?')],
  ['wrong', U('(?:no )?(?:but )?(?:i (?:definitely |did |just |actually )*(?:said|say|read|got) (?:that|it|that right|it right|that correctly|it correctly|the right (?:word|thing)|that properly)|(?:that|it|this) (?:was|is) (?:definitely |actually )?(?:right|correct|fine|not wrong|not a mistake)|thats not (?:wrong|a mistake|what i said)|i didnt (?:say that|get it wrong|get that wrong|make a mistake)|you (?:misheard(?: me| that| it)?|heard (?:me|it|that) wrong|made a mistake|got (?:it|that|me) wrong)|wrong correction)')],
  ['resume', U('(?:ok |right )?(?:im |i am |were )?(?:ready|back|good)(?: (?:now|to go|again|to continue|to carry on))*|(?:lets |i want to )?(?:carry on|continue|keep going|crack on|get back to it|go again|resume)(?: .{0,10})?')],
  ['stop', U('(?:lets |ill |well )*(?:finish|call it a day|wrap it up|wrap up)(?: (?:here|there|now))*|lets stop(?: (?:here|there|now))*|(?:(?:im|i am|were|lets|thats|that is|ill|i want to|i think im|well) )*(?:finish|finished|done|stop|end|call it a day|wrap it up|wrap up)(?: (?:the session|this session|revising|the revision|for now|for today|for tonight|now|all done|up))+')],
  ['test', U('(?:can you |lets |start |do )*(?:test|quiz|examine|question)(?: me| us)(?: .{0,24})?|(?:give me|do|start) a (?:test|quiz)|ask me (?:a|some|something|one|questions?)(?: .{0,16})?')],
  ['turns', U('(?:lets |can we |start )*(?:take|taking|do|alternate|swap|trade) ?(?:it in |in )?(?:turns|alternating|alternate)(?: .{0,16})?|(?:ill |i will |i )?(?:read|do|say) (?:one|an AYAH) (?:and |then )*you (?:read|do|say) (?:one|the next|the other)(?: .{0,8})?|you (?:read|do|say) (?:one|an AYAH) (?:and |then )*(?:ill|i will|i) (?:read|do|say) (?:one|the next|the other)(?: .{0,8})?|(?:one each|alternate)')],
];
const ways = (t) => { for (const [name, re] of WAYS) if (re.test(t)) return { name }; return null; };
// People ask in whole sentences: "I think we'll read Sūrah al-Mulk now", "can you read the āyah for me". The politeness goes, the request stays.
const BEFORE = /^(?:(?:ok|okay|um|uh|erm|er|oh|so|right|yeah|yes|alright|well|now|and|then|actually|hey|please|bismillah) )*(?:(?:i think|i guess|i reckon|maybe|perhaps|today|tonight|this time|first) )*(?:(?:i|we) (?:think )?(?:want|need|would like|wanna|d like|like|have|am going|are going|was going|plan) (?:you )?to |(?:id|wed) (?:like|love) (?:you )?to |(?:im|were|i m|we re) (?:going to|gonna|about to) |(?:i|we) (?:will|shall|should|can|could|might) (?:just )?|(?:ill|well|we ll|i ll) (?:just )?(?=read|do|go|start|try|recite|revise|begin|jump|move|have|repeat|skip)|(?:can|could|would|will|shall) (?:you|we|i|u|ya|you just|we just|i just)(?: please)?(?: just)? |(?:would|do) you mind |(?:lets|let us|let s) (?:just )?(?=read|recite|revise|start|go|try|begin|have|move|jump)|(?:how|what) about |go ahead and )?/;
// said to someone else, though it starts like a request
const PASSING = /\b(?:forg[eo]t\w*|remind me|remember) (?:my|to|his|her|your|our|their|about|him|them)\b|^(?:lets |we should |i want to |im going to |shall we )*go home\b|^where(?:s| is| are) (?:you|he|she|they|the (?!ayah|surah)|my (?!place)|mum|dad)|^(?:can|cant) (?:you|u) hear me$|^i dont know (?:him|her|them|why|if|who|when|where (?!i am|we are))/;
const TO_DO = /^(?:hear|listen to|recite|revise|try|have|open up|be reading|be doing|reading|doing|reciting|going (?:to|for|with)|go (?:with|for)|starting (?:with|from)|start (?:with|on|off with)) (?=\S)/;
const AFTER = /(?: (?:for me|to me|for us|now|right now|today|tonight|please|thanks|thank you|then|instead|if you can|quickly|quick|one more time please))+$/;
// Small talk with the page itself. what: hello, salam, how, fine, thanks. The page decides when an answer is welcome.
// how people here say hello: "yo, what are you saying bro", "wagwan", "you alright?"
const SLANG = new RegExp('^(?:(?:yo+|hey|hi|hello|hiya|oi|ay+|eh|ello|well|bro|bruv|claude|man|mate|akhi|my (?:guy|g|bro|man|friend)|what) )*(?:what(?:s| is| are| r)? ?(?:you |u |ya |ya ll |we )?(?:saying|sayin|on|up to|been up to|telling me|doing today)|wag ?wan\\w*|wagone|what(?:s| is)? ?(?:gwan\\w*|going on|goin on|happening|happenin|popping|cracking|good|new|the (?:word|scene|vibe|story|craic|plan))|wh?as+ ?up+|w?[au]?sup|(?:you |u |ya )?(?:alright|all right|aight|okay|ok|good|safe|well)(?: there)?|how(?:s| is| are| r)? ?(?:you |u |ya |it |things |tricks |everything |the family )?(?:been|keeping|going|doing|getting on|feeling|been keeping|bro|man)?|hows (?:you|tricks|things|life|everything|the day|your day)|long time(?: no see)?|(?:easy|safe|peace) (?:bro|bruv|man|akhi|fam|g|now))(?: (?:today|bro|bruv|bird|broth|brew|man|mate|claude|my (?:guy|g|bro|man|friend)|then|akhi|fam|g|boss|brother|bra|this (?:morning|evening)|now|still|yeah|anyway|you|good|for me|mom|mum|ma|mam|men|mon|bra|buddy|dude|sir|uncle|cuz|cuzzy|big man|my brother|lad|pal|chief|legend|habibi|ya))*$');
const WELL = /\b(?:(?:im|i am|all|im doing|doing|its all|everythings?) (?:really |very |pretty |all |doing )*(?:good|fine|well|great|okay|ok|alright|blessed|calm|cool)|not (?:too )?bad|cant complain|al ?ha?mdu?l\w*)\b/, BACK = /\bwhat (?:are |r )?(?:you|u|we) (?:saying|sayin|on|telling|sin|sing|seeing)\b|\b(?:how about|what about|and|how are|how) (?:you|yourself|urself)\b|\byourself$|\byou$/;
export function talkIn(heard) {
  if (/^\W*(?:(?:salam|salaam|hey|yo|ya|bro|akhi|ukhti)\W+)*(?:k[ae]i?f|kayf|keif|chaif|cave) ?(?:al)?[ -]?(?:ha+l|hel|hall?)\w*|\bkef halak\b/i.test(heard)) return 'how';
  { const t = plain(heard); if (t.split(' ').length < 16 && (WELL.test(t) || /^(?:good|fine|great|well|very well)\b.*\b(?:you|yourself)$/.test(t)) && !/\b(?:am|did|was|have) i\b/.test(t)) { if (BACK.test(t) || /^(?:good|fine|great|not bad|very well|well)(?: (?:thanks|thank you|bro|alhamdulillah))* (?:and )?(?:you|yourself)$/.test(t)) return 'back'; if (t.split(' ').length < 7 && /^(?:(?:yeah|yo|um|uh|oh|no|nah|well|bro|man|alhamdulillah|im|i|am|not|too|bad|all|good|really|very|pretty|doing|its|everything|everythings|cant|complain|fine|great|okay|ok|alright|blessed|calm|cool|thanks|thank|you|so|today|al|hamdulillah|we|wait|a|second)(?: |$))+$/.test(t)) return 'fine'; } }
  const t = plain(heard).replace(/^(?:(?:um|uh|oh|ok|okay|so|right|well|yeah|yes) )+(?=.)/, ''); if (!t || t.split(' ').length > 14) return null;
  if (/^(?:wa ?)?(?:as+ ?)?(?:sal+[aeu]a?m\w*|sel+um|aslam\w*|assal\w*)\b|\b\w*l[ae][iy]?k[uo]m\b/.test(t)) return 'salam';
  if (SLANG.test(t) && !/^(?:(?:yeah|yes|ok|okay|alright|right|so|well|good|man|bro) ?)+$/.test(t)) return 'how';      // "okay" to himself is no greeting
  if (/\bhow (?:are|r) (?:you|u|ya|things)\b|\bhow (?:you|ya) (?:doing|been)\b|\bhow(?:s| is) (?:it going|things|life|your day)\b|\b(?:are )?you (?:good|ok|okay|alright|all right|well)\b|^(?:whats|what is) up\b/.test(t)) return 'how';
  if (/^(?:yo )+yo$|^yo$/.test(t)) return 'hello';
  if (/\b(?:yo|hey|hi|hello|hiya|ello|good)\b/.test(t) && /^(?:(?:yo|hey|hi|hello|hiya|ello|good (?:morning|afternoon|evening)|there|friend|bro|mate|my|again|claude|yeah)(?: |$))+$/.test(t)) return 'hello';
  if (/\bja[sz]+a? ?k\w*/.test(t)) return 'jazak';
  if (/^(?:(?:really|much|i) )*(?:appreciate (?:it|that|you)|appreciated|much obliged|youre the best|youre a star|legend)(?: (?:bro|man|thank you|thanks))*$/.test(t)) return 'thanks';
  if (/\bmay allah (?:reward|bless) you\b/.test(t)) return 'jazak';
  if (/\b(?:everything|all|things) (?:ok|okay|good|alright|well)\b.*\b(?:you|there)$/.test(t)) return 'how';
  if (/\b(?:anyone|anybody|someone) (?:there|home)\b/.test(t)) return 'hello';
  if (/^(?:thank you|thanks|cheers|nice one)(?: .{0,16})?$/.test(t)) return 'thanks';
  if (/\bal ?ha?mdu?l+\w*|\bal ?ham ?du\b/.test(t) || /^(?:(?:im|i am|all|its|doing|pretty|really|very|yeah|not) )*(?:good|fine|well|great|bad|ok|okay|alright|all right|amazing|tired)(?: (?:thank you|thanks|today|man|bro|and you|how about you|you|alhamd\w*))*$/.test(t)) return 'fine';
  return null;
}
// A sūrah asked for somewhere inside a longer sentence: "I'm thinking today, let's read from Sūrah, Sūrah Mulk or something".
// Returns what stands after the last word for sūrah, or null.
export function askedIn(heard) {
  const w = plain(heard).split(' '); let at = -1, run = '';
  w.forEach((x, i) => { if (/^(?:s[aeiouy]+r+[aeiouy]*h?|sorta|surat|surahs?|soda)$/.test(x) && !/^(?:sure|sorry|sir|sore|soar|sour|sera|sire|sear|siri|sari|serrr?y)$/.test(x) && i < w.length - 1) { at = i; run = ''; } else { const m = /^(?:surat|s[aeiou]r+[aeiou]h?)([a-z]{3,})$/.exec(x); if (m && !/^(?:prise|prised|face|vive|vey|name|ious|vice|ve)/.test(m[1])) { at = i; run = m[1]; } } });
  if (at < 0) return null; const rest = [run, ...w.slice(at + 1)].filter(Boolean).join(' ').replace(/\b(?:or something|or whatever|i think|i guess|today|now|please|again|maybe|then|yeah|for me)\b.*$/, '').trim();
  const name = rest ? rest.split(' ').slice(0, 3).join(' ') : ''; return name && !(TRAILS.test(name) && everyday(name)) ? name : null;
}
// Words that are no part of a sūrah's name: "this surah is hard" and "the middle of the surah" name none
const ORDINARY = new Set(`a about above after again all alright also always am an and another any are around as ask at back be beautiful because been before began begin beginning best better between big bit bottom but by called can cant carry change changing choose come comes continue could different difficult do does doing done dont down each easy either end ending ends every favourite few finish finished first for from get getting give go goes going gone good got great had half halfway hard has have he hear help her here him his how i id if ill im in into is isnt it its ive just keep know last later learn learned learning least leave left less let lets like long longest look lot love made madani madinan make makkan makki me mean means memorise memorize memorised memorized memorising memorizing middle missed more morning most move much my name named need never new next nice no not now of off ok okay on one only open or other our out over page part pick play please practise practice previous properly put quickly quite read reading really recite recited reciting repeat rest revise revising right same say second see she short shorter shortest should show skip slowly small so some start starting starts still stop struggling switch take tell test than that thats the their them then there these they thing think this through to today todays together tomorrow tonight too top try turn until up us very want was we well went were what whats when where which while whole why will with work working would wrong yes yesterday yesterdays yet you your drill forgot forget missed miss many say says said listen hear heard play played quiz tell told mess messed page pages ayah ayahs ayat verse verses word words line lines juz hundred`.split(' '));
const TRAILS = /^(?:me$|again|please|now|then|today|tomorrow|yesterday)\b|^(?:is|was|i|we|you|it|that|this|after|before|from|for|because|which|called|and|but|with|by|in|of|once|one more|one time|last|very|to|until|so) \w/;      // what may follow the word when it ends there: "Surah nice" is a name half heard, "the surah is nice" is not
const everyday = (t) => plain(t).split(' ').every((x) => ORDINARY.has(x) || /^s[uo]o?rah?s?$/.test(x));
// A juz asked for inside a longer sentence: "I think we should read, um, just 28".
export function juzIn(heard) {
  if (!/\b(?:read|recite|revise|do|start|go|juz|try|begin|understand|said|say)\b/i.test(heard)) return null;
  const m = /\b(?:juz|jews?|juices?|jus|jooz|just|june|jaws|goose|jazz)[ ,.]+((?:(?:twenty|thirty)[ -]?)?[a-z0-9]+)[.!? ]*(?:please|today|now|i think)?[.!? ]*$/i.exec(heard.trim()); if (!m) return null;
  const w = m[1].toLowerCase().replace('-', ' ').split(' '), n = numberIn(w, true); return n >= 1 && n <= 30 && w.every((x) => /^\d+$/.test(x) || x in NUM) ? n : null;
}
// "What do you think I should read?" and the answers to a suggestion
export function asksWhat(heard) {
  if (/^\W*(?:(?:ok|okay|yeah|so|right|salam|hey|hi)\W+)*(?:i (?:want|need|would like|wanna) to |i wanna |i'?d like to |let'?s |can (?:we|you help me) |help me (?:to )?)(?:do (?:some |my |a bit of )?revision|revise|do some revising|practi[sc]e(?: my (?:hifz|qur'?an))?)(?: (?:please|today|now|my (?:hifz|qur'?an)|some (?:qur'?an|hifz)))*\W*$/i.test(heard)) return true;
  const t = plain(heard); if (t.length > 110 || (NOTUS.test(heard) && !/\b(?:surah?|juz|ayah|recit\w*|revis\w*)\b/.test(t))) return false; if (/^(?:(?:h?m+|um|uh|so|ok|okay|well|yeah|i dont know|not sure|claude|and|then|alhamdulillah|good|man|bro) )*(?:what|which (?:one|surah|juz)) (?:do|would) you (?:suggest|recommend|think|reckon|say|advise)(?: (?:then|today|i (?:do|read)|for (?:me|today)|we (?:do|read)|bro|man|claude))*$/.test(t)) return true;
  if (/\b(?:cant|cannot|dont know how to) (?:decide|choose|think)(?: (?:what|which|where)\b.*)?$|\bwhats good to (?:read|recite|revise|do)\b|\b(?:tell|show) me what to (?:read|recite|revise|do)\b/.test(t)) return true;
  if (/\bhelp me (?:to )?(?:choose|pick|decide|find)\b/.test(t)) return true;
  if (/\b(?:give|need|want|have you got|got) (?:me )?(?:(?:you|to|some|for|just|another) )*(?:an? |some |any |another )?(?:ideas?|suggestions?|recommendations?)\b(?: (?:you know|please|then|now|today|for me|of what to (?:read|revise|recite)))*$|\b(?:help me (?:choose|pick|decide)|(?:suggest|recommend) (?:me )?(?:something|a surah|a juz|one)(?: to (?:read|revise|recite))?)(?: please| for me| then)*$/.test(t) && t.split(' ').length < 14) return true;
  if (/^(?:(?:so|ok|okay|um|and|now) )*(?:what (?:do|should) i need to|what needs|what do i have to) (?:revise|revising|read|recite|work on)(?: (?:today|now|next))*$|\b(?:give|find|get|show) me (?:something|a surah|one|anything)(?: (?:good|nice|short|new))? to (?:read|recite|revise|do)\b/.test(t)) return true;
  return /\b(?:what|where|which (?:one|juz|surah|part|just|jews))\b.{0,24}\b(?:should|shall|do you (?:think|want|suggest|recommend|reckon)|would you|could|can) .{0,30}\b(?:read|reed|revise|recite|do|start|begin|go|suggest|recommend)\b(?: (?:today|now|then|next|first|with|tonight|from|on|for))*$/.test(t) && !/\b(?:eat|dinner|lunch|buy|say|cook|watch|wear|about|he|she|they)\b/.test(t)
    || /^(?:(?:ok|okay|um|uh|so|yeah|you know what|hmm) )*(?:you (?:choose|pick|decide)|(?:can you |could you )?(?:suggest|recommend|pick|choose) (?:something|one|a (?:juz|surah|just)|me (?:something|one)|for me)|surprise me|(?:im |i am )?not sure what to (?:read|revise|recite)|i dont know what to (?:read|revise|recite)|any (?:ideas|suggestions))(?: (?:today|now|then|for me|to read|to revise))*$/.test(t);
}
export const saysYes = (heard) => /^(?:(?:oh|um|uh|ok|okay|yeah|yes|yep|yup|ya|sure|alright|all right|fine|good|perfect|great|nice|lovely|bismillah|inshallah|please|then|cool|deal) ?)+(?:(?:lets|we can|ill|i will|well) (?:do|go|read|start|try)(?: .{0,16})?|go on(?: then)?|why not|sounds good|that one|that(?:s| is)? (?:good|fine|works|one)|good idea|(?:do|read) (?:that|it|this)(?: one)?)?$|^(?:lets (?:do|go|read|start|try)(?: (?:it|that|this|with it|for it|then|that one|this one|with that))*|go on(?: then)?|why not|sounds good|good idea|that one|that works|thats (?:fine|good|perfect))$/.test(plain(heard));
export const saysNo = (heard) => /^(?:(?:um|uh|oh|well) )*(?:no|nah|nope|not (?:that|this)(?: one)?|another(?: one)?|something else|anything else|a different one|different one|next one|skip(?: that| it)?)(?: (?:thanks|thank you|another one|something else|a different one|not that one|not that|give me another|try another|today|please|anything else|different one|one))*$/.test(plain(heard));
// said straight after reciting, so what he recited stands in front of it: "... dhalikum khayrun lakum, what's after that?"
const TAIL = /^(?:\S+ ){1,7}?(?:(?:um|uh|ok|okay|yo|wait) )?(?:(?:whats|what is|what comes) (after (?:that|this|it)|next)|(?:i forgot|i dont know|i cant remember) (?:whats|what is|what comes) (?:next|after (?:that|this|it)))$/;
// "go to verse thirty of Maryam": an āyah of a sūrah he named, not of the one he is in
const OFSURAH = /\b(?:ayah?|aya|verse)\b.{1,24}?\b(?:of|in|from) (?:the )?((?:surah? )?[a-z' -]{3,24}?)(?: please| now| again)*\W*$/i;
// only a name said as it is written: what merely sounds like one ("my surah", "in Arabic") is left alone
const ofSurah = (x) => { const n = x.replace(/^sura?h? /i, ''); return plain(n).replace(/ /g, '').length > 2 ? spelled(n) : 0; };
// how the page looks or who speaks English on it, a moment to think (he is still listened to: a pause would stop that), or a request called off: nothing to do, and no sūrah either ("switch to dark mode" opened al-Māʾidah; "forget it" gave the next word)
const NOTHERE = /^\W*(?:(?:okay|ok|so|now|wait|please|no|and|sorry)\W+)*can i (?:please |just )*(?:(?:finish|complete|end) (?:it|(?:the|this|that|my) (?:ayah|aya|verse))|(?:read|recite|say|do) (?:(?:on )?from here|the (?:last|next) (?:two|three|few|couple(?: of)?) words|the next (?:two|three|few|couple(?: of)?) (?:ayahs?|ayat|ayas|verses)))(?: (?:please|now|first|myself|on|to the end))*\W*$|^\W*(?:(?:okay|ok|so|now|please|can you|just)\W+)*(?:listen to|hear|check) me (?:recite|read|reciting|reading)(?: (?:it|this|the (?:whole |full |entire )?(?:thing|surah?|page|ayah?)))?(?: (?:please|now))*\W*$|^\W*(?:(?:oh|ah|no|okay|ok|sorry|yeah|wait|bro)\W+)*i (?:just )?(?:made|did) (?:a|another|that|one) (?:mistake|slip)(?: there)?\W*$|^\W*(?:(?:okay|ok|so|now|please|can you|no)\W+)*(?:(?:read|recite|say it)(?: along)? with me|(?:shall i|can i) go first)(?: (?:please|now|this time|bro))*\W*$|^\W*(?:(?:can|could) you |please |okay |ok |zayd,? )*(?:(?:switch|change|go|turn)(?: on| off| to| into| it to)*|use|put(?: it)?(?: on| in)?) (?:the |a |an )?(?:(?:dark|light|night|day) (?:mode|theme)|(?:(?:fe)?male|man'?s|woman'?s|english|british|american) (?:voice|accent))(?: (?:on|off|please))*\W*$|^\W*(?:(?:no|oh|okay|ok|actually|yeah)\W+)*(?:never ?mind|forget (?:it|that|about it)|cancel(?: that| it)?)(?:[\s,.]+(?:then|now|bro|never ?mind|forget it))*\W*$|^\W*(?:(?:wait|no|oh|hang on|hold on|just|okay|ok|sorry|give me|let me have|i need)\W+)*(?:a|one|1) (?:second|sec|minute|min|moment)[\s,.]+(?:(?:bro|man)[\s,.]+)?(?:(?:just )?to (?!(?:surah?|juz|ayah?|page)\b)\w|(?:let me|i'?m) think).*$|^\W*(?:(?:no|oh|okay|ok|wait|please|hold on)\W+)*(?:(?:don'?t|do not|no need to) (?:help|tell|prompt)(?: me)?(?: (?:yet|the (?:next )?word|the answer|anything))?|(?:don'?t|do not) say it|no (?:hints?|help)|i know (?:it|this|this one(?: is \w+)?|that one|the next (?:word|one)))(?: (?:please|yet|now))?\W*$/i;
// something said about a sūrah or a half, and no request: "Sūrah 36 is twenty minutes long", "the second half starts at four"
const REMARK = new RegExp([
  /^\W*(?:surah?|chapter) [\w' -]{2,24}? (?:is|was|has|takes) (?:(?:so|very|really|too|quite|only|about|just|pretty|a bit|like|my) )*(?:long|short|hard|easy|difficult|beautiful|amazing|boring|nice|favou?rite|(?!how\b)(?:\d+|[a-z]+(?:[ -][a-z]+)?) (?:minutes?|hours?|pages?|ayahs?|ayat|verses)(?: long)?)(?: (?:for me|i think|you know|though))?\W*$/,
  /^\W*the (?:first|second|last|other) half (?:(?:was|is|were) (?:(?:so|very|really|too|quite|pretty) )*(?:good|bad|boring|better|worse|great|fine|over|hard|easy|long|short)|(?:starts|started|begins|will start) (?:at|in) [\w ]+|of us[\w ]*)\W*$/,
  /^\W*from (?:nine|ten|eleven|eight|seven|twelve) (?:to|till|until) (?:one|two|three|four|five|six)\W*$/,
  // what he does not want, or has done, or asks somebody about: "don't go to Sūrah Yā-Sīn", "I finished Sūrah al-Mulk"
  /^\W*(?:please )?(?:(?:don'?t|do not|stop|i don'?t want(?: to)?) (?:(?:go|going)(?: back)? to|test(?:ing)? me on|read|do|open|start)|i don'?t want|i can'?t do|i don'?t know|this isn'?t|(?:(?:mum|dad) )?i(?:'?ve| have)? (?:just |already )?(?:finished|memori[sz]ed)|i (?:didn'?t|haven'?t) finish(?:ed)?|i was reading|did you read|have you (?:read|done|finished)) (?:the (?:next|previous|last) )?surah?(?= |\W*$) ?(?:(?!\b(?:go to|open|do|instead|test|read|so|but|next|let'?s|can|now)\b)[\w' -]){0,40}\W*$/,
].map((r) => r.source).join('|'), 'i');
const idle = (t) => NOTHERE.test(t) || REMARK.test(t);
export function commandFrom(heard) { if (idle(heard)) return null; if (readMine(heard, false)) return { name: 'whole', mine: true }; if (FIRSTPAGE.test(heard.replace(/[’]/g, "'"))) return { name: 'page', which: 'first' }; heard = inWords(righted(heard)); if (idle(heard)) return null; if (readMine(heard, false)) return { name: 'whole', mine: true }; const c = fuller(heard, wished(heard) || unnamed(heard, { command: commandFrom0(heard) }).command); const of = c && c.name === 'goto' && c.ayah && !c.surah && OFSURAH.exec(heard), su = of && ofSurah(of[1]); return su ? { ...c, surah: su } : c; }
// "test me on al-Mulk", "take turns from Yā-Sīn", "go to page fifty", "āyah ten to twenty": the quick reading had only "test", "turns", āyah 50 and āyah 32
let asking = false; const TURNIN = /^\W*(?:(?:please|can you|can we|let'?s|okay|ok)\W+)*(take turns|(?:test|quiz) me) (?:from|in|on|with) /i;
// "take turns from suri yasin": the sūrah was known by its sound, and what he asked for in it is in the words
export const turnIn = (text, c) => { const go = c && c.name === 'goto' && c.surah && !c.ayah && TURNIN.exec(text || ''); return go ? { name: /turns/i.test(go[1]) ? 'turns' : 'test', of: 'surah', surah: c.surah } : c; };
function fuller(heard, c) {
  if (asking || !c) return c; const page = /\bpage\b/i.test(heard), range = /\b(?:to|till|until|through)\b/i.test(heard), at = c.name === 'goto' && c.ayah; if (!(['test', 'turns'].includes(c.name) && !c.surah && !c.juz) && !(at && (range || (page && !c.surah)))) return c;
  asking = true; try { const u = understood0(heard).command; return !u ? c : at ? (page && u.name === 'page') || (range && u.portion) ? u : c : u.name === c.name && (!u.surah || surahNumber(heard) === u.surah || ofSurah(heard.replace(TURNIN, '').replace(/^\W*s[aeiouy]+r+[aeiouy]*h? /i, '').replace(/[^\w' -]+/g, ' '))) && (u.of || u.count || u.surah || u.juz) ? u : c; } finally { asking = false; }
}
function commandFrom0(heard) {
  const t = plain(heard); if (ENDIT.test(t) || /\byou (?:just |can |should )?(?:pick|choose) (?:me )?(?:one|a surah?|something)\b/.test(t)) return null; const c = commandFrom1(heard); if (c) return c;
  if (/^(?:(?:and|so|ok|okay|um|uh) )*(?:whats|what is) the next (?:day|item|idea|aisle|air|ear|eye|ire|hour|higher|i|ai|ia)(?: again)?$/.test(t)) return { name: 'nextayah' };
  if (/^(?:(?:and|so|ok|okay|um|uh|yo) )*what (?:was|is) (?:your|the|that|you|my) (?:ayah|aya|ai|a i|i|air|ear|eye|ire|hour|higher|iron|aia)(?: (?:again|gun|a gun|a gain|gain|agan))?$/.test(t) && /(?:again|gun|gain|agan)$/.test(t)) return { name: 'ayah' };
  if (t.length <= 70 && TAIL.test(t) && !/\b(?:he|she|they|him|her|them|you|we|us|know|see|wonder|guess|tell|ask|video|game|show|exit|road|step|lets|like)\b/.test(t.replace(/(?:i forgot|i dont know|i cant remember)? ?(?:whats|what is|what comes) [a-z ]+$/, ''))) return { name: 'next' };
  return null;
}
function commandFrom1(heard) {
  const t = plain(heard); if (!t || t.length > 90 || CHATTER.test(t) || PASSING.test(t)) return null;
  const bare = t.replace(AFTER, '').replace(BEFORE, '').replace(TO_DO, 'do '), early = ways(steady(t)) || (bare.length > 2 ? ways(steady(bare)) : null); if (early) return early;
  const first = commandOf(heard); if (first) return first;
  // what he has just recited, or the āyah he is on, asked for in any wording
  if (/\bwhat (?:did|have|had|was|were|is it|do) (?:i|we|it i|that i) (?:just |only |have |jus )*(?:read|red|reed|reading|recited?|reciting|say|said|saying)\b/.test(t) || /^(?:(?:can|could|would) you )?(?:read|say|play|repeat|recite) (?:me )?(?:what|that|it) (?:i (?:just |have )*(?:read|said|recited)|back)(?: to me| for me| again)?$/.test(t)) return { name: 'ayah' };
  if (/\b(?:read|reed|recite|play|say|tell|give|hear)\b (?:me |us )?(?:the |this |that |whole |full |my |a )*(?:ayah?s?|aya|iya|i a|i ya|i|eye|eye a|eyes|ear|air|hour|higher|hire|ire|ira|idea|area|isle|verse|line)(?: again)? (?:for|to|four) (?:me|us)$/.test(t) || /\bwhats the (?:i|ire|iya|eye|ayah|ira|area)\b.{0,14}\bfor me$/.test(t)) return { name: 'whole' };
  if (/\bwhats the (?:\S+ )?(?:read|reed) \S+(?: \S+)? for me$/.test(t)) return { name: 'whole' };
  if (bare === t || bare.length < 3) return null;
  const c = commandOf(bare); return c && c.surah && !/\bsurah\b/.test(steady(bare)) ? null : c;             // in a longer sentence a sūrah counts only when the word is there
}
function commandOf(heard) {
  let t = plain(heard); if (!t || t.length > 70) return null;
  t = t.replace(/^so (?=(?:ramona|rahmana|ramana|rahmaan|rahman|ar rahman|yasin|ya sin|yaseen|maryam|kahf|baqarah|mulk|waqiah|fatiha)$)/, 'surah ');    // "So, Ramona": "sūrah" heard as "so"
  t = t.replace(/^(?:hey|ok|okay|um|uh|erm|er|oh|so|right|yeah) (?=.)/, '').replace(/ (?:please|thanks|thank you)$/, '');
  // near misses the recogniser writes again and again
  t = t.replace(/^(?:nick|nicks|nex|necks|mix|nix) (?=s[aeiouy]|row)/, 'next ').replace(/^next row$/, 'next surah').replace(/\b(?:la sara|lazara|lasara|la sarah|last sara|last cell|lhasa)\b/, 'last surah');
  if (/^wh(?:at|ere|y) (?:i|ayah|am i) (?:am|are|a) (?:i am|i own|my own|i on|i m|i)$/.test(t)) return { name: 'where' };
  if (/^(?:(?:go|lets|let us|start|jump|to|do) )*(?:just|juz|jews|use|juice|does) (?:t[aeiou][bv][a-z]*|tap a ra?t?)$/.test(t)) return { name: 'juz', juz: 29, part: 'whole' };
  if (/^(?:(?:go|lets|let us|start|jump|to|do) )*(?:(?:just|juz|jews|joess|joes|joss|chis|josiah) ?(?:i m a|im a|i am a|hama|ama|amma|ma|amah)|chisama|josiahama|jusama|juzamma)$/.test(t)) return { name: 'juz', juz: 30, part: 'whole' };
  t = t.replace(/^(surat|surah|soorah|sura|sora)(?=[a-z]{3,}$)/, '$1 ');                     // "Suramulk": the name run on
  if (/^(?:it )?(?:came|can|come|comes|went) before (?:it|that|this)$/.test(t)) return { name: 'before' };
  t = t.replace(/^\S+ from i (?=\S)/, 'start from ayah ').replace(/^(\S+ )?for my (?=\S)/, (x, a) => (a || 'start ') + 'from ayah ');
  if (/^which\b.{0,22}\b(?:we|wee|i) (?:on|own|young)$/.test(t) || /^which (?!way|road|exit|turn|lane|one of)(?:\S+ ){1,2}is it$/.test(t)) return { name: 'where' };
  t = t.replace(/\b(?:four|for|fore) (?:to|too) (one|two|three|four|five|six|seven|eight|nine)\b/, 'forty $1');
  t = t.replace(/^(which|what) i (?:or|are|row|are a|r) (is it|are we on|am i on|is this|are wee on|we on)$/, '$1 ayah $2').replace(/^which hires? its?$/, 'which ayah is it');
  t = steady(t); const words = t.split(' '); let m;
  if ((m = new RegExp('^(?:(?:go|skip|jump|move|lets|let us|start|do|take me|open|switch|change|from|revise|test me on) )*(?:(?:to|on|do|at|from|with|the) )*' + JUZ + ' (.+)$').exec(t)) && words.length <= 8) { const rest = m[1].split(' '), n = numberIn(rest) ?? JUZNICK[rest[0]]; if (n >= 1 && n <= 30) return { name: 'juz', juz: n, part: /second half/.test(t) ? 'second' : /first half/.test(t) ? 'first' : 'whole' }; }
  for (const [name, re] of RULES) if (re.test(t)) return { name };
  if ((m = new RegExp('^(?:(?:go|skip|jump|move|start|begin|take me|read|carry on|back|lets) )*(?:(?:to|on|from|at|the|go) )*(?:' + AYAH + '|number) (?:number )?(.+)$').exec(t)) && words.length <= 9) { const n = numberIn(m[1].split(' ')); if (n && n <= 286 && !NOTNUMBER.test(t)) return { name: 'goto', ayah: n }; }
  // "from ??? twenty": the word before the number was āyah, whatever was written
  if ((m = /^(?:(?:go|start|begin|carry on|skip|jump) )?(?:to|from|at) (?:\S{1,6} ){1,2}((?:\d+|\S+)(?: \S+){0,4})$/.exec(t)) && words.length <= 9 && !/\b(?:surah|juz)\b/.test(t)) { const n = numberIn(m[1].split(' '), true); if (n && n <= 286 && !NOTNUMBER.test(t)) return { name: 'goto', ayah: n }; }
  m = new RegExp('^((?:(?:go|skip|jump|move|lets|let us|start|do|take me|open|switch|change|from|revise|read|play) )*(?:(?:to|on|do|at|from|with|the|into) )*)(' + SURAH + ' )?(.+)$').exec(t);
  if (m && words.length <= 9 && (m[1] || m[2])) {
    let name = m[3], ayah = null; const k = new RegExp('^(.*?) (?:(?:from|at|starting|start) )?(?:' + AYAH + '|number) (.+)$').exec(name); if (k) { const n = numberIn(k[2].split(' ')); if (n) { ayah = n; name = k[1]; } }
    const n = surahIn(name, !!m[2]) || (m[2] && numberIn(name.split(' '), true) <= 114 ? numberIn(name.split(' '), true) : null); if (n) return ayah ? { name: 'goto', surah: n, ayah } : { name: 'goto', surah: n };
  }
  // nearly a known phrase, by sound
  const s = words.map(sound).join(''); if (s.length < 5) return null; let best = null, second = 9;
  for (const [name, k] of SAID) { const d = dist(s, k) / Math.max(2.2, weight(k), weight(s)); if (!best || d < best.d) { if (best && best.name !== name) second = best.d; best = { name, d }; } else if (name !== best.name && d < second) second = d; }
  return best && best.d <= 0.17 && second - best.d >= 0.05 ? { name: best.name } : null;
}
const weight = (x) => [...x].reduce((n, c) => n + (c === 'a' ? 0.35 : c === 'h' ? 0.5 : 1), 0);
const SAID = Object.entries({
  next: ["what's next", 'what comes next', "what's the next word", 'help me', "I don't know", 'I forgot', "I've forgotten", "I'm stuck", 'give me a hint', 'remind me', "what's after that", 'no idea', 'how does it go', 'tell me the next bit'],
  more: ['a bit more', 'keep going', 'give me more', 'carry on reading', 'a few more words'],
  back: ['go back', 'go back one ayah', 'back one', 'take me back'], ayah: ['start this ayah again', 'repeat the ayah', 'repeat that', 'say that again', 'again please', 'start the ayah again'],
  surah: ['start the surah again', 'start the surah from the beginning', 'from the start of the surah', 'restart the surah'], nextsurah: ['next surah', 'skip to the next surah', 'go to the next surah'], prevsurah: ['previous surah', 'go back to the last surah', 'go to the previous surah'],
  where: ['where am I', 'which surah is this', 'what ayah am I on', 'where are we', 'which ayah is it', 'what number is this'], before: ['what came before', 'what was the last ayah', 'the ayah before', 'previous ayah'], start: ['what is the start of the ayah', 'how does the ayah start', 'beginning of the ayah'], nextayah: ['what is the next ayah', 'next ayah', 'how does the next ayah start'], whole: ['what is the ayah', 'read the whole ayah', 'the whole ayah', 'what is it'], left: ['how many ayahs left', 'how much is left'], resume: ['carry on', 'resume', "I'm ready", 'continue', "let's carry on"],
  louder: ['louder', 'turn it up', 'speak up'], quieter: ['quieter', 'turn it down'], score: ['how am I doing', 'how many mistakes', "what's my score"], wrong: ['I was right', 'that was correct', 'I said that right', "that wasn't a mistake"],
  solid: ['repeat after me', 'practise this ayah', "until it's solid", 'drill this ayah'],
  stop: ['stop listening', 'end the session', 'finish the session', "that's enough for today"], test: ['test me', 'quiz me'], turns: ['take turns', "let's take turns", 'you read one I read one'],
}).flatMap(([name, list]) => list.map((x) => [name, plain(x).split(' ').map(sound).join('')]));
// The phrases and sūrah names nearest in sound to what was heard, for the closer comparison in hear.js
export function shortlist(text, phrases, k = 14) {
  const s = plain(text).split(' ').map(sound).join('');
  return phrases.map((p) => ({ p, d: dist(s, p.k) / Math.max(1.5, weight(p.k), weight(s)) })).sort((a, b) => a.d - b.d).slice(0, k).map((x) => x.p);
}
export const soundOf = (t) => plain(t).split(' ').map(sound).join('');
export function surahsNear(text, k = 10) {            // [n, ...] best first; null when a sūrah was not asked for
  const t = steady(plain(text)), at = t.search(/\bsurah\b/), lead = /^(?:o|go|co|cut|cote|port|could|good|got|goat|start|stop|lets|do|open|jump|skip|move|from|revise|switch|change) (?:to|do|the|a)?\b/.test(t);
  if (at < 0 && !lead) return null;
  const rest = at >= 0 ? t.slice(at + 6) : t.replace(/^\S+ (?:to |do |the )?/, ''); if (sound(rest).length < 2) return null;
  const w = rest.split(' '), best = new Map();
  for (let i = 0; i < Math.min(2, w.length); i++) for (let j = i + 1; j <= Math.min(w.length, i + 4); j++) { const q = sound(w.slice(i, j).join('')); for (const x of names) { const d = dist(q, x.k) / Math.max(2, weight(x.k), weight(q)) + (i + w.length - j) * 0.05; if (!(best.get(x.n) <= d)) best.set(x.n, d); } }
  return [...best].sort((a, b) => a[1] - b[1]).slice(0, k).map(([n, d]) => ({ n, d, explicit: at >= 0 }));
}

// A sentence written down well, with its punctuation, by the large speech model: what it asks for, if it says so plainly.
// The last thing asked counts, and a sūrah named just before an āyah belongs to it. Returns {command, talk}.
const spelt = (x) => plain(x).replace(/ /g, '').replace(/^(?:suratul|surah|surat|sura)(?=.)/, '').replace(/^(?:al|an|ar|as|ash|at|ad|adh|az|ath)(?=[a-z]{3})/, '').replace(/(?:aa)/g, 'a').replace(/(?:ee|iy)/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1').replace(/[hy]$/, '');
function named(text) {                                // the name as it is written, at the start of what follows "sūrah"
  if (!named.list || named.of !== names) { named.of = names; named.list = new Map(); for (const [n, list] of surahNames) for (const x of list) { const k = spelt(x); if (k.length > 1 && !named.list.has(k)) named.list.set(k, n); } }
  const w = plain(text).split(' ').filter(Boolean); for (let k = Math.min(4, w.length); k; k--) { if (k === 1 && w.length > 1 && /^(?:al|an|ar|as|ash|at|ad|adh|az|a|i)$/.test(w[0])) break; const n = named.list.get(spelt(w.slice(0, k).join(' '))) || named.list.get(plain(w.slice(0, k).join('')).replace(/(.)\1+/g, '$1').replace(/[hy]$/, '')); if (n) return n; } return closest(w);
}
// the word for sūrah was there, so what follows is a name: the nearest in spelling, if one is clearly nearest
function edits(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : /[aeiouy]/.test(a[i - 1]) && /[aeiouy]/.test(b[j - 1]) ? 0.5 : 1)); p = r; } return p[b.length]; }
export function closest(words) {
  const ART = /^(?:al|an|ar|as|ash|at|ad|adh|az|ul|el)$/, w = words.length > 1 && ART.test(words[0]) ? words.slice(1) : words; let best = [9, 0], second = 9;
  for (let k = Math.min(2, w.length); k; k--) { const x = w.slice(0, k).join(''); if (x.length < 4) continue; for (const [n, list] of surahNames) for (const y of list) { const z = plain(y.replace(/[ʿʾʼ‘’'`]/g, '')).replace(/^(?:al|an|ar|as|ash|at|ad|adh|az) /, '').replace(/ /g, ''); if (z.length < 3) continue; const d = edits(x, z) / Math.max(x.length, z.length); if (d < best[0]) { if (best[1] !== n) second = best[0]; best = [d, n]; } else if (n !== best[1] && d < second) second = d; } }
  return best[0] <= 0.4 && second - best[0] >= 0.06 ? best[1] : 0;
}
// the page went somewhere he never asked for
const ASTRAY = /\bwhy(?:'s|’s| is| has| have| did|'d| are)? (?:it|you|that|this) (?:just |randomly )?(?:gone|go|jump\w*|skip\w*|mov\w+|going|went|switch\w*|chang\w*)\b|\byou(?:'ve| have|'re| are|r)?(?: \w+){0,2} (?:gone|went|going|jumped|skipped|moved|switched|taken me|took me|go)\b.{0,24}\b(?:to|back to|into|in)\b|\b(?:wrong|different|another) (?:surah|sura|place|page|juz)\b|\b(?:go|take me|get|bring me) back to where (?:i|we) (?:was|were)\b|\bi (?:didn'?t|did not|never) (?:change|ask|say|move|switch).{0,20}\b(?:surah|sura|go)\b|\bback to where (?:i|we) (?:was|were)\b/i;
function asked1(x) {
  if (/^\W*(?:please )?pause(?: (?:please|it|there|here|now|a (?:sec|second|minute)))?\W*$/i.test(x)) return { name: 'pause' };
  const juz = /\b(?:juz|juzz|just|jus|part) (\d{1,2})\b(?:[^a-z0-9]+(?:the )?(first|second) half)?/i.exec(x); if (juz && +juz[1] >= 1 && +juz[1] <= 30 && (/juz/i.test(juz[0]) || x.trim().length < 9)) return { name: 'juz', juz: +juz[1], part: (juz[2] || 'whole').toLowerCase() };
  const pg = /\b(?:(next|previous|last|this) page|page (?:number )?(\d{1,3}))\b/i.exec(x); if (pg && x.split(/\s+/).length <= 12) { if (pg[2]) return +pg[2] >= 1 && +pg[2] <= 604 ? { name: 'page', n: +pg[2] } : 0; return { name: 'page', rel: /next/i.test(pg[1]) ? 1 : /this/i.test(pg[1]) ? 0 : -1 }; }
  const nth = /\b(?:what(?:'s| is| was)?|read|say|give|tell|play|hear|remind)\b.{0,24}?\b(?:(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last) (?:ayah|aya|verse)|(?:ayah|verse) (?:number )?(\d{1,3}))\b/i.exec(x);
  if (nth && !/\b(?:last|previous)\b/i.test(nth[1] || '') && !/(?<!\b(?:the|this) )\b(?:surah|sura) [a-z]/i.test(x)) return { name: 'read', ayah: nth[2] ? +nth[2] : 1 + 'first second third fourth fifth sixth seventh eighth ninth tenth'.split(' ').indexOf(nth[1].toLowerCase()) };
  if (nth && /\blast\b/i.test(nth[1] || '') && /\bof (?:the|this) (?:surah|sura)\b/i.test(x)) return { name: 'read', ayah: 999 };
  if (/\b(?:start|beginning|opening) of (?:the|this) (?:surah|sura)\b/i.test(x) && /\b(?:what|how|read|say|tell|remind)/i.test(x)) return { name: 'read', ayah: 1 };
  if (/\bhow does (?:the|this) (?:surah|sura) (?:start|begin|go)\b/i.test(x)) return { name: 'read', ayah: 1 };
  if (/^(?:(?:was|is|with) (?:that|it|this) (?:right|correct|ok|okay|good)|did i (?:get|say|read) (?:that|it) (?:right|correctly|wrong)|what did i (?:get|do|say) wrong|where did i (?:slip|go wrong)|what was (?:my|the) (?:mistake|slip))\W*$/i.test(x.trim())) return { name: 'check' };
  const at = /\b(?:surah|sura|surat|suratul) +([^.?!]+)/i.exec(x), n = at && !/\b(?:not|why|corrected|instead of)\b/i.test(x.slice(0, at.index)) ? named(at[1]) : 0, v = /\b(?:ayah|aya|ayat|verse) +(?:number )?(\d{1,3})\b/i.exec(x);
  if (n && v) return { name: 'goto', surah: n, ayah: +v[1] }; if (n) return { name: 'goto', surah: n };
  return 0;
}
const OPENER = /^(?:(?:again|no|yeah|yes|ok|okay|right|alright|actually|well|so|now|but|um|uh|yo|bro|and|then|please)[, ]+)+/i;
// "Test me from a random point", "read me something random from the juz and I'll carry on", in the many ways it is said
const EXPLAINS = /\b(?:when|if|like|because|remember)\b.{0,20}\b(?:i|you|they|someone|the person) (?:say|said|ask|asked|want)\b|\bthat means\b|\bfor example\b|\bmillion\b|\bwhy\b|\bwhen you\b/i;
// "from five different places": how many
export function timesIn(text) { text = text.replace(/\b(?:first|last|final) (?:\w+ ){1,3}(?:ayahs?|ayat|verses)\b/gi, ' '); const m = /\b((?:[a-z0-9]+ )?[a-z0-9]+) (?:different |random |separate |more |other )*(?:places?|spots?|points?|parts|questions?|times|ayahs?|ayat|verses|locations|areas|positions|goes|bits)\b/.exec(plain(text)) || /\b(?:do|pick|make it|like|about) ()([a-z0-9]+)$/.exec(plain(text)); if (!m) return 0; if (m[2]) m[1] = m[2]; const w = m[1].split(' '), n = numberIn(w.slice(-1), true) ?? (/^(?:couple|few)$/.test(w[w.length - 1]) ? (w[w.length - 1] === 'few' ? 3 : 2) : /couple of$/.test(m[1]) ? 2 : 0); return n > 1 && n <= 50 ? n : 0; }
export function testIn(text) {
  text = text.replace(/^.*?\b((?:[a-z0-9]+ ){1,2})(?=questions (?:from|on|about|in)\b)/i, (m) => /\b(?:test|quiz)\b/i.test(m) ? m : 'test me with ' + m.replace(/\b(?:i|want|need|give|ask|me|us|please|can|you|id|like)\b/gi, ' '));
  text = text.replace(/\b(?:juice|jews|jus|just|joz) (?=(?:number )?(?:\d|twenty|thirty))/gi, 'juz ');
  text = text.replace(/\bwhy (?:don'?t|do not) (?:you|we)\b,?/gi, ' '); if (!/\b(?:test|quiz|question|examine)/i.test(text) && (timesIn(text) && /\b(?:places?|spots?|points?|questions?)\b/i.test(text) && /\b(?:sura\w*|juz)\b/i.test(text) || /\bask me (?:from|on|about|in)\b/i.test(text))) text = 'test me ' + text.replace(/\bask me\b/i, '');
  if (/\bsee if i (?:still |really |actually )?know\b|\b(?:check|find out) (?:if|whether) i (?:still |really )?know\b|\b(?:fire|throw|chuck|shoot|hit) (?:me )?(?:with )?(?:some|a few|a couple of|[a-z]+) questions\b|\bgrill me\b/i.test(text)) text = 'test me on ' + text.replace(/^.*?\b(?:see|check|find out) (?:if|whether) i (?:still |really |actually )?know /i, '').replace(/ properly\b/i, '');
  const x = tested(text.replace(/\b(from|on|in) (?:the |this )?(?:solar|sewer|soda|sora|sorrow|sofa|salah)\b(?=\W*$)/i, '$1 the surah').replace(/\b(?:give|ask) (?:me|us) (?=(?:[a-z0-9]+ ){1,4}(?:questions?|places?|spots?|points?)\b)/i, 'test me from ').replace(/^\W*(?=(?:[a-z0-9]+ )(?:questions|random places|different places))/i, 'test me from ')); if (!x) return x; const n = timesIn(text); return n ? { ...x, count: n } : x;
}
function tested(text) {
  const x = text.split(/(?<=[.?!])\s+/).filter((y) => /[a-z]/i.test(y)).pop() || '', t = plain(x); if (!t || EXPLAINS.test(text) || /\b(?:dont|do not|stop|not|didnt|went|gone|weird|thats)\b/.test(t)) return null;
  const random = /\brandom(?:ly)?\b|\b(?:any ?where|some ?where|any (?:place|point|ayah|verse)|surprise me)\b/.test(t), asks = /\b(?:test|tested|testing|quiz|examine|question) (?:me|us)\b|\b(?:be|get) tested\b|^(?:lets |can we |start |do )?(?:a )?(?:test|quiz)(?: me)?$/.test(t);
  const does = /\b(?:test|quiz|start|read|recite|play|give|pick|choose|go|take|begin|throw|jump|do|say|put|ask)\b/.test(t); if (!(asks || (random && does)) || t.split(' ').length > 30) return null;
  const j = /\b(?:juz|juzz|jus|part) (?:number )?((?:twenty |thirty )?[a-z0-9]+)\b/.exec(t), n = j ? numberIn(j[1].split(' '), true) : null, where = /\b(?:on|from|in|of|about) (?:the )?(?:surah|sura|surat|suratul) ([a-z ]{3,24})$/.exec(t), s = where && !/^(?:please|now|again|and|or|that|this|im)\b/.test(where[1]) ? surahIn(where[1], true) || 0 : 0;
  if (n >= 1 && n <= 30) return { name: 'test', of: 'juz', juz: n }; if (s) return { name: 'test', of: 'surah', surah: s };
  const su = /\b(?:sura\w*|chapter)\b/.test(t), ju = /\b(?:juz|juzz|jus|jews|juice)\b|\b(?:the|this|whole) (?:just|part)\b/.test(t);
  return { name: 'test', of: /\b(?:quran|koran)\b/.test(t) ? 'all' : su && !ju ? 'surah' : ju && !su ? 'juz' : null };
}
const FREE = /^(?:(?:ok|okay|right|alright|now|lets|can you|can we|please|just|i want to|back to) )*(?:stop (?:testing|quizzing|the test|taking turns)(?: me)?|no more (?:tests?|questions|testing)|(?:back to |go back to )?(?:normal|normal mode|normal revision|just revising|just revise|revision mode|revise mode)|let me (?:just )?(?:read|recite|revise)(?: (?:now|normally|by myself|on my own|it))*|just listen(?: to me)?|(?:just )?revise normally)$/;
// A name is matched by its sound, so "let's read the menu" can come out as Al-Maʿūn. Without the word sūrah, a request made of
// everyday words alone is no sūrah; and what somebody else read, or he read last year, is no request.
const EVERYDAY = new Set('a an the this that these those it is was are be i you we he she they me us him her them my your our his their of on in at to for from with and or but so if then now later soon again today tomorrow tonight way other first second last next left right one two time day home house work car road sign menu chapter book paper news letter email message messages window door boot seat leave stay sort out forward back call go come stop start move turn read play open let lets can could will would shall should want like need have has had get got do did done make take put give well maybe think thing things some any more bit little longer long good bad new old blue red black white question answer story article map music song food shopping break instructions football podcast mosque mum dad friend brother sister headlines ten five end enough ill im its thats well quickly please just another each every no yes up down off over under'.split(' '));
const PAST = /\b(?:he|she|they|my (?:brother|sister|friend|teacher|son|daughter|dad|mum|cousin)|the imam|last (?:year|month|week)|when i was|homework|headlines|both of you|on the ticket|in the box|the menu)\b/i, ASKS = /\b(?:lets|let's|take me|go to|can we|i want|i wanna|start)\b/i;
function elsewhere(text, c) {
  if (PAST.test(text) && !ASKS.test(text)) return true; if (/one,? two,? three/i.test(text)) return true;
  if (c.name !== 'goto' || !c.surah || /\bs[aeiou]+r+[aeiou]|\b(?:ayah?|verse)\b/i.test(text)) return false;
  return plain(text).split(' ').every((w) => EVERYDAY.has(w));
}
// a sūrah's name spelt out just as it is written, with no word for sūrah beside it
function speltIn(text) {
  const bare = (x) => plain(x.replace(/[ʿʾʼ‘’'`]/g, '')), t = ' ' + bare(text) + ' ', few = t.trim().split(' ').length <= 5, hit = surahNames.filter(([, list]) => list.some((x) => {
    const full = bare(x), k = full.replace(/^(?:al|an|ar|as|ash|at|ad|adh|az) /, ''); if (/^(?:noon|calf|the opening|opening)$/.test(k)) return false;
    return (full !== k && t.includes(' ' + full + ' ')) || (k.length >= 4 && !EVERYDAY.has(k) && t.includes(' ' + k + ' ')) || (few && /^(?:hud|nuh|qaf|tur|fil|rum)$/.test(k) && t.endsWith(' ' + k + ' ')); })); return hit.length === 1 ? hit[0][0] : 0;
}
// what an English ear writes when it hears "sūrah", "āyah" and a few plain words over a car. Only where nothing else would fit
// from other accents
// The tool's name, said first as one says a friend's: "Zayd, what's next?" The better ear writes it in a few ways.
const NAME = /^\W*(?:(?:yeah|yes|alright|hey|hi|hello|yo|oh|ok|okay|right|so|um|uh|listen|wait|no|bro|ya)\W+)*(?:z(?:a|e|ae|ai|ay|ey|ei)[iy]?(?:e?d|t|yed|yid)e?|sayd|dayd|dade|zay)\b(?!['’]s\b| (?:is|was|has|had|said|says|told|and|came|comes|will|would|called|wants|lives|went|who)\b)[\s,.!?…-]*/i;
// said alone it is a very short word, and comes out as another: on its own any of these is the name
const ALONE = /^\W*(?:(?:hey|yo|okay|ok|oi)\W+)?(?:date|tate|zed|zate|zeyt|zage|zade|fade|seyd|zay)\W*$/i;
export function unname(text) { if (ALONE.test(text || '')) return { named: true, text: '' }; const late = /^(?:.*[.?!…])\s+((?:(?:hey|yo|okay|ok|so|right|yeah),? )?za[iy]d\b.*)$/is.exec(text || ''); if (late && NAME.test(late[1])) text = late[1];      // his name after a long talk to somebody else: what counts starts there
  const m = NAME.exec(text || ''); return m ? { named: true, text: text.slice(m[0].length).replace(/^[a-z]/, (x) => x.toUpperCase()) } : { named: false, text }; }
const accents = (t) => unname(t).text
  .replace(/^(\W*(?:(?:okay|ok|and|so|now|please|can you)\W+)*)(?:tests|tested|text) me (?=(?:from|on|in)\b)/i, '$1test me ').replace(/\bsurah? (?:al[ -])?(?:malte?|molte?|moulk|mulch|mulc|mulk?e|milk|mullk)\b/gi, 'Surah Al-Mulk')
  .replace(/\b(?:air|eye|aya|ire|i) by (?:air|eye|aya|ire|i)\b/gi, 'ayah by ayah').replace(/\b(?:ayah?|air|eye|aya)[, ]+(?:(?:but|bye|buy|and|be|my)[, ]+)?(?:ayah?|air|eye|aya)\b(?=[,.!?]*(?:\s+(?:you|i|i'll|let|please|okay|from|starting|with|zayd|then|now)\b|\s*$))/gi, 'ayah by ayah')
  .replace(/\b(?:sort of sloth|saw us off|(?:surah?|sort of) (?:soft|sauf|sloth|sas))\b/gi, 'Surah As-Saff')
  // "Suratun-Nas", "Suratul Fath", "Suratur-Rahman": the ending joins the name; it is not part of it
  .replace(/\bsurat(?:u[lnrsdtz]?|ush|udh|uth)[ -]+(?:to )?(?=[a-z'’]{2})/gi, 'surah ').replace(/\bsuratu([nlrszd])(\1?[a-z]{3,})\b/gi, (m, c, r) => 'surah ' + r).replace(/\bsurah to (?=[a-z]+['’]?[a-z]*\W*$)/gi, 'surah ').replace(/\bsurah u(q[a-z]{2,})\b/gi, 'surah $1')
  .replace(/\bjust (?=(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|a few) (?:ayahs?|ayat|ayas?|verses?|pages?|words?|surahs?)\b)/gi, 'only ')
  .replace(/\b(surah? )?(?:ad?[ -]?)?dh?uha\b/gi, 'surah ad-duha')
  .replace(/\b(the|an|a|this|that|next|last|each|every|whole|previous|first|my|one) (?:s?ires?|eyre|ayer|ayre|aiyah|ayo|eye-?a)\b(?! (?:brigade|alarm|truck|engine))/gi, '$1 ayah')
  .replace(/\b(let'?s do|go to|open|read me|test me from|how about) so,? (?:at|a|al|and)[- ](?=[a-z]{3,}\W*$)/gi, '$1 surah ')
  // the word ayah in front of a number: "I-255", "I are 103", "iOS 6", "IR 96", "i'er 114", "read me I have five"
  .replace(/\bI[- ]?O[- ]?A[- ]?T(?=[- ]?\d)/g, 'ayah').replace(/\b(?:i are|i'?m at|i[ -]?o['’]?s?|i[ -]?r|i['’]?er|ire|ira|eye|aye|aya|ia|iya|aia|hire|ayer|air|aire|err|heir|a year|i)(?:[- ,]+(?:number )?|(?=\d))(?=\d{1,3}\b(?! ?(?:%|percent|minutes?|mins?|years?|juz|times|days?|hours?|pages?|surahs?)))/gi, 'ayah ').replace(/\bayah[- ]+(?=\d)/gi, 'ayah ').replace(/\b(read me|play me|go to|take me to|from) i have (?=(?:\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)\W*$)/gi, '$1 ayah ')
  .replace(/\b(half of|quarter of|third of|on|of|in|do|revise|recite) (?:just|jaws|jews|jus|jers|joes|chews|dues) (?=(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|twenty|thirty)\b(?! (?:ay\w+|verses?|pages?|minutes?|surahs?|words?|or|more)))/gi, '$1 juz ').replace(/\bstar (?=from|at|with)/gi, 'start ')
  .replace(/\b(surah? |of )(?:back+[aeo]r?a?h?|baker|bakker|becker|bukkah?ra|bacara|bakar)\b/gi, '$1al-baqarah').replace(/\bsurah? k[ae]h?\b(?!-)/gi, 'surah al-kahf').replace(/\brape me (?=ayah)/gi, 'read me ')
  .replace(/\bI\.?O\.?'?s\b/g, 'ayahs').replace(/\bi\.? ?e\.?,? (?=\d{1,3}\b)/gi, 'ayah ').replace(/^(\W*(?:(?:can you|please|just|no|okay|ok|yeah)[, ]+)*(?:go |take me |move |jump )?back) to (?:is|ayahs|ires|eyes|verses|ayat)\W*$/i, '$1 two ayahs')
  .replace(/\bsur(?:a|ah|at|atul?|ay)[ -]?(?:y?asim|yasin|yaseen|yasim)\b/gi, 'surah yaseen').replace(/\bsuratul?[ -](?:kaa?f|khaf|caf|cough)\b/gi, 'surah al-kahf').replace(/^\W*(?:just )?stop me off\b/i, 'start me off').replace(/^\W*(?:your|you're) start\W*$/i, 'you start').replace(/\bstock ?bro\b/gi, 'stuck bro');
export const misheard = (t) => accents(t)
  .replace(/^(?:so|us|as|a|oh|yo|sir|the)?[ ,]*(?:s?[aeiou]?l+[aeiou][mt]?\w*[ ,]+){1,2}(?:my |a |i |to |of |me )?(?:add?ic\w*|a?l?[ae][iy]?[kc][ou]m\w*|lay ?k?come?|like ?(?:um|him|them|come)|(?:a )?lake ?(?:um|him|come))[.!?]*$/i, 'assalamu alaykum')
  .replace(/\b(first|last|next|this|which|what) (?:juice|jaws|jewels|jews|joos|juzz|jus)(?= is\b|[.!?]*$)/gi, '$1 juz').replace(/^(which|what) (?:does|chooses|juices|jewels|jews|choose|juice) (?:is )?this\b/i, '$1 juz is this')
  .replace(/\b(the|next|previous|last|this) (?:soda|sauna|sora|sorry|sarah|saga|sofa) (before|after|again)\b/gi, '$1 surah $2').replace(/\bfat ?(?:hair|her|ha|a|half)\b(?= or )/gi, 'fatha').replace(/\bor (?:a )?(?:casserole|castle|cassera|cassette)\b/gi, 'or a kasra')
  .replace(/\bwhich (?:ia|i are|i|ire|eye) (comes|is) next\b/gi, 'which ayah $1 next').replace(/\bto the previous(?: item| ire| idea)?(?=[.!?]*$)/gi, 'to the previous ayah')
  .replace(/\b(do|did|read|reading|start|with|to|revise|revising|meant|open|recite|recommend(?: you)?(?: do| to do| to)?) (?:(?:sort|sorta|sorted|sword|sought|soar|sore) (?:of|out|with|to)|sora|soda|sorra|sordid) (?:(?:the|to|a|til|till|with) )?/gi, '$1 surah ')
  .replace(/\b(from|to) (?:ire|iron|im|i am|i|eye|air|ira|aya|iya)[ \-\/]*(\d{1,3})\b/gi, '$1 ayah $2')
  .replace(/\b(from|to) (?:i|eye|iya|ire|ayat|aya)[.,]? (?:at |a |an )?(?=(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b)/gi, '$1 ayah ')
  .replace(/\bnext (?:bird|burst|birth|worse|version)\b/gi, 'next verse').replace(/\bnext red\b/gi, 'next word').replace(/\bprevious (?:version|burst)\b/gi, 'previous verse').replace(/\bsave the full (?:verse|version)\b/gi, 'say the full verse')
  .replace(/\b(change|switch|another|different) (the )?(?:recital|recycling|recite|receipt|recyclers?)\b/gi, '$1 $2reciter').replace(/\btake (?:curves?|terms|tons)\b/gi, 'take turns').replace(/\b(mind'?s? gone) (?:blind|black|plank)\b/gi, '$1 blank').replace(/^(?:it|and) tests me\b/i, 'test me')
  .replace(/^what'?s? (?:is )?(?:your |the )?(?:exit|noise|saw her|sir|soar) (?:is this )?again\b/i, 'what surah is this again').replace(/\bback one (?:night|i am|iron|ire|hire|eye)\b/gi, 'back one ayah');
// "Yeah, go ahead" is no Sūrah Hūd, and "let's try another" no Sūrah An-Naṣr: a plain answer names a sūrah only when the name itself is in it
const saysName = (text, n) => { const t = ' ' + plain(text) + ' '; const l = surahNames.find((s) => s[0] === n); return !!l && l[1].some((x) => { const y = plain(x.replace(/[ʿʾʼ‘’'`]/g, '')).replace(/^(?:al|an|ar|as|ash|at|ad|adh|az) /, ''); return y.length > 3 && t.includes(' ' + y + ' '); }); };
// "ayah by ayah", "one ayah each", "can we alternate", "you do one, I do one": taking turns. AY: the ways the word is written down
const AY = '(?:a+[iy]+y?a*h?s?|i+y*ah?s?|ia|eye|ayat|verses?|one|line|lines)';
const TURNS = new RegExp(`\\b${AY} (?:by|for|after|and|per) ${AY}\\b(?! (?:to|two|three|\\d))|\\b(?:one |an? )?${AY} each\\b|\\b(?:alternat\\w+|take turns|taking turns|trade (?:ayahs|verses|off)|(?:swap|switch) (?:off|ayahs?|ayas?|verses?|turns|every|each)|back and forth|tag team)\\b|\\byou (?:go|start|read) first (?:and |then |and then )*(?:i|me|ill)\\b|\\b(?:me|you) then (?:you|me)\\b`, 'i');
// "sūrah" with a name after it, not "which surah did you say"
const NAMEDONE = /\bs(?:u|oo?)ra[ht]?s? (?:(?:al|an|ar|as|ash|at|ad|adh|az) )?(?!(?:i|im|ive|you|did|do|is|was|that|this|it|please|then|now|today|again|instead|one|for|from|to|with|and|or|the|a|in|on|of|we|he|she|they|which|what|bro|man|really|though|else|called|name|number|before|after|first|last|next|would|should|can|could|me|my|not|have|has|no|yes|yeah|maybe|because|if|but|so)\b)[a-z]+/;
// what people put round a request without changing it
const FRONT = /^\W*(?:(?:o+k(?:ay)?|okay so|so|um+|uh+|erm+|hmm+|ah+|oh|yo+|bro|bruv|akhi|akhee|ya akhi|habibi|ya|bhai|mate|man|fam|dude|boss|wait|actually|sorry|right|al?right|listen,|look,|like,|no,? no|no,|wait,? no|hey|yeah|yes|acha|achha|yalla|wallah|wallahi|al-?hamdu ?-?lillah|subhan ?al+ah|mash?a?a? ?-?al+ah|insh?a?a?'? ?-?al+ah|astagh?firullah|bismillah|ameen|you know what)[,.!…-]*\s+)+(?=\S)/i;
const BACKEND = /[,.!?\s]+(?:please|pls|bro|bruv|man|mate|fam|dude|innit|yeah|insh?a?a?'? ?-?al+ah|thanks|thank you|jazak ?allah(?: khair\w*)?|then|now|for me|real quick|quickly|if you (?:don'?t mind|can|could|want)|akhi|habibi|bhai|though|you know)[.!?\s]*$/i;
const undress = (t) => { let x = t.replace(FRONT, ''); for (let k = 0; k < 3; k++) x = x.replace(BACKEND, ''); return x; };
// everyday Urdu, Hindi and Arabic for the same requests, as an English ear writes them
const ABROAD = [
  [/\b(?:main |mein |mai |me )?(?:bh?ool|bhul) (?:gaya|gai|gayi|gya)(?: hoon| hu| hun)?\b|\b(?:ana )?nas[ie]+t(?:u|oo)?\b/i, " I forgot what's next "], [/\ba+ga?[iey]+ (?:kya|kia|batao|bata|bolo|ka|btao)(?: (?:hai|he|do|dein|kya hai))*\b|\bma+(?:dh|z|th)a ba[' ]?a?d(?:aha|ahu)?\b|\b(?:wa )?ma ba[' ]?d(?:aha|ahu)\b/i, " what's next "],
  [/\b(?:phir|fir|pher) (?:se|say)\b|\bdobara\b|\bmarra(?:tan)? ukhra\b|\ba[' ]?id(?:ha)?\b(?=\W*$)/i, ' say that again '], [/\bruko\b|\bruk ja+o\b|\bthehro\b|\b[qk]if\b(?=\W*$)/i, ' pause '], [/^\W*bas\W*$/i, ' pause '],
  [/\bagli (?:aya[ht]?|ayat)\b/i, " what's the next ayah "], [/\bpi(?:ch|chh)li (?:aya[ht]?|ayat)\b/i, ' what was the ayah before '], [/^\W*(?:sahih?|saheeh|sah|theek tha|sahi hai|sahi tha)\W*$/i, ' was that right '],
];
const OPENS = /\b(?:shuru (?:karo|karein|karte hain)|(?:parh|par|pard|padh)(?:o|te hain|te hai|te hein|ein|na hai|na)|sunao|suna do|sunaiye|nabda['ʾ]?|nabda|iqra['ʾ]?|chalo|mujhe)\b/gi;
function abroad(t) { for (const [re, en] of ABROAD) if (re.test(t)) t = t.replace(re, en).trim(); if (/\bsura\w*\b/i.test(t) && OPENS.test(t)) { OPENS.lastIndex = 0; t = "let's read " + t.replace(OPENS, ' ').replace(/\s+/g, ' ').trim(); } OPENS.lastIndex = 0; return t; }
// "juz 29, no wait, juz 30", "Surah Hud, I mean Nuh": what he settled on is what counts
const MIND = /[,.;!?…-]*\s+(?:(?:oh|ah|um|uh),? )*(?:(?:no|nah|wait|sorry|actually|hold on)[,. ]+)*(?:no|nah|sorry|actually|i mean(?:t)?|scratch that|or rather|make that|make it|wait)\b[,.]*\s+/ig;
const PLACE = new Set(['goto', 'juz', 'page', 'portion', 'test', 'read', 'turns']), SET = new Set(['slower', 'faster', 'louder', 'quieter']);
function changed(t) {
  const m = [...t.matchAll(MIND)].filter((x) => x.index > 3); if (!m.length || t.split(/\s+/).length > 24) return null; const x = m[m.length - 1], head = t.slice(0, x.index), tail = t.slice(x.index + x[0].length); if (tail.length < 2) return null;
  const a = dressed(head), b = dressed(tail), A = a.command, B = b.command, soft = /^\W*(?:no|nah)\b/i.test(x[0].trim()) && !/,|\.|wait|actually|mean/i.test(x[0]); if (soft && !(A && B)) return null;
  const num = /^\W*(?:(?:juz|ju[sz]+|page|ayah?|aya|verse|number) )?((?:twenty |thirty |forty |fifty |sixty |seventy |eighty |ninety )?[a-z0-9]+)\W*$/i.exec(tail), n = num ? numberIn(num[1].toLowerCase().split(' '), true) : null, kind = /\bpage\b/i.test(tail) ? 'page' : /\b(?:aya\w*|verse)\b/i.test(tail) ? 'ayah' : /\bju[sz]/i.test(tail) ? 'juz' : '';
  if (A && n) { if (A.name === 'juz' && (kind === 'juz' || !kind) && n <= 30) return { ...a, command: { ...A, juz: n } }; if (A.name === 'page' && kind !== 'juz' && n <= 604) return { ...a, command: { ...A, n } }; if (A.name === 'goto' && A.ayah && (kind === 'ayah' || !kind)) return { ...a, command: { ...A, ayah: n } }; if (A.name === 'test' && A.juz && n <= 30) return { ...a, command: { ...A, juz: n } }; if (A.name === 'read' && kind !== 'juz') return { ...a, command: { ...A, ayah: n } }; }
  if (B) return b;
  const s = tail.split(/\s+/).length < 5 && (A && (A.surah || A.name === 'juz') || /\bsura\w*\b/i.test(head) || surahIn(head.replace(/^.*\b(?:do|read|to|open|on|start) /i, ''), true)) ? surahIn(tail.replace(/[.?!,]/g, '').replace(/^(?:surah?|let'?s do|do) /i, ''), true) : 0;
  return s ? { command: A && A.name === 'test' ? { ...A, of: 'surah', surah: s, juz: undefined } : { name: 'goto', surah: s }, talk: null } : null;
}
// "Surah Nuh, not Hud", "I said Nuh"
const denied = (t) => t.replace(/(^|[,.]? )(?:and )?not (?:surah? )?[a-z' -]+?(?=,|\.|$)/i, (m, a, at) => /\bsura/i.test(t.replace(m, '')) || at === 0 ? ' ' : m).replace(/^\W*(?:(?:no|nah),? )*i (?:said|meant|want(?:ed)?)\b,?(?= *(?:for )?(?:sura|ju[sz]|ayah? \d|page))/i, "let's read ").replace(/^[\s,.]+/, '');
// two things in one breath: the place comes first, and how fast or loud is done with it
function both(t) {
  if (t.split(/\s+/).length > 22 || !/\b(?:and|then|but)\b/i.test(t)) return null; const m = /^(.{4,}?),? (?:and then|and|then|but)(?: also)? (.{4,})$/i.exec(t.trim()); if (!m) return null; const a = dressed(m[1]), b = dressed(m[2]), A = a.command, B = b.command; if (!A || !B || A.name === B.name) return A && B && A.name === 'goto' ? a : null;
  if (PLACE.has(A.name) && (A.surah || A.juz || A.ayah || A.n) && !PLACE.has(B.name) && !/\b(?:and|then) (?:ayah?|verse|page|\d)/i.test(t)) return { ...a, command: { ...A, ...(SET.has(B.name) || ['whole', 'turns', 'test'].includes(B.name) ? { also: B.name } : {}) } };
  if (PLACE.has(B.name) && (B.surah || B.juz || B.ayah || B.n) && !PLACE.has(A.name)) return { ...b, command: { ...B, ...(SET.has(A.name) ? { also: A.name } : {}) } };
  if (SET.has(A.name) && !SET.has(B.name)) return { ...b, command: { ...B, also: A.name } }; if (SET.has(B.name) && !SET.has(A.name)) return { ...a, command: { ...A, also: B.name } }; if (SET.has(A.name) && SET.has(B.name)) return { ...a, command: { ...A, also: B.name } };
  return null;
}
// "keep repeating āyāt five to seven until I know them", "help me memorise the next āyah", "do this āyah five times"
const UNTIL = /\b(?:until|till) (?:i(?:'?ve)? (?:know|got|get|have|learn|can|remember|memori[sz]e)|(?:it|they)(?:'?s| is|'?re| are)? (?:all )?(?:solid|right|perfect|stuck|locked|in my (?:head|heart|memory)))|\b(?:drill|memori[sz]e|loop|solidify)\b|\bkeep (?:repeating|looping|going over)\b|\bon (?:a )?(?:loop|repeat)\b|\blearn (?:this|these|(?:the )?(?:ayahs?|verses?|next|first|last))\b/i;
const TIMES = /\b(?:(?:do|repeat|say|recite|read|go over|play|try|practi[sc]e) .{0,30}?(ayahs?|verses?|this|that|these|it|one).{0,14}?) ((?:[a-z]+|\d+)) (?:more )?times\b/i;
function solidly(said) {
  const t = undress(abroad(said)).replace(/[’]/g, "'"); if (t.split(/\s+/).length > 18 || /\b(?:did|have|has|had|already|used to|was|want to (?:be|become)|how (?:do|can|should|long))\b/i.test(t) || /\b(?:don'?t|stop|no more|enough|without)\b/i.test(t) || /\bhow\b|\b(?:the|whole|entire) (?:qu?r'?a|book)|\btrying to memori|\blearn(?:ing)? the meaning/i.test(t)) return null;
  const m = TIMES.exec(t), times = m ? numberIn([m[2].toLowerCase()], true) : 0, need = times >= 2 && times <= 20 ? times : 0; if (!need && !UNTIL.test(t)) return null;
  const c = { name: 'solid', ...(need ? { need } : {}) }, bare = need ? t.slice(0, m.index + m[0].length).replace(/ (?:[a-z]+|\d+) (?:more )?times$/i, '') : t.replace(/\b(?:until|till) (?:i|it|they)\b.*$/i, '');
  let g = /\b(?:these|those|this) ((?:[a-z]+|\d+)) (?:ayahs?|ayat|ayas|verses?)\b/i.exec(bare); if (g) { const n = /couple/i.test(g[1]) ? 2 : /few/i.test(g[1]) ? 3 : numberIn([g[1].toLowerCase()], true); if (n > 1 && n < 21) return { ...c, near: n }; }
  g = /\bnext (?:(couple|few|[a-z]+|\d+) )?(?:of )?(?:ayahs?|ayat|ayas|verses?|one)\b/i.exec(bare); if (g) { const n = !g[1] ? 1 : /couple/i.test(g[1]) ? 2 : /few/i.test(g[1]) ? 3 : numberIn([g[1].toLowerCase()], true); if (n > 0 && n < 21) return { ...c, next: n }; }
  const p = portionIn(bare); if (p) return p.ayat && p.ayat < 11 && p.from === 'last' && !p.surah && !p.juz ? { ...c, near: p.ayat } : p.frac ? null : { ...c, portion: p };
  g = /\b(?:ayahs?|aya|verses?) (?:number )?((?:twenty |thirty |forty |fifty |sixty |seventy |eighty |ninety |a hundred and )?[a-z0-9]+)\b/i.exec(bare); const n = g ? numberIn(g[1].toLowerCase().split(' '), true) : 0, su = /\bsura/i.test(bare) ? surahIn(askedIn(bare) || '', true) || 0 : 0;
  if (n) return { ...c, portion: { ayah: [n, n], ...(su ? { surah: su } : {}) } }; if (su) return null;
  if (/\b(?:page|juz|half|quarter|surah?t?)\b/i.test(bare)) return null;
  return /\b(?:this|that|the|it|one|them|these|those|ayahs?|verses?|loop|repeat)\b/i.test(bare) ? c : null;
}
// how he wants to be corrected, asked for by voice
const WAYSOF = [
  ['ayahend', /\b(?:don'?t|do not) (?:correct|stop|interrupt|jump on) me (?:so|too|that) (?:early|soon|fast|quick(?:ly)?|quick)\b|\bwait (?:a bit |a little )?longer before (?:you |correcting |stopping |interrupting )|\b(?:let me|wait (?:until|till|for me)|don'?t (?:interrupt|stop|correct|cut) me(?: off)?|(?:only |just )?(?:correct|stop|tell) me (?:only |just )?(?:at|after|when|once))\b.{0,22}\b(?:finish|finished|end|after|done|complete)\b.{0,14}\b(?:the |an |my |each |every |this )(?:ayah?|aya|verse|line)\b|\byou'?re (?:cutting me off|interrupting me)\b|\b(?:stop|don'?t keep) (?:cutting me off|interrupting me)\b|\byou (?:corrected|stopped|interrupted) me too (?:early|soon|fast|quickly)\b/i],
  ['place', /\b(?:turn|switch) (?:your|the) voice off\b|\b(?:turn|switch) off (?:your|the) voice\b|\bdon'?t (?:talk|speak) (?:to me|at all|anymore)\b/i],
  ['quiet', /\b(?:just|only) (?:listen(?! to (?:your|him|her|them|his|my))|let me (?:read|recite|finish))\b|\b(?:do(?:n'?t| not)|stop|no|without) (?:correct(?:ing|ions?)?|interrupt(?:ing)?|stop(?:ping)?) ?(?:me|my|until|till|for now|at all|please|$)|\b(?:save|leave|keep) (?:the |my |all )?(?:corrections?|mistakes?) (?:for|till|until|to) (?:the end|after)|\b(?:tell|correct) me (?:only |just )?(?:at the end|afterwards|when i'?m (?:done|finished))\b/i],
  ['aloud', /\b(?:start|you can|go back to|please) (?:correct(?:ing)?|stop(?:ping)?|interrupt(?:ing)?) me\b(?!.{0,20}\b(?:end|only|if)\b)|\bcorrect me (?:again|now|as i go|as we go|straight away|whenever|when i (?:make|slip|mess))\b|\bcorrections (?:back )?on\b/i],
  ['gentle', /\bonly (?:correct|stop me (?:on|for|at)|tell me|pick up) (?:me on )?(?:the |my )?(?:big|major|serious|clear|proper) (?:ones?|mistakes?|slips?|errors?|things?)\b|\bonly (?:correct|stop|tell|interrupt) me (?:if|when|for|on)\b.{0,30}\b(?:big|major|clear|serious|obvious|proper|really)\b|\b(?:be|go) (?:a (?:bit|little) )?(?:more )?(?:lenient|gentle|gentler|easier on me|easy on me|less strict)\b|\b(?:too|so|less) strict\b/i],
  ['strict', /\b(?:be|go) (?:a (?:bit|little) )?(?:more strict|stricter|strict|harsher|harder on me)\b|\b(?:correct|pick up|catch) (?:every(?:thing| single| little)|all my)\b/i],
  ['words', /\b(?:give|tell|read|say) (?:me )?the (?:right |correct |actual )?words? (?:straight ?away|right ?away|immediately|instantly|directly|instead)\b|\bjust (?:give|tell) me the (?:right|correct) words?\b/i],
  ['place', /\b(?:just|only) (?:tell|show|give) me (?:where|the place|which word)\b(?!.{0,12}\b(?:i am|am i|we)\b)|\blet me (?:find|work|figure) (?:it )?(?:out )?(?:the word )?(?:for )?my ?self\b/i],
  ['notone', /\bdon'?t beep\b|\b(?:that|the|this) (?:beep|beeping|ding) (?:is|sound is|noise is) (?:so |really |very |a bit |too )?(?:annoying|loud|distracting|irritating)\b|\b(?:no|without the|stop the|turn off the|get rid of the|lose the|don'?t (?:like|play|do|want) the) (?:beep|tone|beeping|noise|sound|ding)s?\b/i],
  ['recording', /\b(?:are you|is (?:this|it|that)|am i (?:being )?|is (?:this|the) (?:app|tool|thing)|are we (?:being )?)(?:still )? ?(?:being )?record(?:ing|ed)\b|\bdo you record\b|\b(?:turn|switch|stop|disable) .{0,14}\brecording\b(?: off| me)?|\bstop recording\b|\bwho (?:can )?(?:hears?|listens? to) (?:this|these|me|the record)/i],
  ['hafs', /\b(?:wash|wars|war|worsh) instead of\b|\binstead of (?:hafs|halves|halfs|half's|huffs)\b|\b(?:warsh|qaloon|qalun|ad ?doori|duri|khalaf|shu'?bah?)\b|\bother (?:qira'?a\w*|riwaya\w*)\b/i]];
function wayOf(said) {
  const t = said.replace(/[’]/g, "'"), n = t.split(/\s+/).length; if (n > 22 || /\b(?:did|would be|it'?d be|could it|you (?:just|didn'?t)|i (?:feel|think) (?:like )?(?:it|you))\b/i.test(t)) return null;
  const w = WAYSOF.find(([, r]) => r.test(t)); if (!w) return null; if (w[0] === 'quiet' && /\b(?:why|don'?t stop)\b/i.test(t)) return null; return w[0];
}
// something he asks about a surah: how long it is, which juz it is in, what comes after it. "This surah" is the one he is in (0)
const FACTS = [['length', /\bhow (?:long|big|many (?:ayahs?|ayat|ayas|verses|eyes))\b(?!.{0,30}\b(?:left|to go|remaining|until|till|did|have i|do i)\b)/i], ['juz', /\b(?:what|which) (?:juz|jews|just|part)(?:'?s)? (?:is|does|of|has)\b/i], ['after', /\b(?:what|which)(?:'?s| is)?\b.{0,16}\b(?:comes? after|is after|after|follows)\b/i], ['before', /\b(?:what|which)(?:'?s| is)?\b.{0,16}\b(?:comes? before|(?:is |what'?s )before)\b/i]];
function about(said) {
  const t = said.replace(/[’]/g, "'").replace(/[.?!,]+/g, ' ').replace(/\s+/g, ' ').trim(); if (t.split(' ').length > 14) return null; const f = FACTS.find(([, r]) => r.test(t)); if (!f) return null;
  if (/\b(?:this|the|that) sura[ht]?\b(?! (?:al|an|ar|as|at|ad|az|ash)?\b.{3})/i.test(t)) return { name: 'fact', of: f[0], surah: 0 };
  const m = /\bsura(?:h|t|ht)? (?!(?:is|comes?|goes|after|before|has|in)\b)(.+)$/i.exec(t) || (f[0] === 'after' || f[0] === 'before' ? /\b(?:after|before|follows) (.+)$/i.exec(t) : f[0] === 'juz' ? /\b(?:is|does|of|has) (.+)$/i.exec(t) : /\b(?:is|are|has|does|in) (?:there )?(?:in )?(.+)$/i.exec(t)); if (!m) return null;
  if (/^(?:this|that|it|them|the|these|those|there|here|now)\b/i.test(m[1])) return null;
  const n = surahIn(m[1].replace(/^(?:surah? |there |in )+/i, '').replace(/ (?:in|on|have|has|got|come|please|again|starts?|begins?|then|bro)$/i, ''), true); return n ? { name: 'fact', of: f[0], surah: n } : null;
}
// "skip this ayah", "go forward two ayahs": on from here without reciting it
function onward(said) {
  const t = said.toLowerCase().replace(/[’']/g, '').replace(/[.?!,]+/g, ' ').replace(/\s+/g, ' ').trim(); if (t.split(' ').length > 12 || /\b(?:you|it|i|he|she) (?:just |keep |kept |keeps |always )?skip|\b(?:dont|didnt|not|did i|have i|why|back|surah?|juz|page|test|question)\b/.test(t)) return 0;
  const A = '(?:ayahs?|ayat|ayas?|verses?|eyes?|ires?)', m = new RegExp(`\\b(?:skip|jump|move|go) (?:forwards?|ahead|on|over|past)?(?: by)? ?(a couple(?: of)?|a few|one|an|a|two|three|four|five|six|seven|eight|nine|ten|\\d{1,2})(?: more)? ${A}(?: (?:forwards?|ahead|on))?\\b`).exec(t);
  if (m && (/\bskip|forward|ahead|\bon\b|past|over/.test(m[0]))) { const n = /couple/.test(m[1]) ? 2 : /few/.test(m[1]) ? 3 : /^(?:an?|one)$/.test(m[1]) ? 1 : numberIn([m[1]], true); return n > 0 && n < 41 ? n : 0; }
  return new RegExp(`\\b(?:skip|miss out|leave out|jump over)(?: over)? (?:this|that|the) ${A}\\b|\\b${A} skip it\\b|^(?:(?:ok|okay|just|can we|can you|please|lets|yeah) )*skip (?:ahead|forwards?|this|this one|it)(?: please)?$`).test(t) ? 1 : 0;
}
// "Baqarah 1 to 20", "Kahf 10", "2:255", "from ayah 30 to the end of Surah Mulk", "the last page of Baqarah"
function exactly(said) {
  const t = said.replace(/[.?!]+$/, '').trim(), LEAD1 = '^(?:(?:ok|okay|can we|can you|please|lets|let\'s|do|open|go to|start|from|read|revise|just|test me on) )*(?:surah? )?'; let m;
  if ((m = /^(?:\W*(?:go to|open|start from|do|from) )?(\d{1,3}) ?: ?(\d{1,3})$/i.exec(t)) && +m[1] > 0 && +m[1] < 115 && +m[2] > 0) return { name: 'goto', surah: +m[1], ayah: +m[2] };
  if ((m = /\b(?:from )?(?:ayah?|aya|verse) (?:number )?([a-z0-9 ]{1,18}?) (?:to|till|until) (?:the )?(?:very )?end of (?:surah? )?(.+)$/i.exec(t))) { const n = numberIn(m[1].toLowerCase().split(' '), true), g = /^(?:the|this|it)\b/i.test(m[2]) ? 0 : surahIn(m[2], true); if (n && (g || /^(?:the|this|it)\b/i.test(m[2]))) return { name: 'goto', ...(g ? { surah: g } : {}), ayah: n }; }
  if ((m = /\b(first|last) page (?:of|in|from) (?:surah? )?(.+)$/i.exec(t))) { const g = /^(?:the |my |this |that |a |your )?(?:\w+ )?(?:book|newspaper|paper|magazine|report|essay|homework|textbook|contract|letter|story|novel|document)\b/i.test(m[2]) ? 0 : surahIn(m[2], true); if (g) return { name: 'page', surah: g, which: m[1].toLowerCase() }; }
  if ((m = new RegExp(LEAD1 + "([a-z' -]{3,20}?),? (\\d{1,3})(?: ?(?:-|to|till|until) ?(\\d{1,3}))?$", 'i').exec(t)) && !/\b(?:juz|page|ayah?|aya|verse|jus|just|part|number|half|surah?|times|only|next|last|first|back|forward|exit|room|year|age|im|ive|have|got|at|in|on|is|by|for|to|and|with)\b/i.test(m[1])) { const k = onlyName(m[1]), g = k && k.surah, a = +m[2], b = +m[3]; if (g && a) return b > a ? { name: 'portion', portion: { ayah: [a, b], surah: g }, surah: g } : { name: 'goto', surah: g, ayah: a }; }
  return null;
}
// whole sentences that a word in them would send the wrong way. undefined: nothing to say about it; null: he needs no answer
const WHOLETHING = /^(?:(?:no|okay|ok|right|so|wait|and|like|um|uh|it was a question) )*(?:ill|i will|should i|shall i|do i|can i|could i|may i|im going to|im gonna|am i supposed to|let me|do you want me to) (?:just )?(?:read|recite|do|go through) (?:it all|all of it|the (?:whole|full|entire) (?:thing|surah?|lot|one)|the lot)(?: (?:yeah|yes|right|ok|okay|then|now|is that (?:ok|okay|fine)))*$/;
function plainly(said) {
  const t = said.toLowerCase().replace(/[’']/g, '').replace(/[.?!,]+/g, ' ').replace(/\s+/g, ' ').trim(); if (t.split(' ').length > 16) return undefined;
  if (/^(?:(?:no|wait|hang on|hold on|okay|ok|sorry|let me see|actually) )*(?:ill|i will|let me|im going to|im gonna|i want to) (?:just )?(?:try|do|say|start|read|recite|go|have a go)(?: (?:it|this|that|this one|that one|this ayah|that ayah|the ayah))? ?(?:again|one more time|once more|over|from the (?:start|beginning))(?: (?:now|please|myself))*$/.test(t)) return null;
  if (/^(?:(?:okay|ok|right|alright|so|well|now) )*(?:lets|let us|shall we|we can|can we) (?:just )?(?:begin|start|go|get going|get started|crack on)(?: (?:now|then|bro|inshallah))*$/.test(t)) return null;
  if (/^(?:(?:okay|ok|please|can you|can we|lets|let me) )*(?:take me|go|bring me|start(?: again)?|jump) (?:back )?(?:to|from|at) (?:the (?:place|bit|part|ayah?|spot) )?where i (?:just )?(?:made (?:the|a|my|that) (?:last )?(?:mistake|slip)|got stuck|messed up|slipped(?: up)?|went wrong|got it wrong|forgot)$/.test(t)) return { name: 'goto', slip: true };
  if (/^(?:(?:okay|ok|please|can you|can we) )*(?:go|move|skip|turn) (?:forward|on|ahead) (?:a|one) page$/.test(t)) return { name: 'page', rel: 1 };
  if (/^(?:(?:okay|ok|no|just) )*forget (?:it|that|about it|about that)(?: (?:then|bro|now))*$/.test(t)) return null;
  { const m = /^(?:(?:no|nah|wait|sorry|bro) )+(?:i (?:said|meant|mean|want|wanted) )(?:the )?(?!sura)(.+)$/.exec(t), g = m && onlyName(m[1]); if (g) return g; }      // "no, I said Mulk"
  if (/^(?:(?:no|nah|okay|ok|um|uh|bro|please|so|i said|maybe|now|just|can|could|will|would) )*you (?:just |can |should )?(?:pick|choose|decide on|select) (?:me )?(?:one|a surah?|something|any|it|anything)(?: (?:for me|please|then|instead|now|to (?:read|revise|do)))*$/.test(t)) return { name: 'suggest' };
  if (/^(?:(?:can|could|let|may) (?:i|me) )(?:pick|choose|change|select) (?:the |a |my |another )?(?:reciter|sheikh|qari)(?: please| now)*$/.test(t)) return { name: 'reciter' };
  if (WHOLETHING.test(t)) return null;      // a question, or what he is about to do: not a request to have it read to him
  if (/^(?:(?:okay|ok|no|please|can you|can we|could you|lets|i want to|i want|bro|just) )*(?:go back to|back to|use|put on|switch to|change to|play|try|give me|have) (?:the |sheikh |shaykh |that )*(?:hus+ar[iy]|minshaw[iy]|af+as[iy]|alafas[iy]|suda[iy]s|shura[iy]m|shatr[iy]|rifa+[iy]|tablaw[iy]|nufa[iy]s|abdul ?basit|(?:kuwaiti|egyptian) (?:one|guy|reciter|sheikh))(?: (?:please|again|instead|now))*$|\bi (?:dont|do not) (?:really )?like (?:this|that|the) (?:reciter|sheikh|qari)\b/.test(t)) return { name: 'reciter' };
  if (/^(?:(?:okay|ok|please|just|no|can you|bro|and) )*(?:dont|do not) (?:say|tell me) (?:anything|a word|nothing)\b.{0,6}\b(?:until|till|unless|before) i (?:ask|say|tell)\b/.test(t)) return { name: 'way', way: 'quiet' };
  if (/^(?:(?:no|okay|ok|and|now|so) )*(?:ill|im going to|im gonna|let me|i want to|i will) (?:just )?(?:keep|carry on|continue) (?:reading|reciting|going)(?: (?:now|then|please|on))*$/.test(t)) return null;
  if (/^(?:(?:okay|ok|please|can you|now|no) )*(?:test|quiz) me on (?:the |some )?(?:harder|hard|hardest|difficult|tricky|tougher) (?:ones|places|ayahs?|bits|parts)\b/.test(t)) return { name: 'test', pick: 'weak', go: true };
  if (/^(?:(?:okay|ok|yo|bro|please|just|can you|could you|i need you to|i want you to|you need to|no|lets|let s|can we) )*(?:restart|start (?:over|afresh|all over)(?: again)?|start (?:it )?again from (?:the )?(?:start|beginning|top|scratch))(?: (?:please|now|bro|then|again|man))*$/.test(t.replace(/^.*\b(?=(?:i need you to|can you|please) restart\b)/, ''))) return { name: 'restart' };
  if (/^(?:(?:okay|ok|right|no|so|yo|bro|please|just|lets|can we|can you|now) )*(?:go(?: all the way)? back to|back to|start (?:again )?(?:from|with|at)|go to|begin (?:from|with)) the (?:very )?(?:first|1st) (?:ayah?|aya|verse|one)(?: (?:the |that )?(?:first|1st) (?:ayah?|aya|verse|one))?(?: (?:please|again|now|bro|then))*$/.test(t)) return { name: 'restart' };
  if (/^(?:(?:okay|ok|yo|bro|please|just|now|go on|and) )*(?:(?:yo )?(?:yotan|yotam|yo tan|your (?:ten|tern|term|time to (?:read|go)|goal(?=$))|you turn|u ?turn(?=$))|(?:read|do|recite|say) your (?:ayahs?|aya|verse|one|part|bit|eye|turn)|(?:its )?your (?:go|turn)|you (?:go|read) (?:now|next)|(?:your|ur) (?:one|ayah) now)(?: (?:now|please|bro|man|then|read|go|to (?:read|recite|go)))*$/.test(t)) return { name: 'yourturn' };
  if (/^(?:(?:okay|ok|bro|please|just|yo) )*(?:shut up|shush|zip it)(?: (?:please|now|bro|man|for a (?:bit|second|minute|moment)))*$/.test(t)) return { name: 'pause' };
  // a length of time is no sūrah: "let's do ten minutes" is not Sūrah 10, nor at-Tīn
  if (/\b(?:minutes?|mins?|half an hour|an hour|hours?)\b/.test(t) && !/\b(?:sura\w*|juz|ayahs?|ayat|aya|verses?|pages?|test|quiz|hizb|rub|from|break|pause|wait|stop)\b/.test(t) && /\b(?:lets|let us|shall we|can we|give me|i have|ive got|i only have|ive only got|i want|do|revise|revision)\b/.test(t)) return !/\b(?:more|left|ago|already|nearly|been)\b/.test(t) && /^(?:(?:okay|ok|right|so|please|can you|bro) )*(?:lets|let us|shall we|can we|give me|i want)\b/.test(t) && t.split(' ').length < 10 && /\b(?:minutes?|mins?|hours?)(?: (?:of )?(?:revision|revising|quran|recitation|reciting|practice))?(?: (?:please|now|today|then))*$/.test(t) ? { name: 'suggest' } : null;
  if (/^(?:(?:okay|ok|right|alright|please) )*(?:you can (?:talk|speak)(?: to me)?(?: (?:again|now))+|(?:talk|speak) to me again)(?: (?:please|now|bro))*$/.test(t)) return { name: 'way', way: 'aloud' };
  if (/^(?:(?:okay|ok|lets|let me|can we|can i|please|no|ill) )*(?:start|begin|go|do it|read)(?: again| over)* from the (?:top|start|beginning) of (?:the|this) page(?: (?:again|please|now))*$/.test(t)) return { name: 'page', rel: 0 };
  if (/^(?:(?:okay|ok|lets|can we|please|can you tell me) )*(?:(?:do |the )*same (?:thing |one |surah? )?as (?:yesterday|last time)|what (?:did|were) (?:we|i) (?:do|doing|revise|read|recite) yesterday)(?: (?:please|again))*$/.test(t)) return { name: 'last' };
  if (/^(?:(?:no|bro|wait|but|i think) )*(?:you are|youre|you were|you got (?:it|that)) wrong(?: (?:about|on|with|there|that|this|one|time))*(?: bro)?$/.test(t)) return { name: 'wrong' };
  if (/^(?:(?:please|can you|which|what|wait) )*(?:check that again|word was (?:it|that|wrong)|which word was (?:it|wrong))(?: (?:please|again))*$/.test(t)) return { name: 'check' };
  if (/\b(?:did i|have i|am i) (?:skip|miss|skipped|missed|missing|skipping|leave|left) (?:out )?(?:any\w*|something|a|an|one)\b/.test(t)) return { name: 'check' };
  if (/\bam i (?:on|in|at) the right (?:ayah?|aya|verse|place|surah?|page)\b/.test(t)) return { name: 'where' };
  if (/\bwhat (?:was|were|is|are) the (?:ayahs?|ayat|verses?|ones?|words?|bits?|parts?) (?:that )?i (?:just )?(?:messed|slipped|got wrong|went wrong|made)\b/.test(t)) return { name: 'mistakes' };
  if (/^(?:(?:please|just|and|okay|ok|can you|could you) )*(?:tell|stop|let) me (?:know )?(?:when(?:ever)?|if|every time) i (?:make|get|do|go|slip|mess|say)\b(?!.*\b(?:end|finish|only)\b)/.test(t)) return { name: 'way', way: 'aloud' };
  if (/^(?:(?:please|can you|could you|just) )*(?:mute yourself|mute|go on mute|go quiet|stay quiet)(?: (?:please|now|for now))*$/.test(t)) return { name: 'way', way: 'quiet' }; if (/^(?:(?:please|can you|okay|ok|you can) )*(?:unmute(?: yourself)?|talk again|speak again)(?: (?:please|now))*$/.test(t)) return { name: 'way', way: 'aloud' };
  if (/^(?:(?:please|can you|a bit|bit) )*(?:louder|speak up|turn it up)\b/.test(t)) return { name: 'louder' };
  if (/^(?:(?:please|can you|could you) )*(?:repeat|say) (?:the |those |these )?(?:last |same )?(?:few |two |three |four |couple of )?words(?: again)?$/.test(t)) return { name: 'ayah' };
  if (/\b(?:ask|test|quiz) me (?:what comes next|on what comes next|the next ayah)\b/.test(t)) { const j = /\bjuz (\w+(?: \w+)?)/.exec(t), n = j && (numberIn(j[1].split(' '), true) || numberIn([j[1].split(' ')[0]], true) || JUZNICK[j[1].split(' ')[0]]), g = /\bsura/.test(t) ? surahIn(askedIn(said) || '', true) : 0; return { name: 'test', of: n ? 'juz' : g ? 'surah' : null, ...(n ? { juz: n } : g ? { surah: g } : {}) }; }
  if (/^(?:(?:just|only|give me|tell me|say) )*(?:the )?(?:first|next) (?:letter|sound)(?: (?:please|of it))*$/.test(t) || /^(?:(?:just|please|can you) )*(?:what should i (?:have said|say)|(?:say|give me|tell me|whats|what is) the (?:correct|right) (?:word|one)s?)$/.test(t)) return { name: 'next' };
  if (/\bgive me (?:the )?(?:start|beginning|first (?:word|few words|part|half)) of (?:an|any|a random|some) (?:ayah?s?|verse)\b|\b(?:ill|i will|let me|and i) (?:finish|complete|continue) (?:it|the ayah|the rest)\b.{0,20}$/.test(t) && /\b(?:give|start|say|read|you)\b/.test(t)) return { name: 'test', of: null };
  if (/^(?:(?:okay|ok|right|now|and|alright) )*(?:its )?your (?:go|turn)(?: (?:now|to (?:read|recite|go)|bro))*$|^(?:lets swap )?you go first$/.test(t)) return { name: 'turns' };
  { const m = /\b(?:last|final) (two|three|four|five|six|seven|eight|nine|ten|\d{1,2}) (?:small |short )?surahs?\b/.exec(t), n = m ? numberIn([m[1]], true) : 0; if (n > 1 && /\b(?:go|do|to|lets|start|read|revise|open|recite|from)\b/.test(t) && !/\b(?:know|memori\w+|test|quiz)\b/.test(t)) return { name: 'goto', surah: 115 - n }; if (/\b(?:the|three|3) (?:quls?|kuls?|quals?|quells?|kools|cools)\b/.test(t) && !/\b(?:know|memori\w+|test|quiz|only)\b/.test(t)) return { name: 'goto', surah: /\bfour\b/.test(t) ? 109 : 112 }; }
  { const m = /\bsurahs? (?:number )?(\d{1,3}) (?:to|through|until|and) (\d{1,3})\b/.exec(t); if (m && +m[1] < +m[2] && +m[2] < 115) return { name: 'goto', surah: +m[1] }; const o = /\bthe ((?:[a-z]+(?:ty|red and) )?[a-z]+(?:st|nd|rd|th)|\d{1,3}(?:st|nd|rd|th)) surah\b/.exec(t.replace(/-/g, ' ')); if (o) { const n = /^\d/.test(o[1]) ? parseInt(o[1], 10) : numberIn(o[1].replace(/\bfirst$/, 'one').replace(/\bsecond$/, 'two').replace(/\bthird$/, 'three').replace(/fifth$/, 'five').replace(/eighth$/, 'eight').replace(/ninth$/, 'nine').replace(/twelfth$/, 'twelve').replace(/ieth$/, 'y').replace(/th$/, '').split(' '), true); if (n > 0 && n < 115 && !/^(?:first|second|third)$/.test(o[1])) return { name: 'goto', surah: n }; } }
  if (/^(?:(?:do|the|lets do) )*same (?:surah?|one)(?: again)?$/.test(t)) return { name: 'surah' };
  if (/^(?:go )?(?:a few|a couple(?: of)?|two|three) (?:ayahs?|ayat|verses?) (?:back|before|up)$/.test(t)) return { name: 'back', n: /few|three/.test(t) ? 3 : 2 }; if (/^(?:go|move) up (?:a bit|a little|one)$/.test(t)) return { name: 'back' };
  if (/\b(?:tell|say|know|give) (?:me )?(?:a|any|some) (?:jokes?|story|stories|facts?)\b/.test(t)) return null;
  if (/^(?:(?:can we|lets|let us|shall we|i need to|i want to|im going to|gonna) )*(?:take|have) (?:a (?:quick |short |little )?break|five|a breather)(?: (?:now|please|quickly))*$/.test(t)) return { name: 'pause' };
  if (/\bwhere did (?:we|i) (?:leave (?:it )?off|stop|get to|finish)\b|\bwhat did (?:we|i) do last (?:time|session)\b/.test(t)) return { name: 'last' };
  if (/^(?:i am|im|i was|we were|we are|were) (?:going to|gonna|about to) (?:just )?(?:recite|read|do|revise|start)\b(?!.*\b(?:from|sura)\w* \w+$)/.test(t)) return null;
  if (/\bhelp me only (?:when|if) i ask\b/.test(t) || /\b(?:dont|do not|only|just) (?:help|correct|stop|interrupt|tell|say anything to)(?: me)?\b.{0,14}\b(?:unless|until|till|when|if) i (?:ask|say|tell)\b/.test(t)) return { name: 'way', way: 'quiet' }; if (/\b(?:give me|wait) .{2,16}\bbefore you (?:help|say|correct|tell|do)\b/.test(t)) return null;
  { const m = /^(?:(?:no|yo|bro|but|actually|wait|sorry) )*(?:im|i am|i was|we were|were|we are) (?:on|at|in|up to) (?:ayah?|aya|verse) (?:number )?([a-z0-9 ]+?)(?: (?:not that one|now|already))?$/.exec(t), n = m ? numberIn(m[1].split(' '), true) : 0; if (n > 0 && n < 287) return { name: 'goto', ayah: n }; }
  if (/^(?:(?:no|bro|wait|but) )*(?:(?:thats|this is|its|that is) (?:the |a )?wrong (?:ayah?|aya|verse|place|page)|(?:im|i am|i was) not (?:on|in|at) (?:that|this) (?:ayah?|aya|verse|place|page|surah?))$/.test(t)) return { name: 'return' };
  if (/^(?:(?:okay|ok|lets|let us|can we|please) )*(?:do|try|go over|start) (?:that|this|the) (?:ayah?|aya|verse) (?:again|once more|one more time|over)$/.test(t)) return { name: 'start' };
  if (/^(?:(?:can you|could you|please|okay|ok) )*(?:finish|complete|do|read|recite) (?:the rest(?: of (?:it|the surah?))?|the surah?|it) (?:for me|yourself)(?: please)?$|^(?:(?:can you|okay|ok|please) )*(?:you )?(?:take over|carry on (?:for me|yourself)|read from here)(?: (?:from here|please|now))*$/.test(t)) return { name: 'recite', on: true };
  if (/^(?:(?:can you|please|which|what|how many) )*(?:what|which|how many|whats)\b.{0,24}\bsurahs?\b.{0,14}\bin (?:juz|the juz|this juz)\b/.test(t)) return null;
  if (/^(?:go|skip|jump|take me) (?:straight )?to the (?:very )?end(?: of (?:the|this) surah?)?$/.test(t)) return { name: 'goto', ayah: 999 };
  if (/\bhow (?:do (?:you|i)|is (?:that|this|it)) (?:pronounce|say|pronounced|said)\b/.test(t) && /\b(?:that|this|it|word)\b/.test(t)) return { name: 'ayah' };
  { const m = /\bteach me (?:ayah?|aya|verse) (?:number )?([a-z0-9 ]+)$/.exec(t), n = m ? numberIn(m[1].split(' '), true) : 0; if (n) return { name: 'solid', portion: { ayah: [n, n] } }; }
  if (/^(?:(?:ok|okay|can you|please) )*help me (?:to )?(?:revise|practise|practice|do (?:my |some )?revision)(?: (?:please|today|now))*$/.test(t)) return { name: 'suggest' };
  if (/\b(?:stop|enough|no more|quit) (?:reading|reciting|playing|of the reading)\b/.test(t)) return { name: 'resume' };      // the reading, not the session
  if (/^(?:(?:okay|ok|right|alright|so|now|let me) )*(?:(?:ill|i will|i|im going to|let me) )?(?:recite|read|go|start|carry on) now(?: (?:please|then|bro))*$/.test(t)) return { name: 'resume' };
  // to listen to: a sūrah, or from here on, read out until he recites or says stop
  if (/\b(?:recite|read|play)\b/.test(t) && !/\b(?:ill|i will|let me|i want to (?:read|recite)|i (?:read|recite)|we|lets|ayahs?|aya|verses?|page|word|words|juz|slow\w*|with me|after)\b/.test(t)) {
    if (/\b(?:read|recite|play) (?:me )?(?:the |this |that )?(?:whole |entire |full )(?:of )?(?:the |this )?surah?\b|^(?:please |can you )*play (?:it|the surah|this surah) from the (?:start|beginning)/.test(t)) return { name: 'recite' };
    const name = (/\b(?:recite|read|play) (?:me )?(.+?)(?: (?:to|for) me| please| first)*$/.exec(t) || [])[1] || '', g = /\bsura/.test(t) ? surahIn(askedIn(said) || '', true) : (onlyName(name) || {}).surah || 0;
    if (g && /\b(?:(?:to|for) me|read me|play|can you|could you|all of)\b/.test(t)) return { name: 'recite', surah: g };
  }
  if (/\b(?:i want|let me|id like|can i|i need) (?:to )?(?:just )?(?:listen|hear it) (?:first|to it|before)\b/.test(t)) return { name: 'recite' };
  return undefined;
}
const MYFAULT = /\b(?:that|it) was my (?:mistake|fault|bad)\b|^\W*(?:oh |ah |yeah |okay |ok )*my (?:bad|mistake|fault)\W*$|\bhow (?:do|can|should|could) (?:i|you) (?:memori[sz]e|learn|revise|improve)\b/i;
// "test me on juz amma, and be strict": how he wants to be corrected is taken out, and the rest is the request
// "Is that the same āyah? Was that your āyah?": a question about where the two of them are, not a request to hear anything.
const ANYAYAH = '(?:ay+ahs?|ayats?|ayas?|verses?|ones?|iyahs?|ayers?)', PRE = '(?:(?:wait|hold on|so|okay|ok|um|uh|bro|yo|no|hey|and|or|oh|but|zayd|cool|well|nice|great|so) )*', POST = '(?: (?:or not|or what|there|just now|then|bro|now|right|again|still))*';
// what the small ear writes for "āyah" in these: "is that the whole Iyer?", "read my eye for me"
const NOTAYAH = "eyes?|ires?|iyers?|eyer|liars?|lyre|tires?|higher|ears?|aria|hour|buyer|fire|wire|i a|i ah|i are|i air|i re|eye a|eye ah|area|air|iya|ayres?|aisre|irs|iars|ira|iar|iron|hire|sire|ia", heardAyah = (t) => plain(t).replace(/\bto the sire\b/, 'to this ayah').replace(/^(?:rate|reach|rade|raid|red|weed|reed|writ|rid|rig) (?=my|the \w+ for me$)/, 'read ').replace(/^wait (?=my \w+ for me$)/, 'read ').replace(/^(read my \w+) (?:from|four|or|form) me$/, '$1 for me').replace(/\bremind for me\b/, 'read mine for me').replace(/\byou (?:waited|raided|rated|ready|(?:raid|rate|rade|red|reed|raided) it) for me\b/, 'you read it for me').replace(new RegExp(`\\b(my|your|the|this|that|full|whole|entire|complete|same|next|one) (?:${NOTAYAH})(?= |$)`, 'g'), '$1 ayah').replace(/\b(whole|full|entire|complete) (?:the )?(?:lie|i|eye|line|life|layer|i r)$/, '$1 ayah').replace(/^((?:(?:so|wait|sorry|um|uh|ok|okay) )*(?:is|was) (?:that|this|it)) (?:the )?(?:foliage|file|fil+e?ia|filea|folia|folly a)$/, '$1 the full ayah');
const WHOSE = [
  ['full', `did i (?:just |already )?(?:read|say|do|recite) (?:all of )?(?:my|the whole|the full) (?:ayah|ayat|aya|verse|one|part|ad|air|ayer|iyah)(?: (?:right|properly|correctly|already|fully))?|(?:is|was) (?:that|this|it) (?:not )?(?:the |my |your |a )?(?:full|whole|entire|complete|end of the|end of my) (?:ayah|ayat|aya|verse|one|thing|air|ayer|iyah|area|ayyah)|(?:i m|im|i am|i think|pretty|im pretty) sure (?:that s|thats|that is|it s|its|it is|that was|it was) (?:the |my )?(?:full|whole|entire|complete) (?:ayah|ayat|aya|verse|one|thing|air|area)|(?:is|was) (?:there|that) (?:any ?)?more (?:to|of|in|left in) (?:it|(?:the |my |this |that )(?:ayah|aya|verse)|that|this)|(?:is|was) (?:that|this|it) all of (?:it|(?:the|my|this|that) (?:ayah|aya|verse))|(?:is|was) (?:that|this) the end(?: of (?:it|(?:the|my|this|that) (?:ayah|aya|verse)))?|(?:is|was) (?:the|my|this|that) (?:ayah|aya|verse) (?:finished|done|complete|over)|(?:does|did) (?:it|(?:the|my|this|that) (?:ayah|aya|verse)) (?:end|finish|stop) (?:there|here)|(?:did|have) i (?:finish|finished|complete|completed) (?:it|the (?:ayah|aya|verse)|my (?:ayah|aya|verse))`],
  ['two', `(?:did (?:i|you) (?:just )?(?:read|do|recite)|have i (?:just )?(?:read|done|recited)|was (?:that|it)|is (?:that|it)|(?:i think )?i (?:just )?(?:read|did)) (?:one ${ANYAYAH} or two(?: ${ANYAYAH})?|(?:like )?two ${ANYAYAH}|two)`],
  ['yours', `(?:was|is) (?:that|this|it) (?:your|ur) (?:ayah|ayat|aya|verse|one|turn|ayer|iyah)|(?:did|have) i (?:just |also |accidentally )?(?:read|recited?|do|done|take|taken) (?:your|ur) (?:ayah|ayat|aya|verse|one|turn|ayer)|did i (?:just )?(?:go|read) (?:too far|past mine|into yours|over)|(?:whose|who s|whos) (?:ayah|ayat|aya|verse|one) (?:was|is) (?:that|this|it)`],
  ['mine', `(?:was|is) (?:that|this|it) (?:still |all )?my (?:ayah|ayat|aya|verse|one|ayer|iyah)|(?:am i|are we) (?:still )?on my (?:ayah|ayat|aya|verse|one)`],
  ['mygo', `(?:should|shall|can|do|may) i (?:read|recite|go|start)(?: (?:mine|my (?:ayah|ayat|aya|verse|one|part)|first|next))?|(?:do|did) you want me to (?:read|recite|go|start)(?: (?:mine|my (?:ayah|ayat|aya|verse|one|part)|first|next))?|am i (?:reading|reciting|going|up)(?: next)?|(?:am i|was i|were you) (?:supposed|meant|expected) to (?:read|recite|go|start)(?: (?:now|next|mine|my (?:ayah|aya|verse|one)))?|is it me(?: (?:next|to (?:read|go|recite)))?`],
  ['turn', `(?:whose|who s|whos) (?:turn|go) is (?:it|this)|(?:is it|is at|it s) (?:still )?my turn or not|(?:is at|is it) (?:still )?(?:my|your) (?:turn|go|10|ten|term|tern|time|town|tone|tan|torn|turner)|(?:my|your) turn or (?:yours|mine|your turn|my turn)`],
  ['same', `(?:is|was) (?:that|this|it) (?:still |all )?(?:(?:in|part of|from) )?(?:the|one) (?:same|one) ?(?:${ANYAYAH})?|(?:am i|are we) (?:still )?(?:in|on) the same ${ANYAYAH}|(?:is|was) (?:that|this|it) (?:still |all )?(?:the )?same ${ANYAYAH}|(?:is|was) (?:that|this|it) the (?:same|next) ${ANYAYAH} or the (?:same|next)(?: ${ANYAYAH})?|(?:is|was) (?:that|this|it) (?:already )?the (?:next|following) ${ANYAYAH}|i thought (?:that|this|it) was the (?:next|same) ${ANYAYAH}`],
].map(([id, r]) => [id, new RegExp(`^${PRE}(?:${r})${POST}$`)]);
export function whose(heard) {
  if (heard.split(/\s+/).length > 22 || /\bif i\b/i.test(heard)) return ''; for (const x of sentences(heard)) { const t = heardAyah(x).replace(/\b(?:1|one) (?:or|and) 2\b/, 'one or two').replace(/\b2\b/, 'two'); for (const [id, re] of WHOSE) if (re.test(t)) return id; } return '';
}
// "read my āyah for me": he gives up on this one, and they move on
const MINEREAD = new RegExp(`^${PRE}(?:(?:actually|please|just|can you|could you|will you|you|go on) )*(?:(?:read|do|say|recite|finish|take) (?:mine|my (?:ayah|ayat|aya|verse|one|part|turn|air|ayer|iyah|bit))(?: for me| please| instead| now| then)*|(?:read|do|say|recite|take) (?:it|this one|that one|the (?:ayah|aya|verse)) for me|(?:read|recite) my for me|you (?:read|do|say|recite|take) (?:it|this one|that one))(?: (?:please|now|then|bro|instead|actually|this time))*$`), CANTDO = /^\W*(?:(?:no|sorry|okay|ok|um|uh|bro) )*i (?:don'?t (?:know|remember)|can'?t (?:do|remember|read)|forgot|'?ve forgotten) (?:this|that|it|mine|my)\b[^,.]{0,12}[,.]? *(?:so |can |could )?/i;
// turns: what the small ear makes of "āyah" is only allowed for while they take turns
export const readMine = (heard, turns = true) => { const k = turns ? heardAyah : plain; return heard.split(/\s+/).length < 14 && sentences(heard).some((x) => MINEREAD.test(k(x)) || (CANTDO.test(x = x.replace(/[’]/g, "'")) && MINEREAD.test(k(x.replace(CANTDO, ''))))); };
// "when I say … that means …", "if the user says …": how it should behave, and no request
export const explains = (heard) => !/\bonly (?:when|if)\b/i.test(heard) && /\b(?:when|if|whenever) (?:i|we|the user|a user|users?|someone|somebody|people|they) (?:just |ever |then )?(?:says?|tells? you|asks? (?:for|you|to))\b(?! ?(?:something|it\b|a word|the wrong|anything|the word|salam|bye))(?=\W*\S)/i.test(heard);
// taking turns, "I'm done" is his āyah finished, not the session
const MINEDONE = new RegExp(`^${PRE}(?:(?:yeah|yep|right|alright|thats it|there) )*(?:(?:(?:im|i am|ive|i have) )?(?:done|finished)|(?:im|i am|ive|i have|i) (?:just |already )?(?:done|finish|finished|did|read|recited|said)(?: with| reading| reciting)? (?:mine|my (?:ayah|ayat|aya|verse|one|part|turn|bit|go|earlier|ayer|iyah))|(?:done|finished) (?:with )?(?:mine|my (?:ayah|aya|verse|one|part|turn|bit|go))|(?:thats|that is|there s|theres) (?:mine|my (?:ayah|aya|verse|one|part|turn|bit|go)) (?:done|finished|read)|over to you|(?:now )?you (?:go|next)|now you|go ahead(?: (?:and )?(?:read|do|recite|say) (?:yours|your (?:ayah|aya|verse|one|part)))?|(?:carry on|continue|go on|next),? (?:with )?your (?:ayah|aya|verse|one|turn|go))(?: (?:now|bro|man|already|you go|go|your turn|you now))*$`);
export const mineDone = (heard) => heard.split(/\s+/).length < 12 && sentences(heard).some((x) => MINEDONE.test(heardAyah(x)));
// "it went to Sūrah Luqmān for half a second": what it did wrong, not where to go
const WENT = /\b(?:it|you|that|this|he|zayd|claude) (?:just |then |suddenly |randomly |literally )*(?:went|jumped|moved|switched|skipped|goes|took me) (?:back |over |off )?(?:to|into) (?:the |like )?(?:sura\w*|al[- ]|juz|another|a different|some)/i;
// "Why aren't you answering? I said, how are you?": what he said the first time is what he wants answered
// "is it bihi or bihā?": two ways of saying one word, so he wants to hear it
export const whichOf = (heard) => {
  const m = /\bis it ([a-z'’-]{2,10}(?: [a-z'’-]{1,6})?),? or ([a-z'’-]{2,10}(?: [a-z'’-]{1,6})?)\W*(?=$|[.?!,]| (?:bro|zayd|there|here)\b)/i.exec(heard || ''); if (!m) return null; const a = m[1].toLowerCase().replace(/[^a-z]/g, ''), b = m[2].toLowerCase().replace(/[^a-z]/g, '');
  const bones = (x) => x.replace(/[aeiouwy]/g, ''), same = bones(a)[0] === bones(b)[0] && bones(a).length > 0 && Math.abs(a.length - b.length) < 3; return same && a !== b && !/^(?:this|that|the|then|there|two|three|ten|your|you|my|mine|me|a|an|one|next|now|not|sad|same|some|surah?|first|full|finish)/.test(a) && !/^(?:this|that|the|then|there|two|three|ten|your|you|my|mine|me|not|now|next|same)$/.test(b) ? [a, b] : null;
};
export const resaid = (heard) => { if (heard.split(/\s+/).length > 22) return ''; const m = /^.*\bi(?: just)? (?:said|asked)(?: you)?,? (.{5,})$/i.exec(heard); return m && m[1].split(/\s+/).length < 11 ? m[1] : ''; };
// Requests about the page itself, the juz either side and the words just read, and the things people say that hold no name or number at all
const WISHES = [
  [{ name: 'read', ayah: 1 }, /^\W*(?:(?:okay|ok|can you|please|just) )*read (?:me )?the first (?:ayah?|aya|verse)(?: of (?:the|this) surah?)?(?: please| again)*\W*$/i],
  [{ name: 'text', on: false }, /^\W*(?:(?:okay|ok|so|and|now|please|actually|um|can you|could you|can i|could i|let me|i want to|i'?d like to|i) )*(?:(?:hide|remove|get rid of|don'?t (?:want to see|show(?: me)?)|stop showing(?: me)?|(?:turn|switch|take) off) (?:the |this |that )?(?:text|words|writing|arabic)|(?:turn|switch|take|put) (?:the |this |that )?(?:text|words|writing|arabic) (?:off|away))(?: (?:on the screen|on screen|up|back|again|please|now|for now|for me|of the ayah?|anymore))*\W*$/i],
  [{ name: 'text', on: true }, /^\W*(?:(?:okay|ok|so|and|now|please|actually|um|can you|could you|can i|could i|let me|i want to|i'?d like to|i) )*(?:(?:show|see|display|bring up|(?:turn|switch|put) on) (?:me )?(?:the |this |that )?(?:text|writing|arabic|words)|(?:turn|switch|put|bring) (?:the |this |that )?(?:text|words|writing|arabic) (?:back )?on)(?: (?:on the screen|on screen|up|back|again|please|now|for now|for me|of the ayah?|anymore))*\W*$/i],
  [{ name: 'way', way: 'tone' }, /\b(?:turn|switch|put|bring|give me) (?:the |that |your )?(?:beep|tone|ding) (?:back(?: on)?|on(?: again)?)\b|\b(?:turn|switch|put) (?:back )?on (?:the |that )?(?:beep|tone|ding)\b|\bbeep (?:me )?again\b/i],
  [{ name: 'juz', rel: 1 }, /^\W*(?:(?:okay|ok|and|so|please|can we|can you|let'?s) )*(?:(?:go|move|skip|jump|do|start|take me)(?: on)?(?: to)? )?(?:the )?next ju[zs]+\W*(?:please|then|now)?\W*$/i],
  [{ name: 'juz', rel: -1 }, /^\W*(?:(?:okay|ok|and|so|please|can we|can you|let'?s) )*(?:(?:go|move|skip|jump|do|start|take me)(?: back)?(?: to)? )?(?:(?:the )?previous ju[zs]+|back (?:a|one) ju[zs]+|(?:the )?ju[zs]+ before(?: (?:this|that))?)\W*(?:please|then|now)?\W*$/i],
  [{ name: 'juz', rel: 0 }, /^\W*(?:(?:okay|ok|and|so|please|can we|can you|let'?s) )*(?:(?:re)?start|begin|go (?:back )?to|from|back to)(?: again)?(?: from)? (?:the (?:start|beginning|top) of )?(?:the|this) ju[zs]+(?: (?:again|over|please|from the (?:start|beginning|top)))*\W*$/i],
  [{ name: 'next' }, /^\W*(?:(?:sorry|wait|okay|ok|um) )*(?:(?:what(?:'?s| was| is)|say|repeat|read|give me|tell me) )?that (?:last )?word(?: again| please| once more)*\W*$|^\W*(?:(?:just|read|give me|tell me|can i have|say|and) )*(?:one|two|three|a few|a couple of?|another) (?:more )?words?(?: more| please)*\W*$|^\W*agla\W*$/i],
  [{ name: 'ayah' }, /^\W*(?:(?:sorry|wait|okay|ok|um) )*(?:what(?:'?s| was| is)|say|repeat|read) (?:me )?the last words?(?: again| please| i said| you (?:said|read))*\W*$/i],
  [{ name: 'start' }, /^\W*(?:(?:just|only|give me|tell me|what(?:'?s| is| was)|say|read) )+the first (?:word|two words|few words)(?: please| again)*\W*$/i],
  [{ name: 'goto', ayah: 1 }, /^\W*(?:(?:just|from|go to|start(?: from| at)?|back to) )+the first (?:ayah?|aya|verse)(?: of (?:the|this) surah?)?(?: please| again)*\W*$/i],
  [{ name: 'where' }, /^\W*(?:(?:okay|ok|wait|sorry) )*(?:am i (?:in|on|at)|is (?:this|that|it)) the (?:right|correct) (?:surah?|sura|ayah?|aya|verse|juz)\W*$/i],
  [{ name: 'last' }, /^\W*(?:(?:okay|ok|so|can we|can i|let'?s|please) )*(?:carry on|continue|pick up|start)(?: from)? (?:from )?(?:where (?:i|we) (?:was|were|stopped|left off|finished) )?(?:yesterday|last night|last time)\W*$/i],
  [{ name: 'pause' }, /^\W*(?:(?:okay|ok|sorry|just|please) )*(?:give me|hold on|hang on|wait)(?: for)? (?:just )?(?:a|one|two|a couple of) (?:more )?(?:minutes?|seconds?|secs?|moments?)(?: please)?\W*$/i],
  [{ name: 'pause' }, /^\W*(?:(?:okay|ok|sorry|wait|um|i think) )*(?:i need|i want|let me (?:have|take)|can (?:i|we) (?:have|take)|let'?s (?:have|take)) a (?:quick |short |little )?(?:break|breather|minute|moment)\W*(?:please)?\W*$/i],
  [{ name: 'surah' }, /^\W*(?:(?:okay|ok|so|can we|can i|let'?s|please) )*(?:do|read|recite|repeat|go through|go over) (?:the|this|that) (?:same |whole )?surah?(?: (?:once more|one more time|again|from the start|please))+\W*$|^\W*(?:(?:okay|ok|let'?s|please) )*repeat (?:the|this|that) (?:whole )?surah?\W*$/i],
  [{ name: 'recite' }, /^\W*(?:(?:okay|ok|so|can you|could you|please) )*(?:read|recite|play|let me listen to|listen to) (?:me )?(?:the|this) (?:whole )?surah?(?: (?:(?:to|for) )?me)?(?: please)?\W*$/i],
  [{ name: 'choose' }, /^\W*(?:(?:okay|ok|so|can we|can i|i want to|let'?s|please) )*(?:change|switch)(?: the| to another| to a different)? surah?(?: please| now)*\W*$/i],
  [{ name: 'solid' }, /^\W*(?:(?:okay|ok|can you|please) )*help me (?:to )?(?:memori[sz]e|learn) (?:the|this|that) (?:surah?|ayah?|aya|verse|sire)(?: please| by heart)*\W*$/i],
  [{ name: 'return' }, /^\W*not (?:the|this|that) surah? go back\W*$|\b(?:go|take me|get me) back to the surah? (?:i|we) (?:was|were)\b/i],
  [{ name: 'fact', of: 'after', surah: 0 }, /^\W*(?:(?:okay|ok|so|and) )*(?:(?:what|which)(?:'?s| is)?(?: the)? (?:surah? (?:is|comes) next|next surah?)(?: called)?)\W*$/i],
  [{ name: 'stop' }, /^\W*(?:(?:okay|ok|right|sorry) )*(?:i need to|i have to|i'?ve got to|i'?ll|i'?m going to) (?:stop|finish|end)(?: (?:here|now|there|it here))*\W*$/i],
  [{ name: 'resume' }, /^\W*(?:(?:okay|ok) )?(?:start|begin|kammil)\W*$/i],
];
const MOMENTS = `(?:hang on |hold on |give me |one moment )*(?:just )?(?:a|one|1) (?:second|sec|minute|min|moment)(?: (?:bro|man|zayd))?(?: (?:(?:my|the) (?:phone|door|mum|mom|dad|wife|husband|son|daughter|brother|sister|baby|kids?|food|kettle)|someone|somebody|i need (?:some |a |the )?(?:water|drink|toilet|bathroom|loo)|baby)\\b.{0,30})?`;
const ASKED = "(?:(?:okay|ok|so|um|uh|sorry|wait|please|can you|could you|can we|could we|can i|let'?s|just|no|and|now) )*", PLEASE = '(?: (?:please|now|again|then|for me))*\\W*$', WISH2 = [
  [{ name: 'way', way: 'ayahend' }, `(?:tell me|say|give me|read me|save|keep|leave) (?:my |the |any )?(?:mistakes?|slips?|corrections?|errors?)(?: (?:for|until|till))? (?:at |after )?(?:the )?end of (?:the |an |my |each |every )?(?:ayah?|aya|verse)`],
  [{ name: 'way', way: 'giveone' }, `(?:g[ia]ve me |only |tell me |read me )*(?:one|a single) word at a time`],
  [{ name: 'ayah' }, `(?:repeat|replay) (?:this|that|the same) (?:ayah?|aya|verse)(?: (?:to me|once more|one more time|back|you (?:just )?(?:read|said)))*|(?:read|say|recite|play|tell)(?: me)? (?:this|that|the same) (?:ayah?|aya|verse|line|bit|part|(?:out )?(?:aloud|loud)) (?:to me )?(?:again|once more|one more time|back)`],
  [{ name: 'ayah', from: 1 }, `(?:let me|i want to|i'?d like to|i'?ll|i will|i'?m going to) (?:try|do|read|say|recite|start|take|redo|begin) (?:this|that|the|my) (?:same |last )?(?:ayah?|aya|verse|one)(?: again| over| once more| one more time| from the (?:start|beginning|top))+`],
  [{ name: 'turns' }, `(?:let'?s )?(?:go|do it|read|take it) (?:ayah?|i|ir|ire|eye|aya|verse) by (?:ayah?|i|ir|ire|eye|aya|verse)|(?:let'?s (?:do|read) )?(?:one|an) (?:ayah?|aya|verse|ire|eye|irate) each|(?:let'?s )?do one each`],
  [{ name: 'left' }, `how many more (?:ayah?s?|ayat|ayas|verses?)(?: (?:are there|do i have|until the end|to the end|till the end))?`],
  [{ name: 'mistakes' }, `(?:what|which|show me (?:what|which)|tell me (?:what|which))(?: were the| were my| are my| are the)? (?:mistakes?|slips?|errors?)(?: (?:that )?(?:did i|have i|i)(?: just)?(?: (?:make|made|get|got|have|had))?)?(?: (?:so far|today))?`],
  [{ name: 'pause' }, MOMENTS], [{ name: 'pause' }, `(?:there'?s |there is )?(?:someone|somebody)(?:'?s| is)? (?:at the door|calling(?: me)?|on the phone)`], [{ name: 'pause' }, `(?:i need to|i have to|i'?ve got to|let me|i'?ll) (?:just )?(?:take|answer|get) (?:a|this|the) (?:call|phone|door|phone call)`], [{ name: 'pause' }, `my phone(?:'?s| is) ringing`],
  [{ name: 'recite' }, `let me (?:listen to|hear) (?:the|this) (?:surfaced$|surer (?:first|fast)$|surah forest$|(?:whole )?surah?\\b)(?: first| before i (?:start|read|recite))*`],
  [{ name: 'pause' }, `(?:(?:a|i need a|let'?s (?:have|take) a) )?(?:quick|short|little|(?:one|two|three|five|ten|\\d+) minute) break`],
  [{ name: 'suggest' }, `(?:pick|choose) (?:one|something|a surah?) for me|(?:pick|choose) me (?:one|something|a surah?)`],
  [{ name: 'way', way: 'aloud' }, `(?:just |only )+tell me (?:if|when) (?:i'?m wrong|i am wrong|i get (?:it|something) wrong|i make a mistake|i slip)`], [{ name: 'reciter' }, `(?:(?:use|put on|change to|switch to|try|give me) )(?:a |an )?(?:different|another|other|new) (?:voice|reciter)`],
  [{ name: 'way', way: 'quiet' }, `(?:don'?t|do not) (?:stop|interrupt) me`],
  [{ name: 'test' }, `(?:give me|start|read me|say) (?:a|an|any|some|one)(?: random)? (?:ayah?|aya|verse)(?: and| then)? (?:i will|i'?ll|let me) (?:carry on|continue|finish(?: it)?|complete it|go on|keep going)(?: from (?:there|it))?|(?:a |give me a |ask me a )?random (?:ayah?|aya|verse)`],
  [{ name: 'text', on: false }, `cover (?:the |up the )?(?:words|text|page|ayah?s?|verses?|screen)(?: up)?`], [{ name: 'text', on: true }, `show me the (?:page|arabic)`],
  ...['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'fifteen', 'twenty'].map((w, i) => { const n = [2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20][i]; return [{ name: 'goto', surah: 115 - n }, `(?:(?:do|read|revise|recite|start|go through) )*(?:the |my )?last (?:${w}|${n}) surah?s(?: of the qur'?an)?`]; }),
  [{ name: 'goto', ayah: 999 }, `(?:go|skip|jump|take me|move) (?:right )?to the (?:last|final) (?:ayah?|aya|verse)(?: of (?:the|this) surah?)?`],
  [{ name: 'goto', surah: 109 }, `(?:(?:do|read|revise|recite) )*(?:the |all )*(?:four|4) qu+ls?`],
  [{ name: 'text', on: false }, `hide (?:it|them)(?: again)?`], [{ name: 'text', on: true }, `(?:let me|i want to|i'?d like to|i need to) see (?:it|them)(?: written(?: down)?| on the screen)?`],
  // 2 January: said plainly, and nothing or the wrong thing came of it
  [{ name: 'goto', slip: true }, `(?:go|take me) back to (?:my|the) (?:last )?(?:mistake|slip)`], [{ name: 'check' }, `where was (?:my|the) (?:last )?(?:mistake|slip)`],
  [{ name: 'pause' }, `(?:i need to|i have to|i'?ve got to|let me|i'?m going to) (?:go (?:and )?)?(?:pray|make wudh?u|(?:get|grab|have|drink) (?:some |a |a drink of |a glass of )?(?:water|drink)|(?:get|grab) my (?:qur'?an|mushaf|glasses))(?: first| quickly)?|i need the (?:toilet|loo|bathroom)`],
  [{ name: 'back', n: -1 }, `skip`],
  [{ name: 'next' }, `(?:give me|tell me|what are) the next (?:two|three|few|couple(?: of)?) words`],
  [{ name: 'score' }, `(?:were there |are there |have i made )?any (?:mistakes?|slips?)(?: (?:so far|yet|in (?:that|there)))?`],
  [{ name: 'stop' }, `all done(?: for (?:today|now))?`],
  [{ name: 'fact', of: 'after', surah: 0 }, `how does the next surah? (?:start|begin|go)`],
  [{ name: 'wrong' }, `(?:i (?:just )?(?:coughed|sneezed)|that (?:was(?: just)? (?:a|my) (?:cough|sneeze)|wasn'?t me|was (?:my (?:brother|sister|son|daughter|wife|husband|mum|dad|friend)|someone else|somebody else))|(?:someone|somebody) else was (?:talking|speaking|reading))`],
  [{ name: 'free' }, `(?:i )?(?:don'?t|do not) (?:want|need|wanna) (?:to be tested|any (?:more )?tests?|(?:a |the )?tests?)(?: any ?more)?|no more (?:tests?|testing|questions)`],
  [{ name: 'way', way: 'quiet' }, `(?:let me |i want to |i'?d like to )(?:read|recite|revise|do it|go) (?:without|with no) (?:any |being )?(?:interruptions?|interrupted|stopping|corrections?|corrected|help)`],
  [{ name: 'pause' }, `(?:i'?ll |i will )?be (?:right back|back (?:in (?:a |one |two |five |ten )?(?:second|sec|minute|min|moment|bit)s?|soon))|brb`],
  [{ name: 'ayah', from: 1 }, `let me (?:try|do it|have another go|start)(?: that| it)? again`],
  [{ name: 'recite' }, `(?:read|recite|play) (?:it|this) (?:to|for) me first`],
  [{ name: 'text', on: true }, `(?!show me (?:the|this) (?:ayah?|aya|verse)(?: (?:please|again|now))*$)(?:show(?: me)?|let me see) (?:the|this) (?:ayah?|aya|verse|surah?)(?: (?:on the screen|written(?: down)?))?`],
  [{ name: 'stop' }, `(?:save|finish) and (?:exit|close|quit|end|stop)`],
  // 2 January, 03:43: a word in them sent them elsewhere, or nothing came of them
  [{ name: 'ayah' }, `what did you (?:just )?(?:say|read)`],
  [{ name: 'ayah' }, `(?:what (?:was|were|is|are)|say|repeat|read)(?: me)? the last (?:two|three|few|couple(?: of)?) words(?: (?:i said|you (?:said|read)))?`],
  [{ name: 'ayah', from: 1 }, `let me do (?:that|it) again`],
  [{ name: 'next' }, `(?:only |give me |tell me )*the (?:first|next) (?:letter|sound)(?: of (?:it|the next word))?`], [{ name: 'next' }, `(?:give me |only )*(?:one|a) word`], [{ name: 'next' }, `(?:say|read)(?: me)? the next (?:two|three|few|couple(?: of)?) words`], [{ name: 'next' }, `(?:what(?:'?s| is) )?after that`],
  [{ name: 'nextayah' }, `(?:read |play |what(?:'?s| is) )?the (?:one|ayah?|aya|verse) after(?: (?:this|that|it)(?: one)?)?`],
  [{ name: 'solid' }, `i (?:keep|always) (?:on )?(?:forgetting|forget|messing up|mess up|getting stuck on|get stuck on) (?:this|that) (?:ayah?|aya|verse|one)(?: up)?`],
  ...[['one|an? ayah?', 1], ['two', 2], ['three', 3], ['four', 4], ['five', 5], ['ten', 10]].map(([w, n]) => [{ name: 'back', n: -n }, `(?:go |skip |move |jump )?forwards? (?:by )?(?:${w})(?: (?:ayah?s?|ayat|ayas?|verses?))?`]),
  [{ name: 'goto', surah: 113 }, `(?:(?:do|read|revise|recite) )*(?:the )?mu'?aww?[iu](?:d|dh|th|z|tt?h)h?[aeiu]+t(?:[aeiuy]+n)?`],
  [{ name: 'page', rel: 0 }, `(?:(?:go|back|start|read)(?: back)?(?: again)? )*(?:to |from |at )?the (?:start|beginning|top) of (?:the|this) page`],
  [{ name: 'whole' }, `(?:finish|complete) (?:the|this|that|my) (?:ayah?|aya|verse)(?: for me)?|finish (?:die|thy|the eye|the i) (?:for|from) me|how does (?:the|this|that) (?:ayah?|aya|verse|iron|eye|ire) (?:end|finish)|what'?s the last word of this|(?:what(?:'?s| is) |read (?:me )?)?the (?:end|last word|last words|last part) of (?:the|this|that) (?:ayah?|aya|verse)`],
  [{ name: 'recite', on: true }, `(?:read|recite|play)(?: me)?(?: on)? from here(?: (?:on|onwards?|to the end(?: of the surah?)?))*`], [{ name: 'more' }, `read on`],
  [{ name: 'left' }, `is (?:this|that|it) the (?:last|final) (?:ayah?|aya|verse|diet)(?: of (?:the|this) surah?)?|(?:am i|are we|is (?:this|that|it)) (?:at |near |nearly (?:at )?)?the end(?: of (?:the|this) surah?)?|(?:is there|are there) (?:another (?:ayah?|aya|verse|eye|ire|raya)|any more (?:ayahs?|ayat|ayas|verses))(?: (?:left|after this(?: one)?))?|when does (?:the|this) surah? (?:end|finish)|when does this errand|where does (?:the|this) surah? (?:end|finish)`],
  [{ name: 'mefirst' }, `(?:i'?ll|i will|i want to|i'?m going to|let me|i) (?:go|start|begin|read|recite) first(?: this time)?(?:,? (?:and |then )*you(?:'?ll| will)?(?: (?:go|read|recite|start))?(?: (?:next|after|second|after me))?)?|(?:me|i'?m|i go) first`],
  [{ name: 'turns', me: true }, `(?:take|do|taking) turns?(?: again)?,? (?:and |but )?(?:i'?ll|i will|let me|me|i|with me) (?:(?:go|start|begin|read|recite|going|starting)(?: first)?|first)|alternate,? (?:and )?i'?ll (?:go|start)(?: first)?`],
  [{ name: 'score' }, `did i do (?:well|okay|ok|good|alright)|how many (?:ayahs?|ayat|ayas|verses|eyes|irs|ayers) (?:have|did) i (?:recited?|read|do|done)(?: (?:so far|today))?`],
  [{ name: 'fact', of: 'after', surah: 0 }, `(?:what|which) surah? (?:is|comes) after (?:this|that)(?: (?:one|surah?))?`],
  [{ name: 'fact', of: 'before', surah: 0 }, `(?:what|which) surah? (?:is|comes|was) before (?:this|that)(?: (?:one|surah?))?`],
  [{ name: 'next' }, `(?:what(?:'?s| is| was)|which(?:'?s| is| was)) the (?:correct|right) word`],
  [{ name: 'return' }, `undo(?: that| it)?`],
  [{ name: 'louder' }, `(?:full|max(?:imum)?) volume|(?:turn (?:it|the volume) )?all the way up`],
  [{ name: 'stop' }, `we(?:'?re| are) (?:all )?(?:done|finished)(?: for (?:today|now))?|(?:good ?night|i'?m (?:going|off|gonna go) to (?:sleep|bed))(?: now)?(?: good ?night)?`],
  [{ name: 'suggest' }, `(?:read|play)(?: me)? (?:a surah?|something)(?: to me)?|(?:a )?random surah?|shuffle`],
  [{ name: 'juz', juz: 1, part: 'second' }, `the second hizb`],
  [{ name: 'faster' }, `(?:(?:go |change |switch )?back to |(?:read|play|recite|do) (?:it |that )?(?:at |in )?|at )?(?:the |a )?(?:normal|regular|usual|original) speed`],
  [{ name: 'resume' }, `(?:let us )?(?:begin|get started)|(?:start|keep|carry on) listening|listen now`], [{ name: 'pause' }, `(?:don'?t|do not) listen(?: to (?:this|me))?(?: for a (?:bit|second|minute|moment))?`],
  [{ name: 'page', rel: 1 }, `skip (?:this|the|a|one) page`], [{ name: 'page', rel: -2 }, `(?:go )?back two pages|(?:go )?two pages back`], [{ name: 'page', rel: 0 }, `(?:repeat|redo) (?:the|this) page(?: again)?|(?:the )?top of (?:the|this) page`],
  [{ name: 'page', which: 'first' }, `(?:the )?first page(?: of (?:the|this) surah?)?`], [{ name: 'goto', ayah: 1 }, `(?:the )?first (?:ayah?|aya|verse)(?: of (?:the|this) surah?)?`],
  [{ name: 'nextsurah' }, `(?:one|a) more surah?`], [{ name: 'nextayah' }, `read(?: me)? the next (?:two|three|few|couple(?: of)?) (?:ayahs?|ayat|ayas|verses)`],
  [{ name: 'start' }, `(?:give me |tell me |read me )?(?:the )?first (?:word|two words|three words|few words) of (?:the|this) (?:ayah?|aya|verse)|(?:only |give me )*the (?:start|beginning)`],
  [{ name: 'ayah', from: 1 }, `(?:(?:go|start|begin|do it)(?: again)? |let me (?:go|start|begin)(?: again)? )?from the (?:start|beginning|top) of (?:the|this|that|my) (?:ayah?|aya|verse)(?: again)?`],
  ...[['two', 2], ['three', 3], ['four', 4], ['five', 5], ['ten', 10]].map(([w, n]) => [{ name: 'back', n }, `(?:go |take me |move |jump |skip )?back(?:wards)? (?:by )?${w}(?: (?:ayahs?|ayat|ayas?|verses))?|(?:let me |i want to |i'?ll )?(?:start|begin|go|recite) from ${w} (?:ayahs?|ayat|ayas|verses) (?:ago|back|before)`]),
  [{ name: 'back' }, `(?:let me |i want to |i'?ll )?(?:start|begin|go|recite|carry on|continue) from the (?:previous|last) (?:ayah?|aya|verse)|(?:let me |i want to |i'?ll )?(?:start|begin|go|recite) from the (?:ayah?|aya|verse) before(?: (?:this|that|it)(?: one)?)?`],
  [{ name: 'surah' }, `(?:go |take me )?back to the (?:very )?(?:start|beginning)(?: of (?:the|this) surah?)?`],
  [{ name: 'next' }, `(?:give me )?(?:another|one more|an?|a (?:small|little|tiny|bigger|better|longer)|(?:small|little|bigger|better|longer)) (?:hint|clue)`],
  [{ name: 'whole', all: true }, `(?:read |tell me |give me |say )?(?:me )?all of it`], [{ name: 'whole' }, `(?:read |tell me |give me |say )?(?:me )?the rest of (?:it|the (?:ayah?|aya|verse))`], [{ name: 'more' }, `(?:read |tell me |give me |say )?(?:me )?the rest`],
  [{ name: 'left' }, `how far (?:through|along|in) (?:am i|are we|is this)`],
  // 2 January, 05:13: the same
  [{ name: 'turns', me: true }, `(?:let'?s (?:take|do) turns?|(?:let'?s )?(?:take turns|(?:do |read )?one (?:ayah? )?each)),? (?:and |but )?(?:i(?:'?ll)? |i will |let me )(?:start|begin|go|go first|start first)`],
  [{ name: 'mefirst' }, `(?:i(?:'?ll)?|i will|let me|i'?m going to) (?:start|begin|go first)(?: this time)?,? (?:and |then )*you (?:follow|go|go next|carry on|continue|read|read next)(?: (?:next|after|after me|on|second))?|i(?:'?ll| will) begin|swap(?: (?:over|round|around|roles|places|sides))?|switch (?:roles|places|sides)`],
  [{ name: 'surah' }, `(?:(?:do|read|repeat|recite|say|go over) )*(?:the|this|that) surah?(?: again)? (?:(?:two|three|four|five|six|seven|ten|\\d+|a few|a couple of|one more|another) (?:more )?times?|twice|once more)`],
  ...[['one|a', 1], ['two', 2], ['three', 3]].map(([w, n]) => [{ name: 'page', rel: n }, `(?:go |skip |move |jump )?forwards? (?:${w}) pages?|(?:${w}) pages? (?:on|forwards?|ahead)`]),
  [{ name: 'where' }, `what(?:'?s| is) the page(?: number)?|what page number(?: is (?:this|it))?`],
  [{ name: 'goto', surah: 1 }, `(?:(?:do|read|open|go to) )*the first surah?`], [{ name: 'goto', surah: 2 }, `(?:(?:do|read|open|go to) )*the longest surah?`], [{ name: 'goto', surah: 108 }, `(?:(?:do|read|open|go to) )*the shortest surah?`],
  [{ name: 'goto', surah: 96 }, `(?:(?:do|read|open|go to) )*(?:surah? )?iqra(?:h|')?`], [{ name: 'goto', surah: 17 }, `(?:(?:do|read|open|go to) )*bani isra\\w+`], [{ name: 'goto', surah: 32 }, `(?:(?:do|read|open|go to) )*ali?[fp]h? la+m mi+e*m sa[jg]da\\w*`],
  [{ name: 'free' }, `i(?:'?ll| will) (?:do it|read|recite|go) (?:alone|on my own|by myself)|i(?:'?ll| will) (?:do|read|recite) both|just me(?: now)?`],
  ...[['one|an?', 1], ['two|couple(?: of)?', 2], ['three', 3], ['four', 4], ['five', 5], ['ten', 10]].map(([w, n]) => [{ name: 'back', n }, `(?:repeat|replay|redo|go over|do|read|say) (?:me )?the (?:last|previous) (?:${w}|${n}) (?:ayah?s?|ayat|ayas|verses?) (?:again|once more|one more time)|(?:repeat|replay|redo|go over) the (?:last|previous) (?:${w}|${n}) (?:ayah?s?|ayat|ayas|verses?)`]).slice(1),
  ...[['two', 2], ['three', 3], ['four', 4], ['five', 5]].map(([w, n]) => [{ name: 'back', n: -n }, `skip (?:${w}|${n})`]),
  [{ name: 'back', n: -1 }, `(?:jump|skip) (?:ahead|forwards?)|fast forward`],
  [{ name: 'juz', rel: 0 }, `(?:(?:go|back|start|read|take me)(?: back)?(?: again)? )*(?:to |from |at )?(?:the )?(?:start|beginning|top) of (?:the|this) juz`],
  [{ name: 'page', rel: 1 }, `i(?:'?m| am|'?ve| have) (?:done|finished)(?: with)? (?:this|the) page`], [{ name: 'page', rel: 0 }, `(?:read|recite|play)(?: me)? (?:the|this) (?:whole |full |entire )?page|(?:start|begin|do) the page again`],
  [{ name: 'nextayah' }, `i(?:'?m| am|'?ve| have) (?:done|finished)(?: with)? this (?:ayah?|aya|verse)|read(?: me)? the next (?:two|three|few|couple)|(?:one more|another) (?:ayah?|aya|verse)`],
  [{ name: 'way', way: 'ayahend' }, `wait (?:until|till|til) i(?:'?m|'?ve| am| have)? (?:finish|finished|done)`], [{ name: 'way', way: 'aloud' }, `correct (?:me|(?:every|all(?: of)? my|all(?: the)?) (?:mistakes?|slips?|errors?))`],
  [{ name: 'pause' }, `(?:give me (?:two|three|five|ten|a few|a couple(?: of)?)|two|a few|a couple(?: of)?) (?:minutes?|mins?|seconds?|secs)`],
  [{ name: 'read', ayah: 1 }, `(?:give|tell|read) me the (?:start|beginning|opening) of (?:the|this) surah?`],
  [{ name: 'left' }, `am i (?:close|near|nearly|almost|getting (?:close|near)) (?:to )?(?:there|done|finished|the end)(?: (?:yet|of (?:the|this) (?:surah?|page)))?|how (?:much|many) more(?: (?:is there|are there|to go|left))?`],
  [{ name: 'choose' }, `change (?:the )?(?:there|sir|sarah?)`], [{ name: 'choose' }, `(?:(?:go to|do|try|read|open|start|recite|i want(?: to (?:do|read|recite|try))?|give me|have) )*(?:another|a different|a new|some other) surah?|different surah?`],
  [{ name: 'check' }, `what did i (?:just )?(?:say|read|get|do) wrong`], [{ name: 'next' }, `(?:what(?:'?s| is)|tell me|show me) the answer`],
  [{ name: 'text', on: true }, `show it`], [{ name: 'stop' }, `(?:i(?:'?ve)? )?gotta go(?: now)?|ma'? ?'?a? ?salam\\w*`],
  [{ name: 'solid' }, `(?:you )?(?:read|recite)(?: it)?,? and (?:then )?i(?:'?ll| will) repeat(?: (?:it|after you))?`],
].map(([c, r]) => [c, new RegExp('^\\W*' + ASKED + '(?:' + r + ')' + PLEASE, 'i')]);
const PAUSING = new RegExp('^\\W*' + ASKED + '(?:' + MOMENTS + ')' + PLEASE, 'i');
// "twenty eighth juz", "para thirty": the same thirty, said another way
const ORDINAL = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
// "start again from āyah three"; "is this Sūrah al-Ḥadīd?" is a question, and opens nothing
const WHOLENUMBER = (([units, teens, tens]) => `(?:(?:(?:a|one|two) )?hundred(?: and)?(?: |$))?(?:(?:${tens})(?:[ -](?:${units}))?|${teens}|${units})|(?:a|one|two) hundred`)(['one|two|three|four|five|six|seven|eight|nine', 'ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen', 'twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety']);      // and nothing else: "ten to twenty" and "ten of Sūrah Kahf" are read elsewhere
const surahNumber = (said) => { const m = new RegExp(`\\bsurah? (?:number )?(\\d{1,3}|${WHOLENUMBER})(?: please)?\\W*$`, 'i').exec(said), n = m ? +m[1] || numberIn(m[1].toLowerCase().split(/[ -]/), true) || 0 : 0; return n > 0 && n < 115 ? n : 0; };      // "test me on sūrah thirty-six"
function fromHere(t) { const m = new RegExp(`^\\W*${ASKED}(?:i want to |i'?d like to |i'?ll |let me )?(?:start|begin|recite|revise|go|carry on|continue)(?: again)? from (?:ayah?|aya|verse) (?:number )?(\\d{1,3}|${WHOLENUMBER})${PLEASE}`, 'i').exec(t), n = m ? +m[1] || numberIn(m[1].toLowerCase().split(/[ -]/), true) || 0 : 0; return n > 0 && n < 287 ? { name: 'goto', ayah: n } : null; }
function isThis(t) { const m = new RegExp(`^\\W*${ASKED}(?:(?:is|was) (?:this|that|it)|am i (?:in|on|reading|reciting)) (?:still )?surah? (?:number )?(\\d{1,3}|[a-z' -]{3,24}?)${PLEASE}`, 'i').exec(t); return m && !/^(?:the|a|an|about|in|from|long|short|hard|easy|big)\b/i.test(m[1]) && (ofSurah(m[1]) || surahNumber('surah ' + m[1])) ? { name: 'where' } : null; }
// "hizb sixty": a half of a juz
const HIZB = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|open|go to|start with|start from|take me to) )*hi[zs]b(?: number)? (\\d{1,2}|[a-z]+(?:[ -][a-z]+)?)${PLEASE}`, 'i');
function hizb(t) { const m = HIZB.exec(t), n = m ? +m[1] || numberIn(m[1].toLowerCase().split(/[ -]/), true) || 0 : 0; return n > 0 && n < 61 ? { name: 'juz', juz: Math.ceil(n / 2), part: n % 2 ? 'first' : 'second' } : null; }
function juzth(t) {
  let m = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|open|go to|start with|start from) )*(?:the )?(?:(twenty)[ -])?([a-z]+|\\d{1,2}(?=st|nd|rd|th))(?:st|nd|rd|th)? (?:ju[zs]+|(?<=\\d(?:th|st|nd|rd)? )(?:just|jaws))${PLEASE}`, 'i').exec(t); let n = m ? (m[1] ? 20 : 0) + (ORDINAL[m[2].toLowerCase()] || +m[2] || -99) : 0;
  if (!m && (m = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|open|go to|start with|start from|test me on) )*(?:si)?para(?: number)? ?([a-z]+(?:[ -][a-z]+)?|\\d{1,2})${PLEASE}`, 'i').exec(t))) n = +m[1] || numberIn(m[1].toLowerCase().split(/[ -]/), true) || 0;
  if (n > 0 && n < 31) return { name: 'juz', juz: n };
  // "Surah 2 verse 255", "chapter eighteen"
  m = new RegExp(`^\\W*${ASKED}(?:(?:go to|open|read|recite|do|start|start from|from) )*(surah?|chapter)(?: number)? (\\d{1,3}|[a-z]+(?:[ -][a-z]+){0,4}?)(?: (?:ayah?|aya|verse)(?: number)? (\\d{1,3}|[a-z]+(?:[ -][a-z]+){0,4}?))?${PLEASE}`, 'i').exec(t); if (!m || (/^s/i.test(m[1]) && !m[3])) return null;
  const at = (x) => +x || numberIn(x.toLowerCase().split(/[ -]/), true) || 0, su = at(m[2]), ay = m[3] ? at(m[3]) : 0; return su > 0 && su < 115 && (!m[3] || ay) ? { name: 'goto', surah: su, ...(ay ? { ayah: ay } : {}) } : null;
}
// "al-Kahf from āyah ten to twenty" (the two numbers were added up: 18:32), "page two of Sūrah al-Kahf" (page 2 of the Qur'an); and what is asked about a sūrah opens none ("what page is al-Mulk on?"). Only a name as it is spelt
const INSURAH = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|open|go to|start with|start from|take me to|i want to (?:read|recite|do|revise)) )*(surah? )?([a-z' -]{3,24}?),? (from )?((?:ayah?s?|ayat|aya|verses?) )?(?:number )?(\\d{1,3}|${WHOLENUMBER}) ?(?:to|till|until|through|-) ?(?:(?:ayah?|aya|verse) )?(\\d{1,3}|${WHOLENUMBER})${PLEASE}`, 'i');
const SURAHPAGE = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|open|go to|start with|start from|take me to) )*(?:the )?(?:page (?:number )?(\\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)|(second|third|fourth|fifth|2nd|3rd|4th|5th) page) (?:of|in|from) (surah? )?([a-z' -]{3,24}?)${PLEASE}`, 'i');
const ABOUT = new RegExp(`^\\W*${ASKED}(?:(?:what|which) page (?:is|does|are) (surah? )?([a-z' -]{3,24}?)(?: (?:on|start(?: on)?|begin(?: on)?))?|(?:what|which)(?:'?s| is| comes| surah? (?:is|comes))? (before|after) (surah? )?([a-z' -]{3,24}?))${PLEASE}`, 'i');
const PARTLAST = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|open|go to|start with|take me to|(test|quiz) me on) )*((?:surah? )?[a-z' -]{3,24}?),? (?:from )?(the middle|(?:the )?(?:first|second|last) half|(?:the )?(?:first|second|third|fourth|last) page)${PLEASE}`, 'i');
const PARTFIRST = new RegExp(`^\\W*${ASKED}(?:test|quiz) me on (?:the )?(first|second|last) half of ((?:surah? )?[a-z' -]{3,24}?)${PLEASE}`, 'i');
const FROMTO = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|go) )*from ((?:surah? )?[a-z' -]{3,24}?) (?:to|till|until|through to|down to|up to) ((?:surah? )?[a-z' -]{3,24}?)${PLEASE}`, 'i');
// a sūrah's name inside a longer request; after the word "sūrah", near spellings too ("Surah Alcaf", "Surah elmog")
function nameIn(x, after) {
  const g = ofSurah(x), w = /^sura?h? /i.test(x) ? x : after ? 'surah ' + x : ''; if (g || !w || x.length < 5) return g;
  const c = commandFrom(w); return c && c.name === 'goto' && c.surah && !c.ayah ? c.surah : 0;
}
// "sūrah thirty-six from āyah five to ten": the number put as the name, so that all that is read with a name is read with a number too (it went to Sūrah 75)
const BOTHOF = new RegExp(`\\b(ayahs?|ayat|verses?) (\\d{1,3}|${WHOLENUMBER}) (?:and|to) (\\d{1,3}|${WHOLENUMBER})(?=(?: please| again| to me| (?:of|in|from) (?:surah?|al|an|ar|as|at|ya)\\b.{1,24}?)?\\W*$)`, 'i'), TENTO = new RegExp(`^(\\W*)from (\\d{1,3}|${WHOLENUMBER}) to (\\d{1,3}|${WHOLENUMBER})(?=(?: please| again)?\\W*$)`, 'i');      // "āyāt ten and eleven" was āyah 21, and "from ten to eleven" āyah 11
const said2 = (z) => +z || numberIn(z.toLowerCase().trim().split(/[ -]/), true) || 0, THREEOF = new RegExp(`\\b(ayahs?|ayat|verses?) (\\d{1,3}|${WHOLENUMBER}),? (\\d{1,3}|${WHOLENUMBER}),? and (\\d{1,3}|${WHOLENUMBER})(?=\\W*$)`, 'i'), SURAHSPAN = new RegExp(`\\b(surah?|chapter) (?:number )?(\\d{1,3}|${WHOLENUMBER}),? (\\d{1,3}) ?(?:to|-) ?(\\d{1,3})(?=(?: please| again| to me)?\\W*$)`, 'i');
// "sūrahs 112 and 113": the first of them, from its start (it was read as 112:113)
const firstOf = (t) => {
  const m = /^(.*?)\b(surahs?|sura|chapters?) (?:number )?((?:\d|[a-z]).*?)(?: please)?\W*$/i.exec(t); if (!m || new RegExp(`^${NUMBER}$`, 'i').test(m[3])) return t;
  const one = new RegExp(`(${NUMBER})(?![a-z\\d]| hundred)(,? and |, ?| |$)`, 'iy'), l = []; let at = 0, and = false; while (at < m[3].length) { one.lastIndex = at; const x = one.exec(m[3]); if (!x) return t; l.push(said2(x[1])); and ||= / and /i.test(x[2]); at = one.lastIndex; }
  return l.length > 1 && l[0] > 0 && l[0] < 115 && (and || l.every((v, k) => v === l[0] + k)) ? `${m[1]}surah ${l[0]}` : t;
};
const ranged = (t) => firstOf(t).replace(/\b(surah?|chapter) (\d{1,3}):(\d{1,3})(?=\W*$)/i, '$1 $2 ayah $3').replace(SURAHSPAN, (m, a, x, y, z) => +z > +y ? `${a} ${said2(x)} ayahs ${y} to ${z}` : m)
  .replace(THREEOF, (m, w, x, y, z) => said2(y) === said2(x) + 1 && said2(z) === said2(y) + 1 ? `${w} ${said2(x)} to ${said2(z)}` : m).replace(BOTHOF, (m, w, x, y) => said2(y) > said2(x) ? `${w} ${said2(x)} to ${said2(y)}` : m).replace(TENTO, (m, a, x, y) => said2(y) > said2(x) ? `${a}ayahs ${said2(x)} to ${said2(y)}` : m);
const SURAHNO = new RegExp(`(?<!\\b(?:the|this|that|my|whole|a|same|one) )\\b(?:surah?|chapter) (?:number )?(\\d{1,3}(?![:\\d])|${WHOLENUMBER})(?![a-z])(?! ?(?:more|times?|(?:ayahs|ayat|ayas|verses)(?! \\d)|words?|ayahs? (?:each|at|by)|minutes?|pages?|hundred|[-,]? ?\\d)\\b)(?=\\W|$)`, 'i');
const JUSTNUMBER = new RegExp(`^\\W*${ASKED}(?:(?:go to|open|start|do|let'?s do|take me to|start from|start with) )*(?:surah?|chapter) (?:number )?(?:\\d{1,3}|${WHOLENUMBER})(?:,? (?:from )?(?:ayah?|aya|verse) (?:number )?(?:\\d{1,3}|${WHOLENUMBER}))?${PLEASE}`, 'i');      // these are read well as they are
// only where all that comes before it asks for something: "I read Sūrah 36 yesterday" and "don't test me on Sūrah 36" are left as they were
const ASKING = new RegExp(`^\\W*(?:${ASKED})?(?:(?:(?:i want|i need|i have|i'?d like|i would like|i'?m going|let'?s|let me|can we|can i|can you|could you|please|okay|ok|so|now|and|then|no|just|actually) )|(?:to |me |you |us |we )|(?:go|goes|going|open|start|starting|begin|do|doing|read|recite|revise|play|practi[sc]e|learn|memori[sz]e|repeat|test|quiz|help|work|take turns|jump|skip|move|switch|change|try|finish|give|tell|show|take|run through|go over) |(?:on|from|in|of|with|at|through|back|over|up|the|number) |(?:first|last|second|third|middle|end|start|beginning|top|half|whole|rest|page|pages|ayah?s?|ayat|aya|verses?|juz|few|couple|amma) |(?:how long is|how many \\w+(?: are(?: there)?)?(?: in| is| does)?|is (?:this|that|it)|am i (?:in|on|reading|reciting)|was (?:that|this)|where is|what(?:'?s| is)(?: the)?|what about|how does|tell me about|(?:what|which) (?:page|juz) (?:is|does)|what(?:'?s| is| comes) (?:after|before)|i'?m on) |(?:\\d{1,3}|${WHOLENUMBER}),? (?:to )?)*$`, 'i');
const LATER1 = /\b(?:yesterday|last night|last week|hard|ago|this morning)\b/i;
const inWords = (t) => JUSTNUMBER.test(t = ranged(t)) ? t : t.replace(SURAHNO, (m, x, at) => { if (!ASKING.test(t.slice(0, at)) || LATER1.test(t.slice(at)) || (/\bturns\b/i.test(t) && !/^\W*(?:let'?s )?(?:take|do) turns (?:in|from|with) $/i.test(t.slice(0, at)))) return m; const n = +x || numberIn(x.toLowerCase().trim().split(/[ -]/), true) || 0, l = surahNames.find(([k]) => k === n); return l ? 'surah ' + plain(l[1][0]) + (/ $/.test(x) ? ' ' : '') : m; });
const TOEND = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|open|go to|start with|start from|take me to) )*(surah? )?([a-z' -]{3,24}?),? (?:from )?(?:(?:ayah?|aya|verse) )?(?:number )?(\\d{1,3}|${WHOLENUMBER}) ?(?:onwards?|(?:to|till|until|through) (?:the )?end(?: of (?:the|this|it)(?: surah?)?)?)${PLEASE}`, 'i');
const SOMEOF = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|open|go to|start with|take me to|(test|quiz) me on) )*((?:surah? )?[a-z' -]{3,24}?),? (?:the )?(first|last) (\\d{1,2}|${WHOLENUMBER}) (?:ayah?s|ayat|ayas|verses)${PLEASE}`, 'i');
const TESTRANGE = new RegExp(`^\\W*${ASKED}(?:test|quiz) me (?:on|from|in) (surah? )?([a-z' -]{3,24}?),? (?:from )?(?:(?:ayah?s?|ayat|aya|verses?) )?(\\d{1,3}|${WHOLENUMBER}) ?(?:to|till|until|through|-) ?(?:(?:ayah?|aya|verse) )?(\\d{1,3}|${WHOLENUMBER})${PLEASE}`, 'i');
const LASTPAGE = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|revise|start|open|go to|start with|take me to) )*(?:the )?(first|last) page (?:of|in|from) (surah? )?([a-z' -]{3,24}?)${PLEASE}`, 'i');
// "read āyah nine to me" was āyah 11: the "to" was counted as a two
const ONEAYAH = new RegExp(`^\\W*${ASKED}(?:(read|recite|play|say|repeat|how does|what(?:'?s| is))|do|try|redo|let me (?:do|try|recite|read|redo)|i want to (?:do|try|recite|read)) (?:me )?(?:ayah?|aya|verse) (?:number )?(\\d{1,3}|${WHOLENUMBER})(?: (?:end|finish|(?:to|for) me|again|once more|one more time|from the (?:start|beginning|top)))*${PLEASE}`, 'i');
function oneAyah(t) { const m = ONEAYAH.exec(t), n = m ? +m[2] || numberIn(m[2].toLowerCase().trim().split(/[ -]/), true) || 0 : 0; return n > 0 && n < 287 ? { name: m[1] ? 'read' : 'goto', ayah: n } : null; }
// "take turns from al-Mulk, I'll go first": both halves of it
const MEFIRST = /^(.{6,60}?)[\s,.]+(?:and |but )?(?:i(?:'?ll| will)?|let me|me) (?:go(?:ing)? first|start(?:ing)?(?: first)?|begin|first|go)\W*$/i;
function turnsMe(t) { const m = MEFIRST.exec(t), c = m && /\b(?:turns?|each|alternate)\b/i.test(m[1]) ? understood0(m[1]).command : null; return c && c.name === 'turns' ? { ...c, me: true } : null; }
// "the last āyah of al-Baqarah" opened Sūrah 46; "help me with al-Mulk" gave the next word; "al-Kahf sixty" did nothing
const LASTOF = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|play|say|start|open|go to|start from|take me to|tell me|what(?:'?s| is)) )*(?:me )?(?:the )?(last|final|end|middle|first) (?:(?:ayah?|aya|verse) )?(?:of|in|from) (surah? )?([a-z' -]{3,24}?)${PLEASE}`, 'i');
const WORKON = new RegExp(`^\\W*${ASKED}(?:(?:i want to|i need to|i have to|i'?d like to|i'?ve got to|help me(?: to)?) )?(?:help me with|work on|run through|go through|revise|practi[sc]e|learn|memori[sz]e|brush up on) ((?:surah? )?[a-z' -]{3,24}?)(?: (?:with me|today|tonight|for (?:tomorrow|today|class|my (?:class|teacher|lesson))))?${PLEASE}`, 'i');
const NUMWORD = '(?:\\d{1,3}|zero|oh|hundred|and|' + WHOLENUMBER.match(/[a-z]{3,}/g).filter((x) => x !== 'hundred' && x !== 'and').join('|') + ')';
const NAMENUMBER = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|start|open|go to|start from) )*(surah? )?([a-z' -]{3,24}?),? (?:(?:at |from )?(?:ayah?|aya|verse) (?:number )?)?((?!and\\b)${NUMWORD}(?:[ -]${NUMWORD}){0,4})${PLEASE}`, 'i');
const SURAHTIMES = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|repeat) )*((?:surah? )?[a-z' -]{3,24}?) (?:two|three|four|five|seven|ten|\\d{1,2}|a few) times${PLEASE}`, 'i');
const JUZFROM = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|start|revise) )*ju[zs]+ (?:[a-z]+|\\d{1,2}),? from ((?:surah? )?[a-z' -]{3,24}?)${PLEASE}`, 'i');
const PAGENO = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|start|open|go to|turn to|start from|take me to) )*page (?:number )?(\\d{1,3}|${WHOLENUMBER}|(?:(?:zero|oh|one|two|three|four|five|six|seven|eight|nine) ){1,2}(?:zero|oh|one|two|three|four|five|six|seven|eight|nine))${PLEASE}`, 'i');
const digits = (x) => { const w = x.toLowerCase().trim().split(/[ -]+/); return w.length > 1 && w.every((y) => /^(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)$/.test(y)) ? +w.map((y) => y === 'oh' ? 0 : numberIn([y]) || 0).join('') : 0; };
function bySurah(t) {
  const only = (x) => spelled(x.replace(/^sura?h? /i, ''), true);
  const n = (x) => +x || digits(x) || numberIn(x.toLowerCase().trim().split(/[ -]/), true) || 0, not = /^(?:the|this|that|it|my|a|page|juz|ayah?|verse)\b/i; let m, g;
  if ((m = PAGENO.exec(t)) && n(m[1]) > 0 && n(m[1]) < 605) return { name: 'page', n: n(m[1]) };
  if ((m = new RegExp(`^\\W*${ASKED}(?:(?:do|read|recite|play|revise) )*(?:ayahs?|ayat|verses?) (\\d{1,3}) to (\\d{1,3})\\W*$`, 'i').exec(t)) && +m[2] > +m[1]) return { name: 'portion', portion: { ayah: [+m[1], +m[2]] } };
  if ((m = LASTOF.exec(t)) && !not.test(m[3]) && (g = nameIn(m[3], m[2]))) { const w = m[1].toLowerCase(), v = /\b(?:ayah?|aya|verse) (?:of|in|from)\b/i.test(t); if (v && w !== 'middle' && w !== 'end') return { name: 'goto', surah: g, ayah: w === 'first' ? 1 : 999 }; if (!v && (w === 'end' || w === 'middle')) return { name: 'portion', surah: g, portion: { frac: w === 'end' ? [.8, 1] : [.5, 1], surah: g } }; }
  if ((m = WORKON.exec(t)) && !not.test(m[1]) && (g = only(m[1]))) return { name: 'goto', surah: g };
  if ((m = JUZFROM.exec(t)) && !not.test(m[1]) && (g = only(m[1]))) return { name: 'goto', surah: g };
  const person = (g) => !/^\W*al?[- ]/i.test(t) && [3, 10, 11, 12, 14, 19, 20, 31, 47, 62, 71, 86, 89, 103].includes(g) && !/\b(?:surah?|ayah?|aya|verse|do|read|recite|repeat|start|open|go to|take me to)\b/i.test(t);      // "Yusuf, two" is said to a boy
  if ((m = SURAHTIMES.exec(t)) && !not.test(m[1]) && !person(only(m[1])) && (g = only(m[1]))) return { name: 'goto', surah: g };
  if ((m = NAMENUMBER.exec(t)) && !not.test(m[2]) && (g = only(m[2]) || (m[1] && m[2].split(' ').length < 3 ? nameIn(m[2], m[1]) : 0)) && !person(g) && n(m[3]) && n(m[3]) < 287 && !/\b(?:to|and|or|is|ayah?s?|verses?)$/i.test(m[2])) return { name: 'goto', surah: g, ayah: n(m[3]) };
  return null;
}
function placed(t) {
  t = t.replace(/\b(?:sir|sarah?|ser+ah?|sorry),? (?!(?:surah?|chapter)\b)(?=[a-z]{2})/i, 'surah ').replace(/(\d{1,3}):(\d{1,3})(?=\W*$)/, '$1 to $2');      // what the small ear makes of "sūrah"; a name still has to follow
  t = inWords(t); const by = bySurah(t); if (by) return by;
  const n = (x) => +x || ORDINAL[x.toLowerCase()] || parseInt(x, 10) || numberIn(x.toLowerCase().split(/[ -]/), true) || 0; let m = INSURAH.exec(t), g;
  if (m && (m[1] || m[3] || m[4] || spelled(m[2], true)) && !/^(?:the|this|that|it|from|juz|page)\b/i.test(m[2]) && (g = nameIn(m[2], m[1])) && n(m[5]) && n(m[6]) > n(m[5])) return { name: 'portion', portion: { ayah: [n(m[5]), n(m[6])], surah: g }, surah: g };
  if ((m = TOEND.exec(t)) && !/^(?:the|this|that|it|from|juz|page|ayah?|verse)\b/i.test(m[2]) && (g = nameIn(m[2], m[1])) && n(m[3])) return { name: 'goto', surah: g, ayah: n(m[3]) };
  if ((m = TESTRANGE.exec(t)) && (g = nameIn(m[2], m[1])) && n(m[4]) > n(m[3])) return { name: 'test', of: 'surah', surah: g, portion: { ayah: [n(m[3]), n(m[4])], surah: g } };
  if ((m = SOMEOF.exec(t)) && !/^(?:the|this|that|it)\b/i.test(m[2]) && (g = nameIn(m[2])) && n(m[4])) { const p = { ayat: n(m[4]), from: m[3].toLowerCase(), surah: g }; return m[1] ? { name: 'test', of: 'surah', surah: g, portion: p } : { name: 'portion', portion: p, surah: g }; }
  if ((m = LASTPAGE.exec(t)) && !/^(?:the|this|that)\b/i.test(m[3]) && (g = nameIn(m[3], m[2]))) return { name: 'page', surah: g, which: m[1].toLowerCase() };
  if ((m = SURAHPAGE.exec(t)) && !/^(?:the|this|that)\b/i.test(m[4]) && (g = nameIn(m[4], m[3]))) return { name: 'page', surah: g, k: n(m[1] || m[2]) };
  if ((m = PARTLAST.exec(t)) && (g = nameIn(m[2]))) { const w = m[3].toLowerCase(), k = /^(?:the )?(?:(first|last)|(\w+)) page/.exec(w), p = { name: k ? 'page' : 'portion', surah: g, ...(!k ? { portion: { frac: /first/.test(w) ? [0, .5] : [.5, 1], surah: g } } : k[1] ? { which: k[1] } : { k: n(k[2]) }) }; return m[1] && !k ? { ...p, name: 'test', of: 'surah' } : m[1] ? { name: 'test', of: 'surah', surah: g } : p; }
  if ((m = PARTFIRST.exec(t)) && (g = nameIn(m[2]))) return { name: 'test', of: 'surah', surah: g, portion: { frac: /first/i.test(m[1]) ? [0, .5] : [.5, 1], surah: g } };
  if ((m = FROMTO.exec(t)) && (g = nameIn(m[1]))) { const h = nameIn(m[2]); if (h) return { name: 'goto', surah: h < g && g > 77 ? h : g }; }
  if ((m = new RegExp(`^\\W*${ASKED}how does (?:surah? )?([a-z' -]{3,24}?) (?:end|finish)${PLEASE}`, 'i').exec(t)) && !/^(?:it|this|that|the)\b/i.test(m[1]) && (g = nameIn(m[1]))) return { name: 'goto', surah: g, ayah: 999 };
  if ((m = ABOUT.exec(t)) && (g = nameIn(m[2] || m[5], m[1] || m[4]))) return { name: 'fact', of: m[3] ? m[3].toLowerCase() : 'page', surah: g };
  m = new RegExp(`^\\W*${ASKED}how does (?:ayah?|aya|verse) (?:number )?(\\d{1,3}|${WHOLENUMBER}) (?:start|begin|go)${PLEASE}`, 'i').exec(t); return m && n(m[1]) ? { name: 'read', ayah: n(m[1]) } : null;
}
// "the fifth āyah", "go to the twenty-first āyah" (it was āyah 1)
const NTH = new RegExp(`^\\W*${ASKED}(?:(?:go|skip|jump|move|back|start|begin|recite|read|take me|let me start)(?: back)?(?: (?:to|from|at))? )?(?:the )?(?:(one|two)? ?hundred(?: and)? )?(?:(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -])?(${Object.keys(ORDINAL).slice(1).join('|')}|first|fortieth|fiftieth|sixtieth|seventieth|eightieth|ninetieth|\\d{1,3}(?:st|nd|rd|th)) (?:ayah?|aya|verse)(?: of (?:the|this) surah?)?${PLEASE}`, 'i');
function nth(t) {
  const m = NTH.exec(t); if (!m) return null; const tens = (w) => w ? numberIn([w.toLowerCase()]) : 0, o = m[3].toLowerCase(), last = parseInt(o, 10) || ORDINAL[o] || numberIn([o.replace(/ieth$/, 'y')]) || 0, n = (/hundred/i.test(t) ? 100 * (tens(m[1]) || 1) : 0) + tens(m[2]) + last;
  return n > 1 && n < 287 ? { name: /\b(?:read|recite)\b/i.test(t) ? 'read' : 'goto', ayah: n } : null;
}
const AYAHHERE = new RegExp(`\\b(?:((?:read|repeat|say|try|do|start|take) (?:this|that|the)|end of (?:the|my|each|every)) (?:${NOTAYAH}|i|i regain|i'?ll|i are)(?= again| once more|$)|(how many more) (?:${NOTAYAH}|is)$)`, 'i');
const wished = (said) => { const t = misheard(said).replace(/[’]/g, "'").replace(/[,.!?"“”]+/g, ' ').replace(/\s+/g, ' ').trim().replace(AYAHHERE, (m, a, b) => a ? a + ' ayah' : b + ' ayahs'), w = t.split(' ').length < 13 && WISHES.find(([, r]) => r.test(t)); return w ? { ...w[0] } : t.split(' ').length < 15 ? ((x) => x ? { ...x[0] } : turnsMe(t) || oneAyah(t) || placed(t) || nth(t) || juzth(t) || hizb(t) || fromHere(t) || isThis(t))(WISH2.find(([, r]) => r.test(t))) : null; };
// "Surah two", "surah thirty six", "Surah number one hundred and ten": a number in words is a number, not a name that sounds like one
const UNITS = 'one|two|three|four|five|six|seven|eight|nine', TEENS = 'ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen', TENS = 'twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety';
// What the small ear writes for "sūrah", "āyah" and "juz" where nothing else makes sense: "repeat the serra", "the next error", "sir thirty six"
const NUMBER = `(?:(?:(?:a|one) hundred(?: and)? )?(?:(?:${TENS})(?:[ -](?:${UNITS}))?|${TEENS}|${UNITS})|(?:a|one) hundred|\\d{1,3})`, LIKESURAH = 'sarah?|ser+ah?|serr?|sir|sirr?ah?|sewer|server|sera|sire|surer|syrah?';
const SLIPS = [
  [/\b(?:that'?s what )?(?:it'?s|that'?s) all i said,? (?:sir|juz|sajda\w*)(?:,? eh)?(?=\W*$)|\bthat'?s what you told us,? saj\w*(?=\W*$)/gi, 'let\'s read surah sajdah'],
  [/\b(?:sort of|sorta|sula|sora|surah?)[, ]+(?:"?(?:sedge|such|sajj?)[, ]+(?:that|the|duh|da)|sedg(?:e|er|ah?|a|ar)|sej+d\w*|sedj\w*|sajj?[ai]|sa[jg]d\w*|sujd\w*)"?(?=\W|$)/gi, 'surah sajdah'],
  [/\bji[zs]z\b|\bchis\b(?= again)/gi, 'juz'], [/\b(next|previous),? "?(?:just|does|jaz+|joss?|jars|joe'?s|jose|chills|jersey?|shows|jews|juice|choose|jaws|josh|jesus)"?(?=\W*$)/gi, '$1 juz'], [/\bwhich jesus(?: is)? this\b/gi, 'which juz is this'],
  [new RegExp(`\\b(read|recite|play|repeat|restart|start|finish|memori[sz]e|work on|test me on|do|on|know|like|love|is|not|end of|start of|beginning of|middle of|half of|half|rest of|page of|part of) (the|this|that|whole|same),? (?:${LIKESURAH})\\b(?! *(?:[A-Z]|al\\b|an\\b|ar\\b|as\\b|at\\b))`, 'g'), '$1 $2 surah'],
  [new RegExp(`\\b(the (?:right|wrong|next|previous|whole|same)),? (?:${LIKESURAH}|error)(?=\\W*(?:again|please|then|now)?\\W*$)`, 'gi'), '$1 surah'], [/^(\W*)(next|previous),? (?:error|sarah?|ser+ah?|sewer|server)(?=\W*$)/i, '$1$2 surah'], [/\b(change|switch)(?: the)?,? "?(?:sir|sarah?|ser+ah?|sirr?ah?|sewer|server)"?(?=\W*$)/gi, '$1 surah'],
  [/\bnot (?:this|the|that),? (?:sir|sirr?ah?|sarah?)[,.]? go back/i, 'not this surah go back'], [/\bhow long is (?:the|this) (?:cell|sarah?)(?=\W*$)/i, 'how long is this surah'], [/\bthe right sale(?=\W*$)/i, 'the right surah'], [/\b(?:read|recite) the sire to me\b/i, 'read the surah to me'], [/\b(?:we (?:peeped|beat)|repeat) the (?:sir|sire|sara|sarah|serra)(?=\W*$)/i, 'repeat the surah'], [/\bthat'?s the wrongs? error\b/i, 'that is the wrong surah'], [/\bread the (?:serotomy|ser to me)\b/i, 'read the surah to me'], [/\bof viscera\b/i, 'of the surah'], [/\bdo this (?:error|our) again\b/i, 'do the surah again'],
  [/\b((?:sura?h?|sir|sarah?|sera),? [a-z][a-z' -]{2,20}?),? (?:i|eye|ire|iya|ayer) (?=\d{1,3}(?: please)?\W*$)/i, (m, a) => nameIn(a.replace(/^\w+,? /, ''), true) ? a + ' ayah ' : m], [/\b(?:mu|muir|meal|moa|mua)[ -]?w\w+(?: a)? ?\w*tain\b/i, 'muawwidhatayn'], [/^(\W*(?:just|only),? the (?:first|last|next)) (?:sigh|sire|ayer|iyer|i|eye|ear|air)(?=(?: please)?\W*$)/i, '$1 ayah'], [/^\W*seraph,? (?=(?:\d|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|a hundred)\b))/i, 'surah '], [/\b(first|whole|next) (?:eyes?|layer|tile|tire|ire|eyre|liar|lyre|wire|die)(?=\W*$)/gi, '$1 ayah'], [/^(\W*(?:go to|open)) service (?=\d{1,3}\W*$)/i, '$1 surah '], [/\b((?:first|last) (?:page|half|part|ayahs?|verse) of (?:the|this)) (?:cell|sir|sora|sore|sewer|ser)(?=\W*$)/i, '$1 surah'], [/^\W*that'?s changed?,? s(?:ir|ur|ura)(?=\W*$)/i, "let's change surah"], [/^\W*so,? (?=(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](?:one|two|three|four|six|seven|eight|nine)\W*$)/i, 'surah '], [/\bwhat'?s a whole ayah\b/i, "what's the whole ayah"], [/^(\W*(?:can you |please )?)(?:dest|tis|tess|desk) me (?=(?:on|from|in)\b)/i, '$1test me '], [/^\W*(?:ko|go|co) ?ba(?:c|ck|k) wan ?(?:ai|eye|i)\W*$/i, 'go back one ayah'], [/^\W*the (?:sur|ser|sir)\W*$/i, 'the surah'], [/^(\W*(?:please |can you |just )?)(?:red|rid|rate) (?:the )?(?:eye|ire|iya) (?=for me)/i, '$1read the ayah '], [/^\W*(?:down|turned) off the (?:beat|beep)(?=\W*$)/i, 'turn off the beep'], [new RegExp(`^(\\W*from) (?:i|eye|ire|our),? (?=(?:${NUMBER}) (?:to|till|until) (?:${NUMBER})\\W*$)`, 'i'), '$1 ayah '], [/^(\W*(?:go to|open|start)) his (?:sexy|(?=(?:\d{1,2}|(?:twen|thir|for|fif|six)ty(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?)\W*$))/i, (m, a) => a + ' hizb ' + (/sexy/i.test(m) ? 'sixty' : '')], [/\bread the eye of for me\b/i, 'read the ayah for me'], [/\b(skip|repeat|read|memori[sz]e) (?:the|a) sigh\b/gi, '$1 this ayah'], [/\bback (?:to|two|too) (?:your|two|too|to)? ?(?:eyes|ires|hours|ours)(?=\W*$)/i, 'back two ayahs'],
  [new RegExp(`^\\W*((?:go to |open |start |do |let's do )?)(?:so,? (?:are|or|r)|so,? a(?= (?!\\d?[05]\\b|12\\b)\\d{2,3}\\b)|so we'?re|sir (?:r\\.?|a)|${LIKESURAH}|serve|sar),? ?(${NUMBER})\\b(?=(?:,? ?(?:i|eye|ire|ayah?) ?${NUMBER})?(?: please)?\\W*$)`, 'i'), '$1surah $2'],
  [new RegExp(`\\b(surah ${NUMBER}),? ?(?:i|eye|ire) ?(${NUMBER})(?=\\W*$)`, 'i'), '$1 ayah $2'], [new RegExp(`^\\W*(?:kota i|koda i|kodai|kotai|cotai|codai|go die|go to i|code i|co die),? ?(?:a )?(${NUMBER})(?=\\W*$)`, 'i'), 'go to ayah $1'],
  // "don't go to Yā-Sīn, go to al-Mulk", "al-Kahf is too long, go to al-Mulk": only what he asks for is read
  [/^\W*(?:please )?(?:no,? )?(?:(?:don'?t|do not|stop) (?:go(?:ing)?(?: back)? to|read|do|open|start|test me on) |i don'?t (?:want(?: to (?:go to|read|do|open))?|know) (?=(?:surah?|al|an|ar|as|at|ya)\b)|i(?:'?ve| have)? (?:just )?(?:finished|done) (?=(?:surah?|al|an|ar|as|at|ya)\b)|(?=[\w' -]+ (?:is|was) (?:(?:too|so|very|really) )?(?:long|hard|short|difficult|easy)\b))[\w' -]{3,40}[,.] *(?:so |just |and |but |can we |can you |let'?s )*(?=(?:go to|open|do|i want(?: to (?:go to|read|do|open))?) (?:surah?|al|an|ar|as|at|ya)\b)/i, ''],
  [/^\W*(?:no,? )?(?:sorry|sir),? (?:i (?:meant|said) )?(?=(?:surah?|chapter)\b)/i, ''], [new RegExp(`^\\W*(?:no,? )?sorry,? (?=${NUMBER}(?: please)?\\W*$)`, 'i'), 'surah '],
  [/\bjump ahead to (?=(?:the )?(?:ayah?|aya|verse|page|surah?|juz)\b)/i, 'jump to '],
  // 2 January, 05:13: what 48 requests in three voices came out as
  [new RegExp(`^\\W*(?:${LIKESURAH}|so(?:,? a)?(?= (?:\\d{2,3}|(?:${TENS})|${TEENS})\\b)),? (${NUMBER}),?(?= (?:the )?(?:first|last|second) (?:page|half|${NUMBER},? (?:ayahs?|eyes?|irs|ires?|verses))\\W*$)`, 'i'), 'surah $1'],
  [new RegExp(`\\b(?:${LIKESURAH}|surah?|seraph),? (${NUMBER}),? (?:from|for),? (?:i|eye|ire|my|iif|i'?m)[ -]?(${NUMBER}) to (?=(?:${NUMBER})\\W*$)`, 'i'), 'surah $1 from ayah $2 to '],
  [new RegExp(`\\b((?:half|third|quarter|page|end|middle|start|beginning|rest|ayahs?|verses?) of),? (?:${LIKESURAH}|seraph|star) (?=(?:${NUMBER})\\W*$)`, 'i'), '$1 surah '],
  [new RegExp(`\\b(how (?:long|many pages) is|is this|test me on|(?:read|recite)s?,?),? (?:${LIKESURAH}|sur|surf|surfer|serif) (${NUMBER})(?=(?: to me)?(?: please)?\\W*$)`, 'i'), '$1 surah $2'],
  [new RegExp(`\\b((?:first|last) (?:${UNITS}|ten|twenty|\\d{1,2})),? (?:eyes?|irs|ires?)(?=\\W*$)`, 'i'), '$1 ayahs'],
  [/^(\W*(?:(?:i want|can i have|let'?s do|go to|open|do|try|choose|pick|give me) )?(?:another|a different)) (?:sarah?|sirr?ah?|ser+ah?|server)(?=(?: please)?\W*$)/i, '$1 surah'],
  [/^(\W*(?:swap|switch|change)) rolls(?=(?: please)?\W*$)/i, '$1 roles'], [/^(\W*i'?ll start) a new follow(?=\W*$)/i, '$1 and you follow'],
  [new RegExp(`^(\\W*)(?:we )?repeat (?:this error|the (?:sera|serra|sarah?|sir)) (?=(?:${NUMBER}) times(?: please)?\\W*$)`, 'i'), '$1repeat the surah '], [/^(\W*one more) (?:eye|ire)(?=(?: please)?\W*$)/i, '$1 ayah'],
  [/\b((?:go|back|take me) (?:back )?to the (?:start|beginning|end) of the) (?:jaws|jizz|gist|jews)(?=\W*$)/i, '$1 juz'],
  [/\bal[- ]?(?:buquerq?u?e?|bacher|bacar|backer|bakr)\b/gi, 'al-Baqarah'], [/\bal[- ]?(?:morgue|mogue)\b/gi, 'al-Mulk'],
  [/\b(the last) (?:eye|ire) of (?=al\b|an\b|a[a-z][- ]|surah? )/i, '$1 ayah of '], [new RegExp(`\\b(al-(?:Baqarah|Mulk)),? (?:i|eye|ire)[,.]? (?:a )?(?=(?:${NUMBER})\\W*$)`, 'i'), '$1 ayah '],
  [new RegExp(`^(\\W*(?:read|recite|repeat)),? (?:i a|ios|i as|ire|eye) (?=${NUMBER}(?: to ${NUMBER})?(?: to me)?(?: please)?\\W*$)`, 'i'), (m, a) => a + (/ to \S+ to me|(?:ios|i as)/i.test(m) ? ' ayahs ' : ' ayah ')],
  [/^\W*(?:ser+a?|sir|sar+a)[- ]?(?:fo(?:u)?r|ifor)\W*$/i, 'surah 4'], [/^\W*(?:ser+ah?|sar+ah?),? (?:too|to)\W*$|^\W*s[ae]r+a(?:to|tou|too)\W*$/i, 'surah 2'],
  [/\b(turn|put|switch) the beat\b/gi, '$1 the beep'], [/\b((?:turn|switch) off the|(?:turn|switch) the) (?:beat|bee|beet)(?= (?:on|off|back)|\W*$)/gi, '$1 beep'], [/\b(?:i told|ietal|i at all|i a tall|i tell|ayah? tall?|aya tul) ?(?:curs\w+|kurs\w+|cours\w+|kasi|cursy)\b/i, 'ayatul kursi'], [/^(\W*)tess me\b/i, '$1test me'], [/\b(i keep forgetting),? the (?:sigh|sire)(?=\W*$)/i, '$1 this ayah'], [/^(\W*(?:go )?back) to pages(?=\W*$)/i, '$1 two pages'], [/^(\W*one more),? (?:sir|sarah?)(?=(?: please)?\W*$)/i, '$1 surah'], [/^\W*(?:utan|you-tan|it'?s all go)\W*$/i, 'your turn'], [/^(\W*)curry on\b/i, '$1carry on'], [/^\W*just lesson\W*$/i, 'just listen'],
];
// A time of day or a word about home after a request is no part of it: "let's do Yusuf before dinner", "can we do Al-Mulk, I've got homework"
const ASIDE = /,? (?:(?:before|after) (?:(?:i|we) (?:have |eat |go to )?)?(?:dinner|lunch|breakfast|supper|tea|school|work|bed|homework)(?: time)?|(?:because )?(?:i'?ve|i have|we'?ve|we have) (?:got )?(?:some |my |to do )?(?:homework|dinner|lunch)(?: to do)?)(?=(?: please)?\W*$)/i;
// "Sir 36i20", "surah 18i10": sūrah and āyah run together
const JOINED = /^(\W*(?:(?:go to|open|start|do|let'?s do|take me to) )?)(?:sir|ser|sura|surah|suratu?|sarah?|sera|soda|server|sewer)[ ,.]*(\d{1,3}) ?i ?[- ]?(\d{1,3})(?=(?: please)?\W*$)/i;
// a boy called Yusuf, sent to the shop: only where it is plainly about the house, and nothing in it is about reading
const CALLED = /^\W*(?:(?:hey|oi|no|yo) )?(?:yus+[ue]f|yunus|ibr[ao]him|maryam|mariam|muham+[ae]d|moham+[ae]d|luqman|lukman|hud|nuh|taha)\W+(?:can you |please |you )?(?:(?:go|come|get|put|bring|give|pass|leave)\b.*\b(?:shops?|car|kitchen|door|toilet|bathroom|sleep|bed|bedroom|room|school|shoes|coat|jacket|socks|keys?|phone|charger|bag|table|plates?|food|tea|coffee|water|milk|bread|home|outside|upstairs|downstairs|park|garden|bin|rubbish)\b|come here\b|stop (?:it|that)\W*$|where are you\b|are you (?:coming|ready|okay)\b|have you eaten\b|sit down\b|hurry up\b)/i;
const READING = /\b(?:ayah?s?|ayat|aya|verses?|pages?|half|juz|s[uo]o?rah?s?|words?|meaning|beginning|start|top|end|middle|read|recite|revise|test|beep|again|number|part|about|from|story|\d+)\b/i;
// "just read the first page", and nothing else said
const FIRSTPAGE = /^\W*(?:(?:ok|okay|so|now|please|just|can we|can you|let'?s|i want to|only) )*(?:read|recite|revise|do|go to|start (?:from|with|at)) the first page(?: (?:please|now|then))*\W*$/i;
const DONEPAGE = /^\W*i(?:['’]ve| have)? (?:already|just) (?:read|did|done|finished) the (?:first|last) page\s*[,.]\s*(?=\w)/i;      // a remark, and then a request: only the request is read
const aside = (said) => { said = said.replace(DONEPAGE, ''); const t = said.replace(/[’]/g, "'"); if ((CALLED.test(t) && !READING.test(t)) || /\bi(?:'ve| have)? (?:already|just) (?:read|did|done|finished) the (?:first|last) page\W*$/i.test(t)) return ''; const j = JOINED.exec(t); if (j && +j[2] > 0 && +j[2] < 115) return `${j[1]}surah ${+j[2]} ayah ${+j[3]}`;
  if (REQUEST.test(t) && ASIDE.test(t)) { const rest = t.replace(ASIDE, ''); if (requested(rest) || /\b(?:surah|juz) \w/i.test(rest)) said = rest; }      // only where a sūrah is named for certain in what is left
  return said.replace(/\b(go to|open) 0(\d\d)(?=\W*$)/i, '$1 surah $2'); };
// Whole requests with a sūrah's number or a well-known name, as the small ear writes them in ten made voices (2 January, 07:00): "So 36 for my 5 to 10",
// "Open, sir, sixty seven", "Go to yes and I have five". The whole sentence has to be one of these, so that "so" and "sir" in ordinary talk mean nothing.
const S1 = '(?:sarah?|sera|serra|serro|sero|serr?|sirr?ah?|sir|surr?ah?|surrey|sur|sore?a?|serve|server|seraph|sar|syrah?|star|surah?)', SO = `(?:${S1}(?: a| are)?|so(?: a| are| or)?|are a|size|our)`, AY1 = '(?:ayah?|eye|ire|i at|i|r|at|a)', OF1 = '(?:i is|i as|ayahs?|from|for)(?: (?:ayah?|my|i|eye|ire|iowa|a|iif))?';
const SO2 = SO.replace('|size|our', '');
const FRAMES = [
  [`(go to |open |do |read |play |start |starts? |stats |stots )?${SO2} N`, (m, n) => (m[1] || !/^(?:so|star|are)\b/.test(m[0])) && `${/^st/.test(m[1] || '') ? 'start ' : m[1] || ''}surah ${n[0]}`], [`(?:starts her|stotzer|start her) N`, (m, n) => `start surah ${n[0]}`],
  [`(go to |open )?${SO2} N ${AY1} N`, (m, n) => (m[1] || !/# (?:at|a|r) #/.test(m[0])) && `${m[1] || ''}surah ${n[0]} ayah ${n[1]}`], [`(go to |open |test me on )?${SO2} N ${OF1} N to N`, (m, n) => `${m[1] || ''}surah ${n[0]} from ayah ${n[1]} to ${n[2]}`],
  [`${SO} N (?:the )?((?:first|last|second) (?:page|half))`, (m, n) => `surah ${n[0]} ${m[1]}`], [`((?:the )?(?:first|last|second) (?:page|half)) of ${SO} N`, (m, n) => `${m[1]} of surah ${n[0]}`], [`go to N (?:i|r) N`, (m, n) => n[0] < 115 && `go to surah ${n[0]} ayah ${n[1]}`], [`the last (?:i|eye|ire|ayah|layer) (?:of )?(?:sir is|${SO}) N`, (m, n) => `the last ayah of surah ${n[0]}`],
  [`(test me on|take turns from|how long is) ${SO} N`, (m, n) => `${m[1]} surah ${n[0]}`], [`reads? (?:are|${SO}) N to me`, (m, n) => `read surah ${n[0]} to me`],
  [`(?:go to |kota |kuta?l? |open )(?:al ?|el ?|a|our |)m[ou]l? ?(?:k|g|c)(?:a?io?|ay|a|uy)?(?: (?:i|at|ayah))? N`, (m, n) => `go to surah mulk ayah ${n[0]}`], [`go (?:to )?(?:yes|s|ts) and i(?: have| of)? N`, (m, n) => `go to surah yasin ayah ${n[0]}`],
  [`(?:(?:go to|open) (?:${S1} |their )?|codicera |codicereus )(?:(?:use|ease|series) )?of (?:i|ire|eye) N`, (m, n) => `go to surah yusuf ayah ${n[0]}`], [`(?:go to|open) (?:${S1}|surer|saru) (?:us[a-z]*f[a-z]*|use of(?: i)?) N`, (m, n) => `go to surah yusuf ayah ${n[0]}`], [`(?:${S1} )?(?:i'll |al ?)ca(?:f|lf|ff)(?:y|ia|aya)?(?: (?:i|eye|ire)(?: a)?)? N`, (m, n) => `surah kahf ayah ${n[0]}`],
  [`i'll (?:(?:cough|caffer|caf|calf)(?: from| for)? (?:my|i)|come from i) N to N`, (m, n) => `surah kahf from ayah ${n[0]} to ${n[1]}`], [`i'll (?:cough|caffer|caf|calf)(?: from| for)? (?:my|i) tent(?: to| at)? N`, (m, n) => n[0] > 10 && `surah kahf from ayah 10 to ${n[0]}`], [`((?:read )?the last) (?:(?:eye|ire|i|ayah) of (?:our |al ?)?(?:amok|monk|mock?|mul[kc]|morgue|mark|milk|malk)|ir[ao]v?a?l? ?m[ou]l[kc])`, (m) => `${m[1]} ayah of surah mulk`],
].map(([r, f]) => [new RegExp(`^(?:please |can you )?${r.replace(/ N\b/g, ' ~').replace(/~/g, '#')}(?: please)?$`), f]);
const wholly = (said) => {
  if (/\b(?:can|could|will) you\b.*\b(?:surah?|chapter)\b/i.test(said)) return said;      // plainly heard: "can you read Sūrah 36" asks to be read to, and "read Sūrah 36" does not
  const words = said.toLowerCase().replace(/[’]/g, "'").replace(/\b0(\d\d)(?!\d)/g, 'surah $1').replace(/\b(\d{1,3}):(\d{1,3}) ?(?:-|to) ?(\d{1,3})(?=\W*$)/, '$1 from ayah $2 to $3').replace(/(\d)[:.](?= |$)/g, '$1 ').replace(/[,.!?"“”:-]+/g, ' ').replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2').replace(/\s+/g, ' ').trim().replace(new RegExp(`\\b(ayah?|i|eye|ire) (one|two) ((?:${TENS})(?: (?:${UNITS}))?)$`), (m, a, h, x) => `${a} ${(h === 'one' ? 100 : 200) + said2(x)}`); if (words.length > 80 || !/\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|\w+ty|hundred|last)\b/.test(words)) return said;
  const n = [], t = words.replace(new RegExp(`\\b${NUMBER}(?![a-z\\d])(?! hundred)`, 'g'), (x) => { n.push(said2(x)); return '#'; });
  for (const [r, f] of FRAMES) { const m = r.exec(t); if (m && (!n.length || n[0] > 0) && !(/surah #|of surah \d/.test(t) && n[0] > 114)) { const got = f(m, n); if (got) return got; } }
  return said;
};
const righted = (said) => { const t = numbered(SLIPS.reduce((t, [r, to]) => t.replace(r, to), aside(wholly(said)))); return MOMENT.test(t) && !PAUSING.test(t.replace(/[’]/g, "'").replace(/[,.!?]+/g, ' ').replace(/\s+/g, ' ').trim()) ? t.replace(MOMENT, '') : t; };
// "just a second, what was that word?": the request is what follows, and "just a second" is never the second juz
const MOMENT = /^\W*(?:(?:wait|no|oh|hang on|hold on|just|okay|ok|sorry|give me)\W+)*(?:(?:a|one|1) (?:second|sec|minute|min|moment)|never ?mind|forget (?:it|that))\b(?:\W+(?:bro|man|zayd)\b)?[\s,.!?]+(?=\w)/i;
const COUNT = new RegExp(`\\b(surah?|sura) (?:number |no\\.? )?((?:(?:a|one) hundred(?: and)? )?(?:(?:${TENS})(?:[ -](?:${UNITS}))?|${TEENS}|${UNITS})|(?:a|one) hundred)\\b(?![ -](?:${UNITS})\\b(?! (?:to|from)\\b))(?! hundred\\b)(?! (?:more|times?|ayahs|ayat|verses|of|by|and|or)\\b)`, 'i');
const numbered = (said) => said.replace(COUNT, (x, a, b) => { const n = numberIn(b.toLowerCase().replace(/^a /, 'one ').split(/[ -]/)); return n && n < 115 ? `${a} ${n}` : x; });
export const byCount = (said) => { const m = /^\W*(?:(?:okay|ok|go to|open|start|do|let'?s do) )*surah (\d{1,3})\b(?! ?(?:more|times?|ayahs|ayat|verses|minutes?|seconds?|pages?|juz))/i.exec(righted(said)); return m && +m[1] > 0 && +m[1] < 115 ? +m[1] : null; };
// "read that", "one ayah please", "the second half": nothing in it is a name, though it sounds a little like one
const COUNTS = new RegExp(`^(?:${UNITS}|${TEENS}|${TENS}|third|\\d+)$`);
const pointed = (said) => { const w = plain(said).split(' ').filter((x) => !COUNTS.test(x)); if (/\bsura/i.test(said) || !everyday(w.join(' ') || 'a') || said.split(' ').length < 2) return false; const rest = plain(said).replace(/^(?:(?:ok|okay|so|and|now|please|can you|can we|lets|let me|i want to) )*(?:(?:read|play|go|skip|take me|start|do|listen|back|from|to|say|repeat|open|give me) )+/, ''); return /\b(?:that|it|this|them|there|here|half|middle|ayahs?|ayat|verses?|words?|lines?|pages?|part|end|ending|beginning|start)\b/.test(rest) };
const COUNTED = /\b(?:just|june|only) (?:(?:the|us|about|another) )*(?:one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|last|\d+|[a-z]+teen|twenty)(?: [a-z]+)? ?(?:more|minutes?|miles?|words?|ayahs?|ayat|verses?|lines?|pages?|times?|parts?|bits?|left|percent|mistakes?|slips?|days?|people|surahs?|of)\b|^\W*(?:just (?:the one|us \w+)|june \w+)\W*$/i;
const PRAYER = /\bpray(?:ed|ing)?\b(?!.*\bsura)/i, ANOTHERDAY = /\b(?:on|next|this|every|until|till) (?:mon|tues|wednes|thurs|fri|satur|sun)days?\b|\btomorrow\b/i;
// "Sir, you dropped your wallet", "let's do lunch tomorrow": talk to somebody else, unless the word for sūrah is plainly there
const OUTSIDE = /\b(?:shops?|wallet|lunch|dinner|breakfast|supper|pancakes?|syrup|(?:the|some|your|my|of) (?:food|tea|coffee|water)|petrol|parking|homework|(?:your|his|her|their) room|(?:the|whole) menu|road signs?|(?:open|close|shut|lock|get|at) the (?:front |back |car )?door)\b(?!.*\b(?:test|read|recite|revise|go to|surah?|ayah?|juz|page)\b)|^\W*sure,? (?:that|thats|that.s|no|yes|go|why)\b/i;
// "sure, go to Al-Kahf", "let's do Yusuf, I have to recite it tomorrow": a request, and a sūrah's own name in it letter for letter
const REQUEST = /\b(?:go to|go back to|let'?s (?:do|read|revise|recite|start|go over)|start(?: with)?|open|can we (?:do|read|revise)|^\W*sure\b)/i, HABIT = /\b(?:usually|always|sometimes)\b/i;
function requested(said) {
  if (!REQUEST.test(said) || HABIT.test(said)) return 0; const bare = (x) => plain(x.replace(/[ʿʾʼ‘’'`]/g, '')).replace(/ /g, '').replace(/^(?:al|an|ar|as|ash|at|ad|adh|az)(?=.{4})/, '').replace(/h$/, '');
  const w = plain(said.replace(/[ʿʾʼ‘’'`]/g, '')).split(' '), own = surahNames.map(([n, l]) => [n, l.filter((x) => !/^the /i.test(x)).map(bare)]);
  for (let k = 3; k > 0; k--) for (let i = 0; i + k <= w.length; i++) { const t = bare(w.slice(i, i + k).join(' ')); if (t.length < 4 || (k === 1 && ORDINARY.has(w[i]))) continue; const hit = own.find(([, l]) => l.includes(t)); if (hit) return hit[0]; }
  return 0;
}
const outside = (said) => OUTSIDE.test(said) && !requested(said) && !/\bs[uo]o?rah?s?\b/i.test(said);
// "go to the middle of the surah", "this surah is hard": the word is there and no name with it
export function nameless(said) {
  if (outside(said)) return true;
  const t = steady(plain(misheard(righted(said)))), m = /^(.*?)\b(?:the |this |that |same |whole |next |my )*surahs?\b ?(.*)$/.exec(t); if (/^(?:the|this|that|my) surah$/.test(t)) return true; if (!m || t.split(' ').length < 3 || !everyday(t)) return false;
  if (/^(?:and|an|all|are|a|as|at|or|i|in) /.test(m[2]) && !/\b(?:the|this|that|same|whole|next|my) surahs? /.test(t)) return false;      // "go to Sarah and ask" is An-Nās half heard
  return !m[2] || TRAILS.test(m[2]) || /\b(?:this|that) (?:same |whole )?surah\b/.test(t);
}
// what is left when no sūrah was named after all
function unnamed(said, r) {
  const c = r && r.command; if (!c) return r; const none = { command: null, talk: null }, t = said.replace(/[’]/g, "'");
  if (c.name === 'juz' && !/\bju[zs]\b|\bjooz\b|\bjews?\b/i.test(t) && COUNTED.test(t)) return /\bmore(?: please)?\W*$/i.test(t) ? { ...r, command: { name: 'more' } } : none;
  if (c.name === 'juz' && (c.juz === 4 || c.juz === 2) && /\bju[zs]\w* (?:for (?:me|us|now|today)|to (?:me|us))\b/i.test(t)) return none;
  const many = c.portion && c.portion.surah; if (!c.surah && !many) return r; if (c.surah && requested(t) === c.surah) return r; if (c.name === 'goto' && !/\bsura/i.test(t) && PRAYER.test(t)) return none; if (c.name === 'goto' && ANOTHERDAY.test(t) && /\bi(?:'?ll| will|'?m| have| usually| always| read)\b/i.test(t)) return none;
  if (!nameless(t) && !pointed(t)) return r; if (c.name === 'goto' && /\bsame ayah?\b/i.test(t)) return { ...r, command: { name: 'ayah' } }; if (c.name === 'goto' && /\bnext sura/i.test(t)) return { ...r, command: { name: 'nextsurah' } }; const d = { ...c }; delete d.surah; if (d.of === 'surah') delete d.of;
  if (d.portion) { d.portion = { ...d.portion }; delete d.portion.surah; return { ...r, command: d }; } return ['page', 'test', 'turns', 'recite', 'fact'].includes(d.name) ? { ...r, command: d } : none;
}
// how many words he is given when he is stuck
function givesOf(said) {
  const t = said.replace(/[’]/g, "'"); if (t.split(/\s+/).length > 20 || !/\b(?:when|whenever|if|each time|every time|from now on|at a time|always)\b/i.test(t)) return '';
  if (/\b(?:give|tell|read|say)\b.{0,12}\b(?:just |only )?(?:one|a single|1) word\b/i.test(t)) return 'giveone'; if (/\b(?:give|tell|read|say)\b.{0,12}\b(?:a few|a couple(?: of)?|two or three|three|two|2|3) words\b/i.test(t)) return 'givefew';
  return /\b(?:give|tell|read|say)\b.{0,12}\b(?:more|a lot of|loads of|five|six|5|6|lots of) words\b|\b(?:give|read|tell) me (?:more|a longer|a long) ?(?:bit|phrase|part)?\b.{0,8}\b(?:when|if|each|every)\b/i.test(t) ? 'givelong' : '';
}
export function understand(said) { if (idle(said)) return { command: null, talk: null };
  if (/\bz(?:ay|ai|ei)e?d\b/i.test(said) && !/\b(?:name|call)/i.test(said)) { const t = said.replace(/[,\s]*\bz(?:ay|ai|ei)e?d\b/gi, ' ').trim(); if (/[a-z]{2}/i.test(t)) said = t; }      // its own name, which sounds like Sūrah Ṣād
  if (whose(said) || explains(said)) return { command: null, talk: null };
  { const w = whichOf(said); if (w) return { command: { name: 'which', of: w }, talk: null }; }
  if (readMine(said, false)) return { command: { name: 'whole', mine: true }, talk: null };
  { const g = givesOf(said); if (g) return { command: { name: 'way', way: g }, talk: null }; }
  if (/^\W*(?:(?:no|nah|it'?s (?:okay|ok|fine|alright)|bro|zayd|okay|ok|oh)\W+)*(?:don['’]?t worry|no worries|never mind|it'?s (?:okay|fine|alright))(?:\W+(?:about (?:it|that)|bro|zayd|man))*\W*$/i.test(said)) return { command: null, talk: null };
  if (/\bi(?:['’]?(?:ve|d)| have| had)? (?:just |already )+(?:read|recited?|did|done|finished|said) (?:my|mine)\b(?: (?:ayah?|aya|ayat|verse|one|part|turn|earlier))?\W*$/i.test(said)) return { command: null, talk: null };
  if (WENT.test(said) && !/\b(?:go|take me|get|bring me) back\b|\b(?:open|go to|do)\b(?! like)/i.test(said)) return { command: { name: 'return' }, talk: null };
  if (FIRSTPAGE.test(said.replace(/[’]/g, "'"))) return { command: { name: 'page', which: 'first' }, talk: null };
  const w = wished(said = inWords(righted(said))); if (idle(said)) return { command: null, talk: null }; if (w) return { command: w, talk: null }; return unnamed(said, understood0(said));
}
function understood0(said) {
  const l = said.trim().split(/,\s*(?:(?:and|then|but) )?|\s+(?:and|then|but)\s+/i).filter((x) => /[a-z]/i.test(x)); if (l.length > 1 && l.length < 7 && said.split(/\s+/).length < 27) {
    const w = l.map((x) => wayOf(accents(x))), ways = [...new Set(w.filter((x) => x && x !== 'recording' && x !== 'hafs'))], rest = l.filter((x, i) => !w[i]).join(' and ');
    if (ways.length && rest) { const r = understand1(rest), c = r.command; if (c && ['goto', 'juz', 'portion', 'page', 'test', 'turns', 'solid', 'read', 'nextsurah', 'prevsurah', 'surah'].includes(c.name) && !(ways[0] === 'quiet' && ways.length === 1 && ['goto', 'juz', 'portion'].includes(c.name))) return { ...r, command: { ...c, ways } }; }
    if (l.length === 2 && !/\b(?:and|then|but)\b/i.test(said)) { const c = understand1(l[1]).command; if (c && SET.has(c.name)) return understand1(l.join(' and ')); }
  }
  const r = understand1(said), c = r.command, n = c && ['test', 'turns'].includes(c.name) && (c.of === 'surah' || (c.name === 'turns' && !c.of)) && !c.surah && !c.portion ? surahNumber(said) : 0; return n ? { ...r, command: { ...c, of: 'surah', surah: n } } : r;
}
// a choice between two things, or where to eat; a reciter somebody heard: said to the others in the car
export const GOESON = /^(?:(?:no|okay|ok|and|now|so) )*(?:ill|im going to|im gonna|let me|i want to|i will) (?:just )?(?:(?:keep|carry on|continue) (?:reading|reciting|going)|(?:read|recite|start)(?: (?:now|myself|by myself|from here))?)(?: (?:now|then|please|on))*$/;      // about to recite: whatever was asked before is over
export const BETWEEN = /\b(?:pick|choose|decide)\b(?!.*\b(?:sura\w*|juz|ayahs?|something|short|long|easy)\b).*\b(?:left or right|\w+ or (?:the )?\w+(?=\W*$)|(?:where|what) (?:we|to) (?:\w+ )?(?:eat|go|park|wear|get|order|have|watch|buy))\b|\b(?:did|have|has|were) (?:you|they|he|she|anyone) (?:ever )?(?:hear|heard|listen(?:ed|ing)? to|see|seen|met|meet)\b.*\b(?:sudais|minshaw\w|hus+ar\w|af+as\w|shura\wm|nufa\ws|basit)\b|^\W*(?:no,? )?you'?re wrong,? (?:it'?s|its|that'?s) (?:the|on|at|down|over)\b/i;
function understand1(said) {
  said = accents(said);
  { const t = plain(said); if (/\b(?:reciter|sheikh|qari|voice)\b/.test(t) && /\bi (?:said|meant|want|wanted)\b/.test(t) && /\b(?:ahme?a?d|nufa\w*|minshaw\w|hus+ar\w|af+as\w|sudais|shura\wm|basit|shatr\w|rifa\w*|tablaw\w)\b/.test(t)) return { command: { name: 'reciter' }, talk: null }; }
  if (/\b(?:slow|ages|forever|long)\b.{0,8}\bto (?:answer|reply|respond)\b/i.test(said)) return { command: null, talk: null };      // about its answers, not the reciter
  if (BETWEEN.test(said)) return { command: null, talk: null };
  { const w = wayOf(said); if (w) { const g = w === 'quiet' ? heeded(said).command : null; return { command: { name: 'way', way: w, ...(g && ['goto', 'juz', 'portion'].includes(g.name) ? { then: g } : {}) }, talk: null }; } }
  if (/\b(?:give me|what'?s|what is|tell me) (?:a |my |the )?(?:score|mark|marks|rating|grade)\b|\b(?:mark|rate|grade) me\b|\bout of ten\b/i.test(said)) return { command: { name: 'score' }, talk: null };
  if (MYFAULT.test(said)) return { command: null, talk: null };
  { const m = /\b(?:change|switch|use|put|do you have|have you got|can i have|play|get|i want|give me|make) .{0,24}\b(?:sudais\w*|af[a]s[iy]|alafasy|mis?hary|mas+er[iy]|mi?s+h?ar[iy]|su[ -]days|minsh\w+|abdul ?bas\w+|shuraim|shuraym|shat[ri]+|hus[sa]*r[iy]|rifa'?i|tabl\w+)\b/i.test(said); if (m && !/\bsurah?\b/i.test(said)) return { command: { name: 'reciter' }, talk: null }; }
  if (/^\W*(?:(?:no|nah|ok|okay|um|ah|sorry|bro|honestly|right) )*i give up\W*$/i.test(said)) return { command: { name: 'whole' }, talk: null };
  if (/\bwhy (?:would|are|did|have) (?:we|you|i) .{0,14}\b(?:read\w*|open\w*|go(?:ne|ing)?|went|do(?:ing)?|on|in) (?:to |at )?(?:sura|juz)/i.test(said)) return { command: { name: 'return' }, talk: null };      // it opened what nobody asked for
  { const x = plainly(said); if (x !== undefined) return { command: x, talk: null }; }
  if (/\b(?:enough|no more) (?:questions?|testing|tests?)\b/i.test(said)) return { command: { name: 'free' }, talk: null };
  if (/\bhow many (?:did|have) i (?:get|got|gotten) (?:right|correct|wrong)\b/i.test(said)) return { command: { name: 'score' }, talk: null };
  if (/\b(?:skip|next|another) .{0,8}\bquestions?\b/i.test(said)) return { command: null, talk: null };
  { const n = onward(said); if (n) return { command: { name: 'back', n: -n }, talk: null }; }
  if (/\bi (?:always |keep |kept )+(?:forget(?:ting)?|mess(?:ing)? up|get(?:ting)?|slip(?:ping)?(?: up)?)(?: (?:on|in|at))? (?:(?:this|that) (?:ayah?|aya|verse|ire|one)|the s?ire)\b/i.test(said)) return { command: { name: 'solid' }, talk: null };
  if (/^\W*(?:from )?here (?:to|till|until) the end\b/i.test(said)) return { command: null, talk: null };
  { const p = exactly(said); if (p) return { command: p, talk: null }; }
  { const a = about(said); if (a) return { command: a, talk: null }; }
  { const s = solidly(said); if (s) return { command: s, talk: null }; }
  const r = heeded(said), c = r.command; if (c && c.name === 'goto' && !/\bsura/i.test(said) && /\b(?:two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|\d{1,2}) (?:ayahs|ayat|verses)(?: (?:please|now|today|then|only))*\W*$/i.test(said)) return { command: null, talk: null }; if (c && c.name === 'goto' && c.surah && !c.ayah && !/\bsura/i.test(said) && /\b(?:one|an|two|three|few|more|single) ayahs?\W*$/i.test(said)) return { command: null, talk: null }; if (c && c.name === 'where' && /\b(?:means?|meaning|translat\w+)\b/i.test(said)) return { command: null, talk: null }; if (c && c.name === 'solid' && /\bhow\b|\btrying to memori|\bmemori\w+ the (?:whole )?qu?r/i.test(said)) return { command: null, talk: r.talk || null }; if (!c || c.name !== 'goto' || !c.surah || c.ayah) return r;
  const m = /\b(?:from|at|on|starting) (?:the )?(?:ayah?|aya|verse) (?:number )?((?:twenty |thirty |forty |fifty |sixty |seventy |eighty |ninety |a hundred and )?[a-z0-9]+)\W*$/i.exec(undress(said)), n = m && numberIn(m[1].toLowerCase().split(' '), true); return n ? { ...r, command: { ...c, ayah: n } } : r;
}
// said to somebody else in the car, or down the phone, though a word of it sounds like a request
const NOTUS = /\b(?:engine|song|traffic|reverse|teacher|the line'?s|too close|than last time|turning|roundabout|motorway|junction|postcode|satnav|sat nav|traffic lights?|lane|petrol|parking|car park|seat ?belts?|cyclist|overtake|tyres?|windows?|homework|charger|dinner|lunch|breakfast|shopping|kids?)\b|\b(?:listen|talk|speak) to (?:your|my|his|her)\b|\bfree on \w+day\b|\b(?:both|all|two|three) of you\b|\bin your (?:book|bag|room|car|pocket)\b|\b(?:their|his|her|your|our) (?:brother|sister|auntie|uncle|mum|dad|house|number|phone|car|name|address|room|turn to drive)\b|\bturn (?:that|it|this) (?:down|up),? (?:i|we|please,? i)\b|\b(?:till|until|before) we (?:get|arrive|reach)\b|\bon the (?:list|menu|agenda|way home)\b|\bbreaking up\b|\b(?:signal|reception)(?:'?s| is) (?:bad|gone|weak|terrible)\b|\b(?:turn|switch|put) (?:it|that|this|them) (?:off|on)\b|\bturn(?:s|ed|ing)? up (?:at|late|early|for|on)\b|\b(?:of|in) the (?:report|book|letter|contract|file|document|paper|essay|film|movie|match|game)\b|\bpage (?:is|was) (?:missing|torn|blank|ripped)\b|\b(?:did you (?:hear|see|watch|like)|have you (?:heard|seen)) (?:his|her|their|the|that|my)\b|\b(?:we|they|he|she) (?:already )?(?:did|read|finished|recited|prayed|learnt|learned|had|heard) (?:the |a )?(?:first|second|sura|juz|half)|\bhelp me (?:carry|move|lift|find my|with (?:the|my|this) (?:bag|door|box|shopping|homework|car)|park|cook|clean|open)\b|\bremind (?:me|him|her|them) (?:at|to|about|on|when|in|later|tomorrow)\b|\bjust there, perfect\b|\bdoing (?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|\d0)\b|\b(?:behind|in front of) (?:you|us|me)\b|\b(?:hear|find) the (?:radio|music|telly|tv)\b|\bwhat did i (?:say|tell you) about\b|\b(?:on|at) the corner\b|\bbaby(?:'?s| is)\b|\bi'?ll (?:follow|call|ring|text|meet|see) (?:you|him|her|them)\b|\bgo(?:ing)? (?:round|around) again\b|\b(?:the )?next (?:song|track|train|bus|stop|exit|left|right|street|week|month|year|time|door)\b(?!.*\b(?:ayah|sura))/i;
// practice he can ask for by name: his weak spots, āyāt that look alike, what is due, how the week went
const WEAKLY = /\b(?:weak(?:er|est|ness\w*)?|struggl\w+|mess(?:ing|ed)? up|trip(?:ping)? (?:up|over)|(?:keep |always |usually )(?:getting|get|making|make|go|going) (?:\w+ )?(?:wrong|mistakes?)|(?:ones?|ayahs?|things?|places?|what) (?:that )?i (?:get|got|keep getting|always get) wrong|my mistakes)\b/i;
const ALIKE = /\blook ?-?alikes?\b|\bmu?o?tash[ae]?a?b[ih]+\w*|\bmutasha\w* ?b?i?hat\b|\b(?:similar|alike|confusing|same sounding) (?:ayahs?|ayat|ayas|verses?|ones|surahs?|places?)\b|\b(?:ayahs?|ayat|verses?|ones|places?) (?:that |which )?(?:(?:are|look|sound|seem) (?:very |so |really |all )?(?:alike|similar|the same)|(?:i|you|people) (?:always |often |keep )?(?:mix(?:ing)? up|confus\w+|get mixed up))/i;
function practice(said) {
  const t = said.replace(/[’']/g, "'"), n = t.split(/\s+/).length; if (n > 16) return null; const where = (c) => { const j = juzIn('do ' + t), g = /\bsura/i.test(t) ? askedIn(t) : ''; const s = g ? surahIn(g, true) : 0; return s ? { ...c, of: 'surah', surah: s } : j ? { ...c, of: 'juz', juz: j.juz || j } : c; };
  const act = /\b(?:test|quiz|ask|examine|try|drill|practi[sc]e|do|work on|go over|go through|revise|give me|start|play|some|please)\b/i.test(t);
  if (ALIKE.test(t) && (act || n < 5)) return where({ name: 'test', pick: 'alike', go: true });
  if (/\b(?:which|what)(?:'?s| is| are| am)?\b.{0,24}\b(?:juz|surah?|part|i)\b.{0,20}\b(weak|worst|strong|best|good)\w*|\bwhat(?:'?s| is| are) my (weak|worst|strong|best)\w*/i.test(t)) return { name: 'strength', which: /strong|best|good/i.test(t) ? 'strong' : 'weak' };
  if (/\b(?:which|what|where)\b.{0,20}\b(?:do i|am i|i|have i)\b.{0,12}\b(?:struggl\w+|weak\w*|worst|slip(?:ping)? (?:up )?(?:in|on|the )?|get(?:ting)? wrong (?:the )?most|make the most mistakes)\b/i.test(t)) return { name: 'strength', which: 'weak' };
  if (WEAKLY.test(t) && /\b(?:test|quiz|examine|ask) (?:me|us)\b/i.test(t)) return where({ name: 'test', pick: 'weak', go: true });
  if (WEAKLY.test(t) && act && !/\bdo(?:n'?t|es|ing)?\b.{0,12}\bknow\b/i.test(t) && !/\b(?:what|which|where|how|why|did|you)\b/i.test(t)) return { name: 'mistakes', saved: true };
  if (/\b(?:what(?:'?s| is| have| should| do| am)?)\b.{0,24}\b(?:due|(?:to |i )?(?:revise|do|read|recite|go over) today|(?:for )?today'?s (?:plan|revision)|my plan|on (?:the|my) plan)\b|^\W*today'?s (?:plan|revision)\W*$/i.test(t) && (/\b(?:due|plan)\b/i.test(t) || !asksWhat(said))) return { name: 'due' };
  if (/\b(?:this|my|last|the) week\b|\bweekly\b/i.test(t) && /\b(?:how|summary|report|recited|revised|progress|done|review|what have i)\b/i.test(t)) return { name: 'week' };
  if (/\b(?:repeat|loop|drill|keep (?:repeating|going over|doing)) (?:this|that) (?:ayah?|aya|verse|one)\b/i.test(t)) return { name: 'solid' };
  return null;
}
function heeded(said) {
  { const p = practice(abroad(said)); if (p) return { command: p, talk: null }; }
  { const t = undress(said); // "from the surah", "the whole surah": the one he is in, not Surah Ash-Sharh; "another surah" is a suggestion
    if (/^\W*(?:(?:from|in|on|of|just|only|do|its?|it's) )*(?:the|this|that|same|whole)(?: (?:whole|same|entire|one))? ?sura[ht]?\W*$/i.test(t) || /^\W*(?:(?:do|can we do|let'?s do|give me|try|pick|choose|change to|a) )*(?:another|(?:a )?different|(?:a )?new|change) ?(?:the )?sura[ht]?\W*$/i.test(t)) return { command: null, talk: null };
    if (/^\W*(?:(?:go to|back to|from|at) )?(?:the )?(?:start|beginning|top) of (?:the|this) sura[ht]?\W*$/i.test(t)) return { command: { name: 'surah' }, talk: null }; }
  if (NOTUS.test(said) && !/\b(?:ayahs?|recit\w*|revis\w*|test me)\b|\b(?:open|go to|take me to|let'?s (?:do|read|go)|start(?: with| from)?|i want|can we do) (?:to |with )?(?:sura|juz)/i.test(said)) return { command: null, talk: null };
  const t = abroad(said); if (t !== said) said = t;
  const c = changed(said); if (c && c.command) return c; const d = denied(said), was = d !== said && d.length > 3 ? dressed(d) : null; if (was && was.command && ['goto', 'test', 'juz', 'page'].includes(was.command.name)) return was;
  const two = both(said); if (two && two.command) return two;
  { const m = /\b(?:go|take me|move|jump|rewind) (?:back )?((?:[a-z]+ ?){1,2}|\d+)(?: of)? (?:ayahs?|ayat|ayas|verses?)(?: back)?\b/i.exec(said); if (m && /\bback\b|rewind/i.test(said)) { const n = /couple/i.test(m[1]) ? 2 : /few/i.test(m[1]) ? 3 : numberIn(m[1].toLowerCase().trim().split(' ').slice(-1), true); if (n > 1 && n < 60) return { command: { name: 'back', n }, talk: null }; } }
  { const m = /^\W*((?:[a-z'’-]+[, ]+){1,4}?)(?:from|at|starting (?:from|at|with)|beginning (?:from|at)) (?:the )?(?:ayah?|aya|verse|number) (?:number )?([a-z0-9 ]+?)\W*$/i.exec(undress(said)); if (m && !/\b(?:go|start|read|carry|take|let|begin|continue|test)\b/i.test(m[1])) { const g = surahIn(undress(m[1].replace(/,/g, ' ').trim() + ' ').replace(/^surah? /i, ''), true), n = numberIn(m[2].toLowerCase().split(' '), true); if (g && n) return { command: { name: 'goto', surah: g, ayah: n }, talk: null }; } }
  { const m = /\b(first|last) (?:ayah?|aya|verse) (?:of|in|from) (?!the\b|this\b|that\b|juz\b|it\b)(?:surah? )?([a-z' -]{3,24})\W*$/i.exec(undress(said)), g = m && surahIn(m[2], true); if (g) return { command: { name: 'goto', surah: g, ayah: /first/i.test(m[1]) ? 1 : 999 }, talk: null }; }
  { const m = /\b(?:ayahs?|aya|verse) (?:number )?((?:(?:one|two|a) hundred (?:and )?)?[a-z0-9]+(?: [a-z]+)?) (?:of|in|from) (?!the\b|this\b|that\b|juz\b|it\b)([a-z' -]{3,24})\W*$/i.exec(undress(said)), g = m && surahIn(m[2].replace(/^surah? /i, ''), true), n = g && numberIn(m[1].toLowerCase().split(' '), true); if (n && /\b(?:read|recite|play|say|let me hear)\b.{0,8}\b(?:me|us|out|to me|it|ayah?|aya|verse)\b/i.test(said) && !/\b(?:i|i'?ll|me read)\b/i.test(said)) return { command: { name: 'goto', surah: g, ayah: n, read: true }, talk: null }; if (n && !/\b(?:to|and|until|till|first|last)\b.{0,30}\bayah/i.test(said)) return { command: { name: 'goto', surah: g, ayah: n }, talk: null }; }
  return dressed(said);
}
function dressed(said) {
  const bare = undress(said); if (bare !== said && bare.length > 2) {
    const a = heedful(bare), head = FRONT.test(said), b = heedful(said);
    if (a.command && (!b.command || (b.command.name !== a.command.name && head && !a.loose) || (b.command.name === 'goto' && !(b.command.surah && !a.command.surah && /\bsura/i.test(said) && a.command.name !== 'where')))) return a; return b;
  }
  return heedful(said);
}
function heedful(said) {
  const r = understood1(said), c = r.command;
  // whichever way round it is said, a surah that is named is the one meant
  if (c && c.name === 'test' && !c.surah && !c.juz && /\bs(?:u|oo?)ra\w*\b/i.test(said)) { const n = askedIn(said), s = n && !/^(?:from|please|again|and|the|that|this|you|to|with|bro|or|in|test|i|then)\b/.test(n) ? surahIn(n, true) || surahIn(leadName(n), true) || closest(n.split(' ')) : 0; if (s) return { ...r, command: { ...c, of: 'surah', surah: s } }; }
  // a name was said after "from" or "in" but not written down as one ("from Sawdokoff" for Surah Qaf): by its sound, or it is asked for
  if (c && c.name === 'test' && !c.of && !c.surah && !c.juz) {
    const b = /\b(?:on|about|from|in)\s+([a-z' -]{3,24})[.?!]*$/i.exec(said.trim()), hit = b && onlyName(b[1]); if (hit) return { ...r, command: { ...c, of: 'surah', surah: hit.surah } };
    const m = /\b(?:from|in|on|of)\s+(?!(?:a|an|the|this|that|it|there|here|random|any\w*|some\w*|different|places?|\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b)([a-z' -]{3,28})[.?!]*$/i.exec(said.trim()); if (m) { const s = bySound(m[1]); return { ...r, command: s ? { ...c, of: 'surah', surah: s } : { ...c, unclear: true } }; }
  }
  return r;
}
// "sawdokoff": the word surah and the name run together
function bySound(text) {
  const t = plain(text).replace(/ /g, ''), k = sound(t); if (k.length < 5 || !/^s/.test(k)) return surahIn(text, true) || 0; let best = [9, 0], second = 9;
  for (const [n, l] of surahNames) for (const x of l) { const y = plain(x.replace(/[ʿʾʼ‘’'`]/g, '')); for (const lead of ['surat', 'sura']) for (const v of [y, y.replace(/^(?:al|an|ar|as|ash|at|ad|adh|az) /, '')]) { const z = sound(lead + v), d = dist(k, z) / Math.max(k.length, z.length); if (d < best[0]) { if (best[1] !== n) second = best[0]; best = [d, n]; } else if (n !== best[1] && d < second) second = d; } }
  return best[0] <= 0.3 && second - best[0] >= 0.04 ? best[1] : 0;
}
// a sūrah named and nothing else: "Hujurat", "Yasin please", "okay put on Taha"
const POLITE = /^(?:(?:ok|okay|um|uh|yeah|so|right|and|now|let me do|let me read|let me have|put on|play|do|read|open|lets do|lets read|ill do|ill read|maybe|how about|what about|surah?|sura) )+|(?: (?:please|now|today|then|for me|yeah|i think|before bed|again|instead))+$/g;
function onlyName(said) {
  const t = plain(said).replace(POLITE, '').replace(POLITE, '').trim(), m = /^(.*?) (?:ayah?|verse) ((?:[a-z]+|\d+)(?: [a-z]+)?)$/.exec(t), name = m ? m[1] : t, w = name.split(' '); if (!name || w.length > 3 || (w.length === 1 && EVERYDAY.has(name))) return null;
  const b = (x) => plain(x.replace(/[ʿʾʼ‘’'`]/g, '')).replace(/^(?:al|an|ar|as|ash|at|ad|adh|az) /, '').replace(/ /g, '').replace(/(.)\1+/g, '$1').replace(/h$/, ''), k = b(name); if (k.length < 4 && !/^(?:al|an|ar|as|ash|at|ad|adh|az) /.test(name) && !/\bsura/i.test(said) && !/^(?:qaf|taha|duha|naba)$/.test(k)) return null;
  const hit = surahNames.find(([, l]) => l.some((x) => b(x) === k)); if (!hit) return null; const a = m ? numberIn(m[2].split(' '), true) : null; return m && !a ? null : { name: 'goto', surah: hit[0], ...(a ? { ayah: a } : {}) };
}
// said plainly enough to be settled before anything else is tried
const PLAINLY = [
  ['next', /^\W*(?:(?:sorry|and|and then|ok|okay|um|uh|so|wait) ?,? ?)*what(?:'?s| is| comes)? next\W*$|^\W*and then(?: what)?\W*$/i],
  ['where', /\b(?:remind|tell|show) me where (?:we are|i am|i'?m at|we'?re at|i was|we were)\b/i],
  ['before', /\b(?:remind|tell|give) me (?:of |about )?the (?:ayah?|verse|one) before\b/i],
  ['left', /^\W*(?:(?:ok|okay|so|and|um|uh|bro|wait)\W+)*how (?:long is (?:it|this|this one|this surah?|the surah?)|many (?:ayahs?|ayat|verses) (?:is it|is this|does (?:it|this|this surah?) have|(?:are |is )?(?:in|there in) (?:it|this|this surah?)))\W*$/i],
  ['left', /\b(?:is there|do i have|have i got|have we got|is) (?:much|a lot|many|long) (?:more |ayahs? )?(?:left|to go|remaining)\b/i],
  ['check', /\b(?:did|does) (?:that|it) sound (?:right|ok|okay|good|correct)\b|\bdid i (?:mess|get|say|read) (?:that|it) (?:up|wrong|right)\b/i],
  ['pause', /^\W*(?:please )?(?:shush|shh+|quiet|silence|be quiet|hush)(?: (?:please|now|for (?:a|one) (?:second|sec|minute|moment)))*\W*$/i],
  ['resume', /\b(?:you can|let'?s|ok|okay|please|right) (?:carry on|continue|go on|resume)(?: now)?\W*$|^\W*(?:ok |okay )?start again now\W*$/i],
  ['return', /\byou(?:'?ve| have)? (?:jumped|skipped|moved|gone|went) (?:to )?(?:somewhere|someplace|some other place)\b/i],
  ['wrong', /^\W*(?:no |but |yeah )*that'?s (?:exactly |literally )?what i (?:just )?(?:said|read|recited)\W*$/i],
  ['left', /\bhow (?:long|far|much|many)\b.{0,24}\b(?:until|till|to|before) the end\b|\bhow far (?:from|to) the end\b/i],
  ['turns', /\byou (?:start|begin|go first|read first)\b.{0,14}\b(?:i'?ll|i will|i|me|then)\b.{0,14}\b(?:next|after|second|other|follow)\b/i],
  ['faster', /^(?!.*\b(?:answer\w*|repl(?:y|ies|ying)|respon\w*|get back|correct\w*|notice|why are you)\b).*\b(?:too|so|very|really) slow\b|\bgo faster\b/i], ['slower', /^(?!.*\b(?:correct\w*|interrupt\w*|wait|jump\w*|moved?|moving)\b).*\b(?:too|so|very|really) (?:fast|quick)\b/i],
  ['return', /\bnot (?:that|this) (?:surah?|sura|one),? (?:go|take me) back\b/i],
  ['surah', /\b(?:re)?start (?:this|the|that) (?:surah?|sura|soda)\b(?! \w+ ?(?:ayah|verse))|\b(?:this|the) (?:surah?|sura) from the (?:beginning|start|top)\b/i],
  ['before', /\b(?:which|what) (?:ayah?|verse|one) (?:comes|came|is|was) (?:just |right )?before\b/i],
  ['start', /\bhow (?:do|should|would) i (?:start|begin) (?:this|the|that)?\b/i],
  ['check', /\bwas (?:i|that|it) (?:wrong|right|correct|ok|okay)\b/i],
  ['solid', /\b(?:loop|drill) (?:this|that|the|it)\b|\bon (?:a )?loop\b/i],
  ['free', /\b(?:recite|read|revise) (?:it |now |just )?(?:on my own|by myself|alone|without (?:any )?(?:tests?|questions?))\b/i],
  ['next', /^\W*(?:(?:ok|okay|yo|hey|no|please|so)\W+)*(?:(?:can|could|will|would|why don'?t) you |you )(?:please |just )*(?:go first|start(?: first)?|begin|read first|recite first)(?: please)?\W*$/i],
  ['whole', /^\W*(?:(?:ok|okay|yo|hey|please|so)\W+)*(?:(?:can|could|will|would) you )?(?:please |just )*(?:read|recite|say|play) (?:it|this|this one|that one|that)(?: out)?(?: loud)?(?: (?:to|for) me)?(?: please)?\W*$/i],
  ['pause', /^\W*(?:(?:ok|okay|yo|hey|please|just)\W+)*(?:can|could|will|would) you (?:please |just )*(?:pause|stop)(?: (?:it|there|please|now|a|for|one|moment|minute|second|sec|bit))*\W*$/i],
  ['pause', /^\W*(?:(?:can|could|will|would) you |please |just |ok |okay |yo |claude )*wait(?: (?:a|one|for|up|there|please|moment|minute|second|sec|min|bit))*\W*$/i],
  ['last', /\b(?:pick up|carry on|continue|resume|start) (?:from )?where (?:i|we) (?:had |have )?(?:stopped|left off|left it|finished|got to|was last)\b/i],
];
function understood1(said) {
  if (/\b(?:camera|police|car|lights?|traffic|junction|bump|corner|road|driving|brakes?)\b/i.test(said) && /\b(?:slow|speed|fast|stop|next|turn|go|start)\w*\b/i.test(said) && !/\b(?:sura|surah|ayah?|juz|recit\w*|reciter|verse)\b/i.test(said)) return { command: null, talk: null };
  if (/\bsurah? (?:competition|class|lesson|book|homework|challenge|test (?:is|was)|quiz (?:is|was))\b/i.test(said)) return { command: null, talk: null };
  if (said.split(/\s+/).length < 16 && !EXPLAINS.test(said)) for (const [name, re] of PLAINLY) if (re.test(said)) return { command: { name } };
  { const j = /\b(?:the )?last (?:juz|juzz|jews|juice|jus)(?: (?:please|now|today))*\W*$/i.exec(said); if (j && said.split(/\s+/).length < 9 && !/\b(?:test|i|ive|know|did|done)\b/i.test(said)) return { command: { name: 'juz', juz: 30, part: 'whole' } }; }
  { const c = onlyName(said); if (c) return { command: c }; }
  if (/^\W*(?:(?:ok|okay|please|just|no|hey|claude|alright|right) )*stop(?: (?:please|it|that|reading|talking|there|for a (?:second|sec|minute|moment)|a (?:second|sec|minute|moment)))*\W*$/i.test(said)) return { command: { name: 'pause' } };      // "stop": quiet, and it waits. The session is ended by "stop now", "I'm done", "end the session"
  if (/\bpages? of (?:the|my|his|her|a|that|this) (?!quran|koran|mushaf|surah|juz)/i.test(said)) return { command: null, talk: null };
  if (/\b(?:test|quiz) me\b/i.test(said) && /\b(?:amma|tabara[kc]a?)\b/i.test(said) && !/\bsurah?\b/i.test(said)) { const n = timesIn(said); return { command: { name: 'test', of: 'juz', juz: /amma/i.test(said) ? 30 : 29, ...(n ? { count: n } : {}) } }; }
  if (asksWhat(said) && !/\b(?:say|after|next)\b/i.test(said)) return { command: null, talk: null };
  if (/\b(?:someone|somebody)(?:'?s)? calling(?: me)?\b.*\b(?:pause|wait|hold on|one (?:sec|minute|moment))\b|\b(?:pause|wait|hold on)\b.*\bcalling me\b/i.test(said)) return { command: { name: 'pause' } };
  if (/\b(?:mind|head)(?:'?s| is| has| went| just)*(?: gone| went| completely| totally)* blank\b/i.test(said)) return { command: { name: 'next' } };
  if (/\b(?:hear|have|get|try|want|use|play) (?:me )?(?:someone|somebody|another|a different|some other) (?:else|reciter|qari|sheikh|voice|reader)\b/i.test(said)) return { command: { name: 'reciter' } };
  if (/\b(?:do|should|wo|ca)n'?t you (?:already )?(?:know|remember)\b/i.test(said) && said.split(/\s+/).length < 9) return { command: null, talk: null };
  // the last ayah of the surah. "What was the last ayah" and "say the last ayah again" are the one before
  if (said.split(/\s+/).length < 26 && (/\b(?:final|very last) (?:ayah?s?|iya|eye|air|verse|one|idea|hour)\b/i.test(said) || /\b(?:what(?:'?s| is)|read|tell me|give me|how does|play|recite) (?:me )?(?:the )?last (?:ayah?|iya|eye|air|verse|day|idea|hour)\b(?!.*\b(?:again|before|i (?:just )?(?:read|said|did|recited|was)|was|said|go)\b)/i.test(said) || /\bhow does (?:the |this )?(?:surah|sura|soda|it) (?:end|finish)\b|\bend of the surah\W*$/i.test(said)) && !/\b(?:test|repeat|say|start)\b/i.test(said)) return { command: { name: 'read', ayah: 999 } };
  if (/\bwhat (?:did|have) you (?:even |just |actually )?(?:correct(?:ed)?|stop(?:ped)?|beep(?:ed)?)\b|\bwhat was wrong\b|\bwhy did you (?:just )?(?:correct|stop|beep)(?: me)?\W*$/i.test(said)) return { command: { name: 'check' } };
  if (TURNS.test(said) && !/\b(?:not|don'?t|stop|no more)\b(?! (?:we|you)\b)/i.test(said) && !EXPLAINS.test(said)) { const j = juzIn('do ' + (/\bju[zs]\w*\b.*/i.exec(said) || [''])[0].replace(/\ba+m+a\b/i, '30').replace(/\btabara\w+/i, '29')), n = /\bsura/i.test(said) ? surahIn(askedIn(said) || '', true) : 0; return { command: { name: 'turns', ...(/\b(?:from|at) (?:the )?(?:very )?(?:start|beginning|top|first (?:ayah|one))\b/i.test(said) ? { start: true } : {}), ...(n ? { of: 'surah', surah: n } : j ? { of: 'juz', juz: j.juz || j } : {}) } }; }
  if ((/\b(?:give|ask) (?:me|us) (?:[a-z0-9]+ ){1,3}(?:questions|places)\b|\b(?:[a-z0-9]+ ){1,2}questions (?:from|on|about|in)\b|\bask me (?:from|on|about|in)\b/i.test(said) || (timesIn(said) && /\b(?:places?|spots?|points?)\b/i.test(said) && /\b(?:sura\w*|juz)\b/i.test(said))) && !EXPLAINS.test(said)) { const t = testIn(said); if (t) return { command: t }; }
  if (talkIn(said) === 'back') return { command: null, talk: 'back' };
  const p = EXPLAINS.test(said) || /\b(?:what if|if i|for example)\b/i.test(said) ? null : portionIn(said);
  if (p) {
    const t = testIn(said); if (t) return { command: { ...t, ...(p.surah ? { of: 'surah', surah: p.surah } : p.juz ? { of: 'juz', juz: p.juz } : { of: t.of || 'surah' }), portion: p } };
    const half = p.frac && p.juz && (p.frac.join() === '0,0.5' ? 'first' : p.frac.join() === '0.5,1' ? 'second' : ''), w = plain(said).split(' ').length;
    if (half) return { command: { name: 'juz', juz: p.juz, part: half } };
    if (p.surah || p.juz !== undefined || w < 10 || /\b(?:read|recite|revise|do|start|go|take)\b/i.test(said)) return { command: { name: 'portion', portion: p, ...(p.surah ? { surah: p.surah } : {}), ...(p.juz !== undefined ? { juz: p.juz } : {}) } };
  }
  const r = understands(said), c = r.command; if (!c || !['goto', 'juz'].includes(c.name) || c.ayah) return r;
  if (c.surah ? saysName(said, c.surah) || NAMEDONE.test(plain(said)) : /\b(?:juz|part)\b.{0,4}(?:\d|one|two|three|four|five|six|seven|eight|nine|ten|\w+teen|twenty|thirty|am+a|tab)/i.test(said)) return r;
  return answerTo(said) ? { command: null, talk: null } : r;
}
function understands(said) {
  if (/\b(?:essay|assignment|coursework|homework)\b/i.test(said)) return { command: null };
  if (/\byou (?:didn'?t|did not|don'?t|can'?t|aren'?t) (?:even |really )?(?:hear|understand|understanding|get|catch|hearing)\b/i.test(said) && !/\?.*\?|\b(?:next|test|juz|surah|ayah|lets?|go|start|read|play|say)\b/i.test(said)) return { command: null, talk: null };
  { const m = /\bs(?:u|oo?|ou)ra\w* (before|after)(?: (?:this|that))?(?: one)?[.?!]*$/i.exec(said); if (m && said.split(/\s+/).length < 11) return { command: { name: /before/i.test(m[1]) ? 'prevsurah' : 'nextsurah' }, loose: true }; }
  if (/\b(?:isn'?t|is not|wasn'?t|not) where (?:i|we) (?:was|were|am|are)\b/i.test(said) && said.split(/\s+/).length < 14) return { command: { name: 'return' }, loose: true };
  if (talkIn(said) === 'back' || (talkIn(said) === 'fine' && WELL.test(plain(said)))) return { command: null, talk: talkIn(said) };
  const text = figures(ordinals(misheard(said)).replace(/\b(do|start|revise|read|open|to|with) (?:the )?(first|last) (?:juz|just|jus)(?= of the qur|[.!?]?$)/i, (m, v, w) => `${v} juz ${w === 'first' ? 1 : 30}`).replace(/\b(?:juz|joz|jos|jus|juice|just)['’]?[ -]?am+n?ah?\b/gi, 'juz amma').replace(/\b(do|read|revise|doing|reading|revising|to|with|start) (?:just|jus|jews|juice|jeers) (?=(?:\d{1,2}|(?:twenty|thirty)(?:[ -]\w+)?|\w+teen)[.!?]?$)/i, '$1 juz ').replace(/\b(?:i|i a|iya|a i)[ -](?=(?:\d{1,3}|(?:twen|thir|for|fif|six|seven|eigh|nine)ty\S*|\w+teen) (?:of|from|in) s[aeiou]r)/gi, 'ayah ')), r = understood(text);
  if (r.command && r.command.name === 'next') { const l = loosely(text, () => null); if (l && ['where', 'check', 'score', 'whole', 'mistakes', 'nextayah'].includes(l.name)) return { command: l, loose: true }; }
  if (r.command && ['goto', 'juz', 'page', 'left', 'return', 'solid'].includes(r.command.name) && elsewhere(text, r.command)) return { command: null, talk: null };
  if (r.command || r.talk === 'salam' || r.talk === 'hello' || asksWhat(text)) return r;
  if (/\bkurs[iy]y?\b/i.test(text) && text.split(/\s+/).length <= 14) return { command: { name: 'goto', surah: 2, ayah: 255 } };
  const spelt = text.split(/\s+/).length <= 14 && !PAST.test(text) && /\b(?:read|reading|do|doing|revise|revising|recite|reciting|go|start|try|practi[sc]e|open|with)\b/i.test(text) ? speltIn(text) : 0; if (spelt) return { command: { name: 'goto', surah: spelt } };
  const c = loosely(text, (x) => { const y = commandFrom(x); return y && (y.name !== 'goto' || (y.surah && /\bsur/i.test(x))) ? y : null; }); return c ? { command: c, loose: true } : r;
}
function understood(text) {
  const nick = /\b(?:juz|just|para) (?:al-?)?(tabara[kq]|'?ammu?a?)\b/i.exec(text); if (nick && text.split(/\s+/).length <= 14) return { command: { name: 'juz', juz: /^t/i.test(nick[1]) ? 29 : 30, part: 'whole' } };
  const te = testIn(text); if (te) return { command: te }; if (FREE.test(plain(text))) return { command: { name: 'free' } };
  const parts = text.split(/(?<=[.?!])\s+/).filter((x) => /[a-z0-9]/i.test(x)), words = text.split(/\s+/).length, one = (x) => {
    const said = asked1(x); if (said) return said; const c = commandFrom(x) || commandFrom(x.replace(OPENER, '')); if (c) return c;
    const spot = /\b(?:not|why|corrected|instead|s[ou]ra\w* (?:before|after) (?:this|that))\b/i.test(x) ? null : askedIn(x), s = spot && (surahIn(spot) || surahIn(leadName(spot))); return s ? { name: 'goto', surah: s } : null;
  };
  if (ASTRAY.test(text) && !/\b(?:let's|lets|can we|can you|please) (?:go|read|do)\b/i.test(text)) return { command: { name: 'return' } };
  let c = words <= 22 ? one(text) : null, k = parts.length - 1; if (c && (c.name !== 'goto' || (c.surah && c.ayah))) return { command: c };
  const last = parts.length > 1 ? one(parts[k]) : null; c = last || c;
  if (!c && parts.length > 1 && parts.length <= 3 && words <= 22) for (k = parts.length - 2; k >= 0 && !c; k--) c = one(parts[k]);
  if (c && c.name === 'goto' && c.ayah && !c.surah && parts.length > 1) { const b = one(parts[parts.length - 2]); if (b && b.name === 'goto' && b.surah && !b.ayah) c = { ...c, surah: b.surah }; }
  if (c && c.name === 'goto' && !c.surah && !/\b(?:ayah|aya|ayat|verse|number|a ?-?\d)/i.test(text)) c = null;           // a number alone in a sentence is not an āyah
  if (c) return { command: c }; return { command: null, talk: words <= 14 ? talkIn(text) : null };
}

// Things friends say, answered at once with a line recorded beforehand (voice.js). Anything else is thought about on the server.
const CHAT = [
  ['imhere', /\b(?:why (?:are ?n.?t|are) you (?:not )?(?:responding|answering|listening|replying|working|talking|reading|reciting|starting|going|saying anything)|(?:its|it is|youre|you are) not (?:responding|answering|listening|replying|working)|^(?:(?:ok|okay|so|oh|yo) )*not (?:answering|responding)(?: (?:me|okay|ok))*$|(?:are you|you) (?:still )?(?:there|listening|alive|awake|broken)$|respond to me|answer me$|say something$|(?:too|so|very|really) slow to (?:answer|reply|respond)|why are you so slow|(?:taking|took|takes) (?:ages|forever|so long|too long) to (?:answer|reply|respond))/],
  ['wholego', WHOLETHING],

  ['hear', /^(?:(?:hey|yo|hello|bro|ok|okay|wait|so) )*(?:can|do) you hear me(?: (?:now|bro|there|ok|okay))*$|^are you (?:there|listening|still there|with me)(?: .{0,8})?$/],
  // the first things anybody says to it
  ['hear', /^(?:(?:hey|yo|hello|hi|salam|bro|ok|okay|wait|so|right) )*(?:(?:can|do|did) you (?:even )?hear (?:me|this)(?: (?:properly|clearly|well|alright|all right|fine|okay|ok|at all|now|bro|there))*|(?:is|are) (?:this|it|this thing|you) (?:thing )?(?:working|on|listening|there|recording me)(?: (?:now|bro|yet))*|testing(?: (?:testing|one|two|three|1|2|3))*|(?:mic|microphone|sound) (?:check|test)(?: (?:one|two|three|1|2|3))*|(?:one two(?: three)?|1 2(?: 3)?)(?: testing)?)$/],
  ['place', /^(?:(?:hey|yo|bro|ok|okay|right|so|and|um|wait|alright) )*(?:(?:do|shall|should|can|could|may) i (?:just )?(?:start|begin|recite|read|go)(?: (?:now|reciting|reading|anywhere|from anywhere|any surah|whenever))*|what (?:do|should) i (?:do|have to do)(?: (?:now|next|first|here))*|(?:so )?what now|what happens now|how do i (?:start|begin|get started))$/],
  ['hello2', /^(?:(?:hey|hi|hello|yo|salam) )*(?:nice to meet you|(?:my names?|my name is|im|i am) (?:[a-z]+) (?:by the way|nice to meet you)|my name(?:s| is) [a-z]+)(?: (?:bro|claude|too))*$/],
  ['road', /^(?:(?:ok|okay|right|so|yeah) )*(?:im|i am|were|we are|we) (?:about to |just |now )*(?:start |starting |set off |going to start )?driv(?:e|ing)(?: (?:now|to \w+))*$/],
  ['doing', /\b(?:hope|trust) (?:you|youre|you re|your)\b.{0,14}\b(?:well|good|fine|great|ok|okay)\b/],
  ['helping', /\b(?:youre|you are|this is|its|it is|thats)\b.{0,40}\b(?:a lot |much |way |so much )?better (?:now|than before|this time)\b|\b(?:good|nice|great) (?:job|work|one)(?: (?:bro|man|mate|there))?$|\byoure (?:doing|getting) (?:well|good|great|better|really good)\b|\bthis is (?:so |really |very )?(?:good|great|amazing|helpful|sick|cool)\b/],
  ['nothing', /^(?:(?:hey|yo|so|bro) )*(?:whats up|what are you (?:doing|up to)|what you (?:doing|saying))(?: (?:bro|man|mate|today|now))*$/],
  ['who', /^(?:(?:so|and|wait) )*(?:who are you|whats your name|what are you)$/], ['human', /\bare you (?:a )?(?:human|real|person|robot|ai|a i)\b/],
  ['can', /\bwhat can (?:you do|i (?:say|ask))\b/], ['tired', /\b(?:im|i am) (?:so |really |very |a bit |quite )*(?:tired|knackered|exhausted|shattered)\b/],
  ['sleepy', /\b(?:im|i am) (?:falling asleep|so sleepy|really sleepy|sleepy|nodding off|dozing off)\b|\bcant keep my eyes open\b/],
  ['meaning', /\bwhat does (?:this|that|it|the) ?(?:ayah|verse|word|surah)? ?mean\b|\bwhats the (?:meaning|tafsir|tafseer)\b/], ['tajweed', /\b(?:tajweed|tajwid)\b.{0,20}\b(?:right|correct|ok|good|wrong)\b|\bhow(?:s| is| was) my (?:tajweed|tajwid)\b/],
  ['wait', /^(?:(?:ok|okay|yo|bro) )*(?:one (?:sec|second|minute|moment)|hold on|hang on|give me a (?:sec|second|minute|moment)|wait(?: (?:a )?(?:sec|second|minute|there))?|bear with me)(?: (?:bro|please|man))*$/],
  ['ameen', /^(?:ya rabb )?a+m[ei]+n$/], ['inshallah', /^in ?sh?a ?a?llah$/], ['mashallah', /^ma ?sha ?a?llah$/], ['barak', /^(?:barak ?allahu? ?fee?k(?:um|a|i)?|may allah bless you)$/], ['welcome', /^(?:(?:ok|okay|right) )*(?:im|i am) back(?: (?:now|bro))*$/],
  ['hard', /^(?:(?:man|bro|wow|oh|ah|honestly) )*(?:this|that|it)(?:s| is) (?:so |really |too |very |proper )?(?:hard|difficult|tough)\b|\bfeel like giving up\b/],
  ['welldone', /\b(?:im|i am) getting (?:better|stronger|quicker)\b/],
  ['cost', /\b(?:does|will|do) (?:this|it|i|that) .{0,12}\b(?:cost|pay|charge)\b|\bhow much does (?:this|it) cost\b|\b(?:is (?:this|it)|this is) (?:for )?free\b/],
  ['offline', /\b(?:without|need) (?:the |any )?(?:internet|wi ?fi|signal|data|connection)\b|\b(?:work|use (?:it|this)) offline\b/],
  ['delrec', /\b(?:delete|remove|erase|get rid of|wipe) (?:all )?(?:of )?(?:my|the|these|those) (?:recordings?|sessions?|audio|voice|data)\b/],
  ['inarabic', /\b(?:speak|talk|say (?:it|this)|commands?) .{0,14}\bin (?:arabic|urdu|bengali|somali|turkish|french|another language)\b|\b(?:do|can) you (?:speak|understand|know) (?:arabic|urdu|bengali|somali|turkish|french)\b/],
  ['whichlearn', /^(?:(?:ok|okay|can we|lets|let us|i want to|i wanna|time to) )*(?:do|start|some|do some|memori[sz]e|start memori[sz]ing|learn)(?: (?:some|new))? ?(?:hifz|hits|hifs|hibs|something new|a new ayah|new ayahs?|new ones?)(?: (?:now|today|please))*$/],
  ['screenon', /\b(?:lock|turn off|switch off|close) (?:my |the )?(?:phone|screen)\b|\bphone (?:is )?locked\b/],
  ['pray', /\b(?:going to|gonna|need to|let me|have to|about to) (?:go )?pray\b/], ['slips', /\bi keep (?:messing|slipping|forgetting|getting)\b/], ['noworries', /^(?:(?:oh|ah|my) )*(?:sorry|my bad)(?: (?:about that|bro|man|mate))*$/],
];
// a slip it let through: told so, it says sorry and keeps the note
export const LETSLIP = /\byou (?:just )?(?:skipped|missed|ignored|let) (?:my|a|that|the|one|another) ?(?:mistake|slip|error|one)?\b(?!.{0,12}\bayah)|\b(?:i (?:made|said|got) .{0,30}|that was (?:wrong|a mistake).{0,8})\b(?:but |and )?you (?:didn'?t|did not|never) (?:correct|catch|notice|pick|stop|say|tell)/i;
const MYNAME = /^(?:(?:so|and|um|okay|ok|wait|bro) )*(?:what ?(?:s|is) your name|what (?:do|can|should) i call you|who are you|do you have a name|have you got a name)(?: (?:again|bro|then|please))*$/;
export function friendly(heard) { const t = plain(heard); if (MYNAME.test(t)) return 'myname'; if (t.split(' ').length > 16 || NOTUS.test(heard)) return ''; for (const [id, re] of CHAT) if (re.test(t)) return id; return ''; }
// The end of a session, said as one says it to a friend. Only the last thing said counts.
export function sentences(text) { return text.split(/(?<=[.?!])\s+/).map((x) => x.trim()).filter((x) => /[a-z]/i.test(x)); }
const ENDIT = /^(?:(?:no|nah|yeah|okay|ok|right|alright|bro|please|so|and|listen|well) )*(?:i (?:just )?(?:said|meant?|want to|wanna) )?(?:that )?(?:(?:lets|let s|let us|we should|we can|shall we|can we|i want to|im going to|i wanna) )?(?:just )?end (?:this|it|it all)(?: (?:here|there|now|please|bro|yeah|then|today))*(?: that means .*)?$|\b(?:go|take me|get|move|skip) (?:straight )?to (?:the )?(?:screen after(?: (?:it|this))?|(?:final|last|end|ending|summary|results?|start|home|main) screen|(?:summary|results?|home) page)\b|^(?:(?:okay|ok|please|can you|just|now) )*(?:exit|quit|(?:close|exit|quit|leave) (?:the |this )?(?:app|session|tool)|show (?:me )?(?:the |my )?summary)(?: (?:please|now))*$/;
export function closes(text) {
  if (/\b(?:stop|enough) (?:reading|reciting|playing)\b/i.test(text)) return false;
  text = accents(text);
  if (ENDIT.test(plain(sentences(text).slice(-2).join(' ')))) return true;
  if (/\b(?:ayahs?|aya|verse|word|surah?)\b.{0,24}\b(?:finish|end) it\b/i.test(text)) return false;      // "give me the start of an āyah and I'll finish it"
  const l = sentences(text), s = plain(l.slice(-2).join(' ')); if (/^(?:(?:no|ok|okay|wait|please|yeah|so|now|and|then) )*(?:ill|i will|i can|can i|let me|im going to|im gonna) (?:just )?finish it(?: (?:now|off|myself|for you|from (?:there|here)))?$/.test(s)) return false;      // it gave him the start, and he says the rest
  if (/\b(?:if i|like if|or if|when i say|if you)\b/.test(s)) return false;
  if (/\b(?:that will|thatll|thats) be all\b|^(?:(?:ok|okay|right|alright|yeah|well) )*(?:ive|i have|im|we|weve|were|we are|i) (?:just )?(?:arrived|here(?= (?:now )?bye)|here now|home now|reached|got home|parked)(?: (?:now|bye|thanks|thank you|alhamdulillah))*$/.test(s)) return true;
  if (/^(?:(?:ok|okay|right|alright|sorry|yeah|well|a|w?as+ala+mu?|sala+mu?|wa?|(?:al)?a[iy]?kum|a|lekom) )*(?:(?:i|ive|i have|we) )(?:have to|need to|got to|gotta|must|should|better) (?:go|leave|run|head off|get going)(?: (?:now|then|bye|sorry|inshallah|to \w+))*$/.test(s)) return true;
  if (/^(?:(?:ok|okay|right|alright|sorry|yeah|well) )*(?:w?as+ala+mu?|sala+m)(?: (?:wa?|(?:al)?a[iy]?kum))*(?: (?:za[iy]d|bro))? (?:im|i am|ill be) (?:going|off|leaving|heading off)(?: (?:now|then))*$/.test(s)) return true;
  if (/^(?:(?:yeah|yes|um|uh|ok|okay|right|so|alright|sick|cool|nice|great|perfect|good|well|thank you|thanks|jazak\w*(?: \w+)?) )*(?:good ?bye|bye(?: bye)?|see you(?: later| soon| tomorrow)?|see ya)(?: (?:then|now|claude|za[iy]d|bro|thank you|thanks|for now))*$/.test(s)) return true;
  return /\b(?:i think )?(?:well|we will|ill|i will|we can|can we|shall we|can i|could we|i can|lets|im going to|im gonna|we should|time to|i think we|i think i) (?:just )?(?:stop|finish|end it|leave it|wrap (?:it )?up|call it a day)(?: (?:it|there|here|now|for (?:now|today|tonight)|that))*(?: (?:inshallah|insha allah|thank you|thanks)\b.*)?$/.test(s) || /\b(?:thank you|thanks|jazak\w*(?: \w+)?)(?: (?:so|very) much)? for (?:your |the |all your |all the )?(?:help|helping|time|listening)(?: \w+){0,2}$/.test(s) || /\bthats (?:it|enough|all|me done)(?: (?:from me|for (?:now|today|tonight)))$/.test(s);
}
// Talk about the tool or about a slip, not a request: what it should have done, what he really said.
export function remark(text) {
  const t = plain(text), n = t.split(' ').length; if (n < 7) return false;
  return /\b(?:you|claude|it|this tool|this thing)\b.{0,30}\b(?:should(?:nt| have)?|needs? to|have to|didnt|dont|doesnt|arent|isnt|were not|youre not|not (?:really )?(?:responding|picking|hearing|listening|working|understanding)|corrected|correct|struggling|pick(?:ed|ing)? up)\b/.test(t) || /\b(?:i (?:made|said (?:it|that|the)|should have|meant to)|the mistake|my mistake|needs to be (?:worked|fixed|improved|better)|(?:i|id) expect|it would(?: just)? be (?:nice|good|better)|struggling|annoying|you know what i mean|do you understand)\b/.test(t);
}
// a plain request with no number or name in it, written word for word. The page's own ear has never got one of those wrong, so nobody else is asked
const NAMED = new Set(['test', 'portion', 'goto', 'juz', 'page', 'read', 'stop', 'reciter', 'free', 'surah', 'suggest']);
export function sureCommand(text) { const u = understand(text), c = u.command; return !c || (u.loose && text.trim().split(/\s+/).length > 7) || NAMED.has(c.name) || c.surah || c.juz ? null : c; }
