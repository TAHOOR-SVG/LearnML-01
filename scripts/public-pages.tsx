import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {renderToStaticMarkup} from 'react-dom/server';
import {StaticRouter} from 'react-router-dom';
import {metadata, origin, pages, answers} from '../src/seo/catalog';
import {Answers, Instagram} from '../src/seo/Answers';
import * as guide from '../src/pages/seo/PublicSeoPages';
import {PrivacyPolicyPage} from '../src/pages/PrivacyPolicyPage';
import {TermsPage} from '../src/pages/TermsPage';
import Policies from '../src/billing/Policies';

const routes = {
  '/': ()=><><h1 className="text-4xl font-serif">How machines learn</h1>
    <p className="my-4">{pages['/'][1]}</p><a href="/signup">Start learning free →</a><Answers path="/"/></>,
  '/about': ()=><><h1 className="text-4xl font-serif">About Learnbit</h1><p className="my-5">{pages['/about'][1]}</p><a href="/machine-learning">Explore the course →</a></>,
  '/machine-learning':guide.MachineLearningGuidePage,
  '/machine-learning-syllabus':guide.MachineLearningSyllabusPage,
  '/machine-learning-certification':guide.MachineLearningCertificationPage,
  '/machine-learning-experiments':guide.MachineLearningExperimentsPage,
  '/python-for-machine-learning':guide.PythonForMlPage,
  '/ai-and-machine-learning':guide.AiAndMlGuidePage,
  '/contact':Policies, '/refunds':Policies, '/privacy':PrivacyPolicyPage, '/terms':TermsPage,
};
const shell=readFileSync('dist/index.html','utf8');
assert.match(shell,/noindex, nofollow/);
writeFileSync('dist/app-shell.html',shell);
assert.deepEqual(Object.keys(routes).sort(), Object.keys(pages).sort());
const urls:string[]=[];
for(const [path,Page] of Object.entries(routes)){
  const {title,url,tags,json}=metadata(path)!;
  const head=renderToStaticMarkup(<>
    <title>{title}</title>
    <link data-lb-seo="" rel="canonical" href={url}/>
    {Object.entries(tags).map(([key,content])=><meta data-lb-seo="" key={key} {...(key.startsWith('og:')?{property:key}:{name:key})} content={content}/>)}
    <script data-lb-seo="" type="application/ld+json" dangerouslySetInnerHTML={{__html:json}}/>
  </>);
  const body=renderToStaticMarkup(<StaticRouter location={path}>
    <div className="max-w-[960px] mx-auto px-5 py-8">
      <a href="/" className="text-xl font-bold text-[#6842FA]">Learnbit</a>
      <Page/>
      <footer className="flex flex-wrap gap-4 items-center mt-8">
        <a href="/about">About</a><a href="/contact">Contact</a><a href="/refunds">Refunds</a>
        <a href="/privacy">Privacy</a><a href="/terms">Terms</a><Instagram/>
      </footer>
    </div>
  </StaticRouter>);
  const html=shell.replace(/<title>.*?<\/title>\s*<meta name="robots"[^>]*>/,()=>head)
    .replace('<div id="root"></div>',()=>'<div id="root">'+body+'</div>');
  assert.equal(html.match(/rel="canonical"/g)?.length,1,path);
  assert.equal(html.match(/<h1\b/g)?.length,1,path);
  assert(html.includes(url) && !html.split('</head>')[0].includes('noindex') && html.includes('@learnbit_official'),path);
  assert(html.includes('type="module"') && html.includes('application/ld+json'));
  for(const [q] of answers[path]??[]) assert(body.includes(q),q);
  const dir='dist'+path;
  mkdirSync(dir,{recursive:true});
  writeFileSync(dir+'/index.html',html);
  const lastmod=new Date().toISOString().slice(0,10);
  const priority=path==='/'?'1.0':path.startsWith('/machine-learning')||path.startsWith('/python')||path.startsWith('/ai-')?'0.9':'0.6';
  const changefreq=priority==='1.0'?'weekly':'monthly';
  urls.push(`<url><loc>${url}</loc><lastmod>${lastmod}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`);
}
writeFileSync('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join('\n')+'\n</urlset>\n');
console.log('Validated',urls.length,'public pages for',origin);
