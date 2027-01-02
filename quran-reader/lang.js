/* Urdu and Hindi for the words around the Qur'an in Murājaʿah: the buttons, menus and settings. The Qur'an text is
   never touched, and a sentence with no translation here stays English. Chosen under "Aa". */
(() => {
  'use strict';
  const KEY = 'qr.lang', LANGS = [['en', 'English'], ['ur', 'اردو'], ['hi', 'हिन्दी']];
  let lang = 'en';
  try { lang = new URLSearchParams(location.search).get('lang') || localStorage.getItem(KEY) || 'en'; } catch (e) {}
  if (!LANGS.some((l) => l[0] === lang)) lang = 'en';

  const sheet = document.querySelector('#settingsSheet .body');
  if (!sheet) return;
  const row = document.createElement('div'); row.className = 'row qr-lang';
  row.innerHTML = '<div class="lbl">Language · زبان · भाषा</div><div class="seg"></div>';
  LANGS.forEach(([k, name]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.lang = k; b.setAttribute('aria-pressed', String(k === lang));
    b.onclick = () => {
      if (k === lang) return;
      try { localStorage.setItem(KEY, k); } catch (e) {}
      const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', k); history.replaceState(null, '', u); }
      location.reload();
    };
    row.lastChild.appendChild(b);
  });
  sheet.insertBefore(row, sheet.firstChild);
  if (lang === 'en') return;

  /* [English, Urdu, Hindi] */
  const T = [
    ['Auto-scroll', 'خود اسکرول', 'अपने-आप स्क्रॉल'], ['Scroll', 'اسکرول', 'स्क्रॉल'], ['Listen', 'سنیں', 'सुनें'], ['Pause', 'روکیں', 'रोकें'], ['Recite', 'تلاوت', 'तिलावत'],
    ['Go to', 'جائیں', 'जाएँ'], ['Sūrah', 'سورت', 'सूरह'], ['Juzʾ', 'پارہ', 'पारा'], ['Saved', 'محفوظ', 'सेव'], ['Āyah', 'آیت', 'आयत'], ['Go', 'چلیں', 'चलें'],
    ['Search name or number', 'نام یا نمبر لکھیں', 'नाम या नंबर लिखें'], ['of 30 ajzāʾ read', '30 میں سے پارے پڑھے', '30 में से पारे पढ़े'],
    ['Start a new khatm', 'نیا ختم شروع کریں', 'नया ख़त्म शुरू करें'], ['Bookmarks', 'نشانیاں', 'बुकमार्क'], ['Weak spots', 'کمزور مقامات', 'कमज़ोर जगहें'],
    ['Words you got wrong or needed shown while reciting from memory', 'زبانی پڑھتے وقت جو الفاظ غلط ہوئے یا دیکھنے پڑے', 'ज़बानी पढ़ते वक़्त जो लफ़्ज़ ग़लत हुए या देखने पड़े'],
    ['Text', 'متن', 'टेक्स्ट'], ['View', 'انداز', 'दृश्य'], ['Flowing', 'مسلسل', 'लगातार'], ['Muṣḥaf pages', 'مصحف کے صفحات', 'मुसहफ़ के पन्ने'],
    ['Size', 'سائز', 'आकार'], ['Fit page to screen', 'صفحہ اسکرین کے مطابق', 'पन्ना स्क्रीन के हिसाब से'], ['Tajweed colours', 'تجوید کے رنگ', 'तजवीद के रंग'],
    ['Mark mistakes', 'غلطیاں نشان زد کریں', 'ग़लतियाँ निशान लगाएँ'], ['With the text hidden, words Recite hears skipped or said wrongly turn red', 'متن چھپا ہو تو چھوٹے یا غلط پڑھے گئے الفاظ سرخ ہو جاتے ہیں', 'टेक्स्ट छिपा हो तो छूटे या ग़लत पढ़े गए लफ़्ज़ लाल हो जाते हैं'],
    ['Page dividers', 'صفحے کی لکیریں', 'पन्ने की लकीरें'], ['Where each muṣḥaf page starts', 'مصحف کا ہر صفحہ کہاں سے شروع ہوتا ہے', 'मुसहफ़ का हर पन्ना कहाँ से शुरू होता है'],
    ['Microphone', 'مائیک', 'माइक'], ['Automatic (this device\'s own)', 'خودکار (ڈیوائس کا اپنا)', 'अपने-आप (डिवाइस का अपना)'],
    ['Theme', 'رنگ', 'थीम'], ['Dark', 'گہرا', 'गहरा'], ['Light', 'ہلکا', 'हल्का'], ['Sepia', 'سیپیا', 'सीपिया'], ['Script', 'رسم الخط', 'लिखावट'], ['Muṣḥaf', 'مصحف', 'मुसहफ़'], ['Simple', 'سادہ', 'सादा'],
    ['Speed', 'رفتار', 'रफ़्तार'], ['Slow', 'آہستہ', 'धीमा'], ['Steady', 'درمیانہ', 'मध्यम'], ['Brisk', 'تیز', 'तेज़'], ['Fast', 'بہت تیز', 'बहुत तेज़'], ['Start', 'شروع کریں', 'शुरू करें'],
    ['Tap the text, or press Space, to pause and carry on. Speed is in lines per minute, so it stays the same pace at any text size.', 'روکنے یا چلانے کے لیے متن کو دبائیں۔ رفتار فی منٹ سطروں میں ہے۔', 'रोकने या चलाने के लिए टेक्स्ट दबाएँ। रफ़्तार प्रति मिनट लाइनों में है।'],
    ['Repeat each āyah', 'ہر آیت دہرائیں', 'हर आयत दोहराएँ'], ['Once', 'ایک بار', 'एक बार'], ['Play', 'چلائیں', 'चलाएँ'],
    ['Listen, then recite', 'سنیں، پھر پڑھیں', 'सुनें, फिर पढ़ें'], ['He recites an āyah, the text hides, you recite it back. Mistakes show in red.', 'قاری ایک آیت پڑھتے ہیں، متن چھپ جاتا ہے، آپ دہراتے ہیں۔ غلطیاں سرخ دکھائی دیتی ہیں۔', 'क़ारी एक आयत पढ़ते हैं, टेक्स्ट छिप जाता है, आप दोहराते हैं। ग़लतियाँ लाल दिखती हैं।'],
    ['Your turn', 'آپ کی باری', 'आपकी बारी'], ['Again', 'دوبارہ', 'दोबारा'], ['Close', 'بند کریں', 'बंद करें'],
    ['Text and display', 'متن اور ڈسپلے', 'टेक्स्ट और डिस्प्ले'], ['Full screen', 'پوری اسکرین', 'पूरी स्क्रीन'], ['Hide text', 'متن چھپائیں', 'टेक्स्ट छिपाएँ'],
    ['Show the next word', 'اگلا لفظ دکھائیں', 'अगला लफ़्ज़ दिखाएँ'], ['Show the rest of the āyah', 'باقی آیت دکھائیں', 'बाक़ी आयत दिखाएँ'],
    ['Go to sūrah or juzʾ', 'سورت یا پارے پر جائیں', 'सूरह या पारे पर जाएँ'], ['Stop listening', 'سننا بند کریں', 'सुनना बंद करें'],
    ['Slower', 'آہستہ کریں', 'धीमा करें'], ['Faster', 'تیز کریں', 'तेज़ करें'], ['Smaller text', 'چھوٹا متن', 'छोटा टेक्स्ट'], ['Bigger text', 'بڑا متن', 'बड़ा टेक्स्ट'],
  ];
  const norm = (x) => x.replace(/\s+/g, ' ').trim(), at = lang === 'ur' ? 1 : 2;
  const dict = new Map(T.map((r) => [norm(r[0]), r[at]]));
  const SKIP = 'script,style,#reader,.qr-lang,[lang="ar"]';
  const words = (n) => {
    const box = n.parentElement; if (!box || box.closest(SKIP)) return;
    const out = dict.get(norm(n.data)); if (!out) return;
    n.data = n.data.match(/^\s*/)[0] + out + n.data.match(/\s*$/)[0]; box.setAttribute('lang', lang);
  };
  const labels = (e) => ['aria-label', 'placeholder', 'title'].forEach((a) => { const v = e.getAttribute(a), out = v && dict.get(norm(v)); if (out) e.setAttribute(a, out); });
  const walk = (node) => {
    if (node.nodeType === 3) return words(node);
    if (node.nodeType !== 1 || node.closest('#reader')) return;
    labels(node); node.querySelectorAll('[aria-label],[placeholder],[title]').forEach((e) => { if (!e.closest('#reader')) labels(e); });
    const all = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, { acceptNode: (t) => (t.parentElement.closest('#reader') ? 2 : 1) });
    for (let t; (t = all.nextNode());) words(t);
  };
  const style = document.createElement('style'); style.textContent = '[lang="ur"],[lang="hi"]{unicode-bidi:plaintext;letter-spacing:0}'; document.head.appendChild(style);
  walk(document.body);
  new MutationObserver((list) => list.forEach((m) => {
    if (m.type === 'characterData') words(m.target);
    else if (m.type === 'attributes') { if (!m.target.closest('#reader')) labels(m.target); }
    else m.addedNodes.forEach(walk);
  })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'placeholder', 'title'] });
})();
