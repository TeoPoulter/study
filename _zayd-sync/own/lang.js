// Urdu and Hindi for the words on Zayd's screen. The tool itself stays as it is in English, and this only changes
// what is shown, so a daily update from its source keeps working: a sentence with no translation here stays English.
// The recitation is Arabic either way. What you say to it, and what it says back aloud, are English only.
const KEY = 'qr.lang';
const LANGS = [['en', 'English'], ['ur', 'اردو'], ['hi', 'हिन्दी']];
let lang = 'en';
try { lang = new URLSearchParams(location.hash.slice(1)).get('lang') || localStorage.getItem(KEY) || 'en'; } catch {}
if (!LANGS.some(([k]) => k === lang)) lang = 'en';

// [English, Urdu, Hindi]
const T = [
  ['Revise with Zayd,', 'زید کے ساتھ دہرائیں،', 'ज़ैद के साथ दोहराएँ,'],
  ['hands-free.', 'ہاتھ لگائے بغیر۔', 'बिना हाथ लगाए।'],
  ['Recite aloud. If a word slips, you hear a soft tone and where to go back to, in a reciter’s voice.', 'بلند آواز سے تلاوت کریں۔ کوئی لفظ چھوٹے یا غلط ہو تو ہلکی آواز آتی ہے اور قاری کی آواز میں بتایا جاتا ہے کہ کہاں سے دوبارہ پڑھنا ہے۔', 'ज़ोर से तिलावत करें। कोई लफ़्ज़ चूक जाए तो हल्की आवाज़ आती है और क़ारी की आवाज़ में बताया जाता है कि कहाँ से दोबारा पढ़ना है।'],
  ['about three words; recite over him and he stops', 'تقریباً تین الفاظ؛ آپ پڑھنا شروع کریں تو وہ رک جاتا ہے', 'लगभग तीन लफ़्ज़; आप पढ़ने लगें तो वह रुक जाता है'],
  ['the last āyah once more', 'آخری آیت ایک بار پھر', 'आख़िरी आयत एक बार फिर'],
  ['your sūrah and āyah', 'آپ کی سورت اور آیت', 'आपकी सूरह और आयत'],
  ['whether it heard a slip', 'کیا کوئی غلطی سنی گئی', 'क्या कोई ग़लती सुनी गई'],
  ['switch sūrah at any time', 'کسی بھی وقت سورت بدلیں', 'कभी भी सूरह बदलें'],
  ['an āyah, then you carry on', 'ایک آیت، پھر آپ آگے پڑھیں', 'एक आयत, फिर आप आगे पढ़ें'],
  ['What are you revising?', 'آپ کیا دہرا رہے ہیں؟', 'आप क्या दोहरा रहे हैं?'],
  ['Juz', 'پارہ', 'पारा'], ['Sūrahs', 'سورتیں', 'सूरतें'], ['Whole Qur’an', 'پورا قرآن', 'पूरा क़ुरआन'],
  ['Whole juz', 'پورا پارہ', 'पूरा पारा'], ['First half', 'پہلا نصف', 'पहला आधा'], ['Second half', 'دوسرا نصف', 'दूसरा आधा'],
  ['From', 'سے', 'से'], ['To', 'تک', 'तक'],
  ['Revise', 'دہرائی', 'दोहराना'], ['Test me', 'میرا امتحان', 'मेरा इम्तिहान'], ['Take turns', 'باری باری', 'बारी-बारी'],
  ['It reads an āyah from your selection. You carry on for as long as you like. Say “another one” for a new place.', 'آپ کے منتخب حصے سے ایک آیت پڑھی جاتی ہے۔ آپ جتنا چاہیں آگے پڑھیں۔ نئی جگہ کے لیے “another one” کہیں۔', 'आपके चुने हिस्से से एक आयत पढ़ी जाती है। आप जितना चाहें आगे पढ़ें। नई जगह के लिए “another one” कहें।'],
  ['It reads one āyah, you recite the next.', 'ایک آیت وہ پڑھتا ہے، اگلی آپ پڑھیں۔', 'एक आयत वह पढ़ता है, अगली आप पढ़ें।'],
  ['Start anywhere. It finds your place.', 'کہیں سے بھی شروع کریں۔ وہ آپ کی جگہ خود ڈھونڈ لیتا ہے۔', 'कहीं से भी शुरू करें। वह आपकी जगह ख़ुद ढूँढ लेता है।'],
  ['Corrected by', 'تصحیح کرنے والے قاری', 'सुधारने वाले क़ारी'],
  ['Getting ready…', 'تیاری ہو رہی ہے…', 'तैयारी हो रही है…'], ['Nearly ready…', 'بس تیار ہے…', 'बस तैयार है…'],
  ['Start', 'شروع کریں', 'शुरू करें'], ['Starting…', 'شروع ہو رہا ہے…', 'शुरू हो रहा है…'],
  ['Not ready yet', 'ابھی تیار نہیں', 'अभी तैयार नहीं'],
  ['The download stopped. Check your connection; it carries on from where it was.', 'ڈاؤن لوڈ رک گیا۔ انٹرنیٹ دیکھیں؛ یہ وہیں سے آگے چلے گا۔', 'डाउनलोड रुक गया। इंटरनेट देखें; यह वहीं से आगे चलेगा।'],
  ['Asked about the microphone every time? In Safari, tap the menu button beside the address, choose Website Settings, then set Microphone to Allow.', 'ہر بار مائیک کی اجازت پوچھی جاتی ہے؟ Safari میں پتے کے ساتھ والا مینو بٹن دبائیں، Website Settings چنیں، پھر Microphone کو Allow کر دیں۔', 'हर बार माइक की इजाज़त पूछी जाती है? Safari में पते के पास वाला मेन्यू बटन दबाएँ, Website Settings चुनें, फिर Microphone को Allow करें।'],
  ['The microphone is off for this site. Allow it in your browser’s settings for this page, then tap Start.', 'اس صفحے کے لیے مائیک بند ہے۔ براؤزر کی سیٹنگز میں اجازت دیں، پھر “شروع کریں” دبائیں۔', 'इस पेज के लिए माइक बंद है। ब्राउज़र की सेटिंग में इजाज़त दें, फिर “शुरू करें” दबाएँ।'],
  ['No microphone was found. Connect one and try again.', 'کوئی مائیک نہیں ملا۔ مائیک لگا کر دوبارہ کوشش کریں۔', 'कोई माइक नहीं मिला। माइक लगाकर फिर कोशिश करें।'],
  ['The microphone could not start. Close anything else using it and try again.', 'مائیک شروع نہیں ہو سکا۔ مائیک استعمال کرنے والی دوسری چیزیں بند کر کے دوبارہ کوشش کریں۔', 'माइक शुरू नहीं हो सका। माइक इस्तेमाल करने वाली दूसरी चीज़ें बंद करके फिर कोशिश करें।'],
  ['Ready for the road', 'سفر کے لیے تیار', 'सफ़र के लिए तैयार'],
  ['Save this selection and corrections play even with no signal.', 'یہ حصہ محفوظ کریں، پھر انٹرنیٹ کے بغیر بھی تصحیح سنائی دے گی۔', 'यह हिस्सा सेव करें, फिर बिना इंटरनेट के भी सुधार सुनाई देगा।'],
  ['Save for offline', 'آف لائن کے لیے محفوظ کریں', 'ऑफ़लाइन के लिए सेव करें'], ['Remove saved', 'محفوظ شدہ ہٹائیں', 'सेव किया हुआ हटाएँ'],
  ['Saving…', 'محفوظ ہو رہا ہے…', 'सेव हो रहा है…'], ['Stop saving', 'محفوظ کرنا روکیں', 'सेव करना रोकें'],
  ['Past sessions', 'پچھلی نشستیں', 'पिछली बैठकें'], ['Your Qur’an', 'آپ کا قرآن', 'आपका क़ुरआन'],
  ['Strong', 'پکا', 'पक्का'], ['Shaky', 'کچا', 'कच्चा'], ['Due again', 'دہرانے کا وقت', 'दोहराने का वक़्त'],
  ['Tap a juz to choose it. It fills in as you revise.', 'پارہ چننے کے لیے اسے دبائیں۔ دہرانے کے ساتھ یہ بھرتا جاتا ہے۔', 'पारा चुनने के लिए उसे दबाएँ। दोहराते-दोहराते यह भरता जाता है।'],
  ['Where you left off', 'جہاں آپ رکے تھے', 'जहाँ आप रुके थे'], ['Carry on', 'آگے پڑھیں', 'आगे पढ़ें'],
  ['Weak spots', 'کمزور مقامات', 'कमज़ोर जगहें'], ['Practise', 'مشق کریں', 'अभ्यास करें'],
  ['Done', 'ہو گیا', 'हो गया'], ['Done today, al-ḥamdu lillāh', 'آج ہو گیا، الحمد للہ', 'आज हो गया, अल-हम्दु लिल्लाह'],
  ['Due today', 'آج دہرانا ہے', 'आज दोहराना है'], ['Not revised here yet', 'ابھی یہاں دہرایا نہیں', 'अभी यहाँ दोहराया नहीं'],
  ['Āyāt that look alike', 'متشابہ آیات', 'मिलती-जुलती आयतें'], ['Five places where one āyah slips into another', 'پانچ مقامات جہاں ایک آیت دوسری میں مل جاتی ہے', 'पाँच जगहें जहाँ एक आयत दूसरी में मिल जाती है'],
  ['Settings and credits', 'سیٹنگز اور حوالہ جات', 'सेटिंग और श्रेय'],
  ['How strict it is', 'کتنی سختی ہو', 'कितनी सख़्ती हो'], ['Gentle', 'نرم', 'नरम'], ['Normal', 'عام', 'सामान्य'], ['Strict', 'سخت', 'सख़्त'],
  ['The tone before a correction', 'تصحیح سے پہلے کی آواز', 'सुधार से पहले की आवाज़'], ['Soft', 'ہلکی', 'हल्की'], ['Softer', 'مزید ہلکی', 'और हल्की'], ['None', 'کوئی نہیں', 'कोई नहीं'],
  ['When a word slips', 'جب کوئی لفظ چھوٹے', 'जब कोई लफ़्ज़ चूके'],
  ['Hear one word to go back to and find the rest yourself, or have the right words read to you. Slip there again and they are read either way.', 'صرف وہ ایک لفظ سنیں جہاں سے دوبارہ پڑھنا ہے، یا صحیح الفاظ پڑھ کر سنائے جائیں۔ وہیں دوبارہ غلطی ہو تو ہر صورت سنائے جاتے ہیں۔', 'सिर्फ़ वह एक लफ़्ज़ सुनें जहाँ से दोबारा पढ़ना है, या सही लफ़्ज़ पढ़कर सुनाए जाएँ। वहीं फिर ग़लती हो तो हर हाल में सुनाए जाते हैं।'],
  ['Where to go back', 'کہاں سے دوبارہ', 'कहाँ से दोबारा'], ['The right words', 'صحیح الفاظ', 'सही लफ़्ज़'],
  ['When you’re stuck', 'جب آپ اٹک جائیں', 'जब आप अटक जाएँ'],
  ['How much “what’s next” gives you. Ask again and you get more.', '“what’s next” کہنے پر کتنا بتایا جائے۔ دوبارہ پوچھیں تو مزید ملتا ہے۔', '“what’s next” कहने पर कितना बताया जाए। फिर पूछें तो और मिलता है।'],
  ['One word', 'ایک لفظ', 'एक लफ़्ज़'], ['A few words', 'چند الفاظ', 'कुछ लफ़्ज़'], ['A long phrase', 'لمبا حصہ', 'लंबा हिस्सा'],
  ['“Read my āyah for me”', '“میری آیت پڑھ دیں”', '“मेरी आयत पढ़ दें”'],
  ['Once it has been read to you, carry on from the next āyah, or say it yourself first.', 'آیت سنانے کے بعد اگلی آیت سے چلیں، یا پہلے آپ خود پڑھیں۔', 'आयत सुनाने के बाद अगली आयत से चलें, या पहले आप ख़ुद पढ़ें।'],
  ['Move on', 'آگے بڑھیں', 'आगे बढ़ें'], ['I’ll say it too', 'میں بھی پڑھوں', 'मैं भी पढ़ूँ'],
  ['If you go quiet in your āyah', 'اگر آپ اپنی آیت میں خاموش ہو جائیں', 'अगर आप अपनी आयत में चुप हो जाएँ'],
  ['Only when you take turns: wait for you, or tell you after 8 seconds that there is more of it.', 'صرف باری باری میں: آپ کا انتظار کرے، یا 8 سیکنڈ بعد بتائے کہ آیت ابھی باقی ہے۔', 'सिर्फ़ बारी-बारी में: आपका इंतज़ार करे, या 8 सेकंड बाद बताए कि आयत अभी बाक़ी है।'],
  ['Wait', 'انتظار کرے', 'इंतज़ार करे'], ['Tell me', 'مجھے بتائے', 'मुझे बताए'],
  ['A closing duʿāʾ', 'اختتامی دعا', 'आख़िरी दुआ'], ['A few words when a session ends. Your slips are never read out.', 'نشست ختم ہونے پر چند الفاظ۔ آپ کی غلطیاں کبھی پڑھ کر نہیں سنائی جاتیں۔', 'बैठक ख़त्म होने पर कुछ शब्द। आपकी ग़लतियाँ कभी पढ़कर नहीं सुनाई जातीं।'],
  ['Daily plan', 'روزانہ کا منصوبہ', 'रोज़ का प्लान'],
  ['Choose the juz you have memorised and how much to revise a day. It brings up what is due.', 'حفظ کیے ہوئے پارے اور روزانہ کی مقدار چنیں۔ جو دہرانا ہے وہ خود سامنے آ جائے گا۔', 'याद किए हुए पारे और रोज़ की मात्रा चुनें। जो दोहराना है वह ख़ुद सामने आ जाएगा।'],
  ['Half a juz', 'آدھا پارہ', 'आधा पारा'], ['One', 'ایک', 'एक'], ['Two', 'دو', 'दो'], ['Three', 'تین', 'तीन'],
  ['What you can say', 'آپ کیا کہہ سکتے ہیں (انگریزی میں)', 'आप क्या कह सकते हैं (अंग्रेज़ी में)'],
  ['Say it after a short pause, in your own words, as you would to a friend. These are only examples.', 'ذرا رک کر، اپنے الفاظ میں، انگریزی میں کہیں۔ یہ صرف مثالیں ہیں۔', 'ज़रा रुककर, अपने शब्दों में, अंग्रेज़ी में कहें। ये सिर्फ़ मिसालें हैं।'],
  ['Credits', 'حوالہ جات', 'श्रेय'], ['Text', 'متن', 'टेक्स्ट'],
  ['Listen', 'سنیں', 'सुनें'], ['Listening', 'سن رہا ہے', 'सुन रहा है'], ['Your turn', 'آپ کی باری', 'आपकी बारी'], ['My turn', 'میری باری', 'मेरी बारी'],
  ['Paused', 'رکا ہوا', 'रुका हुआ'], ['Paused. Tap anywhere to carry on', 'رکا ہوا۔ آگے چلنے کے لیے کہیں بھی دبائیں', 'रुका हुआ। आगे चलने के लिए कहीं भी दबाएँ'],
  ['Next', 'اگلا', 'अगला'], ['From here', 'یہاں سے', 'यहाँ से'], ['From the start', 'شروع سے', 'शुरू से'],
  ['Try that again', 'دوبارہ پڑھیں', 'फिर से पढ़ें'], ['Recite from here', 'یہاں سے پڑھیں', 'यहाँ से पढ़ें'],
  ['Waiting for the microphone', 'مائیک کا انتظار', 'माइक का इंतज़ार'],
  ['If it does not hear you, end the session and start again', 'اگر آواز نہ سنی جائے تو نشست ختم کر کے دوبارہ شروع کریں', 'अगर आवाज़ न सुनी जाए तो बैठक ख़त्म करके फिर शुरू करें'],
  ['I cannot hear the microphone. End the session and start again', 'مائیک سے آواز نہیں آ رہی۔ نشست ختم کر کے دوبارہ شروع کریں', 'माइक से आवाज़ नहीं आ रही। बैठक ख़त्म करके फिर शुरू करें'],
  ['That could not be played without signal', 'انٹرنیٹ کے بغیر یہ نہیں چل سکا', 'बिना इंटरनेट के यह नहीं चल सका'],
  ['Solid. Carry on', 'پکا ہو گیا۔ آگے پڑھیں', 'पक्का हो गया। आगे पढ़ें'], ['Noted', 'لکھ لیا', 'नोट कर लिया'],
  ['Start reciting', 'تلاوت شروع کریں', 'तिलावत शुरू करें'],
  ['or say “juz twenty-seven”', 'یا کہیں “juz twenty-seven”', 'या कहें “juz twenty-seven”'], ['or say “start me off”', 'یا کہیں “start me off”', 'या कहें “start me off”'],
  ['End session', 'نشست ختم کریں', 'बैठक ख़त्म करें'], ['last āyah', 'آخری آیت', 'आख़िरी आयत'],
  ['Your', 'آپ کی', 'आपकी'], ['session', 'نشست', 'बैठक'], ['Go over these', 'انہیں دہرائیں', 'इन्हें दोहराएँ'], ['Revise again', 'دوبارہ دہرائیں', 'फिर से दोहराएँ'],
  ['Time', 'وقت', 'समय'], ['Āyāt recited', 'پڑھی گئی آیات', 'पढ़ी गई आयतें'], ['Corrections', 'تصحیحات', 'सुधार'], ['Prompts', 'اشارے', 'इशारे'],
  ['Mā shāʾ Allāh, no slips', 'ماشاء اللہ، کوئی غلطی نہیں', 'माशा अल्लाह, कोई ग़लती नहीं'], ['Nothing was heard', 'کچھ سنائی نہیں دیا', 'कुछ सुनाई नहीं दिया'],
  ['Nothing to go over from this session.', 'اس نشست سے دہرانے کو کچھ نہیں۔', 'इस बैठक से दोहराने को कुछ नहीं।'],
  ['Hold the phone or laptop a little closer, and start with a full āyah.', 'فون یا لیپ ٹاپ ذرا قریب رکھیں اور پوری آیت سے شروع کریں۔', 'फ़ोन या लैपटॉप थोड़ा पास रखें और पूरी आयत से शुरू करें।'],
  ['No recitation was picked up this time.', 'اس بار کوئی تلاوت سنائی نہیں دی۔', 'इस बार कोई तिलावत सुनाई नहीं दी।'],
  ['Corrected', 'تصحیح ہوئی', 'सुधारा गया'], ['Prompted', 'اشارہ دیا', 'इशारा दिया'], ['Hear it', 'سنیں', 'सुनें'],
  ['From āyah', 'آیت', 'आयत'], ['Start from here', 'یہاں سے شروع کریں', 'यहाँ से शुरू करें'],
  ['No sūrah found. Try its number, or fewer letters.', 'سورت نہیں ملی۔ نمبر لکھیں یا کم حروف۔', 'सूरह नहीं मिली। नंबर लिखें या कम अक्षर।'],
  ['Like revising with a friend', 'جیسے کسی دوست کے ساتھ دہرانا', 'जैसे किसी दोस्त के साथ दोहराना'],
  ['Pick what you are revising', 'جو دہرانا ہے وہ چنیں', 'जो दोहराना है वह चुनें'],
  ['and tap Start once. Then put the phone down.', 'اور ایک بار “شروع کریں” دبائیں۔ پھر فون رکھ دیں۔', 'और एक बार “शुरू करें” दबाएँ। फिर फ़ोन रख दें।'],
  ['Recite aloud', 'بلند آواز سے پڑھیں', 'ज़ोर से पढ़ें'],
  ['from anywhere in it. Pause as long as you like. A slip gets a soft tone and the word to go back to. Slip again and you hear the right words.', 'اس میں کہیں سے بھی۔ جتنا چاہیں ٹھہریں۔ غلطی پر ہلکی آواز آتی ہے اور وہ لفظ بتایا جاتا ہے جہاں سے دوبارہ پڑھنا ہے۔ پھر غلطی ہو تو صحیح الفاظ سنائے جاتے ہیں۔', 'उसमें कहीं से भी। जितना चाहें ठहरें। ग़लती पर हल्की आवाज़ आती है और वह लफ़्ज़ बताया जाता है जहाँ से दोबारा पढ़ना है। फिर ग़लती हो तो सही लफ़्ज़ सुनाए जाते हैं।'],
  ['Stuck? Say “next”', 'اٹک گئے؟ “next” کہیں', 'अटक गए? “next” कहें'],
  ['or tap anywhere. Keep the screen on: it cannot listen while the phone is locked.', 'یا کہیں بھی دبائیں۔ اسکرین آن رکھیں: فون لاک ہو تو یہ سن نہیں سکتا۔', 'या कहीं भी दबाएँ। स्क्रीन चालू रखें: फ़ोन लॉक हो तो यह सुन नहीं सकता।'],
  ['Talk to it', 'اس سے بات کریں', 'इससे बात करें'],
  ['as you would to a friend. “Test me”, “what’s the whole āyah?”, “let’s do Sūrah Yā Sīn”. Your voice is heard on this device only: nothing is recorded or sent.', 'جیسے دوست سے، انگریزی میں۔ “Test me”، “what’s the whole āyah?”، “let’s do Sūrah Yā Sīn”۔ آپ کی آواز صرف اسی ڈیوائس پر سنی جاتی ہے: نہ ریکارڈ ہوتی ہے نہ بھیجی جاتی ہے۔', 'जैसे दोस्त से, अंग्रेज़ी में। “Test me”, “what’s the whole āyah?”, “let’s do Sūrah Yā Sīn”। आपकी आवाज़ सिर्फ़ इसी डिवाइस पर सुनी जाती है: न रिकॉर्ड होती है, न भेजी जाती है।'],
  ['Got it', 'ٹھیک ہے', 'ठीक है'], ['Close', 'بند کریں', 'बंद करें'],
  ['its name: say it first and it knows you mean it, not the car', 'اس کا نام: پہلے یہ کہیں تو وہ سمجھ جاتا ہے کہ آپ اسی سے بات کر رہے ہیں', 'उसका नाम: पहले यह कहें तो वह समझ जाता है कि आप उसी से बात कर रहे हैं'],
  ['a few words to get you going, then more if you ask again', 'آگے چلنے کو چند الفاظ، دوبارہ پوچھیں تو مزید', 'आगे चलने के लिए कुछ लफ़्ज़, फिर पूछें तो और'],
  ['the āyah you are in, read to you', 'جس آیت میں آپ ہیں، وہ پڑھ کر سنائی جاتی ہے', 'जिस आयत में आप हैं, वह पढ़कर सुनाई जाती है'],
  ['the āyah before, or how the next one begins', 'پچھلی آیت، یا اگلی کیسے شروع ہوتی ہے', 'पिछली आयत, या अगली कैसे शुरू होती है'],
  ['once more, or from the āyah before', 'ایک بار پھر، یا پچھلی آیت سے', 'एक बार फिर, या पिछली आयत से'],
  ['whether it heard a slip, or taking back a wrong correction', 'غلطی سنی گئی یا نہیں، یا غلط تصحیح واپس لینا', 'ग़लती सुनी गई या नहीं, या ग़लत सुधार वापस लेना'],
  ['told aloud', 'آواز سے (انگریزی میں) بتایا جاتا ہے', 'बोलकर (अंग्रेज़ी में) बताया जाता है'],
  ['told aloud, and the reading goes on', 'آواز سے (انگریزی میں) بتایا جاتا ہے، اور پڑھنا جاری رہتا ہے', 'बोलकर (अंग्रेज़ी में) बताया जाता है, और पढ़ना जारी रहता है'],
  ['āyah by āyah, until you recite or say stop', 'آیت بہ آیت، جب تک آپ پڑھنے نہ لگیں یا stop نہ کہیں', 'आयत-दर-आयत, जब तक आप पढ़ने न लगें या stop न कहें'],
  ['when you take turns: hand over, leave yours to the reciter, or check', 'باری باری میں: باری دیں، اپنی آیت قاری پر چھوڑیں، یا جانچیں', 'बारी-बारी में: बारी दें, अपनी आयत क़ारी पर छोड़ें, या जाँचें'],
  ['on from there without reciting it', 'اسے پڑھے بغیر آگے', 'उसे पढ़े बिना आगे'],
  ['jump anywhere', 'کہیں بھی جائیں', 'कहीं भी जाएँ'],
  ['move around', 'آگے پیچھے جائیں', 'आगे-पीछे जाएँ'],
  ['the āyah on the screen, or not', 'آیت اسکرین پر دکھانا یا نہیں', 'आयत स्क्रीन पर दिखाना या नहीं'],
  ['where your last session stopped', 'جہاں پچھلی نشست رکی تھی', 'जहाँ पिछली बैठक रुकी थी'],
  ['back to where you were', 'وہیں واپس جہاں آپ تھے', 'वहीं वापस जहाँ आप थे'],
  ['from the sūrah, the juz or the whole Qur’an', 'سورت، پارے یا پورے قرآن سے', 'सूरह, पारे या पूरे क़ुरआन से'],
  ['your slips, one at a time or just named', 'آپ کی غلطیاں، ایک ایک کر کے یا صرف نام', 'आपकी ग़लतियाँ, एक-एक करके या सिर्फ़ नाम'],
  ['practise in other ways, or go back to reciting', 'دوسرے طریقوں سے مشق، یا واپس تلاوت', 'दूसरे तरीक़ों से अभ्यास, या वापस तिलावत'],
  ['repeated with you until it is solid', 'پکا ہونے تک آپ کے ساتھ دہرایا جاتا ہے', 'पक्का होने तक आपके साथ दोहराया जाता है'],
  ['a slip is told at the end of the āyah', 'غلطی آیت کے آخر میں بتائی جاتی ہے', 'ग़लती आयत के आख़िर में बताई जाती है'],
  ['notes your slips and says nothing until you ask', 'غلطیاں لکھتا رہتا ہے، پوچھنے تک کچھ نہیں کہتا', 'ग़लतियाँ नोट करता है, पूछने तक कुछ नहीं कहता'],
  ['how you are corrected', 'تصحیح کا طریقہ', 'सुधार का तरीक़ा'],
  ['how you are read to', 'پڑھ کر سنانے کا طریقہ', 'पढ़कर सुनाने का तरीक़ा'],
  ['suggests a juz that is due', 'دہرانے والا کوئی پارہ تجویز کرتا ہے', 'दोहराने वाला कोई पारा सुझाता है'],
  ['ends it, with a short summary', 'مختصر خلاصے کے ساتھ ختم کرتا ہے', 'छोटे सार के साथ ख़त्म करता है'],
  ['Your own words for “next”', '“next” کے لیے آپ کے اپنے الفاظ', '“next” के लिए आपके अपने शब्द'],
  ['Your revision companion', 'آپ کا دہرائی کا ساتھی', 'आपका दोहराई का साथी'],
  ['Recitation is recognised on your device. Model:', 'تلاوت آپ کی ڈیوائس پر ہی پہچانی جاتی ہے۔ ماڈل:', 'तिलावत आपके डिवाइस पर ही पहचानी जाती है। मॉडल:'],
];
const N = (x) => x.replace(/\s+/g, ' ').trim();
const DICT = new Map(T.map(([en, ur, hi]) => [N(en), { ur, hi }]));
// Sentences with a number or a sūrah's name inside them.
const P = [
  [/^Getting ready… (\d+)%$/, (m) => `تیاری ہو رہی ہے… ${m[1]}%`, (m) => `तैयारी हो रही है… ${m[1]}%`],
  [/^One download of (\d+) MB, the first time only\. It stays on this device after that\.(.*)$/, (m) => `صرف پہلی بار ${m[1]} MB ڈاؤن لوڈ ہوگا۔ اس کے بعد یہ اسی ڈیوائس پر رہتا ہے۔`, (m) => `सिर्फ़ पहली बार ${m[1]} MB डाउनलोड होगा। उसके बाद यह इसी डिवाइस पर रहता है।`],
  [/^āyah (\d+)$/, (m) => `آیت ${m[1]}`, (m) => `आयत ${m[1]}`],
  [/^(\d+) left$/, (m) => `${m[1]} باقی`, (m) => `${m[1]} बाक़ी`],
  [/^Juz (\d+)$/, (m) => `پارہ ${m[1]}`, (m) => `पारा ${m[1]}`],
  [/^Juz (\d+), first half$/, (m) => `پارہ ${m[1]}، پہلا نصف`, (m) => `पारा ${m[1]}, पहला आधा`],
  [/^Juz (\d+), second half$/, (m) => `پارہ ${m[1]}، دوسرا نصف`, (m) => `पारा ${m[1]}, दूसरा आधा`],
  [/^Saving… (\d+)%$/, (m) => `محفوظ ہو رہا ہے… ${m[1]}%`, (m) => `सेव हो रहा है… ${m[1]}%`],
  [/^Due today, last revised (\d+) days? ago$/, (m) => `آج دہرانا ہے، آخری بار ${m[1]} دن پہلے`, (m) => `आज दोहराना है, पिछली बार ${m[1]} दिन पहले`],
  [/^Corrected (\d+) times$/, (m) => `${m[1]} بار تصحیح`, (m) => `${m[1]} बार सुधारा`],
  [/^Prompted (\d+) times$/, (m) => `${m[1]} بار اشارہ`, (m) => `${m[1]} बार इशारा`],
  [/^Show all (\d+)$/, (m) => `سب ${m[1]} دکھائیں`, (m) => `सभी ${m[1]} दिखाएँ`],
];
const say = (en) => {
  const key = N(en), hit = DICT.get(key); if (hit) return hit[lang];
  for (const [re, ur, hi] of P) { const m = key.match(re); if (m) return (lang === 'ur' ? ur : hi)(m); }
  return null;
};

