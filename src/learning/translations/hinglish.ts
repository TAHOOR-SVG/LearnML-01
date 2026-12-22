import type { HinglishLessonTranslation } from '../types/curriculum';

const HINGLISH_TRANSLATIONS: Record<string, HinglishLessonTranslation> = {
  'm01-intro-ai::what-is-ai': {
    title: 'Artificial Intelligence (AI) Kya Hai?',
    openingQuestion:
      'Jab Google Maps ghar se nikalne se pehle hi traffic jam predict kar leta hai, toh kya yeh magic hai ya pattern math?',
    explanation: [
      'Artificial Intelligence (AI) computer science ka woh bada field hai jahan hum aise software banate hain jo insaanon jaisi samajhdari wale kaam kar sakein — jaise handwriting padhna, spam message pakadna, ya raasta suggest karna.',
      'Purane AI systems human-likhe fixed rules par chalte the ("agar speed 12 km/h se kam ho toh red dikhao"). Aaj ka modern AI zyada tar Machine Learning use karta hai jisme computer hazaaron examples dekh kar khud patterns seekhta hai.',
    ],
    analogy: {
      title: 'Cricket Field Placement Analogy',
      scenario:
        'Ek naya captain purani rule-book dekh kar fielders khada karta hai. Ek smart analyst batter ke pichle 500 shots ka data dekh kar field set karta hai — rules se data-based decision lena hi AI ka evolution hai.',
    },
    howItWorksSteps: [
      'Inputs ko dhyan se padhna (pixels, text, coordinates, ya sensors).',
      'Human rules ya data se seekhe mathematical patterns apply karna.',
      'Final decision, probability score, ya recommendation dena.',
    ],
    commonMistake: {
      title: 'AI ko human dimaag ya feelings samajhna',
      mistake: 'Yeh maanna ki har AI software insaanon ki tarah emotions aur sach-jhooth samajhta hai.',
      correction:
        'AI models data par math optimise karte hain — unke paas asli consciousness ya personal feelings nahi hoti.',
    },
    keyTakeaway:
      'AI smart software banane ka bada goal hai, aur examples se seekhna (ML) uska sabse powerful tarika hai.',
  },
  'm01-intro-ai::traditional-vs-ml': {
    title: 'Traditional Programming vs Machine Learning',
    openingQuestion:
      'Har insaan ke haath se likhe "7" ko pehchanne ke liye aap haath se kitne if-else statements likhoge?',
    explanation: [
      'Traditional coding mein programmer khud strict rules likhta hai: Data + Rules -> Output. Tax ya GPA calculate karne ke liye yeh 100% perfect hai kyunki formula fix hota hai.',
      'Lekin handwriting ya real spam messages roz badalte hain. Machine Learning flow ko ulta kar deta hai: Data + Sahi Answers -> Model khud Rules discover karta hai.',
    ],
    analogy: {
      title: 'Checklist vs Taste Karke Seekhna',
      scenario:
        'Traditional code ek fixed recipe card hai. Machine Learning 500 dishes aur unke star ratings taste karke khud samajhta hai kaunsa masala balance best hai.',
    },
    keyTakeaway:
      'Fixed formulas ke liye traditional code use karein; messy real-world patterns ke liye Machine Learning best hai.',
  },
  'm01-intro-ai::ai-ml-dl': {
    title: 'AI vs Machine Learning vs Deep Learning',
    openingQuestion:
      'Kya har Machine Learning model ko Deep Learning kehte hain, ya inke beech clear difference hai?',
    explanation: [
      'Yeh teen concentric circles ki tarah hain: sabse bahar AI (smart behaviour ka poora field), uske andar Machine Learning (data se seekhna), aur uske andar Deep Learning (multi-layer neural networks).',
      'Har task ke liye heavy Deep Learning zaroori nahi hoti — kai baar Simple KNN ya Naive Bayes fast aur crisp results dete hain.',
    ],
    keyTakeaway:
      'AI sabse bada circle hai -> uske andar ML -> uske andar multi-layer Deep Learning aati hai.',
  },
  'm01-intro-ai::what-is-ml': {
    title: 'Machines Examples Se Kaise Seekhti Hain',
    openingQuestion:
      'Bina ek bhi if-else likhe ek computer kaise samajhta hai ki yeh message Spam hai ya Safe?',
    explanation: [
      'Training ke waqt model hazaaron labelled examples dekhta hai, apni guess check karta hai, aur galti (loss) dekh kar weights ko thoda-thoda adjust karta hai.',
      'Baar-baar galti sudhaarne ke baad weights itne sharp ho jaate hain ki bilkul naye unseen messages par bhi sahi guess lagta hai.',
    ],
    keyTakeaway:
      'Machine Learning guess -> error measure -> weight update loop repeat karke examples se generalize karti hai.',
  },
  'm01-intro-ai::types-of-ml': {
    title: 'Machine Learning Ke Types',
    openingQuestion:
      'Har problem ke paas ready answer sheet nahi hoti — toh ML teen alag tarikon se kaise seekhta hai?',
    explanation: [
      '1) Supervised Learning: Data ke saath sahi labels hote hain (digits 0–9, spam/safe). 2) Unsupervised Learning: Bina labels ke natural groups dhoondhna (customer segments). 3) Reinforcement Learning: Environment mein actions lekar reward/penalty se seekhna.',
    ],
    keyTakeaway:
      'Labels ho toh Supervised, sirf hidden groups chahiye toh Unsupervised, aur trial-feedback ke liye Reinforcement Learning.',
  },
  'm01-intro-ai::real-life-apps': {
    title: 'Daily Life Mein Real AI Applications',
    openingQuestion:
      'Subah phone unlock karne se lekar raat ko movie choose karne tak AI aapki kin cheezon mein kaam karta hai?',
    explanation: [
      'SMS Spam filtering (Learnbit Lab 02), Movie genre cosine similarity (Learnbit Lab 03), handwriting reading (Learnbit Lab 01), traffic routing aur fraud alerts sab clear real examples hain.',
    ],
    keyTakeaway:
      'Aap roz ML use karte hain — handwriting vision, spam NLP aur recommendation systems iske sabse common examples hain.',
  },
  'm01-intro-ai::why-machines-make-mistakes': {
    title: 'Machines Galtiyan Kyun Karti Hain',
    openingQuestion:
      'Agar model ne 97% accuracy paayi, toh phir kuch aasaan examples par bhi woh ajeeb galti kyun karta hai?',
    explanation: [
      'Models sirf apne training data jaisi situation par accha perform karte hain. Agar data incomplete hai, biased hai, ya user ne bilkul naya edge-case bheja hai toh model confident galat guess kar sakta hai.',
    ],
    keyTakeaway:
      'ML probabilities par chalta hai, perfection par nahi — skewed data aur unseen inputs mistakes laate hain.',
  },
  'm01-intro-ai::responsible-use-ai': {
    title: 'AI Ka Zimmedar (Responsible) Use',
    openingQuestion:
      'Important decisions — jaise loan, hiring ya healthcare — mein blind AI trust khatarnak kyun ho sakta hai?',
    explanation: [
      'Responsible AI ka matlab hai fairness check karna, personal data safe rakhna, decision ke peeche reason samjhana, aur insaanon ko final review authority dena.',
    ],
    keyTakeaway:
      'Good ML engineers sirf accuracy nahi dekhte — privacy, fairness aur human safety sabse upar rakhte hain.',
  },
  'm03-math-ml::why-math-matters': {
    title: 'ML Mein Math Kyun Zaroori Hai',
    openingQuestion:
      'Agar libraries saari calculations kar deti hain, toh ML learners ko math intuition kyun samajhni chahiye?',
    explanation: [
      'Math aapko dark room se bahar laata hai. Jab training loss explode ho, model underfit ho ya similarity galat aaye, math samajh aane par aapko turant pata chalta hai kahan fix karna hai.',
    ],
    keyTakeaway:
      'Vectors data dikhate hain, probability uncertainty maapti hai, aur gradients error kam karte hain.',
  },
  'm04-understanding-data::features-and-labels': {
    title: 'Features (X) aur Labels (Y)',
    openingQuestion:
      'Fruit dataset mein weight aur diameter ko kya kehte hain, aur "Apple / Orange" answer ko kya kehte hain?',
    explanation: [
      'Jo input clues hum model ko dete hain unhe **Features (X)** kehte hain. Jo sahi answer model ko predict karna seekhna hota hai use **Label (Y)** kehte hain.',
    ],
    keyTakeaway:
      'Features clues (X) hain jinse model seekhta hai; Label target answer (Y) hai jo predict karna hai.',
  },
  'm04-understanding-data::train-val-test-split': {
    title: 'Train, Validation aur Test Split',
    openingQuestion:
      'Agar ek teacher exam mein bilkul wahi questions pooche jo kal class mein ratwaye the, toh kya marks asli samajh dikhate hain?',
    explanation: [
      'Data ko alag hisson mein baanta jaata hai: **Train** (seekhne ke liye), **Validation** (settings tune karne ke liye), aur **Test** (aakhri bilkul unseen exam ke liye).',
    ],
    keyTakeaway:
      'Test set ko training aur tuning se alag rakhna zaroori hai tabhi real-world accuracy sach nikalegi.',
  },
  'm05-preprocessing::normalisation-standardisation': {
    title: 'Normalisation vs Standardisation',
    openingQuestion:
      'Agar Salary lakhs mein ho (50,000) aur Age 25 ho, toh KNN distance mein kaunsi column baaki sab ko daba degi?',
    explanation: [
      'Bade scale wale numbers chhote scale wale features par haavi ho jaate hain. **Normalisation** values ko `[0, 1]` range mein laata hai, aur **Standardisation** mean `0` aur std `1` banata hai.',
    ],
    keyTakeaway:
      'Distance aur neural models ko accha rakhne ke liye features ko fair common scale par laana zaroori hai.',
  },
  'm06-supervised::intro-supervised': {
    title: 'Supervised Learning Kya Hai',
    openingQuestion:
      'Labelled data se seekhna teacher ke saath solved examples practice karne jaisa kaise hai?',
    explanation: [
      'Supervised learning mein har example ke saath true answer diya jaata hai. Learnbit ki teenon main labs (Digits, Spam, KNN) supervised examples hain.',
    ],
    keyTakeaway:
      'Supervised learning labelled (X, Y) pairs se function seekhta hai taaki naye inputs par sahi Y mile.',
  },
  'm06-supervised::regression-vs-classification': {
    title: 'Regression vs Classification',
    openingQuestion:
      'Ghar ki exact keemat predict karna aur message Spam hai ya Safe batana — dono mein kya fark hai?',
    explanation: [
      '**Classification** discrete categories choose karta hai (Spam/Safe, Digit 0–9). **Regression** continuous numbers estimate karta hai (₹45.5 Lakh, 32.4°C).',
    ],
    keyTakeaway:
      'Category chunni ho toh Classification; continuous number estimate karna ho toh Regression.',
  },
  'm06-supervised::knn': {
    title: 'K-Nearest Neighbors (KNN)',
    openingQuestion:
      'Agar naye mohalle mein ghar lena ho, toh pados ke 3 sabse paas wale gharon se andaza lagana kaisa idea hai?',
    explanation: [
      'KNN bilkul yahi karta hai: naye point ke `K` sabse paas wale training points dhoondhta hai aur majority vote se label chunta hai. Learnbit ke Playground mein `K=1` se `9` try karke dekhein!',
    ],
    keyTakeaway:
      'KNN sabse kareebi K padosiyon ke vote se predict karta hai — chhota K noisy aur bada K smooth hota hai.',
  },
  'm08-evaluation::confusion-matrix': {
    title: 'Confusion Matrix (TP, TN, FP, FN)',
    openingQuestion:
      'Sirf 99% accuracy sun kar khush hone se pehle humein yeh kyun dekhna chahiye ki model ne kaunsi galtiyan ki?',
    explanation: [
      'Confusion Matrix 4 boxes mein asli sach aur model guess compare karta hai: True Positive (sahi pakda), True Negative (sahi chhoda), False Positive (galat alarm), aur False Negative (asli case miss).',
    ],
    keyTakeaway:
      'Confusion matrix dikhata hai model exactly kis tarah ke errors kar raha hai — false alarm ya missed case.',
  },
  'm08-evaluation::precision': {
    title: 'Precision: Galat Alarm Se Bachna',
    openingQuestion:
      'Agar spam filter aapke important college admit card ko galti se Spam mein daal de, toh kaunsa metric kharab hua?',
    explanation: [
      '**Precision = TP / (TP + FP)** check karta hai ki jitne messages ko model ne Spam bola, unmein sach mein kitne Spam the. Important alerts ke liye high Precision chahiye.',
    ],
    keyTakeaway:
      'Jab False Positives (false alarms) mehnge hon, tab Precision sabse zaroori metric hota hai.',
  },
  'm08-evaluation::recall': {
    title: 'Recall: Kisi Real Case Ko Miss Na Karna',
    openingQuestion:
      'Medical screening mein agar asli bimari miss ho jaaye, toh Precision se zyada kaunsi baat risky hai?',
    explanation: [
      '**Recall = TP / (TP + FN)** dekhta hai ki duniya ke saare asli positives mein se model ne kitne pakde.',
    ],
    keyTakeaway:
      'Jab False Negatives (real positives miss karna) dangerous hon, tab Recall par dhyan dein.',
  },
  'm08-evaluation::overfitting-underfitting': {
    title: 'Overfitting vs Underfitting',
    openingQuestion:
      'Training mein 100% score aur unseen test mein sirf 65% — yeh gap kya signal deta hai?',
    explanation: [
      '**Overfitting** matlab model ne training examples ka noise tak ratta maar liya. **Underfitting** matlab model itna simple hai ki basic trend bhi nahi seekha.',
    ],
    keyTakeaway:
      'Best ML model ratta nahi maarta — woh unseen test data par clean generalize karta hai.',
  },
  'm10-deep-learning::artificial-neurons': {
    title: 'Artificial Neuron Kaise Kaam Karta Hai',
    openingQuestion:
      'Ek single neuron numbers lekar output decision tak kaise pahunchta hai?',
    explanation: [
      'Har input ko uske weight se multiply karke add karte hain, bias jodte hain, aur activation function (ReLU ya Sigmoid) se guzaar kar final signal nikalte hain.',
    ],
    keyTakeaway:
      'Artificial neuron = weighted sum + bias + non-linear activation.',
  },
  'm11-nlp::tf-idf': {
    title: 'TF-IDF: Khaas Words Ko Zyada Weight Dena',
    openingQuestion:
      'Spam filter mein "the" ya "is" ke muqable "lottery" ya "claim" word ko zyada weight kyun milta hai?',
    explanation: [
      'TF-IDF un shabdon ko boost karta hai jo kisi message mein aate hain par har normal roz ke message mein common nahi hote.',
    ],
    keyTakeaway:
      'TF-IDF aam filler shabdon ka shor kam karke meaningful words ko highlight karta hai.',
  },
  'm12-vision::filters-edge-detection': {
    title: 'Image Filters aur Edge Detection',
    openingQuestion:
      'Ek chhota 3×3 numbers ka grid image ke andar seedhi line ya edge kaise pakad leta hai?',
    explanation: [
      '3×3 kernel image ke har chhote patch par slide karke multiply-and-sum karta hai. Flat colour areas cancel ho kar 0 bante hain aur sharp edges चमक uthte hain!',
    ],
    keyTakeaway:
      'Convolution filters brightness jumps (edges) ko highlight karte hain bina pure picture ko ratte.',
  },
  'm13-genai-llm::what-is-genai': {
    title: 'Generative AI Kya Hai',
    openingQuestion:
      'Purane classifiers ke muqable Generative AI bilkul naya text ya image kaise bana leta hai?',
    explanation: [
      'Generative AI massive data se structure seekh kar ek-ek token step-by-step naya content synthesise karta hai — yeh sirf fixed answers database se copy nahi karta.',
    ],
    keyTakeaway:
      'Generative AI statistical patterns se naya content token-by-token create karta hai.',
  },
  'm13-genai-llm::rag-basics': {
    title: 'RAG (Retrieval-Augmented Generation)',
    openingQuestion:
      'Bina poora LLM retrain kiye usse aaj ki naye company rules par accurate answer kaise dilayein?',
    explanation: [
      'RAG pehle cosine similarity se verified PDFs/notes se sahi chunks dhoondhta hai aur phir LLM ko unhi chunks par base karke cited jawab likhne deta hai.',
    ],
    keyTakeaway:
      'RAG open-book exam ki tarah verified passages retrieve karke hallucinations kam karta hai.',
  },
  'm14-rl::agents-environments': {
    title: 'RL Agents aur Environments',
    openingQuestion:
      'Jab fixed answer sheet na ho toh ek robot ya game bot apni galtiyon se kaise seekhta hai?',
    explanation: [
      'Agent environment mein action leta hai, nayi state dekhta hai, aur reward ya penalty ke hisab se apni future policy better banata hai.',
    ],
    keyTakeaway:
      'Reinforcement Learning action -> state -> reward feedback loop par chalta hai.',
  },
  'm15-mlops::browser-based-ml': {
    title: 'Browser-Based ML (Learnbit Case Study)',
    openingQuestion:
      'Learnbit mein aapke banaye digits ya likhe SMS kisi server par upload kyun nahi hote?',
    explanation: [
      'Learnbit chhote pre-trained JSON artifacts browser mein laakar aapke hi device par instant predictions chalata hai — zero API cost, instant speed, aur complete local privacy!',
    ],
    keyTakeaway:
      'Compact client-side ML browser mein hi fast, offline-ready aur completely private inference deta hai.',
  },
  'm16-responsible::fairness-and-bias': {
    title: 'Algorithmic Fairness aur Data Bias',
    openingQuestion:
      'Agar total accuracy 95% ho, toh kya phir bhi model kisi ek community ya group par unfair errors kar sakta hai?',
    explanation: [
      'Haan! Agar training data mein kuch groups kam the ya purane biased decisions record hue, toh average accuracy acchi dikhne par bhi minority slice par errors high ho sakte hain.',
    ],
    keyTakeaway:
      'Fairness har alag user group par error rates alag-alag measure karne se pakdi jaati hai.',
  },
};

export function getLessonTranslation(
  moduleId: string,
  lessonId: string,
): { hasHinglish: boolean; translation: HinglishLessonTranslation | null } {
  const translation = HINGLISH_TRANSLATIONS[`${moduleId}::${lessonId}`] ?? null;
  return {
    hasHinglish: translation !== null,
    translation,
  };
}

export function listTranslatedLessonKeys(): string[] {
  return Object.keys(HINGLISH_TRANSLATIONS);
}
