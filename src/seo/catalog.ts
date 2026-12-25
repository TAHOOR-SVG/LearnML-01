export const origin = 'https://learnbitofficial.netlify.app';
export const instagram = 'https://www.instagram.com/learnbit_official/';

export const pages: Record<string, [string, string]> = {
  '/': ['Learnbit | Learn Machine Learning with Python & Visual Labs', 'Learn machine learning for free with interactive lessons, visual experiments and Python practice. Build models in your browser and ask Bitty for help.'],
  '/machine-learning': ['Machine Learning for Beginners | Learnbit', 'Follow a free machine learning course from your first prediction to model evaluation. Start with visual examples, then practise with Python.'],
  '/machine-learning-syllabus': ['Machine Learning Syllabus in 16 Modules | Learnbit', 'Explore the free Learnbit syllabus, from Python and statistics to neural networks, NLP, computer vision, deployment and responsible AI.'],
  '/machine-learning-experiments': ['Interactive Machine Learning Experiments | Learnbit', 'Try digit recognition, SMS spam detection and movie recommendations. See how changing your input changes a model’s prediction in the browser.'],
  '/machine-learning-certification': ['Machine Learning Certificate & Exam Guide | Learnbit', 'Check assessment fees, retakes and the 80% pass mark. Learn how to earn, download and verify a Learnbit machine learning certificate.'],
  '/python-for-machine-learning': ['Python for Machine Learning in Your Browser | Learnbit', 'Start with Python lists and functions, then explore NumPy, pandas and model evaluation. Practise in a browser without installing Python.'],
  '/ai-and-machine-learning': ['AI vs Machine Learning vs Deep Learning | Learnbit', 'Compare artificial intelligence, machine learning and deep learning with everyday examples, from rule-based software to neural networks.'],
  '/about': ['About Learnbit & Its Creator Tahoor Mulla', 'Meet Tahoor Mulla and discover how Learnbit teaches machine learning through interactive models, visual explanations and browser coding.'],
  '/contact': ['Contact Learnbit | Account & Certificate Support', 'Contact Learnbit for account recovery, assessment access, payment help or certificate corrections. Send a private support ticket or email the team.'],
  '/refunds': ['Learnbit Payments, Refunds & Certificate Delivery', 'Find out what assessment access covers, how digital certificates are delivered and how to request a review for a duplicate charge or access issue.'],
  '/privacy': ['Learnbit Privacy Policy | Learning Data', 'See how Learnbit handles account information, learning progress and assessment records, and what controls you have over your data.'],
  '/terms': ['Learnbit Terms & Conditions', 'Read Learnbit’s terms for learning resources, accounts, assessment access, payments and certificates.'],
};

export const answers: Record<string, [string,string][]> = {
  '/': [
    ['What is Learnbit?', 'Learnbit is an independent machine learning platform created by Tahoor Mulla. You can study at your own pace, run Python in your browser and train models in ML Studio.'],
    ['Can I start without coding experience?', 'Yes. Start with the visual experiments. Draw a digit, check the model’s prediction and change one stroke. Then try Python when you want to explore the code.'],
    ['Is Learnbit free?', 'Lessons and learning tools are free. The launch offer covers the first 25 certificates. Check the Certification Centre for remaining places and the current assessment fee before starting.'],
    ['How do I earn a certificate?', 'Score at least 80% on the final assessment. You can take it directly or work through the lessons first. After passing, claim your certificate and download a PDF or PNG.'],
  ],
  '/machine-learning': [
    ['What is machine learning?', 'Machine learning is a way to teach software to find patterns in examples. A spam filter learns from messages labelled spam or safe, then uses those patterns to classify new messages.'],
    ['How do I know if a model has learned?', 'Set aside examples before training. Test the model on those unseen examples and compare its predictions with the correct answers. Check mistakes as well as the overall score.'],
  ],
  '/machine-learning-syllabus': [
    ['Which topics should I study first?', 'Start with AI basics, Python and the maths behind data. Practise preparing a dataset before trying regression and classification. Save deep learning for after you can evaluate a simple model.'],
  ],
  '/machine-learning-experiments': [
    ['What is a good first machine learning experiment?', 'Draw a seven in the digit recognition lab. Add a crossbar and compare the predictions. Try a few more styles to see which changes confuse the model.'],
  ],
  '/machine-learning-certification': [
    ['How much does the assessment cost?', 'The launch offer covers the first 25 certificates, with no fixed end date. After the offer, the standard one-time assessment fee is ₹99. Check availability and the current price in the Certification Centre before starting.'],
    ['What happens if I fail?', 'An unsuccessful attempt releases a reserved free place. Paid access includes eligible retakes on the same account, subject to the assessment limits.'],
    ['How can someone verify my certificate?', 'Scan the QR code on the PDF or PNG, or enter the verification ID on Learnbit’s verification page. Check the name and certificate status against the document.'],
  ],
  '/python-for-machine-learning': [
    ['Do I need to install Python?', 'No. Use Learnbit’s Python lab in your browser. For a first exercise, store three numbers in a list and calculate their mean with sum(values) / len(values).'],
  ],
  '/ai-and-machine-learning': [
    ['Is all AI machine learning?', 'No. AI includes systems that use hand-written rules. Machine learning uses patterns learned from examples. Deep learning is a type of machine learning that uses neural networks with many layers.'],
  ],
};

export function metadata(raw: string) {
  const path = raw.replace(/\/+$/, '') || '/';
  if (!Object.hasOwn(pages, path)) return null;
  const [title,description] = pages[path];
  const url = origin + path;
  const org = origin + '/#organization';
  const site = origin + '/#website';
  const publisher = {'@id':org};
  const questions = answers[path];
  const graph: object[] = [
    {'@type':'Organization','@id':org,name:'Learnbit',url:origin+'/',logo:origin+'/pwa-512x512.png',sameAs:[instagram],email:'learnbit0@gmail.com'},
    {'@type':'WebSite','@id':site,name:'Learnbit',url:origin+'/',publisher},
    {'@type':path==='/about'?'AboutPage':path==='/contact'?'ContactPage':questions?'FAQPage':'WebPage',
      '@id':url+'#page',url,name:title,description,inLanguage:'en',isPartOf:{'@id':site},publisher,
      mainEntity:questions?.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))},
  ];
  if(path!=='/') graph.push({'@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:'Home',item:origin+'/'},
    {'@type':'ListItem',position:2,name:title.split(' | ')[0],item:url},
  ]});
  if(path==='/machine-learning'||path==='/machine-learning-syllabus') graph.push({
    '@type':'Course','@id':origin+'/machine-learning#course',name:'Machine Learning Foundations and Applications',
    url:origin+'/machine-learning',description:pages['/machine-learning'][1],provider:publisher,isAccessibleForFree:true,
  });
  const image = origin+'/og-image.png';
  return {title,url, json:JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c'),
    tags:{description,author:'Tahoor Mulla',robots:'index, follow, max-image-preview:large','og:locale':'en_IN','og:title':title,'og:description':description,
      'og:type':'website','og:url':url,'og:site_name':'Learnbit','og:image':image,'og:image:alt':'Learnbit — Master it, bit by bit.',
      'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,'twitter:image':image}};
}
