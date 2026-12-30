# Hindi sentences of the helpline: please check

*(Made by `pnpm hindi` from `src/lib/voice/say.ts`. Do not edit the texts here. Write only in the last two columns.)*

**Nobody who speaks Hindi as a first language has read these 66 sentences yet.** Until that has happened, the page `/call` says so, and the demo uses English.

What to do, about 15 minutes:

1. Read each Hindi sentence aloud. It is spoken to a caller, so it must sound natural and polite.
2. Write "ok" in the fourth column, or a better sentence in the fifth.
3. `{1}` and `{2}` stand for a number, a name or a remark. They must stay in the sentence.
4. The names of the problems ("Pothole") and the reply of the department stay in English. Is that clear enough for a caller?
5. Somebody copies the corrections into `src/lib/voice/say.ts`, runs `pnpm hindi` and `pnpm test`, and then sets `VOICE_HI_REVIEWED` to `true` in `wrangler.jsonc`.

Checked by: ______________________  Date: ______________

| id | English | Hindi | ok? | fix |
|---|---|---|---|---|
| welcome | Welcome to Glass Wall, a student prototype. This is not a government service. | ग्लास वॉल में आपका स्वागत है। यह छात्रों का प्रोटोटाइप है, सरकारी सेवा नहीं। | | |
| privacy | Please do not say real names or phone numbers. We do not record sound. We keep your words as text for seven days, and a filed complaint until the demo is reset. | कृपया असली नाम या फ़ोन नंबर न बताइए। आवाज़ रिकॉर्ड नहीं होती। आपके शब्द लिखित रूप में सात दिन रखे जाते हैं, और दर्ज शिकायत डेमो रीसेट होने तक। | | |
| consent | Do you agree? Say yes or no. | क्या आप सहमत हैं? हाँ या नहीं बोलिए। | | |
| purpose | What would you like to do: report a problem, or answer about a case you reported before? | आप क्या करना चाहते हैं: नई समस्या बताना, या पहले दर्ज मामले के बारे में जवाब देना? | | |
| what | What happened? Please say what is wrong and where, in one or two sentences. | क्या हुआ है? एक या दो वाक्यों में बताइए कि क्या खराब है और कहाँ। | | |
| where | Which ward or neighbourhood in Bengaluru is it in? | यह बेंगलुरु के किस वार्ड या इलाके में है? | | |
| which | More than one ward fits: {1}. Which one is it? | एक से ज़्यादा वार्ड मिलते हैं: {1}। इनमें से कौन सा? | | |
| when | Since when has this been a problem? | यह समस्या कब से है? | | |
| department | Which service is it about: roads, water, electricity, health, pension, bank, post or railway? | यह किस सेवा के बारे में है: सड़क, पानी, बिजली, स्वास्थ्य, पेंशन, बैंक, डाक या रेल? | | |
| category | Which of these fits best: {1}? | इनमें से सबसे सही क्या है: {1}? | | |
| urgency | Is it dangerous right now, for example a live wire or an open manhole? Say yes or no. | क्या अभी खतरा है, जैसे खुला बिजली का तार या खुला मैनहोल? हाँ या नहीं बोलिए। | | |
| check | Let me read it back. | मैं दोहराती हूँ। | | |
| problem | Problem: {1}. | समस्या: {1}। | | |
| place | Place: {1}. | जगह: {1}। | | |
| since | Since: {1}. | कब से: {1}। | | |
| urgent | It is dangerous right now, so the department gets two days. | अभी खतरा है, इसलिए विभाग के पास दो दिन हैं। | | |
| notUrgent | It is not dangerous right now, so the department gets five days. | अभी खतरा नहीं है, इसलिए विभाग के पास पाँच दिन हैं। | | |
| words | Your words: {1} | आपके शब्द: {1} | | |
| right | Is this right? Say yes to file it, or no to change something. | क्या यह सही है? दर्ज करने के लिए हाँ बोलिए, बदलने के लिए नहीं बोलिए। | | |
| change | What shall I change: the problem, the place, the time or the danger? | क्या बदलना है: समस्या, जगह, समय या खतरा? | | |
| own | You already reported something similar. Its number is {1}. Is this the same problem? | आपने ऐसी ही शिकायत पहले दर्ज की है। उसका नंबर {1} है। क्या यह वही समस्या है? | | |
| other | Somebody in this ward already reported something similar. Its number is {1}. Is it the same problem? | इस वार्ड में किसी ने ऐसी ही शिकायत पहले दर्ज की है। उसका नंबर {1} है। क्या यह वही समस्या है? | | |
| sameDone | Then that case goes on, and there is nothing more to do. Its number is {1}. Use the code from your first call to answer about it. | तो वही मामला आगे चलेगा, आपको और कुछ नहीं करना है। उसका नंबर {1} है। जवाब देने के लिए पहली कॉल में मिला कोड इस्तेमाल कीजिए। | | |
| joined | You are counted. {2} people have reported this problem. The number of the case is {1}. You can follow it on its public page. Only the person who filed it can say that it is fixed. | आपको जोड़ लिया गया है। {2} लोगों ने यह समस्या बताई है। मामले का नंबर {1} है। आप उसे उसके सार्वजनिक पेज पर देख सकते हैं। ठीक हुआ या नहीं, यह केवल शिकायत दर्ज करने वाला व्यक्ति बता सकता है। | | |
| filed | Your complaint is filed. Its number is {1}. | आपकी शिकायत दर्ज हो गई है। उसका नंबर {1} है। | | |
| code | Your secret code is {1}. Please write both down. We cannot tell you the code again. | आपका गुप्त कोड {1} है। कृपया दोनों लिख लीजिए। कोड दोबारा नहीं बताया जा सकता। | | |
| office | The office responsible is: {1}. | ज़िम्मेदार कार्यालय: {1}। | | |
| phone | Its public number is {1}. | उसका सार्वजनिक नंबर {1} है। | | |
| helpline | We found no public number of this office. The {1} has the number {2}. | इस कार्यालय का सार्वजनिक नंबर नहीं मिला। {1} का नंबर {2} है। | | |
| later | When the department says that the work is done, call us again. Say your number and your code, and tell us whether it was really fixed. | जब विभाग कहे कि काम हो गया है, तब दोबारा कॉल कीजिए। अपना नंबर और कोड बताइए, और बताइए कि समस्या सच में ठीक हुई या नहीं। | | |
| reference | Please say the last six digits of your case number, one by one. | कृपया अपने मामले के नंबर के आखिरी छह अंक एक एक करके बोलिए। | | |
| secret | Now say your six-digit code, one digit at a time. | अब अपना छह अंकों का कोड एक एक अंक करके बोलिए। | | |
| noMatch | That number and that code do not belong together. Let us try again. | यह नंबर और यह कोड आपस में नहीं मिलते। फिर से कोशिश करते हैं। | | |
| claim | The department says: {1} | विभाग का कहना है: {1} | | |
| fixed | Is it really fixed? Say yes, no, or partly. | क्या यह सच में ठीक हो गया है? हाँ, नहीं या आधा बोलिए। | | |
| sureYes | You said: yes, it is fixed. Shall I record that? Say yes or no. | आपने कहा: हाँ, ठीक हो गया है। क्या मैं यह दर्ज करूँ? हाँ या नहीं बोलिए। | | |
| sureNo | You said: no, it is not fixed. Shall I record that? Say yes or no. | आपने कहा: नहीं, ठीक नहीं हुआ है। क्या मैं यह दर्ज करूँ? हाँ या नहीं बोलिए। | | |
| surePartly | You said: it is only partly fixed. Shall I record that? Say yes or no. | आपने कहा: केवल आधा ठीक हुआ है। क्या मैं यह दर्ज करूँ? हाँ या नहीं बोलिए। | | |
| proven | Thank you. The case now counts as proven, because you confirmed it. | धन्यवाद। आपकी पुष्टि से यह मामला अब साबित माना जाएगा। | | |
| reopened | Thank you. The case is open again and went to the {1}. An e-mail to the responsible office is ready and waits for a person to approve it. | धन्यवाद। मामला फिर से खुल गया है और {1} के पास गया है। ज़िम्मेदार कार्यालय के लिए ईमेल तैयार है। भेजने से पहले एक व्यक्ति उसे मंज़ूर करेगा। | | |
| question | The department has a question for you: {1} | विभाग का आपसे एक सवाल है: {1} | | |
| answer | Please answer in one or two sentences. | कृपया एक या दो वाक्यों में जवाब दीजिए। | | |
| answered | Thank you. The officer has your answer, and the time limit runs again. | धन्यवाद। आपका जवाब अधिकारी को मिल गया है, और समय सीमा फिर से चल रही है। | | |
| working | The department has not said yet that the work is done. If it misses the time limit, the case moves up by itself. Please call again later. | विभाग ने अभी नहीं कहा है कि काम हो गया है। समय सीमा निकल जाने पर मामला अपने आप ऊपर जाता है। कृपया बाद में फिर कॉल कीजिए। | | |
| provenBefore | You already confirmed that this case is fixed. There is nothing more to do. | आप पहले ही बता चुके हैं कि यह ठीक हो गया है। अब कुछ नहीं करना है। | | |
| tooLate | The seven days to answer are over. The case is closed, but it counts as not proven. | जवाब देने के सात दिन पूरे हो चुके हैं। मामला बंद है, पर उसे साबित नहीं माना जाता। | | |
| yesNo | Sorry, I need a clear yes or no. | माफ़ कीजिए, कृपया साफ़ हाँ या नहीं बोलिए। | | |
| more | Sorry, I need a little more. Please say it in a full sentence. | माफ़ कीजिए, थोड़ा और बताइए। कृपया पूरा वाक्य बोलिए। | | |
| notClear | Sorry, I did not understand that. | माफ़ कीजिए, मैं समझ नहीं पाई। | | |
| noArea | Sorry, I do not know that area. Please say the ward or a neighbourhood, for example Indiranagar or Jayanagar. | माफ़ कीजिए, यह इलाका मुझे नहीं मिला। कृपया वार्ड या मोहल्ले का नाम बोलिए, जैसे इंदिरानगर या जयनगर। | | |
| refused | That is fine. We have stored nothing that you said. Goodbye. | ठीक है। आपकी कही कोई बात नहीं रखी गई है। नमस्ते। | | |
| webForm | I am sorry, this does not work by voice. Please use the form on the website. Nothing was filed. | माफ़ कीजिए, आवाज़ से यह नहीं हो पा रहा है। कृपया वेबसाइट का फ़ॉर्म इस्तेमाल कीजिए। कुछ भी दर्ज नहीं हुआ है। | | |
| nothing | Nothing was filed or changed. You can call again at any time. Goodbye. | कुछ भी दर्ज या बदला नहीं गया है। आप कभी भी दोबारा कॉल कर सकते हैं। नमस्ते। | | |
| limit | There were too many calls or tries from your connection. Please try again later. Nothing was filed. | आपके कनेक्शन से बहुत ज़्यादा कॉल या कोशिशें हुई हैं। कृपया बाद में कोशिश कीजिए। कुछ भी दर्ज नहीं हुआ है। | | |
| bye | Goodbye. | नमस्ते। | | |
| yes | Yes | हाँ | | |
| no | No | नहीं | | |
| partly | Partly | आधा | | |
| unknown | I do not know | पता नहीं | | |
| pickReport | Report a problem | नई समस्या बताना | | |
| pickAnswer | Answer about a case | मामले के बारे में जवाब | | |
| pickWhat | The problem | समस्या | | |
| pickWhere | The place | जगह | | |
| pickWhen | The time | समय | | |
| pickUrgency | The danger | खतरा | | |
| sample (page /call/check) | The street light near the park is off. | पार्क के पास की बत्ती बंद है। | | |