const SKIP = 'script,style,textarea,[lang="ar"],.zd-lang';
function words(node) {
  const box = node.parentElement; if (!box || box.closest(SKIP) || !/[A-Za-z]/.test(node.data)) return;
  const out = say(node.data); if (out === null) return;
  node.data = node.data.match(/^\s*/)[0] + out + node.data.match(/\s*$/)[0]; box.setAttribute('lang', lang);
}
function labels(e) {
  for (const a of ['aria-label', 'placeholder', 'title']) { const v = e.getAttribute(a); if (v && /[A-Za-z]/.test(v)) { const out = say(v); if (out !== null) e.setAttribute(a, out); } }
}
function walk(root) {
  if (root.nodeType === 3) return words(root);
  if (root.nodeType !== 1) return;
  labels(root); root.querySelectorAll('[aria-label],[placeholder],[title]').forEach(labels);
  const all = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n; (n = all.nextNode());) words(n);
}

const NOTE = { ur: 'اسکرین اردو میں ہے۔ تلاوت عربی میں کریں۔ آواز سے حکم دینا اور جواب سننا صرف انگریزی میں ہے؛ اگلا لفظ سننے کے لیے اسکرین پر کہیں بھی دبائیں۔', hi: 'स्क्रीन हिन्दी में है। तिलावत अरबी में करें। बोलकर हुक्म देना और जवाब सुनना सिर्फ़ अंग्रेज़ी में है; अगला लफ़्ज़ सुनने के लिए स्क्रीन पर कहीं भी दबाएँ।' };
function picker() {
  const home = document.getElementById('home'); if (!home) return;
  const box = document.createElement('div'); box.className = 'zd-lang'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Language');
  for (const [k, name] of LANGS) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.lang = k; b.setAttribute('aria-pressed', String(k === lang));
    b.onclick = () => {
      if (k === lang) return;
      try { localStorage.setItem(KEY, k); } catch {}
      // The page starts again in that language; a language named in the address would otherwise win.
      const u = new URL(location.href), h = new URLSearchParams(u.hash.slice(1)); if (h.has('lang')) { h.set('lang', k); u.hash = h.toString(); history.replaceState(null, '', u); }
      location.reload();
    };
    box.append(b);
  }
  home.prepend(box);
  if (NOTE[lang]) { const p = document.createElement('p'); p.className = 'zd-note'; p.lang = lang; p.textContent = NOTE[lang]; box.after(p); }
}

picker();
if (lang !== 'en') {
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') words(m.target);
      else if (m.type === 'attributes') labels(m.target);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'placeholder', 'title'] });
}
